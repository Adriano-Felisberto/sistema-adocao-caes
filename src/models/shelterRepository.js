const mongoose = require('mongoose');
const pool = require('../config/mySql').pool;
const integratedDataService = require('../services/integratedDataService');
const normalizePhone = require('../utils/phone');
const dogPhotos = require('../utils/dogPhotos');

function collection(name) {
    const database = mongoose.connection.db;
    if (!database) throw new Error('A conexão com o MongoDB não está disponível.');
    return database.collection(name);
}

function normalizedName(value) {
    return typeof value === 'string' ? value.trim().toLocaleLowerCase('pt-BR') : '';
}

async function findForLogin(name, phone) {
    const shelters = await collection('abrigos')
        .find({}, { projection: { _id: 1, nome: 1, telefone: 1 } })
        .toArray();
    const matches = shelters.filter((shelter) => (
        normalizedName(shelter.nome) === normalizedName(name)
        && normalizePhone(shelter.telefone) === phone
    ));
    if (matches.length !== 1) return null;

    const [links] = await pool.execute(
        'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
        ['Abrigo', matches[0]._id.toString()]
    );
    if (links.length) {
        const [rows] = await pool.execute(
            'SELECT nome, telefone FROM Abrigo WHERE id_abrigo = ? LIMIT 1',
            [links[0].mysql_id]
        );
        if (
            !rows[0]
            || normalizedName(rows[0].nome) !== normalizedName(name)
            || normalizePhone(rows[0].telefone) !== phone
        ) {
            return null;
        }
    }

    return collection('abrigos').findOne({ _id: matches[0]._id });
}

async function createShelter(shelter) {
    const [mongoShelters, mysqlRows] = await Promise.all([
        collection('abrigos').find({}, { projection: { nome: 1, telefone: 1 } }).toArray(),
        pool.execute('SELECT nome, telefone FROM Abrigo')
    ]);
    const exists = [...mongoShelters, ...mysqlRows[0]].some((record) => (
        normalizedName(record.nome) === normalizedName(shelter.nome)
        && normalizePhone(record.telefone) === normalizePhone(shelter.telefone)
    ));
    if (exists) {
        const error = new Error('Já existe um abrigo com esse nome e telefone; não vinculamos cadastros históricos automaticamente.');
        error.code = 'SHELTER_EXISTS';
        throw error;
    }

    return integratedDataService.create('abrigo', shelter);
}

async function ensureUniqueShelterNameAndPhone(shelterId, shelter) {
    const _id = new mongoose.Types.ObjectId(shelterId);
    const [links] = await pool.execute(
        'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
        ['Abrigo', _id.toString()]
    );
    if (!links[0]) throw new Error('O abrigo não possui vínculo sincronizado.');

    const [mongoShelters, mysqlRows] = await Promise.all([
        collection('abrigos').find({ _id: { $ne: _id } }, { projection: { nome: 1, telefone: 1 } }).toArray(),
        pool.execute('SELECT id_abrigo, nome, telefone FROM Abrigo WHERE id_abrigo <> ?', [links[0].mysql_id])
    ]);
    const exists = [...mongoShelters, ...mysqlRows[0]].some((record) => (
        normalizedName(record.nome) === normalizedName(shelter.nome)
        && normalizePhone(record.telefone) === normalizePhone(shelter.telefone)
    ));
    if (exists) throw new Error('Outro abrigo já utiliza esse nome e telefone.');
}

async function dashboard(shelterId) {
    if (typeof shelterId !== 'string' || !/^[a-f\d]{24}$/i.test(shelterId)) return null;
    const _id = new mongoose.Types.ObjectId(shelterId);
    const [shelter, dogs, links] = await Promise.all([
        collection('abrigos').findOne({ _id }),
        collection('cachorros').find({ id_abrigo: _id }).sort({ nome: 1 }).toArray(),
        pool.execute(
            'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
            ['Abrigo', _id.toString()]
        )
    ]);
    if (!shelter) return null;

    let mysqlId = null;
    if (links[0][0]) {
        mysqlId = links[0][0].mysql_id;
        const [records] = await pool.execute(
            'SELECT id_abrigo FROM Abrigo WHERE id_abrigo = ? LIMIT 1',
            [mysqlId]
        );
        if (!records.length) throw new Error('O vínculo do abrigo aponta para um registro ausente no MySQL.');
    }

    return { shelter, dogs, isLinked: mysqlId !== null };
}

async function updateShelter(shelterId, values) {
    await ensureUniqueShelterNameAndPhone(shelterId, values);
    return integratedDataService.update('abrigo', shelterId, values);
}

async function addDog(shelterId, dog, photos = []) {
    return integratedDataService.create(
        'cachorro',
        { ...dog, id_abrigo: shelterId },
        undefined,
        { photos }
    );
}

async function updateDog(shelterId, dogId, dog) {
    const _id = new mongoose.Types.ObjectId(dogId);
    const existing = await collection('cachorros').findOne({ _id });
    if (!existing || existing.id_abrigo?.toString() !== shelterId) {
        throw new Error('O cachorro não pertence a este abrigo.');
    }
    return integratedDataService.update('cachorro', _id, dog);
}

async function removeDog(shelterId, dogId) {
    if (typeof dogId !== 'string' || !/^[a-f\d]{24}$/i.test(dogId)) {
        throw new Error('O identificador do cachorro é inválido.');
    }
    const _id = new mongoose.Types.ObjectId(dogId);
    const existing = await collection('cachorros').findOne({ _id });
    if (!existing || existing.id_abrigo?.toString() !== shelterId) {
        throw new Error('O cachorro não pertence a este abrigo.');
    }
    const result = await integratedDataService.remove('cachorro', _id);
    try {
        await dogPhotos.removeStoredPhotos(existing.fotos || []);
    } catch (error) {
        const cleanupError = new Error(
            `O cachorro foi removido dos dois bancos, mas não foi possível limpar as fotos: ${error.message}`
        );
        cleanupError.code = 'DOG_PHOTO_CLEANUP_FAILED';
        throw cleanupError;
    }
    return result;
}

module.exports = {
    addDog,
    createShelter,
    dashboard,
    findForLogin,
    removeDog,
    updateDog,
    updateShelter
};

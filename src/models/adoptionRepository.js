const mongoose = require('mongoose');
const pool = require('../config/mySql').pool;
const integratedDataService = require('../services/integratedDataService');

const availableDogSituations = ['Disponível', 'Disponível para adoção'];
const completableDogSituations = [...availableDogSituations, 'Em processo de adoção'];

function collection(name) {
    const database = mongoose.connection.db;
    if (!database) throw new Error('A conexão com o MongoDB não está disponível.');
    return database.collection(name);
}

function objectId(value) {
    if (value instanceof mongoose.Types.ObjectId) return value;
    if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) return null;
    return new mongoose.Types.ObjectId(value);
}

async function linkedMongoIds(entity, ids) {
    if (!ids.length) return new Set();
    const [rows] = await pool.execute(
        `SELECT mongo_id FROM sync_entity_map
         WHERE entity_type = ? AND mongo_id IN (${ids.map(() => '?').join(', ')})`,
        [entity, ...ids]
    );
    return new Set(rows.map((row) => row.mongo_id));
}

async function requestEligibility(adopterId, dogId) {
    const adopterObjectId = objectId(adopterId);
    const dogObjectId = objectId(dogId);
    if (!adopterObjectId || !dogObjectId) {
        return { allowed: false, reason: 'O perfil ou o cachorro selecionado não é válido.' };
    }

    const [adopter, dog] = await Promise.all([
        collection('adotantes').findOne({ _id: adopterObjectId }),
        collection('cachorros').findOne({ _id: dogObjectId })
    ]);
    if (!adopter) return { allowed: false, reason: 'Não foi possível localizar seu perfil de adotante.' };
    if (!dog) return { allowed: false, reason: 'Não foi possível localizar este cachorro.' };

    const shelterObjectId = objectId(dog.id_abrigo?.toString());
    if (!shelterObjectId) {
        return { allowed: false, reason: 'Este cachorro não possui um abrigo relacionado que possa analisar a solicitação.' };
    }
    const mongoShelter = await collection('abrigos').findOne({ _id: shelterObjectId });
    if (!mongoShelter) {
        return { allowed: false, reason: 'O abrigo responsável pelo cachorro não está disponível para analisar a solicitação.' };
    }

    const [dogMappings, adopterMappings, shelterMappings] = await Promise.all([
        pool.execute(
            'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
            ['Cachorro', dogObjectId.toString()]
        ),
        pool.execute(
            'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
            ['Adotante', adopterObjectId.toString()]
        ),
        pool.execute(
            'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
            ['Abrigo', shelterObjectId.toString()]
        )
    ]);
    if (!dogMappings[0][0] || !adopterMappings[0][0] || !shelterMappings[0][0]) {
        return {
            allowed: false,
            reason: 'O perfil, cachorro ou abrigo é um registro histórico sem vínculo entre os bancos; não é possível registrar uma solicitação sincronizada.'
        };
    }

    const dogMysqlId = dogMappings[0][0].mysql_id;
    const adopterMysqlId = adopterMappings[0][0].mysql_id;
    const shelterMysqlId = shelterMappings[0][0].mysql_id;
    const [mysqlDogs, mysqlAdopters, mysqlShelters, pendingRows, completedRows] = await Promise.all([
        pool.execute('SELECT situacao, idAbrigo FROM Cachorro WHERE id_cachorro = ? LIMIT 1', [dogMysqlId]),
        pool.execute('SELECT id_adotante FROM Adotante WHERE id_adotante = ? LIMIT 1', [adopterMysqlId]),
        pool.execute('SELECT id_abrigo FROM Abrigo WHERE id_abrigo = ? LIMIT 1', [shelterMysqlId]),
        pool.execute(
            `SELECT id_adocao FROM Adocao
             WHERE idcachorro = ? AND idAdotante = ? AND status = 'Em análise'
             LIMIT 1`,
            [dogMysqlId, adopterMysqlId]
        ),
        pool.execute(
            `SELECT id_adocao FROM Adocao
             WHERE idcachorro = ? AND status = 'Concluída'
             LIMIT 1`,
            [dogMysqlId]
        )
    ]);
    if (
        !mysqlDogs[0][0]
        || !mysqlAdopters[0][0]
        || !mysqlShelters[0][0]
        || String(mysqlDogs[0][0].idAbrigo) !== String(shelterMysqlId)
    ) {
        return { allowed: false, reason: 'O perfil ou o cachorro não possui um registro válido no MySQL.' };
    }

    const [mongoPending, mongoCompleted] = await Promise.all([
        collection('adocoes').findOne({
            id_cachorro: dogObjectId,
            id_adotante: adopterObjectId,
            status: 'Em análise'
        }),
        collection('adocoes').findOne({ id_cachorro: dogObjectId, status: 'Concluída' })
    ]);
    if (pendingRows[0].length || mongoPending) {
        return { allowed: false, reason: 'Você já possui uma solicitação em análise para este cachorro.' };
    }
    if (
        completedRows[0].length
        || mongoCompleted
        || !availableDogSituations.includes(mysqlDogs[0][0].situacao)
        || !availableDogSituations.includes(dog.situacao)
    ) {
        return { allowed: false, reason: 'Este cachorro não está disponível para novas solicitações.' };
    }

    return { allowed: true, reason: null };
}

async function requestAdoption(adopterId, dogId, observations = '') {
    if (typeof observations !== 'string' || observations.length > 255) {
        throw new Error('A mensagem ao abrigo deve ter no máximo 255 caracteres.');
    }
    const eligibility = await requestEligibility(adopterId, dogId);
    if (!eligibility.allowed) throw new Error(eligibility.reason);

    return integratedDataService.create('adocao', {
        status: 'Em análise',
        data_adocao: new Date().toISOString().slice(0, 10),
        observacoes: observations.trim() || null,
        id_cachorro: dogId,
        id_adotante: adopterId
    });
}

async function listForShelter(shelterId, shelterLinked) {
    const shelterObjectId = objectId(shelterId);
    if (!shelterObjectId) return [];

    const dogs = await collection('cachorros')
        .find({ id_abrigo: shelterObjectId })
        .sort({ nome: 1 })
        .toArray();
    if (!dogs.length) return [];

    const dogIds = dogs.map((dog) => dog._id);
    const adoptions = await collection('adocoes')
        .find({ id_cachorro: { $in: dogIds } })
        .sort({ data_adocao: -1 })
        .toArray();
    if (!adoptions.length) return [];

    const adopterIds = [...new Map(adoptions
        .map((adoption) => adoption.id_adotante)
        .filter((id) => id instanceof mongoose.Types.ObjectId)
        .map((id) => [id.toString(), id])).values()];
    const adopters = adopterIds.length
        ? await collection('adotantes').find({ _id: { $in: adopterIds } }).toArray()
        : [];
    const dogById = new Map(dogs.map((dog) => [dog._id.toString(), dog]));
    const adopterById = new Map(adopters.map((adopter) => [adopter._id.toString(), adopter]));
    const [linkedAdoptions, linkedDogs, linkedAdopters] = await Promise.all([
        linkedMongoIds('Adocao', adoptions.map((adoption) => adoption._id.toString())),
        linkedMongoIds('Cachorro', dogs.map((dog) => dog._id.toString())),
        linkedMongoIds('Adotante', adopterIds.map((id) => id.toString()))
    ]);
    const completedIds = adoptions
        .filter((adoption) => adoption.status === 'Concluída')
        .map((adoption) => adoption._id.toString());
    const [restorableRows] = completedIds.length
        ? await pool.execute(
            `SELECT m.mongo_id
             FROM sync_entity_map m
             JOIN sync_adoption_state s ON s.id_adocao = m.mysql_id
             WHERE m.entity_type = 'Adocao'
               AND m.mongo_id IN (${completedIds.map(() => '?').join(', ')})
               AND s.previous_dog_situation IS NOT NULL`,
            completedIds
        )
        : [[]];
    const restorableAdoptions = new Set(restorableRows.map((row) => row.mongo_id));

    return adoptions.map((adoption) => {
        const dog = dogById.get(adoption.id_cachorro?.toString()) || null;
        const adopter = adopterById.get(adoption.id_adotante?.toString()) || null;
        const linked = Boolean(
            shelterLinked
            && linkedAdoptions.has(adoption._id.toString())
            && dog
            && linkedDogs.has(dog._id.toString())
            && adopter
            && linkedAdopters.has(adopter._id.toString())
        );
        const isPending = adoption.status === 'Em análise';
        const canCancelCompleted = adoption.status === 'Concluída'
            && restorableAdoptions.has(adoption._id.toString());
        return {
            adoption,
            dog,
            adopter,
            canCancel: linked && (isPending || canCancelCompleted),
            canComplete: linked
                && isPending
                && dog
                && completableDogSituations.includes(dog.situacao)
        };
    });
}

async function cancelForAdopter(adopterId, adoptionId) {
    const adopterObjectId = objectId(adopterId);
    const adoptionObjectId = objectId(adoptionId);
    if (!adopterObjectId || !adoptionObjectId) throw new Error('O identificador informado é inválido.');
    const adoption = await collection('adocoes').findOne({ _id: adoptionObjectId });
    if (!adoption || adoption.id_adotante?.toString() !== adopterObjectId.toString()) {
        throw new Error('A solicitação não pertence a este perfil.');
    }
    if (adoption.status !== 'Em análise') {
        throw new Error('Somente solicitações em análise podem ser canceladas pelo adotante.');
    }
    const [linkedAdoptions, linkedDogs, linkedAdopters] = await Promise.all([
        linkedMongoIds('Adocao', [adoptionObjectId.toString()]),
        linkedMongoIds('Cachorro', [adoption.id_cachorro?.toString()].filter(Boolean)),
        linkedMongoIds('Adotante', [adopterObjectId.toString()])
    ]);
    if (
        !linkedAdoptions.has(adoptionObjectId.toString())
        || !linkedDogs.has(adoption.id_cachorro?.toString())
        || !linkedAdopters.has(adopterObjectId.toString())
    ) {
        throw new Error('Esta solicitação histórica não possui vínculo entre os bancos e não pode ser alterada.');
    }
    return integratedDataService.update('adocao', adoptionObjectId, { status: 'Cancelada' });
}

async function updateForShelter(shelterId, adoptionId, status) {
    if (!['Concluída', 'Cancelada'].includes(status)) {
        throw new Error('A ação escolhida não é válida.');
    }
    const shelterObjectId = objectId(shelterId);
    const adoptionObjectId = objectId(adoptionId);
    if (!shelterObjectId || !adoptionObjectId) throw new Error('O identificador informado é inválido.');

    const adoption = await collection('adocoes').findOne({ _id: adoptionObjectId });
    if (!adoption || !['Em análise', 'Concluída'].includes(adoption.status)) {
        throw new Error('Somente solicitações em análise ou adoções concluídas podem ser atualizadas pelo abrigo.');
    }
    if (adoption.status === 'Concluída' && status !== 'Cancelada') {
        throw new Error('Uma adoção concluída só pode ser cancelada.');
    }
    const dog = await collection('cachorros').findOne({
        _id: adoption.id_cachorro,
        id_abrigo: shelterObjectId
    });
    if (!dog) throw new Error('Esta solicitação não pertence a um cachorro deste abrigo.');

    const [linkedShelters, linkedAdoptions, linkedDogs, linkedAdopters] = await Promise.all([
        linkedMongoIds('Abrigo', [shelterObjectId.toString()]),
        linkedMongoIds('Adocao', [adoptionObjectId.toString()]),
        linkedMongoIds('Cachorro', [dog._id.toString()]),
        linkedMongoIds('Adotante', [adoption.id_adotante?.toString()].filter(Boolean))
    ]);
    if (
        !linkedShelters.has(shelterObjectId.toString())
        || !linkedAdoptions.has(adoptionObjectId.toString())
        || !linkedDogs.has(dog._id.toString())
        || !linkedAdopters.has(adoption.id_adotante?.toString())
    ) {
        throw new Error('Este registro histórico não possui vínculo entre os bancos e não pode ser alterado.');
    }
    if (adoption.status === 'Concluída' && status === 'Cancelada') {
        const [states] = await pool.execute(
            `SELECT s.previous_dog_situation
             FROM sync_adoption_state s
             JOIN sync_entity_map m ON m.entity_type = 'Adocao' AND m.mysql_id = s.id_adocao
             WHERE m.mongo_id = ? LIMIT 1`,
            [adoptionObjectId.toString()]
        );
        if (!states[0]?.previous_dog_situation) {
            throw new Error('A situação anterior do cachorro não está registrada; esta adoção concluída não pode ser cancelada com segurança.');
        }
    }
    const result = await integratedDataService.update('adocao', adoptionObjectId, { status });
    return { ...result, previousStatus: adoption.status };
}

module.exports = {
    cancelForAdopter,
    listForShelter,
    requestAdoption,
    requestEligibility,
    updateForShelter
};

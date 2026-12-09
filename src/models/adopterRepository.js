const mongoose = require('mongoose');
const pool = require('../config/mySql').pool;
const integratedDataService = require('../services/integratedDataService');

function collection(name) {
    const database = mongoose.connection.db;
    if (!database) {
        throw new Error('A conexão com o MongoDB não está disponível.');
    }

    return database.collection(name);
}

function objectId(value) {
    if (value instanceof mongoose.Types.ObjectId) return value;
    if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) return null;
    return new mongoose.Types.ObjectId(value);
}

async function findById(id) {
    const _id = objectId(id);
    if (!_id) return null;
    return collection('adotantes').findOne({ _id });
}

async function cpfExists(cpfDigits) {
    const [profiles, mysqlProfiles] = await Promise.all([
        collection('adotantes')
            .find({}, { projection: { cpf: 1 } })
            .toArray(),
        pool.execute('SELECT 1 FROM Adotante WHERE cpf = ? LIMIT 1', [cpfDigits])
    ]);

    return mysqlProfiles[0].length > 0 || profiles.some((profile) => (
        typeof profile.cpf === 'string'
        && profile.cpf.replace(/\D/g, '') === cpfDigits
    ));
}

async function findForLogin(name, cpfDigits) {
    const profiles = await collection('adotantes')
        .find({}, { projection: { _id: 1, cpf: 1, nome: 1 } })
        .toArray();
    const cpfProfiles = profiles.filter((profile) => (
        typeof profile.cpf === 'string'
        && profile.cpf.replace(/\D/g, '') === cpfDigits
    ));

    if (
        cpfProfiles.length !== 1
        || typeof cpfProfiles[0].nome !== 'string'
        || cpfProfiles[0].nome.trim().toLocaleLowerCase('pt-BR') !== name.trim().toLocaleLowerCase('pt-BR')
    ) return null;

    const [mysqlRows] = await pool.execute(
        'SELECT id_adotante, nome FROM Adotante WHERE cpf = ? LIMIT 2',
        [cpfDigits]
    );
    if (
        mysqlRows.length > 1
        || (mysqlRows.length === 1
            && mysqlRows[0].nome.trim().toLocaleLowerCase('pt-BR') !== name.trim().toLocaleLowerCase('pt-BR'))
    ) {
        return null;
    }
    if (mysqlRows.length === 1) {
        const [links] = await pool.execute(
            `SELECT mysql_id, mongo_id FROM sync_entity_map
             WHERE entity_type = ? AND (mysql_id = ? OR mongo_id = ?)
             LIMIT 2`,
            ['Adotante', mysqlRows[0].id_adotante, cpfProfiles[0]._id.toString()]
        );
        if (
            links.length > 1
            || (links.length === 1 && !(
                String(links[0].mysql_id) === String(mysqlRows[0].id_adotante)
                && links[0].mongo_id === cpfProfiles[0]._id.toString()
            ))
        ) {
            return null;
        }
    }

    return collection('adotantes').findOne({ _id: cpfProfiles[0]._id });
}

async function createAdopter(id, adopter) {
    const _id = objectId(id);
    if (!_id) throw new Error('O identificador do perfil de adotante é inválido.');
    return integratedDataService.create('adotante', adopter, _id);
}

async function accountData(id) {
    const adopterId = objectId(id);
    if (!adopterId) return null;

    const [adopter, adoptions] = await Promise.all([
        collection('adotantes').findOne({ _id: adopterId }),
        collection('adocoes').find({ id_adotante: adopterId }).sort({ data_adocao: -1 }).toArray()
    ]);

    if (!adopter) return null;

    const dogIds = [...new Set(adoptions
        .map((adoption) => adoption.id_cachorro)
        .filter((dogId) => dogId instanceof mongoose.Types.ObjectId)
        .map((dogId) => dogId.toString()))]
        .map((dogId) => new mongoose.Types.ObjectId(dogId));

    const dogs = dogIds.length
        ? await collection('cachorros').find({ _id: { $in: dogIds } }).toArray()
        : [];
    const dogById = new Map(dogs.map((dog) => [dog._id.toString(), dog]));
    const shelterIds = [...new Set(dogs
        .map((dog) => dog.id_abrigo)
        .filter((shelterId) => shelterId instanceof mongoose.Types.ObjectId)
        .map((shelterId) => shelterId.toString()))]
        .map((shelterId) => new mongoose.Types.ObjectId(shelterId));
    const shelters = shelterIds.length
        ? await collection('abrigos').find({ _id: { $in: shelterIds } }).toArray()
        : [];
    const shelterById = new Map(shelters.map((shelter) => [shelter._id.toString(), shelter]));
    const adoptionIds = adoptions.map((adoption) => adoption._id.toString());
    const validDogIds = dogIds.map((dogId) => dogId.toString());
    const [linkedAdoptions, linkedDogs] = await Promise.all([
        adoptionIds.length
            ? pool.execute(
                `SELECT mongo_id FROM sync_entity_map
                 WHERE entity_type = 'Adocao' AND mongo_id IN (${adoptionIds.map(() => '?').join(', ')})`,
                adoptionIds
            )
            : [[]],
        validDogIds.length
            ? pool.execute(
                `SELECT mongo_id FROM sync_entity_map
                 WHERE entity_type = 'Cachorro' AND mongo_id IN (${validDogIds.map(() => '?').join(', ')})`,
                validDogIds
            )
            : [[]]
    ]);
    const linkedAdoptionIds = new Set(linkedAdoptions[0].map((row) => row.mongo_id));
    const linkedDogIds = new Set(linkedDogs[0].map((row) => row.mongo_id));

    return {
        adopter,
        adoptions: adoptions.map((adoption) => {
            const dog = dogById.get(adoption.id_cachorro?.toString()) || null;
            return {
                adoption,
                dog,
                shelter: dog ? shelterById.get(dog.id_abrigo?.toString()) || null : null,
                canCancel: adoption.status === 'Em análise'
                    && linkedAdoptionIds.has(adoption._id.toString())
                    && dog
                    && linkedDogIds.has(dog._id.toString())
            };
        })
    };
}

module.exports = {
    accountData,
    cpfExists,
    createAdopter,
    findById,
    findForLogin,
    objectId
};

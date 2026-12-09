const mongoose = require('mongoose');

const availableStatus = /^\s*dispon[ií]vel(?:\s+para\s+ado[cç][aã]o)?\s*$/i;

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

async function dogs(filters = {}) {
    const query = {};
    for (const field of ['sexo', 'porte', 'raca']) {
        if (filters[field]) query[field] = filters[field];
    }
    if (filters.nome) query.nome = { $regex: filters.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    return collection('cachorros').find(query).sort({ nome: 1 }).toArray();
}

async function availableDogs(filters = {}, limit) {
    const query = filters.includeAll ? {} : { situacao: availableStatus };
    if (filters.name) query.nome = { $regex: filters.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    if (filters.age !== undefined) query.idade = filters.age;
    if (filters.size) query.porte = filters.size;
    if (filters.sex) query.sexo = filters.sex;
    if (filters.situation) query.situacao = filters.situation;
    if (filters.shelterId) query.id_abrigo = objectId(filters.shelterId);

    let cursor = collection('cachorros').find(query).sort({ nome: 1 });
    if (Number.isInteger(limit)) cursor = cursor.limit(limit);
    return cursor.toArray();
}

async function availableDogFilterOptions() {
    const dogs = collection('cachorros');
    const query = {};
    const [ages, sizes, sexes, situations] = await Promise.all([
        dogs.distinct('idade', query),
        dogs.distinct('porte', query),
        dogs.distinct('sexo', query),
        dogs.distinct('situacao', query)
    ]);

    return {
        ages: ages.filter(Number.isInteger).sort((a, b) => a - b),
        sizes: sizes.filter((value) => typeof value === 'string').sort((a, b) => a.localeCompare(b, 'pt-BR')),
        sexes: sexes.filter((value) => typeof value === 'string').sort((a, b) => a.localeCompare(b, 'pt-BR')),
        situations: situations.filter((value) => typeof value === 'string')
            .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    };
}

async function findAvailableDog(id) {
    const _id = objectId(id);
    if (!_id) return null;
    return collection('cachorros').findOne({ _id, situacao: availableStatus });
}

async function findDog(id) {
    const _id = objectId(id);
    if (!_id) return null;
    return collection('cachorros').findOne({ _id });
}

async function listShelters() {
    return collection('abrigos').find({}).sort({ nome: 1 }).toArray();
}

async function findShelter(id) {
    const _id = objectId(id);
    if (!_id) return null;
    return collection('abrigos').findOne({ _id });
}

async function findSheltersByIds(ids) {
    const validIds = [...new Set(ids.map(objectId).filter(Boolean).map((id) => id.toString()))]
        .map((id) => new mongoose.Types.ObjectId(id));
    if (validIds.length === 0) return [];
    return collection('abrigos').find({ _id: { $in: validIds } }).toArray();
}

async function availableDogCountsByShelter() {
    const rows = await collection('cachorros').aggregate([
        { $match: { situacao: availableStatus } },
        { $group: { _id: '$id_abrigo', count: { $sum: 1 } } }
    ]).toArray();
    return new Map(rows.map((row) => [row._id?.toString(), row.count]));
}

async function ageStatistics() {
    const [stats] = await collection('cachorros').aggregate([
        {
            $group: {
                _id: null,
                total_caes: { $sum: 1 },
                soma_idades: { $sum: '$idade' },
                idade_media: { $avg: '$idade' },
                maior_idade: { $max: '$idade' },
                menor_idade: { $min: '$idade' }
            }
        },
        { $project: { _id: 0, total_caes: 1, soma_idades: 1, idade_media: 1, maior_idade: 1, menor_idade: 1 } }
    ]).toArray();

    if (!stats) {
        return { total_caes: 0, soma_idades: null, idade_media: null, maior_idade: null, menor_idade: null };
    }
    stats.idade_media = Math.round(stats.idade_media * 10) / 10;
    return stats;
}

async function dogsBySituation() {
    return collection('cachorros').aggregate([
        { $group: { _id: '$situacao', quantidade: { $sum: 1 } } },
        { $project: { _id: 0, situacao: '$_id', quantidade: 1 } },
        { $sort: { situacao: 1 } }
    ]).toArray();
}

async function sheltersWithAtLeastTwoDogs() {
    return collection('cachorros').aggregate([
        { $group: { _id: '$id_abrigo', total_caes: { $sum: 1 } } },
        { $match: { total_caes: { $gte: 2 } } },
        { $project: { _id: 0, idAbrigo: '$_id', total_caes: 1 } },
        { $sort: { total_caes: -1 } }
    ]).toArray();
}

async function dogsWithShelters() {
    return collection('cachorros').aggregate([
        { $lookup: { from: 'abrigos', localField: 'id_abrigo', foreignField: '_id', as: 'abrigo' } },
        { $unwind: '$abrigo' },
        {
            $project: {
                _id: 0,
                id_cachorro: '$_id',
                nome: 1,
                raca: 1,
                sexo: 1,
                porte: 1,
                idade: 1,
                cor: 1,
                situacao: 1,
                idAbrigo: '$id_abrigo',
                vacinado: 1,
                abrigo: '$abrigo.nome',
                endereco_abrigo: '$abrigo.endereco',
                telefone_abrigo: '$abrigo.telefone'
            }
        },
        { $sort: { nome: 1 } }
    ]).toArray();
}

async function sheltersWithoutDogs() {
    return collection('abrigos').aggregate([
        { $lookup: { from: 'cachorros', localField: '_id', foreignField: 'id_abrigo', as: 'cachorros' } },
        { $match: { cachorros: { $size: 0 } } },
        { $project: { _id: 0, id_abrigo: '$_id', nome: 1 } },
        { $sort: { nome: 1 } }
    ]).toArray();
}

async function adoptionHistory() {
    return collection('adocoes').aggregate([
        { $lookup: { from: 'cachorros', localField: 'id_cachorro', foreignField: '_id', as: 'cachorro' } },
        { $unwind: '$cachorro' },
        { $lookup: { from: 'adotantes', localField: 'id_adotante', foreignField: '_id', as: 'adotante' } },
        { $unwind: '$adotante' },
        {
            $lookup: {
                from: 'abrigos',
                localField: 'cachorro.id_abrigo',
                foreignField: '_id',
                as: 'abrigo'
            }
        },
        { $unwind: '$abrigo' },
        { $sort: { data_adocao: -1 } },
        {
            $project: {
                _id: 0,
                id_adocao: '$_id',
                data_adocao: 1,
                status: 1,
                id_cachorro: '$cachorro._id',
                nome: '$cachorro.nome',
                raca: '$cachorro.raca',
                sexo: '$cachorro.sexo',
                porte: '$cachorro.porte',
                idade: '$cachorro.idade',
                cor: '$cachorro.cor',
                situacao: '$cachorro.situacao',
                idAbrigo: '$cachorro.id_abrigo',
                vacinado: '$cachorro.vacinado',
                adotante: '$adotante.nome',
                abrigo: '$abrigo.nome',
                observacoes: 1
            }
        }
    ]).toArray();
}

async function adoptersWithMultipleAdoptions() {
    return collection('adocoes').aggregate([
        { $group: { _id: '$id_adotante', total_adocoes: { $sum: 1 } } },
        { $match: { total_adocoes: { $gt: 1 } } },
        { $lookup: { from: 'adotantes', localField: '_id', foreignField: '_id', as: 'adotante' } },
        { $unwind: '$adotante' },
        { $project: { _id: 0, nome: '$adotante.nome', total_adocoes: 1 } },
        { $sort: { total_adocoes: -1, nome: 1 } }
    ]).toArray();
}

async function dogsWithoutCompletedAdoptions() {
    return collection('cachorros').aggregate([
        {
            $lookup: {
                from: 'adocoes',
                let: { dogId: '$_id' },
                pipeline: [
                    { $match: { $expr: { $and: [{ $eq: ['$id_cachorro', '$$dogId'] }, { $eq: ['$status', 'Concluída'] }] } } },
                    { $limit: 1 }
                ],
                as: 'adocoes_concluidas'
            }
        },
        { $match: { adocoes_concluidas: { $size: 0 } } },
        {
            $project: {
                _id: 0,
                id_cachorro: '$_id',
                nome: 1,
                raca: 1,
                sexo: 1,
                porte: 1,
                idade: 1,
                cor: 1,
                situacao: 1,
                idAbrigo: '$id_abrigo',
                vacinado: 1
            }
        },
        { $sort: { nome: 1 } }
    ]).toArray();
}

async function adoptersWithoutAdoptions() {
    return collection('adotantes').aggregate([
        { $lookup: { from: 'adocoes', localField: '_id', foreignField: 'id_adotante', as: 'adocoes' } },
        { $match: { adocoes: { $size: 0 } } },
        { $project: { _id: 0, id_adotante: '$_id', nome: 1, telefone: 1 } },
        { $sort: { nome: 1 } }
    ]).toArray();
}

async function dogsByAgeBand() {
    return collection('cachorros').aggregate([
        {
            $addFields: {
                faixa_etaria: {
                    $switch: {
                        branches: [
                            { case: { $lte: ['$idade', 2] }, then: 'Filhote' },
                            { case: { $and: [{ $gte: ['$idade', 3] }, { $lte: ['$idade', 5] }] }, then: 'Adulto' }
                        ],
                        default: 'Idoso'
                    }
                }
            }
        },
        { $sort: { idade: 1, nome: 1 } }
    ]).toArray();
}

async function sheltersWithAvailableDogs() {
    return collection('abrigos').aggregate([
        {
            $lookup: {
                from: 'cachorros',
                let: { shelterId: '$_id' },
                pipeline: [
                    { $match: { $expr: { $and: [{ $eq: ['$id_abrigo', '$$shelterId'] }, { $eq: ['$situacao', 'Disponível'] }] } } },
                    { $limit: 1 }
                ],
                as: 'cachorros_disponiveis'
            }
        },
        { $match: { cachorros_disponiveis: { $ne: [] } } },
        { $project: { _id: 0, nome: 1, endereco: 1 } },
        { $sort: { nome: 1 } }
    ]).toArray();
}

async function adoptionsByMonth() {
    return collection('adocoes').aggregate([
        { $group: { _id: { $month: '$data_adocao' }, total_adocoes: { $sum: 1 } } },
        { $project: { _id: 0, mes: '$_id', total_adocoes: 1 } },
        { $sort: { mes: 1 } }
    ]).toArray();
}

module.exports = {
    availableDogCountsByShelter,
    availableDogFilterOptions,
    availableDogs,
    adoptionHistory,
    adoptersWithMultipleAdoptions,
    adoptersWithoutAdoptions,
    adoptionsByMonth,
    ageStatistics,
    dogs,
    dogsByAgeBand,
    dogsBySituation,
    dogsWithoutCompletedAdoptions,
    dogsWithShelters,
    findAvailableDog,
    findDog,
    findShelter,
    findSheltersByIds,
    listShelters,
    sheltersWithAtLeastTwoDogs,
    sheltersWithAvailableDogs,
    sheltersWithoutDogs
};

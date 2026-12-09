const mongoose = require('mongoose');
const analyticsService = require('../services/analyticsService');
const mongoAnalytics = require('./mongoAnalyticsRepository');
const pool = require('../config/mySql').pool;

function objectId(value) {
    if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
        return null;
    }

    return new mongoose.Types.ObjectId(value);
}

async function listAvailableDogs(filters = {}, limit) {
    const result = await analyticsService.availableDogs(filters, limit);
    return result.mongo;
}

async function listDogsForDisplay(filters = {}, limit) {
    const dogData = await analyticsService.availableDogs({ ...filters, includeAll: true }, limit);
    const shelterData = await analyticsService.listShelters();

    if (dogData.mysqlError) {
        if (filters.mysqlShelterId !== undefined) return [];
        const sheltersById = new Map(shelterData.mongo.map((shelter) => [shelter._id.toString(), shelter]));
        const entries = dogData.mongo.map((dog) => ({
            dog,
            shelter: dog.id_abrigo ? sheltersById.get(dog.id_abrigo.toString()) || null : null,
            source: 'mongo-fallback'
        }));
        entries.sort((left, right) => (
            String(left.dog.nome || '').localeCompare(String(right.dog.nome || ''), 'pt-BR')
        ));
        return Number.isInteger(limit) ? entries.slice(0, limit) : entries;
    }

    if (dogData.mongoError) {
        const sheltersById = new Map(shelterData.mysql.map((shelter) => [String(shelter.id_abrigo), shelter]));
        const entries = dogData.mysql.map((dog) => ({
            dog,
            shelter: sheltersById.get(String(dog.idAbrigo)) || null,
            source: 'mysql-fallback'
        }));
        entries.sort((left, right) => (
            String(left.dog.nome || '').localeCompare(String(right.dog.nome || ''), 'pt-BR')
        ));
        return Number.isInteger(limit) ? entries.slice(0, limit) : entries;
    }

    if (shelterData.mysqlError || shelterData.mongoError) {
        throw new Error('Não foi possível verificar os vínculos dos abrigos nos dois bancos.');
    }

    const [dogMappingResult, shelterMappingResult] = await Promise.all([
        pool.execute('SELECT mysql_id, mongo_id FROM sync_entity_map WHERE entity_type = ?', ['Cachorro']),
        pool.execute('SELECT mysql_id, mongo_id FROM sync_entity_map WHERE entity_type = ?', ['Abrigo'])
    ]);

    const mysqlDogsById = new Map(
        dogData.mysql.map((dog) => [String(dog.id_cachorro), dog])
    );
    const mongoDogs = filters.mysqlShelterId === undefined ? dogData.mongo : [];
    const mysqlIdByMongoDogId = new Map(
        dogMappingResult[0].map((mapping) => [mapping.mongo_id, String(mapping.mysql_id)])
    );
    const mongoSheltersById = new Map(
        shelterData.mongo.map((shelter) => [shelter._id.toString(), shelter])
    );
    const mysqlSheltersById = new Map(
        shelterData.mysql.map((shelter) => [String(shelter.id_abrigo), shelter])
    );
    const mongoIdByMysqlShelterId = new Map(
        shelterMappingResult[0].map((mapping) => [String(mapping.mysql_id), mapping.mongo_id])
    );
    const entries = mongoDogs.flatMap((mongoDog) => {
        const mongoDogId = mongoDog._id.toString();
        const mysqlDogId = mysqlIdByMongoDogId.get(mongoDogId);
        const mysqlDog = mysqlDogId === undefined ? null : mysqlDogsById.get(mysqlDogId);
        if (!mysqlDog) return [];

        const mysqlShelterId = String(mysqlDog.idAbrigo);
        const mappedMongoShelterId = mongoIdByMysqlShelterId.get(mysqlShelterId);
        const mongoDogShelterId = mongoDog.id_abrigo?.toString();
        const mongoShelter = mappedMongoShelterId
            ? mongoSheltersById.get(mappedMongoShelterId)
            : null;
        const mysqlShelter = mysqlSheltersById.get(mysqlShelterId);
        if (!mongoShelter || !mysqlShelter || mongoDogShelterId !== mappedMongoShelterId) return [];

        const shelter = { ...mysqlShelter, _id: mongoShelter._id };
        const dog = {
            ...mongoDog,
            ...mysqlDog,
            _id: mongoDog._id,
            id_abrigo: mongoDog.id_abrigo,
            fotos: mysqlDog.fotos?.length ? mysqlDog.fotos : mongoDog.fotos || []
        };
        return [{ dog, shelter, source: 'integrated' }];
    });

    entries.sort((left, right) => (
        String(left.dog.nome || '').localeCompare(String(right.dog.nome || ''), 'pt-BR')
    ));
    return Number.isInteger(limit) ? entries.slice(0, limit) : entries;
}

async function findAvailableDog(id) {
    const result = await analyticsService.findAvailableDog(id);
    return result.mongo;
}

async function findDog(id) {
    return analyticsService.findDog(id);
}

async function findLinkedDogByMysqlId(id) {
    const [mapping] = await pool.execute(
        'SELECT mongo_id FROM sync_entity_map WHERE entity_type = ? AND mysql_id = ? LIMIT 1',
        ['Cachorro', id]
    );
    if (!mapping[0]) return null;

    const versions = await findDog(mapping[0].mongo_id);
    if (versions.mysqlError || versions.mongoError) {
        throw new Error('Não foi possível verificar o vínculo do cachorro entre os bancos.');
    }
    if (
        !versions.mysql
        || !versions.mongo
        || String(versions.mysql.id_cachorro) !== String(id)
    ) return null;
    return versions;
}

async function findMysqlDog(id) {
    return analyticsService.findMysqlDog(id);
}

async function findMysqlShelter(id) {
    return analyticsService.findMysqlShelter(id);
}

async function listShelters() {
    const result = await analyticsService.listShelters();
    return result.mongo;
}

async function listSheltersForDisplay() {
    const [shelterData, countData] = await Promise.all([
        analyticsService.listShelters(),
        analyticsService.availableDogCountsByShelter()
    ]);

    const mysqlSheltersById = new Map(
        shelterData.mysql.map((shelter) => [String(shelter.id_abrigo), shelter])
    );
    const mysqlDogCounts = new Map(
        countData.mysql.map((row) => [String(row.idAbrigo), row.count])
    );
    if (shelterData.mysqlError) {
        const mongoDogCounts = countData.mongo;
        return shelterData.mongo.map((shelter) => ({
            shelter,
            source: 'mongo-fallback',
            filterValue: shelter._id.toString(),
            availableDogCount: mongoDogCounts.get(shelter._id.toString()) || 0
        })).sort((left, right) => (
            String(left.shelter.nome || '').localeCompare(String(right.shelter.nome || ''), 'pt-BR')
        ));
    }
    if (shelterData.mongoError) {
        return shelterData.mysql.map((shelter) => ({
            shelter,
            source: 'mysql-fallback',
            filterValue: `mysql:${shelter.id_abrigo}`,
            availableDogCount: mysqlDogCounts.get(String(shelter.id_abrigo)) || 0
        })).sort((left, right) => (
            String(left.shelter.nome || '').localeCompare(String(right.shelter.nome || ''), 'pt-BR')
        ));
    }

    const [mappingResult] = await Promise.all([
        pool.execute('SELECT mysql_id, mongo_id FROM sync_entity_map WHERE entity_type = ?', ['Abrigo'])
    ]);
    const mysqlIdByMongoId = new Map(
        mappingResult[0].map((mapping) => [mapping.mongo_id, String(mapping.mysql_id)])
    );
    const linkedMysqlIds = new Set();
    const mongoDogCounts = countData.mongo;

    const entries = shelterData.mongo.map((shelter) => {
        const mongoId = shelter._id.toString();
        const mysqlId = mysqlIdByMongoId.get(mongoId);
        const isLinked = mysqlId !== undefined && mysqlSheltersById.has(mysqlId);
        if (isLinked) linkedMysqlIds.add(mysqlId);
        const mysqlShelter = isLinked ? mysqlSheltersById.get(mysqlId) : null;
        return {
            shelter: mysqlShelter ? { ...mysqlShelter, _id: shelter._id } : shelter,
            source: isLinked ? 'integrated' : 'mongo',
            filterValue: mongoId,
            availableDogCount: isLinked
                ? mysqlDogCounts.get(mysqlId) || 0
                : mongoDogCounts.get(mongoId) || 0
        };
    });

    for (const shelter of shelterData.mysql) {
        const mysqlId = String(shelter.id_abrigo);
        if (linkedMysqlIds.has(mysqlId)) continue;
        entries.push({
            shelter,
            source: 'mysql',
            filterValue: `mysql:${mysqlId}`,
            availableDogCount: mysqlDogCounts.get(mysqlId) || 0
        });
    }

    return entries.sort((left, right) => (
        String(left.shelter.nome || '').localeCompare(String(right.shelter.nome || ''), 'pt-BR')
    ));
}

async function findShelter(id) {
    const result = await analyticsService.findShelter(id);
    if (result.mysql && result.mongo) {
        return { ...result.mysql, _id: result.mongo._id };
    }
    return result.mysql || result.mongo;
}

async function findMongoShelter(id) {
    return mongoAnalytics.findShelter(id);
}

async function isDogShelterLinked(mysqlDog, mongoDog) {
    const mysqlShelterId = mysqlDog.idAbrigo;
    const mongoShelterId = mongoDog.id_abrigo?.toString();
    if (mysqlShelterId === undefined || !mongoShelterId) return false;

    const [mapping] = await pool.execute(
        'SELECT mongo_id FROM sync_entity_map WHERE entity_type = ? AND mysql_id = ? LIMIT 1',
        ['Abrigo', mysqlShelterId]
    );
    if (!mapping[0] || mapping[0].mongo_id !== mongoShelterId) return false;

    const [mysqlShelter, mongoShelter] = await Promise.all([
        findMysqlShelter(mysqlShelterId),
        findMongoShelter(mongoShelterId)
    ]);
    return Boolean(mysqlShelter && mongoShelter);
}

async function findSheltersByIds(ids) {
    const result = await analyticsService.findSheltersByIds(ids);
    return result.mongo;
}

async function dogFilterOptions() {
    const result = await analyticsService.availableDogFilterOptions();
    return {
        ages: [...new Set([...result.mysql.ages, ...result.mongo.ages])].sort((a, b) => a - b),
        sizes: [...new Set([...result.mysql.sizes, ...result.mongo.sizes])].sort((a, b) => a.localeCompare(b, 'pt-BR')),
        sexes: [...new Set([...result.mysql.sexes, ...result.mongo.sexes])].sort((a, b) => a.localeCompare(b, 'pt-BR')),
        situations: [...new Set([...result.mysql.situations, ...result.mongo.situations])]
            .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    };
}

async function availableDogCountsByShelter() {
    const result = await analyticsService.availableDogCountsByShelter();
    return new Map(result.mongo);
}

module.exports = {
    availableDogCountsByShelter,
    dogFilterOptions,
    findAvailableDog,
    findDog,
    findLinkedDogByMysqlId,
    findMysqlDog,
    findMysqlShelter,
    findMongoShelter,
    isDogShelterLinked,
    findShelter,
    findSheltersByIds,
    listAvailableDogs,
    listDogsForDisplay,
    listShelters,
    listSheltersForDisplay,
    objectId
};

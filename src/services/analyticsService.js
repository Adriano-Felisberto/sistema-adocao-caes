const pool = require('../config/mySql').pool;
const mongoAnalytics = require('../models/mongoAnalyticsRepository');

const availableStatuses = ['Disponível', 'Disponível para adoção'];

async function queryPair(sql, parameters, mongoQuery) {
    const [mysqlResult, mongoResult] = await Promise.all([
        pool.execute(sql, parameters),
        mongoQuery()
    ]);
    return { mysql: mysqlResult[0], mongo: mongoResult };
}

async function includeMysqlDogPhotos(rows) {
    if (!rows.length || rows[0].id_cachorro === undefined) return rows;
    const ids = [...new Set(rows.map((row) => row.id_cachorro))];
    const photoRows = [];
    for (let offset = 0; offset < ids.length; offset += 500) {
        const batch = ids.slice(offset, offset + 500);
        const [rowsForBatch] = await pool.execute(
            `SELECT id_cachorro, caminho FROM sync_dog_photos
             WHERE id_cachorro IN (${batch.map(() => '?').join(', ')})
             ORDER BY id_cachorro, posicao`,
            batch
        );
        photoRows.push(...rowsForBatch);
    }
    const photosByDogId = new Map();
    for (const photo of photoRows) {
        if (!photosByDogId.has(photo.id_cachorro)) photosByDogId.set(photo.id_cachorro, []);
        photosByDogId.get(photo.id_cachorro).push(photo.caminho);
    }
    return rows.map((row) => ({ ...row, fotos: photosByDogId.get(row.id_cachorro) || [] }));
}

async function availableDogs(filters = {}, limit) {
    const conditions = filters.includeAll ? [] : ['situacao IN (?, ?)'];
    const parameters = filters.includeAll ? [] : [...availableStatuses];
    let mysqlSetupError = null;
    if (filters.name) {
        conditions.push('LOCATE(LOWER(?), LOWER(nome)) > 0');
        parameters.push(filters.name);
    }
    if (filters.age !== undefined) {
        conditions.push('idade = ?');
        parameters.push(filters.age);
    }
    if (filters.size) {
        conditions.push('porte = ?');
        parameters.push(filters.size);
    }
    if (filters.sex) {
        conditions.push('sexo = ?');
        parameters.push(filters.sex);
    }
    if (filters.situation) {
        conditions.push('situacao = ?');
        parameters.push(filters.situation);
    }
    if (filters.mysqlShelterId !== undefined) {
        if (!/^\d+$/.test(String(filters.mysqlShelterId))) {
            throw new Error('O identificador MySQL do abrigo é inválido.');
        }
        conditions.push('idAbrigo = ?');
        parameters.push(filters.mysqlShelterId);
    } else if (filters.shelterId) {
        try {
            const [mapping] = await pool.execute(
                'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
                ['Abrigo', filters.shelterId.toString()]
            );
            if (mapping[0]) {
                conditions.push('idAbrigo = ?');
                parameters.push(mapping[0].mysql_id);
            } else {
                conditions.push('1 = 0');
            }
        } catch (error) {
            mysqlSetupError = error;
        }
    }
    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    let sql = `SELECT * FROM Cachorro${where} ORDER BY nome`;
    if (Number.isInteger(limit)) {
        if (limit < 0) throw new Error('O limite de cachorros não pode ser negativo.');
        sql += ' LIMIT ?';
        parameters.push(limit);
    }
    const [mysqlResult, mongoResult] = await Promise.allSettled([
        mysqlSetupError
            ? Promise.reject(mysqlSetupError)
            : (async () => {
            const [rows] = await pool.execute(sql, parameters);
            return includeMysqlDogPhotos(rows);
        })(),
        mongoAnalytics.availableDogs(filters, limit)
    ]);
    const mysqlError = mysqlResult.status === 'rejected' ? mysqlResult.reason : null;
    const mongoError = mongoResult.status === 'rejected' ? mongoResult.reason : null;
    if (mysqlError) console.error('Falha ao consultar cães no MySQL; usando o resultado do MongoDB:', mysqlError.message);
    if (mongoError) console.error('Falha ao consultar cães no MongoDB; usando o resultado do MySQL:', mongoError.message);
    if (mysqlError && mongoError) {
        throw new Error(`Não foi possível consultar cães em nenhum banco: MySQL: ${mysqlError.message}; MongoDB: ${mongoError.message}`);
    }
    return {
        mysql: mysqlResult.status === 'fulfilled' ? mysqlResult.value : [],
        mongo: mongoResult.status === 'fulfilled' ? mongoResult.value : [],
        mysqlError,
        mongoError
    };
}

async function availableDogFilterOptions() {
    const [mysqlResult, mongoResult] = await Promise.allSettled([
        Promise.all([
            pool.execute('SELECT DISTINCT idade FROM Cachorro ORDER BY idade'),
            pool.execute('SELECT DISTINCT porte FROM Cachorro ORDER BY porte'),
            pool.execute('SELECT DISTINCT sexo FROM Cachorro ORDER BY sexo'),
            pool.execute('SELECT DISTINCT situacao FROM Cachorro ORDER BY situacao')
        ]),
        mongoAnalytics.availableDogFilterOptions()
    ]);
    const mysqlError = mysqlResult.status === 'rejected' ? mysqlResult.reason : null;
    const mongoError = mongoResult.status === 'rejected' ? mongoResult.reason : null;
    if (mysqlError) console.error('Falha ao consultar opções de cães no MySQL:', mysqlError.message);
    if (mongoError) console.error('Falha ao consultar opções de cães no MongoDB:', mongoError.message);
    if (mysqlError && mongoError) {
        throw new Error(`Não foi possível consultar filtros de cães em nenhum banco: ${mysqlError.message}; ${mongoError.message}`);
    }
    const [ages, sizes, sexes, situations] = mysqlResult.status === 'fulfilled' ? mysqlResult.value : [[], [], [], []];
    const mongo = mongoResult.status === 'fulfilled'
        ? mongoResult.value
        : { ages: [], sizes: [], sexes: [], situations: [] };
    return {
        mysql: {
            ages: ages[0].map((row) => row.idade),
            sizes: sizes[0].map((row) => row.porte),
            sexes: sexes[0].map((row) => row.sexo),
            situations: situations[0].map((row) => row.situacao)
        },
        mongo,
        mysqlError,
        mongoError
    };
}

async function listShelters() {
    const [mysqlResult, mongoResult] = await Promise.allSettled([
        pool.execute('SELECT * FROM Abrigo ORDER BY nome').then(([rows]) => rows),
        mongoAnalytics.listShelters()
    ]);
    const mysqlError = mysqlResult.status === 'rejected' ? mysqlResult.reason : null;
    const mongoError = mongoResult.status === 'rejected' ? mongoResult.reason : null;
    if (mysqlError) console.error('Falha ao consultar abrigos no MySQL:', mysqlError.message);
    if (mongoError) console.error('Falha ao consultar abrigos no MongoDB:', mongoError.message);
    if (mysqlError && mongoError) {
        throw new Error(`Não foi possível consultar abrigos em nenhum banco: ${mysqlError.message}; ${mongoError.message}`);
    }
    return {
        mysql: mysqlResult.status === 'fulfilled' ? mysqlResult.value : [],
        mongo: mongoResult.status === 'fulfilled' ? mongoResult.value : [],
        mysqlError,
        mongoError
    };
}

async function findAvailableDog(id) {
    const [mapping] = await pool.execute(
        'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
        ['Cachorro', String(id)]
    );
    if (!mapping[0]) {
        const mongo = await mongoAnalytics.findAvailableDog(id);
        return { mysql: null, mongo };
    }
    const [mysqlRows, mongo] = await Promise.all([
        pool.execute(
            `SELECT * FROM Cachorro
             WHERE id_cachorro = ? AND situacao IN (?, ?)
             LIMIT 1`,
            [mapping[0].mysql_id, ...availableStatuses]
        ),
        mongoAnalytics.findAvailableDog(id)
    ]);
    const [mysql] = await includeMysqlDogPhotos(mysqlRows[0]);
    return { mysql: mysql || null, mongo };
}

async function findDog(id) {
    let mysql = null;
    let mysqlError = null;
    try {
        const [mapping] = await pool.execute(
            'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
            ['Cachorro', String(id)]
        );
        if (mapping[0]) {
            const [mysqlRows] = await pool.execute(
                'SELECT * FROM Cachorro WHERE id_cachorro = ? LIMIT 1',
                [mapping[0].mysql_id]
            );
            [mysql] = await includeMysqlDogPhotos(mysqlRows);
        }
    } catch (error) {
        mysqlError = error;
        console.error('Falha ao consultar o cão no MySQL; tentando o MongoDB:', error.message);
    }

    let mongo = null;
    let mongoError = null;
    try {
        mongo = await mongoAnalytics.findDog(id);
    } catch (error) {
        mongoError = error;
        console.error('Falha ao consultar o cão no MongoDB:', error.message);
    }
    if (mysqlError && mongoError) {
        throw new Error(`Não foi possível consultar o cão em nenhum banco: MySQL: ${mysqlError.message}; MongoDB: ${mongoError.message}`);
    }
    return { mysql: mysql || null, mongo, mysqlError, mongoError };
}

async function findMysqlDog(id) {
    if (!/^[1-9]\d*$/.test(String(id)) || !Number.isSafeInteger(Number(id))) return null;
    const [rows] = await pool.execute(
        'SELECT * FROM Cachorro WHERE id_cachorro = ? LIMIT 1',
        [Number(id)]
    );
    const [dog] = await includeMysqlDogPhotos(rows);
    return dog || null;
}

async function findMysqlShelter(id) {
    if (!/^[1-9]\d*$/.test(String(id)) || !Number.isSafeInteger(Number(id))) return null;
    const [rows] = await pool.execute(
        'SELECT * FROM Abrigo WHERE id_abrigo = ? LIMIT 1',
        [Number(id)]
    );
    return rows[0] || null;
}

async function findShelter(id) {
    let mysql = null;
    let mysqlError = null;
    try {
        const [mapping] = await pool.execute(
            'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
            ['Abrigo', String(id)]
        );
        if (mapping[0]) {
            const [rows] = await pool.execute('SELECT * FROM Abrigo WHERE id_abrigo = ? LIMIT 1', [mapping[0].mysql_id]);
            mysql = rows[0] || null;
        }
    } catch (error) {
        mysqlError = error;
        console.error('Falha ao consultar o abrigo no MySQL; tentando o MongoDB:', error.message);
    }

    let mongo = null;
    let mongoError = null;
    try {
        mongo = await mongoAnalytics.findShelter(id);
    } catch (error) {
        mongoError = error;
        console.error('Falha ao consultar o abrigo no MongoDB:', error.message);
    }
    if (mysqlError && mongoError) {
        throw new Error(`Não foi possível consultar o abrigo em nenhum banco: MySQL: ${mysqlError.message}; MongoDB: ${mongoError.message}`);
    }
    return { mysql, mongo, mysqlError, mongoError };
}

async function findSheltersByIds(ids) {
    const validIds = ids.filter((id) => id && /^[a-f\d]{24}$/i.test(id.toString()));
    const mongoPromise = mongoAnalytics.findSheltersByIds(validIds);
    if (validIds.length === 0) return { mysql: [], mongo: await mongoPromise };
    const placeholders = validIds.map(() => '?').join(', ');
    const [mapping] = await pool.execute(
        `SELECT mysql_id FROM sync_entity_map
         WHERE entity_type = ? AND mongo_id IN (${validIds.map(() => '?').join(', ')})`,
        ['Abrigo', ...validIds.map((id) => id.toString())]
    );
    if (mapping.length === 0) return { mysql: [], mongo: await mongoPromise };
    const [mysqlRows, mongo] = await Promise.all([
        pool.execute(
            `SELECT * FROM Abrigo WHERE id_abrigo IN (${placeholders}) ORDER BY nome`,
            mapping.map((row) => row.mysql_id)
        ),
        mongoPromise
    ]);
    return { mysql: mysqlRows[0], mongo };
}

async function availableDogCountsByShelter() {
    const [mysqlResult, mongoResult] = await Promise.allSettled([
        pool.execute(
            `SELECT idAbrigo, COUNT(*) AS count
             FROM Cachorro
             WHERE situacao IN (?, ?)
             GROUP BY idAbrigo`,
            availableStatuses
        ).then(([rows]) => rows),
        mongoAnalytics.availableDogCountsByShelter()
    ]);
    const mysqlError = mysqlResult.status === 'rejected' ? mysqlResult.reason : null;
    const mongoError = mongoResult.status === 'rejected' ? mongoResult.reason : null;
    if (mysqlError) console.error('Falha ao consultar quantidade de cães por abrigo no MySQL:', mysqlError.message);
    if (mongoError) console.error('Falha ao consultar quantidade de cães por abrigo no MongoDB:', mongoError.message);
    if (mysqlError && mongoError) {
        throw new Error(`Não foi possível consultar quantidade de cães em nenhum banco: ${mysqlError.message}; ${mongoError.message}`);
    }
    return {
        mysql: mysqlResult.status === 'fulfilled' ? mysqlResult.value : [],
        mongo: mongoResult.status === 'fulfilled' ? mongoResult.value : new Map(),
        mysqlError,
        mongoError
    };
}

function dogFilter(filters = {}) {
    const conditions = [];
    const parameters = [];
    const fields = { sexo: 'sexo', porte: 'porte', raca: 'raca' };
    for (const [filter, column] of Object.entries(fields)) {
        if (filters[filter]) {
            conditions.push(`\`${column}\` = ?`);
            parameters.push(filters[filter]);
        }
    }
    if (filters.nome) {
        if (typeof filters.nome !== 'string') throw new Error('O filtro nome deve ser texto.');
        conditions.push('LOCATE(LOWER(?), LOWER(nome)) > 0');
        parameters.push(filters.nome);
    }
    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    return { sql: `SELECT * FROM Cachorro${where} ORDER BY nome`, parameters };
}

async function listDogs(filters = {}) {
    const query = dogFilter(filters);
    const result = await queryPair(query.sql, query.parameters, () => mongoAnalytics.dogs(filters));
    result.mysql = await includeMysqlDogPhotos(result.mysql);
    return result;
}

async function selectView(viewName, mongoQuery) {
    const result = await queryPair(`SELECT * FROM \`${viewName}\``, [], mongoQuery);
    if (viewName.startsWith('caes_')) {
        result.mysql = await includeMysqlDogPhotos(result.mysql);
    }
    return result;
}

function listDogsBySex(sex) {
    return listDogs({ sexo: sex });
}

function listDogsBySize(size) {
    return listDogs({ porte: size });
}

function searchDogsByName(name) {
    return listDogs({ nome: name });
}

function listDogsByBreed(breed) {
    return listDogs({ raca: breed });
}

module.exports = {
    adoptionHistory: () => selectView('historico_de_adocoes', mongoAnalytics.adoptionHistory),
    adoptersWithMultipleAdoptions: () => selectView(
        'adotantes_com_mais_de_1_adocao',
        mongoAnalytics.adoptersWithMultipleAdoptions
    ),
    adoptersWithoutAdoptions: () => selectView('adotantes_sem_adocao', mongoAnalytics.adoptersWithoutAdoptions),
    adoptionsByMonth: () => selectView('adocoes_por_mes', mongoAnalytics.adoptionsByMonth),
    ageStatistics: async () => {
        const [mysqlRows, mongoStats] = await Promise.all([
            pool.execute('SELECT * FROM estatisticas_idade'),
            mongoAnalytics.ageStatistics()
        ]);
        return { mysql: mysqlRows[0], mongo: [mongoStats] };
    },
    availableDogCountsByShelter,
    availableDogFilterOptions,
    availableDogs,
    dogsByAgeBand: () => selectView('caes_por_faixa_etaria', mongoAnalytics.dogsByAgeBand),
    dogsBySex: listDogsBySex,
    dogsBySituation: () => selectView('caes_por_situacao', mongoAnalytics.dogsBySituation),
    dogsBySize: listDogsBySize,
    dogsWithoutCompletedAdoptions: () => selectView(
        'caes_sem_adocao_concluida',
        mongoAnalytics.dogsWithoutCompletedAdoptions
    ),
    dogsWithShelters: () => selectView('caes_com_abrigo', mongoAnalytics.dogsWithShelters),
    findAvailableDog,
    findDog,
    findMysqlDog,
    findMysqlShelter,
    findShelter,
    findSheltersByIds,
    listShelters,
    listDogs,
    searchDogsByName,
    listDogsByBreed,
    sheltersWithAtLeastTwoDogs: () => selectView(
        'abrigos_com_2_ou_mais_caes',
        mongoAnalytics.sheltersWithAtLeastTwoDogs
    ),
    sheltersWithAvailableDogs: () => selectView(
        'abrigos_com_cao_disponivel',
        mongoAnalytics.sheltersWithAvailableDogs
    ),
    sheltersWithoutDogs: () => selectView('abrigos_sem_caes', mongoAnalytics.sheltersWithoutDogs)
};

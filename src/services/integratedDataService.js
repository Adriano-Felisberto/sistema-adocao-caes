const mongoose = require('mongoose');
const pool = require('../config/mySql').pool;
const dogPhotos = require('../utils/dogPhotos');

const requestableDogSituations = ['Disponível', 'Disponível para adoção'];
const completableDogSituations = [...requestableDogSituations, 'Em processo de adoção'];
const adoptionStatuses = ['Em análise', 'Concluída', 'Cancelada'];

const entities = {
    abrigo: {
        table: 'Abrigo',
        primaryKey: 'id_abrigo',
        collection: 'abrigos',
        mapType: 'Abrigo',
        fields: ['nome', 'endereco', 'telefone']
    },
    cachorro: {
        table: 'Cachorro',
        primaryKey: 'id_cachorro',
        collection: 'cachorros',
        mapType: 'Cachorro',
        fields: ['nome', 'raca', 'sexo', 'porte', 'idade', 'cor', 'situacao', 'vacinado'],
        relations: { id_abrigo: { mysqlField: 'idAbrigo', entity: 'abrigo' } }
    },
    adotante: {
        table: 'Adotante',
        primaryKey: 'id_adotante',
        collection: 'adotantes',
        mapType: 'Adotante',
        fields: ['nome', 'cpf', 'endereco', 'telefone', 'email']
    },
    adocao: {
        table: 'Adocao',
        primaryKey: 'id_adocao',
        collection: 'adocoes',
        mapType: 'Adocao',
        fields: ['status', 'data_adocao', 'observacoes'],
        relations: {
            id_cachorro: { mysqlField: 'idcachorro', entity: 'cachorro' },
            id_adotante: { mysqlField: 'idAdotante', entity: 'adotante' }
        }
    }
};

function collection(name) {
    const database = mongoose.connection.db;
    if (!database) throw new Error('A conexão com o MongoDB não está disponível.');
    return database.collection(name);
}

function requireObjectId(value) {
    if (value instanceof mongoose.Types.ObjectId) return value;
    if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
        throw new Error('O identificador MongoDB informado é inválido.');
    }
    return new mongoose.Types.ObjectId(value);
}

function entityConfig(entity) {
    const config = entities[entity];
    if (!config) throw new Error(`Entidade não suportada: ${entity}.`);
    return config;
}

function mysqlValue(field, value) {
    if (field === 'data_adocao' && value instanceof Date) {
        return value.toISOString().slice(0, 10);
    }
    return value;
}

function adoptionDate(value) {
    let date;
    if (value instanceof Date) {
        date = value;
    } else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        date = new Date(`${value}T00:00:00.000Z`);
    }
    if (!date || Number.isNaN(date.getTime())) {
        throw new Error('A data da adoção deve ser uma data válida no formato YYYY-MM-DD.');
    }
    if (typeof value === 'string' && date.toISOString().slice(0, 10) !== value) {
        throw new Error('A data da adoção deve ser uma data válida no formato YYYY-MM-DD.');
    }
    return date;
}

async function restoreMongoDocument(mongoCollection, document) {
    const result = await mongoCollection.replaceOne({ _id: document._id }, document, { upsert: true });
    if (!result.acknowledged) throw new Error('O MongoDB não confirmou a restauração do documento.');
}

async function findMysqlId(connection, entity, mongoId) {
    const config = entityConfig(entity);
    const [rows] = await connection.execute(
        'SELECT mysql_id FROM sync_entity_map WHERE entity_type = ? AND mongo_id = ? LIMIT 1',
        [config.mapType, requireObjectId(mongoId).toString()]
    );
    if (!rows[0]) {
        throw new Error(`O registro ${entity} não possui vínculo sincronizado com o MySQL.`);
    }
    return rows[0].mysql_id;
}

async function findMongoId(connection, entity, mysqlId) {
    const config = entityConfig(entity);
    const [rows] = await connection.execute(
        'SELECT mongo_id FROM sync_entity_map WHERE entity_type = ? AND mysql_id = ? LIMIT 1',
        [config.mapType, mysqlId]
    );
    if (!rows[0]) {
        throw new Error(`O registro ${entity} não possui vínculo sincronizado com o MongoDB.`);
    }
    return new mongoose.Types.ObjectId(rows[0].mongo_id);
}

async function runTransaction(work) {
    const connection = await pool.getConnection();
    const compensations = [];
    let commitStarted = false;

    try {
        await connection.beginTransaction();
        const result = await work(connection, (compensate) => compensations.push(compensate));
        commitStarted = true;
        await connection.commit();
        return result;
    } catch (error) {
        const recoveryErrors = [];
        if (!commitStarted) {
            let rollbackSucceeded = true;
            try {
                await connection.rollback();
            } catch (rollbackError) {
                rollbackSucceeded = false;
                recoveryErrors.push(rollbackError);
            }
            if (rollbackSucceeded) {
                for (const compensate of compensations.reverse()) {
                    try {
                        await compensate();
                    } catch (compensationError) {
                        recoveryErrors.push(compensationError);
                    }
                }
            }
        } else {
            recoveryErrors.push(new Error(
                'O resultado do commit MySQL é indeterminado; verifique os vínculos em sync_entity_map.'
            ));
        }

        if (recoveryErrors.length) {
            console.error('Falha ao recuperar gravação entre MySQL e MongoDB:', {
                cause: error.message,
                recoveryErrors: recoveryErrors.map((recoveryError) => recoveryError.message)
            });
            const recoveryError = new Error(
                `A operação entre bancos falhou (${error.message}) e a recuperação exige reconciliação manual: ${
                    recoveryErrors.map((recoveryError) => recoveryError.message).join('; ')
                }`
            );
            recoveryError.code = 'DUAL_DB_RECONCILIATION_REQUIRED';
            throw recoveryError;
        }
        throw error;
    } finally {
        connection.release();
    }
}

function validateFields(config, values, allowMissing = false) {
    if (!values || typeof values !== 'object' || Array.isArray(values)) {
        throw new Error('Os dados do registro devem ser um objeto.');
    }
    const allowed = new Set([...config.fields, ...Object.keys(config.relations || {})]);
    for (const field of Object.keys(values)) {
        if (!allowed.has(field)) throw new Error(`Campo não suportado: ${field}.`);
    }
    if (!allowMissing) {
        for (const field of config.fields) {
            if (field !== 'observacoes' && field !== 'email' && values[field] === undefined) {
                throw new Error(`O campo obrigatório "${field}" não foi informado.`);
            }
        }
        for (const field of Object.keys(config.relations || {})) {
            if (values[field] === undefined) throw new Error(`O campo obrigatório "${field}" não foi informado.`);
        }
    }
}

async function insertEntity(entity, mongoId, values, options = {}) {
    const config = entityConfig(entity);
    validateFields(config, values);
    if (entity === 'adocao' && !adoptionStatuses.includes(values.status)) {
        throw new Error('O status da adoção não é válido.');
    }
    const photoReferences = entity === 'cachorro'
        ? dogPhotos.validateReferences(options.photos || [])
        : [];
    const _id = requireObjectId(mongoId);
    const mongoDoc = { _id };
    const sqlFields = [];
    const sqlValues = [];

    for (const field of config.fields) {
        const value = values[field] === undefined && ['email', 'observacoes'].includes(field)
            ? null
            : values[field];
        if (value === undefined) continue;
        mongoDoc[field] = field === 'data_adocao' ? adoptionDate(value) : value;
        const sqlField = field === 'vacinado' ? 'vacinado' : field;
        sqlFields.push(sqlField);
        sqlValues.push(mysqlValue(field, mongoDoc[field]));
    }

    return runTransaction(async (connection, compensate) => {
        const relatedMysqlIds = {};
        for (const [field, relation] of Object.entries(config.relations || {})) {
            const relatedId = requireObjectId(values[field]);
            const relatedMysqlId = await findMysqlId(connection, relation.entity, relatedId);
            relatedMysqlIds[field] = relatedMysqlId;
            mongoDoc[field] = relatedId;
            sqlFields.push(relation.mysqlField);
            sqlValues.push(relatedMysqlId);
        }

        let previousDogSituation;
        let dogMysqlId;
        let dogMongoId;
        if (entity === 'adocao' && values.status === 'Em análise') {
            dogMysqlId = relatedMysqlIds.id_cachorro;
            const adopterMysqlId = relatedMysqlIds.id_adotante;
            const [dogs] = await connection.execute(
                'SELECT situacao FROM Cachorro WHERE id_cachorro = ? FOR UPDATE',
                [dogMysqlId]
            );
            if (!dogs[0] || !requestableDogSituations.includes(dogs[0].situacao)) {
                throw new Error('Este cachorro não está disponível para novas solicitações.');
            }
            const [existingRequests] = await connection.execute(
                `SELECT id_adocao FROM Adocao
                 WHERE idcachorro = ? AND idAdotante = ? AND status = 'Em análise'
                 LIMIT 1 FOR UPDATE`,
                [dogMysqlId, adopterMysqlId]
            );
            if (existingRequests.length) {
                throw new Error('Este adotante já possui uma solicitação em análise para este cachorro.');
            }
            const [completedAdoptions] = await connection.execute(
                `SELECT id_adocao FROM Adocao
                 WHERE idcachorro = ? AND status = 'Concluída'
                 LIMIT 1 FOR UPDATE`,
                [dogMysqlId]
            );
            if (completedAdoptions.length) {
                throw new Error('Este cachorro já possui uma adoção concluída.');
            }
        }
        if (entity === 'adocao' && values.status === 'Concluída') {
            dogMysqlId = sqlValues[sqlFields.indexOf('idcachorro')];
            dogMongoId = mongoDoc.id_cachorro;
            const [dogs] = await connection.execute(
                'SELECT situacao FROM Cachorro WHERE id_cachorro = ? FOR UPDATE',
                [dogMysqlId]
            );
            previousDogSituation = dogs[0]?.situacao;
            if (previousDogSituation === undefined) throw new Error('O cachorro vinculado não foi encontrado no MySQL.');
            if (!completableDogSituations.includes(previousDogSituation)) {
                throw new Error('Este cachorro não está disponível para concluir outra adoção.');
            }
            const [completedAdoptions] = await connection.execute(
                `SELECT id_adocao FROM Adocao
                 WHERE idcachorro = ? AND status = 'Concluída'
                 LIMIT 1 FOR UPDATE`,
                [dogMysqlId]
            );
            if (completedAdoptions.length) {
                throw new Error('Este cachorro já possui uma adoção concluída.');
            }
        }

        const columns = sqlFields.map((field) => `\`${field}\``).join(', ');
        const placeholders = sqlFields.map(() => '?').join(', ');
        const [result] = await connection.execute(
            `INSERT INTO \`${config.table}\` (${columns}) VALUES (${placeholders})`,
            sqlValues
        );
        const mysqlId = result.insertId;
        await connection.execute(
            'INSERT INTO sync_entity_map (entity_type, mysql_id, mongo_id) VALUES (?, ?, ?)',
            [config.mapType, mysqlId, _id.toString()]
        );

        if (entity === 'cachorro' && photoReferences.length) {
            await connection.execute(
                `INSERT INTO sync_dog_photos (id_cachorro, posicao, caminho)
                 VALUES ${photoReferences.map(() => '(?, ?, ?)').join(', ')}`,
                photoReferences.flatMap((photo, index) => [mysqlId, index, photo])
            );
            mongoDoc.fotos = photoReferences;
        }

        if (entity === 'adocao') {
            await connection.execute(
                'INSERT INTO sync_adoption_state (id_adocao, previous_dog_situation) VALUES (?, ?)',
                [mysqlId, previousDogSituation || null]
            );
        }

        const mongoCollection = collection(config.collection);
        let mongoInsertState = 'not-attempted';
        compensate(async () => {
            if (mongoInsertState === 'not-attempted' || mongoInsertState === 'duplicate') return;
            await mongoCollection.deleteOne({ _id });
        });
        try {
            await mongoCollection.insertOne(mongoDoc);
            mongoInsertState = 'inserted';
        } catch (error) {
            mongoInsertState = error.code === 11000 ? 'duplicate' : 'unknown';
            throw error;
        }
        if (entity === 'adocao' && values.status === 'Concluída') {
            const dogsCollection = collection('cachorros');
            const dogBefore = await dogsCollection.findOne({ _id: dogMongoId });
            if (!dogBefore) throw new Error('O cachorro vinculado não foi encontrado no MongoDB.');
            compensate(() => restoreMongoDocument(dogsCollection, dogBefore));
            const updateResult = await dogsCollection.updateOne({ _id: dogMongoId }, { $set: { situacao: 'Adotado' } });
            if (updateResult.matchedCount !== 1) throw new Error('O cachorro não foi atualizado no MongoDB.');
        }
        return { mysqlId, mongoId: _id.toString() };
    });
}

async function create(entity, values, mongoId = new mongoose.Types.ObjectId(), options = {}) {
    return insertEntity(entity, mongoId, values, options);
}

async function update(entity, mongoId, patch) {
    const config = entityConfig(entity);
    validateFields(config, patch, true);
    if (!Object.keys(patch).length) throw new Error('Informe ao menos um campo para atualizar.');
    if (entity === 'adocao' && patch.status !== undefined && !adoptionStatuses.includes(patch.status)) {
        throw new Error('O status da adoção não é válido.');
    }
    const _id = requireObjectId(mongoId);

    return runTransaction(async (connection, compensate) => {
        const mysqlId = await findMysqlId(connection, entity, _id);
        if (entity !== 'adocao' || patch.status === undefined) {
            const [records] = await connection.execute(
                `SELECT \`${config.primaryKey}\` FROM \`${config.table}\`
                 WHERE \`${config.primaryKey}\` = ? FOR UPDATE`,
                [mysqlId]
            );
            if (!records.length) throw new Error(`O registro ${entity} não foi encontrado no MySQL.`);
        }
        const mongoCollection = collection(config.collection);
        const mongoBefore = await mongoCollection.findOne({ _id });
        if (!mongoBefore) throw new Error(`O registro ${entity} não foi encontrado no MongoDB.`);
        const sqlAssignments = [];
        const sqlValues = [];
        const mongoPatch = {};

        for (const [field, value] of Object.entries(patch)) {
            const relation = config.relations?.[field];
            if (relation) {
                const relatedId = requireObjectId(value);
                sqlAssignments.push(`\`${relation.mysqlField}\` = ?`);
                sqlValues.push(await findMysqlId(connection, relation.entity, relatedId));
                mongoPatch[field] = relatedId;
            } else {
                sqlAssignments.push(`\`${field}\` = ?`);
                mongoPatch[field] = field === 'data_adocao' ? adoptionDate(value) : value;
                sqlValues.push(mysqlValue(field, mongoPatch[field]));
            }
        }

        if (entity === 'adocao' && patch.status !== undefined) {
            await updateAdoptionDogState(connection, mysqlId, mongoBefore, patch.status, compensate);
        }

        await connection.execute(
            `UPDATE \`${config.table}\` SET ${sqlAssignments.join(', ')} WHERE \`${config.primaryKey}\` = ?`,
            [...sqlValues, mysqlId]
        );
        compensate(() => restoreMongoDocument(mongoCollection, mongoBefore));
        const updateResult = await mongoCollection.updateOne({ _id }, { $set: mongoPatch });
        if (updateResult.matchedCount !== 1) throw new Error(`O registro ${entity} não foi atualizado no MongoDB.`);
        return { mysqlId, mongoId: _id.toString() };
    });
}

async function updateAdoptionDogState(connection, adoptionMysqlId, adoption, nextStatus, compensate) {
    const dogMongoId = requireObjectId(adoption.id_cachorro);
    const dogMysqlId = await findMysqlId(connection, 'cachorro', dogMongoId);
    const dogCollection = collection('cachorros');
    const dogBefore = await dogCollection.findOne({ _id: dogMongoId });
    if (!dogBefore) throw new Error('O cachorro vinculado não foi encontrado no MongoDB.');

    const [dogs] = await connection.execute(
        'SELECT situacao FROM Cachorro WHERE id_cachorro = ? FOR UPDATE',
        [dogMysqlId]
    );
    if (!dogs[0]) throw new Error('O cachorro vinculado não foi encontrado no MySQL.');
    const [currentRows] = await connection.execute(
        'SELECT status, idcachorro FROM Adocao WHERE id_adocao = ? FOR UPDATE',
        [adoptionMysqlId]
    );
    const current = currentRows[0];
    if (!current) throw new Error('A adoção não foi encontrada no MySQL.');
    if (current.status !== adoption.status) {
        throw new Error('O status da solicitação mudou em outro acesso. Atualize a página antes de tentar novamente.');
    }
    if (
        (current.status === 'Cancelada' && nextStatus !== 'Cancelada')
        || (current.status === 'Concluída' && nextStatus !== 'Cancelada' && nextStatus !== 'Concluída')
        || (!['Em análise', 'Concluída', 'Cancelada'].includes(current.status) && nextStatus !== current.status)
        || (!['Concluída', 'Cancelada'].includes(nextStatus) && nextStatus !== current.status)
    ) {
        throw new Error('Esta transição de status da adoção não é permitida.');
    }
    if (current.status === 'Concluída' && nextStatus !== 'Concluída') {
        const [otherCompleted] = await connection.execute(
            `SELECT id_adocao FROM Adocao
             WHERE idcachorro = ? AND status = 'Concluída' AND id_adocao <> ?
             LIMIT 1 FOR UPDATE`,
            [current.idcachorro, adoptionMysqlId]
        );
        if (otherCompleted.length) {
            const [states] = await connection.execute(
                'SELECT previous_dog_situation FROM sync_adoption_state WHERE id_adocao = ? FOR UPDATE',
                [adoptionMysqlId]
            );
            if (states[0]?.previous_dog_situation) {
                await connection.execute(
                    `UPDATE sync_adoption_state SET previous_dog_situation = ?
                     WHERE id_adocao = ? AND previous_dog_situation IS NULL`,
                    [states[0].previous_dog_situation, otherCompleted[0].id_adocao]
                );
            }
        } else {
            const [states] = await connection.execute(
                `SELECT s.previous_dog_situation
                 FROM sync_adoption_state s
                 JOIN Adocao a ON a.id_adocao = s.id_adocao
                 WHERE a.idcachorro = ? AND s.previous_dog_situation IS NOT NULL
                 ORDER BY s.id_adocao DESC
                 LIMIT 1 FOR UPDATE`,
                [current.idcachorro]
            );
            if (!states[0]) throw new Error('A situação anterior do cachorro não está registrada para esta adoção.');
            const restoredSituation = states[0].previous_dog_situation;
            await connection.execute(
                'UPDATE Cachorro SET situacao = ? WHERE id_cachorro = ?',
                [restoredSituation, dogMysqlId]
            );
            compensate(() => restoreMongoDocument(dogCollection, dogBefore));
            const updateResult = await dogCollection.updateOne({ _id: dogMongoId }, { $set: { situacao: restoredSituation } });
            if (updateResult.matchedCount !== 1) throw new Error('A situação do cachorro não foi atualizada no MongoDB.');
        }
    } else if (current.status !== 'Concluída' && nextStatus === 'Concluída') {
        const [otherCompleted] = await connection.execute(
            `SELECT id_adocao FROM Adocao
             WHERE idcachorro = ? AND status = 'Concluída' AND id_adocao <> ?
             LIMIT 1 FOR UPDATE`,
            [current.idcachorro, adoptionMysqlId]
        );
        if (otherCompleted.length) {
            throw new Error('Este cachorro já possui outra adoção concluída.');
        }
        if (!completableDogSituations.includes(dogs[0].situacao)) {
            throw new Error('Este cachorro não está disponível para concluir a adoção.');
        }
        await connection.execute(
            `UPDATE sync_adoption_state SET previous_dog_situation = ?
             WHERE id_adocao = ?`,
            [otherCompleted.length ? null : dogs[0].situacao, adoptionMysqlId]
        );
        await connection.execute(
            'UPDATE Cachorro SET situacao = ? WHERE id_cachorro = ?',
            ['Adotado', dogMysqlId]
        );
        compensate(() => restoreMongoDocument(dogCollection, dogBefore));
        const updateResult = await dogCollection.updateOne({ _id: dogMongoId }, { $set: { situacao: 'Adotado' } });
        if (updateResult.matchedCount !== 1) throw new Error('A situação do cachorro não foi atualizada no MongoDB.');
    }
}

async function remove(entity, mongoId) {
    const config = entityConfig(entity);
    const _id = requireObjectId(mongoId);

    return runTransaction(async (connection, compensate) => {
        const mysqlId = await findMysqlId(connection, entity, _id);
        const mongoCollection = collection(config.collection);
        const mongoBefore = await mongoCollection.findOne({ _id });
        if (!mongoBefore) throw new Error(`O registro ${entity} não foi encontrado no MongoDB.`);

        if (entity === 'adocao') {
            await updateAdoptionDogState(connection, mysqlId, mongoBefore, 'Cancelada', compensate);
            const [stateRows] = await connection.execute(
                'SELECT previous_dog_situation FROM sync_adoption_state WHERE id_adocao = ?',
                [mysqlId]
            );
            const dogMysqlId = await findMysqlId(connection, 'cachorro', mongoBefore.id_cachorro);
            const [otherCompleted] = await connection.execute(
                `SELECT id_adocao FROM Adocao
                 WHERE idcachorro = ? AND status = 'Concluída' AND id_adocao <> ?
                 ORDER BY id_adocao
                 LIMIT 1 FOR UPDATE`,
                [dogMysqlId, mysqlId]
            );
            if (otherCompleted.length && stateRows[0]?.previous_dog_situation) {
                await connection.execute(
                    `UPDATE sync_adoption_state SET previous_dog_situation = ?
                     WHERE id_adocao = ? AND previous_dog_situation IS NULL`,
                    [stateRows[0].previous_dog_situation, otherCompleted[0].id_adocao]
                );
            }
        } else {
            const [records] = await connection.execute(
                `SELECT \`${config.primaryKey}\` FROM \`${config.table}\`
                 WHERE \`${config.primaryKey}\` = ? FOR UPDATE`,
                [mysqlId]
            );
            if (!records.length) throw new Error(`O registro ${entity} não foi encontrado no MySQL.`);
        }

        let deleteConfirmed = false;
        compensate(async () => {
            if (!deleteConfirmed && await mongoCollection.findOne({ _id })) return;
            await mongoCollection.insertOne(mongoBefore);
        });
        const deleteResult = await mongoCollection.deleteOne({ _id });
        deleteConfirmed = deleteResult.deletedCount === 1;
        if (!deleteConfirmed) throw new Error(`O registro ${entity} não foi removido do MongoDB.`);
        await connection.execute(
            `DELETE FROM \`${config.table}\` WHERE \`${config.primaryKey}\` = ?`,
            [mysqlId]
        );
        await connection.execute(
            'DELETE FROM sync_entity_map WHERE entity_type = ? AND mysql_id = ?',
            [config.mapType, mysqlId]
        );
        return { mysqlId, mongoId: _id.toString() };
    });
}

module.exports = {
    create,
    findMongoId,
    findMysqlId,
    remove,
    update
};

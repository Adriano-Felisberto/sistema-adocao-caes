require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT) || 3306,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'projeto',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

async function connectDatabase() {
    let connection;
    try {
        connection = await pool.getConnection();
        await connection.query('SELECT 1');
        await connection.query(`
            CREATE TABLE IF NOT EXISTS auth_accounts (
                id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                phone VARCHAR(15) NOT NULL,
                password_hash VARCHAR(60) NOT NULL,
                mongo_adopter_id CHAR(24) NOT NULL,
                status VARCHAR(16) NOT NULL DEFAULT 'pending',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                UNIQUE KEY uq_auth_accounts_phone (phone),
                UNIQUE KEY uq_auth_accounts_mongo_adopter (mongo_adopter_id),
                KEY idx_auth_accounts_status (status)
            )
        `);
        await connection.query(`
            CREATE TABLE IF NOT EXISTS sync_entity_map (
                entity_type VARCHAR(16) NOT NULL,
                mysql_id BIGINT UNSIGNED NOT NULL,
                mongo_id CHAR(24) NOT NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (entity_type, mysql_id),
                UNIQUE KEY uq_sync_entity_mongo_id (entity_type, mongo_id)
            )
        `);
        await connection.query(`
            CREATE TABLE IF NOT EXISTS sync_adoption_state (
                id_adocao INT NOT NULL,
                previous_dog_situation VARCHAR(30) NULL,
                PRIMARY KEY (id_adocao),
                CONSTRAINT fk_sync_adoption_state_adoption
                    FOREIGN KEY (id_adocao) REFERENCES Adocao (id_adocao)
                    ON DELETE CASCADE
            )
        `);
        await connection.query(`
            CREATE TABLE IF NOT EXISTS sync_dog_photos (
                id_cachorro INT NOT NULL,
                posicao TINYINT UNSIGNED NOT NULL,
                caminho VARCHAR(255) NOT NULL,
                PRIMARY KEY (id_cachorro, posicao),
                CONSTRAINT fk_sync_dog_photos_dog
                    FOREIGN KEY (id_cachorro) REFERENCES Cachorro (id_cachorro)
                    ON DELETE CASCADE
            )
        `);
        console.log('Banco de dados MySQL conectado com sucesso!');
        return pool;
    } catch (error) {
        console.error('Nao foi possivel conectar ao banco de dados MySQL:', error.message);
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }
}

connectDatabase.pool = pool;

module.exports = connectDatabase;

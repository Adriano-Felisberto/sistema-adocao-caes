const pool = require('../config/mySql').pool;
const normalizePhone = require('../utils/phone');

async function findByPhone(phone) {
    const [rows] = await pool.execute(
        'SELECT id, phone, password_hash, mongo_adopter_id, status FROM auth_accounts WHERE phone = ? LIMIT 1',
        [phone]
    );
    return rows[0] || null;
}

async function legacyPhoneExists(phone) {
    try {
        const [rows] = await pool.execute('SELECT phone FROM users');
        return rows.some((row) => normalizePhone(row.phone) === phone);
    } catch (error) {
        if (error.code === 'ER_NO_SUCH_TABLE') return false;
        throw error;
    }
}

async function createPendingAccount({ phone, passwordHash, adopterId }) {
    const [result] = await pool.execute(
        `INSERT INTO auth_accounts (phone, password_hash, mongo_adopter_id, status)
         VALUES (?, ?, ?, 'pending')`,
        [phone, passwordHash, adopterId]
    );

    return {
        id: result.insertId,
        phone,
        password_hash: passwordHash,
        mongo_adopter_id: adopterId.toString(),
        status: 'pending'
    };
}

async function activateAccount(id, adopterId) {
    const [result] = await pool.execute(
        `UPDATE auth_accounts
         SET status = 'active'
         WHERE id = ? AND mongo_adopter_id = ? AND status = 'pending'`,
        [id, adopterId.toString()]
    );

    if (result.affectedRows === 1) return true;

    const [rows] = await pool.execute(
        `SELECT id FROM auth_accounts
         WHERE id = ? AND mongo_adopter_id = ? AND status = 'active'
         LIMIT 1`,
        [id, adopterId.toString()]
    );
    return rows.length === 1;
}

async function findActiveByPhone(phone) {
    const [rows] = await pool.execute(
        `SELECT id, mongo_adopter_id FROM auth_accounts
         WHERE phone = ? AND status = 'active' LIMIT 1`,
        [phone]
    );
    return rows[0] || null;
}

async function findActiveById(id) {
    if (!/^\d+$/.test(String(id))) return null;

    const [rows] = await pool.execute(
        `SELECT id, mongo_adopter_id FROM auth_accounts
         WHERE id = ? AND status = 'active' LIMIT 1`,
        [id]
    );
    return rows[0] || null;
}

module.exports = {
    activateAccount,
    createPendingAccount,
    findActiveById,
    findActiveByPhone,
    findByPhone,
    legacyPhoneExists
};

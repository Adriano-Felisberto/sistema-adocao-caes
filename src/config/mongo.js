require('dotenv').config();
const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/adocao_cachorros';

async function connectDatabase() {
    try {
        await mongoose.connect(uri);
        console.log('Banco de dados conectado com sucesso!');
    } catch (error) {
        console.error('Nao foi possivel conectar ao banco de dados:', error.message);
        throw error;
    }
}

module.exports = connectDatabase;
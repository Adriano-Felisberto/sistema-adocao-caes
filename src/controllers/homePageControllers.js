const catalog = require('../models/catalogRepository');

exports.paginaInicial = async (req, res) => {
    try {
        const dogs = await catalog.listDogsForDisplay({}, 3);
        return res.render('homePage', { dogs });
    } catch (error) {
        console.error('Erro ao carregar cachorros da página inicial:', error.message);
        return res.status(500).render('dataError');
    }
};
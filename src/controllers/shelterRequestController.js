const catalog = require('../models/catalogRepository');
const shelterRepository = require('../models/shelterRepository');
const establishSession = require('../utils/authSession');
const normalizePhone = require('../utils/phone');

function shelterValues(body = {}) {
    return {
        nome: typeof body.nome === 'string' ? body.nome.trim() : '',
        endereco: typeof body.endereco === 'string' ? body.endereco.trim() : '',
        telefone: typeof body.telefone === 'string' ? body.telefone.trim() : ''
    };
}

async function renderForm(res, status, error, values) {
    try {
        const shelters = await catalog.listSheltersForDisplay();
        return res.status(status).render('shelterRegister', { shelters, error, values });
    } catch (loadError) {
        console.error('Erro ao consultar abrigos cadastrados:', loadError.message);
        return res.status(500).render('dataError');
    }
}

exports.form = async (req, res) => {
    return renderForm(res, 200, null, { nome: '', endereco: '', telefone: '' });
};

exports.submit = async (req, res) => {
    const values = shelterValues(req.body || {});
    if (
        values.nome.length < 2
        || values.nome.length > 100
        || values.endereco.length < 3
        || values.endereco.length > 200
        || values.telefone.length > 25
        || !normalizePhone(values.telefone)
    ) {
        return renderForm(res, 400, 'Confira o nome, o endereço e o telefone do abrigo.', values);
    }

    try {
        const { mongoId } = await shelterRepository.createShelter(values);
        try {
            await establishSession(req, { shelterMongoId: mongoId });
        } catch (error) {
            console.error('Abrigo cadastrado, mas a sessão não pôde ser iniciada:', error.message);
            return renderForm(
                res,
                500,
                'O cadastro foi concluído. Entre usando o nome e o telefone do abrigo.',
                values
            );
        }
        return res.redirect('/shelter/dashboard');
    } catch (error) {
        console.error('Erro ao cadastrar abrigo:', error.message);
        return renderForm(
            res,
            error.code === 'SHELTER_EXISTS' ? 409 : 500,
            error.message,
            values
        );
    }
};

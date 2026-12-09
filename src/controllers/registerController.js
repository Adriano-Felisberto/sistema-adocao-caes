const mongoose = require('mongoose');
const adopterRepository = require('../models/adopterRepository');
const establishSession = require('../utils/authSession');
const normalizePhone = require('../utils/phone');

function formValues(body = {}) {
    return {
        nome: typeof body.nome === 'string' ? body.nome.trim() : '',
        cpf: typeof body.cpf === 'string' ? body.cpf.trim() : '',
        endereco: typeof body.endereco === 'string' ? body.endereco.trim() : '',
        telefone: typeof body.telefone === 'string' ? body.telefone.trim() : ''
    };
}

function renderForm(res, status, error, values) {
    return res.status(status).render('register', { error, values });
}

exports.paginaInicial = (req, res) => {
    if (req.session.shelterMongoId) return res.redirect('/shelter/dashboard');
    if (req.session.adopterMongoId) return res.redirect('/account');
    return res.render('register', {
        error: null,
        values: { nome: '', cpf: '', endereco: '', telefone: '' }
    });
};

exports.cadastrar = async (req, res) => {
    const values = formValues(req.body || {});
    const cpf = values.cpf.replace(/\D/g, '');
    const termsAccepted = req.body?.acceptTerms === 'on';

    if (
        values.nome.length < 2
        || values.nome.length > 100
        || !/^\d{11}$/.test(cpf)
        || values.endereco.length < 3
        || values.endereco.length > 200
        || !normalizePhone(values.telefone)
        || values.telefone.length > 20
        || !termsAccepted
    ) {
        return renderForm(res, 400, 'Confira os dados e o aceite antes de continuar.', values);
    }

    try {
        if (await adopterRepository.cpfExists(cpf)) {
            return renderForm(
                res,
                409,
                'Já existe um registro com esse CPF. Se o perfil estiver no MongoDB, entre; caso contrário, procure a equipe responsável.',
                values
            );
        }

        const adopterId = new mongoose.Types.ObjectId();
        await adopterRepository.createAdopter(adopterId, {
            cpf,
            endereco: values.endereco,
            nome: values.nome,
            telefone: values.telefone
        });

        try {
            await establishSession(req, { adopterMongoId: adopterId.toString() });
        } catch (error) {
            console.error('Perfil criado, mas a sessão não pôde ser iniciada:', error.message);
            return renderForm(
                res,
                500,
                'O cadastro foi concluído. Entre usando seu nome e CPF para continuar.',
                values
            );
        }

        return res.redirect('/account');
    } catch (error) {
        console.error('Erro ao cadastrar adotante:', error.message);
        return renderForm(res, 500, 'Não foi possível concluir o cadastro. Tente novamente.', values);
    }
};

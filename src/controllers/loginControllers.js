const adopterRepository = require('../models/adopterRepository');
const shelterRepository = require('../models/shelterRepository');
const establishSession = require('../utils/authSession');
const normalizePhone = require('../utils/phone');

function loginValues(body = {}) {
    return {
        nome: typeof body.nome === 'string' ? body.nome.trim() : '',
        cpf: typeof body.cpf === 'string' ? body.cpf.trim() : '',
        shelterName: typeof body.shelterName === 'string' ? body.shelterName.trim() : '',
        shelterPhone: typeof body.shelterPhone === 'string' ? body.shelterPhone.trim() : ''
    };
}

exports.paginaInicial = (req, res) => {
    if (req.session.shelterMongoId) return res.redirect('/shelter/dashboard');
    if (req.session.adopterMongoId) return res.redirect('/account');
    return res.render('index', {
        error: null,
        values: { nome: '', cpf: '', shelterName: '', shelterPhone: '' }
    });
};

exports.autenticar = async (req, res) => {
    const values = loginValues(req.body || {});
    try {
        if (req.body?.role === 'adopter') {
            const cpf = values.cpf.replace(/\D/g, '');
            if (values.nome.length < 2 || values.nome.length > 100 || !/^\d{11}$/.test(cpf)) {
                return res.status(400).render('index', {
                    error: 'Informe o nome e um CPF válido.',
                    values
                });
            }

            const adopter = await adopterRepository.findForLogin(values.nome, cpf);
            if (!adopter) {
                return res.status(401).render('index', {
                    error: 'Não foi possível validar os dados informados.',
                    values
                });
            }
            await establishSession(req, { adopterMongoId: adopter._id.toString() });
            return res.redirect('/account');
        }

        if (req.body?.role === 'shelter') {
            const phone = normalizePhone(values.shelterPhone);
            if (values.shelterName.length < 2 || values.shelterName.length > 100 || !phone) {
                return res.status(400).render('index', {
                    error: 'Informe o nome e um telefone válido do abrigo.',
                    values
                });
            }

            const shelter = await shelterRepository.findForLogin(values.shelterName, phone);
            if (!shelter) {
                return res.status(401).render('index', {
                    error: 'Não foi possível validar os dados informados.',
                    values
                });
            }
            await establishSession(req, { shelterMongoId: shelter._id.toString() });
            return res.redirect('/shelter/dashboard');
        }

        return res.status(400).render('index', {
            error: 'Selecione o tipo de acesso.',
            values
        });
    } catch (error) {
        console.error('Erro ao autenticar usuário:', error.message);
        return res.status(500).render('index', {
            error: 'Não foi possível concluir o login. Tente novamente.',
            values
        });
    }
};

exports.sair = (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            console.error('Não foi possível encerrar a sessão:', error.message);
            return res.status(500).send('Não foi possível sair da conta. Tente novamente.');
        }

        res.clearCookie('connect.sid');
        return res.redirect('/');
    });
};

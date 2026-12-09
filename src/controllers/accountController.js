const adopterRepository = require('../models/adopterRepository');
const { consumeFlash } = require('../utils/flashMessage');
const whatsappPhone = require('../utils/whatsappPhone');

exports.dashboard = async (req, res) => {
    try {
        const data = await adopterRepository.accountData(req.session.adopterMongoId);
        if (!data) {
            return req.session.destroy((error) => {
                if (error) {
                    console.error('Não foi possível encerrar uma sessão sem perfil válido:', error.message);
                    return res.status(500).send('Não foi possível validar o perfil. Tente novamente.');
                }
                res.clearCookie('connect.sid');
                return res.redirect('/login');
            });
        }

        const adoptions = data.adoptions.map((entry) => ({
            ...entry,
            shelterWhatsApp: entry.shelter ? whatsappPhone(entry.shelter.telefone) : null
        }));
        return res.render('account', { ...data, adoptions, flash: consumeFlash(req) });
    } catch (error) {
        console.error('Erro ao carregar a conta do adotante:', error.message);
        return res.status(500).render('dataError');
    }
};

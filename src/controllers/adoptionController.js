const adoptionRepository = require('../models/adoptionRepository');
const { setFlash } = require('../utils/flashMessage');

function isObjectId(value) {
    return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

exports.request = async (req, res) => {
    const dogId = req.params.id;
    const observations = typeof req.body?.observacoes === 'string' ? req.body.observacoes.trim() : '';
    if (!isObjectId(dogId)) {
        setFlash(req, 'error', 'O cachorro selecionado não é válido.');
        return res.redirect('/dogs');
    }
    if (observations.length > 255) {
        setFlash(req, 'error', 'A mensagem ao abrigo deve ter no máximo 255 caracteres.');
        return res.redirect(`/dogs/${dogId}`);
    }

    try {
        await adoptionRepository.requestAdoption(req.session.adopterMongoId, dogId, observations);
        setFlash(req, 'success', 'Sua solicitação foi enviada ao abrigo e está em análise.');
        return res.redirect('/account');
    } catch (error) {
        console.error('Erro ao criar solicitação de adoção:', error.message);
        const message = error.message.includes('disponível')
            || error.message.includes('solicitação')
            || error.message.includes('histórico')
            || error.message.includes('vínculo')
            || error.message.includes('abrigo')
            ? error.message
            : 'Não foi possível enviar a solicitação. Tente novamente mais tarde.';
        setFlash(req, 'error', message);
        return res.redirect(`/dogs/${dogId}`);
    }
};

exports.cancelForAdopter = async (req, res) => {
    try {
        await adoptionRepository.cancelForAdopter(req.session.adopterMongoId, req.params.id);
        setFlash(req, 'success', 'Sua solicitação foi cancelada.');
    } catch (error) {
        console.error('Erro ao cancelar solicitação pelo adotante:', error.message);
        setFlash(req, 'error', 'Não foi possível cancelar a solicitação. Atualize a página e tente novamente.');
    }
    return res.redirect('/account');
};

exports.reviewForShelter = async (req, res) => {
    try {
        const result = await adoptionRepository.updateForShelter(
            req.session.shelterMongoId,
            req.params.id,
            req.body?.status
        );
        let message;
        if (result.previousStatus === 'Concluída') {
            message = 'A adoção foi cancelada. A situação do cachorro foi restaurada quando não havia outra adoção concluída; os demais status foram preservados.';
        } else if (req.body.status === 'Concluída') {
            message = 'A adoção foi concluída e a situação do cachorro foi atualizada nos dois bancos.';
        } else {
            message = 'A solicitação foi cancelada sem alterar o status de outras adoções.';
        }
        setFlash(
            req,
            'success',
            message
        );
    } catch (error) {
        console.error('Erro ao atualizar solicitação pelo abrigo:', error.message);
        const message = error.message.includes('disponível')
            || error.message.includes('outra adoção')
            || error.message.includes('histórico')
            || error.message.includes('pertence')
            || error.message.includes('em análise')
            || error.message.includes('situação anterior')
            ? error.message
            : 'Não foi possível atualizar a solicitação. Atualize a página e tente novamente.';
        setFlash(req, 'error', message);
    }
    return res.redirect('/shelter/dashboard');
};

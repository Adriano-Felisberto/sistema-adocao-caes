const shelterRepository = require('../models/shelterRepository');
const adoptionRepository = require('../models/adoptionRepository');
const normalizePhone = require('../utils/phone');
const dogPhotos = require('../utils/dogPhotos');
const { consumeFlash } = require('../utils/flashMessage');

const dogSituations = [
    'Disponível',
    'Disponível para adoção',
    'Em processo de adoção',
    'Adotado',
    'bem'
];

async function renderDashboard(req, res, status = 200, error = null, success = null) {
    const data = await shelterRepository.dashboard(req.session.shelterMongoId);
    if (!data) return res.status(404).render('notFound');
    const adoptionApplications = await adoptionRepository.listForShelter(
        req.session.shelterMongoId,
        data.isLinked
    );
    return res.status(status).render('shelterDashboard', {
        ...data,
        adoptionApplications,
        flash: consumeFlash(req),
        error,
        success
    });
}

function shelterValues(body = {}) {
    return {
        nome: typeof body.nome === 'string' ? body.nome.trim() : '',
        endereco: typeof body.endereco === 'string' ? body.endereco.trim() : '',
        telefone: typeof body.telefone === 'string' ? body.telefone.trim() : ''
    };
}

function dogValues(body = {}) {
    const idade = typeof body.idade === 'string' ? Number(body.idade) : body.idade;
    return {
        nome: typeof body.nome === 'string' ? body.nome.trim() : '',
        raca: typeof body.raca === 'string' ? body.raca.trim() : '',
        sexo: typeof body.sexo === 'string' ? body.sexo.trim() : '',
        porte: typeof body.porte === 'string' ? body.porte.trim() : '',
        idade,
        cor: typeof body.cor === 'string' ? body.cor.trim() : '',
        situacao: typeof body.situacao === 'string' ? body.situacao.trim() : '',
        vacinado: body.vacinado === 'true' ? true : body.vacinado === 'false' ? false : null
    };
}

function validShelter(shelter) {
    return shelter.nome.length >= 2
        && shelter.nome.length <= 100
        && shelter.endereco.length >= 3
        && shelter.endereco.length <= 200
        && shelter.telefone.length <= 25
        && Boolean(normalizePhone(shelter.telefone));
}

function validDog(dog, existingSituation) {
    return dog.nome.length >= 1
        && dog.nome.length <= 100
        && dog.raca.length >= 1
        && dog.raca.length <= 100
        && dog.sexo.length >= 1
        && dog.sexo.length <= 10
        && dog.porte.length >= 1
        && dog.porte.length <= 20
        && Number.isInteger(dog.idade)
        && dog.idade >= 0
        && dog.cor.length >= 1
        && dog.cor.length <= 50
        && dog.situacao.length >= 1
        && dog.situacao.length <= 30
        && (dogSituations.includes(dog.situacao) || dog.situacao === existingSituation)
        && (typeof dog.vacinado === 'boolean');
}

async function requireLinkedShelter(req, res) {
    const data = await shelterRepository.dashboard(req.session.shelterMongoId);
    if (!data) {
        res.status(404).render('notFound');
        return null;
    }
    if (!data.isLinked) {
        await renderDashboard(
            req,
            res,
            409,
            'Este abrigo é um registro histórico sem vínculo entre os bancos. Não é possível editá-lo até concluir o pareamento.'
        );
        return null;
    }
    return data;
}

exports.dashboard = async (req, res) => {
    try {
        return await renderDashboard(req, res);
    } catch (error) {
        console.error('Erro ao carregar painel do abrigo:', error.message);
        return res.status(500).render('dataError');
    }
};

exports.uploadDogPhotos = (req, res, next) => {
    dogPhotos.parseUploads(req, res, (error) => {
        if (!error) return next();

        (async () => {
            try {
                await dogPhotos.removeUploads(req.files || []);
            } catch (cleanupError) {
                console.error('Erro ao limpar fotos após falha no upload:', cleanupError.message);
                return renderDashboard(
                    req,
                    res,
                    500,
                    `O envio das fotos falhou e não foi possível limpar os arquivos temporários: ${cleanupError.message}`
                );
            }

            const message = error.code === 'LIMIT_FILE_SIZE'
                ? 'Cada foto deve ter no máximo 5 MB.'
                : error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE'
                    ? `Envie no máximo ${dogPhotos.MAX_DOG_PHOTOS} fotos por cachorro.`
                    : error.message;
            return renderDashboard(req, res, 400, message);
        })().catch(next);
    });
};

exports.updateShelter = async (req, res) => {
    try {
        const data = await requireLinkedShelter(req, res);
        if (!data) return;
        const values = shelterValues(req.body);
        if (!validShelter(values)) {
            return renderDashboard(req, res, 400, 'Confira o nome, o endereço e o telefone do abrigo.');
        }
        await shelterRepository.updateShelter(req.session.shelterMongoId, values);
        return renderDashboard(req, res, 200, null, 'Dados do abrigo atualizados nos dois bancos.');
    } catch (error) {
        console.error('Erro ao atualizar abrigo:', error.message);
        return renderDashboard(req, res, 500, `Não foi possível atualizar o abrigo: ${error.message}`);
    }
};

exports.addDog = async (req, res) => {
    const files = req.files || [];
    try {
        const data = await requireLinkedShelter(req, res);
        if (!data) {
            try {
                await dogPhotos.removeUploads(files);
            } catch (cleanupError) {
                console.error('Erro ao limpar fotos de abrigo sem vínculo:', cleanupError.message);
            }
            return;
        }
        const dog = dogValues(req.body);
        if (!validDog(dog)) {
            try {
                await dogPhotos.removeUploads(files);
            } catch (cleanupError) {
                console.error('Erro ao limpar fotos de cadastro inválido:', cleanupError.message);
                return renderDashboard(
                    req,
                    res,
                    500,
                    `Os dados do cachorro são inválidos e não foi possível limpar as fotos: ${cleanupError.message}`
                );
            }
            return renderDashboard(req, res, 400, 'Confira todos os dados do cachorro.');
        }
        const photos = await dogPhotos.validateUploads(files);
        await shelterRepository.addDog(req.session.shelterMongoId, dog, photos);
        return renderDashboard(req, res, 200, null, 'Cachorro cadastrado nos dois bancos.');
    } catch (error) {
        console.error('Erro ao cadastrar cachorro pelo painel do abrigo:', error.message);
        if (error.code === 'DUAL_DB_RECONCILIATION_REQUIRED') {
            return renderDashboard(
                req,
                res,
                500,
                `O resultado da gravação nos bancos é incerto. As fotos foram preservadas para reconciliação manual. ${error.message}`
            );
        }
        try {
            await dogPhotos.removeUploads(files);
        } catch (cleanupError) {
            console.error('Erro ao limpar fotos após falha no cadastro:', cleanupError.message);
            return renderDashboard(
                req,
                res,
                500,
                `Não foi possível cadastrar o cachorro: ${error.message}. Também falhou a limpeza das fotos: ${cleanupError.message}`
            );
        }
        return renderDashboard(req, res, 500, `Não foi possível cadastrar o cachorro: ${error.message}`);
    }
};

exports.updateDog = async (req, res) => {
    try {
        const data = await requireLinkedShelter(req, res);
        if (!data) return;
        const dog = dogValues(req.body);
        const existingDog = data.dogs.find((entry) => entry._id.toString() === req.params.id);
        if (!validDog(dog, existingDog?.situacao)) {
            return renderDashboard(req, res, 400, 'Confira todos os dados do cachorro.');
        }
        await shelterRepository.updateDog(req.session.shelterMongoId, req.params.id, dog);
        return renderDashboard(req, res, 200, null, 'Dados do cachorro atualizados nos dois bancos.');
    } catch (error) {
        console.error('Erro ao atualizar cachorro pelo painel do abrigo:', error.message);
        return renderDashboard(req, res, 500, `Não foi possível atualizar o cachorro: ${error.message}`);
    }
};

exports.removeDog = async (req, res) => {
    try {
        const data = await requireLinkedShelter(req, res);
        if (!data) return;
        await shelterRepository.removeDog(req.session.shelterMongoId, req.params.id);
        return renderDashboard(req, res, 200, null, 'Cachorro removido dos dois bancos.');
    } catch (error) {
        console.error('Erro ao remover cachorro pelo painel do abrigo:', error.message);
        if (error.code === 'DOG_PHOTO_CLEANUP_FAILED') {
            return renderDashboard(req, res, 200, null, error.message);
        }
        return renderDashboard(req, res, 500, `Não foi possível remover o cachorro: ${error.message}`);
    }
};

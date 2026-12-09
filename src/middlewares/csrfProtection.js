const crypto = require('crypto');
const dogPhotos = require('../utils/dogPhotos');

async function verifyCsrfToken(req, res, next) {
    if (req.method !== 'POST') return next();

    const submittedToken = req.body?._csrf;
    const expectedToken = req.session.csrfToken;
    const valid = typeof submittedToken === 'string'
        && submittedToken.length === expectedToken.length
        && crypto.timingSafeEqual(Buffer.from(submittedToken), Buffer.from(expectedToken));

    if (!valid) {
        try {
            await dogPhotos.removeUploads(req.files || []);
        } catch (error) {
            console.error('Erro ao limpar fotos após falha de CSRF:', error.message);
            return res.status(500).send('Não foi possível validar o formulário nem limpar os arquivos enviados.');
        }
        return res.status(403).send('Sessão expirada ou formulário inválido. Atualize a página e tente novamente.');
    }

    return next();
}

function csrfProtection(req, res, next) {
    if (!req.session.csrfToken) {
        req.session.csrfToken = crypto.randomBytes(32).toString('hex');
    }

    res.locals.csrfToken = req.session.csrfToken;

    if (req.method !== 'POST') return next();
    if (req.is('multipart/form-data')) return next();
    return verifyCsrfToken(req, res, next);
}

csrfProtection.verify = verifyCsrfToken;

module.exports = csrfProtection;

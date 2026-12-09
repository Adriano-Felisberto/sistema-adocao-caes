function setFlash(req, type, message) {
    req.session.flashMessage = { type, message };
}

function consumeFlash(req) {
    const message = req.session.flashMessage || null;
    delete req.session.flashMessage;
    return message;
}

module.exports = { consumeFlash, setFlash };

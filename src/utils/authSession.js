function establishSession(req, sessionData) {
    return new Promise((resolve, reject) => {
        req.session.regenerate((regenerateError) => {
            if (regenerateError) return reject(regenerateError);

            Object.assign(req.session, sessionData);
            return req.session.save((saveError) => {
                if (saveError) return reject(saveError);
                return resolve();
            });
        });
    });
}

module.exports = establishSession;

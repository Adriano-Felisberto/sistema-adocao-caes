function requireShelterAuth(req, res, next) {
    if (!req.session.shelterMongoId) return res.redirect('/login');
    return next();
}

module.exports = requireShelterAuth;

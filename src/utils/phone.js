function normalizePhone(value) {
    if (typeof value !== 'string') return null;

    const digits = value.replace(/\D/g, '');
    return /^\d{8,15}$/.test(digits) ? digits : null;
}

module.exports = normalizePhone;

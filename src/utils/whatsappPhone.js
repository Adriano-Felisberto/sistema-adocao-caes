const normalizePhone = require('./phone');

function whatsappPhone(value) {
    const digits = normalizePhone(value);
    if (!digits) return null;

    if (digits.length === 10 || digits.length === 11) return `55${digits}`;
    if (/^55\d{10,11}$/.test(digits)) return digits;
    return null;
}

module.exports = whatsappPhone;

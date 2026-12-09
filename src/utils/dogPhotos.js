const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const MAX_DOG_PHOTOS = 5;
const uploadDirectory = path.resolve(__dirname, '../../public/uploads/dogs');
const imageTypes = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp'
};

fs.mkdirSync(uploadDirectory, { recursive: true });

const upload = multer({
    storage: multer.diskStorage({
        destination: uploadDirectory,
        filename(req, file, callback) {
            callback(null, `${crypto.randomUUID()}${imageTypes[file.mimetype] || ''}`);
        }
    }),
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: MAX_DOG_PHOTOS
    },
    fileFilter(req, file, callback) {
        if (!Object.hasOwn(imageTypes, file.mimetype)) {
            return callback(new Error('Envie imagens nos formatos JPEG, PNG ou WebP.'));
        }
        return callback(null, true);
    }
});

function isValidImageSignature(buffer, mimeType) {
    if (mimeType === 'image/jpeg') {
        return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mimeType === 'image/png') {
        return buffer.length >= 8
            && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    }
    return mimeType === 'image/webp'
        && buffer.length >= 12
        && buffer.toString('ascii', 0, 4) === 'RIFF'
        && buffer.toString('ascii', 8, 12) === 'WEBP';
}

async function validateUploads(files = []) {
    if (!Array.isArray(files) || files.length > MAX_DOG_PHOTOS) {
        throw new Error(`Você pode enviar no máximo ${MAX_DOG_PHOTOS} fotos por cachorro.`);
    }

    for (const file of files) {
        const handle = await fs.promises.open(file.path, 'r');
        try {
            const header = Buffer.alloc(12);
            const { bytesRead } = await handle.read(header, 0, header.length, 0);
            if (!isValidImageSignature(header.subarray(0, bytesRead), file.mimetype)) {
                throw new Error(`O arquivo "${file.originalname}" não é uma imagem válida.`);
            }
        } finally {
            await handle.close();
        }
    }

    return files.map((file) => `/uploads/dogs/${path.basename(file.filename)}`);
}

function validateReferences(references = []) {
    if (!Array.isArray(references) || references.length > MAX_DOG_PHOTOS) {
        throw new Error(`O cachorro pode ter no máximo ${MAX_DOG_PHOTOS} fotos.`);
    }
    for (const reference of references) {
        if (typeof reference !== 'string' || !/^\/uploads\/dogs\/[a-f\d-]{36}\.(?:jpg|png|webp)$/i.test(reference)) {
            throw new Error('Uma das referências de foto do cachorro é inválida.');
        }
    }
    return references;
}

async function removeUploads(files = []) {
    const errors = [];
    for (const file of files) {
        try {
            await fs.promises.unlink(file.path);
        } catch (error) {
            if (error.code !== 'ENOENT') errors.push(error);
        }
    }
    if (errors.length) {
        throw new Error(`Não foi possível remover ${errors.length} arquivo(s) de foto: ${
            errors.map((error) => error.message).join('; ')
        }`);
    }
}

async function removeStoredPhotos(references = []) {
    const validReferences = validateReferences(references);
    await removeUploads(validReferences.map((reference) => ({
        path: path.join(uploadDirectory, path.basename(reference))
    })));
}

module.exports = {
    MAX_DOG_PHOTOS,
    parseUploads: upload.array('fotos', MAX_DOG_PHOTOS),
    removeUploads,
    removeStoredPhotos,
    validateReferences,
    validateUploads
};

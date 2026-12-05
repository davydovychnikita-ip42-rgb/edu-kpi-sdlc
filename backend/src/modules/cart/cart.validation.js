const { BadRequestError } = require('../../shared/errors/AppError');

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateAddItemInput(body = {}) {
    const { productId } = body;
    const quantity = body.quantity !== undefined ? Number(body.quantity) : 1;

    if (!productId || typeof productId !== 'string' || !UUID_REGEX.test(productId.trim())) {
        throw new BadRequestError('Вкажіть коректний productId у форматі UUID');
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new BadRequestError('Кількість товару (quantity) має бути цілим числом більше 0');
    }

    return {
        productId: productId.trim(),
        quantity,
    };
}

function validateUpdateQuantityInput(body = {}) {
    const quantity = Number(body.quantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new BadRequestError('Кількість товару (quantity) має бути цілим числом більше 0');
    }

    return { quantity };
}

module.exports = {
    validateAddItemInput,
    validateUpdateQuantityInput,
};
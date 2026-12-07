const { BadRequestError } = require('../../shared/errors/AppError');

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(value) {
    return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

function validateSendMessageInput(body = {}) {
    const { receiverId, orderId, messageText } = body;

    if (!isValidUUID(receiverId)) {
        throw new BadRequestError('Вкажіть коректний receiverId у форматі UUID');
    }

    let normalizedOrderId = null;
    if (orderId !== undefined && orderId !== null && orderId !== '') {
        if (!isValidUUID(orderId)) {
            throw new BadRequestError('Поле orderId має бути валідним UUID');
        }
        normalizedOrderId = orderId.trim();
    }

    if (typeof messageText !== 'string' || messageText.trim().length === 0) {
        throw new BadRequestError('Текст повідомлення не може бути порожнім');
    }

    if (messageText.trim().length > 2000) {
        throw new BadRequestError('Текст повідомлення не може перевищувати 2000 символів');
    }

    return {
        receiverId: receiverId.trim(),
        orderId: normalizedOrderId,
        messageText: messageText.trim(),
    };
}

function validateDialogQuery(peerId, query = {}) {
    if (!isValidUUID(peerId)) {
        throw new BadRequestError('Некоректний ідентифікатор співрозмовника (UUID)');
    }

    const limit = query.limit !== undefined ? parseInt(query.limit, 10) : 50;
    const offset = query.offset !== undefined ? parseInt(query.offset, 10) : 0;

    if (Number.isNaN(limit) || limit < 1 || limit > 100) {
        throw new BadRequestError('Параметр limit має бути в межах від 1 до 100');
    }

    if (Number.isNaN(offset) || offset < 0) {
        throw new BadRequestError('Параметр offset має бути не менше 0');
    }

    let normalizedOrderId = null;
    if (query.orderId !== undefined && query.orderId !== null && query.orderId !== '') {
        if (!isValidUUID(query.orderId)) {
            throw new BadRequestError('Параметр orderId має бути валідним UUID');
        }
        normalizedOrderId = query.orderId.trim();
    }

    return {
        peerId: peerId.trim(),
        orderId: normalizedOrderId,
        limit,
        offset,
    };
}

function validateOrderIdParam(orderId) {
    if (!isValidUUID(orderId)) {
        throw new BadRequestError('Некоректний ідентифікатор замовлення (UUID)');
    }
    return orderId.trim();
}

module.exports = {
    isValidUUID,
    validateSendMessageInput,
    validateDialogQuery,
    validateOrderIdParam,
};
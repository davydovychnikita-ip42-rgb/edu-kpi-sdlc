const crypto = require('crypto');
const { BadRequestError, UnauthorizedError } = require('../../shared/errors/AppError');

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_WEBHOOK_STATUSES = ['SUCCESS', 'FAILED', 'REFUNDED'];

function getWebhookSecret() {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!secret) {
        throw new Error('PAYMENT_WEBHOOK_SECRET is not defined in environment variables');
    }
    return secret;
}

function signWebhookPayload(rawPayload) {
    const payloadString =
        typeof rawPayload === 'string' ? rawPayload : JSON.stringify(rawPayload);

    return crypto
        .createHmac('sha256', getWebhookSecret())
        .update(payloadString, 'utf8')
        .digest('hex');
}

function verifyWebhookSignature(rawBody, signatureHeader) {
    if (!signatureHeader || typeof signatureHeader !== 'string') {
        throw new UnauthorizedError('Відсутній криптографічний підпис вебхука (x-payment-signature)');
    }

    if (!rawBody) {
        throw new BadRequestError('Порожнє тіло вебхука');
    }

    const expectedSignature = signWebhookPayload(rawBody);
    const providedBuffer = Buffer.from(signatureHeader.trim(), 'utf8');
    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

    if (
        providedBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
    ) {
        throw new UnauthorizedError('Недійсний криптографічний підпис вебхука');
    }
}

function validateWebhookPayload(body = {}) {
    const { orderId, externalTransactionId, status } = body;
    const amount = Number(body.amount);

    if (!orderId || typeof orderId !== 'string' || !UUID_REGEX.test(orderId.trim())) {
        throw new BadRequestError('Поле orderId має бути валідним UUID');
    }

    if (
        !externalTransactionId ||
        typeof externalTransactionId !== 'string' ||
        externalTransactionId.trim().length < 3
    ) {
        throw new BadRequestError('Поле externalTransactionId є обов’язковим');
    }

    if (!ALLOWED_WEBHOOK_STATUSES.includes(status)) {
        throw new BadRequestError(
            `Некоректний статус платежу. Допустимі: ${ALLOWED_WEBHOOK_STATUSES.join(', ')}`
        );
    }

    if (Number.isNaN(amount) || amount < 0) {
        throw new BadRequestError('Поле amount має бути невід’ємним числом');
    }

    return {
        orderId: orderId.trim(),
        externalTransactionId: externalTransactionId.trim(),
        status,
        amount: Math.round(amount * 100) / 100,
        timestamp: body.timestamp || new Date().toISOString(),
    };
}

function validateMockSimulateInput(body = {}) {
    const { orderId, outcome = 'SUCCESS' } = body;
    const delayMs = body.delayMs !== undefined ? Number(body.delayMs) : 0;

    if (!orderId || typeof orderId !== 'string' || !UUID_REGEX.test(orderId.trim())) {
        throw new BadRequestError('Поле orderId має бути валідним UUID');
    }

    if (!ALLOWED_WEBHOOK_STATUSES.includes(outcome)) {
        throw new BadRequestError(
            `Некоректний outcome. Допустимі: ${ALLOWED_WEBHOOK_STATUSES.join(', ')}`
        );
    }

    if (!Number.isInteger(delayMs) || delayMs < 0 || delayMs > 30000) {
        throw new BadRequestError('Поле delayMs має бути цілим числом від 0 до 30000');
    }

    return {
        orderId: orderId.trim(),
        outcome,
        delayMs,
    };
}

module.exports = {
    signWebhookPayload,
    verifyWebhookSignature,
    validateWebhookPayload,
    validateMockSimulateInput,
};
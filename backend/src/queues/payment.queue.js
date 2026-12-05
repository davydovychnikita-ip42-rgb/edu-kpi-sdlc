const { Queue } = require('bullmq');
const { redisConnection } = require('../config/redis');

const PAYMENT_WEBHOOK_QUEUE_NAME = 'payment-webhooks';
const ORDER_EXPIRATION_QUEUE_NAME = 'order-expiration';

const DEFAULT_RESERVATION_TTL_MS =
    Number(process.env.ORDER_RESERVATION_TTL_MS) || 15 * 60 * 1000; // 15 хвилин

const paymentWebhookQueue = new Queue(PAYMENT_WEBHOOK_QUEUE_NAME, {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 5,
        backoff: {
            type: 'exponential',
            delay: 2000,
        },
        removeOnComplete: 500,
        removeOnFail: 1000,
    },
});

const orderExpirationQueue = new Queue(ORDER_EXPIRATION_QUEUE_NAME, {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 2000,
        },
        removeOnComplete: 500,
        removeOnFail: 1000,
    },
});

async function enqueuePaymentWebhook(payload) {
    // jobId без двокрапок забезпечує дедуплікацію повторних вебхуків від банку
    const safeTxId = String(payload.externalTransactionId).replace(/[^a-zA-Z0-9_-]/g, '');
    const jobId = `webhook-${safeTxId}-${payload.status}`;

    return paymentWebhookQueue.add('process-payment-webhook', payload, {
        jobId,
    });
}

async function scheduleOrderExpiration(orderId, delayMs = DEFAULT_RESERVATION_TTL_MS) {
    const jobId = `expire-order-${orderId}`;

    return orderExpirationQueue.add(
        'expire-unpaid-order',
        { orderId },
        {
            jobId,
            delay: delayMs,
        }
    );
}

async function cancelOrderExpiration(orderId) {
    const jobId = `expire-order-${orderId}`;
    const existingJob = await orderExpirationQueue.getJob(jobId);

    if (existingJob) {
        await existingJob.remove();
        return true;
    }
    return false;
}

module.exports = {
    PAYMENT_WEBHOOK_QUEUE_NAME,
    ORDER_EXPIRATION_QUEUE_NAME,
    paymentWebhookQueue,
    orderExpirationQueue,
    enqueuePaymentWebhook,
    scheduleOrderExpiration,
    cancelOrderExpiration,
};
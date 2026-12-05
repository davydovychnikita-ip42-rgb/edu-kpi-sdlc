const { Worker } = require('bullmq');
const db = require('../config/db');
const { redisConnection } = require('../config/redis');
const {
    PAYMENT_WEBHOOK_QUEUE_NAME,
    ORDER_EXPIRATION_QUEUE_NAME,
} = require('../queues/payment.queue');
const PaymentsRepository = require('../modules/payments/payments.repository');
const PaymentsService = require('../modules/payments/payments.service');

const paymentsRepository = new PaymentsRepository(db);
const paymentsService = new PaymentsService(paymentsRepository);

function startPaymentWorkers() {
    const webhookWorker = new Worker(
        PAYMENT_WEBHOOK_QUEUE_NAME,
        async (job) => {
            console.log(`[PaymentWorker] Processing job ${job.id} for order ${job.data.orderId}`);
            return paymentsService.processPaymentWebhookJob(job.data);
        },
        {
            connection: redisConnection,
            concurrency: 5,
        }
    );

    webhookWorker.on('completed', (job, result) => {
        console.log(`[PaymentWorker] Job ${job.id} completed:`, result);
    });

    webhookWorker.on('failed', (job, err) => {
        console.error(`[PaymentWorker] Job ${job?.id} failed:`, err.message);
    });

    const expirationWorker = new Worker(
        ORDER_EXPIRATION_QUEUE_NAME,
        async (job) => {
            console.log(`[ExpirationWorker] Checking TTL for order ${job.data.orderId}`);
            return paymentsService.processOrderExpirationJob(job.data);
        },
        {
            connection: redisConnection,
            concurrency: 5,
        }
    );

    expirationWorker.on('completed', (job, result) => {
        console.log(`[ExpirationWorker] Job ${job.id} completed:`, result);
    });

    expirationWorker.on('failed', (job, err) => {
        console.error(`[ExpirationWorker] Job ${job?.id} failed:`, err.message);
    });

    return { webhookWorker, expirationWorker };
}

module.exports = {
    startPaymentWorkers,
};
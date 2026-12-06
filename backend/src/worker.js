require('dotenv').config();
const db = require('./config/db');
const { startPaymentWorkers } = require('./workers/payment.worker');
const { closeEmitter } = require('./shared/realtime/socketEmitter');

console.log('Starting Sviy do Svogo Background Workers...');

const { webhookWorker, expirationWorker } = startPaymentWorkers();

async function gracefulShutdown(signal) {
    console.log(`Received ${signal}. Shutting down workers gracefully...`);
    await Promise.all([webhookWorker.close(), expirationWorker.close(), closeEmitter()]);
    await db.pool.end();
    process.exit(0);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
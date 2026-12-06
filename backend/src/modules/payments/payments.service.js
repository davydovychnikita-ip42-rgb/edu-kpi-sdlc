const crypto = require('crypto');
const { NotFoundError, BadRequestError, ForbiddenError } = require('../../shared/errors/AppError');
const {
    enqueuePaymentWebhook,
    cancelOrderExpiration,
} = require('../../queues/payment.queue');
const { signWebhookPayload } = require('./payments.validation');
const { notifyUser } = require('../../shared/realtime/socketEmitter');

class PaymentsService {
    constructor(paymentsRepository) {
        this.paymentsRepository = paymentsRepository;
    }

    // 1. Прийом вебхука в HTTP-контролері: лише постановка задачі в Redis-чергу
    async acceptWebhook(validatedPayload) {
        const job = await enqueuePaymentWebhook(validatedPayload);
        return {
            accepted: true,
            jobId: job.id,
        };
    }

    // 2. Обробка вебхука у Background Worker (ACID-транзакція + ідемпотентність)
    async processPaymentWebhookJob(payload) {
        const { orderId, externalTransactionId, status, amount } = payload;
        const client = await this.paymentsRepository.getTransactionClient();

        try {
            await client.query('BEGIN');

            const record = await this.paymentsRepository.lockOrderAndPaymentForUpdate(client, orderId);

            if (!record) {
                await client.query('ROLLBACK');
                console.warn(`[PaymentWorker] Order ${orderId} not found. Skipping webhook.`);
                return { skipped: true, reason: 'ORDER_NOT_FOUND' };
            }

            const expectedAmount = Math.round(Number(record.payment_amount) * 100) / 100;
            if (Math.abs(expectedAmount - amount) > 0.01) {
                await client.query('ROLLBACK');
                console.error(
                    `[PaymentWorker] Amount mismatch for order ${orderId}: expected ${expectedAmount}, got ${amount}`
                );
                return { skipped: true, reason: 'AMOUNT_MISMATCH' };
            }

            // Ідемпотентність: якщо такий самий статус уже зафіксовано
            if (record.payment_status === status) {
                await client.query('COMMIT');
                return { skipped: true, reason: 'ALREADY_PROCESSED' };
            }

            if (status === 'SUCCESS') {
                if (record.order_status !== 'AwaitingPayment') {
                    await client.query('COMMIT');
                    console.warn(
                        `[PaymentWorker] Order ${orderId} is in status "${record.order_status}", cannot transition to Paid.`
                    );
                    return { skipped: true, reason: 'INVALID_ORDER_STATE' };
                }

                await this.paymentsRepository.updatePaymentTransaction(client, orderId, {
                    status: 'SUCCESS',
                    externalTransactionId,
                });
                await this.paymentsRepository.updateOrderStatus(client, orderId, 'Paid');

                const orderItems = await this.paymentsRepository.findOrderItems(client, orderId);
                await client.query('COMMIT');

                // Скасовуємо 15-хвилинний таймер автоскасування резерву
                await cancelOrderExpiration(orderId);

                // WebSocket-сповіщення покупця та майстрів через Redis Emitter
                const sellerIds = [...new Set(orderItems.map((i) => i.seller_id))];
                const notification = {
                    orderId,
                    orderStatus: 'Paid',
                    paymentStatus: 'SUCCESS',
                    message: 'Замовлення оплачено',
                    timestamp: new Date().toISOString(),
                };

                notifyUser(record.buyer_id, 'order:status_updated', notification);
                for (const sellerId of sellerIds) {
                    notifyUser(sellerId, 'order:status_updated', notification);
                }

                console.log(
                    `[PaymentWorker] Order ${orderId} marked as Paid (tx: ${externalTransactionId}). Notified buyer ${record.buyer_id} and sellers [${sellerIds.join(', ')}].`
                );

                return { updated: true, orderId, orderStatus: 'Paid', paymentStatus: 'SUCCESS' };
            }

            if (status === 'FAILED') {
                if (record.order_status !== 'AwaitingPayment') {
                    await client.query('COMMIT');
                    return { skipped: true, reason: 'INVALID_ORDER_STATE' };
                }

                const orderItems = await this.paymentsRepository.findOrderItems(client, orderId);
                await this.paymentsRepository.restoreProductStock(client, orderItems);
                await this.paymentsRepository.updatePaymentTransaction(client, orderId, {
                    status: 'FAILED',
                    externalTransactionId,
                });
                await this.paymentsRepository.updateOrderStatus(client, orderId, 'Cancelled');

                await client.query('COMMIT');
                await cancelOrderExpiration(orderId);

                console.log(
                    `[PaymentWorker] Payment failed for order ${orderId}. Order Cancelled & stock restored.`
                );

                return { updated: true, orderId, orderStatus: 'Cancelled', paymentStatus: 'FAILED' };
            }

            if (status === 'REFUNDED') {
                const refundableStatuses = ['Paid', 'Processing', 'Disputed'];
                if (!refundableStatuses.includes(record.order_status)) {
                    await client.query('COMMIT');
                    return { skipped: true, reason: 'INVALID_ORDER_STATE' };
                }

                const orderItems = await this.paymentsRepository.findOrderItems(client, orderId);
                await this.paymentsRepository.restoreProductStock(client, orderItems);
                await this.paymentsRepository.updatePaymentTransaction(client, orderId, {
                    status: 'REFUNDED',
                    externalTransactionId,
                });
                await this.paymentsRepository.updateOrderStatus(client, orderId, 'Refunded');

                await client.query('COMMIT');

                console.log(`[PaymentWorker] Order ${orderId} marked as Refunded & stock restored.`);
                return { updated: true, orderId, orderStatus: 'Refunded', paymentStatus: 'REFUNDED' };
            }

            await client.query('COMMIT');
            return { skipped: true, reason: 'UNHANDLED_STATUS' };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    // 3. Обробка 15-хвилинного таймауту резерву у Background Worker
    async processOrderExpirationJob({ orderId }) {
        const client = await this.paymentsRepository.getTransactionClient();

        try {
            await client.query('BEGIN');

            const record = await this.paymentsRepository.lockOrderAndPaymentForUpdate(client, orderId);
            if (!record) {
                await client.query('COMMIT');
                return { skipped: true, reason: 'ORDER_NOT_FOUND' };
            }

            if (record.order_status !== 'AwaitingPayment' || record.payment_status !== 'PENDING') {
                await client.query('COMMIT');
                return { skipped: true, reason: 'ORDER_ALREADY_FINALIZED' };
            }

            const orderItems = await this.paymentsRepository.findOrderItems(client, orderId);
            await this.paymentsRepository.restoreProductStock(client, orderItems);
            await this.paymentsRepository.updatePaymentTransaction(client, orderId, {
                status: 'FAILED',
            });
            await this.paymentsRepository.updateOrderStatus(client, orderId, 'Cancelled');

            await client.query('COMMIT');

            console.log(
                `[ExpirationWorker] Reservation TTL expired for order ${orderId}. Order Cancelled & stock restored.`
            );

            return { expired: true, orderId, orderStatus: 'Cancelled' };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    // 4. Mock платіжної системи: сторінка/деталі інвойсу
    async getMockCheckoutInfo(orderId) {
        this.ensureMockEnabled();

        const record = await this.paymentsRepository.findOrderWithPayment(orderId);
        if (!record) {
            throw new NotFoundError('Замовлення для оплати не знайдено');
        }

        return {
            gateway: 'MockPaymentGateway (LiqPay/Monobank Simulator)',
            orderId: record.order_id,
            amount: Number(record.payment_amount),
            currency: 'UAH',
            orderStatus: record.order_status,
            paymentStatus: record.payment_status,
            simulateEndpoint: '/api/v1/payments/mock/simulate',
            availableOutcomes: ['SUCCESS', 'FAILED', 'REFUNDED'],
        };
    }

    // 5. Mock платіжної системи: формує реальний підписаний HTTP-вебхук на наш backend
    async simulateGatewayWebhook({ orderId, outcome, delayMs }) {
        this.ensureMockEnabled();

        const record = await this.paymentsRepository.findOrderWithPayment(orderId);
        if (!record) {
            throw new NotFoundError('Замовлення не знайдено');
        }

        const externalTransactionId = `mock_tx_${crypto.randomUUID()}`;
        const webhookPayload = {
            orderId: record.order_id,
            externalTransactionId,
            status: outcome,
            amount: Number(record.payment_amount),
            timestamp: new Date().toISOString(),
        };

        const rawBody = JSON.stringify(webhookPayload);
        const signature = signWebhookPayload(rawBody);
        const webhookUrl = `${this.getBaseUrl()}/api/v1/webhooks/payment`;

        const dispatchWebhook = async () => {
            const response = await fetch(webhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-payment-signature': signature,
                },
                body: rawBody,
            });

            const responseData = await response.json().catch(() => null);
            if (!response.ok) {
                throw new BadRequestError(
                    `Webhook endpoint відхилив запит (${response.status}): ${JSON.stringify(responseData)}`
                );
            }
            return { httpStatus: response.status, responseData };
        };

        // Якщо вказано delayMs > 0, імітуємо асинхронну затримку банку
        if (delayMs > 0) {
            setTimeout(() => {
                dispatchWebhook().catch((err) => {
                    console.error('[MockGateway] Delayed webhook dispatch error:', err.message);
                });
            }, delayMs);

            return {
                mode: 'delayed',
                delayMs,
                webhookUrl,
                signature,
                payload: webhookPayload,
            };
        }

        const delivery = await dispatchWebhook();

        return {
            mode: 'immediate',
            webhookUrl,
            signature,
            payload: webhookPayload,
            webhookResponse: delivery,
        };
    }

    ensureMockEnabled() {
        if (process.env.ENABLE_MOCK_PAYMENTS === 'false') {
            throw new ForbiddenError('Mock платіжного шлюзу вимкнено конфігурацією');
        }
    }

    getBaseUrl() {
        return (
            process.env.APP_BASE_URL || `http://127.0.0.1:${process.env.PORT || 5000}`
        ).replace(/\/$/, '');
    }
}

module.exports = PaymentsService;
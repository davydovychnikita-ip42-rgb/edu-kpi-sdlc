jest.mock('../../../src/queues/payment.queue', () => ({
  enqueuePaymentWebhook: jest.fn(),
  cancelOrderExpiration: jest.fn(),
}));

jest.mock('../../../src/shared/realtime/socketEmitter', () => ({
  notifyUser: jest.fn(),
}));

const {
  enqueuePaymentWebhook,
  cancelOrderExpiration,
} = require('../../../src/queues/payment.queue');
const { notifyUser } = require('../../../src/shared/realtime/socketEmitter');
const PaymentsService = require('../../../src/modules/payments/payments.service');

const baseRecord = {
  order_id: 'ord-1',
  buyer_id: 'buyer-1',
  order_status: 'AwaitingPayment',
  payment_status: 'PENDING',
  payment_amount: '500.00',
};

let client;
let repo;
let service;

beforeEach(() => {
  jest.clearAllMocks();
  client = { query: jest.fn(), release: jest.fn() };
  repo = {
    getTransactionClient: jest.fn().mockResolvedValue(client),
    lockOrderAndPaymentForUpdate: jest.fn().mockResolvedValue(baseRecord),
    updatePaymentTransaction: jest.fn(),
    updateOrderStatus: jest.fn(),
    findOrderItems: jest.fn().mockResolvedValue([{ product_id: 'p1', quantity: 2, seller_id: 'seller-1' }]),
    restoreProductStock: jest.fn(),
    findOrderWithPayment: jest.fn().mockResolvedValue(baseRecord),
  };
  service = new PaymentsService(repo);
});

describe('PaymentsService', () => {
  test('acceptWebhook ставить задачу в чергу BullMQ', async () => {
    enqueuePaymentWebhook.mockResolvedValue({ id: 'job-1' });
    const res = await service.acceptWebhook({ orderId: 'ord-1', status: 'SUCCESS' });
    expect(res).toEqual({ accepted: true, jobId: 'job-1' });
  });

  test('processPaymentWebhookJob переводить замовлення у Paid і сповіщає учасників', async () => {
    const res = await service.processPaymentWebhookJob({
      orderId: 'ord-1',
      externalTransactionId: 'tx-123',
      status: 'SUCCESS',
      amount: 500,
    });

    expect(res).toMatchObject({ updated: true, orderStatus: 'Paid', paymentStatus: 'SUCCESS' });
    expect(repo.updateOrderStatus).toHaveBeenCalledWith(client, 'ord-1', 'Paid');
    expect(cancelOrderExpiration).toHaveBeenCalledWith('ord-1');
    expect(notifyUser).toHaveBeenCalledWith('buyer-1', 'order:status_updated', expect.any(Object));
    expect(notifyUser).toHaveBeenCalledWith('seller-1', 'order:status_updated', expect.any(Object));
  });

  test('processPaymentWebhookJob повертає залишки та скасовує замовлення при FAILED', async () => {
    const res = await service.processPaymentWebhookJob({
      orderId: 'ord-1',
      externalTransactionId: 'tx-fail',
      status: 'FAILED',
      amount: 500,
    });

    expect(res).toMatchObject({ updated: true, orderStatus: 'Cancelled', paymentStatus: 'FAILED' });
    expect(repo.restoreProductStock).toHaveBeenCalled();
    expect(cancelOrderExpiration).toHaveBeenCalledWith('ord-1');
  });

  test('processPaymentWebhookJob ігнорує дублікат вебхука (ідемпотентність)', async () => {
    repo.lockOrderAndPaymentForUpdate.mockResolvedValue({ ...baseRecord, payment_status: 'SUCCESS' });
    const res = await service.processPaymentWebhookJob({
      orderId: 'ord-1',
      externalTransactionId: 'tx-123',
      status: 'SUCCESS',
      amount: 500,
    });

    expect(res).toEqual({ skipped: true, reason: 'ALREADY_PROCESSED' });
    expect(repo.updateOrderStatus).not.toHaveBeenCalled();
  });

  test('processOrderExpirationJob скасовує прострочене замовлення і повертає залишки', async () => {
    const res = await service.processOrderExpirationJob({ orderId: 'ord-1' });
    expect(res).toMatchObject({ expired: true, orderStatus: 'Cancelled' });
    expect(repo.restoreProductStock).toHaveBeenCalled();
    expect(repo.updateOrderStatus).toHaveBeenCalledWith(client, 'ord-1', 'Cancelled');
  });
});
jest.mock('../../../src/queues/payment.queue', () => ({ scheduleOrderExpiration: jest.fn() }));

const { scheduleOrderExpiration } = require('../../../src/queues/payment.queue');
const OrdersService = require('../../../src/modules/orders/orders.service');

const product = { id: 'p1', owner_id: 'seller', status: 'ACTIVE', stock_quantity: 5, price: '100.00', title: 'Чашка' };
const address = 'Київ, відділення 1';

let client;
let repo;
let service;
beforeEach(() => {
  scheduleOrderExpiration.mockReset();
  client = { query: jest.fn(), release: jest.fn() };
  repo = {
    getTransactionClient: jest.fn().mockResolvedValue(client),
    findBuyerPermissions: jest.fn().mockResolvedValue({ is_banned: false, can_buy: true }),
    findCartItemsByBuyer: jest.fn().mockResolvedValue([{ cart_id: 'c1', product_id: 'p1', quantity: 2 }]),
    lockProductsForUpdate: jest.fn().mockResolvedValue([product]),
    createOrder: jest.fn(async (_c, data) => ({ id: 'o1', ...data })),
    decrementProductStock: jest.fn(),
    createOrderItem: jest.fn(async (_c, data) => data),
    createPaymentTransaction: jest.fn().mockResolvedValue({ status: 'PENDING' }),
    clearCart: jest.fn(),
  };
  service = new OrdersService(repo);
});

test('оформлює замовлення з кошика: сума, резерв, оплата, очищення', async () => {
  const order = await service.checkout('buyer', { deliveryAddress: address });

  expect(order).toMatchObject({ status: 'AwaitingPayment', totalAmount: 200, paymentStatus: 'PENDING' });
  expect(repo.decrementProductStock).toHaveBeenCalledWith(client, 'p1', 2);
  expect(repo.clearCart).toHaveBeenCalledWith(client, 'c1');
  expect(client.query).toHaveBeenCalledWith('COMMIT');
  expect(scheduleOrderExpiration).toHaveBeenCalledWith('o1');
});

test('об’єднує дублікати позицій', async () => {
  const items = [{ productId: 'p1', quantity: 1 }, { productId: 'p1', quantity: 2 }];
  await service.checkout('buyer', { deliveryAddress: address, items });
  expect(repo.decrementProductStock).toHaveBeenCalledWith(client, 'p1', 3);
});

test('коротка адреса: 400 без звернення до БД', async () => {
  await expect(service.checkout('buyer', { deliveryAddress: 'abc' })).rejects.toMatchObject({ statusCode: 400 });
  expect(repo.getTransactionClient).not.toHaveBeenCalled();
});

test.each([
  ['порожній кошик', () => repo.findCartItemsByBuyer.mockResolvedValue([]), 400],
  ['покупцю заборонено купувати', () => repo.findBuyerPermissions.mockResolvedValue({ can_buy: false }), 403],
  ['товар не знайдено', () => repo.lockProductsForUpdate.mockResolvedValue([]), 404],
  ['власний товар', () => repo.lockProductsForUpdate.mockResolvedValue([{ ...product, owner_id: 'buyer' }]), 400],
  ['товар прихований', () => repo.lockProductsForUpdate.mockResolvedValue([{ ...product, status: 'HIDDEN' }]), 409],
  ['недостатньо на складі', () => repo.lockProductsForUpdate.mockResolvedValue([{ ...product, stock_quantity: 1 }]), 409],
])('відкочує транзакцію: %s', async (_name, arrange, statusCode) => {
  arrange();
  await expect(service.checkout('buyer', { deliveryAddress: address })).rejects.toMatchObject({ statusCode });
  expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  expect(repo.createOrder).not.toHaveBeenCalled();
  expect(client.release).toHaveBeenCalled();
});

test('чуже замовлення недоступне', async () => {
  repo.findOrderByIdWithItems = jest.fn().mockResolvedValue({ buyer_id: 'buyer', items: [{ sellerId: 'seller' }] });
  await expect(service.getOrderById('o1', { id: 'other', role: 'USER' })).rejects.toMatchObject({ statusCode: 403 });
  await expect(service.getOrderById('o1', { id: 'seller', role: 'USER' })).resolves.toBeDefined();
});

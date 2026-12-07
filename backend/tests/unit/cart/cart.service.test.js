const CartService = require('../../../src/modules/cart/cart.service');

const product = { id: 'p1', owner_id: 'seller', status: 'ACTIVE', stock_quantity: 5, title: 'Чашка' };

let client;
let repo;
let service;
beforeEach(() => {
  client = { query: jest.fn(), release: jest.fn() };
  repo = {
    getTransactionClient: jest.fn().mockResolvedValue(client),
    findBuyerPermissions: jest.fn().mockResolvedValue({ is_banned: false, can_buy: true }),
    findProductById: jest.fn().mockResolvedValue(product),
    findOrCreateCart: jest.fn().mockResolvedValue({ id: 'c1' }),
    findCartByBuyerId: jest.fn().mockResolvedValue({ id: 'c1' }),
    findCartItem: jest.fn().mockResolvedValue(null),
    upsertCartItem: jest.fn(),
    findCartItemsWithDetails: jest.fn().mockResolvedValue([]),
    removeCartItem: jest.fn(),
  };
  service = new CartService(repo);
});

test('рахує суму кошика без похибки округлення', () => {
  const cart = service.formatCart('c1', [
    { price: '0.10', quantity: 1, status: 'ACTIVE', stock_quantity: 1 },
    { price: '0.20', quantity: 1, status: 'ACTIVE', stock_quantity: 0 },
  ]);
  expect(cart).toMatchObject({ totalAmount: 0.3, totalQuantity: 2 });
  expect(cart.items.map((i) => i.isAvailable)).toEqual([true, false]);
});

test('додає кількість до вже наявної', async () => {
  repo.findCartItem.mockResolvedValue({ quantity: 2 });
  await service.addItem('buyer', { productId: 'p1', quantity: 3 });
  expect(repo.upsertCartItem).toHaveBeenCalledWith(client, { cartId: 'c1', productId: 'p1', quantity: 5 });
  expect(client.query).toHaveBeenCalledWith('COMMIT');
});

test.each([
  ['понад залишок', 'buyer', { quantity: 6 }, {}, 409],
  ['власний товар', 'seller', { quantity: 1 }, {}, 400],
  ['прихований товар', 'buyer', { quantity: 1 }, { status: 'HIDDEN' }, 404],
  ['немає в наявності', 'buyer', { quantity: 1 }, { status: 'OUT_OF_STOCK' }, 409],
])('не додає: %s', async (_name, buyerId, input, override, statusCode) => {
  repo.findProductById.mockResolvedValue({ ...product, ...override });
  await expect(service.addItem(buyerId, { productId: 'p1', ...input })).rejects.toMatchObject({ statusCode });
  expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalled();
});

test('404 при видаленні товару, якого немає в кошику', async () => {
  repo.removeCartItem.mockResolvedValue(null);
  await expect(service.removeItem('buyer', 'p1')).rejects.toMatchObject({ statusCode: 404 });
});

const CatalogService = require('../../../src/modules/catalog/catalog.service');

const seller = { is_banned: false, can_sell: true, is_storefront_active: true };
const product = { id: 'p1', owner_id: 'u1', status: 'ACTIVE' };

let repo;
let service;
beforeEach(() => {
  repo = {
    findAllPaginated: jest.fn().mockResolvedValue({ items: [], totalItems: 25 }),
    findByIdWithDetails: jest.fn(),
    findById: jest.fn().mockResolvedValue(product),
    findUserSellPermissions: jest.fn().mockResolvedValue(seller),
    createProduct: jest.fn(async (data) => data),
    updateProduct: jest.fn(async (_id, data) => data),
    archiveProduct: jest.fn(async () => ({ ...product, status: 'ARCHIVED' })),
  };
  service = new CatalogService(repo);
});

describe('каталог і пошук', () => {
  test('рахує пагінацію', async () => {
    const { pagination } = await service.getCatalog({ page: '2', limit: '10' });
    expect(pagination).toMatchObject({ totalPages: 3, currentPage: 2, hasNextPage: true, hasPrevPage: true });
    expect(repo.findAllPaginated).toHaveBeenCalledWith(expect.objectContaining({ limit: 10, offset: 10 }));
  });

  test.each([
    [{ page: '-1' }],
    [{ limit: '101' }],
    [{ minPrice: 'abc' }],
    [{ minPrice: '10', maxPrice: '5' }],
  ])('400 для параметрів %o', async (query) => {
    await expect(service.getCatalog(query)).rejects.toMatchObject({ statusCode: 400 });
  });

  test('пошук без параметрів повертає 400', async () => {
    await expect(service.searchProducts({ q: '  ' })).rejects.toMatchObject({ statusCode: 400 });
  });

  test.each(['HIDDEN', 'ARCHIVED'])('товар зі статусом %s не показується', async (status) => {
    repo.findByIdWithDetails.mockResolvedValue({ ...product, status });
    await expect(service.getProductById('p1')).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('керування товарами', () => {
  const payload = { title: ' Чашка ', price: '100', stockQuantity: 3 };

  test('створює активний товар', async () => {
    await expect(service.createProduct('u1', payload))
      .resolves.toMatchObject({ title: 'Чашка', price: 100, status: 'ACTIVE' });
  });

  test('нульовий залишок дає OUT_OF_STOCK', async () => {
    await expect(service.createProduct('u1', { ...payload, stockQuantity: 0 }))
      .resolves.toMatchObject({ status: 'OUT_OF_STOCK' });
  });

  test.each([{ is_banned: true }, { can_sell: false }, { is_storefront_active: false }])(
    '403, якщо %o',
    async (restriction) => {
      repo.findUserSellPermissions.mockResolvedValue({ ...seller, ...restriction });
      await expect(service.createProduct('u1', payload)).rejects.toMatchObject({ statusCode: 403 });
      expect(repo.createProduct).not.toHaveBeenCalled();
    }
  );

  test.each([{ title: 'a' }, { price: -1 }, { stockQuantity: 1.5 }])('400 для %o', async (bad) => {
    await expect(service.createProduct('u1', { ...payload, ...bad })).rejects.toMatchObject({ statusCode: 400 });
  });

  test('чужий товар не можна змінити або зняти', async () => {
    const stranger = { id: 'u2', role: 'USER' };
    await expect(service.updateProduct('p1', stranger, { price: 1 })).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.deleteProduct('p1', stranger)).rejects.toMatchObject({ statusCode: 403 });
  });

  test('власник змінює ціну', async () => {
    await expect(service.updateProduct('p1', { id: 'u1', role: 'USER' }, { price: '50' }))
      .resolves.toEqual({ price: 50 });
  });

  test('власник знімає товар з продажу', async () => {
    await expect(service.deleteProduct('p1', { id: 'u1', role: 'USER' }))
      .resolves.toMatchObject({ status: 'ARCHIVED' });
  });
});

const CatalogService = require('../../../src/modules/catalog/catalog.service');

describe('CatalogService (Redis cache & /my products)', () => {
  let repo;
  let cache;
  let service;

  beforeEach(() => {
    repo = {
      findAllCategories: jest.fn().mockResolvedValue([{ id: 'c1', name: 'Кераміка' }]),
      findAllPaginated: jest.fn().mockResolvedValue({ items: [{ id: 'p1' }], totalItems: 1 }),
      findByOwnerPaginated: jest.fn().mockResolvedValue({ items: [{ id: 'p1' }], totalItems: 1 }),
      findByIdWithDetails: jest.fn().mockResolvedValue({ id: 'p1', status: 'ACTIVE' }),
      findUserSellPermissions: jest.fn().mockResolvedValue({
        is_banned: false,
        can_sell: true,
        is_storefront_active: true,
      }),
      createProduct: jest.fn().mockResolvedValue({ id: 'p2', title: 'Ваза' }),
    };

    cache = {
      getJson: jest.fn().mockResolvedValue(null),
      setJson: jest.fn().mockResolvedValue(),
      del: jest.fn().mockResolvedValue(),
      getVersion: jest.fn().mockResolvedValue('1'),
      bumpVersion: jest.fn().mockResolvedValue(2),
    };

    service = new CatalogService(repo, cache);
  });

  test('повертає кешований каталог без звернення до БД при cache hit', async () => {
    const cachedPayload = { data: [{ id: 'cached-1' }], pagination: { totalItems: 1 } };
    cache.getJson.mockResolvedValueOnce(cachedPayload);

    const result = await service.getCatalog({ page: '1', limit: '12' });
    expect(result).toEqual(cachedPayload);
    expect(repo.findAllPaginated).not.toHaveBeenCalled();
  });

  test('кешує результат каталогу при cache miss', async () => {
    await service.getCatalog({ page: '1', limit: '12' });
    expect(repo.findAllPaginated).toHaveBeenCalledTimes(1);
    expect(cache.setJson).toHaveBeenCalledWith(
      expect.stringMatching(/^catalog:v1:list:/),
      expect.objectContaining({ data: [{ id: 'p1' }] }),
      expect.any(Number)
    );
  });

  test('інвалідує версію кешу при створенні нового товару', async () => {
    await service.createProduct('u1', { title: 'Ваза', price: 200, stockQuantity: 3 });
    expect(cache.bumpVersion).toHaveBeenCalledWith('catalog:version');
    expect(cache.del).toHaveBeenCalledWith('catalog:product:p2');
  });

  test('getMyProducts повертає товари власника та валідує статус', async () => {
    const res = await service.getMyProducts('u1', { status: 'ACTIVE' });
    expect(res.data).toHaveLength(1);
    await expect(service.getMyProducts('u1', { status: 'WRONG' })).rejects.toMatchObject({ statusCode: 400 });
  });
});
const UsersService = require('../../../src/modules/users/users.service');

const baseProfile = {
  id: 'u1',
  email: 'user@test.ua',
  full_name: 'Олена Коваль',
  phone: '+380501112233',
  role: 'USER',
  is_storefront_active: false,
  is_banned: false,
  can_sell: true,
  can_buy: true,
  created_at: '2026-11-01T10:00:00.000Z',
  storefront_id: null,
  shop_name: null,
  storefront_description: null,
  storefront_rating: null,
};

let client;
let repo;
let service;

beforeEach(() => {
  client = { query: jest.fn(), release: jest.fn() };
  repo = {
    getTransactionClient: jest.fn().mockResolvedValue(client),
    findUnifiedProfileById: jest.fn().mockResolvedValue(baseProfile),
    findPublicStorefrontByUserId: jest.fn(),
    updateUserFields: jest.fn(),
    createStorefrontProfile: jest.fn(),
    updateStorefrontProfile: jest.fn(),
  };
  service = new UsersService(repo);
});

describe('UsersService', () => {
  test('getMyProfile форматує профіль без вітрини', async () => {
    const profile = await service.getMyProfile('u1');
    expect(profile).toMatchObject({
      id: 'u1',
      fullName: 'Олена Коваль',
      isStorefrontActive: false,
      storefront: null,
    });
  });

  test('getMyProfile повертає 404, якщо користувача не знайдено', async () => {
    repo.findUnifiedProfileById.mockResolvedValue(null);
    await expect(service.getMyProfile('u404')).rejects.toMatchObject({ statusCode: 404 });
  });

  test('toggleStorefrontMode створює вітрину при першій активації', async () => {
    repo.findUnifiedProfileById
      .mockResolvedValueOnce(baseProfile)
      .mockResolvedValueOnce({
        ...baseProfile,
        is_storefront_active: true,
        storefront_id: 'sp1',
        shop_name: 'Кераміка Олени',
        storefront_rating: '0.00',
      });

    const result = await service.toggleStorefrontMode('u1', {
      isStorefrontActive: true,
      shopName: 'Кераміка Олени',
      description: 'Ручна робота',
    });

    expect(repo.createStorefrontProfile).toHaveBeenCalledWith(client, {
      userId: 'u1',
      shopName: 'Кераміка Олени',
      description: 'Ручна робота',
    });
    expect(result.isStorefrontActive).toBe(true);
    expect(result.storefront.shopName).toBe('Кераміка Олени');
    expect(client.query).toHaveBeenCalledWith('COMMIT');
  });

  test('toggleStorefrontMode повертає 403 при забороні продажів (can_sell = false)', async () => {
    repo.findUnifiedProfileById.mockResolvedValue({ ...baseProfile, can_sell: false });
    await expect(
      service.toggleStorefrontMode('u1', { isStorefrontActive: true })
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  });

  test('updateMyProfile забороняє оновлювати shopName без активної вітрини (400)', async () => {
    await expect(
      service.updateMyProfile('u1', { shopName: 'Нова назва' })
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  });

  test('getPublicStorefront повертає 404 для неіснуючої або неактивної вітрини', async () => {
    repo.findPublicStorefrontByUserId.mockResolvedValue(null);
    await expect(service.getPublicStorefront('u1')).rejects.toMatchObject({ statusCode: 404 });
  });
});
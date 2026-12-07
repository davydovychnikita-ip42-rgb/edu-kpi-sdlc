const AdminService = require('../../../src/modules/admin/admin.service');

const adminUser = { id: 'admin-1', fullName: 'Головний Адмін', role: 'ADMIN' };
const product = {
  id: 'prod-1',
  owner_id: 'seller-1',
  title: 'Глиняний глечик',
  stock_quantity: 4,
  status: 'ACTIVE',
};

let repo;
let cache;
let notifier;
let service;

beforeEach(() => {
  repo = {
    findProductById: jest.fn().mockResolvedValue(product),
    updateProductVisibility: jest.fn(async (id, data) => ({ ...product, id, ...data })),
    hideActiveProductsByOwner: jest.fn().mockResolvedValue([{ id: 'prod-1' }]),
    createNotification: jest.fn(async (data) => ({ id: 'notif-1', ...data })),
    createAdminChatMessage: jest.fn(async (data) => ({
      id: 'msg-1',
      sender_id: data.senderId,
      receiver_id: data.receiverId,
      order_id: null,
      message_text: data.messageText,
      sent_at: new Date().toISOString(),
    })),
    findUserById: jest.fn().mockResolvedValue({
      id: 'seller-1',
      email: 'seller@test.ua',
      role: 'USER',
      is_banned: false,
      can_sell: true,
      can_buy: true,
    }),
    updateUserRestrictions: jest.fn(async (id, updates) => ({
      id,
      is_banned: updates.isBanned ?? false,
      can_sell: updates.canSell ?? true,
      can_buy: updates.canBuy ?? true,
      is_storefront_active: updates.isStorefrontActive ?? true,
    })),
  };

  cache = {
    bumpVersion: jest.fn().mockResolvedValue(2),
    del: jest.fn().mockResolvedValue(1),
  };

  notifier = {
    notifyUser: jest.fn(),
  };

  service = new AdminService(repo, cache, notifier);
});

describe('KPIEDU-34: модерація та приховування товарів', () => {
  test('приховує товар, інвалідує кеш і сповіщає автора', async () => {
    const result = await service.hideProduct(adminUser, 'prod-1', {
      reason: 'Невідповідність правилам платформи',
      notifyAuthor: true,
    });

    expect(result.product.status).toBe('HIDDEN');
    expect(cache.bumpVersion).toHaveBeenCalledWith('catalog:version');
    expect(cache.del).toHaveBeenCalledWith('catalog:product:prod-1');
    expect(repo.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientId: 'seller-1',
        productId: 'prod-1',
        type: 'PRODUCT_HIDDEN',
      })
    );
    expect(notifier.notifyUser).toHaveBeenCalledWith(
      'seller-1',
      'admin:notification',
      expect.any(Object)
    );
  });

  test('не дозволяє приховати архівований товар (400)', async () => {
    repo.findProductById.mockResolvedValue({ ...product, status: 'ARCHIVED' });
    await expect(
      service.hideProduct(adminUser, 'prod-1', { reason: 'Порушення', notifyAuthor: false })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test('відновлює прихований товар у статус ACTIVE, якщо є залишок', async () => {
    repo.findProductById.mockResolvedValue({ ...product, status: 'HIDDEN', stock_quantity: 2 });
    const result = await service.restoreProduct(adminUser, 'prod-1');
    expect(result.product.status).toBe('ACTIVE');
    expect(cache.bumpVersion).toHaveBeenCalled();
  });
});

describe('KPIEDU-35: сповіщення авторам про порушення', () => {
  test('визначає автора по productId та надсилає повідомлення', async () => {
    const notification = await service.sendViolationNotice(adminUser, {
      productId: 'prod-1',
      recipientId: null,
      message: 'Додайте реальні фото виробу',
    });

    expect(notification.recipientId).toBe('seller-1');
    expect(repo.createAdminChatMessage).toHaveBeenCalled();
    expect(notifier.notifyUser).toHaveBeenCalledWith(
      'seller-1',
      'admin:notification',
      expect.objectContaining({ productTitle: 'Глиняний глечик' })
    );
  });

  test('повертає 400 при невідповідності recipientId власнику товару', async () => {
    await expect(
      service.sendViolationNotice(adminUser, {
        productId: 'prod-1',
        recipientId: 'other-user',
        message: 'Порушення опису',
      })
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe('KPIEDU-36: обмеження облікових записів', () => {
  test('забороняє продавати, вимикає вітрину та приховує активні товари', async () => {
    const result = await service.updateUserRestrictions(adminUser, 'seller-1', {
      canSell: false,
      reason: 'Повторні скарги покупців',
    });

    expect(repo.updateUserRestrictions).toHaveBeenCalledWith(
      'seller-1',
      expect.objectContaining({ canSell: false, isStorefrontActive: false })
    );
    expect(result.hiddenProductsCount).toBe(1);
    expect(cache.bumpVersion).toHaveBeenCalled();
    expect(notifier.notifyUser).toHaveBeenCalledWith(
      'seller-1',
      'account:restricted',
      expect.objectContaining({ canSell: false })
    );
  });

  test('не дозволяє адміністратору обмежити самого себе (400)', async () => {
    await expect(
      service.updateUserRestrictions(adminUser, 'admin-1', { isBanned: true })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test('не дозволяє обмежувати іншого адміністратора (403)', async () => {
    repo.findUserById.mockResolvedValue({ id: 'admin-2', role: 'ADMIN' });
    await expect(
      service.updateUserRestrictions(adminUser, 'admin-2', { isBanned: true })
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
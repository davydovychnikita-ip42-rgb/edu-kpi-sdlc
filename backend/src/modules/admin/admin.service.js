const {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} = require('../../shared/errors/AppError');
const { isValidUUID, validatePagination } = require('./admin.validation');

const CATALOG_VERSION_KEY = 'catalog:version';
const ALLOWED_PRODUCT_STATUSES = ['ACTIVE', 'HIDDEN', 'ARCHIVED', 'OUT_OF_STOCK'];
const ALLOWED_ROLES = ['USER', 'ADMIN'];

class AdminService {
  constructor(adminRepository, cache = null, notifier = null) {
    this.adminRepository = adminRepository;
    this.cache = cache;
    this.notifier = notifier;
  }

  formatPaginatedResponse(items, totalItems, page, limit) {
    const totalPages = Math.ceil(totalItems / limit) || 1;
    return {
      data: items,
      pagination: {
        totalItems,
        totalPages,
        currentPage: page,
        limit,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  parseOptionalBoolean(value, fieldName) {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    throw new BadRequestError(`Параметр ${fieldName} має бути true або false`);
  }

  async invalidateCatalogCache(productIds = []) {
    if (!this.cache) return;
    await this.cache.bumpVersion(CATALOG_VERSION_KEY);
    for (const productId of productIds) {
      if (productId) {
        await this.cache.del(`catalog:product:${productId}`);
      }
    }
  }

  emitRealtime(userId, eventName, payload) {
    if (!this.notifier || typeof this.notifier.notifyUser !== 'function') return;
    try {
      this.notifier.notifyUser(userId, eventName, payload);
    } catch (err) {
      console.warn(`[AdminService] Realtime notify failed (${eventName}):`, err.message);
    }
  }

  async deliverAdminMessageToChat(adminUser, recipientId, messageText) {
    if (adminUser.id === recipientId) return null;

    const chatMessage = await this.adminRepository.createAdminChatMessage({
      senderId: adminUser.id,
      receiverId: recipientId,
      messageText,
    });

    this.emitRealtime(recipientId, 'chat:message', {
      id: chatMessage.id,
      senderId: chatMessage.sender_id,
      receiverId: chatMessage.receiver_id,
      orderId: chatMessage.order_id,
      messageText: chatMessage.message_text,
      sentAt: chatMessage.sent_at,
      senderName: `${adminUser.fullName} (Адміністрація)`,
    });

    return chatMessage;
  }

  // KPIEDU-34 (F-10): Список товарів для модерації
  async getProductsForModeration(query = {}) {
    const { page, limit, offset } = validatePagination(query);

    const status = query.status ? String(query.status).trim().toUpperCase() : undefined;
    if (status && !ALLOWED_PRODUCT_STATUSES.includes(status)) {
      throw new BadRequestError(
        `Некоректний статус. Допустимі значення: ${ALLOWED_PRODUCT_STATUSES.join(', ')}`
      );
    }

    const ownerId = query.ownerId ? String(query.ownerId).trim() : undefined;
    if (ownerId && !isValidUUID(ownerId)) {
      throw new BadRequestError('Некоректний формат ownerId (очікується UUID)');
    }

    const search = query.search ? String(query.search).trim() : undefined;

    const { items, totalItems } = await this.adminRepository.findAllProducts({
      status,
      ownerId,
      search,
      limit,
      offset,
    });

    return this.formatPaginatedResponse(items, totalItems, page, limit);
  }

  // KPIEDU-34 (F-10): Тимчасове приховування товару адміністратором
  async hideProduct(adminUser, productId, { reason, notifyAuthor = true }) {
    const product = await this.adminRepository.findProductById(productId);
    if (!product) {
      throw new NotFoundError('Товар не знайдено');
    }

    if (product.status === 'ARCHIVED') {
      throw new BadRequestError('Неможливо приховати товар, який уже знято з продажу (ARCHIVED)');
    }

    const updatedProduct = await this.adminRepository.updateProductVisibility(productId, {
      status: 'HIDDEN',
      moderationReason: reason,
    });

    await this.invalidateCatalogCache([productId]);

    let notification = null;
    if (notifyAuthor) {
      const noticeText = `Ваш товар «${product.title}» тимчасово приховано адміністратором. Причина: ${reason}`;
      notification = await this.adminRepository.createNotification({
        adminId: adminUser.id,
        recipientId: product.owner_id,
        productId: product.id,
        type: 'PRODUCT_HIDDEN',
        message: noticeText,
      });

      this.emitRealtime(product.owner_id, 'admin:notification', notification);
      await this.deliverAdminMessageToChat(
        adminUser,
        product.owner_id,
        `[Модерація] ${noticeText}`
      );
    }

    return {
      product: updatedProduct,
      notification,
    };
  }

  // KPIEDU-34 (F-10): Відновлення прихованого товару після усунення порушень
  async restoreProduct(adminUser, productId) {
    const product = await this.adminRepository.findProductById(productId);
    if (!product) {
      throw new NotFoundError('Товар не знайдено');
    }

    if (product.status !== 'HIDDEN') {
      throw new BadRequestError('Відновити можна лише тимчасово прихований товар (HIDDEN)');
    }

    const restoredStatus = product.stock_quantity > 0 ? 'ACTIVE' : 'OUT_OF_STOCK';

    const updatedProduct = await this.adminRepository.updateProductVisibility(productId, {
      status: restoredStatus,
      moderationReason: null,
    });

    await this.invalidateCatalogCache([productId]);

    const noticeText = `Ваш товар «${product.title}» відновлено адміністратором (статус: ${restoredStatus}).`;
    const notification = await this.adminRepository.createNotification({
      adminId: adminUser.id,
      recipientId: product.owner_id,
      productId: product.id,
      type: 'PRODUCT_RESTORED',
      message: noticeText,
    });

    this.emitRealtime(product.owner_id, 'admin:notification', notification);

    return {
      product: updatedProduct,
      notification,
    };
  }

  // KPIEDU-35 (F-11): Надсилання повідомлення автору товару про порушення
  async sendViolationNotice(adminUser, { productId, recipientId, message }) {
    let targetRecipientId = recipientId;
    let product = null;

    if (productId) {
      product = await this.adminRepository.findProductById(productId);
      if (!product) {
        throw new NotFoundError('Товар не знайдено');
      }

      if (targetRecipientId && targetRecipientId !== product.owner_id) {
        throw new BadRequestError('Вказаний recipientId не є власником цього товару');
      }
      targetRecipientId = product.owner_id;
    }

    const recipient = await this.adminRepository.findUserById(targetRecipientId);
    if (!recipient) {
      throw new NotFoundError('Отримувача не знайдено');
    }

    const notification = await this.adminRepository.createNotification({
      adminId: adminUser.id,
      recipientId: targetRecipientId,
      productId: product ? product.id : null,
      type: 'VIOLATION_WARNING',
      message,
    });

    this.emitRealtime(targetRecipientId, 'admin:notification', {
      ...notification,
      productTitle: product ? product.title : null,
    });

    const chatText = product
      ? `[Попередження адміністрації щодо товару «${product.title}»] ${message}`
      : `[Повідомлення адміністрації] ${message}`;

    await this.deliverAdminMessageToChat(adminUser, targetRecipientId, chatText);

    return notification;
  }

  async getAllNotifications(query = {}) {
    const { page, limit, offset } = validatePagination(query);

    const recipientId = query.recipientId ? String(query.recipientId).trim() : undefined;
    if (recipientId && !isValidUUID(recipientId)) {
      throw new BadRequestError('Некоректний формат recipientId (очікується UUID)');
    }

    const productId = query.productId ? String(query.productId).trim() : undefined;
    if (productId && !isValidUUID(productId)) {
      throw new BadRequestError('Некоректний формат productId (очікується UUID)');
    }

    const { items, totalItems } = await this.adminRepository.findAllNotifications({
      recipientId,
      productId,
      limit,
      offset,
    });

    return this.formatPaginatedResponse(items, totalItems, page, limit);
  }

  async getMyNotifications(userId, query = {}) {
    const { page, limit, offset } = validatePagination(query);
    const { items, totalItems } = await this.adminRepository.findNotificationsByRecipient(userId, {
      limit,
      offset,
    });
    return this.formatPaginatedResponse(items, totalItems, page, limit);
  }

  async markNotificationAsRead(userId, notificationId) {
    const updated = await this.adminRepository.markNotificationAsRead(notificationId, userId);
    if (!updated) {
      throw new NotFoundError('Сповіщення не знайдено');
    }
    return updated;
  }

  // KPIEDU-36 (F-12): Список користувачів та їхніх обмежень
  async getUsers(query = {}) {
    const { page, limit, offset } = validatePagination(query);

    const role = query.role ? String(query.role).trim().toUpperCase() : undefined;
    if (role && !ALLOWED_ROLES.includes(role)) {
      throw new BadRequestError(`Некоректна роль. Допустимі значення: ${ALLOWED_ROLES.join(', ')}`);
    }

    const isBanned = this.parseOptionalBoolean(query.isBanned, 'isBanned');
    const canSell = this.parseOptionalBoolean(query.canSell, 'canSell');
    const canBuy = this.parseOptionalBoolean(query.canBuy, 'canBuy');
    const search = query.search ? String(query.search).trim() : undefined;

    const { items, totalItems } = await this.adminRepository.findAllUsers({
      role,
      isBanned,
      canSell,
      canBuy,
      search,
      limit,
      offset,
    });

    return this.formatPaginatedResponse(items, totalItems, page, limit);
  }

  // KPIEDU-36 (F-12): Застосування адміністративних обмежень до облікового запису
  async updateUserRestrictions(adminUser, targetUserId, { isBanned, canSell, canBuy, reason }) {
    if (targetUserId === adminUser.id) {
      throw new BadRequestError('Неможливо застосувати обмеження до власного облікового запису');
    }

    const targetUser = await this.adminRepository.findUserById(targetUserId);
    if (!targetUser) {
      throw new NotFoundError('Користувача не знайдено');
    }

    if (targetUser.role === 'ADMIN') {
      throw new ForbiddenError('Неможливо застосовувати обмеження до іншого адміністратора');
    }

    const updates = {};
    if (isBanned !== undefined) updates.isBanned = isBanned;
    if (canSell !== undefined) updates.canSell = canSell;
    if (canBuy !== undefined) updates.canBuy = canBuy;

    const shouldDisableSelling = isBanned === true || canSell === false;
    if (shouldDisableSelling) {
      updates.isStorefrontActive = false;
    }

    const updatedUser = await this.adminRepository.updateUserRestrictions(targetUserId, updates);

    let hiddenProductsCount = 0;
    if (shouldDisableSelling) {
      const hideReason = reason || 'Обмеження облікового запису адміністратором';
      const hiddenProducts = await this.adminRepository.hideActiveProductsByOwner(
        targetUserId,
        hideReason
      );
      hiddenProductsCount = hiddenProducts.length;
      if (hiddenProductsCount > 0) {
        await this.invalidateCatalogCache(hiddenProducts.map((p) => p.id));
      }
    }

    const changesSummary = [];
    if (isBanned !== undefined) {
      changesSummary.push(isBanned ? 'акаунт заблоковано' : 'блокування акаунту знято');
    }
    if (canSell !== undefined) {
      changesSummary.push(canSell ? 'продаж дозволено' : 'продаж товарів заборонено');
    }
    if (canBuy !== undefined) {
      changesSummary.push(canBuy ? 'покупки дозволено' : 'оформлення замовлень заборонено');
    }

    const noticeText = `Адміністратор оновив права вашого акаунту: ${changesSummary.join(', ')}.${
      reason ? ` Причина: ${reason}` : ''
    }`;

    const notification = await this.adminRepository.createNotification({
      adminId: adminUser.id,
      recipientId: targetUserId,
      productId: null,
      type: 'ACCOUNT_RESTRICTION',
      message: noticeText,
    });

    this.emitRealtime(targetUserId, 'admin:notification', notification);
    this.emitRealtime(targetUserId, 'account:restricted', {
      isBanned: updatedUser.is_banned,
      canSell: updatedUser.can_sell,
      canBuy: updatedUser.can_buy,
      reason,
    });

    return {
      user: updatedUser,
      hiddenProductsCount,
      notification,
    };
  }
}

module.exports = AdminService;
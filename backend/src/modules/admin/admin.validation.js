const { BadRequestError } = require('../../shared/errors/AppError');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

function validatePagination(query = {}) {
  const page = query.page !== undefined ? parseInt(query.page, 10) : 1;
  const limit = query.limit !== undefined ? parseInt(query.limit, 10) : 20;

  if (Number.isNaN(page) || page < 1) {
    throw new BadRequestError('Параметр page має бути не менше 1');
  }

  if (Number.isNaN(limit) || limit < 1 || limit > 100) {
    throw new BadRequestError('Параметр limit має бути в межах від 1 до 100');
  }

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

function validateHideProductInput(body = {}) {
  const { reason, notifyAuthor = true } = body;

  if (!reason || typeof reason !== 'string' || reason.trim().length < 3) {
    throw new BadRequestError('Вкажіть причину приховування товару (мінімум 3 символи)');
  }

  if (reason.trim().length > 1000) {
    throw new BadRequestError('Причина приховування не може перевищувати 1000 символів');
  }

  if (typeof notifyAuthor !== 'boolean') {
    throw new BadRequestError('Параметр notifyAuthor має бути булевим (true або false)');
  }

  return {
    reason: reason.trim(),
    notifyAuthor,
  };
}

function validateSendNotificationInput(body = {}) {
  const { productId, recipientId, message } = body;

  if (!productId && !recipientId) {
    throw new BadRequestError('Вкажіть productId або recipientId отримувача');
  }

  let normalizedProductId = null;
  if (productId !== undefined && productId !== null && productId !== '') {
    if (!isValidUUID(productId)) {
      throw new BadRequestError('Поле productId має бути валідним UUID');
    }
    normalizedProductId = productId.trim();
  }

  let normalizedRecipientId = null;
  if (recipientId !== undefined && recipientId !== null && recipientId !== '') {
    if (!isValidUUID(recipientId)) {
      throw new BadRequestError('Поле recipientId має бути валідним UUID');
    }
    normalizedRecipientId = recipientId.trim();
  }

  if (!message || typeof message !== 'string' || message.trim().length < 3) {
    throw new BadRequestError('Текст повідомлення обов’язковий (мінімум 3 символи)');
  }

  if (message.trim().length > 2000) {
    throw new BadRequestError('Текст повідомлення не може перевищувати 2000 символів');
  }

  return {
    productId: normalizedProductId,
    recipientId: normalizedRecipientId,
    message: message.trim(),
  };
}

function validateRestrictionsInput(body = {}) {
  const { isBanned, canSell, canBuy, reason } = body;
  const validated = {};

  if (isBanned !== undefined) {
    if (typeof isBanned !== 'boolean') {
      throw new BadRequestError('Поле isBanned має бути булевим (true або false)');
    }
    validated.isBanned = isBanned;
  }

  if (canSell !== undefined) {
    if (typeof canSell !== 'boolean') {
      throw new BadRequestError('Поле canSell має бути булевим (true або false)');
    }
    validated.canSell = canSell;
  }

  if (canBuy !== undefined) {
    if (typeof canBuy !== 'boolean') {
      throw new BadRequestError('Поле canBuy має бути булевим (true або false)');
    }
    validated.canBuy = canBuy;
  }

  if (Object.keys(validated).length === 0) {
    throw new BadRequestError('Передайте хоча б одне обмеження: isBanned, canSell або canBuy');
  }

  if (reason !== undefined && reason !== null && reason !== '') {
    if (typeof reason !== 'string' || reason.trim().length > 1000) {
      throw new BadRequestError('Причина обмеження має бути рядком до 1000 символів');
    }
    validated.reason = reason.trim();
  } else {
    validated.reason = null;
  }

  return validated;
}

module.exports = {
  isValidUUID,
  validatePagination,
  validateHideProductInput,
  validateSendNotificationInput,
  validateRestrictionsInput,
};
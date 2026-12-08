const jwt = require('jsonwebtoken');
const db = require('../config/db');
const redisSessionStore = require('../shared/session/redisSessionStore');
const {
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
} = require('../shared/errors/AppError');

const RESOURCE_OWNER_COLUMNS = {
  products: 'owner_id',
  orders: 'buyer_id',
  storefront_profiles: 'user_id',
  carts: 'buyer_id',
  chat_messages: 'sender_id',
  users: 'id',
};

async function authenticateJWT(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new UnauthorizedError('Токен авторизації відсутній або має невірний формат'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new UnauthorizedError('Токен авторизації відсутній'));
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not defined in environment variables');
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return next(new UnauthorizedError('Термін дії токена авторизації минув'));
      }
      return next(new UnauthorizedError('Недійсний токен авторизації'));
    }

    const isRevoked = await redisSessionStore.isTokenRevoked({
      jti: payload.jti,
      userId: payload.id,
      issuedAtSeconds: payload.iat,
    });

    if (isRevoked) {
      return next(new UnauthorizedError('Сесію завершено або токен відкликано'));
    }

    const { rows } = await db.query(
      `SELECT id, email, full_name, phone, role, is_storefront_active, is_banned, can_sell, can_buy
       FROM users
       WHERE id = $1`,
      [payload.id]
    );

    const user = rows[0];
    if (!user) {
      return next(new UnauthorizedError('Користувача не знайдено'));
    }

    if (user.is_banned) {
      return next(new ForbiddenError('Ваш обліковий запис заблоковано'));
    }

    req.auth = {
      jti: payload.jti || null,
      iat: payload.iat || null,
      exp: payload.exp || null,
    };

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      phone: user.phone,
      role: user.role,
      isStorefrontActive: user.is_storefront_active,
      canSell: user.can_sell,
      canBuy: user.can_buy,
    };

    next();
  } catch (err) {
    next(err);
  }
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return next(new UnauthorizedError('Необхідна авторизація'));
  }
  next();
}

function requireStorefront(req, res, next) {
  if (!req.user) {
    return next(new UnauthorizedError('Необхідна авторизація для доступу до вітрини'));
  }

  if (req.user.role === 'ADMIN') {
    return next();
  }

  if (!req.user.isStorefrontActive || !req.user.canSell) {
    return next(new ForbiddenError('Доступ дозволено лише продавцям з активною вітриною'));
  }

  next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Необхідна авторизація'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError('Недостатньо прав для виконання цієї дії'));
    }

    next();
  };
}

function requireOwnership(resource, { paramName = 'id', allowAdmin = true } = {}) {
  const ownerColumn = RESOURCE_OWNER_COLUMNS[resource];
  if (!ownerColumn) {
    throw new Error(`Unsupported resource for ownership check: ${resource}`);
  }

  return async (req, res, next) => {
    try {
      if (!req.user) {
        return next(new UnauthorizedError('Необхідна авторизація'));
      }

      const resourceId = req.params[paramName];
      if (!resourceId) {
        return next(new BadRequestError(`Відсутній обов’язковий параметр маршруту: ${paramName}`));
      }

      const query = `SELECT ${ownerColumn} AS owner_id FROM ${resource} WHERE id = $1`;
      const { rows } = await db.query(query, [resourceId]);

      if (!rows[0]) {
        return next(new NotFoundError('Ресурс не знайдено'));
      }

      if (allowAdmin && req.user.role === 'ADMIN') {
        return next();
      }

      if (rows[0].owner_id !== req.user.id) {
        return next(new ForbiddenError('Доступ заборонено: ви не є власником цього ресурсу'));
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  authenticateJWT,
  requireAuth,
  requireStorefront,
  requireRole,
  requireOwnership,
};
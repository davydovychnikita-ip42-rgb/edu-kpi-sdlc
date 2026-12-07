const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const {
  ConflictError,
  UnauthorizedError,
  ForbiddenError,
} = require('../../shared/errors/AppError');

const SALT_ROUNDS = 10;

function parseDurationToSeconds(expiresIn, fallbackSeconds = 86400) {
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0) {
    return Math.floor(expiresIn);
  }
  if (typeof expiresIn === 'string') {
    const trimmed = expiresIn.trim();
    if (/^\d+$/.test(trimmed)) {
      return Number(trimmed);
    }
    const match = trimmed.match(/^(\d+)([smhd])$/i);
    if (match) {
      const value = Number(match[1]);
      const unit = match[2].toLowerCase();
      const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
      return value * multipliers[unit];
    }
  }
  return fallbackSeconds;
}

class AuthService {
  constructor(authRepository, sessionStore = null) {
    this.authRepository = authRepository;
    this.sessionStore = sessionStore;
  }

  async register({ email, password, fullName, phone }) {
    const existingUser = await this.authRepository.findByEmail(email);
    if (existingUser) {
      throw new ConflictError('Користувач із такою електронною поштою вже існує');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    return this.authRepository.createUser({
      email,
      passwordHash,
      fullName,
      phone,
    });
  }

  async login({ email, password }, meta = {}) {
    const user = await this.authRepository.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Невірна електронна пошта або пароль');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Невірна електронна пошта або пароль');
    }

    if (user.is_banned) {
      throw new ForbiddenError('Ваш обліковий запис заблоковано');
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not defined in environment variables');
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '24h';
    const ttlSeconds = parseDurationToSeconds(expiresIn, 86400);
    const jti = crypto.randomUUID();

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        isStorefrontActive: user.is_storefront_active,
        jti,
      },
      process.env.JWT_SECRET,
      { expiresIn }
    );

    if (this.sessionStore) {
      await this.sessionStore.createSession({
        jti,
        userId: user.id,
        ttlSeconds,
        userAgent: meta.userAgent || null,
        ip: meta.ip || null,
      });
    }

    const { password_hash, ...safeUser } = user;

    return {
      token,
      user: safeUser,
    };
  }

  async logout(authContext = {}) {
    if (!this.sessionStore) return { loggedOut: true };

    const nowSeconds = Math.floor(Date.now() / 1000);
    const remainingTtl = authContext.exp ? Math.max(authContext.exp - nowSeconds, 1) : 86400;

    await this.sessionStore.revokeSession({
      jti: authContext.jti,
      userId: authContext.userId,
      ttlSeconds: remainingTtl,
    });

    return { loggedOut: true };
  }

  async logoutAll(authContext = {}) {
    if (!this.sessionStore || !authContext.userId) {
      return { loggedOutAll: true };
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const remainingTtl = authContext.exp ? Math.max(authContext.exp - nowSeconds, 1) : 86400;

    await this.sessionStore.revokeAllUserSessions(authContext.userId, remainingTtl);
    return { loggedOutAll: true };
  }

  async getActiveSessions(userId, currentJti = null) {
    if (!this.sessionStore) return [];

    const sessions = await this.sessionStore.listUserSessions(userId);
    return sessions.map((s) => ({
      ...s,
      isCurrent: Boolean(currentJti && s.jti === currentJti),
    }));
  }
}

module.exports = AuthService;
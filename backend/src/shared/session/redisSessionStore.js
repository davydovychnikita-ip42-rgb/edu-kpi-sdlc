const Redis = require('ioredis');
const { redisConnection } = require('../../config/redis');

class RedisSessionStore {
  constructor() {
    this.client = new Redis({
      ...redisConnection,
      commandTimeout: 1000,
      retryStrategy: (times) => Math.min(times * 200, 2000),
    });

    this.client.on('error', (err) => {
      console.error('[RedisSessionStore] Redis error:', err.message);
    });
  }

  sessionKey(jti) {
    return `auth:session:${jti}`;
  }

  revokedTokenKey(jti) {
    return `auth:revoked:jti:${jti}`;
  }

  userSessionsKey(userId) {
    return `auth:user_sessions:${userId}`;
  }

  userRevokedAfterKey(userId) {
    return `auth:revoked:user:${userId}`;
  }

  async createSession({ jti, userId, ttlSeconds, userAgent = null, ip = null }) {
    if (!jti || !userId || !ttlSeconds || ttlSeconds <= 0) return;

    try {
      const nowSeconds = Math.floor(Date.now() / 1000);
      const sessionPayload = JSON.stringify({
        jti,
        userId,
        userAgent,
        ip,
        createdAt: new Date().toISOString(),
        expiresAt: new Date((nowSeconds + ttlSeconds) * 1000).toISOString(),
      });

      const sKey = this.sessionKey(jti);
      const uKey = this.userSessionsKey(userId);

      await this.client
        .multi()
        .set(sKey, sessionPayload, 'EX', ttlSeconds)
        .sadd(uKey, jti)
        .expire(uKey, Math.max(ttlSeconds, 3600))
        .exec();
    } catch (err) {
      console.warn('[RedisSessionStore] createSession failed:', err.message);
    }
  }

  async isTokenRevoked({ jti, userId, issuedAtSeconds }) {
    try {
      if (jti) {
        const revokedJti = await this.client.get(this.revokedTokenKey(jti));
        if (revokedJti) return true;
      }

      if (userId && issuedAtSeconds) {
        const revokedAtRaw = await this.client.get(this.userRevokedAfterKey(userId));
        if (revokedAtRaw && Number(issuedAtSeconds) <= Number(revokedAtRaw)) {
          return true;
        }
      }

      return false;
    } catch (err) {
      console.warn('[RedisSessionStore] isTokenRevoked failed:', err.message);
      return false;
    }
  }

  async revokeSession({ jti, userId, ttlSeconds = 86400 }) {
    const safeTtl = Math.max(Number(ttlSeconds) || 0, 1);
    try {
      const pipeline = this.client.multi();
      if (jti) {
        pipeline.set(this.revokedTokenKey(jti), '1', 'EX', safeTtl);
        pipeline.del(this.sessionKey(jti));
      }
      if (userId && jti) {
        pipeline.srem(this.userSessionsKey(userId), jti);
      }
      await pipeline.exec();
    } catch (err) {
      console.warn('[RedisSessionStore] revokeSession failed:', err.message);
    }
  }

  async revokeAllUserSessions(userId, ttlSeconds = 86400) {
    if (!userId) return;
    const safeTtl = Math.max(Number(ttlSeconds) || 0, 1);
    const nowSeconds = Math.floor(Date.now() / 1000);

    try {
      const uKey = this.userSessionsKey(userId);
      const jtis = await this.client.smembers(uKey);
      const pipeline = this.client.multi();

      pipeline.set(this.userRevokedAfterKey(userId), String(nowSeconds), 'EX', safeTtl);

      for (const jti of jtis) {
        pipeline.set(this.revokedTokenKey(jti), '1', 'EX', safeTtl);
        pipeline.del(this.sessionKey(jti));
      }
      pipeline.del(uKey);

      await pipeline.exec();
    } catch (err) {
      console.warn('[RedisSessionStore] revokeAllUserSessions failed:', err.message);
    }
  }

  async listUserSessions(userId) {
    if (!userId) return [];

    try {
      const uKey = this.userSessionsKey(userId);
      const jtis = await this.client.smembers(uKey);
      if (!jtis.length) return [];

      const keys = jtis.map((jti) => this.sessionKey(jti));
      const rawSessions = await this.client.mget(...keys);

      const activeSessions = [];
      const expiredJtis = [];

      rawSessions.forEach((raw, idx) => {
        if (!raw) {
          expiredJtis.push(jtis[idx]);
          return;
        }
        try {
          activeSessions.push(JSON.parse(raw));
        } catch {
          expiredJtis.push(jtis[idx]);
        }
      });

      if (expiredJtis.length > 0) {
        await this.client.srem(uKey, ...expiredJtis);
      }

      return activeSessions;
    } catch (err) {
      console.warn('[RedisSessionStore] listUserSessions failed:', err.message);
      return [];
    }
  }

  async close() {
    if (this.client.status !== 'end') {
      await this.client.quit();
    }
  }
}

module.exports = new RedisSessionStore();
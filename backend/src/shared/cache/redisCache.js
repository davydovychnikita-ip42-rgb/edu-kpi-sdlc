const Redis = require('ioredis');
const { redisConnection } = require('../../config/redis');

class RedisCache {
  constructor() {
    this.client = new Redis({
      ...redisConnection,
      commandTimeout: 1000,
      retryStrategy: (times) => Math.min(times * 200, 2000),
    });

    this.client.on('error', (err) => {
      console.error('[RedisCache] Redis error:', err.message);
    });
  }

  async getJson(key) {
    try {
      const raw = await this.client.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.warn(`[RedisCache] GET failed for "${key}":`, err.message);
      return null;
    }
  }

  async setJson(key, value, ttlSeconds = 60) {
    try {
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      console.warn(`[RedisCache] SET failed for "${key}":`, err.message);
    }
  }

  async del(key) {
    try {
      await this.client.del(key);
    } catch (err) {
      console.warn(`[RedisCache] DEL failed for "${key}":`, err.message);
    }
  }

  async getVersion(versionKey) {
    try {
      const version = await this.client.get(versionKey);
      return version || '1';
    } catch (err) {
      console.warn(`[RedisCache] GET version failed for "${versionKey}":`, err.message);
      return '1';
    }
  }

  async bumpVersion(versionKey) {
    try {
      return await this.client.incr(versionKey);
    } catch (err) {
      console.warn(`[RedisCache] INCR version failed for "${versionKey}":`, err.message);
      return null;
    }
  }

  async close() {
    if (this.client.status !== 'end') {
      await this.client.quit();
    }
  }
}

module.exports = new RedisCache();
const { Emitter } = require('@socket.io/redis-emitter');
const Redis = require('ioredis');
const { redisConnection } = require('../../config/redis');

const redisClient = new Redis(redisConnection);

redisClient.on('error', (err) => {
    console.error('[SocketEmitter] Redis error:', err.message);
});

const ioEmitter = new Emitter(redisClient);

function notifyUser(userId, eventName, payload) {
    if (!userId) return;
    ioEmitter.to(`user:${userId}`).emit(eventName, payload);
}

async function closeEmitter() {
    if (redisClient.status !== 'end') {
        await redisClient.quit();
    }
}

module.exports = {
    notifyUser,
    closeEmitter,
};
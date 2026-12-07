const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const Redis = require('ioredis');
const jwt = require('jsonwebtoken');
const db = require('../../config/db');
const { redisConnection } = require('../../config/redis');
const redisSessionStore = require('../../shared/session/redisSessionStore');
const ChatRepository = require('./chat.repository');
const ChatService = require('./chat.service');
const {
  isValidUUID,
  validateSendMessageInput,
} = require('./chat.validation');

const chatRepository = new ChatRepository(db);
const chatService = new ChatService(chatRepository);

function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    path: '/ws',
    cors: {
      origin: process.env.FRONTEND_URL || '*',
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  const pubClient = new Redis(redisConnection);
  const subClient = pubClient.duplicate();

  pubClient.on('error', (err) => {
    console.error('[SocketIO] Redis pubClient error:', err.message);
  });
  subClient.on('error', (err) => {
    console.error('[SocketIO] Redis subClient error:', err.message);
  });

  io.adapter(createAdapter(pubClient, subClient));

  io.use(async (socket, next) => {
    try {
      if (!process.env.JWT_SECRET) {
        return next(new Error('INTERNAL_ERROR: JWT_SECRET is not configured'));
      }

      const authHeader = socket.handshake.headers?.authorization;
      const token =
        socket.handshake.auth?.token ||
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null);

      if (!token) {
        return next(new Error('UNAUTHORIZED: Токен авторизації відсутній'));
      }

      let payload;
      try {
        payload = jwt.verify(token, process.env.JWT_SECRET);
      } catch (err) {
        if (err.name === 'TokenExpiredError') {
          return next(new Error('UNAUTHORIZED: Термін дії токена минув'));
        }
        return next(new Error('UNAUTHORIZED: Недійсний токен авторизації'));
      }

      const isRevoked = await redisSessionStore.isTokenRevoked({
        jti: payload.jti,
        userId: payload.id,
        issuedAtSeconds: payload.iat,
      });

      if (isRevoked) {
        return next(new Error('UNAUTHORIZED: Сесію завершено або токен відкликано'));
      }

      const { rows } = await db.query(
        'SELECT id, email, full_name, role, is_banned FROM users WHERE id = $1',
        [payload.id]
      );

      const user = rows[0];
      if (!user) {
        return next(new Error('UNAUTHORIZED: Користувача не знайдено'));
      }

      if (user.is_banned) {
        return next(new Error('FORBIDDEN: Ваш обліковий запис заблоковано'));
      }

      socket.user = {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
      };

      next();
    } catch (err) {
      next(new Error('INTERNAL_ERROR: Помилка перевірки авторизації'));
    }
  });

  io.on('connection', (socket) => {
    const userRoom = `user:${socket.user.id}`;
    socket.join(userRoom);

    console.log(`[SocketIO] User connected: ${socket.user.id} (socket: ${socket.id})`);

    socket.on('chat:send', async (payload, ack) => {
      try {
        const validated = validateSendMessageInput(payload || {});
        const message = await chatService.sendMessage(socket.user, validated);

        io.to(`user:${message.receiverId}`).emit('chat:message', message);
        socket.to(userRoom).emit('chat:message', message);

        if (typeof ack === 'function') {
          ack({ status: 'ok', data: message });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({
            status: 'error',
            code: err.errorCode || 'CHAT_ERROR',
            message: err.message,
          });
        }
      }
    });

    socket.on('chat:typing', (payload = {}) => {
      const { receiverId, orderId = null, isTyping = false } = payload;

      if (!isValidUUID(receiverId) || receiverId.trim() === socket.user.id) {
        return;
      }

      io.to(`user:${receiverId.trim()}`).emit('chat:typing', {
        senderId: socket.user.id,
        orderId: isValidUUID(orderId) ? orderId.trim() : null,
        isTyping: Boolean(isTyping),
      });
    });

    socket.on('disconnect', (reason) => {
      console.log(`[SocketIO] User disconnected: ${socket.user.id} (${reason})`);
    });
  });

  return {
    io,
    close: async () => {
      await io.close();
      await Promise.allSettled([pubClient.quit(), subClient.quit()]);
    },
  };
}

module.exports = {
  initSocketServer,
};
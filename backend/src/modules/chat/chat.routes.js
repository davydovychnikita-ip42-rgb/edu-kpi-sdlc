const express = require('express');
const db = require('../../config/db');
const { authenticateJWT, requireAuth } = require('../../middlewares/auth.middleware');
const ChatRepository = require('./chat.repository');
const ChatService = require('./chat.service');
const ChatController = require('./chat.controller');

const router = express.Router();

const chatRepository = new ChatRepository(db);
const chatService = new ChatService(chatRepository);
const chatController = new ChatController(chatService);

router.use(authenticateJWT, requireAuth);

// Список усіх діалогів поточного користувача
router.get('/dialogs', chatController.getMyDialogs);

// Історія повідомлень із конкретним співрозмовником (?orderId=...&limit=50&offset=0)
router.get('/dialogs/:peerId', chatController.getDialogHistory);

// Історія чату по конкретному замовленню (доступна покупцю, продавцю та ADMIN)
router.get('/orders/:orderId', chatController.getOrderChatHistory);

module.exports = router;
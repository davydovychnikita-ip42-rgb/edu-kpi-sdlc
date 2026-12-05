const express = require('express');
const db = require('../../config/db');
const { authenticateJWT, requireAuth } = require('../../middlewares/auth.middleware');
const CartRepository = require('./cart.repository');
const CartService = require('./cart.service');
const CartController = require('./cart.controller');

const router = express.Router();

const cartRepository = new CartRepository(db);
const cartService = new CartService(cartRepository);
const cartController = new CartController(cartService);

router.use(authenticateJWT, requireAuth);

// Перегляд кошика та очищення всього кошика
router.get('/', cartController.getCart);
router.delete('/', cartController.clearCart);

// Додавання, зміна кількості та видалення окремого товару
router.post('/items', cartController.addItem);
router.patch('/items/:productId', cartController.updateItemQuantity);
router.delete('/items/:productId', cartController.removeItem);

module.exports = router;
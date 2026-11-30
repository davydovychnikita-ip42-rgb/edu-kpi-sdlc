const express = require('express');
const db = require('../../config/db');
const { authenticateJWT, requireAuth } = require('../../middlewares/auth.middleware');
const OrdersRepository = require('./orders.repository');
const OrdersService = require('./orders.service');
const OrdersController = require('./orders.controller');

const router = express.Router();

const ordersRepository = new OrdersRepository(db);
const ordersService = new OrdersService(ordersRepository);
const ordersController = new OrdersController(ordersService);

// KPIEDU-15: Оформлення замовлення та перегляд історії
router.post('/checkout', authenticateJWT, requireAuth, ordersController.checkout);
router.get('/', authenticateJWT, requireAuth, ordersController.getMyOrders);
router.get('/:id', authenticateJWT, requireAuth, ordersController.getOrderById);

module.exports = router;
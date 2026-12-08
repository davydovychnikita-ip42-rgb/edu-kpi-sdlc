const express = require('express');
const db = require('../../config/db');
const { authenticateJWT, requireAuth } = require('../../middlewares/auth.middleware');
const OrdersRepository = require('../orders/orders.repository');
const OrdersService = require('../orders/orders.service');
const NovaPoshtaMock = require('./novaPoshta.mock');
const DeliveryService = require('./delivery.service');

const router = express.Router();

const ordersService = new OrdersService(new OrdersRepository(db));
const deliveryService = new DeliveryService(new NovaPoshtaMock());

router.use(authenticateJWT, requireAuth);

router.get('/branches', async (req, res, next) => {
  try {
    res.status(200).json(await deliveryService.getBranches());
  } catch (err) {
    next(err);
  }
});

// Доступ перевіряє OrdersService: покупець, продавець із замовлення або ADMIN
router.get('/tracking/:orderId', async (req, res, next) => {
  try {
    const order = await ordersService.getOrderById(req.params.orderId, req.user);
    res.status(200).json(deliveryService.getTracking(order));
  } catch (err) {
    next(err);
  }
});

module.exports = router;

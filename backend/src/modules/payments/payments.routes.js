const express = require('express');
const db = require('../../config/db');
const PaymentsRepository = require('./payments.repository');
const PaymentsService = require('./payments.service');
const PaymentsController = require('./payments.controller');

const paymentsRepository = new PaymentsRepository(db);
const paymentsService = new PaymentsService(paymentsRepository);
const paymentsController = new PaymentsController(paymentsService);

// Маршрут вебхуків: /api/v1/webhooks
const webhooksRouter = express.Router();
webhooksRouter.post('/payment', paymentsController.handlePaymentWebhook);

// Маршрути Mock-платіжної системи: /api/v1/payments
const paymentsRouter = express.Router();
paymentsRouter.get('/mock/checkout/:orderId', paymentsController.getMockCheckout);
paymentsRouter.post('/mock/simulate', paymentsController.simulateMockPayment);

module.exports = {
    webhooksRouter,
    paymentsRouter,
    paymentsService,
};
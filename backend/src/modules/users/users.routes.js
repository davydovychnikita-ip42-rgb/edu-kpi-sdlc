const express = require('express');
const db = require('../../config/db');
const { authenticateJWT, requireAuth } = require('../../middlewares/auth.middleware');
const UsersRepository = require('./users.repository');
const UsersService = require('./users.service');
const UsersController = require('./users.controller');

const router = express.Router();

const usersRepository = new UsersRepository(db);
const usersService = new UsersService(usersRepository);
const usersController = new UsersController(usersService);

// Єдиний профіль поточного користувача
router.get('/profile', authenticateJWT, requireAuth, usersController.getMyProfile);
router.patch('/profile', authenticateJWT, requireAuth, usersController.updateMyProfile);

// Перемикач «Режим вітрини» (збереження статусу та даних вітрини)
router.patch(
    '/profile/storefront',
    authenticateJWT,
    requireAuth,
    usersController.toggleStorefrontMode
);

// Публічна сторінка вітрини майстра
router.get('/:id/storefront', usersController.getPublicStorefront);

module.exports = router;
const express = require('express');
const db = require('../../config/db');
const redisSessionStore = require('../../shared/session/redisSessionStore');
const AuthRepository = require('./auth.repository');
const AuthService = require('./auth.service');
const AuthController = require('./auth.controller');
const { authenticateJWT } = require('../../middlewares/auth.middleware');

const router = express.Router();

const authRepository = new AuthRepository(db);
const authService = new AuthService(authRepository, redisSessionStore);
const authController = new AuthController(authService);

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/logout', authenticateJWT, authController.logout);
router.post('/logout-all', authenticateJWT, authController.logoutAll);
router.get('/sessions', authenticateJWT, authController.getSessions);
router.get('/me', authenticateJWT, authController.getMe);

module.exports = router;
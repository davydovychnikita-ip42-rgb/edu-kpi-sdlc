const express = require('express');
const db = require('../../config/db');
const redisCache = require('../../shared/cache/redisCache');
const socketEmitter = require('../../shared/realtime/socketEmitter');
const { authenticateJWT, requireRole } = require('../../middlewares/auth.middleware');
const AdminRepository = require('./admin.repository');
const AdminService = require('./admin.service');
const AdminController = require('./admin.controller');

const router = express.Router();

const adminRepository = new AdminRepository(db);
const adminService = new AdminService(adminRepository, redisCache, socketEmitter);
const adminController = new AdminController(adminService);

// Сповіщення від адміністрації для поточного авторизованого користувача
router.get('/notifications/my', authenticateJWT, adminController.getMyNotifications);
router.patch('/notifications/:id/read', authenticateJWT, adminController.markNotificationAsRead);

// Усі нижченаведені маршрути доступні лише адміністраторам (role = ADMIN)
router.use(authenticateJWT, requireRole('ADMIN'));

// KPIEDU-34 (F-10): Модерація та тимчасове приховування товарів
router.get('/products', adminController.getProducts);
router.patch('/products/:id/hide', adminController.hideProduct);
router.patch('/products/:id/restore', adminController.restoreProduct);

// KPIEDU-35 (F-11): Повідомлення авторам товарів про порушення
router.post('/notifications', adminController.sendNotification);
router.get('/notifications', adminController.getAllNotifications);

// KPIEDU-36 (F-12): Керування обмеженнями облікових записів
router.get('/users', adminController.getUsers);
router.patch('/users/:id/restrictions', adminController.updateUserRestrictions);

module.exports = router;
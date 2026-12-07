const express = require('express');
const db = require('../../config/db');
const redisCache = require('../../shared/cache/redisCache');
const { authenticateJWT, requireStorefront } = require('../../middlewares/auth.middleware');
const CatalogRepository = require('./catalog.repository');
const CatalogService = require('./catalog.service');
const CatalogController = require('./catalog.controller');

const router = express.Router();

const catalogRepository = new CatalogRepository(db);
const catalogService = new CatalogService(catalogRepository, redisCache);
const catalogController = new CatalogController(catalogService);

// Список категорій із кешуванням у Redis (має бути перед /:id)
router.get('/categories', catalogController.getCategories);

router.get('/search', catalogController.searchProducts);

// Власні товари авторизованого користувача для вітрини
router.get('/my', authenticateJWT, catalogController.getMyProducts);

// KPIEDU-10 / KPIEDU-31 / KPIEDU-32: Каталог товарів із оптимізацією та Redis-кешем
router.get('/', catalogController.getCatalog);

// KPIEDU-12: Додавання власного товару на продаж (F-8)
router.post('/', authenticateJWT, requireStorefront, catalogController.createProduct);

// Детальна інформація про конкретний товар
router.get('/:id', catalogController.getProductById);

// KPIEDU-13: Редагування товару та зняття з продажу (F-9)
router.patch('/:id', authenticateJWT, requireStorefront, catalogController.updateProduct);
router.delete('/:id', authenticateJWT, requireStorefront, catalogController.deleteProduct);

module.exports = router;
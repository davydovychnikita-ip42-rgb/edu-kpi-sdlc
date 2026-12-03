const express = require('express');
const db = require('../../config/db');
const { authenticateJWT, requireStorefront } = require('../../middlewares/auth.middleware');
const CatalogRepository = require('./catalog.repository');
const CatalogService = require('./catalog.service');
const CatalogController = require('./catalog.controller');

const router = express.Router();

const catalogRepository = new CatalogRepository(db);
const catalogService = new CatalogService(catalogRepository);
const catalogController = new CatalogController(catalogService);

// Список категорій (має бути перед /:id)
router.get('/categories', async (req, res, next) => {
  try {
    const { rows } = await db.query('SELECT * FROM categories ORDER BY name ASC');
    res.status(200).json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/search', catalogController.searchProducts);

// KPIEDU-10: Каталог товарів із пагінацією та фільтрацією
router.get('/', catalogController.getCatalog);

// KPIEDU-12: Додавання власного товару на продаж (F-8)
router.post('/', authenticateJWT, requireStorefront, catalogController.createProduct);

// Детальна інформація про конкретний товар
router.get('/:id', catalogController.getProductById);

// KPIEDU-13: Редагування товару та зняття з продажу (F-9)
router.patch('/:id', authenticateJWT, requireStorefront, catalogController.updateProduct);
router.delete('/:id', authenticateJWT, requireStorefront, catalogController.deleteProduct);

module.exports = router;
class CatalogController {
  constructor(catalogService) {
    this.catalogService = catalogService;
  }

  getCategories = async (req, res, next) => {
    try {
      const categories = await this.catalogService.getCategories();
      res.status(200).json(categories);
    } catch (err) {
      next(err);
    }
  };

  getCatalog = async (req, res, next) => {
    try {
      const result = await this.catalogService.getCatalog(req.query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  getMyProducts = async (req, res, next) => {
    try {
      const result = await this.catalogService.getMyProducts(req.user.id, req.query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  getProductById = async (req, res, next) => {
    try {
      const product = await this.catalogService.getProductById(req.params.id);
      res.status(200).json(product);
    } catch (err) {
      next(err);
    }
  };

  createProduct = async (req, res, next) => {
    try {
      const product = await this.catalogService.createProduct(req.user.id, req.body);
      res.status(201).json(product);
    } catch (err) {
      next(err);
    }
  };

  updateProduct = async (req, res, next) => {
    try {
      const product = await this.catalogService.updateProduct(req.params.id, req.user, req.body);
      res.status(200).json(product);
    } catch (err) {
      next(err);
    }
  };

  deleteProduct = async (req, res, next) => {
    try {
      const archivedProduct = await this.catalogService.deleteProduct(req.params.id, req.user);
      res.status(200).json({
        message: 'Товар успішно знято з продажу (архівовано)',
        product: archivedProduct,
      });
    } catch (err) {
      next(err);
    }
  };

  searchProducts = async (req, res, next) => {
    try {
      const result = await this.catalogService.searchProducts(req.query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}

module.exports = CatalogController;
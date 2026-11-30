class CatalogController {
  constructor(catalogService) {
    this.catalogService = catalogService;
  }

  getCatalog = async (req, res, next) => {
    try {
      const result = await this.catalogService.getCatalog(req.query);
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
}

module.exports = CatalogController;
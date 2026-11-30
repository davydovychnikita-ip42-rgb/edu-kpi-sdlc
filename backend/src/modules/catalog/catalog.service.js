const { BadRequestError, NotFoundError } = require('../../shared/errors/AppError');

class CatalogService {
  constructor(catalogRepository) {
    this.catalogRepository = catalogRepository;
  }

  async getCatalog(queryParams) {
    const page = parseInt(queryParams.page, 10) || 1;
    const limit = parseInt(queryParams.limit, 10) || 12;

    if (page < 1) {
      throw new BadRequestError('Параметр page має бути не менше 1');
    }

    if (limit < 1 || limit > 100) {
      throw new BadRequestError('Параметр limit має бути в межах від 1 до 100');
    }

    const minPrice = queryParams.minPrice !== undefined ? Number(queryParams.minPrice) : undefined;
    const maxPrice = queryParams.maxPrice !== undefined ? Number(queryParams.maxPrice) : undefined;

    if ((minPrice !== undefined && Number.isNaN(minPrice)) || (maxPrice !== undefined && Number.isNaN(maxPrice))) {
      throw new BadRequestError('minPrice та maxPrice мають бути числами');
    }

    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new BadRequestError('minPrice не може бути більшим за maxPrice');
    }

    const offset = (page - 1) * limit;

    const { items, totalItems } = await this.catalogRepository.findAllPaginated({
      limit,
      offset,
      categoryId: queryParams.categoryId,
      material: queryParams.material,
      minPrice,
      maxPrice,
      sortBy: queryParams.sortBy,
      sortOrder: queryParams.sortOrder,
    });

    const totalPages = Math.ceil(totalItems / limit) || 1;

    return {
      data: items,
      pagination: {
        totalItems,
        totalPages,
        currentPage: page,
        limit,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async getProductById(id) {
    const product = await this.catalogRepository.findByIdWithDetails(id);

    if (!product || product.status === 'HIDDEN' || product.status === 'ARCHIVED') {
      throw new NotFoundError('Товар не знайдено');
    }

    return product;
  }
}

module.exports = CatalogService;
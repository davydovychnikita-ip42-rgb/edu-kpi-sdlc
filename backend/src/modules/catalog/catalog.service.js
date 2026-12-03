const { BadRequestError, ForbiddenError, NotFoundError } = require('../../shared/errors/AppError');

class CatalogService {
  constructor(catalogRepository) {
    this.catalogRepository = catalogRepository;
  }

  normalizeSearchParam(value, fieldName) {
    if (value === undefined || value === null) {
      return undefined;
    }

    const trimmed = String(value).trim();
    if (!trimmed) {
      return undefined;
    }

    if (trimmed.length > 100) {
      throw new BadRequestError(`Параметр ${fieldName} не може перевищувати 100 символів`);
    }

    return trimmed;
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

    const search = this.normalizeSearchParam(queryParams.q ?? queryParams.search, 'q');
    const title = this.normalizeSearchParam(queryParams.title, 'title');
    const type = this.normalizeSearchParam(queryParams.type ?? queryParams.category, 'type');

    const offset = (page - 1) * limit;

    const { items, totalItems } = await this.catalogRepository.findAllPaginated({
      limit,
      offset,
      search,
      title,
      type,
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

  async searchProducts(queryParams) {
    const search = this.normalizeSearchParam(queryParams.q ?? queryParams.search, 'q');
    const title = this.normalizeSearchParam(queryParams.title, 'title');
    const type = this.normalizeSearchParam(queryParams.type ?? queryParams.category, 'type');

    if (!search && !title && !type) {
      throw new BadRequestError('Вкажіть пошуковий параметр: q, title або type');
    }

    return this.getCatalog({
      ...queryParams,
      q: search,
      title,
      type,
    });
  }

  async getProductById(id) {
    const product = await this.catalogRepository.findByIdWithDetails(id);

    if (!product || product.status === 'HIDDEN' || product.status === 'ARCHIVED') {
      throw new NotFoundError('Товар не знайдено');
    }

    return product;
  }

  async createProduct(ownerId, payload) {
    const user = await this.catalogRepository.findUserSellPermissions(ownerId);

    if (!user) {
      throw new NotFoundError('Користувача не знайдено');
    }

    if (user.is_banned) {
      throw new ForbiddenError('Ваш акаунт заблоковано адміністратором');
    }

    if (!user.can_sell) {
      throw new ForbiddenError('Вам заборонено виставляти товари на продаж');
    }

    if (!user.is_storefront_active) {
      throw new ForbiddenError('Активуйте «Режим вітрини» у профілі, щоб додавати товари');
    }

    const { title, description, material, categoryId } = payload;
    const price = Number(payload.price);
    const stockQuantity = payload.stockQuantity !== undefined ? Number(payload.stockQuantity) : 1;

    if (!title || typeof title !== 'string' || title.trim().length < 2) {
      throw new BadRequestError('Назва товару обов’язкова і має містити мінімум 2 символи');
    }

    if (Number.isNaN(price) || price < 0) {
      throw new BadRequestError('Ціна товару має бути невід’ємним числом');
    }

    if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
      throw new BadRequestError('Кількість товару на складі має бути цілим невід’ємним числом');
    }

    const status = stockQuantity > 0 ? 'ACTIVE' : 'OUT_OF_STOCK';

    return this.catalogRepository.createProduct({
      ownerId,
      categoryId,
      title: title.trim(),
      description: description ? description.trim() : null,
      material: material ? material.trim() : null,
      price,
      stockQuantity,
      status,
    });
  }

  async updateProduct(productId, user, payload) {
    const product = await this.catalogRepository.findById(productId);

    if (!product) {
      throw new NotFoundError('Товар не знайдено');
    }

    if (product.owner_id !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenError('Ви не маєте прав редагувати чужий товар');
    }

    if (user.role !== 'ADMIN') {
      const userPermissions = await this.catalogRepository.findUserSellPermissions(user.id);
      if (userPermissions && userPermissions.is_banned) {
        throw new ForbiddenError('Ваш акаунт заблоковано адміністратором');
      }
    }

    const updates = {};

    if (payload.title !== undefined) {
      if (typeof payload.title !== 'string' || payload.title.trim().length < 2) {
        throw new BadRequestError('Назва товару має містити мінімум 2 символи');
      }
      updates.title = payload.title.trim();
    }

    if (payload.description !== undefined) {
      updates.description = payload.description ? String(payload.description).trim() : null;
    }

    if (payload.material !== undefined) {
      updates.material = payload.material ? String(payload.material).trim() : null;
    }

    if (payload.categoryId !== undefined) {
      updates.categoryId = payload.categoryId || null;
    }

    if (payload.price !== undefined) {
      const price = Number(payload.price);
      if (Number.isNaN(price) || price < 0) {
        throw new BadRequestError('Ціна товару має бути невід’ємним числом');
      }
      updates.price = price;
    }

    if (payload.stockQuantity !== undefined) {
      const stockQuantity = Number(payload.stockQuantity);
      if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
        throw new BadRequestError('Кількість товару має бути цілим невід’ємним числом');
      }
      updates.stockQuantity = stockQuantity;
    }

    if (payload.status !== undefined) {
      const allowedStatuses = ['ACTIVE', 'HIDDEN', 'ARCHIVED', 'OUT_OF_STOCK'];
      if (!allowedStatuses.includes(payload.status)) {
        throw new BadRequestError(`Некоректний статус. Допустимі значення: ${allowedStatuses.join(', ')}`);
      }
      updates.status = payload.status;
    }

    if (Object.keys(updates).length === 0) {
      throw new BadRequestError('Не передано жодного поля для оновлення');
    }

    if (updates.stockQuantity !== undefined && updates.status === undefined) {
      if (updates.stockQuantity === 0 && product.status === 'ACTIVE') {
        updates.status = 'OUT_OF_STOCK';
      } else if (updates.stockQuantity > 0 && product.status === 'OUT_OF_STOCK') {
        updates.status = 'ACTIVE';
      }
    }

    return this.catalogRepository.updateProduct(productId, updates);
  }

  async deleteProduct(productId, user) {
    const product = await this.catalogRepository.findById(productId);

    if (!product) {
      throw new NotFoundError('Товар не знайдено');
    }

    if (product.owner_id !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenError('Ви не маєте прав зняти з продажу чужий товар');
    }

    if (product.status === 'ARCHIVED') {
      throw new BadRequestError('Товар уже знято з продажу');
    }

    return this.catalogRepository.archiveProduct(productId);
  }
}

module.exports = CatalogService;
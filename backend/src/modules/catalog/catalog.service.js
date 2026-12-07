const crypto = require('crypto');
const { BadRequestError, ForbiddenError, NotFoundError } = require('../../shared/errors/AppError');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_SORT_BY = ['price', 'created_at', 'title', 'stock_quantity'];
const ALLOWED_SORT_ORDER = ['ASC', 'DESC'];
const ALLOWED_STATUSES = ['ACTIVE', 'HIDDEN', 'ARCHIVED', 'OUT_OF_STOCK'];

const CATALOG_VERSION_KEY = 'catalog:version';
const CATEGORIES_CACHE_KEY = 'catalog:categories';
const CATALOG_LIST_TTL_SECONDS = Number(process.env.CATALOG_CACHE_TTL_SECONDS) || 60;
const PRODUCT_DETAIL_TTL_SECONDS = Number(process.env.PRODUCT_CACHE_TTL_SECONDS) || 60;
const CATEGORIES_TTL_SECONDS = 300;

class CatalogService {
  constructor(catalogRepository, cache = null) {
    this.catalogRepository = catalogRepository;
    this.cache = cache;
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

  parsePaginationAndSort(queryParams) {
    const page = parseInt(queryParams.page, 10) || 1;
    const limit = parseInt(queryParams.limit, 10) || 12;

    if (page < 1) {
      throw new BadRequestError('Параметр page має бути не менше 1');
    }

    if (limit < 1 || limit > 100) {
      throw new BadRequestError('Параметр limit має бути в межах від 1 до 100');
    }

    const sortBy = queryParams.sortBy ? String(queryParams.sortBy).trim() : 'created_at';
    if (!ALLOWED_SORT_BY.includes(sortBy)) {
      throw new BadRequestError(`Некоректний sortBy. Допустимі значення: ${ALLOWED_SORT_BY.join(', ')}`);
    }

    const sortOrder = queryParams.sortOrder ? String(queryParams.sortOrder).trim().toUpperCase() : 'DESC';
    if (!ALLOWED_SORT_ORDER.includes(sortOrder)) {
      throw new BadRequestError('Некоректний sortOrder. Допустимі значення: ASC, DESC');
    }

    return { page, limit, offset: (page - 1) * limit, sortBy, sortOrder };
  }

  formatPaginatedResponse(items, totalItems, page, limit) {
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

  buildCatalogCacheKey(version, params) {
    const hash = crypto
      .createHash('sha1')
      .update(JSON.stringify(params))
      .digest('hex');
    return `catalog:v${version}:list:${hash}`;
  }

  async invalidateCatalogCache(productId = null) {
    if (!this.cache) return;
    await this.cache.bumpVersion(CATALOG_VERSION_KEY);
    if (productId) {
      await this.cache.del(`catalog:product:${productId}`);
    }
  }

  async getCategories() {
    if (this.cache) {
      const cached = await this.cache.getJson(CATEGORIES_CACHE_KEY);
      if (cached) return cached;
    }

    const categories = await this.catalogRepository.findAllCategories();

    if (this.cache) {
      await this.cache.setJson(CATEGORIES_CACHE_KEY, categories, CATEGORIES_TTL_SECONDS);
    }

    return categories;
  }

  async getCatalog(queryParams) {
    const { page, limit, offset, sortBy, sortOrder } = this.parsePaginationAndSort(queryParams);

    const minPrice = queryParams.minPrice !== undefined ? Number(queryParams.minPrice) : undefined;
    const maxPrice = queryParams.maxPrice !== undefined ? Number(queryParams.maxPrice) : undefined;

    if ((minPrice !== undefined && Number.isNaN(minPrice)) || (maxPrice !== undefined && Number.isNaN(maxPrice))) {
      throw new BadRequestError('minPrice та maxPrice мають бути числами');
    }

    if (minPrice !== undefined && minPrice < 0) {
      throw new BadRequestError('minPrice не може бути від’ємним');
    }

    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new BadRequestError('minPrice не може бути більшим за maxPrice');
    }

    const categoryId = queryParams.categoryId ? String(queryParams.categoryId).trim() : undefined;
    if (categoryId && !UUID_REGEX.test(categoryId)) {
      throw new BadRequestError('Некоректний формат categoryId (очікується UUID)');
    }

    const ownerId = queryParams.ownerId ? String(queryParams.ownerId).trim() : undefined;
    if (ownerId && !UUID_REGEX.test(ownerId)) {
      throw new BadRequestError('Некоректний формат ownerId (очікується UUID)');
    }

    const inStock =
      queryParams.inStock === 'true' || queryParams.inStock === '1' || queryParams.inStock === true
        ? true
        : undefined;

    const search = this.normalizeSearchParam(queryParams.q ?? queryParams.search, 'q');
    const title = this.normalizeSearchParam(queryParams.title, 'title');
    const type = this.normalizeSearchParam(queryParams.type ?? queryParams.category, 'type');
    const material = this.normalizeSearchParam(queryParams.material, 'material');

    const filterParams = {
      limit,
      offset,
      search,
      title,
      type,
      categoryId,
      ownerId,
      material,
      minPrice,
      maxPrice,
      inStock,
      sortBy,
      sortOrder,
    };

    let cacheKey = null;
    if (this.cache) {
      const version = await this.cache.getVersion(CATALOG_VERSION_KEY);
      cacheKey = this.buildCatalogCacheKey(version, filterParams);
      const cached = await this.cache.getJson(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const { items, totalItems } = await this.catalogRepository.findAllPaginated(filterParams);
    const result = this.formatPaginatedResponse(items, totalItems, page, limit);

    if (this.cache && cacheKey) {
      await this.cache.setJson(cacheKey, result, CATALOG_LIST_TTL_SECONDS);
    }

    return result;
  }

  async getMyProducts(ownerId, queryParams) {
    const { page, limit, offset, sortBy, sortOrder } = this.parsePaginationAndSort(queryParams);

    const status = queryParams.status ? String(queryParams.status).trim().toUpperCase() : undefined;
    if (status && !ALLOWED_STATUSES.includes(status)) {
      throw new BadRequestError(`Некоректний статус. Допустимі значення: ${ALLOWED_STATUSES.join(', ')}`);
    }

    const { items, totalItems } = await this.catalogRepository.findByOwnerPaginated({
      ownerId,
      status,
      limit,
      offset,
      sortBy,
      sortOrder,
    });

    return this.formatPaginatedResponse(items, totalItems, page, limit);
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
    const cacheKey = `catalog:product:${id}`;
    if (this.cache) {
      const cached = await this.cache.getJson(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const product = await this.catalogRepository.findByIdWithDetails(id);

    if (!product || product.status === 'HIDDEN' || product.status === 'ARCHIVED') {
      throw new NotFoundError('Товар не знайдено');
    }

    if (this.cache) {
      await this.cache.setJson(cacheKey, product, PRODUCT_DETAIL_TTL_SECONDS);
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

    const created = await this.catalogRepository.createProduct({
      ownerId,
      categoryId,
      title: title.trim(),
      description: description ? description.trim() : null,
      material: material ? material.trim() : null,
      price,
      stockQuantity,
      status,
    });

    await this.invalidateCatalogCache(created?.id);
    return created;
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
      if (!ALLOWED_STATUSES.includes(payload.status)) {
        throw new BadRequestError(`Некоректний статус. Допустимі значення: ${ALLOWED_STATUSES.join(', ')}`);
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

    const updated = await this.catalogRepository.updateProduct(productId, updates);
    await this.invalidateCatalogCache(productId);
    return updated;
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

    const archived = await this.catalogRepository.archiveProduct(productId);
    await this.invalidateCatalogCache(productId);
    return archived;
  }
}

module.exports = CatalogService;
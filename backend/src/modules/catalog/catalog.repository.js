const BaseRepository = require('../../shared/base/BaseRepository');

class CatalogRepository extends BaseRepository {
  constructor(db) {
    super(db, 'products');
  }

  escapeLikePattern(value) {
    return value.replace(/[\\%_]/g, '\\$&');
  }

  async findAllCategories() {
    const { rows } = await this.db.query('SELECT * FROM categories ORDER BY name ASC');
    return rows;
  }

  async findAllPaginated({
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
    sortBy = 'created_at',
    sortOrder = 'DESC',
  }) {
    const conditions = ["p.status = 'ACTIVE'"];
    const params = [];
    let paramIndex = 1;

    const needsCategoryJoinInCount = Boolean(search || type);

    if (search) {
      const pattern = `%${this.escapeLikePattern(search)}%`;
      conditions.push(
        `(p.title ILIKE $${paramIndex} ESCAPE '\\' OR c.name ILIKE $${paramIndex} ESCAPE '\\' OR c.slug ILIKE $${paramIndex} ESCAPE '\\')`
      );
      params.push(pattern);
      paramIndex++;
    }

    if (title) {
      const pattern = `%${this.escapeLikePattern(title)}%`;
      conditions.push(`p.title ILIKE $${paramIndex++} ESCAPE '\\'`);
      params.push(pattern);
    }

    if (type) {
      const pattern = `%${this.escapeLikePattern(type)}%`;
      conditions.push(
        `(c.name ILIKE $${paramIndex} ESCAPE '\\' OR c.slug ILIKE $${paramIndex} ESCAPE '\\')`
      );
      params.push(pattern);
      paramIndex++;
    }

    if (categoryId) {
      conditions.push(`p.category_id = $${paramIndex++}`);
      params.push(categoryId);
    }

    if (ownerId) {
      conditions.push(`p.owner_id = $${paramIndex++}`);
      params.push(ownerId);
    }

    if (material) {
      const pattern = `%${this.escapeLikePattern(material)}%`;
      conditions.push(`p.material ILIKE $${paramIndex++} ESCAPE '\\'`);
      params.push(pattern);
    }

    if (minPrice !== undefined) {
      conditions.push(`p.price >= $${paramIndex++}`);
      params.push(minPrice);
    }

    if (maxPrice !== undefined) {
      conditions.push(`p.price <= $${paramIndex++}`);
      params.push(maxPrice);
    }

    if (inStock === true) {
      conditions.push('p.stock_quantity > 0');
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const allowedSortFields = {
      price: 'p.price',
      created_at: 'p.created_at',
      title: 'p.title',
      stock_quantity: 'p.stock_quantity',
    };
    const safeSortBy = allowedSortFields[sortBy] || 'p.created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM products p
      ${needsCategoryJoinInCount ? 'LEFT JOIN categories c ON p.category_id = c.id' : ''}
      ${whereClause}
    `;

    const dataParams = [...params, limit, offset];
    const dataQuery = `
      SELECT
        p.id,
        p.owner_id,
        p.category_id,
        c.name AS category_name,
        c.slug AS category_slug,
        p.title,
        p.description,
        p.material,
        p.price,
        p.stock_quantity,
        p.status,
        p.created_at,
        u.full_name AS seller_name,
        sp.shop_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN users u ON p.owner_id = u.id
      LEFT JOIN storefront_profiles sp ON p.owner_id = sp.user_id
      ${whereClause}
      ORDER BY ${safeSortBy} ${safeSortOrder}, p.id DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, params),
      this.db.query(dataQuery, dataParams),
    ]);

    const totalItems = parseInt(countResult.rows[0].total, 10);
    return { items: dataResult.rows, totalItems };
  }

  async findByOwnerPaginated({
    ownerId,
    status,
    limit,
    offset,
    sortBy = 'created_at',
    sortOrder = 'DESC',
  }) {
    const conditions = ['p.owner_id = $1'];
    const params = [ownerId];
    let paramIndex = 2;

    if (status) {
      conditions.push(`p.status = $${paramIndex++}`);
      params.push(status);
    } else {
      conditions.push("p.status != 'ARCHIVED'");
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const allowedSortFields = {
      price: 'p.price',
      created_at: 'p.created_at',
      title: 'p.title',
      stock_quantity: 'p.stock_quantity',
    };
    const safeSortBy = allowedSortFields[sortBy] || 'p.created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM products p
      ${whereClause}
    `;

    const dataParams = [...params, limit, offset];
    const dataQuery = `
      SELECT
        p.id,
        p.owner_id,
        p.category_id,
        c.name AS category_name,
        c.slug AS category_slug,
        p.title,
        p.description,
        p.material,
        p.price,
        p.stock_quantity,
        p.status,
        p.created_at
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
      ORDER BY ${safeSortBy} ${safeSortOrder}, p.id DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, params),
      this.db.query(dataQuery, dataParams),
    ]);

    const totalItems = parseInt(countResult.rows[0].total, 10);
    return { items: dataResult.rows, totalItems };
  }

  async findByIdWithDetails(id) {
    const query = `
      SELECT
        p.*,
        c.name AS category_name,
        c.slug AS category_slug,
        u.full_name AS seller_name,
        sp.shop_name,
        sp.rating AS shop_rating
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN users u ON p.owner_id = u.id
      LEFT JOIN storefront_profiles sp ON p.owner_id = sp.user_id
      WHERE p.id = $1
    `;
    const { rows } = await this.db.query(query, [id]);
    return rows[0] || null;
  }

  async findUserSellPermissions(userId) {
    const query = `
      SELECT id, is_storefront_active, is_banned, can_sell
      FROM users
      WHERE id = $1
    `;
    const { rows } = await this.db.query(query, [userId]);
    return rows[0] || null;
  }

  async createProduct({
    ownerId,
    categoryId,
    title,
    description,
    material,
    price,
    stockQuantity,
    status,
  }) {
    const query = `
      INSERT INTO products (
        owner_id,
        category_id,
        title,
        description,
        material,
        price,
        stock_quantity,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

    const params = [
      ownerId,
      categoryId || null,
      title,
      description || null,
      material || null,
      price,
      stockQuantity,
      status,
    ];

    const { rows } = await this.db.query(query, params);
    return rows[0];
  }

  async updateProduct(id, fields) {
    const allowedColumns = {
      categoryId: 'category_id',
      title: 'title',
      description: 'description',
      material: 'material',
      price: 'price',
      stockQuantity: 'stock_quantity',
      status: 'status',
    };

    const setClauses = [];
    const params = [];
    let paramIndex = 1;

    for (const [key, column] of Object.entries(allowedColumns)) {
      if (fields[key] !== undefined) {
        setClauses.push(`${column} = $${paramIndex++}`);
        params.push(fields[key]);
      }
    }

    if (setClauses.length === 0) {
      return this.findById(id);
    }

    params.push(id);
    const query = `
      UPDATE products
      SET ${setClauses.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const { rows } = await this.db.query(query, params);
    return rows[0] || null;
  }

  async archiveProduct(id) {
    const query = `
      UPDATE products
      SET status = 'ARCHIVED'
      WHERE id = $1
      RETURNING *
    `;
    const { rows } = await this.db.query(query, [id]);
    return rows[0] || null;
  }
}

module.exports = CatalogRepository;
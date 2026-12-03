const BaseRepository = require('../../shared/base/BaseRepository');

class CatalogRepository extends BaseRepository {
  constructor(db) {
    super(db, 'products');
  }

  escapeLikePattern(value) {
    return value.replace(/[\\%_]/g, '\\$&');
  }

  async findAllPaginated({
                           limit,
                           offset,
                           search,
                           title,
                           type,
                           categoryId,
                           material,
                           minPrice,
                           maxPrice,
                           sortBy = 'created_at',
                           sortOrder = 'DESC',
                         }) {
    const conditions = ["p.status = 'ACTIVE'"];
    const params = [];
    let paramIndex = 1;

    // Універсальний пошук: збіг за назвою товару АБО видом (назвою/slug категорії)
    if (search) {
      const pattern = `%${this.escapeLikePattern(search)}%`;
      conditions.push(
          `(p.title ILIKE $${paramIndex} ESCAPE '\\' OR c.name ILIKE $${paramIndex} ESCAPE '\\' OR c.slug ILIKE $${paramIndex} ESCAPE '\\')`
      );
      params.push(pattern);
      paramIndex++;
    }

    // Пошук суто за назвою товару
    if (title) {
      const pattern = `%${this.escapeLikePattern(title)}%`;
      conditions.push(`p.title ILIKE $${paramIndex++} ESCAPE '\\'`);
      params.push(pattern);
    }

    // Пошук суто за видом товару (назва або slug категорії)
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

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const allowedSortFields = {
      price: 'p.price',
      created_at: 'p.created_at',
      title: 'p.title',
    };
    const safeSortBy = allowedSortFields[sortBy] || 'p.created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // JOIN categories обов'язковий, оскільки у WHERE можуть бути умови по c.name / c.slug
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
    `;
    const countResult = await this.db.query(countQuery, params);
    const totalItems = parseInt(countResult.rows[0].total, 10);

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
      ORDER BY ${safeSortBy} ${safeSortOrder}
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    const { rows } = await this.db.query(dataQuery, dataParams);

    return { items: rows, totalItems };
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
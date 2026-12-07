const BaseRepository = require('../../shared/base/BaseRepository');

class AdminRepository extends BaseRepository {
  constructor(db) {
    super(db, 'users');
  }

  escapeLikePattern(value) {
    return value.replace(/[\\%_]/g, '\\$&');
  }

  async findAllProducts({ status, ownerId, search, limit, offset }) {
    const conditions = [];
    const params = [];
    let paramIndex = 1;

    if (status) {
      conditions.push(`p.status = $${paramIndex++}`);
      params.push(status);
    }

    if (ownerId) {
      conditions.push(`p.owner_id = $${paramIndex++}`);
      params.push(ownerId);
    }

    if (search) {
      const pattern = `%${this.escapeLikePattern(search)}%`;
      conditions.push(`(p.title ILIKE $${paramIndex} ESCAPE '\\' OR u.email ILIKE $${paramIndex} ESCAPE '\\')`);
      params.push(pattern);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM products p
      LEFT JOIN users u ON u.id = p.owner_id
      ${whereClause}
    `;

    const dataParams = [...params, limit, offset];
    const dataQuery = `
      SELECT
        p.id,
        p.owner_id,
        p.category_id,
        c.name AS category_name,
        p.title,
        p.material,
        p.price,
        p.stock_quantity,
        p.status,
        p.moderation_reason,
        p.created_at,
        u.email AS seller_email,
        u.full_name AS seller_name
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN users u ON u.id = p.owner_id
      ${whereClause}
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, params),
      this.db.query(dataQuery, dataParams),
    ]);

    return {
      items: dataResult.rows,
      totalItems: parseInt(countResult.rows[0].total, 10),
    };
  }

  async findProductById(productId) {
    const query = `
      SELECT
        p.*,
        u.email AS seller_email,
        u.full_name AS seller_name
      FROM products p
      LEFT JOIN users u ON u.id = p.owner_id
      WHERE p.id = $1
    `;
    const { rows } = await this.db.query(query, [productId]);
    return rows[0] || null;
  }

  async updateProductVisibility(productId, { status, moderationReason }) {
    const query = `
      UPDATE products
      SET status = $2::product_status,
          moderation_reason = $3
      WHERE id = $1
      RETURNING *
    `;
    const { rows } = await this.db.query(query, [productId, status, moderationReason]);
    return rows[0] || null;
  }

  async hideActiveProductsByOwner(ownerId, reason) {
    const query = `
      UPDATE products
      SET status = 'HIDDEN'::product_status,
          moderation_reason = $2
      WHERE owner_id = $1 AND status = 'ACTIVE'::product_status
      RETURNING id
    `;
    const { rows } = await this.db.query(query, [ownerId, reason]);
    return rows;
  }

  async createNotification({ adminId, recipientId, productId = null, type, message }) {
    const query = `
      INSERT INTO admin_notifications (admin_id, recipient_id, product_id, type, message)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    const { rows } = await this.db.query(query, [
      adminId,
      recipientId,
      productId,
      type,
      message,
    ]);
    return rows[0];
  }

  async createAdminChatMessage({ senderId, receiverId, messageText }) {
    const query = `
      INSERT INTO chat_messages (sender_id, receiver_id, order_id, message_text)
      VALUES ($1, $2, NULL, $3)
      RETURNING id, sender_id, receiver_id, order_id, message_text, sent_at
    `;
    const { rows } = await this.db.query(query, [senderId, receiverId, messageText]);
    return rows[0];
  }

  async findAllNotifications({ recipientId, productId, limit, offset }) {
    const conditions = [];
    const params = [];
    let paramIndex = 1;

    if (recipientId) {
      conditions.push(`n.recipient_id = $${paramIndex++}`);
      params.push(recipientId);
    }

    if (productId) {
      conditions.push(`n.product_id = $${paramIndex++}`);
      params.push(productId);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM admin_notifications n
      ${whereClause}
    `;

    const dataParams = [...params, limit, offset];
    const dataQuery = `
      SELECT
        n.*,
        admin_u.full_name AS admin_name,
        rec_u.email AS recipient_email,
        rec_u.full_name AS recipient_name,
        p.title AS product_title
      FROM admin_notifications n
      LEFT JOIN users admin_u ON admin_u.id = n.admin_id
      LEFT JOIN users rec_u ON rec_u.id = n.recipient_id
      LEFT JOIN products p ON p.id = n.product_id
      ${whereClause}
      ORDER BY n.created_at DESC, n.id DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, params),
      this.db.query(dataQuery, dataParams),
    ]);

    return {
      items: dataResult.rows,
      totalItems: parseInt(countResult.rows[0].total, 10),
    };
  }

  async findNotificationsByRecipient(recipientId, { limit, offset }) {
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM admin_notifications
      WHERE recipient_id = $1
    `;

    const dataQuery = `
      SELECT
        n.id,
        n.admin_id,
        n.recipient_id,
        n.product_id,
        n.type,
        n.message,
        n.is_read,
        n.created_at,
        p.title AS product_title
      FROM admin_notifications n
      LEFT JOIN products p ON p.id = n.product_id
      WHERE n.recipient_id = $1
      ORDER BY n.created_at DESC, n.id DESC
      LIMIT $2 OFFSET $3
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, [recipientId]),
      this.db.query(dataQuery, [recipientId, limit, offset]),
    ]);

    return {
      items: dataResult.rows,
      totalItems: parseInt(countResult.rows[0].total, 10),
    };
  }

  async markNotificationAsRead(notificationId, recipientId) {
    const query = `
      UPDATE admin_notifications
      SET is_read = TRUE
      WHERE id = $1 AND recipient_id = $2
      RETURNING *
    `;
    const { rows } = await this.db.query(query, [notificationId, recipientId]);
    return rows[0] || null;
  }

  async findAllUsers({ role, isBanned, canSell, canBuy, search, limit, offset }) {
    const conditions = [];
    const params = [];
    let paramIndex = 1;

    if (role) {
      conditions.push(`u.role = $${paramIndex++}`);
      params.push(role);
    }

    if (isBanned !== undefined) {
      conditions.push(`u.is_banned = $${paramIndex++}`);
      params.push(isBanned);
    }

    if (canSell !== undefined) {
      conditions.push(`u.can_sell = $${paramIndex++}`);
      params.push(canSell);
    }

    if (canBuy !== undefined) {
      conditions.push(`u.can_buy = $${paramIndex++}`);
      params.push(canBuy);
    }

    if (search) {
      const pattern = `%${this.escapeLikePattern(search)}%`;
      conditions.push(`(u.email ILIKE $${paramIndex} ESCAPE '\\' OR u.full_name ILIKE $${paramIndex} ESCAPE '\\')`);
      params.push(pattern);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM users u
      ${whereClause}
    `;

    const dataParams = [...params, limit, offset];
    const dataQuery = `
      SELECT
        u.id,
        u.email,
        u.full_name,
        u.phone,
        u.role,
        u.is_storefront_active,
        u.is_banned,
        u.can_sell,
        u.can_buy,
        u.created_at,
        sp.shop_name
      FROM users u
      LEFT JOIN storefront_profiles sp ON sp.user_id = u.id
      ${whereClause}
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    const [countResult, dataResult] = await Promise.all([
      this.db.query(countQuery, params),
      this.db.query(dataQuery, dataParams),
    ]);

    return {
      items: dataResult.rows,
      totalItems: parseInt(countResult.rows[0].total, 10),
    };
  }

  async findUserById(userId) {
    const query = `
      SELECT
        id,
        email,
        full_name,
        phone,
        role,
        is_storefront_active,
        is_banned,
        can_sell,
        can_buy,
        created_at
      FROM users
      WHERE id = $1
    `;
    const { rows } = await this.db.query(query, [userId]);
    return rows[0] || null;
  }

  async updateUserRestrictions(userId, fields) {
    const allowedColumns = {
      isBanned: 'is_banned',
      canSell: 'can_sell',
      canBuy: 'can_buy',
      isStorefrontActive: 'is_storefront_active',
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
      return this.findUserById(userId);
    }

    params.push(userId);
    const query = `
      UPDATE users
      SET ${setClauses.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING
        id,
        email,
        full_name,
        phone,
        role,
        is_storefront_active,
        is_banned,
        can_sell,
        can_buy,
        created_at
    `;
    const { rows } = await this.db.query(query, params);
    return rows[0] || null;
  }
}

module.exports = AdminRepository;
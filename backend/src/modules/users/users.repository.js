const BaseRepository = require('../../shared/base/BaseRepository');

class UsersRepository extends BaseRepository {
    constructor(db) {
        super(db, 'users');
    }

    async getTransactionClient() {
        return this.db.getClient();
    }

    async findUnifiedProfileById(userId, executor = this.db) {
        const query = `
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
        sp.id AS storefront_id,
        sp.shop_name,
        sp.description AS storefront_description,
        sp.rating AS storefront_rating
      FROM users u
      LEFT JOIN storefront_profiles sp ON sp.user_id = u.id
      WHERE u.id = $1
    `;
        const { rows } = await executor.query(query, [userId]);
        return rows[0] || null;
    }

    async findPublicStorefrontByUserId(userId) {
        const query = `
      SELECT
        u.id AS user_id,
        u.full_name,
        u.is_storefront_active,
        u.created_at,
        sp.id AS storefront_id,
        sp.shop_name,
        sp.description AS storefront_description,
        sp.rating AS storefront_rating,
        (
          SELECT COUNT(*)::int
          FROM products p
          WHERE p.owner_id = u.id AND p.status = 'ACTIVE'
        ) AS active_products_count
      FROM users u
      INNER JOIN storefront_profiles sp ON sp.user_id = u.id
      WHERE u.id = $1
        AND u.is_storefront_active = TRUE
        AND u.is_banned = FALSE
    `;
        const { rows } = await this.db.query(query, [userId]);
        return rows[0] || null;
    }

    async updateUserFields(client, userId, fields) {
        const allowedColumns = {
            fullName: 'full_name',
            phone: 'phone',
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
            return null;
        }

        params.push(userId);
        const query = `
      UPDATE users
      SET ${setClauses.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id
    `;
        const { rows } = await client.query(query, params);
        return rows[0] || null;
    }

    async createStorefrontProfile(client, { userId, shopName, description = null }) {
        const query = `
      INSERT INTO storefront_profiles (user_id, shop_name, description)
      VALUES ($1, $2, $3)
      RETURNING *
    `;
        const { rows } = await client.query(query, [userId, shopName, description]);
        return rows[0];
    }

    async updateStorefrontProfile(client, userId, fields) {
        const allowedColumns = {
            shopName: 'shop_name',
            description: 'description',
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
            return null;
        }

        params.push(userId);
        const query = `
      UPDATE storefront_profiles
      SET ${setClauses.join(', ')}
      WHERE user_id = $${paramIndex}
      RETURNING *
    `;
        const { rows } = await client.query(query, params);
        return rows[0] || null;
    }
}

module.exports = UsersRepository;
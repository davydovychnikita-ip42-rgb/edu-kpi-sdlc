const BaseRepository = require('../../shared/base/BaseRepository');

class AuthRepository extends BaseRepository {
    constructor(db) {
        super(db, 'users');
    }

    async findByEmail(email) {
        const query = `SELECT * FROM ${this.tableName} WHERE email = $1`;
        const { rows } = await this.db.query(query, [email]);
        return rows[0] || null;
    }

    async createUser({ email, passwordHash, fullName, phone }) {
        const query = `
            INSERT INTO ${this.tableName} (email, password_hash, full_name, phone)
            VALUES ($1, $2, $3, $4)
            RETURNING id, email, full_name, phone, role, is_storefront_active, can_sell, can_buy, created_at
        `;
        const { rows } = await this.db.query(query, [email, passwordHash, fullName, phone]);
        return rows[0];
    }
}

module.exports = AuthRepository;
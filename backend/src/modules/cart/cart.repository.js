const BaseRepository = require('../../shared/base/BaseRepository');

class CartRepository extends BaseRepository {
    constructor(db) {
        super(db, 'carts');
    }

    async getTransactionClient() {
        return this.db.getClient();
    }

    async findBuyerPermissions(client, userId) {
        const query = `
      SELECT id, is_banned, can_buy
      FROM users
      WHERE id = $1
    `;
        const { rows } = await client.query(query, [userId]);
        return rows[0] || null;
    }

    async findCartByBuyerId(buyerId, executor = this.db) {
        const query = `SELECT id, buyer_id FROM carts WHERE buyer_id = $1`;
        const { rows } = await executor.query(query, [buyerId]);
        return rows[0] || null;
    }

    async findOrCreateCart(client, buyerId) {
        await client.query(
            `INSERT INTO carts (buyer_id) VALUES ($1) ON CONFLICT (buyer_id) DO NOTHING`,
            [buyerId]
        );
        return this.findCartByBuyerId(buyerId, client);
    }

    async findProductById(client, productId) {
        const query = `
      SELECT id, owner_id, title, price, stock_quantity, status
      FROM products
      WHERE id = $1
    `;
        const { rows } = await client.query(query, [productId]);
        return rows[0] || null;
    }

    async findCartItem(client, cartId, productId) {
        const query = `
      SELECT id, cart_id, product_id, quantity
      FROM cart_items
      WHERE cart_id = $1 AND product_id = $2
    `;
        const { rows } = await client.query(query, [cartId, productId]);
        return rows[0] || null;
    }

    async upsertCartItem(client, { cartId, productId, quantity }) {
        const query = `
      INSERT INTO cart_items (cart_id, product_id, quantity)
      VALUES ($1, $2, $3)
      ON CONFLICT (cart_id, product_id)
      DO UPDATE SET quantity = EXCLUDED.quantity
      RETURNING *
    `;
        const { rows } = await client.query(query, [cartId, productId, quantity]);
        return rows[0];
    }

    async updateCartItemQuantity(client, { cartId, productId, quantity }) {
        const query = `
      UPDATE cart_items
      SET quantity = $3
      WHERE cart_id = $1 AND product_id = $2
      RETURNING *
    `;
        const { rows } = await client.query(query, [cartId, productId, quantity]);
        return rows[0] || null;
    }

    async removeCartItem(cartId, productId) {
        const query = `
      DELETE FROM cart_items
      WHERE cart_id = $1 AND product_id = $2
      RETURNING *
    `;
        const { rows } = await this.db.query(query, [cartId, productId]);
        return rows[0] || null;
    }

    async clearCart(cartId) {
        await this.db.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
    }

    async findCartItemsWithDetails(cartId, executor = this.db) {
        const query = `
      SELECT
        ci.id,
        ci.product_id,
        ci.quantity,
        p.title,
        p.price,
        p.stock_quantity,
        p.status,
        p.owner_id AS seller_id,
        c.name AS category_name,
        u.full_name AS seller_name,
        sp.shop_name
      FROM cart_items ci
      JOIN products p ON p.id = ci.product_id
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN users u ON u.id = p.owner_id
      LEFT JOIN storefront_profiles sp ON sp.user_id = p.owner_id
      WHERE ci.cart_id = $1
      ORDER BY ci.id ASC
    `;
        const { rows } = await executor.query(query, [cartId]);
        return rows;
    }
}

module.exports = CartRepository;
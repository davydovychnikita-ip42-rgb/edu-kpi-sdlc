const BaseRepository = require('../../shared/base/BaseRepository');

class PaymentsRepository extends BaseRepository {
    constructor(db) {
        super(db, 'payment_transactions');
    }

    async getTransactionClient() {
        return this.db.getClient();
    }

    async findOrderWithPayment(orderId) {
        const query = `
      SELECT
        o.id AS order_id,
        o.buyer_id,
        o.status AS order_status,
        o.total_amount,
        o.created_at,
        pt.id AS payment_id,
        pt.external_transaction_id,
        pt.status AS payment_status,
        pt.amount AS payment_amount
      FROM orders o
      JOIN payment_transactions pt ON pt.order_id = o.id
      WHERE o.id = $1
    `;
        const { rows } = await this.db.query(query, [orderId]);
        return rows[0] || null;
    }

    async lockOrderAndPaymentForUpdate(client, orderId) {
        const query = `
      SELECT
        o.id AS order_id,
        o.buyer_id,
        o.status AS order_status,
        o.total_amount,
        pt.id AS payment_id,
        pt.external_transaction_id,
        pt.status AS payment_status,
        pt.amount AS payment_amount
      FROM orders o
      JOIN payment_transactions pt ON pt.order_id = o.id
      WHERE o.id = $1
      FOR UPDATE OF o, pt
    `;
        const { rows } = await client.query(query, [orderId]);
        return rows[0] || null;
    }

    async updateOrderStatus(client, orderId, status) {
        const query = `
      UPDATE orders
      SET status = $2::order_status
      WHERE id = $1
      RETURNING *
    `;
        const { rows } = await client.query(query, [orderId, status]);
        return rows[0];
    }

    async updatePaymentTransaction(client, orderId, { status, externalTransactionId }) {
        const query = `
      UPDATE payment_transactions
      SET
        status = $2::payment_status,
        external_transaction_id = COALESCE($3, external_transaction_id)
      WHERE order_id = $1
      RETURNING *
    `;
        const { rows } = await client.query(query, [
            orderId,
            status,
            externalTransactionId || null,
        ]);
        return rows[0];
    }

    async findOrderItems(client, orderId) {
        const query = `
      SELECT product_id, quantity, seller_id
      FROM order_items
      WHERE order_id = $1
      ORDER BY product_id ASC
    `;
        const { rows } = await client.query(query, [orderId]);
        return rows;
    }

    async restoreProductStock(client, items) {
        if (!items.length) return;

        // Блокуємо товари у фіксованому порядку ID для запобігання deadlock
        const productIds = items.map((item) => item.product_id);
        await client.query(
            `SELECT id FROM products WHERE id = ANY($1::uuid[]) ORDER BY id ASC FOR UPDATE`,
            [productIds]
        );

        for (const item of items) {
            await client.query(
                `
        UPDATE products
        SET
          stock_quantity = stock_quantity + $2,
          status = CASE
            WHEN status = 'OUT_OF_STOCK'::product_status AND stock_quantity + $2 > 0
              THEN 'ACTIVE'::product_status
            ELSE status
          END
        WHERE id = $1
        `,
                [item.product_id, item.quantity]
            );
        }
    }
}

module.exports = PaymentsRepository;
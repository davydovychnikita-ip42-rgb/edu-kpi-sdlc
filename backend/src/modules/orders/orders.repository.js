const BaseRepository = require('../../shared/base/BaseRepository');

class OrdersRepository extends BaseRepository {
  constructor(db) {
    super(db, 'orders');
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

  async findCartItemsByBuyer(client, buyerId) {
    const query = `
      SELECT c.id AS cart_id, ci.product_id, ci.quantity
      FROM carts c
      JOIN cart_items ci ON ci.cart_id = c.id
      WHERE c.buyer_id = $1
    `;
    const { rows } = await client.query(query, [buyerId]);
    return rows;
  }

  async clearCart(client, cartId) {
    await client.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
  }

  // Блокуємо рядки товарів для запобігання race condition (overselling)
  async lockProductsForUpdate(client, productIds) {
    const query = `
      SELECT id, owner_id, title, price, stock_quantity, status
      FROM products
      WHERE id = ANY($1::uuid[])
      ORDER BY id ASC
      FOR UPDATE
    `;
    const { rows } = await client.query(query, [productIds]);
    return rows;
  }

  async decrementProductStock(client, productId, quantity) {
    const query = `
      UPDATE products
      SET
        stock_quantity = stock_quantity - $2,
        status = CASE
          WHEN stock_quantity - $2 = 0 THEN 'OUT_OF_STOCK'::product_status
          ELSE status
        END
      WHERE id = $1
      RETURNING id, stock_quantity, status
    `;
    const { rows } = await client.query(query, [productId, quantity]);
    return rows[0];
  }

  async createOrder(client, { buyerId, totalAmount, deliveryAddress, status = 'AwaitingPayment' }) {
    const query = `
      INSERT INTO orders (buyer_id, status, total_amount, delivery_address)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
    const { rows } = await client.query(query, [buyerId, status, totalAmount, deliveryAddress]);
    return rows[0];
  }

  async createOrderItem(client, { orderId, productId, sellerId, priceAtMoment, quantity }) {
    const query = `
      INSERT INTO order_items (order_id, product_id, seller_id, price_at_moment, quantity)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    const { rows } = await client.query(query, [
      orderId,
      productId,
      sellerId,
      priceAtMoment,
      quantity,
    ]);
    return rows[0];
  }

  async createPaymentTransaction(client, { orderId, amount }) {
    const query = `
      INSERT INTO payment_transactions (order_id, status, amount)
      VALUES ($1, 'PENDING', $2)
      RETURNING *
    `;
    const { rows } = await client.query(query, [orderId, amount]);
    return rows[0];
  }

  async findOrdersByBuyer(buyerId) {
    const query = `
      SELECT
        o.*,
        pt.status AS payment_status,
        COALESCE(
          json_agg(
            json_build_object(
              'id', oi.id,
              'productId', oi.product_id,
              'title', p.title,
              'sellerId', oi.seller_id,
              'priceAtMoment', oi.price_at_moment,
              'quantity', oi.quantity
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items
      FROM orders o
      LEFT JOIN payment_transactions pt ON pt.order_id = o.id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN products p ON p.id = oi.product_id
      WHERE o.buyer_id = $1
      GROUP BY o.id, pt.status
      ORDER BY o.created_at DESC
    `;
    const { rows } = await this.db.query(query, [buyerId]);
    return rows;
  }

  async findOrderByIdWithItems(orderId) {
    const query = `
      SELECT
        o.*,
        pt.status AS payment_status,
        COALESCE(
          json_agg(
            json_build_object(
              'id', oi.id,
              'productId', oi.product_id,
              'title', p.title,
              'sellerId', oi.seller_id,
              'priceAtMoment', oi.price_at_moment,
              'quantity', oi.quantity
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items
      FROM orders o
      LEFT JOIN payment_transactions pt ON pt.order_id = o.id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN products p ON p.id = oi.product_id
      WHERE o.id = $1
      GROUP BY o.id, pt.status
    `;
    const { rows } = await this.db.query(query, [orderId]);
    return rows[0] || null;
  }
}

module.exports = OrdersRepository;
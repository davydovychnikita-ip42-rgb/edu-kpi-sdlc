const BaseRepository = require('../../shared/base/BaseRepository');

class ChatRepository extends BaseRepository {
    constructor(db) {
        super(db, 'chat_messages');
    }

    async findUserById(userId) {
        const query = `
      SELECT id, full_name, is_banned
      FROM users
      WHERE id = $1
    `;
        const { rows } = await this.db.query(query, [userId]);
        return rows[0] || null;
    }

    async getOrderParticipants(orderId) {
        const query = `
      SELECT
        o.id,
        o.buyer_id,
        COALESCE(
          ARRAY_AGG(DISTINCT oi.seller_id) FILTER (WHERE oi.seller_id IS NOT NULL),
          '{}'
        ) AS seller_ids
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.id = $1
      GROUP BY o.id
    `;
        const { rows } = await this.db.query(query, [orderId]);
        return rows[0] || null;
    }

    async createMessage({ senderId, receiverId, orderId = null, messageText }) {
        const query = `
      INSERT INTO chat_messages (sender_id, receiver_id, order_id, message_text)
      VALUES ($1, $2, $3, $4)
      RETURNING id, sender_id, receiver_id, order_id, message_text, sent_at
    `;
        const { rows } = await this.db.query(query, [
            senderId,
            receiverId,
            orderId,
            messageText,
        ]);
        return rows[0];
    }

    async findUserDialogs(userId) {
        const query = `
      WITH user_messages AS (
        SELECT
          id,
          sender_id,
          receiver_id,
          order_id,
          message_text,
          sent_at,
          CASE
            WHEN sender_id = $1 THEN receiver_id
            ELSE sender_id
          END AS peer_id
        FROM chat_messages
        WHERE sender_id = $1 OR receiver_id = $1
      ),
      latest_per_peer AS (
        SELECT DISTINCT ON (peer_id)
          peer_id,
          id AS last_message_id,
          sender_id AS last_sender_id,
          order_id AS last_order_id,
          message_text AS last_message_text,
          sent_at AS last_sent_at
        FROM user_messages
        ORDER BY peer_id, sent_at DESC, id DESC
      )
      SELECT
        lpp.peer_id,
        lpp.last_message_id,
        lpp.last_sender_id,
        lpp.last_order_id,
        lpp.last_message_text,
        lpp.last_sent_at,
        u.full_name AS peer_name,
        u.is_storefront_active AS peer_is_storefront_active,
        sp.shop_name AS peer_shop_name
      FROM latest_per_peer lpp
      JOIN users u ON u.id = lpp.peer_id
      LEFT JOIN storefront_profiles sp ON sp.user_id = lpp.peer_id
      ORDER BY lpp.last_sent_at DESC
    `;
        const { rows } = await this.db.query(query, [userId]);
        return rows;
    }

    async findDialogMessages(userA, userB, { orderId = null, limit = 50, offset = 0 }) {
        const params = [userA, userB];
        let orderFilter = '';

        if (orderId) {
            params.push(orderId);
            orderFilter = `AND cm.order_id = $${params.length}`;
        }

        params.push(limit, offset);
        const query = `
      SELECT
        cm.id,
        cm.sender_id,
        cm.receiver_id,
        cm.order_id,
        cm.message_text,
        cm.sent_at,
        u.full_name AS sender_name
      FROM chat_messages cm
      JOIN users u ON u.id = cm.sender_id
      WHERE (
        (cm.sender_id = $1 AND cm.receiver_id = $2)
        OR (cm.sender_id = $2 AND cm.receiver_id = $1)
      )
      ${orderFilter}
      ORDER BY cm.sent_at DESC, cm.id DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `;
        const { rows } = await this.db.query(query, params);
        return rows.reverse();
    }

    async findMessagesByOrderId(orderId) {
        const query = `
      SELECT
        cm.id,
        cm.sender_id,
        cm.receiver_id,
        cm.order_id,
        cm.message_text,
        cm.sent_at,
        u.full_name AS sender_name
      FROM chat_messages cm
      JOIN users u ON u.id = cm.sender_id
      WHERE cm.order_id = $1
      ORDER BY cm.sent_at ASC, cm.id ASC
    `;
        const { rows } = await this.db.query(query, [orderId]);
        return rows;
    }
}

module.exports = ChatRepository;
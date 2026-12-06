const {
    BadRequestError,
    ForbiddenError,
    NotFoundError,
} = require('../../shared/errors/AppError');

class ChatService {
    constructor(chatRepository) {
        this.chatRepository = chatRepository;
    }

    formatMessage(row) {
        return {
            id: row.id,
            senderId: row.sender_id,
            receiverId: row.receiver_id,
            orderId: row.order_id,
            messageText: row.message_text,
            sentAt: row.sent_at,
            ...(row.sender_name ? { senderName: row.sender_name } : {}),
        };
    }

    formatDialog(row) {
        return {
            peerId: row.peer_id,
            peerName: row.peer_name,
            peerIsStorefrontActive: row.peer_is_storefront_active,
            peerShopName: row.peer_shop_name,
            lastMessage: {
                id: row.last_message_id,
                senderId: row.last_sender_id,
                orderId: row.last_order_id,
                messageText: row.last_message_text,
                sentAt: row.last_sent_at,
            },
        };
    }

    async sendMessage(sender, { receiverId, orderId = null, messageText }) {
        if (sender.id === receiverId) {
            throw new BadRequestError('Неможливо надіслати повідомлення самому собі');
        }

        const receiver = await this.chatRepository.findUserById(receiverId);
        if (!receiver || receiver.is_banned) {
            throw new NotFoundError('Отримувача не знайдено');
        }

        if (orderId) {
            const order = await this.chatRepository.getOrderParticipants(orderId);
            if (!order) {
                throw new NotFoundError('Замовлення не знайдено');
            }

            const participants = new Set([order.buyer_id, ...(order.seller_ids || [])]);
            const isAdmin = sender.role === 'ADMIN';

            if (!isAdmin && (!participants.has(sender.id) || !participants.has(receiverId))) {
                throw new ForbiddenError('Доступ заборонено: користувачі не є учасниками цього замовлення');
            }
        }

        const saved = await this.chatRepository.createMessage({
            senderId: sender.id,
            receiverId,
            orderId,
            messageText,
        });

        return this.formatMessage({
            ...saved,
            sender_name: sender.fullName,
        });
    }

    async getMyDialogs(userId) {
        const rows = await this.chatRepository.findUserDialogs(userId);
        return rows.map((row) => this.formatDialog(row));
    }

    async getDialogHistory(currentUser, { peerId, orderId, limit, offset }) {
        if (orderId) {
            const order = await this.chatRepository.getOrderParticipants(orderId);
            if (!order) {
                throw new NotFoundError('Замовлення не знайдено');
            }

            const participants = new Set([order.buyer_id, ...(order.seller_ids || [])]);
            if (currentUser.role !== 'ADMIN' && !participants.has(currentUser.id)) {
                throw new ForbiddenError('Ви не маєте доступу до чату цього замовлення');
            }
        }

        const rows = await this.chatRepository.findDialogMessages(currentUser.id, peerId, {
            orderId,
            limit,
            offset,
        });

        return rows.map((row) => this.formatMessage(row));
    }

    async getOrderChatHistory(currentUser, orderId) {
        const order = await this.chatRepository.getOrderParticipants(orderId);
        if (!order) {
            throw new NotFoundError('Замовлення не знайдено');
        }

        const participants = new Set([order.buyer_id, ...(order.seller_ids || [])]);
        if (currentUser.role !== 'ADMIN' && !participants.has(currentUser.id)) {
            throw new ForbiddenError('Ви не маєте доступу до чату цього замовлення');
        }

        const rows = await this.chatRepository.findMessagesByOrderId(orderId);
        return rows.map((row) => this.formatMessage(row));
    }
}

module.exports = ChatService;
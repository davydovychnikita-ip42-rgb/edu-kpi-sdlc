const {
    BadRequestError,
    ForbiddenError,
    NotFoundError,
    ConflictError,
} = require('../../shared/errors/AppError');

class CartService {
    constructor(cartRepository) {
        this.cartRepository = cartRepository;
    }

    formatCart(cartId, rawItems = []) {
        const items = rawItems.map((item) => {
            const price = Number(item.price);
            const subtotal = Math.round(price * item.quantity * 100) / 100;
            const isAvailable =
                item.status === 'ACTIVE' && item.stock_quantity >= item.quantity;

            return {
                id: item.id,
                productId: item.product_id,
                title: item.title,
                price,
                quantity: item.quantity,
                subtotal,
                stockQuantity: item.stock_quantity,
                status: item.status,
                isAvailable,
                categoryName: item.category_name,
                sellerId: item.seller_id,
                sellerName: item.seller_name,
                shopName: item.shop_name,
            };
        });

        const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
        const totalAmount =
            Math.round(items.reduce((sum, item) => sum + item.subtotal, 0) * 100) / 100;

        return {
            cartId,
            items,
            totalQuantity,
            totalAmount,
        };
    }

    async getCart(buyerId) {
        const cart = await this.cartRepository.findCartByBuyerId(buyerId);
        if (!cart) {
            return this.formatCart(null, []);
        }

        const items = await this.cartRepository.findCartItemsWithDetails(cart.id);
        return this.formatCart(cart.id, items);
    }

    async addItem(buyerId, { productId, quantity }) {
        const client = await this.cartRepository.getTransactionClient();

        try {
            await client.query('BEGIN');

            const buyer = await this.cartRepository.findBuyerPermissions(client, buyerId);
            if (!buyer) {
                throw new NotFoundError('Користувача не знайдено');
            }
            if (buyer.is_banned) {
                throw new ForbiddenError('Ваш акаунт заблоковано адміністратором');
            }
            if (!buyer.can_buy) {
                throw new ForbiddenError('Вам обмежено можливість здійснювати покупки');
            }

            const product = await this.cartRepository.findProductById(client, productId);
            if (!product || product.status === 'HIDDEN' || product.status === 'ARCHIVED') {
                throw new NotFoundError('Товар не знайдено');
            }

            if (product.owner_id === buyerId) {
                throw new BadRequestError('Неможливо додати власний товар до кошика');
            }

            if (product.status !== 'ACTIVE') {
                throw new ConflictError(`Товар «${product.title}» наразі недоступний для покупки`);
            }

            const cart = await this.cartRepository.findOrCreateCart(client, buyerId);
            const existingItem = await this.cartRepository.findCartItem(client, cart.id, productId);
            const newQuantity = (existingItem ? existingItem.quantity : 0) + quantity;

            if (newQuantity > product.stock_quantity) {
                throw new ConflictError(
                    `Недостатньо товару «${product.title}» на складі (доступно: ${product.stock_quantity})`
                );
            }

            await this.cartRepository.upsertCartItem(client, {
                cartId: cart.id,
                productId,
                quantity: newQuantity,
            });

            const items = await this.cartRepository.findCartItemsWithDetails(cart.id, client);
            await client.query('COMMIT');

            return this.formatCart(cart.id, items);
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async updateItemQuantity(buyerId, productId, { quantity }) {
        const client = await this.cartRepository.getTransactionClient();

        try {
            await client.query('BEGIN');

            const cart = await this.cartRepository.findCartByBuyerId(buyerId, client);
            if (!cart) {
                throw new NotFoundError('Кошик порожній');
            }

            const existingItem = await this.cartRepository.findCartItem(client, cart.id, productId);
            if (!existingItem) {
                throw new NotFoundError('Товар не знайдено в кошику');
            }

            const product = await this.cartRepository.findProductById(client, productId);
            if (!product || product.status !== 'ACTIVE') {
                throw new ConflictError('Товар наразі недоступний для покупки');
            }

            if (quantity > product.stock_quantity) {
                throw new ConflictError(
                    `Недостатньо товару «${product.title}» на складі (доступно: ${product.stock_quantity})`
                );
            }

            await this.cartRepository.updateCartItemQuantity(client, {
                cartId: cart.id,
                productId,
                quantity,
            });

            const items = await this.cartRepository.findCartItemsWithDetails(cart.id, client);
            await client.query('COMMIT');

            return this.formatCart(cart.id, items);
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async removeItem(buyerId, productId) {
        const cart = await this.cartRepository.findCartByBuyerId(buyerId);
        if (!cart) {
            throw new NotFoundError('Товар не знайдено в кошику');
        }

        const removed = await this.cartRepository.removeCartItem(cart.id, productId);
        if (!removed) {
            throw new NotFoundError('Товар не знайдено в кошику');
        }

        const items = await this.cartRepository.findCartItemsWithDetails(cart.id);
        return this.formatCart(cart.id, items);
    }

    async clearCart(buyerId) {
        const cart = await this.cartRepository.findCartByBuyerId(buyerId);
        if (!cart) {
            return this.formatCart(null, []);
        }

        await this.cartRepository.clearCart(cart.id);
        return this.formatCart(cart.id, []);
    }
}

module.exports = CartService;
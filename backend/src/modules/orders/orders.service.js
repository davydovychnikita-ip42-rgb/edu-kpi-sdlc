const {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
} = require('../../shared/errors/AppError');
const { scheduleOrderExpiration } = require('../../queues/payment.queue');

class OrdersService {
  constructor(ordersRepository) {
    this.ordersRepository = ordersRepository;
  }

  async checkout(buyerId, payload) {
    const { deliveryAddress, items: requestItems } = payload;

    if (!deliveryAddress || typeof deliveryAddress !== 'string' || deliveryAddress.trim().length < 5) {
      throw new BadRequestError('Адреса доставки обов’язкова (мінімум 5 символів)');
    }

    const client = await this.ordersRepository.getTransactionClient();

    try {
      await client.query('BEGIN');

      // 1. Перевірка прав покупця (F-12)
      const buyer = await this.ordersRepository.findBuyerPermissions(client, buyerId);
      if (!buyer) {
        throw new NotFoundError('Користувача не знайдено');
      }
      if (buyer.is_banned) {
        throw new ForbiddenError('Ваш акаунт заблоковано адміністратором');
      }
      if (!buyer.can_buy) {
        throw new ForbiddenError('Вам обмежено можливість оформлювати замовлення');
      }

      // 2. Визначаємо список позицій (з тіла запиту або з кошика в БД)
      let rawItems = [];
      let cartIdToClear = null;

      if (Array.isArray(requestItems) && requestItems.length > 0) {
        rawItems = requestItems.map((item) => ({
          productId: item.productId,
          quantity: Number(item.quantity),
        }));
      } else {
        const cartRows = await this.ordersRepository.findCartItemsByBuyer(client, buyerId);
        if (cartRows.length === 0) {
          throw new BadRequestError('Кошик порожній — додайте товари для оформлення замовлення');
        }
        cartIdToClear = cartRows[0].cart_id;
        rawItems = cartRows.map((row) => ({
          productId: row.product_id,
          quantity: Number(row.quantity),
        }));
      }

      // Агрегуємо дублікати productId, якщо клієнт передав один товар двічі
      const quantityByProduct = new Map();
      for (const item of rawItems) {
        if (!item.productId || !Number.isInteger(item.quantity) || item.quantity <= 0) {
          throw new BadRequestError('Кожна позиція має містити валідний productId та цілу кількість > 0');
        }
        const prev = quantityByProduct.get(item.productId) || 0;
        quantityByProduct.set(item.productId, prev + item.quantity);
      }

      const productIds = Array.from(quantityByProduct.keys());

      // 3. Блокуємо товари в БД (FOR UPDATE) та перевіряємо наявність
      const lockedProducts = await this.ordersRepository.lockProductsForUpdate(client, productIds);

      if (lockedProducts.length !== productIds.length) {
        throw new NotFoundError('Один або кілька товарів не знайдено');
      }

      let totalAmount = 0;

      for (const product of lockedProducts) {
        const requestedQty = quantityByProduct.get(product.id);

        if (product.owner_id === buyerId) {
          throw new BadRequestError(`Неможливо придбати власний товар («${product.title}»)`);
        }

        if (product.status !== 'ACTIVE') {
          throw new ConflictError(`Товар «${product.title}» недоступний для покупки (статус: ${product.status})`);
        }

        if (product.stock_quantity < requestedQty) {
          throw new ConflictError(
            `Товар «${product.title}» розкуплено або недостатньо на складі (доступно: ${product.stock_quantity})`
          );
        }

        totalAmount += Number(product.price) * requestedQty;
      }

      // Округлення до 2 знаків після коми для коректної роботи з DECIMAL(10,2)
      totalAmount = Math.round(totalAmount * 100) / 100;

      // 4. Створення замовлення
      const order = await this.ordersRepository.createOrder(client, {
        buyerId,
        totalAmount,
        deliveryAddress: deliveryAddress.trim(),
        status: 'AwaitingPayment',
      });

      // 5. Резервування залишків та запис позицій замовлення
      const createdItems = [];
      for (const product of lockedProducts) {
        const requestedQty = quantityByProduct.get(product.id);

        await this.ordersRepository.decrementProductStock(client, product.id, requestedQty);

        const orderItem = await this.ordersRepository.createOrderItem(client, {
          orderId: order.id,
          productId: product.id,
          sellerId: product.owner_id,
          priceAtMoment: product.price,
          quantity: requestedQty,
        });
        createdItems.push(orderItem);
      }

      // 6. Створення початкової платіжної транзакції (PENDING)
      const payment = await this.ordersRepository.createPaymentTransaction(client, {
        orderId: order.id,
        amount: totalAmount,
      });

      // 7. Очищення кошика, якщо оформлення йшло з нього
      if (cartIdToClear) {
        await this.ordersRepository.clearCart(client, cartIdToClear);
      }

      await client.query('COMMIT');

      try {
        await scheduleOrderExpiration(order.id);
      } catch (queueErr) {
        console.error(
            `[OrdersService] Failed to schedule expiration timer for order ${order.id}:`,
            queueErr.message
        );
      }

      const publicBaseUrl = (
          process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 5000}`
      ).replace(/\/$/, '');

      return {
        ...order,
        paymentStatus: payment.status,
        paymentUrl: `${publicBaseUrl}/api/v1/payments/mock/checkout/${order.id}`,
        items: createdItems,
      };

    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getMyOrders(buyerId) {
    return this.ordersRepository.findOrdersByBuyer(buyerId);
  }

  async getOrderById(orderId, user) {
    const order = await this.ordersRepository.findOrderByIdWithItems(orderId);

    if (!order) {
      throw new NotFoundError('Замовлення не знайдено');
    }

    const isBuyer = order.buyer_id === user.id;
    const isSellerInOrder = order.items.some((item) => item.sellerId === user.id);

    if (!isBuyer && !isSellerInOrder && user.role !== 'ADMIN') {
      throw new ForbiddenError('Ви не маєте доступу до цього замовлення');
    }

    return order;
  }
}

module.exports = OrdersService;
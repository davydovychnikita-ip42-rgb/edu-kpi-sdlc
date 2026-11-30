class OrdersController {
  constructor(ordersService) {
    this.ordersService = ordersService;
  }

  checkout = async (req, res, next) => {
    try {
      const order = await this.ordersService.checkout(req.user.id, req.body);
      res.status(201).json(order);
    } catch (err) {
      next(err);
    }
  };

  getMyOrders = async (req, res, next) => {
    try {
      const orders = await this.ordersService.getMyOrders(req.user.id);
      res.status(200).json(orders);
    } catch (err) {
      next(err);
    }
  };

  getOrderById = async (req, res, next) => {
    try {
      const order = await this.ordersService.getOrderById(req.params.id, req.user);
      res.status(200).json(order);
    } catch (err) {
      next(err);
    }
  };
}

module.exports = OrdersController;
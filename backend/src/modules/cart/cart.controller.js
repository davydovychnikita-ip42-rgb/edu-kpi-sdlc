const {
    validateAddItemInput,
    validateUpdateQuantityInput,
} = require('./cart.validation');

class CartController {
    constructor(cartService) {
        this.cartService = cartService;
    }

    getCart = async (req, res, next) => {
        try {
            const cart = await this.cartService.getCart(req.user.id);
            res.status(200).json({
                status: 'success',
                data: cart,
            });
        } catch (err) {
            next(err);
        }
    };

    addItem = async (req, res, next) => {
        try {
            const validatedData = validateAddItemInput(req.body);
            const cart = await this.cartService.addItem(req.user.id, validatedData);
            res.status(201).json({
                status: 'success',
                data: cart,
            });
        } catch (err) {
            next(err);
        }
    };

    updateItemQuantity = async (req, res, next) => {
        try {
            const validatedData = validateUpdateQuantityInput(req.body);
            const cart = await this.cartService.updateItemQuantity(
                req.user.id,
                req.params.productId,
                validatedData
            );
            res.status(200).json({
                status: 'success',
                data: cart,
            });
        } catch (err) {
            next(err);
        }
    };

    removeItem = async (req, res, next) => {
        try {
            const cart = await this.cartService.removeItem(req.user.id, req.params.productId);
            res.status(200).json({
                status: 'success',
                data: cart,
            });
        } catch (err) {
            next(err);
        }
    };

    clearCart = async (req, res, next) => {
        try {
            const cart = await this.cartService.clearCart(req.user.id);
            res.status(200).json({
                status: 'success',
                data: cart,
            });
        } catch (err) {
            next(err);
        }
    };
}

module.exports = CartController;
const {
    verifyWebhookSignature,
    validateWebhookPayload,
    validateMockSimulateInput,
} = require('./payments.validation');

class PaymentsController {
    constructor(paymentsService) {
        this.paymentsService = paymentsService;
    }

    // Публічний ендпоінт для банку / Mock-шлюзу (захищений HMAC-підписом)
    handlePaymentWebhook = async (req, res, next) => {
        try {
            verifyWebhookSignature(req.rawBody, req.headers['x-payment-signature']);
            const validatedPayload = validateWebhookPayload(req.body);

            const result = await this.paymentsService.acceptWebhook(validatedPayload);

            // Миттєва відповідь 200 OK банку без очікування важкої обробки БД
            res.status(200).json({
                status: 'ok',
                message: 'Webhook прийнято в обробку',
                data: result,
            });
        } catch (err) {
            next(err);
        }
    };

    getMockCheckout = async (req, res, next) => {
        try {
            const info = await this.paymentsService.getMockCheckoutInfo(req.params.orderId);
            res.status(200).json({
                status: 'success',
                data: info,
            });
        } catch (err) {
            next(err);
        }
    };

    simulateMockPayment = async (req, res, next) => {
        try {
            const validated = validateMockSimulateInput(req.body);
            const result = await this.paymentsService.simulateGatewayWebhook(validated);
            res.status(200).json({
                status: 'success',
                data: result,
            });
        } catch (err) {
            next(err);
        }
    };
}

module.exports = PaymentsController;
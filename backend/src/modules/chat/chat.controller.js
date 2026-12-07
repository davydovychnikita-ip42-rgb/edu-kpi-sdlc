const {
    validateDialogQuery,
    validateOrderIdParam,
} = require('./chat.validation');

class ChatController {
    constructor(chatService) {
        this.chatService = chatService;
    }

    getMyDialogs = async (req, res, next) => {
        try {
            const dialogs = await this.chatService.getMyDialogs(req.user.id);
            res.status(200).json({
                status: 'success',
                data: dialogs,
            });
        } catch (err) {
            next(err);
        }
    };

    getDialogHistory = async (req, res, next) => {
        try {
            const validated = validateDialogQuery(req.params.peerId, req.query);
            const messages = await this.chatService.getDialogHistory(req.user, validated);
            res.status(200).json({
                status: 'success',
                data: messages,
            });
        } catch (err) {
            next(err);
        }
    };

    getOrderChatHistory = async (req, res, next) => {
        try {
            const orderId = validateOrderIdParam(req.params.orderId);
            const messages = await this.chatService.getOrderChatHistory(req.user, orderId);
            res.status(200).json({
                status: 'success',
                data: messages,
            });
        } catch (err) {
            next(err);
        }
    };
}

module.exports = ChatController;
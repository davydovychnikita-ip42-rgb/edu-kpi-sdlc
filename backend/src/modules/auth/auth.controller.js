const { validateRegisterInput } = require('./auth.validation');

class AuthController {
    constructor(authService) {
        this.authService = authService;
    }

    register = async (req, res, next) => {
        try {
            const validatedData = validateRegisterInput(req.body);
            const user = await this.authService.register(validatedData);

            res.status(201).json({
                status: 'success',
                data: { user },
            });
        } catch (err) {
            next(err);
        }
    };
}

module.exports = AuthController;
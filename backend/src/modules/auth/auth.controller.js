const { validateRegisterInput, validateLoginInput } = require('./auth.validation');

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

    login = async (req, res, next) => {
        try {
            const validatedData = validateLoginInput(req.body);
            const result = await this.authService.login(validatedData);

            res.status(200).json({
                status: 'success',
                data: result,
            });
        } catch (err) {
            next(err);
        }
    };

    getMe = async (req, res, next) => {
        try {
            res.status(200).json({
                status: 'success',
                data: { user: req.user },
            });
        } catch (err) {
            next(err);
        }
    };
}

module.exports = AuthController;
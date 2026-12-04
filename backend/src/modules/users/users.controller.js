const {
    validateUpdateProfileInput,
    validateToggleStorefrontInput,
} = require('./users.validation');

class UsersController {
    constructor(usersService) {
        this.usersService = usersService;
    }

    getMyProfile = async (req, res, next) => {
        try {
            const profile = await this.usersService.getMyProfile(req.user.id);
            res.status(200).json({
                status: 'success',
                data: { profile },
            });
        } catch (err) {
            next(err);
        }
    };

    updateMyProfile = async (req, res, next) => {
        try {
            const validatedData = validateUpdateProfileInput(req.body);
            const profile = await this.usersService.updateMyProfile(req.user.id, validatedData);
            res.status(200).json({
                status: 'success',
                data: { profile },
            });
        } catch (err) {
            next(err);
        }
    };

    toggleStorefrontMode = async (req, res, next) => {
        try {
            const validatedData = validateToggleStorefrontInput(req.body);
            const profile = await this.usersService.toggleStorefrontMode(req.user.id, validatedData);
            res.status(200).json({
                status: 'success',
                data: { profile },
            });
        } catch (err) {
            next(err);
        }
    };

    getPublicStorefront = async (req, res, next) => {
        try {
            const storefront = await this.usersService.getPublicStorefront(req.params.id);
            res.status(200).json({
                status: 'success',
                data: storefront,
            });
        } catch (err) {
            next(err);
        }
    };
}

module.exports = UsersController;
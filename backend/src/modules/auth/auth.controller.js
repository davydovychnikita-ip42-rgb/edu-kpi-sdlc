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
      const result = await this.authService.login(validatedData, {
        userAgent: req.headers['user-agent'] || null,
        ip: req.ip || null,
      });

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  };

  logout = async (req, res, next) => {
    try {
      const result = await this.authService.logout({
        jti: req.auth?.jti,
        userId: req.user.id,
        exp: req.auth?.exp,
      });

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  };

  logoutAll = async (req, res, next) => {
    try {
      const result = await this.authService.logoutAll({
        userId: req.user.id,
        exp: req.auth?.exp,
      });

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  };

  getSessions = async (req, res, next) => {
    try {
      const sessions = await this.authService.getActiveSessions(req.user.id, req.auth?.jti);
      res.status(200).json({
        status: 'success',
        data: { sessions },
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
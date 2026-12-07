const {
  validateHideProductInput,
  validateSendNotificationInput,
  validateRestrictionsInput,
} = require('./admin.validation');

class AdminController {
  constructor(adminService) {
    this.adminService = adminService;
  }

  getProducts = async (req, res, next) => {
    try {
      const result = await this.adminService.getProductsForModeration(req.query);
      res.status(200).json({ status: 'success', ...result });
    } catch (err) {
      next(err);
    }
  };

  hideProduct = async (req, res, next) => {
    try {
      const validated = validateHideProductInput(req.body);
      const result = await this.adminService.hideProduct(req.user, req.params.id, validated);
      res.status(200).json({
        status: 'success',
        message: 'Товар тимчасово приховано адміністратором',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  };

  restoreProduct = async (req, res, next) => {
    try {
      const result = await this.adminService.restoreProduct(req.user, req.params.id);
      res.status(200).json({
        status: 'success',
        message: 'Товар успішно відновлено',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  };

  sendNotification = async (req, res, next) => {
    try {
      const validated = validateSendNotificationInput(req.body);
      const notification = await this.adminService.sendViolationNotice(req.user, validated);
      res.status(201).json({
        status: 'success',
        message: 'Повідомлення успішно надіслано',
        data: { notification },
      });
    } catch (err) {
      next(err);
    }
  };

  getAllNotifications = async (req, res, next) => {
    try {
      const result = await this.adminService.getAllNotifications(req.query);
      res.status(200).json({ status: 'success', ...result });
    } catch (err) {
      next(err);
    }
  };

  getMyNotifications = async (req, res, next) => {
    try {
      const result = await this.adminService.getMyNotifications(req.user.id, req.query);
      res.status(200).json({ status: 'success', ...result });
    } catch (err) {
      next(err);
    }
  };

  markNotificationAsRead = async (req, res, next) => {
    try {
      const notification = await this.adminService.markNotificationAsRead(
        req.user.id,
        req.params.id
      );
      res.status(200).json({
        status: 'success',
        data: { notification },
      });
    } catch (err) {
      next(err);
    }
  };

  getUsers = async (req, res, next) => {
    try {
      const result = await this.adminService.getUsers(req.query);
      res.status(200).json({ status: 'success', ...result });
    } catch (err) {
      next(err);
    }
  };

  updateUserRestrictions = async (req, res, next) => {
    try {
      const validated = validateRestrictionsInput(req.body);
      const result = await this.adminService.updateUserRestrictions(
        req.user,
        req.params.id,
        validated
      );
      res.status(200).json({
        status: 'success',
        message: 'Обмеження облікового запису оновлено',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  };
}

module.exports = AdminController;
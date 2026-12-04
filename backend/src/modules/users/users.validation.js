const { BadRequestError } = require('../../shared/errors/AppError');

const PHONE_REGEX = /^\+?[0-9\s\-()]{10,20}$/;

function validateUpdateProfileInput(body = {}) {
    const { fullName, phone, shopName, description } = body;
    const validated = {};

    if (fullName !== undefined) {
        if (typeof fullName !== 'string' || fullName.trim().length < 2) {
            throw new BadRequestError('Ім’я має містити щонайменше 2 символи');
        }
        if (fullName.trim().length > 255) {
            throw new BadRequestError('Ім’я не може перевищувати 255 символів');
        }
        validated.fullName = fullName.trim();
    }

    if (phone !== undefined) {
        if (phone === null || phone === '') {
            validated.phone = null;
        } else if (
            typeof phone !== 'string' ||
            !PHONE_REGEX.test(phone.trim()) ||
            phone.trim().length > 50
        ) {
            throw new BadRequestError('Некоректний формат номера телефону');
        } else {
            validated.phone = phone.trim();
        }
    }

    if (shopName !== undefined) {
        if (typeof shopName !== 'string' || shopName.trim().length < 2) {
            throw new BadRequestError('Назва вітрини має містити щонайменше 2 символи');
        }
        if (shopName.trim().length > 255) {
            throw new BadRequestError('Назва вітрини не може перевищувати 255 символів');
        }
        validated.shopName = shopName.trim();
    }

    if (description !== undefined) {
        if (description === null || description === '') {
            validated.description = null;
        } else if (typeof description !== 'string' || description.trim().length > 2000) {
            throw new BadRequestError('Опис вітрини не може перевищувати 2000 символів');
        } else {
            validated.description = description.trim();
        }
    }

    if (Object.keys(validated).length === 0) {
        throw new BadRequestError('Не передано жодного поля для оновлення профілю');
    }

    return validated;
}

function validateToggleStorefrontInput(body = {}) {
    const { isStorefrontActive, shopName, description } = body;

    if (typeof isStorefrontActive !== 'boolean') {
        throw new BadRequestError('Поле isStorefrontActive є обов’язковим і має бути булевим (true або false)');
    }

    const validated = { isStorefrontActive };

    if (shopName !== undefined) {
        if (typeof shopName !== 'string' || shopName.trim().length < 2) {
            throw new BadRequestError('Назва вітрини має містити щонайменше 2 символи');
        }
        if (shopName.trim().length > 255) {
            throw new BadRequestError('Назва вітрини не може перевищувати 255 символів');
        }
        validated.shopName = shopName.trim();
    }

    if (description !== undefined) {
        if (description === null || description === '') {
            validated.description = null;
        } else if (typeof description !== 'string' || description.trim().length > 2000) {
            throw new BadRequestError('Опис вітрини не може перевищувати 2000 символів');
        } else {
            validated.description = description.trim();
        }
    }

    return validated;
}

module.exports = {
    validateUpdateProfileInput,
    validateToggleStorefrontInput,
};
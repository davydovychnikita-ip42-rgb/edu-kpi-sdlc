const { BadRequestError } = require('../../shared/errors/AppError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{10,20}$/;

function validateRegisterInput({ email, password, fullName, phone }) {
    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        throw new BadRequestError('Вкажіть коректну електронну пошту');
    }

    if (email.trim().length > 255) {
        throw new BadRequestError('Електронна пошта занадто довга');
    }

    if (!password || typeof password !== 'string' || password.length < 8) {
        throw new BadRequestError('Пароль має містити щонайменше 8 символів');
    }

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
        throw new BadRequestError('Ім’я має містити щонайменше 2 символи');
    }

    if (fullName.trim().length > 255) {
        throw new BadRequestError('Ім’я занадто довге');
    }

    if (phone !== undefined && phone !== null && phone !== '') {
        if (typeof phone !== 'string' || !PHONE_REGEX.test(phone.trim()) || phone.trim().length > 50) {
            throw new BadRequestError('Некоректний формат номера телефону');
        }
    }

    return {
        email: email.trim().toLowerCase(),
        password,
        fullName: fullName.trim(),
        phone: phone ? phone.trim() : null,
    };
}

function validateLoginInput({ email, password }) {
    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        throw new BadRequestError('Вкажіть коректну електронну пошту');
    }

    if (!password || typeof password !== 'string' || password.length === 0) {
        throw new BadRequestError('Вкажіть пароль');
    }

    return {
        email: email.trim().toLowerCase(),
        password,
    };
}

module.exports = {
    validateRegisterInput,
    validateLoginInput,
};
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const {
    ConflictError,
    UnauthorizedError,
    ForbiddenError,
} = require('../../shared/errors/AppError');

const SALT_ROUNDS = 10;

class AuthService {
    constructor(authRepository) {
        this.authRepository = authRepository;
    }

    async register({ email, password, fullName, phone }) {
        const existingUser = await this.authRepository.findByEmail(email);
        if (existingUser) {
            throw new ConflictError('Користувач із такою електронною поштою вже існує');
        }

        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

        return this.authRepository.createUser({
            email,
            passwordHash,
            fullName,
            phone,
        });
    }

    async login({ email, password }) {
        const user = await this.authRepository.findByEmail(email);
        if (!user) {
            throw new UnauthorizedError('Невірна електронна пошта або пароль');
        }

        const isPasswordValid = await bcrypt.compare(password, user.password_hash);
        if (!isPasswordValid) {
            throw new UnauthorizedError('Невірна електронна пошта або пароль');
        }

        if (user.is_banned) {
            throw new ForbiddenError('Ваш обліковий запис заблоковано');
        }

        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET is not defined in environment variables');
        }

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                role: user.role,
                isStorefrontActive: user.is_storefront_active,
            },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
        );

        const { password_hash, ...safeUser } = user;

        return {
            token,
            user: safeUser,
        };
    }
}

module.exports = AuthService;
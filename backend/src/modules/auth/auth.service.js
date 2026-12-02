const bcrypt = require('bcrypt');
const { ConflictError } = require('../../shared/errors/AppError');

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

        const user = await this.authRepository.createUser({
            email,
            passwordHash,
            fullName,
            phone,
        });

        return user;
    }
}

module.exports = AuthService;
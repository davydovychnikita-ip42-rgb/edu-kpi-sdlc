const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const AuthService = require('../../../src/modules/auth/auth.service');

describe('AuthService', () => {
  let repository;
  let service;

  beforeEach(() => {
    process.env.JWT_SECRET = 'test_secret';
    repository = { findByEmail: jest.fn(), createUser: jest.fn() };
    service = new AuthService(repository);
  });

  const storedUser = async (extra = {}) => ({
    id: 'u1',
    email: 'a@b.com',
    role: 'USER',
    is_storefront_active: false,
    is_banned: false,
    password_hash: await bcrypt.hash('password123', 4),
    ...extra,
  });

  test('register зберігає bcrypt-хеш, а не пароль', async () => {
    repository.findByEmail.mockResolvedValue(null);
    repository.createUser.mockResolvedValue({ id: 'u1' });

    await service.register({ email: 'a@b.com', password: 'password123', fullName: 'Test', phone: null });

    const saved = repository.createUser.mock.calls[0][0];
    expect(saved).not.toHaveProperty('password');
    expect(saved.passwordHash).not.toBe('password123');
    await expect(bcrypt.compare('password123', saved.passwordHash)).resolves.toBe(true);
  });

  test('register повертає 409 для зайнятого email', async () => {
    repository.findByEmail.mockResolvedValue({ id: 'u1' });
    await expect(service.register({ email: 'a@b.com', password: 'password123' }))
      .rejects.toMatchObject({ statusCode: 409 });
    expect(repository.createUser).not.toHaveBeenCalled();
  });

  test('login видає JWT і не повертає хеш пароля', async () => {
    repository.findByEmail.mockResolvedValue(await storedUser());

    const result = await service.login({ email: 'a@b.com', password: 'password123' });

    expect(jwt.verify(result.token, 'test_secret')).toMatchObject({ id: 'u1', role: 'USER' });
    expect(result.user).not.toHaveProperty('password_hash');
  });

  test('login повертає 401 для невідомого email', async () => {
    repository.findByEmail.mockResolvedValue(null);
    await expect(service.login({ email: 'x@b.com', password: 'p' })).rejects.toMatchObject({ statusCode: 401 });
  });

  test('login повертає 401 для невірного пароля', async () => {
    repository.findByEmail.mockResolvedValue(await storedUser());
    await expect(service.login({ email: 'a@b.com', password: 'wrong' })).rejects.toMatchObject({ statusCode: 401 });
  });

  test('login повертає 403 для заблокованого користувача', async () => {
    repository.findByEmail.mockResolvedValue(await storedUser({ is_banned: true }));
    await expect(service.login({ email: 'a@b.com', password: 'password123' }))
      .rejects.toMatchObject({ statusCode: 403 });
  });

  test('login падає, якщо JWT_SECRET не заданий', async () => {
    delete process.env.JWT_SECRET;
    repository.findByEmail.mockResolvedValue(await storedUser());
    await expect(service.login({ email: 'a@b.com', password: 'password123' })).rejects.toThrow('JWT_SECRET');
  });
});

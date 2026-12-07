const { validateRegisterInput, validateLoginInput } = require('../../../src/modules/auth/auth.validation');
const { BadRequestError } = require('../../../src/shared/errors/AppError');

const valid = { email: 'user@example.com', password: 'password123', fullName: 'Тест Користувач' };

describe('validateRegisterInput', () => {
  test('нормалізує email, ім’я та телефон', () => {
    const result = validateRegisterInput({
      ...valid,
      email: '  User@Example.COM ',
      fullName: '  Тест  ',
      phone: ' +380501112233 ',
    });
    expect(result).toEqual({
      email: 'user@example.com',
      password: 'password123',
      fullName: 'Тест',
      phone: '+380501112233',
    });
  });

  test('телефон необов’язковий', () => {
    expect(validateRegisterInput(valid).phone).toBeNull();
  });

  test.each([
    ['без email', { email: undefined }],
    ['email без домену', { email: 'user@' }],
    ['задовгий email', { email: `${'a'.repeat(250)}@ex.com` }],
    ['пароль із 7 символів', { password: '1234567' }],
    ['пароль не рядок', { password: 12345678 }],
    ['ім’я з 1 символу', { fullName: ' a ' }],
    ['задовге ім’я', { fullName: 'a'.repeat(256) }],
    ['некоректний телефон', { phone: 'abc' }],
  ])('відхиляє: %s', (_name, override) => {
    expect(() => validateRegisterInput({ ...valid, ...override })).toThrow(BadRequestError);
  });
});

describe('validateLoginInput', () => {
  test('нормалізує email', () => {
    expect(validateLoginInput({ email: ' A@B.com ', password: 'x' })).toEqual({ email: 'a@b.com', password: 'x' });
  });

  test.each([
    ['некоректний email', { email: 'bad', password: 'x' }],
    ['порожній пароль', { email: 'a@b.com', password: '' }],
  ])('відхиляє: %s', (_name, input) => {
    expect(() => validateLoginInput(input)).toThrow(BadRequestError);
  });
});

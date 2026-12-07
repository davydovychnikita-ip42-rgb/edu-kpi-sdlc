jest.mock('../../../src/config/db', () => ({ query: jest.fn() }));
jest.mock('../../../src/shared/session/redisSessionStore', () => ({
  isTokenRevoked: jest.fn().mockResolvedValue(false),
}));

const jwt = require('jsonwebtoken');
const db = require('../../../src/config/db');
const redisSessionStore = require('../../../src/shared/session/redisSessionStore');
const { authenticateJWT, requireOwnership } = require('../../../src/middlewares/auth.middleware');

const SECRET = 'test_secret';
const bearer = (token) => ({ headers: { authorization: `Bearer ${token}` } });
const dbUser = { id: 'u1', email: 'a@b.com', full_name: 'Test', role: 'USER', is_banned: false };

beforeEach(() => {
  process.env.JWT_SECRET = SECRET;
  db.query.mockReset();
  redisSessionStore.isTokenRevoked.mockReset();
  redisSessionStore.isTokenRevoked.mockResolvedValue(false);
});

describe('authenticateJWT', () => {
  const run = async (req) => {
    const next = jest.fn();
    await authenticateJWT(req, {}, next);
    return next.mock.calls[0][0];
  };

  test('пропускає валідний токен і заповнює req.user', async () => {
    db.query.mockResolvedValue({ rows: [dbUser] });
    const req = bearer(jwt.sign({ id: 'u1' }, SECRET));
    expect(await run(req)).toBeUndefined();
    expect(req.user).toMatchObject({ id: 'u1', role: 'USER' });
  });

  test.each([
    ['без заголовка', { headers: {} }],
    ['чужий підпис', bearer(jwt.sign({ id: 'u1' }, 'other'))],
    ['прострочений токен', bearer(jwt.sign({ id: 'u1', exp: 1 }, SECRET))],
  ])('401: %s', async (_name, req) => {
    expect(await run(req)).toMatchObject({ statusCode: 401 });
    expect(db.query).not.toHaveBeenCalled();
  });

  test('401 для відкликаного токена', async () => {
    redisSessionStore.isTokenRevoked.mockResolvedValue(true);
    const req = bearer(jwt.sign({ id: 'u1', jti: 'revoked-jti' }, SECRET));
    expect(await run(req)).toMatchObject({ statusCode: 401 });
    expect(db.query).not.toHaveBeenCalled();
  });

  test('403 для заблокованого користувача', async () => {
    db.query.mockResolvedValue({ rows: [{ ...dbUser, is_banned: true }] });
    expect(await run(bearer(jwt.sign({ id: 'u1' }, SECRET)))).toMatchObject({ statusCode: 403 });
  });
});

describe('requireOwnership', () => {
  const run = async (user) => {
    const next = jest.fn();
    await requireOwnership('products')({ user, params: { id: 'p1' } }, {}, next);
    return next.mock.calls[0][0];
  };

  beforeEach(() => db.query.mockResolvedValue({ rows: [{ owner_id: 'u1' }] }));

  test('пропускає власника', async () => {
    expect(await run({ id: 'u1', role: 'USER' })).toBeUndefined();
  });

  test('403 для чужого ресурсу', async () => {
    expect(await run({ id: 'u2', role: 'USER' })).toMatchObject({ statusCode: 403 });
  });

  test('пропускає адміністратора', async () => {
    expect(await run({ id: 'u2', role: 'ADMIN' })).toBeUndefined();
  });
});
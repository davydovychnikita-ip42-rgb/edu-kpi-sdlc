const AuthService = require('../../../src/modules/auth/auth.service');

describe('KPIEDU-38: stateless-сесії та відкликання токенів у Redis', () => {
  let repo;
  let sessionStore;
  let service;

  beforeEach(() => {
    process.env.JWT_SECRET = 'test_secret';
    process.env.JWT_EXPIRES_IN = '1h';

    repo = {
      findByEmail: jest.fn(),
      createUser: jest.fn(),
    };

    sessionStore = {
      createSession: jest.fn().mockResolvedValue(),
      revokeSession: jest.fn().mockResolvedValue(),
      revokeAllUserSessions: jest.fn().mockResolvedValue(),
      listUserSessions: jest.fn().mockResolvedValue([
        { jti: 'jti-1', userId: 'u1', createdAt: '2026-12-07T10:00:00.000Z' },
        { jti: 'jti-2', userId: 'u1', createdAt: '2026-12-07T11:00:00.000Z' },
      ]),
    };

    service = new AuthService(repo, sessionStore);
  });

  test('logout відкликає поточну сесію за jti у Redis', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 600;
    const res = await service.logout({ jti: 'jti-1', userId: 'u1', exp: futureExp });

    expect(res).toEqual({ loggedOut: true });
    expect(sessionStore.revokeSession).toHaveBeenCalledWith(
      expect.objectContaining({ jti: 'jti-1', userId: 'u1' })
    );
  });

  test('logoutAll відкликає всі сесії користувача', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 600;
    const res = await service.logoutAll({ userId: 'u1', exp: futureExp });

    expect(res).toEqual({ loggedOutAll: true });
    expect(sessionStore.revokeAllUserSessions).toHaveBeenCalledWith('u1', expect.any(Number));
  });

  test('getActiveSessions позначає поточну сесію прапорцем isCurrent', async () => {
    const sessions = await service.getActiveSessions('u1', 'jti-1');
    expect(sessions).toHaveLength(2);
    expect(sessions[0].isCurrent).toBe(true);
    expect(sessions[1].isCurrent).toBe(false);
  });
});
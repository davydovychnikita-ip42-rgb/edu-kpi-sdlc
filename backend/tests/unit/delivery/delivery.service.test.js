const DeliveryService = require('../../../src/modules/delivery/delivery.service');

describe('DeliveryService', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  const order = { id: '3d0fb0ab-5902-4058-b820-1d93afd87160', status: 'Paid', created_at: '2026-12-09T10:00:00Z' };
  const at = (iso) => new DeliveryService({}, { now: () => new Date(iso).getTime() });

  test('повертає список відділень', async () => {
    const branches = [{ city: 'Київ', name: 'Відділення №1' }];
    const service = new DeliveryService({ getBranches: async () => branches });
    await expect(service.getBranches()).resolves.toEqual({ manualDeliveryInput: false, branches });
  });

  test('при помилці API пропонує ручне введення', async () => {
    const service = new DeliveryService({ getBranches: async () => { throw new Error('down'); } });
    await expect(service.getBranches()).resolves.toEqual({ manualDeliveryInput: true, branches: [] });
  });

  test('при таймауті API пропонує ручне введення', async () => {
    const service = new DeliveryService({ getBranches: () => new Promise(() => {}) }, { timeoutMs: 10 });
    await expect(service.getBranches()).resolves.toEqual({ manualDeliveryInput: true, branches: [] });
  });

  test('неоплачене замовлення не має накладної', () => {
    expect(at('2026-12-09T10:01:00Z').getTracking({ ...order, status: 'AwaitingPayment' }).ttn).toBeNull();
  });

  test.each([
    ['2026-12-09T10:01:00Z', 'Створено накладну'],
    ['2026-12-09T10:03:00Z', 'У дорозі'],
    ['2026-12-09T10:30:00Z', 'Прибуло у відділення'],
  ])('статус на момент %s: %s', (time, status) => {
    const tracking = at(time).getTracking(order);
    expect(tracking.status).toBe(status);
    expect(tracking.ttn).toMatch(/^20\d{12}$/);
  });
});

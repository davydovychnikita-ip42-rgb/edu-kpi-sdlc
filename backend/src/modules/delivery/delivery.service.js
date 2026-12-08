const NOT_SHIPPABLE = ['Created', 'AwaitingPayment', 'Cancelled', 'Refunded'];

class DeliveryService {
  constructor(provider, { timeoutMs = 2000, now = () => Date.now() } = {}) {
    this.provider = provider;
    this.timeoutMs = timeoutMs;
    this.now = now;
  }

  // NFR Reliability: збій або таймаут API не блокує оформлення замовлення
  async getBranches() {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Nova Poshta API timeout')), this.timeoutMs);
    });
    try {
      const branches = await Promise.race([this.provider.getBranches(), timeout]);
      return { manualDeliveryInput: false, branches };
    } catch (error) {
      console.warn('[Delivery] fallback to manual input:', error.message);
      return { manualDeliveryInput: true, branches: [] };
    } finally {
      clearTimeout(timer);
    }
  }

  // Тестовий статус посилки: залежить від часу, що минув після створення замовлення
  getTracking(order) {
    if (NOT_SHIPPABLE.includes(order.status)) {
      return { ttn: null, status: 'Відправлення ще не створено' };
    }
    const digits = String(parseInt(order.id.replace(/-/g, '').slice(0, 10), 16)).padStart(12, '0').slice(-12);
    const minutes = (this.now() - new Date(order.created_at).getTime()) / 60000;
    let status = 'Прибуло у відділення';
    if (minutes < 2) status = 'Створено накладну';
    else if (minutes < 5) status = 'У дорозі';
    return { ttn: `20${digits}`, status };
  }
}

module.exports = DeliveryService;

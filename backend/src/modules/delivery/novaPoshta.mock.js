// Імітація API «Нової Пошти». Справжній сервіс не підключено (потрібен API-ключ).
const BRANCHES = {
  'Київ': ['Відділення №1: вул. Пирогівський шлях, 135', 'Відділення №12: просп. Берестейський, 37', 'Поштомат №5021: вул. Борщагівська, 154'],
  'Львів': ['Відділення №1: вул. Городоцька, 355', 'Відділення №4: вул. Кульпарківська, 59'],
  'Одеса': ['Відділення №2: вул. Базова, 16', 'Відділення №7: вул. Генуезька, 1'],
};

class NovaPoshtaMock {
  async getBranches() {
    // NOVA_POSHTA_MOCK_FAIL=true імітує збій зовнішнього сервісу
    if (process.env.NOVA_POSHTA_MOCK_FAIL === 'true') {
      throw new Error('Nova Poshta API is unavailable');
    }
    return Object.entries(BRANCHES).flatMap(([city, names]) => names.map((name) => ({ city, name })));
  }
}

module.exports = NovaPoshtaMock;

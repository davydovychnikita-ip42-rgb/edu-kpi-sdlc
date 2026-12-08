// Навантажувальна перевірка каталогу (KPIEDU-46). Потрібен запущений backend.
const BASE = process.env.API_URL || 'http://127.0.0.1:5000';
const TOTAL = Number(process.env.LOAD_REQUESTS || 1000);
const SEED = Number(process.env.LOAD_PRODUCTS || 200);
const LIMIT_MS = 500;

const SCENARIOS = [
  ['Каталог', '/api/v1/products'],
  ['Фільтр і сортування', '/api/v1/products?minPrice=100&maxPrice=5000&sortBy=price&sortOrder=asc'],
  ['Пошук', `/api/v1/products/search?q=${encodeURIComponent('тест')}`],
];
const LEVELS = [10, 50]; // базове навантаження та у 5 разів більше

async function run(path, concurrency) {
  const times = [];
  let errors = 0;
  let sent = 0;
  const started = performance.now();

  async function worker() {
    while (sent < TOTAL) {
      sent += 1;
      const t = performance.now();
      try {
        const res = await fetch(BASE + path);
        await res.arrayBuffer();
        if (!res.ok) errors += 1;
      } catch {
        errors += 1;
      }
      times.push(performance.now() - t);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  times.sort((x, y) => x - y);
  const at = (p) => Math.round(times[Math.ceil(times.length * p) - 1]);
  return {
    p50: at(0.5),
    p95: at(0.95),
    max: at(1),
    rps: Math.round(times.length / ((performance.now() - started) / 1000)),
    errors,
  };
}

async function api(path, method, body, token) {
  const res = await fetch(`${BASE}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path}: HTTP ${res.status}`);
  return res.json();
}

// Тимчасові товари, щоб вимірювати не порожній каталог. Після перевірки вони архівуються.
async function seed() {
  const account = { email: `load_${Date.now()}@lab6.test`, password: 'Password123!' };
  await api('/auth/register', 'POST', { ...account, fullName: 'Load test' });
  const { data } = await api('/auth/login', 'POST', account);
  await api('/users/profile/storefront', 'PATCH', { isStorefrontActive: true, shopName: 'Load test' }, data.token);
  const ids = [];
  for (let i = 1; i <= SEED; i += 1) {
    const product = await api('/products', 'POST', { title: `Навантажувальний тест ${i}`, price: 100 + i, stockQuantity: 5 }, data.token);
    ids.push(product.id);
  }
  return { token: data.token, ids };
}

async function main() {
  const seeded = await seed();
  try {
    await measure();
  } finally {
    for (const id of seeded.ids) await api(`/products/${id}`, 'DELETE', undefined, seeded.token);
  }
}

async function measure() {
  const catalog = await (await fetch(`${BASE}/api/v1/products?limit=1`)).json();
  const count = catalog.pagination.totalItems;
  console.log(`Сервер: ${BASE}, товарів у каталозі: ${count}, запитів на кожну перевірку: ${TOTAL}\n`);

  const rows = [];
  for (const [name, path] of SCENARIOS) {
    for (const concurrency of LEVELS) {
      const r = await run(path, concurrency);
      rows.push({
        'Сценарій': name,
        'Паралельно': concurrency,
        'p50, мс': r.p50,
        'p95, мс': r.p95,
        'макс, мс': r.max,
        'запитів/с': r.rps,
        'помилки': r.errors,
        [`p95 до ${LIMIT_MS} мс`]: r.errors === 0 && r.p95 <= LIMIT_MS ? 'так' : 'ні',
      });
    }
  }
  console.table(rows);
}

main().catch((err) => {
  console.error('Помилка запуску:', err.message);
  process.exitCode = 1;
});

const assert = require('assert');

const BASE_URL = (process.env.SMOKE_API_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');

async function request(method, path, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

async function waitForOrderPaid(orderId, token, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await request('GET', `/api/v1/orders/${orderId}`, { token });
    if (res.status === 200 && res.data?.status === 'Paid') {
      return res.data;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  const last = await request('GET', `/api/v1/orders/${orderId}`, { token });
  return last.data;
}

async function run() {
  const suffix = Date.now();
  const sellerEmail = `seller_${suffix}@smoke.test`;
  const buyerEmail = `buyer_${suffix}@smoke.test`;
  const password = 'Password123!';

  console.log(`[1/8] Health check -> ${BASE_URL}/api/v1/health`);
  const health = await request('GET', '/api/v1/health');
  assert.strictEqual(health.status, 200, 'Health check failed');
  assert.strictEqual(health.data.status, 'OK');

  console.log('[2/8] Auth: register & login seller and buyer');
  const regSeller = await request('POST', '/api/v1/auth/register', {
    body: { email: sellerEmail, password, fullName: 'Майстер Тест' },
  });
  assert.strictEqual(regSeller.status, 201, `Seller register failed: ${JSON.stringify(regSeller.data)}`);

  const regBuyer = await request('POST', '/api/v1/auth/register', {
    body: { email: buyerEmail, password, fullName: 'Покупець Тест' },
  });
  assert.strictEqual(regBuyer.status, 201, `Buyer register failed: ${JSON.stringify(regBuyer.data)}`);

  const loginSeller = await request('POST', '/api/v1/auth/login', {
    body: { email: sellerEmail, password },
  });
  assert.strictEqual(loginSeller.status, 200);
  const sellerToken = loginSeller.data.data.token;
  const sellerId = loginSeller.data.data.user.id;

  const loginBuyer = await request('POST', '/api/v1/auth/login', {
    body: { email: buyerEmail, password },
  });
  assert.strictEqual(loginBuyer.status, 200);
  const buyerToken = loginBuyer.data.data.token;

  const sessionsRes = await request('GET', '/api/v1/auth/sessions', { token: buyerToken });
  assert.strictEqual(sessionsRes.status, 200);
  assert.ok(sessionsRes.data.data.sessions.length >= 1, 'Expected active Redis session');

  console.log('[3/8] Users: activate seller storefront mode');
  const storefront = await request('PATCH', '/api/v1/users/profile/storefront', {
    token: sellerToken,
    body: {
      isStorefrontActive: true,
      shopName: `Майстерня ${suffix}`,
      description: 'Інтеграційний тест вітрини',
    },
  });
  assert.strictEqual(storefront.status, 200, `Storefront toggle failed: ${JSON.stringify(storefront.data)}`);
  assert.strictEqual(storefront.data.data.profile.isStorefrontActive, true);

  console.log('[4/8] Catalog: categories, create product, filter by ownerId & /my');
  const categoriesRes = await request('GET', '/api/v1/products/categories');
  assert.strictEqual(categoriesRes.status, 200);
  assert.ok(Array.isArray(categoriesRes.data) && categoriesRes.data.length > 0);
  const categoryId = categoriesRes.data[0].id;

  const createProd = await request('POST', '/api/v1/products', {
    token: sellerToken,
    body: {
      title: `Глиняний кухоль ${suffix}`,
      description: 'Ручна робота',
      material: 'Глина',
      categoryId,
      price: 350,
      stockQuantity: 5,
    },
  });
  assert.strictEqual(createProd.status, 201, `Create product failed: ${JSON.stringify(createProd.data)}`);
  const productId = createProd.data.id;

  const catalogByOwner = await request('GET', `/api/v1/products?ownerId=${sellerId}&inStock=true`);
  assert.strictEqual(catalogByOwner.status, 200);
  assert.ok(catalogByOwner.data.data.some((p) => p.id === productId), 'Product not found in catalog');

  const myProducts = await request('GET', '/api/v1/products/my', { token: sellerToken });
  assert.strictEqual(myProducts.status, 200);
  assert.ok(myProducts.data.data.some((p) => p.id === productId), 'Product not found in /products/my');

  console.log('[5/8] Cart: buyer adds product to cart');
  const addCart = await request('POST', '/api/v1/cart/items', {
    token: buyerToken,
    body: { productId, quantity: 2 },
  });
  assert.strictEqual(addCart.status, 201, `Add to cart failed: ${JSON.stringify(addCart.data)}`);
  assert.strictEqual(addCart.data.data.totalAmount, 700);

  console.log('[6/8] Orders: transactional checkout from cart');
  const checkout = await request('POST', '/api/v1/orders/checkout', {
    token: buyerToken,
    body: { deliveryAddress: 'м. Київ, Нова Пошта №12' },
  });
  assert.strictEqual(checkout.status, 201, `Checkout failed: ${JSON.stringify(checkout.data)}`);
  const orderId = checkout.data.id;
  assert.strictEqual(checkout.data.status, 'AwaitingPayment');

  console.log('[7/8] Payments + Worker: simulate signed webhook & verify order becomes Paid');
  const simPay = await request('POST', '/api/v1/payments/mock/simulate', {
    body: { orderId, outcome: 'SUCCESS' },
  });
  assert.strictEqual(simPay.status, 200, `Mock payment failed: ${JSON.stringify(simPay.data)}`);

  const paidOrder = await waitForOrderPaid(orderId, buyerToken);
  assert.strictEqual(
    paidOrder?.status,
    'Paid',
    `Expected order status Paid after worker processing, got: ${paidOrder?.status}`
  );

  console.log('[8/8] Stateless Auth: logout revokes JWT in Redis');
  const logout = await request('POST', '/api/v1/auth/logout', { token: buyerToken });
  assert.strictEqual(logout.status, 200);

  const afterLogout = await request('GET', '/api/v1/auth/me', { token: buyerToken });
  assert.strictEqual(afterLogout.status, 401, 'Revoked token must return 401');

  console.log('\nALL INTEGRATION SMOKE CHECKS PASSED SUCCESSFULLY!');
}

run().catch((err) => {
  console.error('\nINTEGRATION SMOKE TEST FAILED:', err);
  process.exit(1);
});
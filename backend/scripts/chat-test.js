// Перевірка чату в реальному часі (KPIEDU-47). Потрібен запущений backend.
const { io } = require('socket.io-client');

const BASE = process.env.API_URL || 'http://127.0.0.1:5000';
const stamp = Date.now();
let failed = 0;

function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failed += 1;
}

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${BASE}/api/v1${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function createUser(name) {
  const email = `${name}_${stamp}@chat.test`;
  const password = 'Password123!';
  await api('/auth/register', { method: 'POST', body: { email, password, fullName: name } });
  const { body } = await api('/auth/login', { method: 'POST', body: { email, password } });
  return { token: body.data.token, id: body.data.user.id };
}

function connect(token) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE, { path: '/ws', auth: { token }, transports: ['websocket'], reconnection: false });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
}

const send = (socket, payload) => new Promise((resolve) => socket.timeout(3000).emit('chat:send', payload, (err, reply) => resolve(err ? null : reply)));

async function main() {
  const buyer = await createUser('buyer');
  const seller = await createUser('seller');
  const stranger = await createUser('stranger');

  const rejected = await connect('wrong-token').then((s) => (s.close(), false), () => true);
  check('Підключення з недійсним токеном відхилено', rejected);

  const [a, b, c] = await Promise.all([connect(buyer.token), connect(seller.token), connect(stranger.token)]);
  let strangerGot = false;
  c.on('chat:message', () => { strangerGot = true; });

  const started = Date.now();
  const delivery = new Promise((resolve) => {
    b.once('chat:message', (message) => resolve({ message, ms: Date.now() - started }));
    setTimeout(() => resolve(null), 3000);
  });
  const ack = await send(a, { receiverId: seller.id, messageText: 'Тестове повідомлення' });
  const received = await delivery;

  check('Відправник отримав підтвердження', ack?.status === 'ok');
  check(`Отримувач отримав повідомлення без оновлення${received ? ` (${received.ms} мс)` : ''}`,
    received?.message.messageText === 'Тестове повідомлення');

  const empty = await send(a, { receiverId: seller.id, messageText: '   ' });
  check('Порожнє повідомлення відхилено', empty?.status !== 'ok');

  const history = await api(`/chat/dialogs/${buyer.id}`, { token: seller.token });
  check('Повідомлення збережено в історії', history.status === 200 && history.body.data.length === 1);

  await new Promise((r) => setTimeout(r, 500));
  check('Сторонній користувач нічого не отримав', !strangerGot);

  [a, b, c].forEach((s) => s.close());
  console.log(failed ? `\nНе пройдено перевірок: ${failed}` : '\nУсі перевірки чату пройдено');
  process.exitCode = failed ? 1 : 0;
}

main().catch((err) => {
  console.error('Помилка запуску:', err.message);
  process.exitCode = 1;
});

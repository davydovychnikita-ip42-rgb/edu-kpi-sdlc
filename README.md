# Свій до свого

Маркетплейс для прямої взаємодії між українськими крафтовими виробниками та покупцями.
Проєкт з дисципліни «Життєвий цикл розробки ПЗ», гр. ІП-42.

Кожен користувач є покупцем і може увімкнути «Режим вітрини», щоб продавати власні товари.

## Архітектура та стек

Модульний моноліт.

- Backend: Node.js, Express, Socket.IO, BullMQ
- Frontend: React, TypeScript, Redux Toolkit, Vite
- Дані: PostgreSQL, Redis
- Інфраструктура: Docker Compose

## Структура репозиторію

```
backend/
  src/
    modules/      auth, users, catalog, cart, orders, payments, chat
    middlewares/  перевірка JWT та прав, обробка помилок
    shared/       базовий репозиторій, помилки, realtime
    queues/, workers/  фонова обробка оплат
    database/     схема БД та ініціалізація
  tests/unit/     юніт-тести (Jest)
frontend/
  src/
    features/     Auth, Catalog, Cart, Checkout, Profile, Storefront
    components/   спільні компоненти
docker-compose.yml
```

Кожен модуль backend поділено на routes, controller, service та repository.

## Запуск

### Backend (Docker)

```bash
cp .env.example .env
docker compose up --build
```

Перевірка: http://localhost:5000/api/v1/health

Схема БД створюється під час старту сервера.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Відкрити http://localhost:5173

> Frontend поки не підключений до API backend (задача KPIEDU-42).

## Тести

```bash
cd backend
npm install
npm test
npm run test:coverage
```

## API

Базовий шлях: `/api/v1`

| Префікс | Призначення |
|---|---|
| `/auth` | реєстрація, вхід, поточний користувач |
| `/users` | профіль і вітрина |
| `/products` | каталог, пошук, керування товарами |
| `/cart` | кошик |
| `/orders` | оформлення та перегляд замовлень |
| `/payments`, `/webhooks` | mock-оплата та вебхуки |
| `/chat` | історія чату (повідомлення в реальному часі через Socket.IO) |

## Команда та ролі

| Учасник | Роль | Зона відповідальності |
|---|---|---|
| Давидович Нікіта | Backend | БД, замовлення, архітектура backend |
| Адасовський Сергій | Backend | авторизація, зовнішні API, чат |
| Поляков Марк | Frontend | інтерфейс користувача та адмін-панель |
| Хомчук Максим | QA | тести, Postman, перевірка вимог |

## Робота з Git

Окрема гілка на задачу (`feature/KPIEDU-XX-назва`), pull request і code review перед злиттям у `main`.

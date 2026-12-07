# Звіт про покриття юніт-тестами (Jest Coverage) — KPIEDU-48

- **Дата запуску:** 07.12.2026
- **Команда:** `npm run test:coverage` (`jest --coverage`)
- **Результат:** `12 passed, 12 total` (Test Suites) | `96 passed, 96 total` (Tests)

## Зведена таблиця покриття

| Модуль / Файл | % Stmts | % Branch | % Funcs | % Lines |
|---|---:|---:|---:|---:|
| **All files** | **62.43** | **47.87** | **63.30** | **63.02** |
| `middlewares/auth.middleware.js` | 63.76 | 58.49 | 42.85 | 63.76 |
| `modules/auth` (`auth.service.js`, `auth.validation.js`) | 91.66 | 77.77 | 100.00 | 93.82 |
| `modules/orders` (`orders.service.js`) | 92.30 | 88.88 | 85.71 | 92.00 |
| `modules/users` (`users.service.js`) | 75.92 | 50.00 | 100.00 | 75.92 |
| `modules/catalog` (`catalog.service.js`) | 74.45 | 64.65 | 92.85 | 74.72 |
| `modules/chat` (`chat.service.js`) | 57.14 | 52.63 | 40.00 | 61.53 |
| `modules/cart` (`cart.service.js`) | 54.32 | 50.00 | 70.00 | 53.16 |
| `modules/admin` (`admin.service.js`, `admin.validation.js`) | 45.23 | 20.00 | 42.85 | 46.50 |
| `modules/payments` (`payments.service.js`, `payments.validation.js`) | 39.63 | 14.94 | 27.77 | 39.50 |
| `shared/errors/AppError.js` | 100.00 | 0.00 | 100.00 | 100.00 |

## Висновки
- Найкритичніші бізнес-модулі (`auth`, `orders`, `users`, `catalog`) мають покриття 74%–94% рядків коду.
- Додано юніт-тести для `users`, `chat`, `payments` (вебхуки, ідемпотентність, TTL-експірація) та Redis-кешування в `catalog`.
- Потенційні точки для подальшого підвищення покриття: валідатори `admin.validation.js` та `payments.validation.js`.
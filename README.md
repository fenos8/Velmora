# Velmora

Адаптивный full-stack интернет-магазин с минималистичным тёплым визуальным стилем. Проект создан как портфолио-кейс: каталог, аккаунты покупателей, история заказов и демонстрационный checkout без реального списания денег.

Подробное описание архитектуры и технических решений: [docs/CASE_STUDY.md](docs/CASE_STUDY.md). Пошаговая демонстрация сценариев покупателя и администратора: [docs/DEMO.md](docs/DEMO.md). Чек-лист автоматических и ручных проверок перед релизом: [docs/QA_CHECKLIST.md](docs/QA_CHECKLIST.md).

## Возможности

### Storefront
- Каталог товаров с поиском, фильтрацией по категориям и сортировкой по цене.
- Карточки и подробный просмотр товаров.
- Избранное и корзина сохраняются в localStorage между посещениями.
- Адаптивная навигация для мобильных и desktop-экранов.
- Резервный демо-каталог, если API временно недоступен.

### Backend API
- FastAPI + SQLAlchemy.
- SQLite по умолчанию; PostgreSQL через `DATABASE_URL`.
- Регистрация и вход по email/паролю.
- Пароли хешируются с индивидуальной солью через PBKDF2-HMAC-SHA256.
- Подписанные токены доступа с ограниченным сроком действия.
- Создание демонстрационного заказа и личная история заказов.
- Стоимость заказа рассчитывается сервером по актуальным ценам каталога.
- Проверки API через pytest.

## Стек

- Frontend: React, TypeScript, Vite, Vitest.
- Backend: Python, FastAPI, SQLAlchemy, Pydantic.
- Database: SQLite / PostgreSQL.
- CI: GitHub Actions.

## Локальный запуск

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\\Scripts\\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

API: http://localhost:8000  
Swagger: http://localhost:8000/docs

### 2. Frontend

В отдельном терминале:

```bash
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:5173

Для отдельного адреса API и отображения административной панели нужному email можно создать `frontend/.env.local`. Укажи здесь тот же email, который будет добавлен в backend allowlist:

```env
VITE_API_URL=http://localhost:8000
VITE_ADMIN_EMAILS=admin@example.com
```

### 3. Backend environment

Скопируйте `backend/.env.example` в `backend/.env` и измените значения. Backend автоматически загрузит этот файл при запуске. Для frontend скопируйте `frontend/.env.example` в `frontend/.env.local`.

- `DATABASE_URL` — строка подключения SQLAlchemy.
- `CORS_ORIGINS` — разрешённые origin через запятую.
- `SECRET_KEY` — длинный случайный секрет для подписи токенов. Не используйте примерный или локальный ключ в публичном развёртывании.
- `ADMIN_EMAILS` — список email администраторов через запятую. Для локального запуска он должен совпадать с `VITE_ADMIN_EMAILS` во frontend; backend проверяет права независимо от отображения панели.

## Основные API routes

| Method | Endpoint | Назначение |
|---|---|---|
| GET | `/api/health` | Проверка состояния API |
| GET | `/api/products` | Каталог, поиск, фильтры, сортировка |
| GET | `/api/products/{id}` | Карточка товара |
| POST | `/api/auth/register` | Регистрация |
| POST | `/api/auth/login` | Вход |
| GET | `/api/auth/me` | Профиль текущего пользователя |
| POST | `/api/orders` | Создать демонстрационный заказ |
| GET | `/api/orders` | История заказов пользователя |
| POST | `/api/admin/products` | Создать товар (admin) |
| PATCH | `/api/admin/products/{id}` | Обновить товар (admin) |
| DELETE | `/api/admin/products/{id}` | Удалить товар (admin) |
| GET | `/api/admin/orders` | Все заказы (admin) |

Защищённые маршруты принимают заголовок `Authorization: Bearer <token>`.

## Запуск через Docker Compose

Нужен установленный Docker Desktop или Docker Engine с Compose.

```bash
docker compose up --build
```

- Storefront: http://localhost:8080
- API: http://localhost:8000
- Swagger: http://localhost:8000/docs

Compose поднимает PostgreSQL, FastAPI и собранный frontend. Для локального admin-доступа по умолчанию используется `admin@example.com`; создайте аккаунт с этим email. Для собственного значения задайте `ADMIN_EMAILS` в корневом `.env`. Перед любым внешним развёртыванием обязательно замените локальные значения `SECRET_KEY` и `POSTGRES_PASSWORD`.

Остановить контейнеры: `docker compose down`. Удалить также локальную базу: `docker compose down -v`.

## Проверки

```bash
# Frontend
cd frontend
npm run typecheck
npm test
npm run build

# Backend
cd backend
PYTHONPATH=. pytest -q
```

GitHub Actions запускает frontend typecheck, тесты и production build, backend tests, проверку Docker Compose, сборку контейнеров и smoke-тест полного стека: запускает PostgreSQL, API и frontend, затем проверяет health endpoint, каталог и HTTP-ответ storefront. После успешного запуска workflow автоматически делает desktop- и mobile-скриншоты Chromium и прикладывает их к запуску как артефакт `velmora-portfolio-screenshots`.

## Важные ограничения

- Оплата не подключена. Заказы являются демонстрационными и не инициируют транзакции.
- Checkout связан с API: для создания заказа требуется авторизация; история доступна в личном кабинете.
- Административная панель для добавления, редактирования и удаления товаров, а также просмотра всех заказов. `VITE_ADMIN_EMAILS` управляет только отображением панели, а фактический доступ проверяет backend по `ADMIN_EMAILS`; для локального запуска значения должны совпадать.
- Для production потребуются отдельные настройки безопасности, секретов, rate limiting, email verification и HTTPS.

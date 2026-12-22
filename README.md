# Velmora

Современный full-stack интернет-магазин для портфолио.

## Текущий статус
Первый этап: базовый storefront, каталог с поиском и фильтрами, корзина на стороне клиента и стартовый FastAPI backend.

## Стек
- Frontend: React, TypeScript, Vite
- Backend: Python, FastAPI
- Локальная разработка: SQLite-ready architecture (database layer will be added in the next milestone)

## Запуск frontend
```bash
cd frontend
npm install
npm run dev
```

## Запуск backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Frontend: http://localhost:5173  
API: http://localhost:8000  
API docs: http://localhost:8000/docs

> Проект демонстрационный: платежи не подключены, оформление заказа будет симулироваться.

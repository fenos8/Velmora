# Velmora — portfolio case study

## Overview

Velmora is a responsive concept storefront for curated everyday objects. The case demonstrates a complete product workflow rather than a static landing page: catalog browsing, customer accounts, server-side order creation, order history, and role-restricted catalog administration.

## Product experience

- Editorial storefront with a warm neutral visual system.
- Responsive product grid, category filters, search, and price sorting.
- Product quick view, favorites, and a client-side cart.
- Registration, login, and customer profile.
- Checkout creates a demo order only after authentication.
- Customer order history.
- Admin workspace for creating, editing, and deleting catalog items and viewing all orders.

## Architecture

```text
React + TypeScript + Vite
          |
          | HTTP / JSON
          v
FastAPI application
          |
          | SQLAlchemy ORM
          v
SQLite (local) / PostgreSQL (configured)
```

The frontend requests the catalog from the API and falls back to local demo products if the API is unavailable. The backend remains authoritative for order prices and account permissions.

## Security decisions

- Passwords are stored as PBKDF2-HMAC-SHA256 hashes with individual random salts.
- Access tokens are HMAC-signed and expire after 24 hours.
- Admin routes require a valid token and an email present in the backend `ADMIN_EMAILS` allowlist.
- The frontend admin visibility setting is only a UI convenience; backend authorization is enforced independently.
- Secrets are supplied through environment variables and are not committed.

## Quality checks

GitHub Actions runs:
1. TypeScript type checking.
2. Frontend component tests with Vitest and Testing Library.
3. Vite production build.
4. Backend pytest suite covering catalog, authentication, order ownership, invalid order items, and admin permissions.\n5. Docker Compose configuration validation and frontend/backend image builds.

## Scope and limitations

This is a portfolio demonstration, not a production payment platform. No payment provider, shipment service, email verification, password reset, refresh-token flow, or production rate limiter is connected. The cart is currently stored in frontend memory and is not synchronized between devices. The local SQLite database is created automatically; PostgreSQL can be selected with `DATABASE_URL`.

## Next production-hardening steps

- Add Alembic migrations and database backup/restore procedures.
- Move browser authentication to secure, HttpOnly cookies with CSRF protection.
- Add rate limiting, email verification, password reset, and audit logs.
- Add inventory validation and transactional checkout.
- Add end-to-end browser tests and deployment health monitoring.

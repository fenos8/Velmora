# Velmora — QA checklist

This checklist separates automated checks from the final manual review. Automated checks run in GitHub Actions on every push to the feature branch.

## Automated coverage

### Storefront
- [x] Main storefront renders with the demo catalog when the API is unavailable.
- [x] Cart and favorites persist after reload.
- [x] Empty cart state does not expose checkout.
- [x] Empty API catalog displays an empty state.
- [x] Deleting a product removes it from the cart and favorites.
- [x] Registration opens an authenticated customer account.
- [x] Expired sessions are cleared and the user is prompted to sign in again.
- [x] A temporary profile-network error does not immediately destroy a saved session.
- [x] Authenticated demo checkout creates an order and clears the cart.

### Backend
- [x] Health endpoint and seeded catalog.
- [x] Product lookup, filtering and sorting.
- [x] Registration, login and profile authentication.
- [x] Invalid and expired tokens are rejected.
- [x] Customers can only access their own order history.
- [x] Duplicate and unknown order items are rejected.
- [x] Order item name and price snapshots survive catalog edits and deletion.
- [x] Admin product create, update and delete.
- [x] Non-admin users cannot access admin routes.

### Containers and browser captures
- [x] Docker Compose configuration validation.
- [x] Backend and frontend image builds.
- [x] Full-stack startup with PostgreSQL, API and frontend.
- [x] HTTP smoke checks for health, product catalog and storefront.
- [x] Desktop and narrow-mobile Chromium screenshots are uploaded as the `velmora-portfolio-screenshots` workflow artifact.

## Manual release review

Run the stack locally with `docker compose up --build`, then review:

- [ ] Desktop layout at 1440px and 1280px widths.
- [ ] Mobile layout at 390px and 320px widths, including navigation and header.
- [ ] Product search, category filters and price sorting.
- [ ] Product details, favorite toggling and cart quantity controls.
- [ ] Customer registration, sign-in, sign-out and order history.
- [ ] Admin product creation, editing, deletion and order list.
- [ ] Keyboard navigation, focus visibility and Escape/close behavior.
- [ ] Images and typography on a real browser/network connection.

## Run checks locally

Frontend:
```bash
cd frontend
npm run typecheck
npm test
npm run build
```

Backend:
```bash
cd backend
PYTHONPATH=. pytest -q
```

Full stack:
```bash
docker compose up --build
```

The manual checklist is intentionally separate: a passing CI run does not replace a final visual review on actual desktop and mobile browsers.

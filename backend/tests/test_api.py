from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def test_health_endpoint():
    with TestClient(app) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_products_endpoint_returns_seed_data():
    with TestClient(app) as client:
        response = client.get("/api/products")
    assert response.status_code == 200
    assert len(response.json()) >= 4
    assert response.json()[0]["name"]


def test_product_filter_and_sort():
    with TestClient(app) as client:
        response = client.get("/api/products", params={"category": "Посуда", "sort": "cheap"})
    assert response.status_code == 200
    assert all(item["category"] == "Посуда" for item in response.json())


def test_missing_product_returns_404():
    with TestClient(app) as client:
        response = client.get("/api/products/999999")
    assert response.status_code == 404



def test_registration_login_and_order_history():
    with TestClient(app) as client:
        email = f"velmora-{uuid4().hex}@example.com"
        registered = client.post("/api/auth/register", json={
            "name": "Test Buyer", "email": email, "password": "secure-pass-123"
        })
        assert registered.status_code == 201
        token = registered.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        profile = client.get("/api/auth/me", headers=headers)
        assert profile.status_code == 200
        assert profile.json()["email"] == email

        order = client.post("/api/orders", headers=headers, json={
            "items": [{"product_id": 1, "quantity": 2}]
        })
        assert order.status_code == 201
        assert order.json()["total"] == 6980

        history = client.get("/api/orders", headers=headers)
        assert history.status_code == 200
        assert any(item["id"] == order.json()["id"] for item in history.json())

        login = client.post("/api/auth/login", json={
            "email": email, "password": "secure-pass-123"
        })
        assert login.status_code == 200


def test_orders_require_authentication():
    with TestClient(app) as client:
        response = client.get("/api/orders")
    assert response.status_code == 401


def test_duplicate_registration_is_rejected():
    with TestClient(app) as client:
        payload = {"name": "Another Buyer", "email": f"duplicate-{uuid4().hex}@example.com", "password": "secure-pass-123"}
        first = client.post("/api/auth/register", json=payload)
        second = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201
    assert second.status_code == 409



def test_admin_catalog_management(monkeypatch):
    admin_email = f"admin-{uuid4().hex}@example.com"
    monkeypatch.setenv("ADMIN_EMAILS", admin_email)
    with TestClient(app) as client:
        auth = client.post("/api/auth/register", json={
            "name": "Store Admin", "email": admin_email, "password": "secure-pass-123"
        })
        headers = {"Authorization": f"Bearer {auth.json()['access_token']}"}

        created = client.post("/api/admin/products", headers=headers, json={
            "name": "Admin product", "category": "Для дома", "price": 1500, "description": "Created in admin"
        })
        assert created.status_code == 201
        product_id = created.json()["id"]

        changed = client.patch(f"/api/admin/products/{product_id}", headers=headers, json={"price": 1750})
        assert changed.status_code == 200
        assert changed.json()["price"] == 1750

        orders = client.get("/api/admin/orders", headers=headers)
        assert orders.status_code == 200

        deleted = client.delete(f"/api/admin/products/{product_id}", headers=headers)
        assert deleted.status_code == 204


def test_regular_user_cannot_access_admin_routes(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "someone-else@example.com")
    with TestClient(app) as client:
        auth = client.post("/api/auth/register", json={
            "name": "Regular Buyer", "email": f"regular-{uuid4().hex}@example.com", "password": "secure-pass-123"
        })
        headers = {"Authorization": f"Bearer {auth.json()['access_token']}"}
        response = client.get("/api/admin/orders", headers=headers)
    assert response.status_code == 403


def test_customers_only_see_their_own_orders():
    with TestClient(app) as client:
        first_email = f"first-{uuid4().hex}@example.com"
        second_email = f"second-{uuid4().hex}@example.com"
        first = client.post("/api/auth/register", json={
            "name": "First Buyer", "email": first_email, "password": "secure-pass-123"
        })
        second = client.post("/api/auth/register", json={
            "name": "Second Buyer", "email": second_email, "password": "secure-pass-123"
        })
        first_headers = {"Authorization": f"Bearer {first.json()['access_token']}"}
        second_headers = {"Authorization": f"Bearer {second.json()['access_token']}"}
        created = client.post("/api/orders", headers=first_headers, json={
            "items": [{"product_id": 1, "quantity": 1}]
        })
        first_history = client.get("/api/orders", headers=first_headers)
        second_history = client.get("/api/orders", headers=second_headers)

    assert created.status_code == 201
    assert any(order["id"] == created.json()["id"] for order in first_history.json())
    assert second_history.status_code == 200
    assert second_history.json() == []


def test_invalid_bearer_token_is_rejected():
    with TestClient(app) as client:
        response = client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.token"})
    assert response.status_code == 401


def test_registration_rejects_malformed_email_and_blank_name():
    with TestClient(app) as client:
        malformed_email = client.post("/api/auth/register", json={
            "name": "Valid Name", "email": "not-an-email", "password": "secure-pass-123"
        })
        blank_name = client.post("/api/auth/register", json={
            "name": "  ", "email": f"blank-{uuid4().hex}@example.com", "password": "secure-pass-123"
        })
    assert malformed_email.status_code == 422
    assert blank_name.status_code == 422



def test_order_rejects_duplicate_product_lines():
    with TestClient(app) as client:
        email = f"duplicate-lines-{uuid4().hex}@example.com"
        auth = client.post("/api/auth/register", json={
            "name": "Buyer", "email": email, "password": "secure-pass-123"
        })
        headers = {"Authorization": f"Bearer {auth.json()['access_token']}"}
        response = client.post("/api/orders", headers=headers, json={
            "items": [
                {"product_id": 1, "quantity": 1},
                {"product_id": 1, "quantity": 2},
            ]
        })
        history = client.get("/api/orders", headers=headers)

    assert response.status_code == 422
    assert history.status_code == 200
    assert history.json() == []


def test_order_rejects_unknown_product_without_creating_order():
    with TestClient(app) as client:
        email = f"missing-product-{uuid4().hex}@example.com"
        auth = client.post("/api/auth/register", json={
            "name": "Buyer", "email": email, "password": "secure-pass-123"
        })
        headers = {"Authorization": f"Bearer {auth.json()['access_token']}"}
        response = client.post("/api/orders", headers=headers, json={
            "items": [{"product_id": 999999, "quantity": 1}]
        })
        history = client.get("/api/orders", headers=headers)

    assert response.status_code == 404
    assert history.status_code == 200
    assert history.json() == []


def test_order_keeps_product_snapshot_after_catalog_changes(monkeypatch):
    admin_email = f"snapshot-admin-{uuid4().hex}@example.com"
    buyer_email = f"snapshot-buyer-{uuid4().hex}@example.com"
    monkeypatch.setenv("ADMIN_EMAILS", admin_email)
    with TestClient(app) as client:
        admin = client.post("/api/auth/register", json={
            "name": "Store Admin", "email": admin_email, "password": "secure-pass-123"
        })
        buyer = client.post("/api/auth/register", json={
            "name": "Buyer", "email": buyer_email, "password": "secure-pass-123"
        })
        admin_headers = {"Authorization": f"Bearer {admin.json()['access_token']}"}
        buyer_headers = {"Authorization": f"Bearer {buyer.json()['access_token']}"}

        product = client.post("/api/admin/products", headers=admin_headers, json={
            "name": "Snapshot item", "category": "Для дома", "price": 1200, "description": "Original"
        })
        product_id = product.json()["id"]
        created = client.post("/api/orders", headers=buyer_headers, json={
            "items": [{"product_id": product_id, "quantity": 2}]
        })
        changed = client.patch(f"/api/admin/products/{product_id}", headers=admin_headers, json={
            "price": 2400, "name": "Renamed item"
        })
        history = client.get("/api/orders", headers=buyer_headers)
        deleted = client.delete(f"/api/admin/products/{product_id}", headers=admin_headers)

    assert created.status_code == 201
    assert created.json()["total"] == 2400
    assert changed.status_code == 200
    assert deleted.status_code == 204
    saved_order = next(order for order in history.json() if order["id"] == created.json()["id"])
    assert saved_order["total"] == 2400
    assert saved_order["items"][0]["product_name"] == "Snapshot item"
    assert saved_order["items"][0]["unit_price"] == 1200

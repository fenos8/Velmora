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
        email = "velmora-test@example.com"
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
        payload = {"name": "Another Buyer", "email": "duplicate@example.com", "password": "secure-pass-123"}
        first = client.post("/api/auth/register", json=payload)
        second = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201
    assert second.status_code == 409

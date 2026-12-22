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

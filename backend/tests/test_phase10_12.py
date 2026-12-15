from fastapi.testclient import TestClient
from app.main import app

def test_protected():
    client = TestClient(app)
    assert client.get("/api/v1/notifications").status_code == 401
    assert client.get("/api/v1/orders/abc/invoice").status_code == 401

from fastapi.testclient import TestClient
from app.api.routes.orders import flow
from app.main import app

def test_needs_token():
    assert TestClient(app).get("/api/v1/orders").status_code == 401

def test_maggam_is_skipped():
    assert "MAGGAM_PENDING" in flow(True)
    assert "MAGGAM_PENDING" not in flow(False)

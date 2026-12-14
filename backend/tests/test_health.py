from fastapi.testclient import TestClient
from app.database import mongo
from app.main import app

def test_ok(monkeypatch):
    async def ok(): return None
    monkeypatch.setattr(mongo, "ping", ok)
    assert TestClient(app).get("/api/v1/health").status_code == 200

def test_database_down(monkeypatch):
    async def fail(): raise ConnectionError
    monkeypatch.setattr(mongo, "ping", fail)
    assert TestClient(app).get("/api/v1/health").status_code == 503

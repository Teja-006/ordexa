from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_me_needs_token():
    assert client.get("/api/v1/auth/me").status_code == 401

def test_login_validates_input():
    assert client.post("/api/v1/auth/login", json={"username": ""}).status_code == 422

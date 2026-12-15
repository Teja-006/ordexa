import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from app.main import app
from app.schemas.customer import CustomerIn

def test_needs_token():
    assert TestClient(app).get("/api/v1/customers").status_code == 401

def test_phone_cleaning():
    assert CustomerIn(name=" Asha ", phone="98765 43210").phone == "9876543210"
    with pytest.raises(ValidationError):
        CustomerIn(name="Asha", phone="abc")

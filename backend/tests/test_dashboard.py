from datetime import date
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.dashboard import period_range

def test_needs_token():
    assert TestClient(app).get("/api/v1/dashboard").status_code == 401

def test_periods():
    today = date(2026, 12, 16)  # Wednesday
    assert period_range("week", today, None, None) == (date(2026, 12, 14), today)
    assert period_range("month", today, None, None) == (date(2026, 12, 1), today)
    with pytest.raises(ValueError):
        period_range("custom", today, today, date(2026, 12, 1))


import inspect
import json

import pytest
from fastapi.testclient import TestClient

from app.api.routes import scans
from app.main import app
from app.services import ocr


GOOD = {
    "customer_name": "Vanshi",
    "phone": "9876543210",
    "items": [
        {
            "quantity": 1,
            "description": "Kurta",
            "amount": 2200,
            "measurements": [
                {"label": "Chest", "value": "38"}
            ],
        }
    ],
    "unassigned_measurements": [
        {"label": "Hip", "value": "40"}
    ],
    "total": 2200,
    "conflicts": ["Total differs"],
    "uncertain_fields": ["items.0.amount"],
}


def fake(raw):
    async def request(parts):
        return {
            "candidates": [
                {
                    "content": {
                        "parts": [
                            {"text": raw}
                        ]
                    }
                }
            ]
        }

    return request


@pytest.mark.asyncio
async def test_labels_are_preserved(monkeypatch):
    monkeypatch.setattr(
        ocr,
        "_gemini_request",
        fake(json.dumps(GOOD)),
    )

    result = await ocr.structure("receipt", "sheet")

    assert result.items[0].measurements[0].label == "Chest"
    assert result.unassigned_measurements[0].label == "Hip"
    assert result.conflicts
    assert result.uncertain_fields


@pytest.mark.asyncio
async def test_missing_fields_stay_empty(monkeypatch):
    monkeypatch.setattr(
        ocr,
        "_gemini_request",
        fake('{"items": []}'),
    )

    result = await ocr.structure("receipt", "")

    assert result.phone == ""
    assert result.total is None
    assert result.address == ""
    assert result.items == []


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "raw",
    [
        "not json",
        '{"items": "oops"}',
    ],
)
async def test_bad_output_is_an_error(monkeypatch, raw):
    monkeypatch.setattr(
        ocr,
        "_gemini_request",
        fake(raw),
    )

    with pytest.raises(ocr.OcrError):
        await ocr.structure("receipt", "sheet")


def test_scan_route_never_writes_to_the_database():
    source = inspect.getsource(scans)

    assert not any(
        word in source
        for word in ("insert", "update", "save", "open(")
    )


def test_needs_token():
    response = TestClient(app).post(
        "/api/v1/scans/process",
        json={},
    )

    assert response.status_code == 401

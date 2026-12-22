import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.main import app

client = TestClient(app)


def test_health_endpoint_returns_ok() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200

    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["demo_mode"] is True
    assert payload["swiggy_mcp_enabled"] is False


def test_settings_reject_wildcard_cors() -> None:
    with pytest.raises(ValidationError):
        Settings(cors_origins="*")
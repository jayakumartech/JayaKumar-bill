from fastapi.testclient import TestClient

from app import main
from app.config import Settings

client = TestClient(main.app)


def test_liveness_is_ok():
    response = client.get("/health/live")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_readiness_fails_closed_without_database(monkeypatch):
    monkeypatch.setattr(main, "settings", Settings(database_url=""))
    response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["reason"] == "database_not_configured"


def test_readiness_reports_unreachable_database(monkeypatch):
    monkeypatch.setattr(main, "settings", Settings(database_url="postgresql://invalid"))
    monkeypatch.setattr(main, "database_is_reachable", lambda: False)
    response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["reason"] == "database_unreachable"


def test_readiness_stays_closed_until_auth_is_implemented(monkeypatch):
    monkeypatch.setattr(main, "settings", Settings(database_url="postgresql://test", auth_jwks_url="https://auth.example.test/.well-known/jwks.json", auth_issuer="https://auth.example.test/", auth_audience="jayakumar-bill"))
    monkeypatch.setattr(main, "database_is_reachable", lambda: True)
    response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["reason"] == "authentication_probe_not_implemented"


def test_api_version_endpoint():
    response = client.get("/api/v1")
    assert response.status_code == 200
    assert response.json()["version"] == "v1"


def test_request_id_is_returned():
    response = client.get("/health/live", headers={"x-request-id": "mobile-test-123"})
    assert response.headers["x-request-id"] == "mobile-test-123"

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_liveness_is_ok():
    response = client.get("/health/live")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_readiness_fails_closed_without_infrastructure():
    response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["status"] == "not_ready"


def test_api_version_endpoint():
    response = client.get("/api/v1")
    assert response.status_code == 200
    assert response.json()["version"] == "v1"


def test_request_id_is_returned():
    response = client.get("/health/live", headers={"x-request-id": "mobile-test-123"})
    assert response.headers["x-request-id"] == "mobile-test-123"

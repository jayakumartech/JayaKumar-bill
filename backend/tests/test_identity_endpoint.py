from fastapi.testclient import TestClient

from app import main
from app.auth import require_authenticated_user

client = TestClient(main.app)


def teardown_function():
    main.app.dependency_overrides.clear()


def test_identity_endpoint_requires_authentication():
    response = client.get("/api/v1/me")
    assert response.status_code == 503
    assert response.json()["detail"] == "authentication_not_configured"


def test_identity_endpoint_returns_only_verified_identity_fields():
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "sub": "user-123",
        "iss": "https://issuer.example/",
        "email": "private@example.com",
        "role": "owner",
    }

    response = client.get("/api/v1/me")

    assert response.status_code == 200
    assert response.json() == {
        "subject": "user-123",
        "issuer": "https://issuer.example/",
    }

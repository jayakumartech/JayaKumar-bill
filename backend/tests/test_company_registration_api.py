from fastapi.testclient import TestClient

from app import main
from app.auth import require_authenticated_user


def test_company_registration_endpoint_uses_only_verified_identity(monkeypatch):
    calls = []

    def provision(**kwargs):
        calls.append(("provision", kwargs))
        return type("Identity", (), {"user_id": "internal-user", "created": True})()

    def register(payload, **kwargs):
        calls.append(("register", kwargs, payload.company_name))
        return type("Result", (), {
            "company_id": "company-1",
            "membership_id": "membership-1",
            "branch_id": "branch-1",
            "company_status": "pending",
        })()

    monkeypatch.setattr(main.identity_provisioning, "provision_verified_identity", provision)
    monkeypatch.setattr(main.company_registration, "register_company", register)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss": "https://trusted.example/",
        "sub": "verified-subject",
    }
    try:
        response = TestClient(main.app).post("/api/v1/companies/register", json={
            "company_name": "Sri Devi Metals & Furniture",
            "first_branch_name": "Kallakurichi",
        })
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)

    assert response.status_code == 201
    assert response.json() == {
        "company_id": "company-1",
        "membership_id": "membership-1",
        "branch_id": "branch-1",
        "company_status": "pending",
    }
    assert calls == [
        ("provision", {"issuer": "https://trusted.example/", "subject": "verified-subject"}),
        ("register", {"issuer": "https://trusted.example/", "subject": "verified-subject"},
         "Sri Devi Metals & Furniture"),
    ]


def test_company_registration_endpoint_rejects_invalid_payload(monkeypatch):
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss": "https://trusted.example/",
        "sub": "verified-subject",
    }
    try:
        response = TestClient(main.app).post("/api/v1/companies/register", json={
            "company_name": "",
            "first_branch_name": "Kallakurichi",
            "unexpected_role": "owner",
        })
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)

    assert response.status_code == 422


def test_company_registration_endpoint_requires_authentication():
    response = TestClient(main.app).post("/api/v1/companies/register", json={
        "company_name": "Sri Devi Metals & Furniture",
        "first_branch_name": "Kallakurichi",
    })
    assert response.status_code in (401, 503)

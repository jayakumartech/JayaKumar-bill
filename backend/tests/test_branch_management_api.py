from fastapi.testclient import TestClient

from app import main
from app.auth import require_authenticated_user


def auth():
    return {"iss": "https://trusted.example/", "sub": "verified-subject"}


def test_create_branch_endpoint_uses_verified_identity_and_body(monkeypatch):
    calls = []
    def create(**kwargs):
        calls.append(kwargs)
        return type("Result", (), {
            "branch_id": "branch-2", "company_id": "company-1",
            "branch_code": "WH", "branch_name": "Warehouse", "status": "active",
        })()
    monkeypatch.setattr(main.branch_management, "create_branch", create)
    main.app.dependency_overrides[require_authenticated_user] = auth
    try:
        response = TestClient(main.app).post(
            "/api/v1/companies/company-1/branches",
            json={"branch_code": "WH", "branch_name": "Warehouse"},
        )
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 201
    assert response.json()["branch_id"] == "branch-2"
    assert calls == [{
        "company_id": "company-1", "issuer": "https://trusted.example/",
        "subject": "verified-subject", "branch_code": "WH",
        "branch_name": "Warehouse",
    }]


def test_create_branch_rejects_unknown_fields(monkeypatch):
    main.app.dependency_overrides[require_authenticated_user] = auth
    try:
        response = TestClient(main.app).post(
            "/api/v1/companies/company-1/branches",
            json={"branch_code": "WH", "branch_name": "Warehouse", "role": "owner"},
        )
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 422


def test_create_branch_maps_non_admin_to_forbidden(monkeypatch):
    def denied(**kwargs):
        raise main.branch_management.BranchManagementDenied()
    monkeypatch.setattr(main.branch_management, "create_branch", denied)
    main.app.dependency_overrides[require_authenticated_user] = auth
    try:
        response = TestClient(main.app).post(
            "/api/v1/companies/company-1/branches",
            json={"branch_code": "WH", "branch_name": "Warehouse"},
        )
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 403


def test_deactivate_branch_endpoint_returns_conflict_for_last_branch(monkeypatch):
    def deactivate(**kwargs):
        raise main.branch_management.LastActiveBranch()
    monkeypatch.setattr(main.branch_management, "deactivate_branch", deactivate)
    main.app.dependency_overrides[require_authenticated_user] = auth
    try:
        response = TestClient(main.app).post(
            "/api/v1/companies/company-1/branches/branch-1/deactivate"
        )
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 409


def test_deactivate_branch_requires_authentication():
    response = TestClient(main.app).post(
        "/api/v1/companies/company-1/branches/branch-1/deactivate"
    )
    assert response.status_code in (401, 503)


def test_create_branch_maps_duplicate_code_to_conflict(monkeypatch):
    def conflict(**kwargs):
        raise main.branch_management.BranchConflict("branch_code_already_exists")
    monkeypatch.setattr(main.branch_management, "create_branch", conflict)
    main.app.dependency_overrides[require_authenticated_user] = auth
    try:
        response = TestClient(main.app).post(
            "/api/v1/companies/company-1/branches",
            json={"branch_code": "MAIN", "branch_name": "Main Branch"},
        )
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 409

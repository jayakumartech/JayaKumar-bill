from fastapi.testclient import TestClient

from app import main
from app.auth import require_authenticated_user
from app.authorization import AccessContext, BusinessRole
from app.db_authorization import LoadedAccess


def test_company_access_endpoint_uses_database_membership(monkeypatch):
    calls = []
    context = AccessContext(
        user_id="internal-user", company_id="company-1",
        role=BusinessRole.BILLING_STAFF,
        assigned_branch_ids=frozenset({"branch-a"}),
    )

    def load(**kwargs):
        calls.append(kwargs)
        return LoadedAccess(context=context, active_branch_ids=("branch-a",))

    monkeypatch.setattr(main.db_authorization, "load_access_context", load)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss": "https://trusted.example/", "sub": "verified-subject",
    }
    try:
        response = TestClient(main.app).get("/api/v1/companies/company-1/access")
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)

    assert response.status_code == 200
    body = response.json()
    assert body["role"] == "billing_staff"
    assert body["branch_scope"] == "assigned_branches"
    assert body["assigned_branch_ids"] == ["branch-a"]
    assert "sales:create" in body["permissions"]
    assert "accounting:post" not in body["permissions"]
    assert calls == [{
        "issuer": "https://trusted.example/",
        "subject": "verified-subject", "company_id": "company-1",
    }]


def test_company_access_owner_gets_company_wide_scope(monkeypatch):
    context = AccessContext(
        user_id="owner", company_id="company-1",
        role=BusinessRole.OWNER, assigned_branch_ids=frozenset(),
    )
    monkeypatch.setattr(main.db_authorization, "load_access_context",
                        lambda **kwargs: LoadedAccess(context, ()))
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss": "issuer", "sub": "subject",
    }
    try:
        response = TestClient(main.app).get("/api/v1/companies/company-1/access")
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 200
    assert response.json()["branch_scope"] == "company_wide"


def test_company_access_denies_missing_membership(monkeypatch):
    def missing(**kwargs):
        raise main.db_authorization.AccessContextNotFound()
    monkeypatch.setattr(main.db_authorization, "load_access_context", missing)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss": "issuer", "sub": "subject",
    }
    try:
        response = TestClient(main.app).get("/api/v1/companies/company-1/access")
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 403


def test_company_access_requires_authentication():
    response = TestClient(main.app).get("/api/v1/companies/company-1/access")
    assert response.status_code in (401, 503)

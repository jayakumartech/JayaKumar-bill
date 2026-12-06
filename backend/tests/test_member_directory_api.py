from fastapi.testclient import TestClient

from app import main
from app.auth import require_authenticated_user


def auth():
    return {"iss": "https://trusted.example/", "sub": "verified-subject"}


def test_members_endpoint_returns_server_resolved_members(monkeypatch):
    captured = {}
    def listing(**kwargs):
        captured.update(kwargs)
        return (main.member_directory.CompanyMember(
            membership_id="membership-1", user_id="user-2", display_name="Staff",
            role="billing_staff", status="active", assigned_branch_ids=("branch-1",),
        ),)
    monkeypatch.setattr(main.member_directory, "list_members", listing)
    main.app.dependency_overrides[require_authenticated_user] = auth
    try:
        response = TestClient(main.app).get("/api/v1/companies/company-1/members")
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 200
    assert response.json()["members"][0]["assigned_branch_ids"] == ["branch-1"]
    assert captured == {"company_id": "company-1", "issuer": "https://trusted.example/", "subject": "verified-subject"}


def test_members_endpoint_denies_non_admin(monkeypatch):
    def denied(**kwargs):
        raise main.member_directory.MemberDirectoryDenied()
    monkeypatch.setattr(main.member_directory, "list_members", denied)
    main.app.dependency_overrides[require_authenticated_user] = auth
    try:
        response = TestClient(main.app).get("/api/v1/companies/company-1/members")
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 403


def test_members_endpoint_requires_authentication():
    response = TestClient(main.app).get("/api/v1/companies/company-1/members")
    assert response.status_code in (401, 503)

from datetime import datetime, timezone
from fastapi.testclient import TestClient

from app import main
from app.auth import require_authenticated_user


def test_invitation_directory_uses_verified_identity_and_returns_branches(monkeypatch):
    captured = {}
    class Item:
        invitation_id = "invite-1"
        email = "staff@example.com"
        role = "billing_staff"
        status = "pending"
        expires_at = "2026-12-14T00:00:00+00:00"
        created_at = "2026-12-07T00:00:00+00:00"
        branch_ids = ("branch-1", "branch-2")
    def listing(**kwargs):
        captured.update(kwargs)
        return [Item()]
    monkeypatch.setattr(main.invitation_directory, "list_invitations", listing)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss": "https://id.example/", "sub": "admin-sub"
    }
    try:
        response = TestClient(main.app).get("/api/v1/companies/c-1/invitations")
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 200
    assert response.json()["invitations"][0]["branch_ids"] == ["branch-1", "branch-2"]
    assert captured == {"company_id": "c-1", "issuer": "https://id.example/", "subject": "admin-sub"}


def test_invitation_directory_maps_forbidden(monkeypatch):
    def listing(**kwargs):
        raise main.invitation_directory.InvitationDirectoryDenied()
    monkeypatch.setattr(main.invitation_directory, "list_invitations", listing)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss": "https://id.example/", "sub": "staff-sub"
    }
    try:
        response = TestClient(main.app).get("/api/v1/companies/c-1/invitations")
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 403


def test_invitation_directory_requires_authentication():
    response = TestClient(main.app).get("/api/v1/companies/c-1/invitations")
    assert response.status_code in (401, 503)

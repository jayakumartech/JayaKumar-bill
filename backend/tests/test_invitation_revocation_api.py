from fastapi.testclient import TestClient

from app import main
from app.auth import require_authenticated_user


def test_invitation_revoke_uses_verified_actor_and_company_path(monkeypatch):
    captured = {}

    class Result:
        invitation_id = "invite-1"
        company_id = "c-1"
        email = "staff@example.com"
        role = "billing_staff"
        status = "revoked"

    def revoke(**kwargs):
        captured.update(kwargs)
        return Result()

    monkeypatch.setattr(main.invitation_revocation, "revoke_invitation", revoke)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss": "https://id.example/", "sub": "owner-sub"
    }
    try:
        response = TestClient(main.app).post(
            "/api/v1/companies/c-1/invitations/invite-1/revoke"
        )
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)

    assert response.status_code == 200
    assert response.json()["status"] == "revoked"
    assert captured == {
        "company_id": "c-1", "invitation_id": "invite-1",
        "issuer": "https://id.example/", "subject": "owner-sub",
    }


def test_invitation_revoke_maps_forbidden(monkeypatch):
    def revoke(**kwargs):
        raise main.invitation_revocation.InvitationRevocationDenied()

    monkeypatch.setattr(main.invitation_revocation, "revoke_invitation", revoke)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss": "https://id.example/", "sub": "staff-sub"
    }
    try:
        response = TestClient(main.app).post(
            "/api/v1/companies/c-1/invitations/invite-1/revoke"
        )
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)

    assert response.status_code == 403


def test_invitation_revoke_maps_already_used_or_expired(monkeypatch):
    def revoke(**kwargs):
        raise main.invitation_revocation.InvitationRevocationConflict()

    monkeypatch.setattr(main.invitation_revocation, "revoke_invitation", revoke)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss": "https://id.example/", "sub": "owner-sub"
    }
    try:
        response = TestClient(main.app).post(
            "/api/v1/companies/c-1/invitations/invite-1/revoke"
        )
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)

    assert response.status_code == 409
    assert response.json()["detail"] == "invitation_not_pending_or_expired"


def test_invitation_revoke_requires_authentication():
    response = TestClient(main.app).post(
        "/api/v1/companies/c-1/invitations/invite-1/revoke"
    )
    assert response.status_code in (401, 503)

from fastapi.testclient import TestClient
from app import main
from app.auth import require_authenticated_user

def test_invitation_endpoint_uses_verified_identity(monkeypatch):
    captured = {}
    class Result:
        invitation_id="invite-1"; company_id="c-1"; email="staff@example.com"
        role="billing_staff"; expires_at="2026-12-14T00:00:00+00:00"; token="one-time-token"
    def create(**kwargs):
        captured.update(kwargs)
        return Result()
    monkeypatch.setattr(main.member_invitations, "create_invitation", create)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {"iss":"https://id.example/","sub":"verified"}
    try:
        response=TestClient(main.app).post("/api/v1/companies/c-1/invitations",
            json={"email":"staff@example.com","role":"billing_staff","branch_ids":["b-1"]})
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user,None)
    assert response.status_code == 201
    assert response.json()["invitation_token"] == "one-time-token"
    assert captured["issuer"] == "https://id.example/"
    assert captured["subject"] == "verified"

def test_invitation_endpoint_rejects_client_supplied_actor():
    main.app.dependency_overrides[require_authenticated_user] = lambda: {"iss":"https://id.example/","sub":"verified"}
    try:
        response=TestClient(main.app).post("/api/v1/companies/c-1/invitations",
            json={"email":"staff@example.com","role":"billing_staff","branch_ids":["b-1"],"invited_by":"fake"})
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user,None)
    assert response.status_code == 422

def test_invitation_requires_authentication():
    response=TestClient(main.app).post("/api/v1/companies/c-1/invitations",
        json={"email":"staff@example.com","role":"billing_staff","branch_ids":["b-1"]})
    assert response.status_code in (401,503)

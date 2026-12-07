from fastapi.testclient import TestClient
from app import main
from app.auth import require_authenticated_user

def test_invitation_accept_requires_verified_email():
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss":"https://id.example/","sub":"verified","email":"staff@example.com","email_verified":False}
    try:
        response=TestClient(main.app).post("/api/v1/invitations/accept",
            json={"invitation_token":"a-secure-token-value-long-enough"})
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user,None)
    assert response.status_code == 403
    assert response.json()["detail"] == "verified_email_required"

def test_invitation_accept_uses_only_verified_claims(monkeypatch):
    captured={}
    class Result:
        company_id="c-1"; membership_id="m-1"; role="billing_staff"
        assigned_branch_ids=("b-1",)
    def accept(**kwargs):
        captured.update(kwargs)
        return Result()
    monkeypatch.setattr(main.invitation_acceptance,"accept_invitation",accept)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss":"https://id.example/","sub":"verified","email":"staff@example.com","email_verified":True}
    try:
        response=TestClient(main.app).post("/api/v1/invitations/accept",
            json={"invitation_token":"a-secure-token-value-long-enough"})
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user,None)
    assert response.status_code == 200
    assert response.json()["membership_id"] == "m-1"
    assert captured["verified_email"] == "staff@example.com"
    assert captured["issuer"] == "https://id.example/"
    assert captured["subject"] == "verified"

def test_invitation_accept_rejects_client_email_or_identity():
    main.app.dependency_overrides[require_authenticated_user] = lambda: {
        "iss":"https://id.example/","sub":"verified","email":"staff@example.com","email_verified":True}
    try:
        response=TestClient(main.app).post("/api/v1/invitations/accept",
            json={"invitation_token":"a-secure-token-value-long-enough","email":"attacker@example.com","user_id":"fake"})
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user,None)
    assert response.status_code == 422

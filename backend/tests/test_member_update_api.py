from fastapi.testclient import TestClient
from app import main
from app.auth import require_authenticated_user

def test_member_update_endpoint_uses_verified_identity_and_payload(monkeypatch):
    captured = {}
    def update(**kwargs):
        captured.update(kwargs)
        return {"membership_id":"m-1","role":"manager","assigned_branch_ids":["b-1"]}
    monkeypatch.setattr(main.member_updates, "update_member", update)
    main.app.dependency_overrides[require_authenticated_user] = lambda: {"iss":"https://id.example/","sub":"verified"}
    try:
        response = TestClient(main.app).patch("/api/v1/companies/c-1/members/m-1",
            json={"role":"manager","branch_ids":["b-1"]})
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 200
    assert captured == {"company_id":"c-1","membership_id":"m-1",
        "issuer":"https://id.example/","subject":"verified",
        "new_role":"manager","branch_ids":["b-1"]}

def test_member_update_rejects_unknown_fields():
    main.app.dependency_overrides[require_authenticated_user] = lambda: {"iss":"https://id.example/","sub":"verified"}
    try:
        response = TestClient(main.app).patch("/api/v1/companies/c-1/members/m-1",
            json={"role":"manager","branch_ids":["b-1"],"user_id":"attacker"})
    finally:
        main.app.dependency_overrides.pop(require_authenticated_user, None)
    assert response.status_code == 422

def test_member_update_requires_authentication():
    response = TestClient(main.app).patch("/api/v1/companies/c-1/members/m-1",
        json={"role":"manager","branch_ids":["b-1"]})
    assert response.status_code in (401, 503)

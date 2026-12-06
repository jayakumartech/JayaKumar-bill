from contextlib import contextmanager
from types import SimpleNamespace

import pytest

from app import company_approval as service
from app.company_approval import (
    CompanyNotFound,
    CompanyNotPending,
    PlatformAdminRequired,
    SelfApprovalDenied,
    decide_company,
)


class FakeCursor:
    def __init__(self, rows):
        self.rows = iter(rows)
        self.calls = []

    def execute(self, query, params=None):
        self.calls.append((" ".join(query.split()), params))

    def fetchone(self):
        return next(self.rows)


class FakeConnection:
    def __init__(self, rows):
        self.cursor_instance = FakeCursor(rows)
        self.committed = False
        self.rolled_back = False

    @contextmanager
    def cursor(self):
        yield self.cursor_instance

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        self.rolled_back = exc_type is not None
        self.committed = exc_type is None
        return False


def connector(connection):
    return lambda *args, **kwargs: connection


@pytest.mark.parametrize(("decision", "new_status"), [("approve", "active"), ("reject", "suspended")])
def test_admin_decision_updates_pending_company_and_writes_audit_atomically(monkeypatch, decision, new_status):
    connection = FakeConnection([
        ("admin-user",), ("pending",), (False,), ("company-1",), ("company-approval-event",),
    ])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))

    result = decide_company(
        "company-1", issuer="https://issuer.example/", subject="admin-sub",
        decision=decision, reason="Documents reviewed" if decision == "reject" else None,
        connect=connector(connection),
    )

    assert result.company_id == "company-1"
    assert result.previous_status == "pending"
    assert result.new_status == new_status
    assert result.decision == decision
    assert connection.committed is True
    assert len(connection.cursor_instance.calls) == 5
    update_call = connection.cursor_instance.calls[3]
    assert "UPDATE companies" in update_call[0]
    assert update_call[1] == (new_status, "company-1")
    audit_call = connection.cursor_instance.calls[-1]
    assert "INSERT INTO company_approval_events" in audit_call[0]
    assert audit_call[1][2:5] == (decision, "pending", new_status)


def test_non_admin_is_rejected(monkeypatch):
    connection = FakeConnection([None])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))
    with pytest.raises(PlatformAdminRequired):
        decide_company("company-1", issuer="iss", subject="sub", decision="approve",
                       connect=connector(connection))
    assert connection.rolled_back is True


def test_missing_company_is_rejected(monkeypatch):
    connection = FakeConnection([("admin-user",), None])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))
    with pytest.raises(CompanyNotFound):
        decide_company("missing", issuer="iss", subject="sub", decision="approve",
                       connect=connector(connection))
    assert connection.rolled_back is True


def test_already_reviewed_company_is_rejected(monkeypatch):
    connection = FakeConnection([("admin-user",), ("active",)])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))
    with pytest.raises(CompanyNotPending):
        decide_company("company-1", issuer="iss", subject="sub", decision="approve",
                       connect=connector(connection))
    assert connection.rolled_back is True


def test_company_owner_cannot_review_own_company(monkeypatch):
    connection = FakeConnection([("owner-user",), ("pending",), (True,)])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))
    with pytest.raises(SelfApprovalDenied):
        decide_company("company-1", issuer="iss", subject="sub", decision="approve",
                       connect=connector(connection))
    assert connection.rolled_back is True


def test_rejection_requires_reason():
    with pytest.raises(ValueError, match="rejection_reason_required"):
        decide_company("company-1", issuer="iss", subject="sub", decision="reject",
                       connect=lambda: None)


def test_invalid_decision_is_rejected():
    with pytest.raises(ValueError, match="invalid_approval_decision"):
        decide_company("company-1", issuer="iss", subject="sub", decision="delete",
                       connect=lambda: None)


def test_approval_fails_without_database(monkeypatch):
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url=""))
    with pytest.raises(service.ApprovalNotConfigured):
        decide_company("company-1", issuer="iss", subject="sub", decision="approve")

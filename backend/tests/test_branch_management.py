from contextlib import contextmanager
from types import SimpleNamespace

import pytest

from app import branch_management as service


class Cursor:
    def __init__(self, rows):
        self.rows = iter(rows)
        self.calls = []

    def execute(self, query, params=None):
        self.calls.append((" ".join(query.split()), params))

    def fetchone(self):
        return next(self.rows)


class Connection:
    def __init__(self, rows):
        self.cursor_obj = Cursor(rows)
        self.committed = False
        self.rolled_back = False

    @contextmanager
    def cursor(self):
        yield self.cursor_obj

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        self.rolled_back = exc_type is not None
        self.committed = exc_type is None
        return False


def connector(connection):
    def connect(*args, **kwargs):
        return connection
    return connect


def setup(monkeypatch):
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))


def test_owner_creates_branch_and_audit_event_atomically(monkeypatch):
    setup(monkeypatch)
    db = Connection([("owner-id", "owner"), ("branch-id", "KAL-02", "Warehouse", "active")])
    result = service.create_branch(
        company_id="company-id", issuer="issuer", subject="subject",
        branch_code="KAL-02", branch_name="Warehouse", connect=connector(db),
    )
    assert result.branch_id == "branch-id"
    assert result.status == "active"
    assert db.committed is True
    assert len(db.cursor_obj.calls) == 3
    assert db.cursor_obj.calls[-1][1] == ("company-id", "branch-id", "owner-id")


def test_admin_can_create_branch(monkeypatch):
    setup(monkeypatch)
    db = Connection([("admin-id", "admin"), ("branch-id", "B2", "Branch 2", "active")])
    result = service.create_branch(
        company_id="company-id", issuer="issuer", subject="subject",
        branch_code="B2", branch_name="Branch 2", connect=connector(db),
    )
    assert result.status == "active"


def test_manager_cannot_create_branch(monkeypatch):
    setup(monkeypatch)
    db = Connection([("manager-id", "manager")])
    with pytest.raises(service.BranchManagementDenied):
        service.create_branch(
            company_id="company-id", issuer="issuer", subject="subject",
            branch_code="B2", branch_name="Branch 2", connect=connector(db),
        )
    assert db.rolled_back is True
    assert len(db.cursor_obj.calls) == 1


def test_deactivate_branch_writes_audit_and_updates_status(monkeypatch):
    setup(monkeypatch)
    db = Connection([
        ("owner-id", "owner"),
        ("branch-id", "B2", "Branch 2", "active"),
        (2,),
        ("branch-id",),
        None,
    ])
    result = service.deactivate_branch(
        company_id="company-id", branch_id="branch-id",
        issuer="issuer", subject="subject", connect=connector(db),
    )
    assert result.status == "inactive"
    assert db.committed is True
    assert len(db.cursor_obj.calls) == 5


def test_cannot_deactivate_last_active_branch(monkeypatch):
    setup(monkeypatch)
    db = Connection([
        ("owner-id", "owner"),
        ("branch-id", "MAIN", "Main", "active"),
        (1,),
    ])
    with pytest.raises(service.LastActiveBranch):
        service.deactivate_branch(
            company_id="company-id", branch_id="branch-id",
            issuer="issuer", subject="subject", connect=connector(db),
        )
    assert db.rolled_back is True
    assert len(db.cursor_obj.calls) == 3


def test_unknown_branch_is_not_found(monkeypatch):
    setup(monkeypatch)
    db = Connection([("owner-id", "owner"), None])
    with pytest.raises(service.BranchNotFound):
        service.deactivate_branch(
            company_id="company-id", branch_id="missing",
            issuer="issuer", subject="subject", connect=connector(db),
        )


def test_branch_management_requires_verified_identity():
    with pytest.raises(service.BranchManagementDenied):
        service.create_branch(company_id="company", issuer=" ", subject="x",
                              branch_code="B", branch_name="Branch",
                              connect=lambda: None)


def test_branch_code_and_name_must_not_be_blank(monkeypatch):
    setup(monkeypatch)
    with pytest.raises(ValueError, match="branch_code_and_name_required"):
        service.create_branch(company_id="company", issuer="issuer", subject="subject",
                              branch_code=" ", branch_name="Branch", connect=lambda: None)

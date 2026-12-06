from contextlib import contextmanager
from uuid import uuid4

import pytest

from app.db_authorization import (
    AccessContextNotFound, load_access_context,
)
from app.authorization import BusinessRole


class Cursor:
    def __init__(self, rows):
        self.rows = rows
        self.executed = None

    def execute(self, query, params):
        self.executed = (query, params)

    def fetchall(self):
        return self.rows


class Connection:
    def __init__(self, rows):
        self.cursor_obj = Cursor(rows)

    @contextmanager
    def cursor(self):
        yield self.cursor_obj


def connector_for(rows):
    connection = Connection(rows)
    @contextmanager
    def connect(*args, **kwargs):
        yield connection
    return connect, connection


def test_loads_active_owner_from_verified_identity_and_company():
    user, company = str(uuid4()), str(uuid4())
    connect, db = connector_for([(user, company, "owner", "active", "")])
    loaded = load_access_context(
        issuer="https://issuer.example", subject="sub-1",
        company_id=company, connect=connect,
    )
    assert loaded.context.user_id == user
    assert loaded.context.company_id == company
    assert loaded.context.role is BusinessRole.OWNER
    assert loaded.context.assigned_branch_ids == frozenset()
    assert db.cursor_obj.executed[1] == ("https://issuer.example", "sub-1", company)


def test_loads_only_active_assigned_branches_for_non_owner():
    user, company = str(uuid4()), str(uuid4())
    connect, _ = connector_for([
        (user, company, "billing_staff", "active", "branch-a"),
        (user, company, "billing_staff", "active", "branch-b"),
    ])
    loaded = load_access_context(
        issuer="issuer", subject="subject", company_id=company, connect=connect,
    )
    assert loaded.active_branch_ids == ("branch-a", "branch-b")
    assert loaded.context.assigned_branch_ids == frozenset({"branch-a", "branch-b"})


def test_missing_membership_fails_closed():
    connect, _ = connector_for([])
    with pytest.raises(AccessContextNotFound, match="active_company_membership_required"):
        load_access_context(issuer="issuer", subject="subject",
                            company_id="company", connect=connect)


def test_unknown_role_fails_closed():
    connect, _ = connector_for([("user", "company", "superuser", "active", "")])
    with pytest.raises(AccessContextNotFound, match="unsupported_membership_role"):
        load_access_context(issuer="issuer", subject="subject",
                            company_id="company", connect=connect)


def test_inconsistent_membership_rows_fail_closed():
    connect, _ = connector_for([
        ("user", "company", "manager", "active", "branch-a"),
        ("user", "company", "admin", "active", "branch-b"),
    ])
    with pytest.raises(AccessContextNotFound, match="ambiguous_membership_context"):
        load_access_context(issuer="issuer", subject="subject",
                            company_id="company", connect=connect)

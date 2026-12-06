from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from app import company_registration as service
from app.company_registration import IdentityNotProvisioned, register_company
from app.schemas.company import CompanyRegistrationInput


PAYLOAD = CompanyRegistrationInput(
    company_name="Sri Devi Metals & Furniture",
    first_branch_name="Kallakurichi",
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


def fake_connect(connection):
    def connect(*args, **kwargs):
        return connection
    return connect


def test_registration_creates_company_owner_and_first_branch_in_one_transaction(monkeypatch):
    connection = FakeConnection([
        ("user-1",), ("company-1", "pending"), ("membership-1",), ("branch-1",),
    ])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))

    result = register_company(
        PAYLOAD, issuer="https://issuer.example/", subject="subject-1",
        connect=fake_connect(connection),
    )

    assert result.company_id == "company-1"
    assert result.membership_id == "membership-1"
    assert result.branch_id == "branch-1"
    assert result.company_status == "pending"
    assert connection.committed is True
    assert connection.rolled_back is False
    assert len(connection.cursor_instance.calls) == 4
    assert connection.cursor_instance.calls[1][1] == (PAYLOAD.company_name, None)
    assert connection.cursor_instance.calls[2][1] == ("company-1", "user-1")
    assert connection.cursor_instance.calls[3][1] == ("company-1", "MAIN", "Kallakurichi")


def test_registration_rejects_unmapped_identity_and_rolls_back(monkeypatch):
    connection = FakeConnection([None])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))

    with pytest.raises(IdentityNotProvisioned):
        register_company(
            PAYLOAD, issuer="https://issuer.example/", subject="unknown",
            connect=fake_connect(connection),
        )

    assert connection.rolled_back is True
    assert len(connection.cursor_instance.calls) == 1


def test_registration_rejects_blank_verified_identity():
    with pytest.raises(ValueError, match="verified_identity_required"):
        register_company(PAYLOAD, issuer=" ", subject="subject", connect=MagicMock())


def test_registration_fails_when_database_is_not_configured(monkeypatch):
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url=""))
    with pytest.raises(service.RegistrationNotConfigured):
        register_company(PAYLOAD, issuer="issuer", subject="subject")

from contextlib import contextmanager
from types import SimpleNamespace

import psycopg
import pytest

from app import identity_provisioning as service
from app.identity_provisioning import (
    IdentityProvisioningConflict,
    provision_verified_identity,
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
    return lambda *args, **kwargs: connection


def test_new_verified_identity_creates_user_and_mapping_atomically(monkeypatch):
    connection = FakeConnection([None, ("user-1",), ("identity-1",)])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))

    result = provision_verified_identity(
        issuer="https://issuer.example/", subject="subject-1",
        connect=fake_connect(connection),
    )

    assert result.user_id == "user-1"
    assert result.created is True
    assert connection.committed is True
    assert len(connection.cursor_instance.calls) == 3
    assert connection.cursor_instance.calls[1][1] is None
    assert connection.cursor_instance.calls[2][1] == (
        "user-1", "https://issuer.example/", "subject-1"
    )


def test_existing_identity_returns_same_active_user_without_creating_another(monkeypatch):
    connection = FakeConnection([("user-existing", "active")])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))

    result = provision_verified_identity(
        issuer="https://issuer.example/", subject="subject-1",
        connect=fake_connect(connection),
    )

    assert result.user_id == "user-existing"
    assert result.created is False
    assert len(connection.cursor_instance.calls) == 1
    assert connection.committed is True


def test_disabled_internal_user_is_not_reactivated_or_replaced(monkeypatch):
    connection = FakeConnection([("user-disabled", "disabled")])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))

    with pytest.raises(IdentityProvisioningConflict, match="internal_user_not_active"):
        provision_verified_identity(
            issuer="https://issuer.example/", subject="subject-1",
            connect=fake_connect(connection),
        )

    assert connection.rolled_back is True
    assert len(connection.cursor_instance.calls) == 1


@pytest.mark.parametrize(("issuer", "subject"), [("", "sub"), ("issuer", " "), (None, "sub")])
def test_invalid_verified_identity_is_rejected(issuer, subject):
    with pytest.raises(ValueError, match="verified_identity_required"):
        provision_verified_identity(issuer=issuer, subject=subject, connect=lambda: None)


def test_unique_mapping_race_fails_closed(monkeypatch):
    class ConflictCursor(FakeCursor):
        def execute(self, query, params=None):
            super().execute(query, params)
            if query.lstrip().startswith("INSERT INTO auth_identities"):
                raise psycopg.errors.UniqueViolation("duplicate identity")

    connection = FakeConnection([None, ("user-new",)])
    connection.cursor_instance = ConflictCursor([None, ("user-new",)])
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url="postgresql://test"))

    with pytest.raises(IdentityProvisioningConflict, match="identity_mapping_conflict"):
        provision_verified_identity(
            issuer="https://issuer.example/", subject="subject-1",
            connect=fake_connect(connection),
        )

    assert connection.rolled_back is True


def test_provisioning_fails_when_database_is_not_configured(monkeypatch):
    monkeypatch.setattr(service, "settings", SimpleNamespace(database_url=""))
    with pytest.raises(service.IdentityProvisioningNotConfigured):
        provision_verified_identity(issuer="issuer", subject="subject")

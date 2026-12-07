from datetime import datetime, timezone, timedelta
import pytest

from app import invitation_acceptance as service


class FakeCursor:
    def __init__(self, invitation):
        self.invitation = invitation
        self.executed = []
        self._result = None

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, query, params=None):
        normalized = " ".join(query.split()).lower()
        self.executed.append(normalized)
        if normalized.startswith("select i.id"):
            self._result = self.invitation
        elif normalized.startswith("select now()"):
            self._result = (datetime.now(timezone.utc),)

    def fetchone(self):
        return self._result


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def cursor(self):
        return self.fake_cursor


def test_expired_invitation_is_rejected_without_attempting_rolled_back_update():
    now = datetime.now(timezone.utc)
    cursor = FakeCursor((
        "invite-id", "company-id", "staff@example.com", "manager",
        "pending", now - timedelta(seconds=1), "active",
    ))
    with pytest.raises(service.InvitationAcceptanceConflict):
        service.accept_invitation(
            token="a" * 32,
            issuer="https://issuer.example",
            subject="subject-1",
            verified_email="staff@example.com",
            connect=lambda *args, **kwargs: FakeConnection(cursor),
        )
    assert not any(q.startswith("update member_invitations") for q in cursor.executed)


def test_already_accepted_invitation_token_cannot_be_replayed():
    now = datetime.now(timezone.utc)
    cursor = FakeCursor((
        "invite-id", "company-id", "staff@example.com", "manager",
        "accepted", now + timedelta(days=1), "active",
    ))

    with pytest.raises(service.InvitationAcceptanceConflict):
        service.accept_invitation(
            token="a" * 32,
            issuer="https://issuer.example",
            subject="subject-1",
            verified_email="staff@example.com",
            connect=lambda *args, **kwargs: FakeConnection(cursor),
        )

    # The locked invitation is rejected before identity or membership writes.
    assert len(cursor.executed) == 1
    assert cursor.executed[0].startswith("select i.id")
    assert not any(
        q.startswith(("insert ", "update ", "delete "))
        for q in cursor.executed
    )


def test_acceptance_locks_invitation_and_company_before_checking_pending_status():
    now = datetime.now(timezone.utc)
    cursor = FakeCursor((
        "invite-id", "company-id", "staff@example.com", "manager",
        "pending", now + timedelta(days=1), "active",
    ))

    # A matching identity is not needed: this test verifies the first
    # database operation takes a row lock before reading mutable invite state.
    with pytest.raises((service.InvitationAcceptanceDenied,
                        service.InvitationAcceptanceConflict,
                        service.InvitationAcceptanceNotFound)):
        service.accept_invitation(
            token="b" * 32,
            issuer="https://issuer.example",
            subject="subject-2",
            verified_email="wrong@example.com",
            connect=lambda *args, **kwargs: FakeConnection(cursor),
        )

    assert cursor.executed
    lock_query = cursor.executed[0]
    assert lock_query.startswith("select i.id")
    assert "for update of i, c" in lock_query


@pytest.mark.parametrize(
    "overrides",
    [
        {"token": ""},
        {"issuer": " "},
        {"subject": ""},
        {"verified_email": " "},
    ],
)
def test_blank_acceptance_credentials_are_rejected_before_database_access(overrides):
    arguments = {
        "token": "c" * 32,
        "issuer": "https://issuer.example",
        "subject": "subject-3",
        "verified_email": "staff@example.com",
    }
    arguments.update(overrides)

    def unexpected_connection(*args, **kwargs):
        pytest.fail("database must not be opened for invalid credentials")

    with pytest.raises(service.InvitationAcceptanceDenied):
        service.accept_invitation(**arguments, connect=unexpected_connection)

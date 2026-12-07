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


def test_expired_invitation_is_rejected_without_attempting_rolled_back_update(monkeypatch):
    now = datetime.now(timezone.utc)
    cursor = FakeCursor((
        "invite-id", "company-id", "staff@example.com", "manager",
        "pending", now - timedelta(seconds=1), "active",
    ))
    monkeypatch.setattr(service.settings, "database_url", "postgresql://test")
    with pytest.raises(service.InvitationAcceptanceConflict):
        service.accept_invitation(
            token="a" * 32,
            issuer="https://issuer.example",
            subject="subject-1",
            verified_email="staff@example.com",
            connect=lambda *args, **kwargs: FakeConnection(cursor),
        )
    assert not any(q.startswith("update member_invitations") for q in cursor.executed)

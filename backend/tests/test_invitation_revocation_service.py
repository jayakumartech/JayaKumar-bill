from datetime import datetime, timezone, timedelta

import pytest

from app import invitation_revocation as service


class FakeCursor:
    def __init__(self, actor, invitation):
        self.actor = actor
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
        if normalized.startswith("select u.id, cm.role"):
            self._result = self.actor
        elif normalized.startswith("select i.email"):
            self._result = self.invitation
        elif normalized.startswith("update member_invitations"):
            self._result = ("invite-1",)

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


def test_admin_cannot_revoke_admin_invitation():
    cursor = FakeCursor(
        actor=("admin-user", "admin"),
        invitation=(
            "admin@example.com", "admin", "pending",
            datetime.now(timezone.utc) + timedelta(days=2), "active",
        ),
    )

    with pytest.raises(service.InvitationRevocationDenied):
        service.revoke_invitation(
            company_id="company-1",
            invitation_id="invite-1",
            issuer="https://issuer.example",
            subject="admin-subject",
            connect=lambda *args, **kwargs: FakeConnection(cursor),
        )

    assert not any(q.startswith("update member_invitations") for q in cursor.executed)


def test_admin_can_revoke_non_admin_pending_invitation():
    cursor = FakeCursor(
        actor=("admin-user", "admin"),
        invitation=(
            "staff@example.com", "billing_staff", "pending",
            datetime.now(timezone.utc) + timedelta(days=2), "active",
        ),
    )

    result = service.revoke_invitation(
        company_id="company-1",
        invitation_id="invite-1",
        issuer="https://issuer.example",
        subject="admin-subject",
        connect=lambda *args, **kwargs: FakeConnection(cursor),
    )

    assert result.status == "revoked"
    assert any(q.startswith("update member_invitations") for q in cursor.executed)


def test_admin_cannot_revoke_expired_invitation():
    cursor = FakeCursor(
        actor=("admin-user", "admin"),
        invitation=(
            "staff@example.com", "billing_staff", "pending",
            datetime.now(timezone.utc) - timedelta(seconds=1), "active",
        ),
    )

    with pytest.raises(service.InvitationRevocationConflict):
        service.revoke_invitation(
            company_id="company-1",
            invitation_id="invite-1",
            issuer="https://issuer.example",
            subject="admin-subject",
            connect=lambda *args, **kwargs: FakeConnection(cursor),
        )

    assert not any(q.startswith("update member_invitations") for q in cursor.executed)


def test_revocation_rejects_blank_identity_before_database_access():
    def unexpected_connection(*args, **kwargs):
        pytest.fail("database must not be opened for blank identity")

    with pytest.raises(service.InvitationRevocationDenied):
        service.revoke_invitation(
            company_id="company-1",
            invitation_id="invite-1",
            issuer="https://issuer.example",
            subject=" ",
            connect=unexpected_connection,
        )

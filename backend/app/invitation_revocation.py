"""Transactional, audited revocation of pending member invitations."""
from dataclasses import dataclass
from typing import Callable

import psycopg

from app.config import settings


class InvitationRevocationNotConfigured(Exception):
    pass


class InvitationRevocationDenied(Exception):
    pass


class InvitationRevocationNotFound(Exception):
    pass


class InvitationRevocationConflict(Exception):
    pass


@dataclass(frozen=True)
class RevokedInvitation:
    invitation_id: str
    company_id: str
    email: str
    role: str
    status: str = "revoked"


def revoke_invitation(*, company_id: str, invitation_id: str, issuer: str,
                      subject: str, connect: Callable | None = None) -> RevokedInvitation:
    if not settings.database_url and connect is None:
        raise InvitationRevocationNotConfigured()
    if not all(isinstance(value, str) and value.strip()
               for value in (company_id, invitation_id, issuer, subject)):
        raise InvitationRevocationDenied()
    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            # Resolve authority from the verified identity and live membership.
            # Lock user and membership, then lock invitation/company in the same
            # order used by invitation acceptance to avoid lifecycle races.
            cursor.execute("""
                SELECT u.id, cm.role
                FROM auth_identities ai
                JOIN app_users u ON u.id=ai.user_id
                JOIN company_memberships cm ON cm.user_id=u.id
                WHERE ai.issuer=%s AND ai.subject=%s
                  AND cm.company_id=%s AND u.status='active' AND cm.status='active'
                FOR UPDATE OF u, cm
            """, (issuer, subject, company_id))
            actor = cursor.fetchone()
            if actor is None or actor[1] not in ("owner", "admin"):
                raise InvitationRevocationDenied()
            actor_id, actor_role = actor[0], actor[1]

            cursor.execute("""
                SELECT i.email, i.role, i.status, i.expires_at, c.status
                FROM member_invitations i
                JOIN companies c ON c.id=i.company_id
                WHERE i.company_id=%s AND i.id=%s
                FOR UPDATE OF i, c
            """, (company_id, invitation_id))
            invitation = cursor.fetchone()
            if invitation is None:
                raise InvitationRevocationNotFound()
            email, invited_role, invite_status, expires_at, company_status = invitation
            if company_status != "active":
                raise InvitationRevocationConflict()
            if invite_status != "pending" or expires_at <= __import__("datetime").datetime.now(__import__("datetime").timezone.utc):
                raise InvitationRevocationConflict()
            if actor_role == "admin" and invited_role == "admin":
                raise InvitationRevocationDenied()

            cursor.execute("""
                UPDATE member_invitations
                SET status='revoked', updated_at=now()
                WHERE company_id=%s AND id=%s AND status='pending'
                RETURNING id
            """, (company_id, invitation_id))
            if cursor.fetchone() is None:
                raise InvitationRevocationConflict()
            cursor.execute("""
                INSERT INTO invitation_events
                  (company_id, invitation_id, actor_user_id, action, email, role)
                VALUES (%s,%s,%s,'revoked',%s,%s)
            """, (company_id, invitation_id, actor_id, email, invited_role))
    return RevokedInvitation(str(invitation_id), str(company_id), email, invited_role)

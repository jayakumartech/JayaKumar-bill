"""Accept a one-time invitation using a cryptographically verified OIDC email."""
import hashlib
from dataclasses import dataclass
from typing import Callable
import psycopg
from app.config import settings

class InvitationAcceptanceNotConfigured(Exception): pass
class InvitationAcceptanceDenied(Exception): pass
class InvitationAcceptanceConflict(Exception): pass
class InvitationAcceptanceNotFound(Exception): pass

@dataclass(frozen=True)
class AcceptedInvitation:
    company_id: str
    membership_id: str
    role: str
    assigned_branch_ids: tuple[str, ...]

def accept_invitation(*, token: str, issuer: str, subject: str,
                      verified_email: str, connect: Callable | None = None) -> AcceptedInvitation:
    if not settings.database_url and connect is None:
        raise InvitationAcceptanceNotConfigured()
    if not all(isinstance(v, str) and v.strip() for v in (token, issuer, subject, verified_email)):
        raise InvitationAcceptanceDenied()
    email = verified_email.strip().casefold()
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT i.id, i.company_id, i.email, i.role, i.status, i.expires_at,
                       c.status
                FROM member_invitations i
                JOIN companies c ON c.id=i.company_id
                WHERE i.token_hash=%s
                FOR UPDATE OF i, c
            """, (token_hash,))
            invitation = cursor.fetchone()
            if invitation is None:
                raise InvitationAcceptanceNotFound()
            invitation_id, company_id, invited_email, role, invite_status, expires_at, company_status = invitation
            if invite_status != "pending" or company_status != "active":
                raise InvitationAcceptanceConflict()
            cursor.execute("SELECT now()")
            if expires_at <= cursor.fetchone()[0]:
                cursor.execute("""
                    UPDATE member_invitations SET status='expired', updated_at=now()
                    WHERE id=%s AND status='pending'
                """, (invitation_id,))
                raise InvitationAcceptanceConflict()
            if invited_email.casefold() != email:
                raise InvitationAcceptanceDenied()
            cursor.execute("""
                SELECT u.id, u.status, u.email
                FROM auth_identities ai JOIN app_users u ON u.id=ai.user_id
                WHERE ai.issuer=%s AND ai.subject=%s
                FOR UPDATE OF u
            """, (issuer, subject))
            identity = cursor.fetchone()
            if identity:
                user_id, user_status, stored_email = identity
                if user_status != "active" or (stored_email and stored_email.casefold() != email):
                    raise InvitationAcceptanceDenied()
                if stored_email is None:
                    cursor.execute("UPDATE app_users SET email=%s, updated_at=now() WHERE id=%s", (email, user_id))
            else:
                cursor.execute("SELECT id FROM app_users WHERE lower(email)=lower(%s) FOR UPDATE", (email,))
                if cursor.fetchone() is not None:
                    # Never silently link a new login identity to an existing account by email.
                    raise InvitationAcceptanceConflict()
                cursor.execute("""
                    INSERT INTO app_users (email, status) VALUES (%s,'active') RETURNING id
                """, (email,))
                user_id = cursor.fetchone()[0]
                try:
                    cursor.execute("""
                        INSERT INTO auth_identities (user_id, issuer, subject)
                        VALUES (%s,%s,%s)
                    """, (user_id, issuer, subject))
                except psycopg.errors.UniqueViolation as exc:
                    raise InvitationAcceptanceConflict() from exc
            cursor.execute("""
                SELECT id FROM company_memberships
                WHERE company_id=%s AND user_id=%s
                FOR UPDATE
            """, (company_id, user_id))
            if cursor.fetchone() is not None:
                raise InvitationAcceptanceConflict()
            cursor.execute("""
                SELECT b.id::text FROM member_invitation_branches ib
                JOIN branches b ON b.id=ib.branch_id AND b.company_id=ib.company_id
                WHERE ib.company_id=%s AND ib.invitation_id=%s AND b.status='active'
                ORDER BY b.id
            """, (company_id, invitation_id))
            branches = tuple(row[0] for row in cursor.fetchall())
            if not branches:
                raise InvitationAcceptanceConflict()
            cursor.execute("""
                INSERT INTO company_memberships
                  (company_id,user_id,role,status,invited_by,activated_at)
                SELECT %s,%s,%s,'active',invited_by,now()
                FROM member_invitations WHERE id=%s
                RETURNING id
            """, (company_id,user_id,role,invitation_id))
            membership_id = cursor.fetchone()[0]
            for branch_id in branches:
                cursor.execute("""
                    INSERT INTO branch_memberships (company_id,branch_id,membership_id,assigned_by)
                    SELECT %s,%s,%s,invited_by FROM member_invitations WHERE id=%s
                """, (company_id,branch_id,membership_id,invitation_id))
            cursor.execute("""
                UPDATE member_invitations
                SET status='accepted', accepted_by=%s, accepted_at=now(), updated_at=now()
                WHERE id=%s AND status='pending'
            """, (user_id,invitation_id))
            if cursor.rowcount != 1:
                raise InvitationAcceptanceConflict()
            cursor.execute("""
                INSERT INTO invitation_events (company_id,invitation_id,actor_user_id,action,email,role)
                VALUES (%s,%s,%s,'accepted',%s,%s)
            """, (company_id,invitation_id,user_id,email,role))
    return AcceptedInvitation(str(company_id),str(membership_id),role,branches)

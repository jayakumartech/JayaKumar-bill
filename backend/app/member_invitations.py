"""Create secure, expiring email invitations; delivery is intentionally external."""
import hashlib
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Callable
import psycopg
from app.config import settings

class InvitationNotConfigured(Exception): pass
class InvitationDenied(Exception): pass
class InvitationConflict(Exception): pass

@dataclass(frozen=True)
class CreatedInvitation:
    invitation_id: str
    company_id: str
    email: str
    role: str
    expires_at: str
    token: str

ROLES = {"admin", "manager", "accountant", "billing_staff", "stock_manager"}

def normalize_email(value: str) -> str:
    email = value.strip().casefold()
    if len(email) > 320 or email.count("@") != 1 or any(ch.isspace() for ch in email):
        raise ValueError("valid_email_required")
    local, domain = email.split("@")
    if (
        not local
        or not domain
        or local.startswith(".")
        or local.endswith(".")
        or ".." in local
        or "." not in domain
        or domain.startswith(".")
        or domain.endswith(".")
        or ".." in domain
    ):
        raise ValueError("valid_email_required")
    return email

def create_invitation(*, company_id: str, issuer: str, subject: str,
                      email: str, role: str, branch_ids: list[str],
                      connect: Callable | None = None) -> CreatedInvitation:
    if not settings.database_url and connect is None:
        raise InvitationNotConfigured()
    if not issuer.strip() or not subject.strip() or not company_id.strip():
        raise InvitationDenied()
    normalized_email = normalize_email(email)
    if role not in ROLES or not isinstance(branch_ids, list) or not branch_ids:
        raise ValueError("valid_role_and_branch_assignments_required")
    if any(not isinstance(x, str) or not x.strip() for x in branch_ids):
        raise ValueError("invalid_branch_ids")
    normalized_branches = sorted(set(branch_ids))
    if len(normalized_branches) != len(branch_ids):
        raise ValueError("duplicate_branch_ids")
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    expires = datetime.now(timezone.utc) + timedelta(days=7)
    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT u.id, cm.role
                FROM auth_identities ai
                JOIN app_users u ON u.id=ai.user_id
                JOIN company_memberships cm ON cm.user_id=u.id
                JOIN companies c ON c.id=cm.company_id
                WHERE ai.issuer=%s AND ai.subject=%s AND cm.company_id=%s
                  AND c.status='active' AND u.status='active' AND cm.status='active'
                FOR UPDATE OF u, cm, c
            """, (issuer, subject, company_id))
            actor = cursor.fetchone()
            if actor is None or actor[1] not in ("owner", "admin"):
                raise InvitationDenied()
            actor_id, actor_role = str(actor[0]), actor[1]
            if actor_role == "admin" and role == "admin":
                raise InvitationDenied("admin_cannot_invite_admin")
            cursor.execute("""
                SELECT id::text FROM branches
                WHERE company_id=%s AND status='active' AND id = ANY(%s::uuid[])
                ORDER BY id
            """, (company_id, normalized_branches))
            valid = {row[0] for row in cursor.fetchall()}
            if valid != set(normalized_branches):
                raise ValueError("branch_not_active_or_not_in_company")
            # Serialize concurrent invitation attempts for the same company/email.
            # The partial unique index in migration 006 is the final database guard.
            lock_key = f"{company_id}:{normalized_email}"
            cursor.execute(
                "SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))",
                (lock_key,),
            )
            # Expire stale invitations before checking for an existing pending one.
            # Keep the status transition and its audit event in this transaction.
            cursor.execute("""
                WITH expired AS (
                    UPDATE member_invitations
                    SET status='expired', updated_at=now()
                    WHERE company_id=%s AND email=%s
                      AND status='pending' AND expires_at <= now()
                    RETURNING id, email, role
                )
                INSERT INTO invitation_events
                  (company_id, invitation_id, actor_user_id, action, email, role)
                SELECT %s, id, %s, 'expired', email, role FROM expired
            """, (company_id, normalized_email, company_id, actor_id))
            cursor.execute("""
                SELECT 1 FROM company_memberships cm
                JOIN app_users u ON u.id=cm.user_id
                WHERE cm.company_id=%s AND lower(u.email)=lower(%s)
                  AND cm.status IN ('active','invited')
                UNION ALL
                SELECT 1 FROM member_invitations
                WHERE company_id=%s AND email=%s AND status='pending'
                  AND expires_at > now()
                LIMIT 1
            """, (company_id, normalized_email, company_id, normalized_email))
            if cursor.fetchone() is not None:
                raise InvitationConflict("member_or_pending_invitation_exists")
            try:
                cursor.execute("""
                INSERT INTO member_invitations
                  (company_id, email, role, token_hash, status, invited_by, expires_at)
                VALUES (%s,%s,%s,%s,'pending',%s,%s)
                RETURNING id
                """, (company_id, normalized_email, role, token_hash, actor_id, expires))
            except psycopg.errors.UniqueViolation as exc:
                raise InvitationConflict("member_or_pending_invitation_exists") from exc
            invitation_id = str(cursor.fetchone()[0])
            for branch_id in normalized_branches:
                cursor.execute("""
                    INSERT INTO member_invitation_branches
                      (company_id, invitation_id, branch_id)
                    VALUES (%s,%s,%s)
                """, (company_id, invitation_id, branch_id))
            cursor.execute("""
                INSERT INTO invitation_events
                  (company_id, invitation_id, actor_user_id, action, email, role)
                VALUES (%s,%s,%s,'created',%s,%s)
            """, (company_id, invitation_id, actor_id, normalized_email, role))
    return CreatedInvitation(invitation_id, company_id, normalized_email, role,
                             expires.isoformat(), token)

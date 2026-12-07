"""Audited, transactional member role and branch assignment updates."""
import json
from typing import Callable
import psycopg
from app.config import settings

class MemberUpdateNotConfigured(Exception): pass
class MemberUpdateDenied(Exception): pass
class MemberUpdateNotFound(Exception): pass
class MemberUpdateConflict(Exception): pass

ALLOWED_ROLES = {"admin", "manager", "accountant", "billing_staff", "stock_manager"}
ADMIN_TARGET_ROLES = {"manager", "accountant", "billing_staff", "stock_manager"}

def update_member(*, company_id: str, membership_id: str, issuer: str, subject: str,
                  new_role: str, branch_ids: list[str], connect: Callable | None = None):
    if not settings.database_url and connect is None:
        raise MemberUpdateNotConfigured()
    if not issuer.strip() or not subject.strip() or not company_id.strip():
        raise MemberUpdateDenied()
    if new_role not in ALLOWED_ROLES or not isinstance(branch_ids, list):
        raise ValueError("invalid_role_or_branch_assignments")
    if any(not isinstance(x, str) or not x.strip() for x in branch_ids):
        raise ValueError("invalid_branch_ids")
    normalized = sorted(set(branch_ids))
    if len(normalized) != len(branch_ids):
        raise ValueError("duplicate_branch_ids")
    if not normalized:
        raise ValueError("at_least_one_active_branch_required")
    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT u.id, cm.role
                FROM auth_identities ai
                JOIN app_users u ON u.id = ai.user_id
                JOIN company_memberships cm ON cm.user_id = u.id
                JOIN companies c ON c.id = cm.company_id
                WHERE ai.issuer=%s AND ai.subject=%s AND cm.company_id=%s
                  AND c.status='active' AND u.status='active' AND cm.status='active'
                FOR UPDATE OF u, cm, c
            """, (issuer, subject, company_id))
            actor = cursor.fetchone()
            if actor is None or actor[1] not in ("owner", "admin"):
                raise MemberUpdateDenied()
            actor_id, actor_role = str(actor[0]), actor[1]
            cursor.execute("""
                SELECT id, user_id, role, status FROM company_memberships
                WHERE company_id=%s AND id=%s FOR UPDATE
            """, (company_id, membership_id))
            target = cursor.fetchone()
            if target is None:
                raise MemberUpdateNotFound()
            target_id, target_user_id, previous_role, target_status = map(str, target)
            if target_status != "active":
                raise MemberUpdateConflict("target_membership_not_active")
            if target_id == actor_id or target_user_id == actor_id:
                raise MemberUpdateDenied("cannot_edit_own_membership")
            if previous_role == "owner":
                raise MemberUpdateDenied("owner_membership_requires_ownership_transfer")
            if actor_role == "admin" and (
                previous_role == "admin" or new_role not in ADMIN_TARGET_ROLES
            ):
                raise MemberUpdateDenied("admin_cannot_manage_admin_or_grant_admin")
            cursor.execute("""
                SELECT branch_id::text FROM branch_memberships
                WHERE company_id=%s AND membership_id=%s ORDER BY branch_id
            """, (company_id, membership_id))
            previous_branches = [row[0] for row in cursor.fetchall()]
            cursor.execute("""
                SELECT id::text FROM branches
                WHERE company_id=%s AND status='active' AND id = ANY(%s::uuid[])
                ORDER BY id
            """, (company_id, normalized))
            valid = {row[0] for row in cursor.fetchall()}
            if valid != set(normalized):
                raise ValueError("branch_not_active_or_not_in_company")
            cursor.execute("""
                UPDATE company_memberships SET role=%s, updated_at=now()
                WHERE company_id=%s AND id=%s AND status='active'
            """, (new_role, company_id, membership_id))
            cursor.execute("DELETE FROM branch_memberships WHERE company_id=%s AND membership_id=%s",
                           (company_id, membership_id))
            for branch_id in normalized:
                cursor.execute("""
                    INSERT INTO branch_memberships
                      (company_id, branch_id, membership_id, assigned_by)
                    VALUES (%s,%s,%s,%s)
                """, (company_id, branch_id, membership_id, actor_id))
            cursor.execute("""
                INSERT INTO membership_events
                  (company_id, membership_id, actor_user_id, action,
                   previous_role, new_role, previous_branch_ids, new_branch_ids)
                VALUES (%s,%s,%s,'updated',%s,%s,%s::jsonb,%s::jsonb)
            """, (company_id, membership_id, actor_id, previous_role, new_role,
                  json.dumps(previous_branches), json.dumps(normalized)))
    return {"membership_id": membership_id, "role": new_role, "assigned_branch_ids": normalized}

"""Read-only company member directory for Owner/Admin; never trusts client role."""
from dataclasses import dataclass
from typing import Callable

import psycopg

from app.config import settings


class MemberDirectoryNotConfigured(Exception):
    pass


class MemberDirectoryDenied(Exception):
    pass


@dataclass(frozen=True)
class CompanyMember:
    membership_id: str
    user_id: str
    display_name: str | None
    role: str
    status: str
    assigned_branch_ids: tuple[str, ...]


def list_members(*, company_id: str, issuer: str, subject: str,
                 connect: Callable | None = None) -> tuple[CompanyMember, ...]:
    if not settings.database_url and connect is None:
        raise MemberDirectoryNotConfigured("database_not_configured")
    if not issuer.strip() or not subject.strip() or not company_id.strip():
        raise MemberDirectoryDenied("verified_identity_required")
    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT actor.id, actor_cm.role
                FROM auth_identities ai
                JOIN app_users actor ON actor.id = ai.user_id
                JOIN company_memberships actor_cm ON actor_cm.user_id = actor.id
                JOIN companies c ON c.id = actor_cm.company_id
                WHERE ai.issuer = %s AND ai.subject = %s
                  AND c.id = %s AND c.status = 'active'
                  AND actor.status = 'active' AND actor_cm.status = 'active'
                """,
                (issuer, subject, company_id),
            )
            actor = cursor.fetchone()
            if actor is None or actor[1] not in ("owner", "admin"):
                raise MemberDirectoryDenied("owner_or_admin_required")
            cursor.execute(
                """
                SELECT cm.id, u.id, u.display_name, cm.role, cm.status,
                       COALESCE(bm.branch_id::text, '')
                FROM company_memberships cm
                JOIN app_users u ON u.id = cm.user_id
                LEFT JOIN branch_memberships bm
                  ON bm.membership_id = cm.id AND bm.company_id = cm.company_id
                LEFT JOIN branches b
                  ON b.id = bm.branch_id AND b.company_id = cm.company_id
                 AND b.status = 'active'
                WHERE cm.company_id = %s
                  AND (bm.branch_id IS NULL OR b.id IS NOT NULL)
                ORDER BY u.display_name NULLS LAST, cm.created_at, bm.branch_id
                """,
                (company_id,),
            )
            rows = cursor.fetchall()

    grouped: dict[str, dict] = {}
    for membership_id, user_id, name, role, member_status, branch_id in rows:
        key = str(membership_id)
        current = grouped.get(key)
        if current is None:
            current = {
                "membership_id": key, "user_id": str(user_id),
                "display_name": name, "role": role, "status": member_status,
                "branches": set(),
            }
            grouped[key] = current
        elif (current["user_id"], current["role"], current["status"]) != (
            str(user_id), role, member_status
        ):
            raise MemberDirectoryDenied("ambiguous_membership_rows")
        if branch_id:
            current["branches"].add(str(branch_id))

    return tuple(CompanyMember(
        membership_id=item["membership_id"], user_id=item["user_id"],
        display_name=item["display_name"], role=item["role"], status=item["status"],
        assigned_branch_ids=tuple(sorted(item["branches"])),
    ) for item in grouped.values())

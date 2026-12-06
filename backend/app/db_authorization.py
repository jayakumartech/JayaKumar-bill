"""Load tenant authorization context from PostgreSQL; never trust client role/scope."""
from dataclasses import dataclass
from typing import Callable

import psycopg

from app.authorization import AccessContext, BusinessRole
from app.config import settings


class AccessContextNotConfigured(Exception):
    pass


class AccessContextNotFound(Exception):
    pass


@dataclass(frozen=True)
class LoadedAccess:
    context: AccessContext
    active_branch_ids: tuple[str, ...]


def load_access_context(
    *, issuer: str, subject: str, company_id: str,
    connect: Callable | None = None,
) -> LoadedAccess:
    if not settings.database_url and connect is None:
        raise AccessContextNotConfigured("database_not_configured")
    if not issuer.strip() or not subject.strip() or not company_id.strip():
        raise AccessContextNotFound("verified_membership_required")

    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT u.id, c.id, cm.role, cm.status,
                       COALESCE(bm.branch_id::text, '')
                FROM auth_identities AS ai
                JOIN app_users AS u ON u.id = ai.user_id
                JOIN company_memberships AS cm ON cm.user_id = u.id
                JOIN companies AS c ON c.id = cm.company_id
                LEFT JOIN branch_memberships AS bm
                  ON bm.membership_id = cm.id AND bm.company_id = cm.company_id
                LEFT JOIN branches AS b
                  ON b.id = bm.branch_id AND b.company_id = c.id AND b.status = 'active'
                WHERE ai.issuer = %s AND ai.subject = %s
                  AND c.id = %s
                  AND u.status = 'active'
                  AND cm.status = 'active'
                  AND c.status = 'active'
                  AND (bm.branch_id IS NULL OR b.id IS NOT NULL)
                ORDER BY bm.branch_id
                """,
                (issuer, subject, company_id),
            )
            rows = cursor.fetchall()

    if not rows:
        raise AccessContextNotFound("active_company_membership_required")
    user_id, resolved_company_id, role_value = rows[0][:3]
    try:
        role = BusinessRole(role_value)
    except ValueError:
        raise AccessContextNotFound("unsupported_membership_role") from None

    # All rows must describe one consistent membership; malformed joins fail closed.
    if any(row[0] != user_id or row[1] != resolved_company_id or row[2] != role_value
           or row[3] != "active" for row in rows):
        raise AccessContextNotFound("ambiguous_membership_context")

    branch_ids = tuple(sorted({row[4] for row in rows if row[4]}))
    return LoadedAccess(
        context=AccessContext(
            user_id=str(user_id), company_id=str(resolved_company_id),
            role=role, assigned_branch_ids=frozenset(branch_ids),
            membership_active=True,
        ),
        active_branch_ids=branch_ids,
    )

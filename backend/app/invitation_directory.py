"""Company-scoped invitation directory with server-side authorization."""
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Callable

import psycopg
from app.config import settings


class InvitationDirectoryNotConfigured(Exception):
    pass


class InvitationDirectoryDenied(Exception):
    pass


@dataclass(frozen=True)
class InvitationItem:
    invitation_id: str
    email: str
    role: str
    status: str
    expires_at: str
    created_at: str
    branch_ids: tuple[str, ...]


def list_invitations(*, company_id: str, issuer: str, subject: str,
                     connect: Callable | None = None) -> list[InvitationItem]:
    if not settings.database_url and connect is None:
        raise InvitationDirectoryNotConfigured()
    if not all(isinstance(value, str) and value.strip()
               for value in (company_id, issuer, subject)):
        raise InvitationDirectoryDenied()
    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT cm.role
                FROM auth_identities ai
                JOIN app_users u ON u.id=ai.user_id
                JOIN company_memberships cm ON cm.user_id=u.id
                JOIN companies c ON c.id=cm.company_id
                WHERE ai.issuer=%s AND ai.subject=%s AND cm.company_id=%s
                  AND c.status='active' AND u.status='active' AND cm.status='active'
                  AND cm.role IN ('owner','admin')
            """, (issuer, subject, company_id))
            actor = cursor.fetchone()
            if actor is None:
                raise InvitationDirectoryDenied()
            actor_role = actor[0]
            cursor.execute("""
                SELECT i.id::text, i.email, i.role, i.status,
                       i.expires_at, i.created_at,
                       COALESCE(array_agg(ib.branch_id::text ORDER BY ib.branch_id)
                         FILTER (WHERE ib.branch_id IS NOT NULL), ARRAY[]::text[])
                FROM member_invitations i
                LEFT JOIN member_invitation_branches ib
                  ON ib.company_id=i.company_id AND ib.invitation_id=i.id
                WHERE i.company_id=%s
                  AND (%s='owner' OR i.role <> 'admin')
                GROUP BY i.id
                ORDER BY i.created_at DESC, i.id DESC
            """, (company_id, actor_role))
            rows = cursor.fetchall()
    now = datetime.now(timezone.utc)
    items = []
    for invitation_id, email, role, stored_status, expires_at, created_at, branch_ids in rows:
        visible_status = stored_status
        if stored_status == "pending" and expires_at <= now:
            visible_status = "expired"
        items.append(InvitationItem(
            invitation_id=str(invitation_id), email=email, role=role,
            status=visible_status, expires_at=expires_at.isoformat(),
            created_at=created_at.isoformat(),
            branch_ids=tuple(branch_ids or ()),
        ))
    return items

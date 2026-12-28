"""Transactional, audited branch lifecycle restricted to company Owner/Admin."""
from dataclasses import dataclass
from typing import Callable

import psycopg

from app.config import settings


class BranchManagementNotConfigured(Exception):
    pass


class BranchManagementDenied(Exception):
    pass


class BranchNotFound(Exception):
    pass


class BranchAlreadyInactive(Exception):
    pass


class LastActiveBranch(Exception):
    pass


class BranchConflict(Exception):
    pass


@dataclass(frozen=True)
class BranchResult:
    branch_id: str
    company_id: str
    branch_code: str
    branch_name: str
    status: str


def _actor(cursor, issuer: str, subject: str, company_id: str):
    cursor.execute(
        """
        SELECT u.id, cm.role
        FROM auth_identities AS ai
        JOIN app_users AS u ON u.id = ai.user_id
        JOIN company_memberships AS cm ON cm.user_id = u.id
        JOIN companies AS c ON c.id = cm.company_id
        WHERE ai.issuer = %s AND ai.subject = %s
          AND c.id = %s AND c.status = 'active'
          AND u.status = 'active' AND cm.status = 'active'
        FOR UPDATE OF u, cm, c
        """,
        (issuer, subject, company_id),
    )
    row = cursor.fetchone()
    if row is None or row[1] not in ("owner", "admin"):
        raise BranchManagementDenied("owner_or_admin_required")
    return row[0]


def create_branch(
    *, company_id: str, issuer: str, subject: str, branch_code: str,
    branch_name: str, connect: Callable | None = None,
) -> BranchResult:
    if not settings.database_url and connect is None:
        raise BranchManagementNotConfigured("database_not_configured")
    if not issuer.strip() or not subject.strip():
        raise BranchManagementDenied("verified_identity_required")
    if not branch_code.strip() or not branch_name.strip():
        raise ValueError("branch_code_and_name_required")
    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            actor_id = _actor(cursor, issuer, subject, company_id)
            try:
                cursor.execute(
                    """
                    INSERT INTO branches (company_id, branch_code, branch_name, status)
                    VALUES (%s, %s, %s, 'active')
                    RETURNING id, branch_code, branch_name, status
                    """,
                    (company_id, branch_code.strip(), branch_name.strip()),
                )
            except psycopg.errors.UniqueViolation as exc:
                raise BranchConflict("branch_code_already_exists") from exc
            row = cursor.fetchone()
            if row is None:
                raise RuntimeError("branch_insert_returned_no_row")
            branch_id, code, name, branch_status = row
            cursor.execute(
                """
                INSERT INTO branch_events
                    (company_id, branch_id, actor_user_id, action,
                     previous_status, new_status)
                VALUES (%s, %s, %s, 'created', NULL, 'active')
                """,
                (company_id, branch_id, actor_id),
            )
    return BranchResult(str(branch_id), str(company_id), code, name, branch_status)


def deactivate_branch(
    *, company_id: str, branch_id: str, issuer: str, subject: str,
    connect: Callable | None = None,
) -> BranchResult:
    if not settings.database_url and connect is None:
        raise BranchManagementNotConfigured("database_not_configured")
    if not issuer.strip() or not subject.strip():
        raise BranchManagementDenied("verified_identity_required")
    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            actor_id = _actor(cursor, issuer, subject, company_id)
            cursor.execute(
                """
                SELECT id, branch_code, branch_name, status
                FROM branches
                WHERE company_id = %s AND id = %s
                FOR UPDATE
                """,
                (company_id, branch_id),
            )
            row = cursor.fetchone()
            if row is None:
                raise BranchNotFound("branch_not_found")
            if row[3] != "active":
                raise BranchAlreadyInactive("branch_not_active")
            cursor.execute(
                "SELECT count(*) FROM branches WHERE company_id = %s AND status = 'active'",
                (company_id,),
            )
            if cursor.fetchone()[0] <= 1:
                raise LastActiveBranch("cannot_deactivate_last_active_branch")
            cursor.execute(
                """
                UPDATE branches SET status = 'inactive', updated_at = now()
                WHERE company_id = %s AND id = %s AND status = 'active'
                RETURNING id
                """,
                (company_id, branch_id),
            )
            if cursor.fetchone() is None:
                raise BranchAlreadyInactive("branch_not_active")
            cursor.execute(
                """
                INSERT INTO branch_events
                    (company_id, branch_id, actor_user_id, action,
                     previous_status, new_status)
                VALUES (%s, %s, %s, 'deactivated', 'active', 'inactive')
                """,
                (company_id, branch_id, actor_id),
            )
    return BranchResult(str(row[0]), str(company_id), row[1], row[2], "inactive")

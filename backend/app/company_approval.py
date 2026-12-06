"""Audited company approval decisions by explicitly provisioned platform admins."""
from dataclasses import dataclass
from typing import Callable

import psycopg

from app.config import settings


class ApprovalNotConfigured(Exception):
    pass


class PlatformAdminRequired(Exception):
    pass


class CompanyNotFound(Exception):
    pass


class CompanyNotPending(Exception):
    pass


class SelfApprovalDenied(Exception):
    pass


@dataclass(frozen=True)
class ApprovalResult:
    company_id: str
    previous_status: str
    new_status: str
    decision: str


def decide_company(
    company_id: str,
    *,
    issuer: str,
    subject: str,
    decision: str,
    reason: str | None = None,
    connect: Callable | None = None,
) -> ApprovalResult:
    """Approve/reject one pending company; admin authorization and audit are atomic."""
    if not settings.database_url and connect is None:
        raise ApprovalNotConfigured("database_not_configured")
    if not issuer.strip() or not subject.strip():
        raise ValueError("verified_identity_required")
    if decision not in ("approve", "reject"):
        raise ValueError("invalid_approval_decision")
    if decision == "reject" and (not reason or not reason.strip()):
        raise ValueError("rejection_reason_required")

    new_status = "active" if decision == "approve" else "suspended"
    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT u.id
                FROM app_users AS u
                JOIN auth_identities AS i ON i.user_id = u.id
                JOIN platform_admins AS pa ON pa.user_id = u.id
                WHERE i.issuer = %s AND i.subject = %s
                  AND u.status = 'active' AND pa.status = 'active'
                FOR UPDATE OF u
                """,
                (issuer, subject),
            )
            admin_row = cursor.fetchone()
            if admin_row is None:
                raise PlatformAdminRequired("active_platform_admin_required")
            actor_user_id = admin_row[0]

            cursor.execute(
                "SELECT status FROM companies WHERE id = %s FOR UPDATE",
                (company_id,),
            )
            company_row = cursor.fetchone()
            if company_row is None:
                raise CompanyNotFound("company_not_found")
            previous_status = company_row[0]
            if previous_status != "pending":
                raise CompanyNotPending("company_not_pending")

            cursor.execute(
                """
                SELECT EXISTS (
                    SELECT 1 FROM company_memberships
                    WHERE company_id = %s AND user_id = %s AND role = 'owner'
                )
                """,
                (company_id, actor_user_id),
            )
            if cursor.fetchone()[0]:
                raise SelfApprovalDenied("cannot_review_own_company")

            cursor.execute(
                """
                UPDATE companies
                SET status = %s, updated_at = now()
                WHERE id = %s AND status = 'pending'
                RETURNING id
                """,
                (new_status, company_id),
            )
            if cursor.fetchone() is None:
                raise CompanyNotPending("company_not_pending")

            cursor.execute(
                """
                INSERT INTO company_approval_events
                    (company_id, actor_user_id, decision, previous_status,
                     new_status, reason)
                VALUES (%s, %s, %s, %s, %s, %s)
                RETURNING id
                """,
                (company_id, actor_user_id, decision, previous_status, new_status,
                 reason.strip() if reason else None),
            )
            cursor.fetchone()

    return ApprovalResult(
        company_id=str(company_id),
        previous_status=previous_status,
        new_status=new_status,
        decision=decision,
    )

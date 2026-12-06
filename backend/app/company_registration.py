"""Atomic company + owner membership + first branch provisioning.

This service accepts only verified OIDC issuer/subject claims from the auth
boundary. The matching app_users row must already be provisioned by a trusted
identity lifecycle process. No client-supplied user ID or role is accepted.
"""
from dataclasses import dataclass
from typing import Callable

import psycopg

from app.config import settings
from app.schemas.company import CompanyRegistrationInput


class IdentityNotProvisioned(Exception):
    """Verified external identity has no trusted internal user mapping."""


class RegistrationNotConfigured(Exception):
    """Database connection is not configured."""


@dataclass(frozen=True)
class CompanyRegistrationResult:
    company_id: str
    membership_id: str
    branch_id: str
    company_status: str


def register_company(
    payload: CompanyRegistrationInput,
    *,
    issuer: str,
    subject: str,
    connect: Callable | None = None,
) -> CompanyRegistrationResult:
    """Create a pending company, its owner membership, and its first branch atomically."""
    if not settings.database_url and connect is None:
        raise RegistrationNotConfigured("database_not_configured")
    if not issuer.strip() or not subject.strip():
        raise ValueError("verified_identity_required")

    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT u.id
                FROM app_users AS u
                JOIN auth_identities AS i ON i.user_id = u.id
                WHERE i.issuer = %s AND i.subject = %s AND u.status = 'active'
                """,
                (issuer, subject),
            )
            identity_row = cursor.fetchone()
            if identity_row is None:
                raise IdentityNotProvisioned("identity_not_provisioned")
            user_id = identity_row[0]

            cursor.execute(
                """
                INSERT INTO companies (legal_name, gstin, status)
                VALUES (%s, %s, 'pending')
                RETURNING id, status
                """,
                (payload.company_name, payload.gstin),
            )
            company_id, company_status = cursor.fetchone()

            cursor.execute(
                """
                INSERT INTO company_memberships
                    (company_id, user_id, role, status, activated_at)
                VALUES (%s, %s, 'owner', 'active', now())
                RETURNING id
                """,
                (company_id, user_id),
            )
            membership_id = cursor.fetchone()[0]

            cursor.execute(
                """
                INSERT INTO branches (company_id, branch_code, branch_name, status)
                VALUES (%s, %s, %s, 'active')
                RETURNING id
                """,
                (company_id, payload.first_branch_code, payload.first_branch_name),
            )
            branch_id = cursor.fetchone()[0]

        # The connection context commits only after all three inserts succeed.
    return CompanyRegistrationResult(
        company_id=str(company_id),
        membership_id=str(membership_id),
        branch_id=str(branch_id),
        company_status=company_status,
    )

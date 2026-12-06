"""Trusted, idempotent provisioning of an internal user for a verified OIDC identity.

Call only after the authentication boundary has cryptographically verified the
issuer and subject. Never expose this service to arbitrary client-supplied claims.
"""
from dataclasses import dataclass
from typing import Callable

import psycopg

from app.config import settings


class IdentityProvisioningNotConfigured(Exception):
    """Database connection is not configured."""


class IdentityProvisioningConflict(Exception):
    """The verified identity could not be safely mapped."""


@dataclass(frozen=True)
class ProvisionedIdentity:
    user_id: str
    created: bool


def provision_verified_identity(
    *,
    issuer: str,
    subject: str,
    connect: Callable | None = None,
) -> ProvisionedIdentity:
    """Create an internal user + identity mapping, or return the existing mapping.

    Only the verified OIDC issuer/subject pair is used. Profile claims are
    deliberately not copied into account records by this minimal foundation.
    """
    if not settings.database_url and connect is None:
        raise IdentityProvisioningNotConfigured("database_not_configured")
    if not isinstance(issuer, str) or not issuer.strip():
        raise ValueError("verified_identity_required")
    if not isinstance(subject, str) or not subject.strip():
        raise ValueError("verified_identity_required")

    connector = connect or psycopg.connect
    with connector(settings.database_url, connect_timeout=3) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT u.id, u.status
                FROM auth_identities AS i
                JOIN app_users AS u ON u.id = i.user_id
                WHERE i.issuer = %s AND i.subject = %s
                """,
                (issuer, subject),
            )
            existing = cursor.fetchone()
            if existing is not None:
                user_id, status = existing
                if status != "active":
                    raise IdentityProvisioningConflict("internal_user_not_active")
                return ProvisionedIdentity(user_id=str(user_id), created=False)

            cursor.execute(
                """
                INSERT INTO app_users (status)
                VALUES ('active')
                RETURNING id
                """
            )
            user_id = cursor.fetchone()[0]
            try:
                cursor.execute(
                    """
                    INSERT INTO auth_identities (user_id, issuer, subject)
                    VALUES (%s, %s, %s)
                    RETURNING id
                    """,
                    (user_id, issuer, subject),
                )
                cursor.fetchone()
            except psycopg.errors.UniqueViolation as exc:
                # A concurrent request may have provisioned the same identity.
                # Abort this transaction; never guess or attach it to another user.
                raise IdentityProvisioningConflict("identity_mapping_conflict") from exc

    return ProvisionedIdentity(user_id=str(user_id), created=True)

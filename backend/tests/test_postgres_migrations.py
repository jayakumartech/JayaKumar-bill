"""Real PostgreSQL smoke test for the complete schema migration chain."""
import os
from pathlib import Path

import psycopg
import pytest


def test_all_migrations_apply_and_pending_invites_are_unique():
    dsn = os.environ.get("MIGRATION_TEST_DATABASE_URL")
    if not dsn:
        return

    migration_dir = Path(__file__).resolve().parents[1] / "migrations"
    migrations = sorted(migration_dir.glob("[0-9][0-9][0-9]_*.sql"))
    assert [p.name for p in migrations] == [
        "001_identity_membership_branch.sql",
        "002_platform_company_approval.sql",
        "003_branch_management.sql",
        "004_membership_events.sql",
        "005_member_invitations.sql",
        "006_pending_invitation_uniqueness.sql",
    ]

    with psycopg.connect(dsn, autocommit=True) as conn:
        with conn.cursor() as cur:
            # Apply the schema up to invitations, then seed an expired pending
            # row so migration 006 must transition it and write its audit event.
            for migration in migrations[:5]:
                cur.execute(migration.read_text(encoding="utf-8"))

            cur.execute("""
                INSERT INTO app_users (display_name, email)
                VALUES ('Migration Test Owner', 'owner@example.test')
                RETURNING id
            """)
            owner_id = cur.fetchone()[0]
            cur.execute("""
                INSERT INTO companies (legal_name, status)
                VALUES ('Migration Test Company', 'active')
                RETURNING id
            """)
            company_id = cur.fetchone()[0]
            cur.execute("""
                INSERT INTO branches (company_id, branch_code, branch_name)
                VALUES (%s, 'MAIN', 'Main Branch')
                RETURNING id
            """, (company_id,))
            branch_id = cur.fetchone()[0]

            cur.execute("""
                INSERT INTO member_invitations
                    (company_id, email, role, token_hash, invited_by,
                     created_at, expires_at)
                VALUES (%s, 'expired@example.test', 'billing_staff', %s, %s,
                        now() - interval '8 days', now() - interval '1 day')
                RETURNING id
            """, (company_id, "d" * 64, owner_id))
            expired_invite_id = cur.fetchone()[0]

            cur.execute(migrations[5].read_text(encoding="utf-8"))

            cur.execute("""
                SELECT status FROM member_invitations WHERE id=%s
            """, (expired_invite_id,))
            assert cur.fetchone()[0] == "expired"

            cur.execute("""
                SELECT action, actor_user_id
                FROM invitation_events WHERE invitation_id=%s
            """, (expired_invite_id,))
            event = cur.fetchone()
            assert event is not None
            assert event[0] == "expired"
            assert str(event[1]) == str(owner_id)

            cur.execute("""
                INSERT INTO member_invitations
                    (company_id, email, role, token_hash, invited_by, expires_at)
                VALUES (%s, 'staff@example.test', 'billing_staff', %s, %s,
                        now() + interval '7 days')
                RETURNING id
            """, (company_id, "a" * 64, owner_id))
            first_invite_id = cur.fetchone()[0]

            cur.execute("""
                INSERT INTO member_invitation_branches
                    (company_id, invitation_id, branch_id)
                VALUES (%s, %s, %s)
            """, (company_id, first_invite_id, branch_id))

            # A second pending invitation for the same company/email must fail.
            try:
                cur.execute("""
                    INSERT INTO member_invitations
                        (company_id, email, role, token_hash, invited_by, expires_at)
                    VALUES (%s, 'staff@example.test', 'manager', %s, %s,
                            now() + interval '7 days')
                """, (company_id, "b" * 64, owner_id))
            except psycopg.errors.UniqueViolation:
                pass
            else:
                raise AssertionError("duplicate pending invitation was accepted")

            # Once the first invite is no longer pending, a new invite is allowed.
            cur.execute("""
                UPDATE member_invitations SET status='revoked'
                WHERE id=%s
            """, (first_invite_id,))
            cur.execute("""
                INSERT INTO member_invitations
                    (company_id, email, role, token_hash, invited_by, expires_at)
                VALUES (%s, 'staff@example.test', 'manager', %s, %s,
                        now() + interval '7 days')
            """, (company_id, "c" * 64, owner_id))

            cur.execute("""
                SELECT to_regclass('public.invitation_events'),
                       to_regclass('public.membership_events'),
                       to_regclass('public.branch_events'),
                       to_regclass('public.member_invitations_one_pending_per_email')
            """)
            assert all(cur.fetchone())



def test_postgres_membership_scope_uses_only_active_assigned_branches():
    """Exercise authorization SQL against PostgreSQL, not only mocked cursors."""
    dsn = os.environ.get("MIGRATION_TEST_DATABASE_URL")
    if not dsn:
        return

    from app.authorization import (
        AuthorizationDenied, BusinessRole, Permission,
        require_branch_access, require_permission,
    )
    from app.db_authorization import AccessContextNotFound, load_access_context

    with psycopg.connect(dsn, autocommit=True) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT c.id, u.id
                FROM companies c
                JOIN app_users u ON u.email='owner@example.test'
                WHERE c.legal_name='Migration Test Company'
            """)
            company_id, owner_id = cur.fetchone()
            cur.execute("""
                INSERT INTO auth_identities (user_id, issuer, subject)
                VALUES (%s, 'https://issuer.example.test', 'owner-subject')
                ON CONFLICT (issuer, subject) DO NOTHING
            """, (owner_id,))
            cur.execute("""
                INSERT INTO company_memberships (company_id, user_id, role, status)
                VALUES (%s, %s, 'owner', 'active')
                ON CONFLICT (company_id, user_id) DO NOTHING
            """, (company_id, owner_id))
            cur.execute("""
                SELECT id FROM company_memberships
                WHERE company_id=%s AND user_id=%s
            """, (company_id, owner_id))
            owner_membership_id = cur.fetchone()[0]

            cur.execute("""
                INSERT INTO app_users (display_name, email)
                VALUES ('Integration Manager', 'manager@example.test')
                RETURNING id
            """)
            manager_id = cur.fetchone()[0]
            cur.execute("""
                INSERT INTO auth_identities (user_id, issuer, subject)
                VALUES (%s, 'https://issuer.example.test', 'manager-subject')
            """, (manager_id,))
            cur.execute("""
                INSERT INTO company_memberships (company_id, user_id, role, status)
                VALUES (%s, %s, 'manager', 'active')
                RETURNING id
            """, (company_id, manager_id))
            membership_id = cur.fetchone()[0]

            cur.execute("""
                INSERT INTO branches (company_id, branch_code, branch_name, status)
                VALUES (%s, 'AUTH-ACTIVE', 'Authorization Active Branch', 'active')
                RETURNING id
            """, (company_id,))
            active_branch_id = cur.fetchone()[0]
            cur.execute("""
                INSERT INTO branches (company_id, branch_code, branch_name, status)
                VALUES (%s, 'AUTH-INACTIVE', 'Authorization Inactive Branch', 'inactive')
                RETURNING id
            """, (company_id,))
            inactive_branch_id = cur.fetchone()[0]
            cur.execute("""
                INSERT INTO branch_memberships (company_id, branch_id, membership_id)
                VALUES (%s, %s, %s), (%s, %s, %s)
            """, (company_id, active_branch_id, membership_id,
                  company_id, inactive_branch_id, membership_id))

    def connect_db(*args, **kwargs):
        return psycopg.connect(dsn, **kwargs)

    manager_access = load_access_context(
        issuer="https://issuer.example.test", subject="manager-subject",
        company_id=str(company_id), connect=connect_db,
    )
    assert manager_access.context.role is BusinessRole.MANAGER
    assert manager_access.active_branch_ids == (str(active_branch_id),)
    require_branch_access(manager_access.context, str(active_branch_id))
    with pytest.raises(AuthorizationDenied, match="branch_access_denied"):
        require_branch_access(manager_access.context, str(inactive_branch_id))
    with pytest.raises(AuthorizationDenied, match="permission_denied"):
        require_permission(manager_access.context, Permission.USERS_MANAGE)

    # Member-management mutations must remain inside the actor's company.
    from app.member_updates import MemberUpdateNotFound, update_member

    with psycopg.connect(dsn, autocommit=True) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO companies (legal_name, status)
                VALUES ('Member Scope Other Company', 'active')
                RETURNING id
            """)
            foreign_company_id = cur.fetchone()[0]
            cur.execute("""
                INSERT INTO branches (company_id, branch_code, branch_name, status)
                VALUES (%s, 'FOREIGN', 'Foreign Branch', 'active')
                RETURNING id
            """, (foreign_company_id,))
            foreign_branch_id = cur.fetchone()[0]
            cur.execute("""
                INSERT INTO app_users (display_name, email)
                VALUES ('Foreign Company Staff', 'foreign-staff@example.test')
                RETURNING id
            """)
            foreign_user_id = cur.fetchone()[0]
            cur.execute("""
                INSERT INTO company_memberships (company_id, user_id, role, status)
                VALUES (%s, %s, 'billing_staff', 'active')
                RETURNING id
            """, (foreign_company_id, foreign_user_id))
            foreign_membership_id = cur.fetchone()[0]

    with pytest.raises(ValueError, match="branch_not_active_or_not_in_company"):
        update_member(
            company_id=str(company_id), membership_id=str(owner_membership_id),
            issuer="https://issuer.example.test", subject="owner-subject",
            new_role="accountant", branch_ids=[str(foreign_branch_id)],
            connect=connect_db,
        )

    with pytest.raises(MemberUpdateNotFound):
        update_member(
            company_id=str(company_id), membership_id=str(foreign_membership_id),
            issuer="https://issuer.example.test", subject="owner-subject",
            new_role="accountant", branch_ids=[str(active_branch_id)],
            connect=connect_db,
        )

    # Failed cross-company attempts must not mutate the original membership.
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT role FROM company_memberships WHERE id=%s", (membership_id,))
            assert cur.fetchone()[0] == "manager"

    # Owners cannot edit their own membership; admins cannot grant admin.
    from app.member_updates import MemberUpdateDenied, update_member

    with psycopg.connect(dsn, autocommit=True) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO app_users (display_name, email)
                VALUES ('Integration Admin', 'admin@example.test')
                RETURNING id
            """)
            admin_id = cur.fetchone()[0]
            cur.execute("""
                INSERT INTO auth_identities (user_id, issuer, subject)
                VALUES (%s, 'https://issuer.example.test', 'admin-subject')
            """, (admin_id,))
            cur.execute("""
                INSERT INTO company_memberships (company_id, user_id, role, status)
                VALUES (%s, %s, 'admin', 'active')
            """, (company_id, admin_id))
            cur.execute("""
                INSERT INTO app_users (display_name, email)
                VALUES ('Integration Staff', 'staff@example.test')
                RETURNING id
            """)
            staff_id = cur.fetchone()[0]
            cur.execute("""
                INSERT INTO company_memberships (company_id, user_id, role, status)
                VALUES (%s, %s, 'billing_staff', 'active')
                RETURNING id
            """, (company_id, staff_id))
            staff_membership_id = cur.fetchone()[0]

    with pytest.raises(MemberUpdateDenied, match="cannot_edit_own_membership"):
        update_member(
            company_id=str(company_id), membership_id=str(membership_id),
            issuer="https://issuer.example.test", subject="owner-subject",
            new_role="accountant", branch_ids=[str(active_branch_id)],
            connect=connect_db,
        )

    with pytest.raises(MemberUpdateDenied, match="admin_cannot_manage_admin_or_grant_admin"):
        update_member(
            company_id=str(company_id), membership_id=str(staff_membership_id),
            issuer="https://issuer.example.test", subject="admin-subject",
            new_role="admin", branch_ids=[str(active_branch_id)],
            connect=connect_db,
        )

    with pytest.raises(MemberUpdateDenied, match="owner_membership_requires_ownership_transfer"):
        update_member(
            company_id=str(company_id), membership_id=str(owner_membership_id),
            issuer="https://issuer.example.test", subject="admin-subject",
            new_role="manager", branch_ids=[str(active_branch_id)],
            connect=connect_db,
        )

    # A valid identity in one company must not gain access by changing company_id.
    with psycopg.connect(dsn, autocommit=True) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO companies (legal_name, status)
                VALUES ('Authorization Other Company', 'active')
                RETURNING id
            """)
            other_company_id = cur.fetchone()[0]
    with pytest.raises(AccessContextNotFound, match="active_company_membership_required"):
        load_access_context(
            issuer="https://issuer.example.test", subject="manager-subject",
            company_id=str(other_company_id), connect=connect_db,
        )

    # Suspended memberships must no longer produce an authorization context.
    with psycopg.connect(dsn, autocommit=True) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                UPDATE company_memberships SET status='suspended'
                WHERE id=%s
            """, (membership_id,))
    with pytest.raises(AccessContextNotFound, match="active_company_membership_required"):
        load_access_context(
            issuer="https://issuer.example.test", subject="manager-subject",
            company_id=str(company_id), connect=connect_db,
        )

    owner_access = load_access_context(
        issuer="https://issuer.example.test", subject="owner-subject",
        company_id=str(company_id), connect=connect_db,
    )
    assert owner_access.context.role is BusinessRole.OWNER
    # Owners have company-wide scope even when they have no branch assignment.
    require_branch_access(owner_access.context, str(inactive_branch_id))

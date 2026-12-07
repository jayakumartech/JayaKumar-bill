"""Real PostgreSQL smoke test for the complete schema migration chain."""
import hashlib
import json
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier
from uuid import uuid4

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
            company_id=str(company_id), membership_id=str(membership_id),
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
            company_id=str(company_id), membership_id=str(owner_membership_id),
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



def test_postgres_concurrent_invitation_acceptance_is_single_winner():
    """Two real PostgreSQL sessions racing one token must create one membership."""
    dsn = os.environ.get("MIGRATION_TEST_DATABASE_URL")
    if not dsn:
        pytest.skip("MIGRATION_TEST_DATABASE_URL is required for PostgreSQL concurrency testing")

    from app import invitation_acceptance as service

    suffix = uuid4().hex
    email = f"invite-{suffix}@example.test"
    issuer = "https://issuer.example.test"
    subject = f"concurrent-invite-{suffix}"
    token = uuid4().hex + uuid4().hex
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()

    # Seed an isolated company, branch, invited identity, and pending invitation.
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO app_users (display_name, email) VALUES (%s, %s) RETURNING id",
                ("Concurrency Test Owner", f"owner-{suffix}@example.test"),
            )
            owner_id = cur.fetchone()[0]
            cur.execute(
                "INSERT INTO companies (legal_name, status) VALUES (%s, 'active') RETURNING id",
                (f"Concurrency Test Company {suffix}",),
            )
            company_id = cur.fetchone()[0]
            cur.execute(
                """INSERT INTO branches (company_id, branch_code, branch_name, status)
                   VALUES (%s, %s, 'Concurrency Branch', 'active') RETURNING id""",
                (company_id, f"CC-{suffix[:12]}"),
            )
            branch_id = cur.fetchone()[0]
            cur.execute(
                "INSERT INTO app_users (display_name, email, status) VALUES (%s, %s, 'active') RETURNING id",
                ("Concurrency Invitee", email),
            )
            invitee_id = cur.fetchone()[0]
            cur.execute(
                "INSERT INTO auth_identities (user_id, issuer, subject) VALUES (%s, %s, %s)",
                (invitee_id, issuer, subject),
            )
            cur.execute(
                """INSERT INTO member_invitations
                   (company_id, email, role, token_hash, status, invited_by, expires_at)
                   VALUES (%s, %s, 'manager', %s, 'pending', %s, now() + interval '1 day')
                   RETURNING id""",
                (company_id, email, token_hash, owner_id),
            )
            invitation_id = cur.fetchone()[0]
            cur.execute(
                """INSERT INTO member_invitation_branches (company_id, invitation_id, branch_id)
                   VALUES (%s, %s, %s)""",
                (company_id, invitation_id, branch_id),
            )

    start = Barrier(2)

    def accept_once():
        start.wait(timeout=10)

        def connect_db(*args, **kwargs):
            # Each worker opens an independent PostgreSQL connection/transaction.
            return psycopg.connect(dsn, **kwargs)

        try:
            accepted = service.accept_invitation(
                token=token,
                issuer=issuer,
                subject=subject,
                verified_email=email,
                connect=connect_db,
            )
            return ("accepted", accepted)
        except service.InvitationAcceptanceConflict:
            return ("conflict", None)

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(lambda _: accept_once(), range(2)))

    assert sorted(result for result, _ in outcomes) == ["accepted", "conflict"]
    accepted = next(value for result, value in outcomes if result == "accepted")
    assert accepted.company_id == str(company_id)
    assert accepted.role == "manager"
    assert accepted.assigned_branch_ids == (str(branch_id),)

    # Verify persisted state after both independent transactions have finished.
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT status, accepted_by FROM member_invitations WHERE id=%s", (invitation_id,))
            invitation_status, accepted_by = cur.fetchone()
            assert invitation_status == "accepted"
            assert str(accepted_by) == str(invitee_id)

            cur.execute(
                "SELECT count(*) FROM company_memberships WHERE company_id=%s AND user_id=%s",
                (company_id, invitee_id),
            )
            assert cur.fetchone()[0] == 1

            cur.execute(
                """SELECT count(*) FROM branch_memberships bm
                   JOIN company_memberships cm ON cm.id=bm.membership_id
                   WHERE cm.company_id=%s AND cm.user_id=%s AND bm.branch_id=%s""",
                (company_id, invitee_id, branch_id),
            )
            assert cur.fetchone()[0] == 1

            cur.execute(
                """SELECT count(*) FROM invitation_events
                   WHERE invitation_id=%s AND action='accepted'""",
                (invitation_id,),
            )
            assert cur.fetchone()[0] == 1


def test_postgres_company_branch_member_security_and_audit():
    """Verify real PostgreSQL tenant boundaries and atomic member/branch audit writes."""
    dsn = os.environ.get("MIGRATION_TEST_DATABASE_URL")
    if not dsn:
        pytest.skip("MIGRATION_TEST_DATABASE_URL is required for PostgreSQL security testing")

    from app.branch_management import (
        BranchNotFound, LastActiveBranch, create_branch, deactivate_branch,
    )
    from app.db_authorization import AccessContextNotFound, load_access_context
    from app.member_directory import MemberDirectoryDenied, list_members
    from app.member_updates import update_member

    suffix = uuid4().hex
    issuer = "https://security-test.example.test"
    owner_subject = f"owner-{suffix}"
    manager_subject = f"manager-{suffix}"

    # Create two isolated tenants so every negative test uses real foreign IDs.
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO app_users (display_name, email) VALUES (%s, %s) RETURNING id",
                ("Security Test Owner", f"owner-{suffix}@example.test"),
            )
            owner_id = cur.fetchone()[0]
            cur.execute(
                "INSERT INTO auth_identities (user_id, issuer, subject) VALUES (%s, %s, %s)",
                (owner_id, issuer, owner_subject),
            )
            cur.execute(
                "INSERT INTO companies (legal_name, status) VALUES (%s, 'active') RETURNING id",
                (f"Security Test Company {suffix}",),
            )
            company_id = cur.fetchone()[0]
            cur.execute(
                """INSERT INTO company_memberships (company_id, user_id, role, status)
                   VALUES (%s, %s, 'owner', 'active') RETURNING id""",
                (company_id, owner_id),
            )
            owner_membership_id = cur.fetchone()[0]
            cur.execute(
                """INSERT INTO branches (company_id, branch_code, branch_name, status)
                   VALUES (%s, %s, 'Primary Branch', 'active') RETURNING id""",
                (company_id, f"SEC-{suffix[:12]}-A"),
            )
            primary_branch_id = cur.fetchone()[0]
            cur.execute(
                """INSERT INTO branches (company_id, branch_code, branch_name, status)
                   VALUES (%s, %s, 'Secondary Branch', 'active') RETURNING id""",
                (company_id, f"SEC-{suffix[:12]}-B"),
            )
            secondary_branch_id = cur.fetchone()[0]

            cur.execute(
                "INSERT INTO app_users (display_name, email) VALUES (%s, %s) RETURNING id",
                ("Security Test Manager", f"manager-{suffix}@example.test"),
            )
            manager_id = cur.fetchone()[0]
            cur.execute(
                "INSERT INTO auth_identities (user_id, issuer, subject) VALUES (%s, %s, %s)",
                (manager_id, issuer, manager_subject),
            )
            cur.execute(
                """INSERT INTO company_memberships (company_id, user_id, role, status)
                   VALUES (%s, %s, 'manager', 'active') RETURNING id""",
                (company_id, manager_id),
            )
            manager_membership_id = cur.fetchone()[0]
            cur.execute(
                """INSERT INTO branch_memberships (company_id, branch_id, membership_id)
                   VALUES (%s, %s, %s)""",
                (company_id, primary_branch_id, manager_membership_id),
            )

            cur.execute(
                "INSERT INTO companies (legal_name, status) VALUES (%s, 'active') RETURNING id",
                (f"Foreign Security Company {suffix}",),
            )
            foreign_company_id = cur.fetchone()[0]
            cur.execute(
                """INSERT INTO branches (company_id, branch_code, branch_name, status)
                   VALUES (%s, %s, 'Foreign Branch', 'active') RETURNING id""",
                (foreign_company_id, f"FOR-{suffix[:12]}"),
            )
            foreign_branch_id = cur.fetchone()[0]

    def connect_db(*args, **kwargs):
        return psycopg.connect(dsn, **kwargs)

    # Manager is restricted to its own company and assigned active branch.
    manager_access = load_access_context(
        issuer=issuer, subject=manager_subject, company_id=str(company_id),
        connect=connect_db,
    )
    assert manager_access.active_branch_ids == (str(primary_branch_id),)
    with pytest.raises(AccessContextNotFound):
        load_access_context(
            issuer=issuer, subject=manager_subject, company_id=str(foreign_company_id),
            connect=connect_db,
        )
    with pytest.raises(MemberDirectoryDenied):
        list_members(
            company_id=str(company_id), issuer=issuer, subject=manager_subject,
            connect=connect_db,
        )

    # Owner can move the member's assignment; role, branch links, and audit
    # history must be committed together.
    updated = update_member(
        company_id=str(company_id), membership_id=str(manager_membership_id),
        issuer=issuer, subject=owner_subject, new_role="accountant",
        branch_ids=[str(secondary_branch_id)], connect=connect_db,
    )
    assert updated["role"] == "accountant"
    assert updated["assigned_branch_ids"] == [str(secondary_branch_id)]

    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT role FROM company_memberships WHERE id=%s",
                (manager_membership_id,),
            )
            assert cur.fetchone()[0] == "accountant"
            cur.execute(
                "SELECT branch_id::text FROM branch_memberships WHERE membership_id=%s",
                (manager_membership_id,),
            )
            assert [row[0] for row in cur.fetchall()] == [str(secondary_branch_id)]
            cur.execute(
                """SELECT actor_user_id, previous_role, new_role,
                          previous_branch_ids, new_branch_ids
                   FROM membership_events WHERE membership_id=%s""",
                (manager_membership_id,),
            )
            event = cur.fetchone()
            assert event is not None
            assert str(event[0]) == str(owner_id)
            assert event[1:3] == ("manager", "accountant")
            old_branches = json.loads(event[3]) if isinstance(event[3], str) else event[3]
            new_branches = json.loads(event[4]) if isinstance(event[4], str) else event[4]
            assert old_branches == [str(primary_branch_id)]
            assert new_branches == [str(secondary_branch_id)]

    # A foreign-company branch ID is rejected before any membership or audit
    # mutation; the prior valid state must remain intact.
    with pytest.raises(ValueError, match="branch_not_active_or_not_in_company"):
        update_member(
            company_id=str(company_id), membership_id=str(manager_membership_id),
            issuer=issuer, subject=owner_subject, new_role="manager",
            branch_ids=[str(foreign_branch_id)], connect=connect_db,
        )
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT role FROM company_memberships WHERE id=%s",
                (manager_membership_id,),
            )
            assert cur.fetchone()[0] == "accountant"
            cur.execute(
                "SELECT count(*) FROM membership_events WHERE membership_id=%s",
                (manager_membership_id,),
            )
            assert cur.fetchone()[0] == 1

    # Branch creation/deactivation must write their audit rows in the same
    # transaction, and foreign IDs / last-active-branch attempts must fail.
    created = create_branch(
        company_id=str(company_id), issuer=issuer, subject=owner_subject,
        branch_code=f"SEC-{suffix[:12]}-C", branch_name="Lifecycle Test Branch",
        connect=connect_db,
    )
    assert created.status == "active"
    deactivated = deactivate_branch(
        company_id=str(company_id), branch_id=created.branch_id,
        issuer=issuer, subject=owner_subject, connect=connect_db,
    )
    assert deactivated.status == "inactive"

    with pytest.raises(BranchNotFound):
        deactivate_branch(
            company_id=str(company_id), branch_id=str(foreign_branch_id),
            issuer=issuer, subject=owner_subject, connect=connect_db,
        )

    # Secondary branch is the only remaining active branch after the new
    # lifecycle branch was deactivated; attempting to deactivate it is denied.
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE branches SET status='inactive' WHERE id=%s",
                (primary_branch_id,),
            )
    with pytest.raises(LastActiveBranch):
        deactivate_branch(
            company_id=str(company_id), branch_id=str(secondary_branch_id),
            issuer=issuer, subject=owner_subject, connect=connect_db,
        )

    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """SELECT action, previous_status, new_status
                   FROM branch_events WHERE branch_id=%s ORDER BY created_at""",
                (created.branch_id,),
            )
            assert cur.fetchall() == [
                ("created", None, "active"),
                ("deactivated", "active", "inactive"),
            ]
            cur.execute(
                "SELECT status FROM branches WHERE id=%s",
                (secondary_branch_id,),
            )
            assert cur.fetchone()[0] == "active"

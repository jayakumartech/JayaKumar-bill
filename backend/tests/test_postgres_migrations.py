"""Real PostgreSQL smoke test for the complete schema migration chain."""
import os
from pathlib import Path

import psycopg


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

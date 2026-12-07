-- Enforce at most one pending invitation for a company/email pair.
-- Apply after migration 005. Before applying, resolve any duplicate pending
-- rows; this migration intentionally fails rather than silently discarding invites.
BEGIN;

UPDATE member_invitations
SET status='expired', updated_at=now()
WHERE status='pending' AND expires_at <= now();

CREATE UNIQUE INDEX IF NOT EXISTS member_invitations_one_pending_per_email
    ON member_invitations(company_id, email)
    WHERE status='pending';

COMMIT;

-- Application code also takes a transaction-scoped advisory lock for the
-- company/email pair and writes an 'expired' invitation event when it expires
-- a stale invitation. This index is the final concurrency safety net.

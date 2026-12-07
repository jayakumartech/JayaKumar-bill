-- Enforce at most one pending invitation for a company/email pair.
-- Apply after migration 005. Before applying, resolve any duplicate pending
-- rows; this migration intentionally fails rather than silently discarding invites.
BEGIN;

WITH expired AS (
    UPDATE member_invitations
    SET status='expired', updated_at=now()
    WHERE status='pending' AND expires_at <= now()
    RETURNING id, company_id, invited_by, email, role
)
INSERT INTO invitation_events
    (company_id, invitation_id, actor_user_id, action, email, role)
SELECT company_id, id, invited_by, 'expired', email, role
FROM expired;

CREATE UNIQUE INDEX IF NOT EXISTS member_invitations_one_pending_per_email
    ON member_invitations(company_id, email)
    WHERE status='pending';

COMMIT;

-- Application code also takes a transaction-scoped advisory lock for the
-- company/email pair and records expiry events when it expires stale invitations.
-- This index is the final concurrency safety net.

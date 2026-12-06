-- JayaKumar Bill: audited branch lifecycle.
-- Draft only; apply after migration 001 and 002 have been reviewed.
BEGIN;

CREATE TABLE IF NOT EXISTS branch_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    actor_user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
    action TEXT NOT NULL CHECK (action IN ('created', 'deactivated')),
    previous_status TEXT,
    new_status TEXT NOT NULL CHECK (new_status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT branch_events_branch_company_fk
        FOREIGN KEY (company_id, branch_id)
        REFERENCES branches(company_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS branch_events_company_created_idx
    ON branch_events(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS branch_events_branch_created_idx
    ON branch_events(branch_id, created_at DESC);

COMMIT;

-- Branch lifecycle actions and audit event inserts must occur in one transaction.
-- Do not expose update/delete operations for branch_events.

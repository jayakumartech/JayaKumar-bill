-- JayaKumar Bill: platform company review and immutable decision history.
-- Draft only. Apply after reviewing and selecting the production PostgreSQL provider.
BEGIN;

CREATE TABLE IF NOT EXISTS platform_admins (
    user_id UUID PRIMARY KEY REFERENCES app_users(id) ON DELETE RESTRICT,
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'disabled')),
    granted_by UUID REFERENCES app_users(id) ON DELETE RESTRICT,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    disabled_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS company_approval_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    actor_user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
    decision TEXT NOT NULL CHECK (decision IN ('approve', 'reject')),
    previous_status TEXT NOT NULL CHECK (previous_status = 'pending'),
    new_status TEXT NOT NULL CHECK (new_status IN ('active', 'suspended')),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT company_approval_rejection_reason CHECK (
        decision <> 'reject' OR length(trim(coalesce(reason, ''))) > 0
    )
);

CREATE INDEX IF NOT EXISTS company_approval_events_company_created_idx
    ON company_approval_events(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS company_approval_events_actor_created_idx
    ON company_approval_events(actor_user_id, created_at DESC);

COMMIT;

-- Platform admin grants must be performed by a trusted database operator or
-- separately authenticated platform-security workflow. Never accept admin
-- grants from company owners or client-supplied role fields.
-- Approval service locks the reviewer and pending company, prevents an owner
-- from reviewing their own company, changes status and writes the audit event
-- in one transaction. Do not update/delete approval events in application APIs.

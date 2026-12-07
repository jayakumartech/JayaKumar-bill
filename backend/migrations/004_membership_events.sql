-- Auditable member role and branch assignment changes. Draft; apply after 001.
BEGIN;
CREATE TABLE IF NOT EXISTS membership_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    actor_user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
    action TEXT NOT NULL CHECK (action IN ('updated')),
    previous_role TEXT NOT NULL,
    new_role TEXT NOT NULL,
    previous_branch_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    new_branch_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT membership_events_membership_company_fk
      FOREIGN KEY (company_id, membership_id)
      REFERENCES company_memberships(company_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS membership_events_company_created_idx
  ON membership_events(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS membership_events_membership_created_idx
  ON membership_events(membership_id, created_at DESC);
COMMIT;
-- Grant the application INSERT but not UPDATE/DELETE on this append-only table.

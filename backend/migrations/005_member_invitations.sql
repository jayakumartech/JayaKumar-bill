-- Secure, expiring member invitations. Draft; apply after migrations 001 and 004.
BEGIN;
CREATE TABLE IF NOT EXISTS member_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    email VARCHAR(320) NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin','manager','accountant','billing_staff','stock_manager')),
    token_hash CHAR(64) NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending','accepted','revoked','expired')),
    invited_by UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_by UUID REFERENCES app_users(id) ON DELETE RESTRICT,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT member_invitations_company_id_id_unique UNIQUE (company_id,id),
    CONSTRAINT member_invitations_email_normalized CHECK (email = lower(trim(email))),
    CONSTRAINT member_invitations_expiry CHECK (expires_at > created_at)
);
CREATE TABLE IF NOT EXISTS member_invitation_branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL,
    invitation_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    CONSTRAINT member_invitation_branches_unique UNIQUE (invitation_id,branch_id),
    CONSTRAINT member_invitation_branches_invite_fk
      FOREIGN KEY (company_id,invitation_id)
      REFERENCES member_invitations(company_id,id) ON DELETE RESTRICT,
    CONSTRAINT member_invitation_branches_branch_fk
      FOREIGN KEY (company_id,branch_id)
      REFERENCES branches(company_id,id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS invitation_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL,
    invitation_id UUID NOT NULL,
    actor_user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
    action TEXT NOT NULL CHECK (action IN ('created','revoked','accepted','expired')),
    email VARCHAR(320) NOT NULL,
    role TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT invitation_events_invite_fk
      FOREIGN KEY (company_id,invitation_id)
      REFERENCES member_invitations(company_id,id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS member_invitations_company_status_idx
  ON member_invitations(company_id,status,expires_at);
CREATE INDEX IF NOT EXISTS member_invitation_branches_invite_idx
  ON member_invitation_branches(invitation_id);
CREATE INDEX IF NOT EXISTS invitation_events_company_created_idx
  ON invitation_events(company_id,created_at DESC);
COMMIT;
-- Store only SHA-256 token hashes. Show the random raw token only once to the
-- authorized inviter; never log it. Do not send email until a delivery provider
-- and verified-address acceptance flow are configured.

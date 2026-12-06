-- JayaKumar Bill: tenant identity, company membership and branch scope.
-- PostgreSQL migration draft. Review and apply only after a database is selected.
-- This migration is intentionally provider-neutral; it does not depend on auth.users.

BEGIN;

CREATE TABLE IF NOT EXISTS app_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_name VARCHAR(160),
    email VARCHAR(320),
    phone_e164 VARCHAR(20),
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'disabled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- External identities are linked only by a trusted authentication flow.
-- Never accept issuer/subject linking from an unauthenticated client.
CREATE TABLE IF NOT EXISTS auth_identities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
    issuer TEXT NOT NULL,
    subject TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT auth_identities_issuer_subject_unique UNIQUE (issuer, subject),
    CONSTRAINT auth_identities_user_issuer_unique UNIQUE (user_id, issuer),
    CONSTRAINT auth_identities_issuer_nonempty CHECK (length(trim(issuer)) > 0),
    CONSTRAINT auth_identities_subject_nonempty CHECK (length(trim(subject)) > 0)
);

CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    legal_name VARCHAR(160) NOT NULL CHECK (length(trim(legal_name)) > 0),
    gstin CHAR(15),
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'active', 'suspended', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT companies_gstin_shape CHECK (
        gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'
    )
);

CREATE TABLE IF NOT EXISTS branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    branch_code VARCHAR(40) NOT NULL CHECK (length(trim(branch_code)) > 0),
    branch_name VARCHAR(160) NOT NULL CHECK (length(trim(branch_name)) > 0),
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT branches_company_id_id_unique UNIQUE (company_id, id),
    CONSTRAINT branches_company_code_unique UNIQUE (company_id, branch_code)
);

CREATE TABLE IF NOT EXISTS company_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
    role TEXT NOT NULL CHECK (
        role IN ('owner', 'admin', 'manager', 'accountant', 'billing_staff', 'stock_manager')
    ),
    status TEXT NOT NULL DEFAULT 'invited'
        CHECK (status IN ('invited', 'active', 'suspended', 'revoked')),
    invited_by UUID REFERENCES app_users(id) ON DELETE RESTRICT,
    activated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT company_memberships_company_user_unique UNIQUE (company_id, user_id),
    CONSTRAINT company_memberships_company_id_id_unique UNIQUE (company_id, id)
);

CREATE TABLE IF NOT EXISTS branch_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    assigned_by UUID REFERENCES app_users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT branch_memberships_unique UNIQUE (branch_id, membership_id),
    CONSTRAINT branch_memberships_branch_company_fk
        FOREIGN KEY (company_id, branch_id)
        REFERENCES branches(company_id, id) ON DELETE RESTRICT,
    CONSTRAINT branch_memberships_membership_company_fk
        FOREIGN KEY (company_id, membership_id)
        REFERENCES company_memberships(company_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS auth_identities_user_idx
    ON auth_identities(user_id);
CREATE INDEX IF NOT EXISTS company_memberships_user_status_idx
    ON company_memberships(user_id, status);
CREATE INDEX IF NOT EXISTS company_memberships_company_status_idx
    ON company_memberships(company_id, status);
CREATE INDEX IF NOT EXISTS branches_company_status_idx
    ON branches(company_id, status);
CREATE INDEX IF NOT EXISTS branch_memberships_membership_idx
    ON branch_memberships(membership_id);

COMMIT;

-- Application transaction requirements:
-- 1. Company registration creates company + active owner membership + first branch
--    atomically, after the identity is verified and any approval policy is met.
-- 2. Owner has company-wide branch scope in the authorization service; branch
--    assignments are not a substitute for checking active owner membership.
-- 3. Other roles require an active branch_memberships row for the requested branch.
-- 4. Every query must scope by company_id from trusted membership context.
-- 5. Identity linking, role changes, invitations and revocations require audited,
--    server-authorized transactions. Do not expose direct client table writes.
-- 6. At least one active owner per active company must be enforced by the
--    company activation/ownership transfer transaction (not by client validation).

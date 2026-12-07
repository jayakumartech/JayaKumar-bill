import pytest

from app.authorization import (
    AccessContext, AuthorizationDenied, BusinessRole, Permission, ROLE_PERMISSIONS,
    require_active_membership, require_branch_access, require_permission,
)


def context(role=BusinessRole.BILLING_STAFF, branches=frozenset({"branch-a"}), active=True):
    return AccessContext(
        user_id="user-1", company_id="company-1", role=role,
        assigned_branch_ids=branches, membership_active=active,
    )


def test_owner_can_access_any_branch_in_their_company_scope():
    require_branch_access(context(BusinessRole.OWNER, frozenset()), "branch-z")


@pytest.mark.parametrize("role", [
    BusinessRole.ADMIN, BusinessRole.MANAGER, BusinessRole.ACCOUNTANT,
    BusinessRole.BILLING_STAFF, BusinessRole.STOCK_MANAGER,
])
def test_non_owner_can_only_access_assigned_branches(role):
    require_branch_access(context(role), "branch-a")
    with pytest.raises(AuthorizationDenied, match="branch_access_denied"):
        require_branch_access(context(role), "branch-b")


def test_inactive_membership_is_denied():
    with pytest.raises(AuthorizationDenied, match="membership_inactive"):
        require_active_membership(context(active=False))


def test_billing_staff_cannot_post_accounting_entries():
    with pytest.raises(AuthorizationDenied, match="permission_denied"):
        require_permission(context(), Permission.ACCOUNTING_POST)


def test_accountant_can_post_accounting_entries():
    require_permission(context(BusinessRole.ACCOUNTANT), Permission.ACCOUNTING_POST)


def test_owner_can_manage_company():
    require_permission(context(BusinessRole.OWNER), Permission.COMPANY_MANAGE)


def test_admin_cannot_manage_company_ownership():
    with pytest.raises(AuthorizationDenied, match="permission_denied"):
        require_permission(context(BusinessRole.ADMIN), Permission.COMPANY_MANAGE)


def test_custom_roles_are_not_implicitly_granted():
    # Unknown role strings cannot be converted to BusinessRole.
    with pytest.raises(ValueError):
        BusinessRole("super_admin")


@pytest.mark.parametrize("role", list(BusinessRole))
@pytest.mark.parametrize("permission", list(Permission))
def test_every_role_permission_pair_matches_explicit_allowlist(role, permission):
    """Authorization is an explicit allowlist: no role gains implicit permissions."""
    if permission in ROLE_PERMISSIONS[role]:
        require_permission(context(role), permission)
    else:
        with pytest.raises(AuthorizationDenied, match="permission_denied"):
            require_permission(context(role), permission)

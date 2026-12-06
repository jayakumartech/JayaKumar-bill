"""Fail-closed authorization primitives.

AccessContext must be constructed from trusted server-side membership data,
never directly from user-editable request fields or unverified token claims.
"""
from dataclasses import dataclass
from enum import StrEnum


class BusinessRole(StrEnum):
    OWNER = "owner"
    ADMIN = "admin"
    MANAGER = "manager"
    ACCOUNTANT = "accountant"
    BILLING_STAFF = "billing_staff"
    STOCK_MANAGER = "stock_manager"


class Permission(StrEnum):
    COMPANY_READ = "company:read"
    COMPANY_MANAGE = "company:manage"
    BRANCH_READ = "branch:read"
    BRANCH_MANAGE = "branch:manage"
    SALES_READ = "sales:read"
    SALES_CREATE = "sales:create"
    SALES_VOID = "sales:void"
    PURCHASE_READ = "purchase:read"
    PURCHASE_CREATE = "purchase:create"
    INVENTORY_READ = "inventory:read"
    INVENTORY_ADJUST = "inventory:adjust"
    ACCOUNTING_READ = "accounting:read"
    ACCOUNTING_POST = "accounting:post"
    USERS_MANAGE = "users:manage"
    AUDIT_READ = "audit:read"


ROLE_PERMISSIONS: dict[BusinessRole, frozenset[Permission]] = {
    BusinessRole.OWNER: frozenset(Permission),
    BusinessRole.ADMIN: frozenset(Permission) - {Permission.COMPANY_MANAGE},
    BusinessRole.MANAGER: frozenset({
        Permission.COMPANY_READ, Permission.BRANCH_READ, Permission.SALES_READ,
        Permission.SALES_CREATE, Permission.SALES_VOID, Permission.PURCHASE_READ,
        Permission.PURCHASE_CREATE, Permission.INVENTORY_READ,
        Permission.INVENTORY_ADJUST, Permission.AUDIT_READ,
    }),
    BusinessRole.ACCOUNTANT: frozenset({
        Permission.COMPANY_READ, Permission.BRANCH_READ, Permission.SALES_READ,
        Permission.PURCHASE_READ, Permission.ACCOUNTING_READ,
        Permission.ACCOUNTING_POST, Permission.AUDIT_READ,
    }),
    BusinessRole.BILLING_STAFF: frozenset({
        Permission.BRANCH_READ, Permission.SALES_READ, Permission.SALES_CREATE,
    }),
    BusinessRole.STOCK_MANAGER: frozenset({
        Permission.BRANCH_READ, Permission.PURCHASE_READ, Permission.PURCHASE_CREATE,
        Permission.INVENTORY_READ, Permission.INVENTORY_ADJUST,
    }),
}


@dataclass(frozen=True)
class AccessContext:
    """Trusted active membership, loaded by the server for the current user."""
    user_id: str
    company_id: str
    role: BusinessRole
    assigned_branch_ids: frozenset[str]
    membership_active: bool = True


class AuthorizationDenied(Exception):
    """Raised when a verified membership lacks the requested access."""


def require_active_membership(context: AccessContext) -> None:
    if not context.membership_active:
        raise AuthorizationDenied("membership_inactive")
    if not context.user_id or not context.company_id:
        raise AuthorizationDenied("membership_context_invalid")


def require_permission(context: AccessContext, permission: Permission) -> None:
    require_active_membership(context)
    if permission not in ROLE_PERMISSIONS[context.role]:
        raise AuthorizationDenied("permission_denied")


def require_branch_access(context: AccessContext, branch_id: str) -> None:
    require_active_membership(context)
    # Owner has company-wide branch scope. All other roles are branch-assigned.
    if context.role is BusinessRole.OWNER:
        return
    if not branch_id or branch_id not in context.assigned_branch_ids:
        raise AuthorizationDenied("branch_access_denied")

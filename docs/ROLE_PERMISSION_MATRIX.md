# JayaKumar Bill — Role-Based Permission Matrix (PoC baseline)

**Status:** Proposed baseline for review; not yet implemented in SQL or application code.
**Scope:** Company-level roles and branch-scoped access for the first security PoC.
**Principle:** Deny by default. A user must have an active company membership, an active company, the required permission, and (where applicable) access to the selected branch.

## 1. Roles

| Role code | Intended responsibility |
|---|---|
| owner | Company owner; full company oversight and owner-level security settings |
| admin | Day-to-day administration; manages operational users and configuration within delegated authority |
| manager | Operational oversight for assigned branch(es); approvals only where explicitly granted |
| accountant | Financial records, receipts/payments, ledgers and financial reports; no stock-master administration by default |
| billing_staff | Customer billing, invoice preparation and permitted receipts; no accounting configuration or staff administration |
| stock_manager | Product master and inventory operations for assigned branch(es); no financial/accounting administration by default |

Custom roles are a later capability. The PoC must not treat an unknown role code as an allowed role.

## 2. Permission key

- **A** — Allow within assigned company/branch scope.
- **C** — Conditional: allow only with explicit permission, approval workflow, or ownership constraint described below.
- **D** — Deny by default.
- **—** — Not applicable in this PoC.

This is a proposed default matrix, not a final legal/accounting policy. Company owners may configure safe delegated permissions later, but users must never grant themselves permissions.

## 3. Proposed default matrix

| Capability | Owner | Admin | Manager | Accountant | Billing staff | Stock manager |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| View company profile | A | A | A | A | A | A |
| Edit company identity / GST settings | A | C | D | D | D | D |
| Create / deactivate branches | A | C | D | D | D | D |
| View assigned branch data | A | A | A | A | A | A |
| View all branches | A | C | D | C | D | D |
| Invite / deactivate staff | A | C | D | D | D | D |
| Assign roles / branch access | A | C | D | D | D | D |
| View product catalogue | A | A | A | A | A | A |
| Create / edit product master | A | A | C | D | D | A |
| Archive product (no hard delete) | A | C | C | D | D | C |
| View stock balances / movement | A | A | A | C | C | A |
| Record stock receipt / issue / adjustment | A | C | C | D | D | A |
| Approve stock adjustment / transfer | A | C | C | D | D | C |
| Create quotation / sales order | A | A | A | C | A | D |
| Create / post sales invoice | A | A | A | C | A | D |
| Cancel invoice with reason | A | C | C | C | D | D |
| Delete / purge invoice | D | D | D | D | D | D |
| Record customer receipt | A | A | A | A | C | D |
| Issue refund / credit note | A | C | C | C | D | D |
| Create purchase order | A | A | C | C | D | C |
| Record supplier invoice / GRN | A | C | C | A | D | C |
| Record supplier payment | A | C | D | A | D | D |
| Create / edit journal entry | A | D | D | A | D | D |
| Approve / lock accounting period | A | D | D | C | D | D |
| View financial reports | A | C | C | A | D | D |
| View sales / operational reports | A | A | A | C | C | C |
| Manage expense entries | A | C | C | A | D | D |
| Approve expenses | A | C | C | C | D | D |
| Export data | A | C | C | C | C | C |
| Manage invoice templates | A | C | C | D | D | D |
| View audit history | A | C | C | C | D | C |
| Manage security / 2FA policy | A | C | D | D | D | D |
| Manage backup / restore | A | C | D | D | D | D |

## 4. Mandatory guardrails

1. **Company isolation:** No role can access a different company without a separate active membership.
2. **Branch isolation:** Non-owner/admin roles see only branches explicitly assigned to them. Owner sees all active branches. Admin's all-branch access is conditional and must be explicitly granted.
3. **Server-side enforcement:** UI visibility is not authorization. Every API operation and database write must validate permissions server-side and through database policies.
4. **No self-promotion:** A user cannot grant or change their own role, company membership, or branch assignment.
5. **Invoice integrity:** Posted invoice numbers are never reused. Cancel with reason and immutable audit trail. Hard delete/purge is denied by default.
6. **Financial integrity:** Posted payments and journal entries are corrected through reversal/adjustment workflows, not silent edits or deletes.
7. **Approval separation:** Where approval is required, the person who creates a transaction should not approve their own transaction unless a documented owner override is used and audited.
8. **Custom roles:** Unknown/custom role codes are denied until an explicit permission set exists and has been tested.
9. **Sensitive operations:** Export, refund, period lock, backup restore, staff role changes and company suspension require audit events.
10. **Authentication:** Owner/Admin strong authentication is mandatory; recovery and break-glass flows remain separate design decisions.

## 5. PoC implementation boundary

For the current PoC, implement only these permissions first:

- `company.read`
- `branch.read_assigned`
- `branch.read_all`
- `product.read`
- `product.create`
- `product.update`

Suggested mapping for the initial product test:

| Role | product.read | product.create | product.update |
|---|:---:|:---:|:---:|
| owner | A | A | A |
| admin | A | A | A |
| manager | A | C | C |
| accountant | A | D | D |
| billing_staff | A | D | D |
| stock_manager | A | A | A |

For this first PoC, conditional manager product write permissions should remain **denied** until the manager permission is explicitly enabled. The SQL must enforce the selected policy; the table above does not itself grant access.

## 6. Decisions still required

- Should Admin automatically see every branch, or only branches explicitly assigned?
- Can Manager create/edit product master, or only request changes?
- Can Billing Staff record receipts, or should all receipts be handled by Accountant/Manager?
- Which roles may approve stock adjustments, refunds, expenses and purchase orders?
- Should branch managers see branch-level financial reports?
- What approval thresholds (amounts) apply to refunds, expenses, discounts and stock adjustments?
- Who can export customer and financial data?
- What exact permissions should custom roles support?

## 7. Release gate

Do not implement this matrix as production authorization until the owner confirms the open decisions. For the PoC, use the narrow initial permission subset above and test every role with positive and negative cases. No SQL has been changed or deployed by this document.

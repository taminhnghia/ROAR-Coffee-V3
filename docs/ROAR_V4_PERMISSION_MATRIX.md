# ROAR DOS 4.0 — Permission Matrix & Deny-by-Default RBAC (`4.0.0-alpha.2`)

## 1. Core RBAC Invariants

- **Deny-by-default**: Any missing, empty, `'none'`, or unknown `admin_role` resolves to `[]` permissions (never `super_admin`).
- **Explicit Empty Overrides Presets**: If `admin_permissions_json` is `'[]'`, the user gets `[]` permissions even when assigned a named role preset.
- **Fail-closed Parsing**: Malformed JSON in `admin_permissions_json` resolves to `[]`.
- **Account Status Gate**: `disabled`, `banned`, `suspended`, `revoked`, `disabled=1`, `is_active=0`, or `active=false` always resolve to `adminRole: 'revoked'`, `adminPermissions: []`.
- **Tenant & Company Scope**: `hasScopedPermission` rejects cross-tenant requests unconditionally and rejects cross-company requests for non-`super_admin` roles.

## 2. Admin Role Presets (`server/auth.ts`)

| `admin_role` | Default Permissions | Can Escalate Automatically? |
| --- | --- | --- |
| `super_admin` | All 12 CMS permissions (`overview`, `pages`, `posts`, `media`, `products`, `orders`, `customers`, `promotions`, `b2b`, `brand`, `settings`, `team`) | Explicit DB assignment only |
| `order_manager` | `overview`, `orders`, `customers`, `promotions` | No |
| `content_editor` | `overview`, `pages`, `posts`, `media`, `brand` | No |
| `product_manager` | `overview`, `products`, `media`, `brand` | No |
| `cs_b2b` | `overview`, `orders`, `customers`, `b2b` | No |
| `custom_staff` | `overview` | No |
| Missing / `''` / `'none'` | `[]` (`unassigned`) | **No (fixed in Alpha 2)** |
| Unknown role string | `[]` | **No (fixed in Alpha 2)** |

## 3. Scoped Enterprise Permission Registry (`SCOPED_PERMISSION_REGISTRY`)

- `sales.order.read.company`
- `sales.order.approve.branch`
- `sales.order.approve.company`
- `inventory.stock.read.company`
- `inventory.adjustment.approve.company`
- `finance.payment.approve.company`
- `finance.period.close.company`
- `procurement.po.approve.company`
- `production.roast.manage.branch`
- `crm.customer.read.company`
- `admin.rbac.manage.tenant`

## 4. Verification Coverage

Automated tests in `tests/roar-v4-alpha2.test.ts` verify all 10 `resolveEffectiveAdminPermissions` cases plus cross-company, cross-tenant, and revoked-account denials in `hasScopedPermission`.

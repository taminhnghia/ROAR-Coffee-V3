# ROAR DOS 4.0 — Permission Matrix & Segregation of Duties RBAC (`4.0.0-alpha.4-unified`)

## 1. Core RBAC Invariants

- **Deny-by-default**: Missing, empty, `'none'`, or unknown `admin_role` resolves to `[]` permissions in `server/auth.ts`.
- **Live SQLite Lookup**: Every Alpha 4 operational route reads the live `users` row from SQLite (never trusts stale token permissions).
- **Segregation of Duties (SoD)**: `orders` grants operational fulfillment actions (`confirm_order`, `reserve_inventory`, `issue_inventory`, `complete_order`), and **never** implicitly grants financial or adjustment privileges (`record_payment`, `approve_refund`, `adjust_stock`, `view_financial_reports`).
- **Tenant & Company Isolation**: Requests attempting to mutate an order with a mismatched `X-Company-Id` / `companyId` are rejected `403` (except `super_admin`).

## 2. Granular Operations Permissions (Alpha 4)

| Permission Key | Endpoint / Action Protected | Granted by `orders`? | Granted by explicit allowlist? |
|---|---|---|---|
| `confirm_order` | `confirm`, `ship`, `deliver`, `cancel` | Yes | Yes |
| `reserve_inventory` | `reserve_stock`, `return`, `partial_return` | Yes | Yes |
| `issue_inventory` | `issue_stock` | Yes | Yes |
| `complete_order` | `complete` | Yes | Yes |
| `record_payment` | `record_payment` (or `finance.payment.approve.company`) | **No (`403`)** | Yes |
| `approve_refund` | `approve_refund` (or `finance.payment.approve.company`) | **No (`403`)** | Yes |
| `adjust_stock` | `POST /api/erp/inventory/adjust`, `POST /api/erp/costing/skus` | **No (`403`)** | Yes |
| `view_financial_reports` | `GET /api/erp/reconciliation/live`, `GET /api/erp/cockpit/summary`, `GET /api/erp/costing/skus`, `POST /api/erp/b2b/credit-accounts` | **No (`403`)** | Yes |

## 3. Verification Coverage

- `tests/roar-v4-alpha2.test.ts`: `resolveEffectiveAdminPermissions` & `hasScopedPermission` invariants.
- `tests/roar-v4-alpha3-stable.test.ts`: `order_manager` denied `403` on `record_payment` & `/api/erp/reconciliation/live`; `finance_manager` succeeds `200`.
- `tests/roar-v4-alpha4-unified.test.ts`: `order_manager` denied `403` on `/api/erp/cockpit/summary`, `/api/erp/inventory/adjust`, and cross-company `X-Company-Id`.


## Cập nhật `4.0.0-beta.1-pilot` (B02 Split SoD Permissions)
Các quyền nhạy cảm đã được tách độc lập (không còn ngầm cấp kèm `view_financial_reports` hoặc `adjust_stock`):
- `approve_credit_limit` — Tạo/duyệt hạn mức công nợ B2B, khóa/mở Credit Hold, phát hành Credit Note.
- `approve_sku_cost` — Phê duyệt & ghi lịch sử giá vốn SKU (`roar_sku_cost_history`).
- `manage_price_list` — Tạo & phê duyệt Bảng giá phiên bản (`roar_price_lists`) và Chính sách thương mại (`roar_trade_policies`).
- `approve_promotion` — Quyền phê duyệt khuyến mãi tách biệt.
- Mọi thao tác đọc/ghi ERP (`orders`, `lifecycle`, `b2b/credit-accounts`, `price-lists`, `trade-policies`) đều kiểm tra cô lập `tenant_id` / `company_id` ở máy chủ (ngoại trừ `super_admin`).

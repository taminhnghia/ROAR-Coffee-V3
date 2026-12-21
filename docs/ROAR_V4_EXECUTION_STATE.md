# ROAR DOS 4.0 — Execution State (`4.0.0-alpha.4-unified`)

- **Current Version:** `4.0.0-alpha.4-unified`
- **Previous Version:** `4.0.0-alpha.3-stable`
- **Stage:** `alpha-unified` (*Functional First, Stability First, Unified Business Operations, Low Cost, Infrastructure Later*)
- **Production Ready:** `false`
- **Official Tagline:** `ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.` / `Igniting Courage. Defining Character.`
- **Package Manager / Lockfile:** Bun `1.4.5` + `bun.lock` (single lockfile; no `package-lock.json`)
- **Database:** SQLite single-file (`data/roar_coffee.db`, 214 base tables, `integrity_check = ok`, `0` FK violations, `0` duplicate SKUs)

## Completed in `4.0.0-alpha.4-unified`
1. Implemented canonical Order State Machine (`roar_order_lifecycle`, `roar_order_events`) with backward-compatible SQLite CHECK mapping on `orders.order_status`.
2. Hardened scoped transactional idempotency (`409` on owner/tenant/company/payload mismatch) on both `POST /api/unified/orders` and `POST /api/orders` in `server.ts`.
3. Fixed mixed `productId`/`sku` duplicate cart line aggregation before stock availability checks.
4. Upgraded Payment Engine (partial payments, overpayment guard `409`, full/partial refunds with accurate post-update `paymentStatus`, blocked payments on cancelled/returned/refunded orders `409`, B2B credit exposure & release on cancel).
5. Added Unified Inventory WMS (`roar_inventory_positions`, `roar_inventory_adjustments`, coffee units `g|kg|pack|box|carton|gift_set`, QC return routing `restock|quarantine|damaged`).
6. Added append-only verified SKU costing (`roar_sku_cost_history`) and strict 10-group Management Cockpit financial separation (`"Chưa có dữ liệu giá vốn"` when incomplete).
7. Enforced live SQLite granular Segregation of Duties RBAC (`confirm_order`, `reserve_inventory`, `issue_inventory`, `record_payment`, `approve_refund`, `complete_order`, `adjust_stock`, `view_financial_reports`) plus cross-company scope guard (`403`).
8. Unified tenant defaults between `signSessionToken` (`roar_default`), `POST /api/unified/orders`, and `POST /api/erp/b2b/credit-accounts`.
9. Built lazy-loaded `src/components/UnifiedOperationsPanel.tsx` mounted in `AdminCmsPage` and `RoarErpPage` (no mock data, live SQLite APIs, honest error/403/409 handling).
10. Upgraded `src/components/OperatingModeBadge.tsx` with honest `Offline` and `Unknown` states for disconnected or Vercel static preview environments.
11. Added `tests/roar-v4-alpha4-unified.test.ts` and updated `tests/roar-v4-alpha3-stable.test.ts` (**24/24 tests PASS**).
12. Created `docs/ROAR_V4_FEATURE_INTEGRATION_MATRIX.md`, `docs/ROAR_V4_VERCEL_COMPATIBILITY_MATRIX.md`, `docs/ROAR_V4_ORDER_STATE_MACHINE.md` and synchronized release docs.

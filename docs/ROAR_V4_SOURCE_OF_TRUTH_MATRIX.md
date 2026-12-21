# ROAR DOS 4.0 — Source of Truth Matrix (`4.0.0-alpha.4-unified`)

| Domain / Entity | Authoritative Store | Secondary / Sync Store | Alpha 4 Status |
|---|---|---|---|
| Users, Roles & Granular SoD RBAC | SQLite (`users`) | Firestore (optional recovery) | Live DB check + SoD allowlist |
| ERP Sessions & Revocation | SQLite (`erp_sessions`, `revoked_session_jtis`) | None | Persistent SHA-256 |
| Order Header (Legacy Compat) | SQLite (`orders`) | Outbox (`roar_domain_outbox`) | Mapped via `mapCanonicalToLegacyStatus()` |
| Order Lifecycle & State Machine | SQLite (`roar_order_lifecycle`, `roar_order_events`) | None | **Canonical source** in Alpha 4 |
| Order Idempotency | SQLite (`roar_order_idempotency`) | In-memory fast cache (`server.ts`) | Scoped + `request_hash` (`409` on conflict) |
| Unified Inventory / WMS Positions | SQLite (`products.inventory`, `roar_inventory_reservations`, `roar_inventory_positions`, `roar_inventory_adjustments`) | `inventory_logs` | Physical / reserved / available / in_transit / damaged / quarantine / returned |
| Payments & Refunds | SQLite (`roar_payment_ledger`) | `orders.payment_status` | Idempotent capture/refund + overpayment guard |
| B2B Credit Accounts | SQLite (`roar_b2b_credit_accounts`) | None | Tenant-scoped (`roar_default`) + release on cancel |
| Loyalty Guards | SQLite (`roar_loyalty_order_guards`, `points_ledger`) | None | Exactly-once earn/reverse |
| Verified SKU Costing (COGS) | SQLite (`roar_sku_cost_history`) | None | Append-only; never inferred from retail % |
| Operating Expenses | SQLite (`roar_operating_expenses`) | None | Separated from COGS and revenue |
| Storefront Catalog & Pricing | SQLite (`products`, `promotions`) | `public/roar-snapshot.json` (static preview only) | Unified Pricing Service |

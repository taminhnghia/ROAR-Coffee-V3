# ROAR DOS 4.0 — Source of Truth Matrix (`4.0.0-alpha.2`)

| Domain / Entity | Current Authoritative Store | Secondary / Sync Store | Alpha 2 Status | Target PostgreSQL Table |
| --- | --- | --- | --- | --- |
| Users, Roles & Admin Permissions | SQLite (`users`) | Firestore (optional cloud member recovery) | Active (hardened RBAC) | `users`, `roles`, `user_role_assignments` |
| ERP Bearer Sessions & Revocation | SQLite (`erp_sessions`, `revoked_session_jtis`) | In-memory read cache | **Upgraded in Alpha 2** (persistent SHA-256) | `auth_sessions` |
| SSE Stream Tickets | SQLite (`erp_sse_tickets`) | None | **Added in Alpha 2** (60s single-use) | `sse_stream_tickets` |
| Storefront Catalog & Pricing | SQLite (`products`, `categories`, etc.) | JSON CMS Snapshot + ERP bridge | Active | `products`, `product_categories` |
| Orders, Payments & Invoices | SQLite (`orders`, `payments`, etc.) | ERP `salesOrders` sync | Active (dual-store bridge) | `sales_orders`, `payment_transactions` |
| Inventory & Coffee Lots | SQLite (`inventory_*`) + ERP JSON (`erp-suite-state.json`) | Live SSE broadcast | Active (bridge; ledger tested in Alpha 2) | `inventory_ledger`, `inventory_balances`, `coffee_lots` |
| ERP Tier 1 / POS Chain / WMS 3PL | JSON (`data/erp/*.json`, 4 files, 212 records) | Browser `localStorage` offline cache (auth disabled offline) | Audited via dry-run CLI | Normalized PG domain tables |
| Loyalty Points & Wallet | SQLite (`loyalty_*`, `wallet_*`) | Client display cache | Ledger invariant tested | `loyalty_ledger` |
| CMS Content, Media & SEO | SQLite (`pages`, `posts`, `media`, etc.) | `cms_snapshot` | Active | Separate CMS schema (Alpha 3) |
| Audit Logs & Outbox Events | SQLite + ERP `activityLogs` JSON | None | Target schema drafted | `audit_logs`, `event_outbox` |

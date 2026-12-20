# ROAR DOS 4.0 — Architecture & Data Ownership Blueprint

- **Brand**: ROAR Coffee — *Khơi bản lĩnh. Đậm chất riêng.* / *Igniting Courage. Defining Character.*
- **Philosophy**: One Brand. One Platform. One Connected Ecosystem.
- **Architectural Style**: **Modular Monolith** (current Express + Vite SPA + Firestore real-time mirror) transitioning incrementally to managed PostgreSQL + Redis without breaking existing routes or data.

## 1. The 14 Unified ROAR DOS Domains

1. **ROAR Experience** (Storefront, Story, Journal, Atlas, SEO Landings)
2. **ROAR Commerce** (D2C Cart, Checkout, VietQR, Order Tracking, Promotions)
3. **ROAR Business** (B2B Wholesale, Signed Dynamic Quotes, Reorder Portal, RMA)
4. **ROAR Coffee Industry ERP** (Master Data, Roastery, Blending, Quality, Traceability)
5. **ROAR Retail & POS** (Café Chain, QR Table Order, Multi-branch, KDS)
6. **ROAR Supply Chain** (Procurement, WMS, 3PL, FEFO Lots, Carriers)
7. **ROAR Finance** (GL, AR/AP, Cash Vaults, Period Locks, Reconciliation)
8. **ROAR People** (HR, Attendance, Payroll, Internal Meet)
9. **ROAR AI** (Barista Chat, Barista Vision, ERP Invoice OCR, future AI Gateway)
10. **ROAR Lab & Academy** (25+ Coffee Tools, Brewing Timers, Academy, Certificates)
11. **ROAR SocialFlow** (Content Calendar, Campaigns, UTM, Publishing Adapters)
12. **ROAR Community & Play** (2D/3D/PvP Games, Quests, Loyalty, Gift Studio)
13. **ROAR Data & Integration Hub** (Sync Queue, NEXO ERP & VinaOffice Contracts)
14. **ROAR Executive Cockpit** (Production Readiness, Unified KPIs, Health)

## 2. Canonical Data Ownership Matrix (Single Source of Truth)

| Domain | Authoritative Store (Current) | Mirror / Cache | Target Production Store |
| :--- | :--- | :--- | :--- |
| Users, RBAC, Auth Sessions | SQLite (`users`) + HMAC cookies | None (never `localStorage`) | PostgreSQL + Redis sessions |
| Storefront Catalog, Pricing, EAN-13 | SQLite (`products`) | `public/roar-snapshot.json` (read cache) | PostgreSQL |
| Orders, Payments, Invoices | SQLite (`orders`, `order_items`) | Firestore order mirror | PostgreSQL (transactional) |
| Loyalty Ledger & Wallet | SQLite (`points_ledger`, `wallet_transactions`) | None (server-only authority) | PostgreSQL (append-only ledger) |
| ERP Operations & Accounting | `data/erp/*.json` + SQLite bridge (`roar_coffee.db`) | Firestore ERP shard mirror | PostgreSQL (transactional) |
| Real-time PvP, Presence, Live Chat | Firebase Firestore (`firestore.rules`) | In-memory WebSocket relay | Firestore / managed Redis Pub/Sub |
| Media & Static Assets | `public/assets/*` & `public/uploads/*` | CDN cache | Object Storage (GCS / R2) + CDN |

## 3. External Integration Status (Honest Posture)

- **NEXO ERP (`https://nexoerp.asia`)**: Internal ROAR/NEXO ERP modules live in `src/nexo-erp/` & `server/nexo-erp/`. External SaaS sync is **Pending External Integration** (no fake `Connected` indicator).
- **VinaOffice (`https://vinaoffice.asia`)**: **Pending External Integration** (requires API docs/credentials & OAuth contract).
- **Shipping Carriers (GHN / GHTK / ViettelPost)**: Currently in `manual_label` mode (records tracking code, updates SQLite/ERP, prints thermal labels safely). Live API creation awaits host tokens.
- **VietQR Auto-Reconciliation**: Webhook endpoint live with timing-safe signature verification; returns HTTP `503` until `ROAR_VIETQR_WEBHOOK_SECRET` is configured.

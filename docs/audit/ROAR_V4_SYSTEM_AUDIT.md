# ROAR DOS 4.0 — System Audit (Phase Zero)

- **Project**: ROAR Coffee Digital Operating System (`ROAR DOS 4.0`)
- **Audit Date**: 2026-12-20
- **Brand**: ROAR Coffee — *Khơi bản lĩnh. Đậm chất riêng.* / *Igniting Courage. Defining Character.*
- **Architecture Philosophy**: One Brand. One Platform. One Connected Ecosystem.
- **Git Status / Branching Blocker**: Workspace is **not** a `.git` repository (`fatal: not a git repository`). Branch `feature/roar-dos-v4` could not be created in this environment; all changes are directly traceable via documentation and the status ledger.

---

## 1. Codebase Scale (Measured Baseline)

| Layer | Metric | Value |
| :--- | :--- | ---: |
| Frontend Pages | `src/pages/*.tsx` | 85 |
| Frontend Components | `src/components/**/*.tsx` | 394 |
| Integrated ERP Module Files | `src/nexo-erp/**/*.{ts,tsx}` | 128 |
| Backend Server Modules | `server/**/*.ts` (+ 6 root `server*.ts`, 7 `src/server/*.ts`) | 58 (+13) |
| Serverless API Routes | `api/**/*.ts` | 11 |
| React Router Routes | `<Route>` declarations in `src/App.tsx` | 463 |
| Express API Endpoints | `app.(get|post|put|patch|delete)` | 1,205 |
| SQLite Tables | `data/roar_coffee.db` (3.4 MB) | 207 |
| ERP JSON State Files | `data/erp/*.json` (146 KB total) | 4 active (+ runtime extensions) |
| Public ERP Seed Assets | `public/erp-seed/*.json` (114 KB total) | 3 |
| Firestore Security Rules | `firestore.rules` | 2,386 lines (ESLint: **0 errors**) |

---

## 2. Persistence & Data Ownership Audit

The application currently spans **four concurrent persistence mechanisms**:

1. **Primary Relational Store (Server Runtime)**: SQLite via `better-sqlite3` (`data/roar_coffee.db`, 207 tables, 3.4 MB).
   - Authoritative for: storefront catalog (`products`), orders (`orders`, `order_items`), users & RBAC (`users`), loyalty ledger (`points_ledger`), wallet (`wallet_transactions`, `wallet_topup_requests`, `wallet_withdraw_requests`), B2B inquiries, subscriptions (`coffee_subscriptions`), RMA (`rma_tickets`), shipping (`shipping_waybills`), roast batches, audit logs (`audit_logs`, `admin_audit_logs`), OTP challenges, WebAuthn credentials.
   - **Orphan Detected**: `data/roar-coffee.sqlite` (0 bytes, zero code references). Preserved untouched until owner approves cleanup.
2. **ERP JSON Persistence**: `data/erp/*.json` (`erp-suite-state.json` 95 KB, `nexo-tier1-state.json` 17 KB, `pos-chain-pro-state.json` 26 KB, `wms-3pl-state.json` 7.9 KB) plus `erp-data/customer-ops-wave3.json` for Wave-3 extensions.
   - Uses atomic write (`tmp` + `rename`) and mtime/size read cache.
   - **Risk**: Non-transactional JSON files + in-memory `erpTokenStore` Map are unsuitable for horizontal scaling or serverless deployment.
3. **Firebase Firestore (Cloud Sync & Real-Time)**: Configured in `firebase-applet-config.json` and `firebase-blueprint.json`, guarded by `firestore.rules` (Enterprise Edition free tier, 2,386 lines, ESLint passes with 0 errors).
   - Used for: realtime PvP/game sync, group orders, gift cards, ERP cloud shard mirror (`erpFirestoreSync.ts`), SocialFlow cloud shard, CRM rules mirror, live support chats, site presence.
4. **Browser `localStorage` Fallback Runtime**: `src/lib/staticRuntime.ts` (8,475 lines) and `src/nexo-erp/utils/erpResilientFetch.ts` (999 lines).
   - Intended for static/offline fallback on hosts without the Express server.
   - **Critical Risk**: Must never act as the authority for user authentication, wallet balance, loyalty points, or financial transactions in production.

### Serverless Hosting Compatibility Assessment (`vercel.json`)
- `vercel.json` builds a static Vite SPA (`dist/`) and runs 11 standalone `api/**/*.ts` serverless functions (`maxDuration: 30`).
- **Incompatibility Identified**: The full Express server (`server.ts`, 16,056 lines) requires persistent filesystem storage (`better-sqlite3` + `data/erp/*.json`), WebSocket servers (`/ws/kova-meet`, realtime Saga), and in-memory session/rate-limit stores. Running this full stack on ephemeral serverless functions will lose state and break WebSockets.
- **Recommended Production Topology**: Host `server.ts` on a persistent container runtime (Cloud Run with mounted volume or VPS) backed by managed PostgreSQL + Redis in a planned Sprint 02/04 migration, or keep Vercel strictly for the static frontend + stateless `api/*` proxies.

---

## 3. Existing Security Posture (Verified Baseline)

### Controls Already Present
- `server.ts`: `app.disable('x-powered-by')`, `app.set('trust proxy', 1)`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, global JSON error middleware, sliding-window rate limiter on `/api/auth/*`, `/api/auth/otp`, `/api/ai/chat`, `/api/barista-vision`.
- `server/auth.ts`: `crypto.scryptSync` password hashing, `crypto.timingSafeEqual` verification, HMAC-SHA256 session tokens, `HttpOnly; Secure; SameSite=None; Partitioned` cookies over HTTPS.
- `server/nexo-erp/serverErpRbacHelper.ts`: Server-side RBAC enforcement preventing non-managers from escalating roles via `X-Erp-Active-Role`.
- `firestore.rules`: Default-deny catch-all, strict field allowlists, ID/string/number bounds, passes `@firebase/eslint-plugin-security-rules`.
- `api/notify.ts`: Per-IP rate limiting, strict HTML escaping, server-side-only `RESEND_API_KEY` & `TELEGRAM_BOT_TOKEN`.
- Wildcard CORS (`*`) in `server.ts:3164-3240` is strictly limited to 3 intentionally public read-only catalog/promotion feeds (`/api/public/catalog.json`, `.csv`, `/api/public/promotions.json`).

### Gaps Targeted in Sprint 01 (Same-Turn P0 Hardening)
1. `api/erp-ai-scan.ts`, `api/barista-vision.ts`, `api/ai/chat.ts`: Missing serverless rate limiting (and `/api/erp-ai-scan` missing strict origin/size guards).
2. `server/nexo-erp/registerRoarErpSuite.ts:235`: `?token=` query string accepted on all ERP HTTP routes instead of restricting strictly to SSE stream (`/api/erp/realtime/stream`).
3. `server/auth.ts:79`: `verifyPassword` lacked hex/salt length validation and `try/catch` safety.
4. `src/lib/printDocuments.ts:177`: `contentWrap.innerHTML` lacked defensive HTML sanitization before inserting print sheet content.
5. `vercel.json`: Missing `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security` headers.
6. `src/lib/staticRuntime.ts` & `src/nexo-erp/utils/erpResilientFetch.ts`: Hardcoded plaintext demo passwords embedded in client fallback modules (flagged Critical; documented with safe migration plan).
7. `bun audit`: 14 dependency advisories (1 critical, 8 high, 4 moderate, 1 low) recorded in `ROAR_V4_RISK_REGISTER.md`.

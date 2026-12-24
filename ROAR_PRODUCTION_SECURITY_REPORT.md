# ROAR Production Security Report

**Date:** 2026-12-24  
**Scope:** ROAR DOS 4.0 Commercial Production Preparation (`roarcoffee.vn`)

## 1. Dependency Audit (`bun audit` — live read-only scan)
Total reported advisories: **13 (1 critical, 7 high, 4 moderate, 1 low)**

| Package | Severity | Dependency Chain | Runtime Exposure & Mitigation |
|---|---|---|---|
| `cross-spawn@7.0.6` | 1 critical, 2 high | `eslint`, `vite-plugin-pwa`, `exceljs > archiver > glob` | Windows-only batch/command injection; ROAR runs on Linux containers/Vercel serverless. Dev/build tooling or indirect ExcelJS chain; monitor upstream. |
| `unzipper@0.10.14` | 1 high | `exceljs > unzipper` | Zip-slip risk if parsing untrusted archives. ROAR enforces file size/ext/sheet/row/cell bounds via `src/lib/excelSecurity.ts` and only uses ExcelJS for controlled export/admin import. |
| `websocket-driver@0.8.1` | 3 high | `firebase > @firebase/database-compat > faye-websocket` | Realtime DB WebSocket framing issues; ROAR uses Firestore & Express `ws` (not Firebase Realtime DB server). |
| `@grpc/grpc-js@1.9.16` | 1 high, 1 low | `firebase > @firebase/firestore > @grpc/grpc-js` | Node-side gRPC cert validation / error detail leak; upgrade when compatible Firebase major/minor release is verified. |
| `glob@11.1.0, 7.2.3` | 1 moderate | `vite-plugin-pwa`, `exceljs > archiver` | Build-time AbortSignal traversal bypass; not exposed to untrusted user input. |
| `minimatch@11/10/5/3` | 2 moderate | `eslint`, `vite-plugin-pwa`, `exceljs` | ReDoS/escape quirks in glob tooling; not fed user-controlled patterns in production. |
| `uuid@8.3.2` | 1 moderate | `exceljs > uuid` | Bounds check only when passing external `buf` to v3/v5/v6; ROAR uses `node:crypto` `randomUUID()`. |

> **Note:** No blind mass-upgrades were executed so existing compatibility (`firebase`, `exceljs`, `vite-plugin-pwa`) remains unbroken.

## 2. Implemented Production Security Controls
- **Secret Boundaries:** All Supabase, payOS, and Resend keys remain strictly server-side (`process.env`); UI config center returns masked hints only.
- **Webhook Integrity:** payOS HMAC-SHA256 sorted key=value verification + Resend Svix HMAC-SHA256 with 5-minute replay window, both using `crypto.timingSafeEqual`.
- **Payment Integrity:** Server-side price lookup from `orders.total`, idempotency keys, orderCode/amount/currency/paymentLinkId checks, never marking Paid from `returnUrl`, separation of duties on refunds.
- **Email & Attachment Safety:** Strict HTML sanitizer stripping active content/event handlers/unsafe URIs, remote tracking pixels blocked by default, executable/HTML/SVG attachments blocked, auto-reply loop prevention.
- **Activation Locks:** All 4 feature flags default to `false`; API keys alone never unlock real commercial transactions.
- **Vercel & Auth:** Hobby 12-function limit respected (`12/12`), Firebase Auth preserved, deny-by-default RBAC on ERP/admin endpoints, default-deny RLS in PostgreSQL migration.

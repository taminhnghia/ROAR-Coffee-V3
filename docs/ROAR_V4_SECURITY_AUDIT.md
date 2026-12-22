# ROAR DOS 4.0 RC1 — Security Audit (`4.0.0-rc.1-vercel`)

> Verified date: `2026-12-22` · Scope: Express API, Vercel Serverless Functions, RBAC, Tenant Isolation, Gift Card Preview, Checkout & Pricing.

## 1. Controls Audited & Hardened

| Area | Status | Evidence / Action Taken |
| --- | --- | --- |
| Cross-tenant order lifecycle (`GET /api/erp/orders/:orderCode/lifecycle`) | **Fixed** | Removed loose `&& lifecycle.tenantId !== 'roar-vn'` fallback; now enforces strict `tenantId === scope.tenantId && companyId === scope.companyId` unless `super_admin`. |
| Cross-tenant price list items (`GET /api/erp/price-lists`) | **Fixed** | Previously returned all `roar_price_list_items` globally; now strictly filters with `WHERE price_list_id IN (...)` restricted to caller's authorized `price_lists`. |
| Inventory adjustment scope (`POST /api/erp/inventory/adjust`) | **Fixed** | Rejects non-superadmin requests declaring mismatched `tenantId`/`companyId` headers or payload with HTTP `403`. |
| Legacy Checkout idempotency header spoofing (`POST /api/orders`) | **Fixed** | Removed trust of client-supplied `x-tenant-id` and `x-company-id` headers; derives scope strictly from authenticated session or defaults (`roar_default` / `roar-hq`). |
| Unified Order Engine & Server-side pricing (`POST /api/unified/orders`, `POST /api/pricing/calculate`) | **Verified** | Non-admin callers cannot spoof `customerRole`, `tenantId`, or `companyId`. B2B credit checkout validates `customer_user_id === req.authUser.userId`. |
| Digital Gift Card access control (`api/gift/digital-cards.ts`, `src/lib/giftCardPreviewRepository.ts`) | **Hardened** | Display code (`ROAR-GC-XXXX-XXXX`) separated from 128-bit CSPRNG `accessToken` (stored only as SHA-256 hash, compared with `crypto.timingSafeEqual`). Matching email/phone alone no longer unlocks PII or voice notes. Added `revoke` & expiry enforcement. Marked `hasPaymentValue: false`. |
| Firestore Security Rules (`firestore.rules`) | **Verified Default-Deny** | Global catch-all denies read/write; no public open write rules added. |
| Production Activation Lock (`GET /api/system/health-center`) | **Enforced** | Returns `productionActivationLocked: true, productionReady: false`; client UI has no unlock toggle. |
| Admin Secrets / Passwords | **Verified** | `AUTH_SECRET` >= 32 chars required in prod; `ROAR_ERP_DISABLE_DEMO_SWITCH=true` supported. |

## 2. Residual Risks & Limitations

- Live sandbox does not contain `.git` history or live Vercel/production runtime access.
- `api/gift/digital-cards.ts` uses in-memory serverless map for Preview/Demo (`persistent: false`); persistent commercial gift cards require server-side persistent DB & payment approval.
- Dependency advisories (13 transitive) tracked transparently in `docs/ROAR_V4_DEPENDENCY_AUDIT.md`.

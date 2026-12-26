# ROAR payOS Integration Guide

## Architecture
- **Adapter:** `server/payment/paymentAdapter.ts` (`PayOsAdapter`, REST API v2, zero unverified SDK bloat)
- **Service:** `server/payment/paymentService.ts` (persistent ledger, idempotency, partial payments, COD, manual bank transfer, B2B credit, approval-gated refunds)
- **Endpoints (consolidated via `vercel.json` → `api/production.ts`):**
  - `POST /api/payment/create` — gate-protected (`COMMERCIAL_TRANSACTIONS_ENABLED=true` & `PAYMENT_ENABLED=true`), server-side amount lookup from `orders.total`
  - `POST /api/payment/webhook` — sorted key=value HMAC-SHA256 signature verification (`crypto.timingSafeEqual`), replay/duplicate idempotency, orderCode/amount/currency/paymentLinkId checks
  - `GET /api/payment/status` — server-side status check (never marks Paid from `returnUrl`)
  - `POST /api/payment/cancel` — cancels unpaid payment links (admin-authenticated)
  - `POST /api/payment/reconcile` — admin-only reconciliation for `provider_unknown` intents using `{ "paymentId": "<uuid>" }`; preserves lock (`409` `provider_status_unrecognized`) on unknown remote statuses and never overwrites `paid`

## Required Server Environment Variables
- `PAYOS_CLIENT_ID`
- `PAYOS_API_KEY`
- `PAYOS_CHECKSUM_KEY`
- `PAYOS_RETURN_URL` (`https://roarcoffee.vn/order-lookup`)
- `PAYOS_CANCEL_URL` (`https://roarcoffee.vn/order-lookup`)

## Unsupported Providers
- **VNPay / MoMo:** Declared via `UnsupportedPaymentAdapter` returning explicit `unsupported_provider` (`501`). No simulated payment success.

## Refunds & Separation of Duties
- payOS does not provide auto-refund; every refund starts as `pending_approval` in `roar_refund_requests`.
- Approver must differ from requester (unless `super_admin`).

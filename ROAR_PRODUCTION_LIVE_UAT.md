# ROAR Production Controlled Live UAT Plan (`4.0.0-rc.8-production-verified-candidate`)

> **Safety Rule:** Automated tests NEVER transfer real money. Perform controlled live money tests **only** with owner authorization using a low-value test order (e.g., 10,000 VND) that is reconciled and refunded manually afterward.

## A. Pre-Transaction Checks (Read-Only)
1. Storefront & ecosystem routes load cleanly on desktop and mobile in **both VI and EN**: Home, Shop, Journal, Promotions, Gift Studio, Coffee Lab, Coffee Tools, Mini Games, Nutrition 360, World Menu, Customer Account, Order Lookup, B2B Portal.
2. ERP Admin, Payment Center, Mail Center (all 11 department mailboxes, `EM001`–`EM020`), and 12-Step Production Config Center load cleanly.
3. `GET /api/production/status` returns honest gate counts and zero secrets (`productionReady: false` until UAT + owner approval).
4. Admin `POST /api/production/probe` returns `pgConnected: true`, `schemaMigrated: true` (**requires all 3 migrations `001`, `002`, `003`**), `transactionVerified: true`, and `storage.verified: true` (private bucket `roar-production`).

## B. Negative Security Tests
1. Unauthenticated `POST /api/payment/create` and `POST /api/checkout` → HTTP `401`.
2. Customer A attempting to pay or cancel Customer B's order → HTTP `403`.
3. `POST /api/payment/create` with `provider: "arbitrary_fake"` → HTTP `400`; `"vnpay"` / `"momo"` → HTTP `501`.
4. `POST /api/payment/webhook` with bad HMAC signature → HTTP `401`.
5. `POST /api/payment/reconcile` with unknown remote payOS status → HTTP `409` (`provider_status_unrecognized`), intent stays locked as `provider_unknown`.
6. `POST /api/email/webhook` with altered JSON body / invalid Svix signature → HTTP `401`.
7. Unauthenticated `GET`/`POST /api/email/drain` → HTTP `401`.
8. Legacy `POST /api/webhooks/vietqr` without secret → HTTP `503` (if unset) or `401` (if bad secret); valid alert returns `mode: "notification_only_no_ledger_mutation"` and never marks an order `paid`.

## C. Five Commercial End-to-End Flows
- **Flow A — Retail Customer:** Browse → Product → Variant → Cart → Unified PG Checkout (`/api/checkout`, server-side pricing/stock) → payOS intent (`creating` → `pending`) → controlled payment → atomic webhook (`200`, ledger capture, `paid`, `EM006` queued) → replay webhook (`200 duplicate`, no double ledger) → drain/delivery → delivery status.
- **Flow B — Coffee Shop Customer (B2B):** Registration → approved pricing tier → wholesale order → approval → fulfillment & stock issue.
- **Flow C — Distributor:** Account → contract pricing → credit limit enforcement → order → inventory deduction → receivables reconciliation.
- **Flow D — Internal Operations:** Purchase → receiving → inventory position update → production batch → sales order → accounting ledger records.
- **Flow E — Customer Service:** Order lookup → support thread (`support@inbox.roarcoffee.vn`) → return request → dual-approval refund (`requester !== approver`) → manual bank refund → ledger reversal & stock restoration.

## D. Sign-Off Evidence
Record screenshots/timestamps of Payment Center KPIs, Mail Center outbound (`mail.roarcoffee.vn`) & inbound (`inbox.roarcoffee.vn`) threads, staging backup/restore reconciliation, and negative tests before enabling `ROAR_PRICING_VERIFIED`, `ROAR_REFUND_CONTROLS_VERIFIED`, `ROAR_E2E_VERIFIED`, `PAYOS_WEBHOOK_VERIFIED`, `ROAR_RECONCILIATION_VERIFIED`, and email DNS/send/receive flags.

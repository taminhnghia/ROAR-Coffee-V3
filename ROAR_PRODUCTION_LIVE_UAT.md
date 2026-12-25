# ROAR Production Controlled Live UAT Plan

> **Safety Rule:** Automated tests NEVER transfer real money. Perform the controlled live money test ONLY with owner authorization using a low-value test order (e.g., 10,000 VND) that is reconciled and refunded manually afterward.

## A. Pre-Transaction Checks (Read-Only)
1. Homepage, `/shop`, `/product/:slug`, `/cart`, `/checkout`, `/order-lookup`, `/orders/track`, ERP login, Payment Center, Mail Center, Production Config Center load cleanly on desktop and mobile.
2. Catalog PDF export (`Xuất Catalogue PDF`) downloads cleanly without freezing the browser tab.
3. `GET /api/production/status` returns honest gate counts and zero secrets.
4. Admin `POST /api/production/probe` returns `pgConnected: true`, `schemaMigrated: true`, `transactionVerified: true`, `storage.verified: true`.

## B. Negative Security Tests
1. Unauthenticated `POST /api/payment/create` → HTTP `401`.
2. Customer A attempting to pay or cancel Customer B's order → HTTP `403`.
3. `POST /api/payment/create` with `provider: "arbitrary_fake"` → HTTP `400`.
4. `POST /api/payment/create` with `provider: "vnpay"` or `"momo"` → HTTP `501`.
5. `POST /api/payment/webhook` with bad HMAC signature → HTTP `401`.
6. `POST /api/email/webhook` with altered JSON whitespace / invalid Svix signature → HTTP `401`.
7. Unauthenticated `GET`/`POST /api/email/drain` → HTTP `401`.

## C. Controlled End-to-End Business Flow
1. Create a real customer order from Website → verify order row + inventory reservation in PostgreSQL.
2. Initiate payment link via payOS → verify payment intent row transitions `creating` → `pending` with unique `order_code`.
3. Complete 1 controlled payment → verify payOS webhook arrives, returns HTTP `200`, records ledger capture, updates order `payment_status = 'paid'`, and inserts `EM006` in `roar_email_outbox`.
4. Replay the exact same webhook → verify HTTP `200` `duplicate` and **no double ledger entry**.
5. Drain outbox via `/api/email/drain` → verify `EM006` delivered.
6. Reply to confirmation email → verify inbound webhook threads reply under `payment` / `support` mailbox.
7. Verify Payment Center KPIs match (`orderValueVnd`, `cashReceivedVnd`, `receivableVnd`, `refundedVnd`).
8. Record refund request in ERP, verify requester cannot self-approve, approve via second manager account, execute manual bank refund, and record ledger reversal.

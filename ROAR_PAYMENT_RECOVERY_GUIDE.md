# ROAR Payment Concurrency & Recovery Guide

## 1. Durable Payment Intent States (`public.roar_payments.status`)
| State | Meaning | Safe Action |
|---|---|---|
| `creating` | Reserved in PG **before** calling payOS; unique index prevents concurrent duplicates. | Wait for finalization or webhook; stale > 10m should be queried via payOS `GET /v2/payment-requests/{orderCode}`. |
| `pending` | payOS link created and awaiting transfer. | Customer pays or cancels safely. |
| `provider_unknown` | Network timeout calling payOS after reservation. Included in `uq_roar_payments_one_active_payos` so no second link can be created until reconciled. | Admin runs `POST /api/payment/reconcile` with `{ "paymentId": "<uuid>" }` to query payOS status first; commits if `PAID`, updates only for recognized statuses (`PENDING`/`PROCESSING`/`CANCELLED`/`EXPIRED`), and preserves `provider_unknown` (HTTP `409` `provider_status_unrecognized`) on any unknown remote status. |
| `partially_paid` | Captured amount `< order_value_vnd`. | Collect remaining balance via new intent once allowed. |
| `paid` | Net captured amount `== order_value_vnd`. | Immutable against cancellation or stale reconciliation. |
| `overpaid` | Captured amount `> order_value_vnd`. | Flag for finance reconciliation & manual refund approval. |
| `failed` / `expired` / `cancelled` | Terminal non-paid intent. | Safe to create a new intent for the order. |

## 2. Recovery When payOS Succeeds But DB Write Fails
- If `finalizePaymentIntent` fails after payOS returned `paymentLinkId`, the API returns HTTP `503` (`finalize_pending_reconciliation`) while preserving the `creating` intent row and `order_code`.
- When the customer pays, the **atomic webhook** (`POST /api/payment/webhook`) STILL locates the reserved `creating` row by `order_code`, writes `payment_link_id`, captures the ledger entry, marks `paid`, and queues `EM006`.
- Even if `PAYMENT_ENABLED=false` is flipped during an incident, `POST /api/payment/webhook` **remains open** so previously issued payments reconcile cleanly.

## 3. Webhook Replay & Failure Recovery
- Invalid DB state → webhook returns HTTP `503` (`retryable: true`) so payOS retries automatically.
- Duplicate event → unique `(provider, event_id)` returns HTTP `200` (`status: 'duplicate'`) with zero double capture.
- Official payOS verification probe (`orderCode: 123`, `VQRIO123`) → returns HTTP `200` (`verification_acknowledged`) with zero DB mutation.

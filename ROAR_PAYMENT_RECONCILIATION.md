# ROAR Payment Reconciliation SOP

## Financial Separation Principle
ROAR Payment Operating Center separates five distinct figures so accounting never confuses booked orders with settled cash:
1. **Order Value (`orderValueVnd`):** Sum of non-cancelled orders.
2. **Cash Received (`cashReceivedVnd`):** Sum of verified `capture` entries in `roar_payment_ledger`.
3. **Revenue Recognized (`revenueRecognizedVnd`):** Sum of `Completed` orders.
4. **Receivable (`receivableVnd`):** `max(0, Order Value - (Cash Received - Refunded))`.
5. **Refund (`refundedVnd`):** Sum of `refund` entries in `roar_payment_ledger`.

## Daily Reconciliation Workflow
1. Open **ERP → Két & Quỹ → Payment Operating Center (payOS VietQR)**.
2. Review **Chờ thanh toán** and **Thất bại / Hết hạn** tabs.
3. Export Excel reconciliation report (formula-injection protected via `sanitizeSpreadsheetCell`).
4. Cross-check bank reference codes against payOS dashboard & bank statement.
5. For refunds: create request (`pending_approval`), assign a second manager/approver (Separation of Duties), transfer manually once approved, then record the refund ledger entry.

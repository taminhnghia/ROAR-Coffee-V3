# ROAR DOS 4.0 — Test Report (`4.0.0-alpha.4-unified`)

> **ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.** · *Igniting Courage. Defining Character.*

## 1. Kết quả kiểm thử đã chạy thực tế

| Hạng mục | Lệnh thực thi | Kết quả |
|---|---|---|
| TypeScript Typecheck | `tsc --noEmit` (`lint_applet`) | **PASS (0 errors)** |
| Vite Production Build | `vite build` (`compile_applet`) | **PASS** |
| SQLite Validate (read-only) | `bun run db:validate` | **PASS** (`integrity: ok`, `foreignKeyViolations: 0`, `duplicateSkus: 0`) |
| SQLite Reconcile (read-only) | `bun run db:reconcile` | **PASS** (`negativeStock: 0`, `negativeWallet: 0`, `negativePoints: 0`, `orphanItems: 0`) |
| Automated Test Suite | `bun run test` | **PASS (25/25 tests, 0 failed)** |
| Vercel Smoke Test | `bun run smoke:vercel` | **PASS (13 `api/**/*.ts`, `dist/`, `operating-mode`, `health`, ephemeral gift-card honesty)** |

## 2. Phạm vi bao phủ trong `tests/roar-v4-alpha4-unified.test.ts`

Thực thi trực tiếp qua **Express HTTP API thật** trên **bản sao SQLite cô lập** (`roar_coffee.test.db`):
- Báo giá thống nhất (`POST /api/pricing/calculate`) khớp tổng tiền checkout (`POST /api/unified/orders`) và gộp dòng SKU trùng.
- Chặn đặt vượt tồn khả dụng kể cả khi truyền lẫn `productId` và `sku` cùng trỏ 1 sản phẩm.
- Hai request checkout đồng thời cùng `Idempotency-Key` chỉ tạo đúng **1 đơn hàng**.
- Dùng lại `Idempotency-Key` khác khách hàng hoặc khác payload → trả **`409 Conflict`** (không rò rỉ dữ liệu).
- Đóng và mở lại server + DB từ đĩa → replay cùng `Idempotency-Key` trả đúng `orderNumber` cũ (`X-Idempotent-Replay: true`).
- Tách bạch nhiệm vụ RBAC (`order_manager` bị chặn **`403`** ở `record_payment`, `/api/erp/reconciliation/live`, `/api/erp/cockpit/summary`, `/api/erp/inventory/adjust`, và header `X-Company-Id` khác công ty).
- Chặn hoàn tất đơn prepaid chưa thanh toán đủ (`409`).
- Thanh toán từng đợt (`partial` → `paid`), chặn thu vượt (`409`), chặn thu tiền trên đơn `Cancelled` (`409`).
- Hoàn hàng một phần với `qcDisposition: 'quarantine'` đi vào bucket cách ly + hoàn tiền một phần trả `partially_refunded`.
- Bán công nợ B2B theo hạn mức, chặn vượt hạn mức, giải phóng công nợ khi hủy đơn.
- Cockpit tài chính hiển thị trung thực `verifiedCogsVnd: null` & `"Chưa có dữ liệu giá vốn"` khi chưa có chứng từ giá vốn.
- Sao lưu & kiểm tra `PRAGMA integrity_check === 'ok'`, và round-trip `exceljs`.

## 3. Lỗi thực tế được phát hiện & khắc phục ngay bởi bộ test Alpha 4

1. `server/auth.ts` lọc quyền trong `admin_permissions_json` theo `ALL_ADMIN_PERMISSIONS`, vô tình loại bỏ các quyền chi tiết SoD (`record_payment`, `approve_refund`, `adjust_stock`, `view_financial_reports`). Đã bổ sung `resolveLiveOperationsPermissions` có allowlist nghiêm ngặt trong `server/services/registerAlpha3StableRoutes.ts` (không nới lỏng `server/auth.ts`).
2. `approveOrderRefund` trả `paymentStatus` cũ (`'paid'`) do spread `...after` lấy trước khi `UPDATE orders`. Đã sửa để trả trạng thái mới `'partially_refunded'` / `'refunded'` chính xác (đồng thời dọn 2 cảnh báo `TS2783` bằng `refundAmountVnd`).
3. Lệch mặc định `tenantId` giữa `signSessionToken` (`'roar_default'`) và route tạo tài khoản công nợ B2B / đơn thống nhất (`'roar-vn'`). Đã đồng bộ về `req.authUser?.tenantId || 'roar_default'`.

# ROAR DOS 4.0 — Ma trận máy trạng thái đơn hàng (`4.0.0-alpha.4-unified`)

> **ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.** · *Igniting Courage. Defining Character.*

## 1. Luồng trạng thái chính (Canonical Order State Machine)

```
Draft → Pending → Confirmed → Reserved → Processing → Shipped → Delivered → Completed
```

## 2. Luồng ngoại lệ được kiểm soát

- `Cancelled` (từ `Draft`, `Pending`, `Confirmed`, `Reserved`, `Processing`)
- `Returned` (từ `Shipped`, `Delivered`, `Completed`, `Partially Returned`, `Partially Refunded`)
- `Partially Returned` (từ `Shipped`, `Delivered`, `Completed`)
- `Refunded` (từ `Completed`, `Cancelled`, `Returned`, `Partially Returned`, `Partially Refunded`)
- `Partially Refunded` (từ `Completed`, `Cancelled`, `Returned`, `Partially Returned`)

## 3. Tương thích ngược với SQLite CHECK constraint cũ (`orders.order_status`)

Bảng `orders` giữ nguyên ràng buộc CHECK cũ `('Pending', 'Confirmed', 'Processing', 'Shipping', 'Completed', 'Cancelled', 'Returned')` (không xóa/sửa bảng phá hủy). Trạng thái chuẩn lưu tại `roar_order_lifecycle.canonical_status` và ánh xạ sang `orders.order_status` qua `mapCanonicalToLegacyStatus()`:

| Canonical Status | Legacy `orders.order_status` |
|---|---|
| `Draft`, `Pending` | `Pending` |
| `Confirmed`, `Reserved` | `Confirmed` |
| `Processing` | `Processing` |
| `Shipped`, `Delivered` | `Shipping` |
| `Completed`, `Partially Refunded` | `Completed` |
| `Cancelled`, `Refunded` | `Cancelled` |
| `Returned`, `Partially Returned` | `Returned` |

## 4. Quy tắc kiểm soát nghiệp vụ & Tách bạch nhiệm vụ (SoD)

| Hành động (`POST /api/erp/orders/:orderCode/workflow`) | Quyền RBAC bắt buộc | Ràng buộc nghiệp vụ |
|---|---|---|
| `confirm` | `confirm_order` (`orders`) | Chặn chuyển trạng thái không hợp lệ |
| `reserve_stock` | `reserve_inventory` (`orders`) | Chặn giữ hàng trên đơn hủy/hoàn; kiểm tra tồn khả dụng |
| `issue_stock` | `issue_inventory` (`orders`) | Chống xuất kho trùng; chặn xuất âm |
| `ship` / `deliver` | `confirm_order` (`orders`) | Theo đúng thứ tự `Processing → Shipped → Delivered` |
| `record_payment` | `record_payment` (Tài chính) | Chặn thu tiền đơn `Cancelled`/`Returned`/`Refunded`; chống thu quá hạn mức (`409`); hỗ trợ thu nhiều đợt |
| `approve_refund` | `approve_refund` (Tài chính) | Chống hoàn vượt thực thu ròng (`409`); idempotent |
| `complete` | `complete_order` (`orders`) | Chặn hoàn tất đơn chưa thanh toán đủ (trừ chính sách `b2b_credit`); tích điểm đúng 1 lần |
| `cancel` | `confirm_order` (`orders`) | Giải phóng reservation, giải phóng hạn mức công nợ B2B, thu hồi điểm nếu có |
| `return` / `partial_return` | `reserve_inventory` (`orders`) | Phân luồng QC (`restock` nhập lại bán / `quarantine` cách ly / `damaged` hư hỏng) |

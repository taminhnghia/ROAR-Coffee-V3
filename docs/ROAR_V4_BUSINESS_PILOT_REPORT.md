# ROAR DOS 4.0 — Business Pilot Report (`4.0.0-beta.1-pilot`)

> **ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.** · *Igniting Courage. Defining Character.*

- **Test File:** `tests/roar-v4-beta1-pilot.test.ts` (kết hợp `tests/roar-v4-alpha5-integrity.test.ts`)
- **Môi trường:** Express HTTP thực + SQLite cô lập (`os.tmpdir()` cloned từ `data/roar_coffee.db`), dữ liệu tổng hợp hoàn toàn.
- **Trạng thái sản xuất:** **`productionReady: false`** (Vercel First — Commercial Production Later).

## Kết quả luồng nghiệp vụ 22 bước (Pilot E2E)

| Bước | Nghiệp vụ | Kết quả | Ghi chú kỹ thuật |
| :--- | :--- | :---: | :--- |
| 1–6 | Master Data 19 nhóm (NCC, PO, mẻ rang, QC, BOM, FEFO) | PASS | `GET /api/master-data/summary` trả đủ 19 nhóm |
| 7 | Nhập kho thành phẩm có chứng từ (`PILOT-PN-001`) | PASS | `POST /api/erp/inventory/adjust` |
| 8 | Phê duyệt giá vốn SKU xác minh (`roar_sku_cost_history`) | PASS | Yêu cầu quyền tách biệt `approve_sku_cost` |
| 9 | Phê duyệt Bảng giá sỉ & hạn mức tín dụng B2B | PASS | Yêu cầu `manage_price_list` & `approve_credit_limit` |
| 10 | Tạo đơn đa kênh (Web Shop & B2B Credit) | PASS | `POST /api/unified/orders` + idempotency scoped |
| 11–17 | Giữ hàng → Xuất kho → Giao → Thanh toán VietQR → Hoàn tất | PASS | Chặn hoàn tất khi chưa thanh toán (`409`); tích điểm loyalty |
| 18 | Hủy đơn B2B & giải phóng hạn mức công nợ | PASS | `used_credit_vnd` quay về `0` |
| 19–20 | Management Cockpit & Role-scoped Intelligence | PASS | Tách bạch doanh số, doanh thu, tiền thu, AR, COGS, OPEX |
| 21–22 | Đối soát trực tiếp & kiểm tra sao lưu SQLite (`integrity_check`) | PASS | Backup đọc lại trả `ok` |

## Dữ liệu Pilot chưa ghi vào cơ sở dữ liệu thật
Toàn bộ dữ liệu thử nghiệm chạy trên bản sao tạm trong thư mục `os.tmpdir()` và tự động dọn sạch sau khi kết thúc.

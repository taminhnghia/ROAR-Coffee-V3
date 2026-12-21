# ROAR DOS 4.0 — Production Readiness (`4.0.0-alpha.3-stable`)

**`productionReady`: `false`**  
Phiên bản này đạt mức **ổn định chức năng & an toàn nội bộ (Alpha 3 Stable)** nhưng **chưa bật chế độ vận hành Production tự động** cho đến khi hoàn tất các điều kiện vận hành bên dưới.

## Checklist bắt buộc trước khi chuyển sang `Operating Mode`

| Điều kiện | Trạng thái hiện tại | Hành động cần thiết |
|---|---|---|
| `AUTH_SECRET` mạnh (>= 32 ký tự ngẫu nhiên) | ⚠️ Chưa xác nhận trên môi trường prod | Thiết lập trong biến môi trường Production Secrets |
| `ROAR_ERP_DISABLE_DEMO_SWITCH=true` | ⚠️ Chưa xác nhận trên môi trường prod | Khóa chuyển đổi tài khoản demo trước khi nhận dữ liệu thật |
| Ổ đĩa bền vững (`ROAR_DATA_DIR`) cho SQLite | ⚠️ Preview/Serverless chưa có disk bền vững | Gắn persistent disk (hoặc nâng cấp PostgreSQL theo `ROAR_V4_DEFERRED_SERVICES.md`) |
| Loại bỏ mật khẩu plaintext trong code/tài liệu | ✅ Đã đạt (`0` matches) | Đổi mật khẩu tài khoản quản trị thực tế trực tiếp trên DB prod |
| Backup & xác minh khôi phục SQLite | ✅ CLI `bun run db:backup` sẵn sàng | Đặt lịch backup tự động định kỳ sang kho lưu trữ riêng |
| Dữ liệu giá vốn thực tế (`COGS`) | ⏳ Chưa chuẩn hóa | Nhập giá vốn thực tế trước khi chạy báo cáo lợi nhuận ròng (hệ thống không tự suy diễn) |
| Kiểm thửCI/CD GitHub Actions | ✅ Workflow đã sửa dùng Bun + `bun.lock` | Đồng bộ workspace lên GitHub để xác nhận badge xanh trực tiếp trên runner |
| Loại bỏ dependency trực tiếp nguy hiểm (`xlsx@0.18.5`) | ✅ Đã hoàn tất (chuyển sang `exceljs`) | Theo dõi bản vá upstream cho 14 transitive advisories (`cross-spawn`, `firebase`, `exceljs`) |
| Email giao dịch & đối soát thanh toán tự động | ⏳ Tạm hoãn (xem `ROAR_V4_DEFERRED_SERVICES.md`) | Cấu hình `RESEND_API_KEY` và webhook thanh toán khi go-live |

## Ghi chú về môi trường Serverless / Preview

Nếu chạy ứng dụng trên môi trường không có ổ đĩa bền vững (như serverless filesystem tạm), API `GET /api/system/operating-mode` sẽ tự động trả về `mode: "preview"` và `serverlessEphemeralWarning: true`. **Không dùng môi trường Preview/Demo để ghi nhận giao dịch thật của khách hàng.**

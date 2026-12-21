# ROAR DOS 4.0 — Production Readiness (`4.0.0-alpha.4-unified`)

**`productionReady`: `false`**  
Phiên bản `4.0.0-alpha.4-unified` hoàn thiện tầng nghiệp vụ hợp nhất, kiểm soát giao dịch (idempotency `409`, state machine, SoD RBAC, QC hoàn hàng, công nợ B2B, giá vốn xác minh) nhưng **chưa chuyển sang Production** cho đến khi hoàn tất các điều kiện hạ tầng và vận hành sau:

## Checklist bắt buộc trước khi chuyển sang `Operating Mode`

| Điều kiện | Trạng thái hiện tại | Hành động cần thiết |
|---|---|---|
| `AUTH_SECRET` mạnh (>= 32 ký tự ngẫu nhiên) | ⚠️ Chưa xác nhận trên prod | Thiết lập trong biến môi trường Production Secrets |
| `ROAR_ERP_DISABLE_DEMO_SWITCH=true` | ⚠️ Chưa xác nhận trên prod | Khóa chuyển đổi tài khoản demo trước khi ghi giao dịch thật |
| Lưu trữ SQLite bền vững (`ROAR_DATA_DIR`) | ⚠️ Vercel chỉ chạy SPA tĩnh + 11 `api/*` | Triển khai `server.ts` trên Node 22 có persistent disk (hoặc PostgreSQL khi scale) |
| Kiểm tra quyền ghi thực tế (`storageVerifiedWritable`) | ✅ Đã bổ sung probe ghi thật | Tự động hạ về `preview` nếu ổ đĩa không ghi được |
| Dữ liệu giá vốn xác minh (`roar_sku_cost_history`) | ⏳ 0 SKU được nhập xác minh | Nhập chứng từ giá vốn thực tế trước khi đọc báo cáo lợi nhuận gộp/ròng |
| Tách bạch nhiệm vụ RBAC (SoD) | ✅ Đã kiểm thử HTTP `403` | Rà soát phân quyền nhân sự thực tế trên bảng `users` prod |
| Backup & khôi phục SQLite | ✅ `bun run db:backup` & test khôi phục `integrity: ok` | Đặt lịch backup tự động sang kho lưu trữ độc lập |
| Đồng bộ GitHub CI/CD | ⚠️ Sandbox không có `.git` | Push mã lên GitHub để xác nhận workflow `.github/workflows/roar-dos-ci.yml` xanh |
| `bun audit` | ⚠️ 14 transitive advisories | Theo dõi upstream (`cross-spawn`, `firebase`, `exceljs`); direct `xlsx@0.18.5` đã gỡ |

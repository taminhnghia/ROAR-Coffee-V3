# ROAR DOS 4.0 — Next Roadmap (Operations First, Infrastructure Later)

> **ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.**  
> Chiến lược từ `4.0.0-alpha.4-unified`: **Hoàn thiện vận hành hợp nhất, ổn định trên chi phí tối thiểu trước khi đầu tư mở rộng hạ tầng**.

## Giai đoạn A — Vận hành hợp nhất & Ổn định (`4.0.0-alpha.4-unified`, hiện tại)
- Thống nhất GitHub Actions CI/CD với **Bun + `bun.lock`**, loại bỏ `xlsx@0.18.5` (thay bằng `exceljs`).
- Hoàn thiện **Unified Order Engine**, máy trạng thái 13 trạng thái tương thích ngược SQLite CHECK, scoped idempotency (`409`).
- Hoàn thiện **Payment Engine** (partial/refund/overpayment guard/chặn đơn hủy), **B2B Credit**, **WMS QC hoàn hàng** (`restock`/`quarantine`/`damaged`), và **giá vốn xác minh** (append-only, không suy diễn).
- Thực thi **Segregation of Duties RBAC** & tích hợp thật `UnifiedOperationsPanel` + `OperatingModeBadge` (`Offline`/`Unknown` safe).
- Kiểm thử E2E thực tế trên Express API + bản sao SQLite tách biệt (**24/24 PASS**).

## Giai đoạn B — Chuẩn bị vận hành thực tế chi phí thấp (`4.0.0-beta.1`)
- Đồng bộ đầy đủ `COGS` (giá vốn thực tế) cho từng SKU trong danh mục sản phẩm (không suy diễn khi chưa có số liệu).
- Hoàn tất rà soát mobile responsive trên toàn bộ trang Admin CMS và ERP đa cột.
- Kích hoạt backup SQLite tự động theo lịch (`bun run db:backup`) ra kho lưu trữ bền vững riêng.
- Thiết lập môi trường **Operating Mode** đơn giản trên 1 host có ổ đĩa bền vững (giữ SQLite, đặt `AUTH_SECRET`, khóa demo switch).
- Kích hoạt **Resend** (free tier 3.000 email/tháng) để gửi email xác nhận đơn và khôi phục mật khẩu thực tế.

## Giai đoạn C — Theo dõi & tự động hóa nhẹ (`4.0.0-rc.1`)
- Gắn webhook thanh toán tự động (VietQR/SePay/VNPay) vào `recordOrderPayment()` có `idempotencyKey`.
- Bổ sung theo dõi lỗi (Sentry developer tier) với lọc dữ liệu nhạy cảm.
- Rà soát và nâng cấp các dependency bắc cầu khi bản vá upstream phát hành (`cross-spawn`, `@grpc/grpc-js`, `websocket-driver`, `unzipper`).

## Giai đoạn D — Mở rộng hạ tầng khi đạt ngưỡng tải (`4.1+`)
Chỉ kích hoạt các dịch vụ trong `docs/ROAR_V4_DEFERRED_SERVICES.md` khi có nhu cầu kinh doanh thực sự:
- PostgreSQL / Supabase khi số lượng ghi đồng thời vượt khả năng single-file SQLite.
- Cloudflare R2 / S3 khi dung lượng media và backup vượt 1–2 GB.
- Redis / multi-instance / Cloud Run khi chạy nhiều backend replicas.
- Tích hợp ngoài (n8n, NEXO ERP ngoài, VinaOffice) khi có hợp đồng và API credentials chính thức.

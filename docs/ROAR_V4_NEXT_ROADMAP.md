# ROAR DOS 4.0 — Next Roadmap (Operations First, Infrastructure Later)

> **ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.**  
> Chiến lược từ `4.0.0-alpha.3-stable`: **Hoàn thiện vận hành phần mềm ổn định trên chi phí tối thiểu trước khi đầu tư mở rộng hạ tầng**.

## Giai đoạn A — Ổn định vận hành (`4.0.0-alpha.3-stable`, hiện tại)
- Thống nhất GitHub Actions CI/CD với **Bun + `bun.lock`** (xóa bỏ lỗi `Setup Node.js 22` / `cache: 'npm'`).
- Loại bỏ hoàn toàn `xlsx@0.18.5` (thay bằng `exceljs` tải động an toàn trong `src/lib/spreadsheetService.ts`).
- Chuẩn hóa **Operating Modes** (`preview` / `demo` / `operating`) và hiển thị trực quan trên Admin/ERP.
- Hoàn thiện 19 nhóm Master Data + Single Source of Truth + API đối soát và workflow đơn hàng 12 bước chống trùng lặp.
- Kiểm thử E2E thực tế trên Express API + bản sao SQLite tách biệt (`23/23` PASS).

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

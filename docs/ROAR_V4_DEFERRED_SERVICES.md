# ROAR DOS 4.0 — Deferred Services & Vercel First Policy

> **ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.** · *Igniting Courage. Defining Character.*  
> **Official Website:** `https://roarcoffee.vn/`  
> **Chiến lược:** **Vercel First – Commercial Production Later** (`4.0.0-alpha.4-unified`)

## 1. Hạ tầng đang dùng hiện tại (Không phát sinh chi phí mới)

- **Vercel** (`vercel.json`): Phục vụ storefront/SPA (`dist/`), tên miền `roarcoffee.vn` (giữ nguyên DNS), static snapshots (`roar-snapshot.json`, `roar-market-snapshot.json`), và **13 serverless functions** trong `api/`.
- **Firebase / Firestore** (đã tích hợp sẵn): Lưu trữ bền vững phù hợp cho dữ liệu cloud preview / inbox / social sync / realtime PvP / traffic analytics theo `firestore.rules`.
- **SQLite** (`data/roar_coffee.db`): Dùng cho phát triển cục bộ, kiểm thử tự động và backend Node.js có ổ đĩa bền vững.
- **GitHub + Bun**: CI/CD theo lockfile duy nhất `bun.lock`.

## 2. Quy tắc an toàn bắt buộc trên Vercel First

- Không ghi nhận giao dịch thương mại thật vào filesystem tạm, mock database, in-memory `Map`, hoặc `localStorage`.
- `GET /api/system/operating-mode` trên Vercel luôn trả `mode: "preview"`, `deploymentPlatform: "vercel"`, `commercialTransactionsAllowed: false`.
- `POST /api/gift/digital-cards/issue` & `lookup` trên Vercel trả rõ `previewMode: true`, `persistent: false`, `commercialTransaction: false`.
- Không tự động kích hoạt thanh toán thật hoặc dịch vụ có phí khi chưa có phê duyệt của chủ dự án.

## 3. Danh sách dịch vụ hoãn triển khai (Deferred Until Commercial Production)

Tất cả các dịch vụ dưới đây **không bắt buộc** ở giai đoạn Vercel First:

| # | Dịch vụ | Trạng thái | Mục đích khi thương mại hóa | Điều kiện kích hoạt | Chi phí tham khảo |
|---|---|---|---|---|---|
| 1 | **PostgreSQL** | ⏸ Deferred | CSDL quan hệ đa kết nối, giao dịch ERP/OMS thương mại | Chuyển sang vận hành giao dịch thật tải cao | $0–$25/tháng |
| 2 | **Supabase** | ⏸ Deferred | Managed Postgres + Auth + Storage | Khi chọn Supabase thay self-managed Postgres | $0–$25+/tháng |
| 3 | **Redis** | ⏸ Deferred | Cache phân tán, rate-limit đa instance, SSE pub/sub | Chạy > 1 backend instance | $0–$10/tháng |
| 4 | **Railway / Render** | ⏸ Deferred | Host Node.js Express + persistent volume cho SQLite | Khi bật Operating Mode bằng `server.ts` | $5–$15/tháng |
| 5 | **Cloud Run** | ⏸ Deferred | Container serverless trên GCP | Sau khi đã chuyển DB sang Postgres/Cloud SQL | Theo lưu lượng |
| 6 | **Cloudflare R2 / S3** | ⏸ Deferred | Object storage media, PDF, backup SQLite | Dung lượng media/backup > 1–2 GB | $0–thấp |
| 7 | **Sentry** | ⏸ Deferred | Giám sát lỗi frontend/backend & cảnh báo SLA | Nhận giao dịch thật 24/7 | $0–$26+/tháng |
| 8 | **Resend** | ⏸ Deferred | Email giao dịch qua domain `roarcoffee.vn` | Chủ dự án phê duyệt gửi mail thật + DNS SPF/DKIM | $0–$20+/tháng |
| 9 | **Payment Gateway thật (VietQR/SePay/Casso/VNPay)** | ⏸ Deferred | Đối soát thanh toán tự động (webhook secret HMAC) | Phê duyệt chủ dự án + kho lưu trữ giao dịch bền vững | Theo phí GD |
| 10 | **n8n** | ⏸ Deferred | Tự động hóa workflow ngoài ứng dụng | Khi cần tích hợp đa SaaS bên thứ 3 | $0–$20+/tháng |
| 11 | **External NEXO ERP / VinaOffice** | ⏸ Deferred | Đồng bộ bên thứ 3 | Có hợp đồng & API credentials chính thức | Theo hợp đồng |

## 4. Khả năng nâng cấp không cần viết lại

Toàn bộ domain services (`server/services/roarDomainServices.ts`), state machine đơn hàng, scoped idempotency, payment ledger, WMS, costing append-only, SoD RBAC và schema PostgreSQL đích (`db/migrations/postgresql/0001_roar_dos_v4_core.sql`) đã tách lớp rõ ràng để nâng cấp sang Commercial Production mà không phải xây dựng lại frontend hay nghiệp vụ.

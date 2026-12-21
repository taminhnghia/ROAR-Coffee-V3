# ROAR DOS 4.0 — Ma trận tương thích Vercel (`4.0.0-alpha.4-unified`)

> **ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.** · *Igniting Courage. Defining Character.*  
> **Official Website:** `https://roarcoffee.vn/` · **Chiến lược:** *Vercel First – Commercial Production Later*

## 1. Danh sách 13 Serverless Functions trong `api/` trên Vercel

| File Serverless | Chức năng | Trạng thái lưu trữ trên Vercel |
|---|---|---|
| `api/health.ts` *(Mới)* | Liveness probe JSON không lộ secret | Read-only (`commercialTransactionsAllowed: false`) |
| `api/system/operating-mode.ts` *(Mới)* | Báo cáo trung thực `mode: "preview"`, `deploymentPlatform: "vercel"` | Read-only (`serverlessEphemeralWarning: true`) |
| `api/ai/chat.ts` | Tư vấn AI | Không ghi DB giao dịch (`GEMINI_API_KEY`) |
| `api/barista-vision.ts` | Phân tích ảnh Barista | Không ghi DB giao dịch (`GEMINI_API_KEY`) |
| `api/erp-ai-scan.ts` | Quét chứng từ ERP bằng AI | Không ghi DB giao dịch (`GEMINI_API_KEY`) |
| `api/exchange-rate/vietcombank.ts` | Tỷ giá Vietcombank | External HTTP read |
| `api/gift/digital-cards/issue.ts` | Phát hành thẻ quà tặng số (Preview) | **Bộ nhớ tạm serverless** (`previewMode: true, persistent: false, commercialTransaction: false`) |
| `api/gift/digital-cards/lookup.ts` | Tra cứu thẻ quà tặng số (Preview) | **Bộ nhớ tạm serverless** (`previewMode: true, persistent: false`) |
| `api/market-prices.ts` | Giá cà phê thị trường | Snapshot / External read |
| `api/notify.ts` | Gửi thông báo quản trị (nếu có env) | Outbound webhook / Resend (tùy chọn, không bắt buộc) |
| `api/og.ts` | OpenGraph social share động cho `roarcoffee.vn` | Read-only |
| `api/tts.ts` | Text-to-Speech | Stateless |
| `api/webhooks/vietqr.ts` | Xác thực secret VietQR & gửi thông báo | Không ghi DB giao dịch trên temp FS |

## 2. Phân tách rõ Vercel Preview vs Node Express (SQLite / Commercial)

| Nhóm module | Vercel First (`dist/` + 13 `api/*` + Firestore) | Node.js 22 Express + Disk (`server.ts` + SQLite) |
|---|---|---|
| Web Storefront, Journal, Coffee Lab, Games, Tools, Nutrition 360, World Menu | Chạy ổn định (snapshot + Firestore khi phù hợp) | Chạy đầy đủ (SQLite trực tiếp) |
| Operating Mode Badge & Safety Notice | Hiển thị **`Vercel Preview`** rõ ràng | Hiển thị `Preview Mode` / `Demo Mode` / `Operating` |
| ERP, CRM, POS, WMS, Manufacturing, Accounting, HRM, Marketing, Loyalty, B2B | Preview / Demo an toàn — **không ghi đơn thật vào temp FS hoặc `localStorage`** | Vận hành đầy đủ khi gắn `ROAR_DATA_DIR`, `AUTH_SECRET`, và khóa demo switch |
| Kiểm thử tự động | `bun run smoke:vercel` | `bun run test` + `db:validate` + `db:reconcile` |


## Cập nhật `4.0.0-beta.1-pilot` (Alpha 6 Vercel Stable)
- **Cloud Preview Data Adapter (`src/lib/dataAccessLayer.ts`)**: Phân tách rõ 4 chế độ dữ liệu: `sqlite` | `firebase_preview` | `static_snapshot` | `demo_isolated`.
- **Digital Gift Card Privacy (C04)**: `api/gift/digital-cards/lookup.ts` đã ẩn `recipient_email`, `recipient_contact`, `voice_note_data` khi chưa xác minh thông tin người nhận; thêm rate limiting trên cả `issue.ts` và `lookup.ts`. Firestore tiếp tục giữ nguyên `default-deny`.
- **System Health Center (C06)**: Thêm `GET /api/system/health-center` (zero-secret) và tab UI **Sức khỏe hệ thống**.
- **Lưu ý giới hạn Vercel Hobby Plan**: Repo hiện có **13** serverless function trong `api/`. Gói Vercel Hobby giới hạn **12 functions/deployment** — cần gộp ít nhất 1 function nếu triển khai trên gói Hobby.

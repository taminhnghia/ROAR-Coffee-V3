# ROAR DOS 4.0 — Deployment Verification (`4.0.0-beta.1-pilot`)

> **Phân tách trung thực Local vs GitHub CI vs Vercel vs Live `roarcoffee.vn`**

| Môi trường | Trạng thái | Ghi chú trung thực |
| :--- | :---: | :--- |
| **Local Sandbox** (`bun run db:validate`, `db:reconcile`, `test`, `lint`, `build`, `smoke:vercel`, `eslint firestore.rules`) | **ĐÃ XÁC MINH** | Chạy trực tiếp trên workspace hiện tại |
| **Live Sandbox Dev Server** (Port 3000) | **ĐÃ XÁC MINH** | Kiểm tra `GET /`, `/api/health`, `/api/system/operating-mode` |
| **GitHub Actions CI** (`.github/workflows/roar-dos-ci.yml`) | **CHƯA CHẠY TRÊN GITHUB** | Sandbox không có `.git` repo / không thể push trực tiếp |
| **Vercel Deployment** | **CHƯA XÁC MINH LIVE** | Đã xác minh tĩnh qua `bun run smoke:vercel` |
| **Live Domain (`roarcoffee.vn`)** | **CHƯA XÁC MINH LIVE** | Không có quyền truy cập DNS/Vercel production trong sandbox |

## Lưu ý quan trọng về giới hạn Vercel Hobby Plan
- **Số lượng Serverless Function hiện có trong `api/`:** **13 file** (`health.ts`, `system/operating-mode.ts`, `ai/chat.ts`, `barista-vision.ts`, `erp-ai-scan.ts`, `exchange-rate/vietcombank.ts`, `gift/digital-cards/issue.ts`, `gift/digital-cards/lookup.ts`, `market-prices.ts`, `notify.ts`, `og.ts`, `tts.ts`, `webhooks/vietqr.ts`).
- **Giới hạn Vercel Hobby Plan:** tối đa **12 Serverless Functions / deployment**. Nếu triển khai trên gói Hobby (thay vì Pro), cần gộp tối thiểu 1 function (ví dụ gộp `/api/health` vào `/api/system/operating-mode` với rewrite) trước khi deploy live.
- **Commercial Production Later:** Các nghiệp vụ ERP/SQLite cần ổ đĩa bền vững (`ROAR_DATA_DIR`), `AUTH_SECRET` (>= 32 ký tự), `ROAR_ERP_DISABLE_DEMO_SWITCH=true` trước khi mở giao dịch thật (`commercialTransactionsAllowed: false`).

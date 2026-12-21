# ROAR DOS 4.0 — Production Readiness (`4.0.0-alpha.4-unified`)

**`productionReady`: `false`**  
**Chiến lược hiện tại:** **Vercel First – Commercial Production Later** (`https://roarcoffee.vn/`).

> Hệ thống **CHƯA** được tuyên bố sẵn sàng thương mại hóa vì chưa xác minh đầy đủ hạ tầng lưu trữ giao dịch bền vững, khóa thanh toán thật, sao lưu tự động và dữ liệu giá vốn trên môi trường sản xuất.

## Điều kiện bắt buộc còn thiếu trước khi kích hoạt Commercial Production

| Nhóm kiểm soát | Trạng thái trên Vercel First | Điều kiện còn thiếu trước Commercial Production |
|---|---|---|
| **1. Lưu trữ dữ liệu (Storage)** | 🟡 Preview/Demo (`firestore` cho cloud preview + snapshot tĩnh; SQLite cho local/test) | Phải triển khai backend Node.js `server.ts` trên ổ đĩa bền vững (`ROAR_DATA_DIR`) có probe ghi thật **hoặc** chuyển sang PostgreSQL; không dùng temp FS / `localStorage` cho đơn hàng thật. |
| **2. Phân quyền (RBAC & SoD)** | ✅ Đã kiểm thử HTTP `403` trên SQLite API | Rà soát & gán quyền nhân sự thực tế trên DB sản xuất; khóa `ROAR_ERP_DISABLE_DEMO_SWITCH=true`. |
| **3. Bảo mật (Security)** | 🟡 Đã gỡ `xlsx@0.18.5`, 0 mật khẩu cứng, headers bảo mật Vercel | Thiết lập `AUTH_SECRET` mạnh (`>= 32` ký tự) trên prod, xoay khóa định kỳ, theo dõi 14 cảnh báo transitive (`bun audit`), kiểm thử lại `firestore.rules` khi mở rộng collection. |
| **4. Thanh toán (Payments)** | ⏸ Chưa kích hoạt thanh toán thật | Không tự động kích hoạt webhook/gateway có phí; khi chủ dự án duyệt cần cấu hình `ROAR_VIETQR_WEBHOOK_SECRET`, đối soát ledger bền vững, và khóa trùng lặp mã giao dịch ngân hàng. |
| **5. Sao lưu & Khôi phục (Backup)** | ✅ `bun run db:backup` đã kiểm chứng local (`integrity: ok`) | Thiết lập lịch backup tự động hằng ngày ra kho lưu trữ ngoài (R2/S3 hoặc cloud backup) và diễn tập khôi phục định kỳ. |
| **6. Toàn vẹn nghiệp vụ (Business Integrity)** | ✅ 25/25 automated tests + `db:validate` + `db:reconcile` PASS | Nhập đầy đủ giá vốn xác minh (`roar_sku_cost_history`, hiện 0 SKU) trước khi sử dụng báo cáo lợi nhuận gộp/ròng; kiểm tra quy trình vận hành thực tế cho tất cả 10 kênh tạo đơn. |
| **7. CI/CD & Giám sát** | ⚠️ Sandbox không có `.git` | Đồng bộ mã lên GitHub để chạy xanh `.github/workflows/roar-dos-ci.yml`; cân nhắc bật Sentry/Resend khi go-live. |

## Kiểm định bắt buộc sau mỗi lần cập nhật

1. `bun run lint` (`tsc --noEmit`)
2. `bun run test` (Unit + Integration + E2E HTTP + Vercel First posture)
3. `bun run build` (`vite build`)
4. `bun run smoke:vercel` (xác minh `vercel.json`, `dist/`, toàn bộ 13 `api/**/*.ts`, `operating-mode`, `health`, và gift-card honesty)

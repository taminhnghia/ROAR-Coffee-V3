# ROAR COFFEE® — ROAR DOS 4.0 (`4.0.0-rc.8-production-verified-candidate`)

> **ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.** · *Igniting Courage. Defining Character.*

Hệ sinh thái thương mại điện tử song ngữ (Tiếng Việt / English), B2B nhân xanh 27 cấu hình, POS / ERP / CRM / WMS / CMS, Loyalty, Affiliate, Journal, Coffee Lab, Gift Studio, Mini-Games, Nutrition 360, World Menu và SocialFlow.

Phiên bản hiện tại: **`4.0.0-rc.8-production-verified-candidate`** (*Prompt 20 — Final Engineering Closure & Commercial Readiness: giảm cảnh báo phụ thuộc từ 17 (6 High) xuống 6 (0 Critical, 0 High, 5 Moderate, 1 Low), giữ duy nhất `bun.lock` và 12/12 Vercel functions, hoàn thiện helper chia sẻ thủ công Facebook cho `/ban-tin-thi-truong` & `/journal`, đồng bộ `ROAR_PRODUCTION_BLOCKERS.json` / `docs/roar-v4-status.json` / tài liệu Setup 12 bước — `productionReady: false` và cả 4 cờ thương mại giữ `false` cho tới khi hoàn tất One-Time Setup & phê duyệt*). Xem `ROAR_RC8_ACCEPTANCE_REPORT.md`, `ROAR_RC8_BLOCKER_REGISTER.md`, `ROAR_RC8_SECURITY_REPORT.md`, `ROAR_RC8_DATABASE_REPORT.md`, `ROAR_DAILY_EDITORIAL_OPERATIONS.md`, `ROAR_ONE_TIME_PRODUCTION_SETUP.md`, `ROAR_PRODUCTION_LIVE_UAT.md` và `ROAR_GO_LIVE_RUNBOOK.md`.

---

## Chế độ vận hành (Operating Modes)

Hệ thống tự động phân biệt rõ 3 chế độ (truy vấn qua `GET /api/system/operating-mode`):

1. **Preview Mode (`preview`)**: Chạy phát triển hoặc chưa gắn ổ đĩa bền vững / chưa đủ cấu hình secret sản xuất. Không giả vờ lưu trữ giao dịch bền vững khi chạy trên filesystem tạm của serverless.
2. **Demo Mode (`demo`)**: Khi biến môi trường `ROAR_ERP_DISABLE_DEMO_SWITCH` không đặt thành `true`. Chỉ dùng để trải nghiệm/kiểm thử nội bộ; tuyệt đối không dùng cho giao dịch thật.
3. **Operating Mode (`operating`)**: Khi `NODE_ENV=production`, `AUTH_SECRET` mạnh (>= 32 ký tự), `ROAR_ERP_DISABLE_DEMO_SWITCH=true`, và SQLite chạy trên ổ đĩa bền vững (`ROAR_DATA_DIR` hoặc máy chủ có disk bền vững).

---

## Bảo toàn dữ liệu (Single-File SQLite + Snapshot)

1. **`data/roar_coffee.db` (Chế độ `DELETE` single-file):** Toàn bộ nghiệp vụ ghi trên SQLite chuẩn hóa.
2. **`data/roar-cms-snapshot.json` (Auto-Sync & Auto-Restore):** Tự động đồng bộ cấu hình & nội dung CMS.
3. **`public/roar-snapshot.json` (Static Preview Fallback):** Đi kèm trong `dist/` giúp storefront hiển thị đầy đủ ngay cả khi chạy chế độ tĩnh.

---

## Cài đặt & Chạy cục bộ (Bun + Node.js 22)

Yêu cầu: **Node.js 22+** và **Bun 1.4+** (lockfile chính thức duy nhất: `bun.lock`).

```bash
# 1. Cài đặt thư viện (đúng bun.lock)
bun install --frozen-lockfile

# 2. Chạy phát triển (Express + Vite + SQLite trên cổng 3000)
bun run dev

# 3. Kiểm tra chất lượng
bun run lint         # TypeScript typecheck
bun run test         # Unit + Integration + E2E API trên DB thử nghiệm tách biệt
bun run db:validate  # Kiểm tra toàn vẹn SQLite (chỉ đọc)
bun run db:reconcile # Đối soát tồn kho / ví / điểm / đơn hàng (chỉ đọc)
bun run build        # Production Vite build

# 4. Khởi chạy Production (sau khi đã build và đặt AUTH_SECRET >= 32 ký tự)
npm start
```

Truy cập:
- Storefront: `http://localhost:3000`
- Quản trị CMS: `http://localhost:3000/admin`
- Không gian ERP: `http://localhost:3000/erp`
- Kiểm tra sức khỏe: `http://localhost:3000/api/health`
- Trạng thái chế độ vận hành: `http://localhost:3000/api/system/operating-mode`

> **Lưu ý bảo mật:** Không lưu mật khẩu trong mã nguồn hoặc README. Thiết lập `AUTH_SECRET` (>= 32 ký tự ngẫu nhiên), `ROAR_ERP_DISABLE_DEMO_SWITCH=true`, và quản lý tài khoản quản trị trực tiếp trên cơ sở dữ liệu sản xuất / biến môi trường server.

---

## Tài liệu ROAR DOS 4.0

- `docs/roar-v4-status.json` — Trạng thái phát hành & các cổng kiểm thử thực tế
- `docs/ROAR_V4_DEFERRED_SERVICES.md` — Danh mục dịch vụ hạ tầng tạm hoãn để giữ chi phí thấp
- `docs/ROAR_V4_NEXT_ROADMAP.md` — Lộ trình vận hành trước, mở rộng hạ tầng sau
- `docs/ROAR_V4_TEST_REPORT.md` — Báo cáo kiểm thử thực tế
- `docs/ROAR_V4_PRODUCTION_READINESS.md` — Checklist điều kiện trước khi go-live Production
- `docs/ROAR_V4_EXECUTION_STATE.md` — Trạng thái thực thi phiên bản
- `docs/ROAR_V4_DATA_DICTIONARY.md` — Từ điển dữ liệu SQLite live
- `CHANGELOG.md` — Lịch sử thay đổi

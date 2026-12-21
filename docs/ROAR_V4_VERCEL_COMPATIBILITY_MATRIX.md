# ROAR DOS 4.0 — Ma trận tương thích Vercel (`4.0.0-alpha.4-unified`)

> **ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.** · *Igniting Courage. Defining Character.*

## 1. Kiến trúc triển khai thực tế của `vercel.json`

`vercel.json` đóng gói SPA tĩnh (`dist/`) và **chỉ chạy 11 serverless functions** nằm trong thư mục `api/`. **Các route Express trong `server.ts` (bao gồm SQLite, `/api/orders`, `/api/unified/*`, `/api/erp/*`, `/api/master-data/*`, `/api/pricing/*`) KHÔNG chạy trên Vercel static/serverless rewrite.**

Mọi đường dẫn không khớp `/api/` file thực tế (hoặc không có serverless handler) trên Vercel:
- Không trả về dữ liệu SQLite.
- Đối với đường dẫn giao diện sẽ rewrite về `/index.html`.
- `OperatingModeBadge` phát hiện phản hồi không phải JSON hợp lệ (hoặc mất kết nối) và hiển thị trung thực trạng thái **`Unknown`** hoặc **`Offline`** thay vì giả vờ kết nối backend.

## 2. Danh sách 11 Serverless Functions có mặt trên Vercel (`api/`)

| File Serverless | Mục đích | Phụ thuộc chính |
|---|---|---|
| `api/ai/chat.ts` | Chatbot / tư vấn AI | `GEMINI_API_KEY` |
| `api/barista-vision.ts` | Phân tích ảnh Barista | `GEMINI_API_KEY` |
| `api/erp-ai-scan.ts` | Quét chứng từ ERP bằng AI | `GEMINI_API_KEY` |
| `api/exchange-rate/vietcombank.ts` | Tỷ giá Vietcombank | External HTTP |
| `api/gift/digital-cards/issue.ts` | Phát hành thẻ quà tặng số | Config/Firebase |
| `api/gift/digital-cards/lookup.ts` | Tra cứu thẻ quà tặng số | Config/Firebase |
| `api/market-prices.ts` | Giá cà phê thị trường | Snapshot / External |
| `api/notify.ts` | Gửi thông báo | Channel webhook |
| `api/og.ts` | OpenGraph social card động | URL params |
| `api/tts.ts` | Text-to-Speech | AI/TTS key |
| `api/webhooks/vietqr.ts` | Webhook VietQR | Secret verify |

## 3. Phân nhóm vận hành theo hạ tầng

| Nhóm tính năng | Vercel Static + 11 `api/*` | Node.js 22 Express + Disk (`server.ts`) |
|---|---|---|
| Storefront, Journal, Coffee Lab, Games, Tools | Chạy đầy đủ (snapshot fallback) | Chạy đầy đủ (dữ liệu trực tiếp SQLite) |
| 11 API tiện ích / AI / OG / VietQR | Chạy qua Vercel Functions | Chạy qua Express server |
| Checkout hợp nhất, Idempotency SQLite, Kho WMS, Công nợ B2B, Cockpit 10 nhóm, RBAC SoD | **Không chạy trên Vercel** (chỉ hiển thị Offline/Unknown) | **Chạy đầy đủ & bền vững khi gắn `ROAR_DATA_DIR`** |

## 4. Khuyến nghị triển khai chi phí thấp

- Giai đoạn Alpha / Staging / Preview: Giữ Vercel phục vụ frontend preview tĩnh + 11 serverless endpoints; dùng Node.js 22 + Express + SQLite trên máy chủ có ổ đĩa bền vững cho vận hành ERP/đơn hàng thật.
- Chỉ nâng cấp sang PostgreSQL / Redis / Managed Worker khi lưu lượng giao dịch thực tế vượt khả năng của một node SQLite (xem `docs/ROAR_V4_DEFERRED_SERVICES.md`).

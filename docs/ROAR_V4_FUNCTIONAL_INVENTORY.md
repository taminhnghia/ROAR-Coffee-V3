# ROAR DOS 4.0 RC5 Candidate — Functional Inventory

| Module / Route | Phân loại trung thực | Bằng chứng |
| --- | --- | --- |
| Brand Master (`roarBrandMaster.ts`) | **Verified Working** | 8 linh vật, 4 mapping rang xay chủ lực, hex chưa duyệt để `null`. |
| ROAR PIM (`roarPim.ts`) | **Verified Working** | Đã bỏ fallback giả, 5 chiều trạng thái, đối soát 96 SKU SQLite thật. |
| Roasted Collection (`/uu-dai-ca-phe-rang`) | **Verified Working** | 9 sản phẩm catalog chính thức, ước tính chiết khấu nhiều sản phẩm. |
| Coffee Personalization (`/personalities`) | **Verified Working** | 10 tiêu chí tất định không cần AI key, đối chiếu SKU/giá active thật & cảnh báo vượt ngân sách. |
| Coffee Shop Economics (`/bao-gia-si`) | **Verified Working** | Tách rõ lợi nhuận gộp / lãi trên biến phí / lãi ròng ước tính, cảnh báo lỗ & số âm. |
| Digital Gift Card (`/digital-gift-card`, `/api/gift/digital-cards`) | **Preview Working** | Tách `accessToken` 128-bit, **ẩn toàn bộ tên gửi/nhận/lời nhắn/liên hệ/voice note** khi thiếu token, rate-limit, `no-store`, `no-referrer`, không có giá trị thanh toán. |
| Social OS (`digitalEcosystemRegistry.ts`) | **Partially Implemented** | 4 kênh / 7 series + hàm xuất CSV chống formula injection; chưa có giao diện lịch biên tập đầy đủ / chưa tự đăng bài. |
| DAM (`public/assets` — 206 files) | **Read-only** | Đã kiểm kê số lượng file thật; toàn bộ ở trạng thái `pending_review` / `needs_rights_verification`. |
| AI Command Center (8 modes) | **Configuration Required** | Chỉ đọc, schema input/output rõ ràng; cần `GEMINI_API_KEY` cho lớp LLM. |
| Production Activation Center | **Locked Read-Only** | `productionReady: false`, `commercialTransactionsAllowed: false`. |
| Payment Gateway / E-Invoice / Auto-Post | **External Service Deferred** | Xem `docs/ROAR_V4_DEFERRED_SERVICES.md`. |

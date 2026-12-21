# ROAR DOS 4.0 — AI Capability Matrix (`4.0.0-beta.1-pilot`)

> **Nguyên tắc an toàn:** Chỉ đọc & đề xuất (**Read & Propose Only**), phân quyền theo vai trò RBAC, không tự động đăng bài, không tự động chạy quảng cáo trả phí, không bịa KPI/COGS khi thiếu dữ liệu.

| Năng lực AI | Endpoint | Chế độ | Khi thiếu `GEMINI_API_KEY` | Tự ghi dữ liệu? |
| :--- | :--- | :--- | :--- | :---: |
| Barista AI Chat (Khách hàng) | `/api/ai/chat` | Read / Advisory | Fallback hướng dẫn pha chế nội bộ | Không |
| AI Barista Vision | `/api/barista-vision` | Read / Advisory | Thông báo rõ chưa cấu hình | Không |
| ERP AI Scan | `/api/erp-ai-scan` | Read / Draft | Yêu cầu kiểm duyệt thủ công | Không |
| **ROAR Executive Copilot** | `POST /api/erp/intelligence/copilot` | **Read & Propose Only** | Trả `aiConfigured: false` + số liệu thực tế theo quyền, **không giả lập** | **Không** |
| **Intelligence Summary** | `GET /api/erp/intelligence/summary` | Deterministic SQLite | Hoạt động không cần AI key | **Không** |

## Kiểm soát phân quyền & trung thực dữ liệu
- **Executive AOP/Finance**: chỉ trả về số liệu tài chính khi caller có `view_financial_reports` hoặc `super_admin`.
- **COGS**: chỉ hiển thị khi có quyền `view_financial_reports` hoặc `approve_sku_cost`.
- **Coffee Intelligence**: phân biệt rõ số liệu mẻ rang/QC/FEFO thực tế (`sourceType: 'actual'`) với giá thị trường tham khảo (`forecast/assumption`).
- **Marketing Intelligence**: `autoPublishEnabled: false`, `paidAdsAutomationEnabled: false`.

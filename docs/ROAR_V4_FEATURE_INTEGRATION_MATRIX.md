# ROAR DOS 4.0 — Ma trận tích hợp tính năng & API (`4.0.0-alpha.4-unified`)

> **ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.** · *Igniting Courage. Defining Character.*

## 1. Các phân hệ Alpha 4 được tích hợp trực tiếp vào UI (Không Mock Data)

| Endpoint Backend | UI Component gắn kết | Quyền truy cập | Trạng thái |
|---|---|---|---|
| `GET /api/system/operating-mode` | `OperatingModeBadge` (Header CMS & ERP) + `UnifiedOperationsPanel` | Công khai (không lộ secret) | Hoạt động (kèm Offline/Unknown) |
| `GET /api/system/health-deep` | `UnifiedOperationsPanel` → Tab *Cockpit & Sức khỏe* | `overview` | Hoạt động |
| `GET /api/erp/cockpit/summary` | `UnifiedOperationsPanel` → Tab *Cockpit & Sức khỏe* (10 nhóm + tách bạch tài chính) | `view_financial_reports` | Hoạt động |
| `GET /api/erp/reconciliation/live` | Backend & đối soát | `view_financial_reports` | Hoạt động |
| `GET /api/erp/orders/unified` | `UnifiedOperationsPanel` → Tab *Đơn hàng & State Machine* | `orders` | Hoạt động |
| `GET /api/erp/orders/:orderCode/lifecycle` | `UnifiedOperationsPanel` → Tab *Đơn hàng & State Machine* | `orders` | Hoạt động |
| `POST /api/erp/orders/:orderCode/workflow` | `UnifiedOperationsPanel` → Tab *Đơn hàng & State Machine* | Granular SoD RBAC | Hoạt động |
| `GET /api/erp/inventory/positions` | `UnifiedOperationsPanel` → Tab *Kho WMS & Giá vốn* | `products` | Hoạt động |
| `POST /api/erp/inventory/adjust` | `UnifiedOperationsPanel` → Tab *Kho WMS & Giá vốn* | `adjust_stock` | Hoạt động |
| `GET /api/erp/costing/skus` | `UnifiedOperationsPanel` → Tab *Kho WMS & Giá vốn* | `view_financial_reports` | Hoạt động |
| `POST /api/erp/costing/skus` | `UnifiedOperationsPanel` → Tab *Kho WMS & Giá vốn* | `adjust_stock` | Hoạt động |
| `GET /api/master-data/summary` | `UnifiedOperationsPanel` → Tab *Master Data & Báo giá* (19 nhóm) | `overview` | Hoạt động |
| `GET /api/master-data/consistency` | `UnifiedOperationsPanel` → Tab *Master Data & Báo giá* | `overview` | Hoạt động |
| `POST /api/pricing/calculate` | `UnifiedOperationsPanel` → Tab *Master Data & Báo giá* | Công khai (không lộ COGS) | Hoạt động |
| `POST /api/unified/orders` | API hợp nhất cho Shop/POS/B2B/Gift Studio/Sales/Distributor/Affiliate/Excel/API | Scoped Idempotency (`409`) | Hoạt động |
| `GET /api/erp/b2b/credit-accounts` | `UnifiedOperationsPanel` → Tab *Công nợ B2B* | `b2b` | Hoạt động |
| `POST /api/erp/b2b/credit-accounts` | `UnifiedOperationsPanel` → Tab *Công nợ B2B* | `view_financial_reports` | Hoạt động |

## 2. Bảo toàn toàn bộ hệ sinh thái hiện hữu

Không xóa route, module, ảnh, dữ liệu hoặc tính năng hiện có của: Storefront, Shop, Checkout, POS, B2B, Gift Studio, Loyalty, Affiliate, Journal, Coffee Lab, Games, Nutrition 360, World Menu, SocialFlow, ExcelJS Import/Export, CMS và ROAR ERP. `UnifiedOperationsPanel` được nạp lười (lazy-loaded) từ nút **Vận hành hợp nhất** (CMS) và **Hợp nhất** (ERP).

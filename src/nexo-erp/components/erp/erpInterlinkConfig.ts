import type { ErpSubModuleId } from '../../types/erpTypes';

export type WorkspaceNavTarget =
  | 'dashboard'
  | 'leads'
  | 'inbox'
  | 'pos'
  | 'campaigns'
  | 'orders'
  | 'inventory'
  | 'tasks'
  | 'operations'
  | 'erp'
  | 'automation'
  | 'reports'
  | 'settings';

export interface ErpInterlinkTarget {
  moduleId: ErpSubModuleId;
  relation: string;
  direction: 'upstream' | 'downstream' | 'related';
}

export interface WorkspaceInterlinkTarget {
  tab: WorkspaceNavTarget;
  label: string;
  relation: string;
}

export interface ErpWorkflowFlow {
  id: string;
  title: string;
  steps: Array<{
    moduleId: ErpSubModuleId;
    label: string;
  }>;
}

export interface ErpModuleInterlinkMeta {
  flowId: string;
  erpLinks: ErpInterlinkTarget[];
  workspaceLinks: WorkspaceInterlinkTarget[];
}

export const ERP_WORKFLOW_FLOWS: Record<string, ErpWorkflowFlow> = {
  o2c: {
    id: 'o2c',
    title: 'Chu trình Đơn hàng đến Thu tiền (O2C)',
    steps: [
      { moduleId: 'sales_fmcg', label: 'Bán hàng SO' },
      { moduleId: 'warehouse_wms', label: 'Kho WMS' },
      { moduleId: 'omnichannel_tax', label: 'HĐĐT VAT' },
      { moduleId: 'accounting_gl', label: 'Công nợ 131' },
      { moduleId: 'cash_treasury', label: 'Két & Thu chi' },
    ],
  },
  p2p: {
    id: 'p2p',
    title: 'Chu trình Mua hàng đến Thanh toán (P2P)',
    steps: [
      { moduleId: 'procurement_rfq', label: 'Mua hàng PO' },
      { moduleId: 'approvals', label: 'Phê duyệt' },
      { moduleId: 'warehouse_wms', label: 'Nhập kho WMS' },
      { moduleId: 'accounting_gl', label: 'Công nợ 331' },
      { moduleId: 'cash_treasury', label: 'Chi tiền NCC' },
    ],
  },
  retail_chain: {
    id: 'retail_chain',
    title: 'Chu trình Chuỗi Cửa hàng & F&B',
    steps: [
      { moduleId: 'retail_loyalty', label: 'POS & Loyalty' },
      { moduleId: 'chain_ops', label: 'Bếp KDS & BoM' },
      { moduleId: 'store_ops', label: 'Kiểm kê & SOP' },
      { moduleId: 'cash_treasury', label: 'Chốt ca & Nộp quỹ' },
      { moduleId: 'chain_finance', label: 'P&L Chuỗi' },
    ],
  },
  manufacturing: {
    id: 'manufacturing',
    title: 'Chu trình Sản xuất, Bảo dưỡng & Tài sản',
    steps: [
      { moduleId: 'procurement_rfq', label: 'Vật tư PO' },
      { moduleId: 'warehouse_wms', label: 'Xuất NVL' },
      { moduleId: 'mrp_qc', label: 'Sản xuất & QC' },
      { moduleId: 'maintenance', label: 'Bảo dưỡng máy' },
      { moduleId: 'accounting_gl', label: 'Giá thành GL' },
    ],
  },
  governance_ai: {
    id: 'governance_ai',
    title: 'Chu trình Quản trị, Kiểm soát & AI Điều hành',
    steps: [
      { moduleId: 'enterprise_suite', label: 'Kiểm soát 360°' },
      { moduleId: 'nexo_tier1_suite', label: 'Tier-1 ERP' },
      { moduleId: 'nexo_frontier_suite', label: 'Frontier AI' },
      { moduleId: 'nexo_apex_suite', label: 'Apex 2027+' },
      { moduleId: 'nexo_horizon_suite', label: 'Horizon 2028+' },
    ],
  },
  people_collab: {
    id: 'people_collab',
    title: 'Chu trình Nhân sự, Vận hành & Cộng tác',
    steps: [
      { moduleId: 'hrm_suite', label: 'Nhân sự HRM' },
      { moduleId: 'planning_referrals', label: 'Xếp ca làm' },
      { moduleId: 'timesheet_budget', label: 'Timesheet' },
      { moduleId: 'discuss', label: 'Thảo luận' },
      { moduleId: 'knowledge_lms', label: 'Đào tạo SOP' },
    ],
  },
  marketing_growth: {
    id: 'marketing_growth',
    title: 'Chu trình Marketing, Trade POSM & Chuyển đổi Đơn hàng',
    steps: [
      { moduleId: 'marketing_campaigns', label: 'Chiến dịch MKT' },
      { moduleId: 'marketing_content_social', label: 'Content & Social' },
      { moduleId: 'marketing_trade_promo', label: 'Trade & POSM' },
      { moduleId: 'marketing_crm_leads', label: 'Phễu Lead' },
      { moduleId: 'sales_fmcg', label: 'Chốt Đơn SO' },
    ],
  },
};

export const ERP_INTERLINK_GRAPH: Record<ErpSubModuleId, ErpModuleInterlinkMeta> = {
  system_setup: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'warehouse_wms', relation: 'Đồng bộ Kho 4 cấp & tồn đầu kỳ', direction: 'downstream' },
      { moduleId: 'sales_fmcg', relation: 'Liên kết kho xuất, VAT & ngân hàng', direction: 'downstream' },
      { moduleId: 'cash_treasury', relation: 'Đồng bộ Két 111 & Ngân hàng 112', direction: 'downstream' },
      { moduleId: 'hrm_suite', relation: 'Đồng bộ hồ sơ & tài khoản nhân viên', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'settings', label: 'Cài đặt', relation: 'Biến gốc & Logo công ty' },
      { tab: 'reports', label: 'Báo cáo', relation: 'Xuất Excel / PDF có Logo' },
    ],
  },
  enterprise_suite: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'nexo_tier1_suite', relation: 'Kiểm soát 3-Way Match & Ngân sách', direction: 'downstream' },
      { moduleId: 'nexo_frontier_suite', relation: 'AI Copilot & Process Mining', direction: 'downstream' },
      { moduleId: 'approvals', relation: 'Xử lý phiếu chờ duyệt đa cấp', direction: 'related' },
      { moduleId: 'accounting_gl', relation: 'Đối chiếu sổ cái & công nợ 131/331', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'dashboard', label: 'Tổng quan', relation: 'KPI điều hành ngày' },
      { tab: 'reports', label: 'Báo cáo', relation: 'Xuất báo cáo tổng hợp' },
      { tab: 'operations', label: 'Đội ngũ & OKR', relation: 'Mục tiêu phòng ban' },
    ],
  },
  nexo_tier1_suite: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'procurement_rfq', relation: 'Đơn mua hàng & báo giá NCC', direction: 'upstream' },
      { moduleId: 'accounting_gl', relation: 'Hạch toán ngân sách & TSCĐ', direction: 'downstream' },
      { moduleId: 'mrp_qc', relation: 'Đồng bộ lệnh sản xuất & OEE', direction: 'related' },
      { moduleId: 'nexo_frontier_suite', relation: 'Phân tích AI & What-If 13 tuần', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'orders', label: 'Đơn hàng & HĐĐT', relation: 'Đối soát đơn TMĐT' },
      { tab: 'reports', label: 'Báo cáo', relation: 'Báo cáo quản trị' },
    ],
  },
  nexo_frontier_suite: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'enterprise_suite', relation: 'Quay về Kiểm soát 360°', direction: 'upstream' },
      { moduleId: 'warehouse_wms', relation: 'Bản đồ nhiệt & tồn kho FEFO', direction: 'related' },
      { moduleId: 'docs_sheets_esg', relation: 'Báo cáo ESG & dữ liệu bảng tính', direction: 'related' },
      { moduleId: 'nexo_apex_suite', relation: 'Nâng cấp AI Voice & Vision 2027+', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'automation', label: 'Tự động hóa', relation: 'Kịch bản vận hành' },
      { tab: 'reports', label: 'Báo cáo', relation: 'Phân tích dòng tiền' },
    ],
  },
  nexo_apex_suite: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'nexo_frontier_suite', relation: 'Dự báo & Fraud Shield 2026+', direction: 'upstream' },
      { moduleId: 'dms_franchise', relation: 'Chấm kệ DMS & tuyến bán hàng', direction: 'related' },
      { moduleId: 'maintenance', relation: 'IoT dự báo bảo dưỡng máy móc', direction: 'related' },
      { moduleId: 'nexo_horizon_suite', relation: 'Mở rộng chuỗi & vốn 2028+', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'inventory', label: 'Kho chi nhánh', relation: 'Định giá động FEFO' },
      { tab: 'settings', label: 'Cài đặt', relation: 'Phân quyền & bảo mật' },
    ],
  },
  nexo_horizon_suite: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'dms_franchise', relation: 'Đại lý nhượng quyền & Royalty', direction: 'upstream' },
      { moduleId: 'fleet', relation: 'Đội xe giao vận & định tuyến VRP', direction: 'related' },
      { moduleId: 'procurement_rfq', relation: 'Đấu giá ngược nhà cung cấp', direction: 'related' },
      { moduleId: 'chain_finance', relation: 'Hợp nhất P&L chuỗi cổ đông', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'reports', label: 'Báo cáo', relation: 'Cổng số liệu cổ đông' },
      { tab: 'dashboard', label: 'Tổng quan', relation: 'Toàn cảnh doanh nghiệp' },
    ],
  },
  approvals: {
    flowId: 'p2p',
    erpLinks: [
      { moduleId: 'procurement_rfq', relation: 'Duyệt đề xuất mua hàng & PO', direction: 'upstream' },
      { moduleId: 'sales_fmcg', relation: 'Duyệt chiết khấu & hạn mức SO', direction: 'upstream' },
      { moduleId: 'esign', relation: 'Chuyển sang ký số điện tử', direction: 'downstream' },
      { moduleId: 'cash_treasury', relation: 'Giải ngân phiếu chi đã duyệt', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'tasks', label: 'Lịch & Công việc', relation: 'Nhắc việc chờ duyệt' },
      { tab: 'operations', label: 'Đội ngũ', relation: 'Sơ đồ cấp duyệt' },
    ],
  },
  power_governance: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'accounting_gl', relation: 'Khóa sổ kỳ kế toán GL', direction: 'downstream' },
      { moduleId: 'retail_loyalty', relation: 'Đồng bộ hàng đợi POS ngoại tuyến', direction: 'upstream' },
      { moduleId: 'enterprise_suite', relation: 'Bảng điều hành kiểm soát 360°', direction: 'related' },
      { moduleId: 'warehouse_wms', relation: 'Nhập Excel danh mục & tồn đầu kỳ', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'settings', label: 'Cài đặt & Sao lưu', relation: 'Sao lưu Cloud Google Drive' },
      { tab: 'pos', label: 'POS Quầy', relation: 'Bán hàng tại điểm bán' },
    ],
  },
  esign: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'approvals', relation: 'Hồ sơ đã qua phê duyệt đa cấp', direction: 'upstream' },
      { moduleId: 'sales_fmcg', relation: 'Ký hợp đồng & báo giá bán hàng', direction: 'related' },
      { moduleId: 'hrm_suite', relation: 'Ký hợp đồng lao động nhân sự', direction: 'related' },
      { moduleId: 'docs_sheets_esg', relation: 'Lưu trữ hồ sơ đã ký số', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'leads', label: 'Khách hàng', relation: 'Gửi link ký cho khách' },
      { tab: 'orders', label: 'Đơn hàng', relation: 'Hợp đồng gắn theo đơn' },
    ],
  },
  planning_referrals: {
    flowId: 'people_collab',
    erpLinks: [
      { moduleId: 'hrm_suite', relation: 'Hồ sơ nhân sự & tuyển dụng', direction: 'upstream' },
      { moduleId: 'timesheet_budget', relation: 'Đối chiếu công & giờ dự án', direction: 'downstream' },
      { moduleId: 'store_ops', relation: 'Lịch trực ca & SOP cửa hàng', direction: 'related' },
      { moduleId: 'discuss', relation: 'Thông báo lịch ca cho đội ngũ', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'operations', label: 'Đội ngũ & OKR', relation: 'Chấm công QR & phân ca' },
      { tab: 'tasks', label: 'Lịch nhắc', relation: 'Công việc theo ca' },
    ],
  },
  studio: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'nexo_tier1_suite', relation: 'Quy trình No-Code nâng cao', direction: 'related' },
      { moduleId: 'approvals', relation: 'Gắn luồng duyệt cho biểu mẫu', direction: 'downstream' },
      { moduleId: 'docs_sheets_esg', relation: 'Xuất dữ liệu biểu mẫu sang Sheet', direction: 'downstream' },
      { moduleId: 'power_governance', relation: 'Phân quyền dữ liệu biểu mẫu', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'automation', label: 'Tự động hóa', relation: 'Kết nối webhook & form' },
      { tab: 'settings', label: 'Cài đặt', relation: 'Quản trị hệ thống' },
    ],
  },
  sales_fmcg: {
    flowId: 'o2c',
    erpLinks: [
      { moduleId: 'warehouse_wms', relation: 'Xuất kho FEFO & đóng gói đơn SO', direction: 'downstream' },
      { moduleId: 'omnichannel_tax', relation: 'Phát hành hóa đơn điện tử VAT', direction: 'downstream' },
      { moduleId: 'accounting_gl', relation: 'Theo dõi công nợ phải thu 131', direction: 'downstream' },
      { moduleId: 'dms_franchise', relation: 'Đơn tuyến Sales DMS & đại lý', direction: 'upstream' },
    ],
    workspaceLinks: [
      { tab: 'leads', label: 'Khách hàng CRM', relation: 'Hồ sơ & lịch sử mua' },
      { tab: 'orders', label: 'Đơn hàng', relation: 'Đồng bộ giao thu COD' },
      { tab: 'pos', label: 'POS Quầy', relation: 'Bán lẻ nhanh tại quầy' },
    ],
  },
  warehouse_wms: {
    flowId: 'o2c',
    erpLinks: [
      { moduleId: 'sales_fmcg', relation: 'Đơn bán hàng SO chờ xuất kho', direction: 'upstream' },
      { moduleId: 'procurement_rfq', relation: 'Đơn mua hàng PO chờ nhập kho', direction: 'upstream' },
      { moduleId: 'store_ops', relation: 'Kiểm kê kho & in tem mã vạch', direction: 'related' },
      { moduleId: 'chain_ops', relation: 'Điều chuyển kho tổng ↔ chi nhánh', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'inventory', label: 'Kho đa chi nhánh', relation: 'Tồn kho & sản phẩm' },
      { tab: 'orders', label: 'Đơn hàng', relation: 'Đóng gói & vận đơn' },
    ],
  },
  cash_treasury: {
    flowId: 'o2c',
    erpLinks: [
      { moduleId: 'accounting_gl', relation: 'Định khoản sổ cái & đối trừ 131/331', direction: 'downstream' },
      { moduleId: 'retail_loyalty', relation: 'Chốt ca tiền mặt tại quầy POS', direction: 'upstream' },
      { moduleId: 'approvals', relation: 'Phiếu chi chờ duyệt hạn mức', direction: 'upstream' },
      { moduleId: 'chain_finance', relation: 'Tổng hợp dòng tiền & P&L chuỗi', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'orders', label: 'Đơn hàng', relation: 'Thu hộ COD & VietQR' },
      { tab: 'reports', label: 'Báo cáo', relation: 'Báo cáo dòng tiền' },
    ],
  },
  chain_ops: {
    flowId: 'retail_chain',
    erpLinks: [
      { moduleId: 'pos_restaurant', relation: 'Đơn bàn F&B đẩy sang bếp KDS', direction: 'upstream' },
      { moduleId: 'warehouse_wms', relation: 'Trừ kho nguyên liệu theo BoM', direction: 'downstream' },
      { moduleId: 'store_ops', relation: 'Kiểm kê cuối ngày & SOP ATTP', direction: 'downstream' },
      { moduleId: 'chain_finance', relation: 'Phân tích Food Cost % & P&L', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'pos', label: 'POS Quầy', relation: 'Bán hàng tại cửa hàng' },
      { tab: 'inventory', label: 'Kho chi nhánh', relation: 'Tồn nguyên vật liệu' },
    ],
  },
  retail_loyalty: {
    flowId: 'retail_chain',
    erpLinks: [
      { moduleId: 'cash_treasury', relation: 'Bàn giao két tiền & nộp quỹ ca', direction: 'downstream' },
      { moduleId: 'warehouse_wms', relation: 'Tự động trừ tồn kho bán lẻ', direction: 'downstream' },
      { moduleId: 'omnichannel_tax', relation: 'Xuất HĐĐT & đồng bộ sàn', direction: 'downstream' },
      { moduleId: 'store_ops', relation: 'In tem giá, tem ly & kiểm kê', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'pos', label: 'Bán hàng POS', relation: 'Mở màn hình thu ngân' },
      { tab: 'leads', label: 'Khách hàng', relation: 'Hạng thành viên & tích điểm' },
      { tab: 'campaigns', label: 'Chiến dịch', relation: 'Gửi ưu đãi khách cũ' },
    ],
  },
  chain_finance: {
    flowId: 'retail_chain',
    erpLinks: [
      { moduleId: 'cash_treasury', relation: 'Dòng tiền thực thu từ các chi nhánh', direction: 'upstream' },
      { moduleId: 'accounting_gl', relation: 'Hạch toán khấu hao TSCĐ & sổ cái', direction: 'downstream' },
      { moduleId: 'procurement_rfq', relation: 'Tái đặt hàng tự động theo Min/Max', direction: 'downstream' },
      { moduleId: 'enterprise_suite', relation: 'Hợp nhất tập đoàn & What-If 90 ngày', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'reports', label: 'Báo cáo & Xuất file', relation: 'Xuất P&L Excel/PDF' },
      { tab: 'dashboard', label: 'Tổng quan', relation: 'Doanh thu toàn hệ thống' },
    ],
  },
  store_ops: {
    flowId: 'retail_chain',
    erpLinks: [
      { moduleId: 'warehouse_wms', relation: 'Cân bằng chênh lệch tồn kho WMS', direction: 'downstream' },
      { moduleId: 'accounting_gl', relation: 'Xử lý thừa/thiếu kiểm kê 1381/3381', direction: 'downstream' },
      { moduleId: 'retail_loyalty', relation: 'In tem giá & tem cận date cho POS', direction: 'related' },
      { moduleId: 'planning_referrals', relation: 'Phân ca nhân viên trực SOP', direction: 'upstream' },
    ],
    workspaceLinks: [
      { tab: 'inventory', label: 'Kho vận', relation: 'Kiểm kê nhanh theo mã vạch' },
      { tab: 'tasks', label: 'Công việc', relation: 'Checklist vận hành ngày' },
    ],
  },
  omnichannel_tax: {
    flowId: 'o2c',
    erpLinks: [
      { moduleId: 'sales_fmcg', relation: 'Đơn SO chờ phát hành hóa đơn VAT', direction: 'upstream' },
      { moduleId: 'chain_ops', relation: 'Đơn QR tại bàn đẩy thẳng bếp KDS', direction: 'downstream' },
      { moduleId: 'accounting_gl', relation: 'Kê khai thuế VAT 1331/3331', direction: 'downstream' },
      { moduleId: 'chain_finance', relation: 'Đối soát doanh thu Grab/Shopee/Be', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'orders', label: 'Đơn hàng & HĐĐT', relation: 'Quản lý đơn đa kênh' },
      { tab: 'inbox', label: 'Hộp thư đa kênh', relation: 'Chăm sóc khách đặt sàn' },
    ],
  },
  dms_franchise: {
    flowId: 'o2c',
    erpLinks: [
      { moduleId: 'sales_fmcg', relation: 'Lên đơn SO từ check-in tuyến DMS', direction: 'downstream' },
      { moduleId: 'accounting_gl', relation: 'Kiểm soát hạn mức công nợ đại lý', direction: 'related' },
      { moduleId: 'nexo_horizon_suite', relation: 'Chia doanh thu nhượng quyền tự động', direction: 'downstream' },
      { moduleId: 'fleet', relation: 'Lịch xe giao hàng theo tuyến T2–T7', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'leads', label: 'Khách hàng', relation: 'Danh sách đại lý & điểm bán' },
      { tab: 'operations', label: 'Đội ngũ Sales', relation: 'KPI tuyến & hoa hồng' },
    ],
  },
  accounting_gl: {
    flowId: 'o2c',
    erpLinks: [
      { moduleId: 'cash_treasury', relation: 'Phiếu thu/chi đồng bộ định khoản', direction: 'upstream' },
      { moduleId: 'sales_fmcg', relation: 'Công nợ khách hàng AR 131 từ SO', direction: 'upstream' },
      { moduleId: 'procurement_rfq', relation: 'Công nợ nhà cung cấp AP 331 từ PO', direction: 'upstream' },
      { moduleId: 'power_governance', relation: 'Khóa sổ kỳ kế toán cuối tháng', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'reports', label: 'Báo cáo tài chính', relation: 'Sổ quỹ & công nợ' },
      { tab: 'orders', label: 'Đơn hàng', relation: 'Đối soát thanh toán' },
    ],
  },
  procurement_rfq: {
    flowId: 'p2p',
    erpLinks: [
      { moduleId: 'approvals', relation: 'Trình duyệt PR/PO vượt hạn mức', direction: 'downstream' },
      { moduleId: 'warehouse_wms', relation: 'Tạo phiếu nhập kho từ đơn PO', direction: 'downstream' },
      { moduleId: 'accounting_gl', relation: 'Ghi nhận công nợ NCC 331 & Landed Cost', direction: 'downstream' },
      { moduleId: 'nexo_tier1_suite', relation: 'Đối chiếu 3-Way Match & OTIF', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'inventory', label: 'Kho vận', relation: 'Sản phẩm sắp hết hàng' },
      { tab: 'reports', label: 'Báo cáo', relation: 'Chi phí nhập hàng' },
    ],
  },
  mrp_qc: {
    flowId: 'manufacturing',
    erpLinks: [
      { moduleId: 'warehouse_wms', relation: 'Xuất NVL & nhập kho thành phẩm', direction: 'related' },
      { moduleId: 'procurement_rfq', relation: 'Đặt mua thiếu hụt nguyên vật liệu', direction: 'upstream' },
      { moduleId: 'maintenance', relation: 'Bảo trì máy móc dây chuyền SX', direction: 'related' },
      { moduleId: 'accounting_gl', relation: 'Kết chuyển giá thành sản xuất', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'inventory', label: 'Kho thành phẩm', relation: 'Cập nhật tồn SKU' },
      { tab: 'tasks', label: 'Công việc', relation: 'Lịch kiểm định QC' },
    ],
  },
  hrm_suite: {
    flowId: 'people_collab',
    erpLinks: [
      { moduleId: 'planning_referrals', relation: 'Xếp ca làm & giới thiệu ứng viên', direction: 'downstream' },
      { moduleId: 'timesheet_budget', relation: 'Chấm công giờ dự án & tính lương', direction: 'downstream' },
      { moduleId: 'esign', relation: 'Ký điện tử hợp đồng lao động', direction: 'downstream' },
      { moduleId: 'knowledge_lms', relation: 'Đào tạo hội nhập & bài kiểm tra', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'operations', label: 'Đội ngũ & OKR', relation: 'Hiệu suất & hoa hồng' },
      { tab: 'settings', label: 'Cài đặt', relation: 'Quản lý tài khoản nhân sự' },
    ],
  },
  maintenance: {
    flowId: 'manufacturing',
    erpLinks: [
      { moduleId: 'mrp_qc', relation: 'Tình trạng máy móc lệnh sản xuất', direction: 'upstream' },
      { moduleId: 'fleet', relation: 'Bảo dưỡng phương tiện đội xe', direction: 'related' },
      { moduleId: 'procurement_rfq', relation: 'Đặt mua linh kiện thay thế', direction: 'downstream' },
      { moduleId: 'nexo_apex_suite', relation: 'Cảm biến IoT dự báo hỏng máy', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'tasks', label: 'Lịch nhắc', relation: 'Lịch bảo trì định kỳ' },
      { tab: 'operations', label: 'Vận hành', relation: 'Kỹ thuật viên phụ trách' },
    ],
  },
  pos_restaurant: {
    flowId: 'retail_chain',
    erpLinks: [
      { moduleId: 'chain_ops', relation: 'Đẩy phiếu gọi món sang bếp KDS', direction: 'downstream' },
      { moduleId: 'omnichannel_tax', relation: 'Đặt món QR tại bàn & xuất VAT', direction: 'related' },
      { moduleId: 'cash_treasury', relation: 'Thanh toán & chốt két cuối ca', direction: 'downstream' },
      { moduleId: 'retail_loyalty', relation: 'Tích điểm thành viên & voucher', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'pos', label: 'POS Quầy', relation: 'Màn hình bán hàng nhanh' },
      { tab: 'orders', label: 'Đơn hàng', relation: 'Lịch sử hóa đơn bàn' },
    ],
  },
  rental: {
    flowId: 'manufacturing',
    erpLinks: [
      { moduleId: 'cash_treasury', relation: 'Thu tiền cọc & hoàn cọc thuê', direction: 'downstream' },
      { moduleId: 'esign', relation: 'Ký biên bản bàn giao tài sản', direction: 'downstream' },
      { moduleId: 'maintenance', relation: 'Kiểm tra & bảo dưỡng sau trả đồ', direction: 'downstream' },
      { moduleId: 'accounting_gl', relation: 'Ghi nhận doanh thu cho thuê', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'leads', label: 'Khách hàng', relation: 'Hồ sơ khách thuê' },
      { tab: 'tasks', label: 'Lịch nhắc', relation: 'Lịch đến hạn thu hồi' },
    ],
  },
  fleet: {
    flowId: 'o2c',
    erpLinks: [
      { moduleId: 'warehouse_wms', relation: 'Nhận phiếu xuất kho đi giao', direction: 'upstream' },
      { moduleId: 'dms_franchise', relation: 'Giao hàng theo tuyến đại lý DMS', direction: 'related' },
      { moduleId: 'nexo_horizon_suite', relation: 'AI định tuyến VRP & ghép chuyến', direction: 'related' },
      { moduleId: 'maintenance', relation: 'Đăng kiểm, bảo hiểm & sửa xe', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'orders', label: 'Đơn giao thu', relation: 'Vận đơn & lộ trình giao' },
      { tab: 'reports', label: 'Báo cáo', relation: 'Chi phí nhiên liệu đội xe' },
    ],
  },
  timesheet_budget: {
    flowId: 'people_collab',
    erpLinks: [
      { moduleId: 'hrm_suite', relation: 'Danh sách nhân sự & mức lương', direction: 'upstream' },
      { moduleId: 'planning_referrals', relation: 'Đối chiếu ca làm việc thực tế', direction: 'upstream' },
      { moduleId: 'nexo_tier1_suite', relation: 'Kiểm soát ngân sách & dự án', direction: 'downstream' },
      { moduleId: 'accounting_gl', relation: 'Phân bổ chi phí dự án vào sổ cái', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'operations', label: 'Đội ngũ & OKR', relation: 'Tiến độ dự án phòng ban' },
      { tab: 'tasks', label: 'Công việc', relation: 'Đầu việc ghi nhận giờ' },
    ],
  },
  discuss: {
    flowId: 'people_collab',
    erpLinks: [
      { moduleId: 'approvals', relation: 'Trao đổi nhanh về phiếu cần duyệt', direction: 'related' },
      { moduleId: 'docs_sheets_esg', relation: 'Chia sẻ tài liệu & bảng tính họp', direction: 'related' },
      { moduleId: 'knowledge_lms', relation: 'Lưu kết luận thành tài liệu SOP', direction: 'downstream' },
      { moduleId: 'events_surveys', relation: 'Tạo lịch sự kiện & họp định kỳ', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'inbox', label: 'Hộp thư đa kênh', relation: 'Chat khách hàng Zalo/FB' },
      { tab: 'tasks', label: 'Công việc', relation: 'Giao việc sau cuộc họp' },
    ],
  },
  docs_sheets_esg: {
    flowId: 'people_collab',
    erpLinks: [
      { moduleId: 'esign', relation: 'Đẩy tài liệu sang ký điện tử', direction: 'downstream' },
      { moduleId: 'nexo_frontier_suite', relation: 'Đồng bộ báo cáo ESG & QR Passport', direction: 'downstream' },
      { moduleId: 'discuss', relation: 'Thảo luận trực tiếp trên tài liệu', direction: 'related' },
      { moduleId: 'knowledge_lms', relation: 'Xuất bản thành quy trình nội bộ', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'reports', label: 'Báo cáo & Xuất file', relation: 'Xuất Excel tổng hợp' },
      { tab: 'settings', label: 'Sao lưu Cloud', relation: 'Đồng bộ Google Drive' },
    ],
  },
  knowledge_lms: {
    flowId: 'people_collab',
    erpLinks: [
      { moduleId: 'hrm_suite', relation: 'Đào tạo nhân viên mới & đánh giá', direction: 'upstream' },
      { moduleId: 'store_ops', relation: 'Chuẩn hóa checklist SOP cửa hàng', direction: 'downstream' },
      { moduleId: 'docs_sheets_esg', relation: 'Kho tài liệu tham chiếu gốc', direction: 'upstream' },
      { moduleId: 'events_surveys', relation: 'Tổ chức workshop & khảo sát học viên', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'operations', label: 'Đội ngũ & OKR', relation: 'Năng lực & chứng chỉ nhóm' },
    ],
  },
  events_surveys: {
    flowId: 'people_collab',
    erpLinks: [
      { moduleId: 'discuss', relation: 'Truyền thông sự kiện nội bộ', direction: 'upstream' },
      { moduleId: 'knowledge_lms', relation: 'Khảo sát chất lượng đào tạo', direction: 'related' },
      { moduleId: 'retail_loyalty', relation: 'Tặng voucher cho khách check-in', direction: 'downstream' },
      { moduleId: 'sales_fmcg', relation: 'Chuyển khách tham dự thành đơn hàng', direction: 'downstream' },
    ],
    workspaceLinks: [
      { tab: 'campaigns', label: 'Chiến dịch', relation: 'Mời khách qua Zalo/FB' },
      { tab: 'leads', label: 'Khách hàng', relation: 'Lưu danh sách check-in QR' },
    ],
  },
  marketing_campaigns: {
    flowId: 'marketing_growth',
    erpLinks: [
      { moduleId: 'marketing_content_social', relation: 'Triển khai nội dung & lịch đăng bài', direction: 'downstream' },
      { moduleId: 'marketing_trade_promo', relation: 'Phối hợp Trade POSM & điểm bán', direction: 'related' },
      { moduleId: 'marketing_crm_leads', relation: 'Đổ Lead về phễu chuyển đổi Sales', direction: 'downstream' },
      { moduleId: 'approvals', relation: 'Trình duyệt ngân sách chiến dịch', direction: 'upstream' },
    ],
    workspaceLinks: [
      { tab: 'campaigns', label: 'Chiến dịch', relation: 'Đồng bộ chiến dịch ngoài' },
      { tab: 'reports', label: 'Báo cáo', relation: 'Xuất báo cáo ROAS Marketing' },
    ],
  },
  marketing_trade_promo: {
    flowId: 'marketing_growth',
    erpLinks: [
      { moduleId: 'marketing_campaigns', relation: 'Gắn với chiến dịch thương hiệu', direction: 'upstream' },
      { moduleId: 'dms_franchise', relation: 'Triển khai trưng bày tuyến Sales DMS', direction: 'downstream' },
      { moduleId: 'sales_fmcg', relation: 'Áp dụng khuyến mãi lên đơn hàng SO', direction: 'downstream' },
      { moduleId: 'warehouse_wms', relation: 'Xuất kho vật phẩm POSM & hàng mẫu', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'orders', label: 'Đơn hàng', relation: 'Theo dõi sản lượng khuyến mãi' },
      { tab: 'reports', label: 'Báo cáo', relation: 'Hiệu quả Trade Marketing' },
    ],
  },
  marketing_content_social: {
    flowId: 'marketing_growth',
    erpLinks: [
      { moduleId: 'marketing_campaigns', relation: 'Bám sát thông điệp chiến dịch', direction: 'upstream' },
      { moduleId: 'marketing_crm_leads', relation: 'Thu hút Lead từ bài viết / Video', direction: 'downstream' },
      { moduleId: 'docs_sheets_esg', relation: 'Lưu trữ Brand Guidelines & tài nguyên', direction: 'related' },
      { moduleId: 'events_surveys', relation: 'Truyền thông sự kiện & khảo sát', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'inbox', label: 'Hộp thư Đa kênh', relation: 'Trả lời bình luận & tin nhắn' },
    ],
  },
  marketing_crm_leads: {
    flowId: 'marketing_growth',
    erpLinks: [
      { moduleId: 'marketing_campaigns', relation: 'Nguồn Lead từ chiến dịch chạy Ads', direction: 'upstream' },
      { moduleId: 'sales_fmcg', relation: 'Chuyển đổi Lead thành đơn hàng SO', direction: 'downstream' },
      { moduleId: 'dms_franchise', relation: 'Bàn giao điểm bán mới cho tuyến DMS', direction: 'downstream' },
      { moduleId: 'retail_loyalty', relation: 'Chăm sóc & tích điểm khách hàng', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'leads', label: 'Khách hàng CRM', relation: 'Đồng bộ danh bạ khách hàng' },
    ],
  },
  executive_pro: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'omnichannel_tax', relation: 'Ghi sổ Hóa đơn VAT Đầu vào (TK 1331)', direction: 'downstream' },
      { moduleId: 'warehouse_wms', relation: 'Dự báo đứt hàng & tạo RFQ đặt bù', direction: 'related' },
      { moduleId: 'accounting_gl', relation: 'Hạch toán Bảng lương & Đối soát Tuổi nợ', direction: 'downstream' },
      { moduleId: 'enterprise_suite', relation: 'Điều hành tổng hợp 360° & KPI', direction: 'upstream' },
    ],
    workspaceLinks: [
      { tab: 'reports', label: 'Báo cáo Điều hành', relation: 'Phân tích hiệu suất & OKR' },
    ],
  },
  reports_hub: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'sales_fmcg', relation: 'Tổng hợp doanh thu SO theo chi nhánh, NV, tuyến & địa bàn', direction: 'upstream' },
      { moduleId: 'warehouse_wms', relation: 'Báo cáo Xuất-Nhập-Tồn, lô hạn dùng FEFO & định giá tồn kho', direction: 'upstream' },
      { moduleId: 'procurement_rfq', relation: 'Phân tích mua hàng RFQ/PO, nhà cung cấp & công nợ phải trả', direction: 'upstream' },
      { moduleId: 'dms_franchise', relation: 'Hiệu suất đi tuyến DMS, check-in điểm bán & giao vận COD', direction: 'upstream' },
      { moduleId: 'cash_treasury', relation: 'Báo cáo dòng tiền thu chi, sổ quỹ & công nợ AR/AP', direction: 'upstream' },
      { moduleId: 'esign', relation: 'Theo dõi hợp đồng e-Sign, nhượng quyền & hợp đồng định kỳ', direction: 'upstream' },
    ],
    workspaceLinks: [
      { tab: 'reports', label: 'Báo cáo Tổng hợp 360°', relation: 'Xuất bộ báo cáo 10 sheet Excel & PDF CIP' },
    ],
  },
  roastery_pro_ops: {
    flowId: 'governance_ai',
    erpLinks: [
      { moduleId: 'sales_fmcg', relation: 'Đồng bộ đơn Web/POS tự động sang SO & trừ tồn BOM FEFO', direction: 'downstream' },
      { moduleId: 'warehouse_wms', relation: 'Nhập kho thành phẩm mẻ rang & chốt kiểm kê mã vạch QR', direction: 'downstream' },
      { moduleId: 'accounting_gl', relation: 'Hạch toán giá thành mẻ rang, gạch nợ sao kê Excel & khóa kỳ', direction: 'downstream' },
      { moduleId: 'cash_treasury', relation: 'Mô phỏng dòng tiền 90 ngày & thu nợ B2B VietQR 1 chạm', direction: 'related' },
    ],
    workspaceLinks: [
      { tab: 'reports', label: 'Vận hành Xưởng Rang & Tài chính Pro', relation: 'Kiểm soát giá vốn mẻ rang & dòng tiền thực chiến' },
    ],
  },
};

export const ERP_RECENT_STORAGE_KEY = 'nexo_erp_recent_modules_v1';

export function readRecentErpModules(): ErpSubModuleId[] {
  try {
    const raw = window.localStorage.getItem(ERP_RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is ErpSubModuleId => typeof x === 'string').slice(0, 6);
  } catch {
    return [];
  }
}

export function pushRecentErpModule(moduleId: ErpSubModuleId): ErpSubModuleId[] {
  const current = readRecentErpModules();
  const next = [moduleId, ...current.filter((id) => id !== moduleId)].slice(0, 6);
  try {
    window.localStorage.setItem(ERP_RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

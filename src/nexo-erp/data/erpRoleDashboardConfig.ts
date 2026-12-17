import {
  Award,
  Banknote,
  BarChart3,
  Blocks,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Car,
  ChefHat,
  ClipboardCheck,
  Clock,
  Crown,
  Factory,
  FileSignature,
  FileSpreadsheet,
  Film,
  Gift,
  MapPin,
  Megaphone,
  MessageSquare,
  QrCode,
  Scale,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Stamp,
  UserCheck,
  UserPlus,
  Users,
  UtensilsCrossed,
  Warehouse,
  Wrench,
} from 'lucide-react';
import type React from 'react';
import type { ErpSubModuleId, ErpSuiteState } from '../types/erpTypes';
import type { CompanyDepartmentId } from './erpCompanyOrgMatrix';
import type { EffectiveErpRbac } from '../utils/erpRbacContext';

export const ERP_OPEN_ROLE_HOME_EVENT = 'nexo-erp-open-role-home';

export function emitOpenErpRoleHome(roleId?: string | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(ERP_OPEN_ROLE_HOME_EVENT, {
      detail: { roleId: roleId ?? undefined },
    })
  );
}

export type ShowcasePreviewKind =
  | 'executive_cockpit'
  | 'approval_flow'
  | 'sales_orders'
  | 'warehouse_bins'
  | 'cash_vault'
  | 'accounting_ledger'
  | 'hrm_org'
  | 'dms_route'
  | 'pos_counter'
  | 'kds_kitchen'
  | 'procurement_po'
  | 'mrp_factory'
  | 'fleet_map'
  | 'omnichannel_qr'
  | 'stocktake_sop'
  | 'esign_doc'
  | 'collab_chat'
  | 'docs_sheet'
  | 'ai_copilot';

export interface OdooModuleShowcaseSpec {
  id: ErpSubModuleId;
  title: string;
  shortLabel: string;
  tagline: string;
  categoryLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Saturated Odoo-style square icon tile gradient / bg */
  iconTileClass: string;
  /** Subtle accent text for metric highlight */
  accentTextClass: string;
  previewKind: ShowcasePreviewKind;
  highlights: [string, string];
  liveSummary: (state: ErpSuiteState | null, rbac: EffectiveErpRbac) => {
    primary: string;
    secondary: string;
    badgeCount: number;
  };
}

const fmtCompactVnd = (n: number): string => {
  const abs = Math.abs(n || 0);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} tỷ`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} tr`;
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
};

export const ODOO_MODULE_SHOWCASE: Record<ErpSubModuleId, OdooModuleShowcaseSpec> = {
  system_setup: {
    id: 'system_setup',
    title: 'Khởi tạo & Cấu hình Gốc (Master Setup)',
    shortLabel: 'Setup Hệ thống',
    tagline: 'Khởi tạo biến gốc, Logo báo cáo, Kho 4 cấp (Trung tâm→Điều phối→Phân phối→Dropshipping), SKU, Nhân sự & Quỹ 111/112',
    categoryLabel: 'Khởi tạo & Cấu hình',
    icon: Settings,
    iconTileClass: 'bg-emerald-700 text-white shadow-emerald-700/25',
    accentTextClass: 'text-emerald-700 dark:text-emerald-400',
    previewKind: 'executive_cockpit',
    highlights: ['Kho 4 cấp & Dropshipping Hub', 'Kết nối cài đặt từng phân hệ'],
    liveSummary: (s) => {
      const wh = (s?.warehouses || []).length;
      const sku = (s?.productCatalog || []).length;
      const branches = (s?.businessBranches || []).length;
      const vaults = (s?.cashVaults || []).length;
      return {
        primary: `${branches} chi nhánh · ${sku} SKU`,
        secondary: `${wh} kho 4 cấp · ${vaults} quỹ/NH`,
        badgeCount: 0,
      };
    },
  },
  enterprise_suite: {
    id: 'enterprise_suite',
    title: 'Điều hành 360° & Enterprise',
    shortLabel: 'Kiểm soát 360°',
    tagline: 'P&L hợp nhất, Dự báo dòng tiền What-If 90 ngày, Ma trận 34 tài khoản RBAC',
    categoryLabel: 'Ban Lãnh đạo',
    icon: Crown,
    iconTileClass: 'bg-indigo-600 text-white shadow-indigo-600/20',
    accentTextClass: 'text-indigo-700 dark:text-indigo-400',
    previewKind: 'executive_cockpit',
    highlights: ['Hợp nhất P&L đa chi nhánh', 'Phân quyền 34 vị trí & Audit'],
    liveSummary: (s, rbac) => {
      if (!s) return { primary: 'Trung tâm 360°', secondary: 'Sẵn sàng điều hành', badgeCount: 0 };
      const rev = (s.salesOrders || []).reduce((acc, o) => acc + (o.totalVnd || 0), 0);
      const pending = (s.approvals || []).filter((a) => a.status.startsWith('pending')).length;
      return {
        primary: rbac.canViewCostAndMargin ? `Doanh số ${fmtCompactVnd(rev)}` : `${(s.salesOrders || []).length} đơn SO`,
        secondary: `${(s.rolePermissions || []).length || 34} vai trò RBAC`,
        badgeCount: pending,
      };
    },
  },
  nexo_tier1_suite: {
    id: 'nexo_tier1_suite',
    title: 'Tier-1 ERP Pro',
    shortLabel: 'Tier-1 Pro',
    tagline: '3-Way Match PO-GRN-HĐ, Ngân sách phòng ban, OEE Xưởng & Đối soát TMĐT',
    categoryLabel: 'Quản trị cấp cao',
    icon: ShieldCheck,
    iconTileClass: 'bg-violet-600 text-white shadow-violet-600/20',
    accentTextClass: 'text-violet-700 dark:text-violet-400',
    previewKind: 'executive_cockpit',
    highlights: ['Đối chiếu 3 chiều PO-Kho-HĐ', 'Ngân sách & Hiệu suất OEE'],
    liveSummary: (s) => ({
      primary: `${(s?.rfqs || []).length} hồ sơ mua hàng`,
      secondary: 'Kiểm soát ngân sách & API',
      badgeCount: 0,
    }),
  },
  nexo_frontier_suite: {
    id: 'nexo_frontier_suite',
    title: 'Frontier AI 2026+',
    shortLabel: 'Frontier AI',
    tagline: 'AI Action Copilot, Process Mining O2C/P2P, Bản đồ nhiệt Kho & Fraud Shield',
    categoryLabel: 'AI & Phân tích',
    icon: Sparkles,
    iconTileClass: 'bg-emerald-600 text-white shadow-emerald-600/20',
    accentTextClass: 'text-emerald-700 dark:text-emerald-400',
    previewKind: 'ai_copilot',
    highlights: ['Trợ lý điều hành AI Copilot', 'Phát hiện gian lận Fraud Shield'],
    liveSummary: () => ({
      primary: '7 công cụ AI 2026+',
      secondary: 'Process Mining & What-If 13 tuần',
      badgeCount: 0,
    }),
  },
  nexo_apex_suite: {
    id: 'nexo_apex_suite',
    title: 'Apex AI 2027+',
    shortLabel: 'Apex AI',
    tagline: 'Định giá động FEFO, Chấm kệ trưng bày DMS & Zero-Trust Sandbox',
    categoryLabel: 'AI & Phân tích',
    icon: Sparkles,
    iconTileClass: 'bg-sky-600 text-white shadow-sky-600/20',
    accentTextClass: 'text-sky-700 dark:text-sky-400',
    previewKind: 'ai_copilot',
    highlights: ['Định giá động theo HSD', 'EDI/ASN & Chấm điểm DMS'],
    liveSummary: () => ({
      primary: '5 phân hệ Apex 2027+',
      secondary: 'Định giá động & IoT cảnh báo',
      badgeCount: 0,
    }),
  },
  nexo_horizon_suite: {
    id: 'nexo_horizon_suite',
    title: 'Horizon 2028+',
    shortLabel: 'Horizon',
    tagline: 'Chia doanh thu Nhượng quyền, AI VRP Đội xe, Đấu giá ngược & Cổng Cổ đông',
    categoryLabel: 'Mở rộng Chuỗi',
    icon: Crown,
    iconTileClass: 'bg-amber-600 text-white shadow-amber-600/20',
    accentTextClass: 'text-amber-700 dark:text-amber-400',
    previewKind: 'executive_cockpit',
    highlights: ['Cổng Cổ đông thời gian thực', 'Nhượng quyền & AI VRP'],
    liveSummary: () => ({
      primary: '4 hệ thống chuỗi & vốn',
      secondary: 'Royalty tự động & Cổng cổ đông',
      badgeCount: 0,
    }),
  },
  approvals: {
    id: 'approvals',
    title: 'Phê duyệt Đa cấp',
    shortLabel: 'Phê duyệt',
    tagline: 'Luồng duyệt 1–3 cấp theo hạn mức tiền, yêu cầu điều chỉnh & lịch sử ký duyệt',
    categoryLabel: 'Quản trị',
    icon: Stamp,
    iconTileClass: 'bg-amber-500 text-white shadow-amber-500/20',
    accentTextClass: 'text-amber-700 dark:text-amber-400',
    previewKind: 'approval_flow',
    highlights: ['Duyệt đơn hàng / chi tiêu', 'Phân cấp theo hạn mức VND'],
    liveSummary: (s) => {
      const pending = (s?.approvals || []).filter((a) => a.status.startsWith('pending')).length;
      return {
        primary: pending > 0 ? `${pending} phiếu chờ duyệt` : 'Đã duyệt hết',
        secondary: `${(s?.approvals || []).length} tổng hồ sơ trình ký`,
        badgeCount: pending,
      };
    },
  },
  esign: {
    id: 'esign',
    title: 'Ký tên Điện tử',
    shortLabel: 'Ký tên điện tử',
    tagline: 'Ký hợp đồng, phụ lục & chứng từ trực tiếp kèm mã băm xác thực SHA-256',
    categoryLabel: 'Tiện ích Chung',
    icon: FileSignature,
    iconTileClass: 'bg-sky-600 text-white shadow-sky-600/20',
    accentTextClass: 'text-sky-700 dark:text-sky-400',
    previewKind: 'esign_doc',
    highlights: ['Ký số cảm ứng & chuột', 'Xác thực toàn vẹn SHA-256'],
    liveSummary: (s) => {
      const waiting = (s?.esignDocs || []).filter((d) => d.status !== 'signed').length;
      return {
        primary: waiting > 0 ? `${waiting} văn bản chờ ký` : 'Hoàn tất ký số',
        secondary: `${(s?.esignDocs || []).length} hợp đồng / biên bản`,
        badgeCount: waiting,
      };
    },
  },
  planning_referrals: {
    id: 'planning_referrals',
    title: 'Lịch Ca làm & Giới thiệu',
    shortLabel: 'Ca làm & Giới thiệu',
    tagline: 'Lịch phân ca nhân sự chống trùng giờ & chương trình thưởng giới thiệu ứng viên',
    categoryLabel: 'Tiện ích Chung',
    icon: UserCheck,
    iconTileClass: 'bg-teal-600 text-white shadow-teal-600/20',
    accentTextClass: 'text-teal-700 dark:text-teal-400',
    previewKind: 'hrm_org',
    highlights: ['Xếp lịch ca cửa hàng / kho', 'Điểm thưởng tuyển dụng nội bộ'],
    liveSummary: (s) => ({
      primary: `${(s?.shiftPlans || []).length} ca làm đã lập`,
      secondary: `${(s?.referrals || []).length} hồ sơ giới thiệu`,
      badgeCount: 0,
    }),
  },
  studio: {
    id: 'studio',
    title: 'NEXO Studio',
    shortLabel: 'Studio',
    tagline: 'Tự thiết kế biểu mẫu nghiệp vụ & ứng dụng nội bộ không cần lập trình',
    categoryLabel: 'Hệ thống',
    icon: Blocks,
    iconTileClass: 'bg-purple-600 text-white shadow-purple-600/20',
    accentTextClass: 'text-purple-700 dark:text-purple-400',
    previewKind: 'docs_sheet',
    highlights: ['Dựng form nghiệp vụ kéo-thả', 'Tùy biến trường dữ liệu'],
    liveSummary: (s) => ({
      primary: `${(s?.studioApps || []).length} ứng dụng tùy chỉnh`,
      secondary: 'No-code cho quản trị viên',
      badgeCount: 0,
    }),
  },
  power_governance: {
    id: 'power_governance',
    title: 'Nhập Excel & Khóa sổ',
    shortLabel: 'Khóa sổ',
    tagline: 'Import Excel hàng loạt có kiểm lỗi, POS Ngoại tuyến & Khóa kỳ kế toán',
    categoryLabel: 'Kế toán & IT',
    icon: ShieldCheck,
    iconTileClass: 'bg-slate-700 text-white shadow-slate-700/20',
    accentTextClass: 'text-slate-700 dark:text-slate-300',
    previewKind: 'accounting_ledger',
    highlights: ['Khóa sổ kỳ kế toán', 'Nhập liệu Excel & Hàng đợi POS'],
    liveSummary: (s) => ({
      primary: `${(s?.accountingPeriods || []).length} kỳ khóa sổ`,
      secondary: `${(s?.branchScopes || []).length} quy tắc phân quyền CN`,
      badgeCount: (s?.accountingPeriods || []).filter((p) => p.status === 'locked').length,
    }),
  },
  sales_fmcg: {
    id: 'sales_fmcg',
    title: 'Bán hàng FMCG & Đơn SO',
    shortLabel: 'Bán hàng SO',
    tagline: 'Báo giá, Bảng giá đa tầng GT/MT/B2B, Đơn SO, Giao từng phần & Hoa hồng',
    categoryLabel: 'Kinh doanh',
    icon: ShoppingCart,
    iconTileClass: 'bg-blue-600 text-white shadow-blue-600/20',
    accentTextClass: 'text-blue-700 dark:text-blue-400',
    previewKind: 'sales_orders',
    highlights: ['Lên đơn SO & chia lô giao', 'Bảng giá đại lý & Credit Note'],
    liveSummary: (s) => {
      const orders = s?.salesOrders || [];
      const open = orders.filter((o) => o.status === 'draft' || o.status === 'confirmed').length;
      const total = orders.reduce((acc, o) => acc + (o.totalVnd || 0), 0);
      return {
        primary: `${orders.length} đơn SO · ${fmtCompactVnd(total)}`,
        secondary: `${open} đơn đang xử lý`,
        badgeCount: open,
      };
    },
  },
  warehouse_wms: {
    id: 'warehouse_wms',
    title: 'Kho vận WMS & FEFO',
    shortLabel: 'Kho WMS',
    tagline: 'Nhập PO / Xuất SO theo HSD (FEFO), Kệ Bin/Zone, Wave Picking & Truy vết Lô',
    categoryLabel: 'Kho vận',
    icon: Warehouse,
    iconTileClass: 'bg-amber-600 text-white shadow-amber-600/20',
    accentTextClass: 'text-amber-700 dark:text-amber-400',
    previewKind: 'warehouse_bins',
    highlights: ['Xuất kho FEFO ưu tiên cận date', 'Sơ đồ kệ Bin & Wave Picking'],
    liveSummary: (s, rbac) => {
      const pending = (s?.warehouseTransfers || []).filter((t) => t.status === 'pending').length;
      const lots = s?.stockLots || [];
      const stockVal = lots.reduce((acc, l) => acc + l.qtyOnHand * l.unitCostVnd, 0);
      return {
        primary: `${pending} phiếu chờ xuất/nhập`,
        secondary: rbac.canViewCostAndMargin
          ? `Tồn kho ${fmtCompactVnd(stockVal)}`
          : `${lots.length} lô hàng đang quản lý`,
        badgeCount: pending,
      };
    },
  },
  cash_treasury: {
    id: 'cash_treasury',
    title: 'Két tiền, Giao vận COD & Nhắc nợ',
    shortLabel: 'Két & COD',
    tagline: 'Két tiền chi nhánh, Nộp tiền Admin, Nhắc nợ quá hạn & Thống kê dòng tiền',
    categoryLabel: 'Tài chính & Két',
    icon: Banknote,
    iconTileClass: 'bg-emerald-600 text-white shadow-emerald-600/20',
    accentTextClass: 'text-emerald-700 dark:text-emerald-400',
    previewKind: 'cash_vault',
    highlights: ['Két tiền chi nhánh / cửa hàng', 'Nộp COD & Nhắc nợ tự động'],
    liveSummary: (s) => {
      const balance = (s?.cashVaults || []).reduce((acc, v) => acc + (v.currentBalanceVnd || 0), 0);
      const pendingRemit =
        (s?.storeRemittances || []).filter((r) => r.status === 'pending_confirm').length +
        (s?.adminCodRemittances || []).filter((r) => r.status === 'pending_confirm').length;
      return {
        primary: `Tổng két ${fmtCompactVnd(balance)}`,
        secondary: `${pendingRemit} phiếu nộp tiền chờ xác nhận`,
        badgeCount: pendingRemit,
      };
    },
  },
  chain_ops: {
    id: 'chain_ops',
    title: 'Bếp KDS, BoM & Điều chuyển',
    shortLabel: 'Chuỗi F&B',
    tagline: 'Màn hình Bếp KDS, Định lượng nguyên liệu Food Cost & Điều chuyển Kho tổng ↔ CH',
    categoryLabel: 'Vận hành Chuỗi',
    icon: ChefHat,
    iconTileClass: 'bg-orange-600 text-white shadow-orange-600/20',
    accentTextClass: 'text-orange-700 dark:text-orange-400',
    previewKind: 'kds_kitchen',
    highlights: ['Điều phối bếp KDS thời gian thực', 'Điều chuyển hàng giữa chi nhánh'],
    liveSummary: (s) => {
      const openKds = (s?.kdsTickets || []).filter((k) => k.status !== 'served').length;
      return {
        primary: `${openKds} order đang chế biến`,
        secondary: `${(s?.branchTransfers || []).length} lệnh điều chuyển CH`,
        badgeCount: openKds,
      };
    },
  },
  retail_loyalty: {
    id: 'retail_loyalty',
    title: 'POS Bán lẻ, Loyalty & KM',
    shortLabel: 'Bán lẻ POS',
    tagline: 'Thu ngân quét mã vạch, Đổi/trả hàng, Tích điểm thành viên & Chương trình KM',
    categoryLabel: 'Cửa hàng & Marketing',
    icon: Award,
    iconTileClass: 'bg-rose-600 text-white shadow-rose-600/20',
    accentTextClass: 'text-rose-700 dark:text-rose-400',
    previewKind: 'pos_counter',
    highlights: ['Quầy bán hàng POS & VietQR', 'Tích điểm Loyalty & Voucher'],
    liveSummary: (s) => ({
      primary: `${(s?.loyaltyMembers || []).length} hội viên Loyalty`,
      secondary: `${(s?.promoRules || []).length} chương trình khuyến mãi`,
      badgeCount: 0,
    }),
  },
  chain_finance: {
    id: 'chain_finance',
    title: 'P&L Chuỗi, TSCĐ & Đối soát',
    shortLabel: 'P&L Chuỗi',
    tagline: 'Lãi/Lỗ từng chi nhánh, Cảnh báo Min/Max đặt hàng, Khấu hao TSCĐ & Đối soát ngân hàng',
    categoryLabel: 'Tài chính',
    icon: BarChart3,
    iconTileClass: 'bg-indigo-600 text-white shadow-indigo-600/20',
    accentTextClass: 'text-indigo-700 dark:text-indigo-400',
    previewKind: 'executive_cockpit',
    highlights: ['P&L chi tiết theo điểm bán', 'Đối soát sao kê & TSCĐ 211/214'],
    liveSummary: (s) => {
      const unmatched = (s?.bankReconciliations || []).filter((r) => r.status === 'unmatched').length;
      return {
        primary: `${(s?.fixedAssets || []).length} TSCĐ đang khấu hao`,
        secondary: `${unmatched} dòng sao kê chờ khớp`,
        badgeCount: unmatched,
      };
    },
  },
  store_ops: {
    id: 'store_ops',
    title: 'Kiểm kê Kho, Tem & SOP Ca',
    shortLabel: 'Kiểm kê SOP',
    tagline: 'Kiểm kê kho tự hạch toán chênh lệch 1381/3381, In tem mã vạch & Checklist ca',
    categoryLabel: 'Cửa hàng & Kho',
    icon: ClipboardCheck,
    iconTileClass: 'bg-teal-600 text-white shadow-teal-600/20',
    accentTextClass: 'text-teal-700 dark:text-teal-400',
    previewKind: 'stocktake_sop',
    highlights: ['Kiểm kê tồn kho thực tế', 'In tem mã vạch & Checklist SOP'],
    liveSummary: (s) => {
      const counting = (s?.stocktakes || []).filter((st) => st.status === 'counting').length;
      return {
        primary: `${counting} đợt kiểm kê đang chạy`,
        secondary: `${(s?.sopChecklists || []).length} checklist ca cửa hàng`,
        badgeCount: counting,
      };
    },
  },
  omnichannel_tax: {
    id: 'omnichannel_tax',
    title: 'Đa kênh, Giao hàng & HĐĐT VAT',
    shortLabel: 'Đa kênh & VAT',
    tagline: 'Đặt món QR, Gom đơn Grab/Shopee/Be, Tuyến giao hàng & Phát hành Hóa đơn VAT',
    categoryLabel: 'E-Com & Thuế',
    icon: QrCode,
    iconTileClass: 'bg-sky-600 text-white shadow-sky-600/20',
    accentTextClass: 'text-sky-700 dark:text-sky-400',
    previewKind: 'omnichannel_qr',
    highlights: ['Gom đơn sàn TMĐT / App giao đồ', 'Phát hành Hóa đơn VAT 1331/3331'],
    liveSummary: (s) => {
      const activeDel = (s?.deliveryOrders || []).filter(
        (d) => d.status === 'new' || d.status === 'preparing' || d.status === 'driver_pickup'
      ).length;
      return {
        primary: `${activeDel} đơn giao đang xử lý`,
        secondary: `${(s?.vatInvoices || []).length} hóa đơn VAT điện tử`,
        badgeCount: activeDel,
      };
    },
  },
  dms_franchise: {
    id: 'dms_franchise',
    title: 'Tuyến Sales DMS & Nhượng quyền',
    shortLabel: 'DMS Tuyến',
    tagline: 'Lịch viếng thăm T2–T7, Check-in đại lý lên đơn, Khóa hạn mức nợ & Thưởng Rebate',
    categoryLabel: 'Kinh doanh GT/MT',
    icon: MapPin,
    iconTileClass: 'bg-blue-700 text-white shadow-blue-700/20',
    accentTextClass: 'text-blue-700 dark:text-blue-400',
    previewKind: 'dms_route',
    highlights: ['Lộ trình viếng thăm đại lý T2–T7', 'Cự ly giao hàng & hạn mức nợ'],
    liveSummary: (s) => {
      const visits = (s?.dmsRoutes || []).flatMap((r) => r.visits);
      const planned = visits.filter((v) => v.status === 'planned').length;
      return {
        primary: `${(s?.dmsRoutes || []).length} tuyến · ${planned} điểm chờ thăm`,
        secondary: `${(s?.deliveryTrips || []).length} chuyến giao hàng thực tế`,
        badgeCount: planned,
      };
    },
  },
  accounting_gl: {
    id: 'accounting_gl',
    title: 'Kế toán Tổng hợp & Công nợ',
    shortLabel: 'Kế toán GL',
    tagline: 'Sổ cái TT200/TT133, Công nợ 131/331, Lệnh chi loạt, Phân bổ 242 & Kết chuyển 911',
    categoryLabel: 'Tài chính – Kế toán',
    icon: Scale,
    iconTileClass: 'bg-emerald-700 text-white shadow-emerald-700/20',
    accentTextClass: 'text-emerald-700 dark:text-emerald-400',
    previewKind: 'accounting_ledger',
    highlights: ['Sổ cái & Bảng cân đối tài khoản', 'Tuổi nợ 131/331 & Bù trừ'],
    liveSummary: (s) => {
      const openDebts = (s?.debtEntries || []).filter((d) => d.status !== 'paid');
      const openVal = openDebts.reduce((acc, d) => acc + Math.max(0, d.remainingAmountVnd || 0), 0);
      return {
        primary: `${(s?.journalEntries || []).length} bút toán sổ cái`,
        secondary: `Công nợ mở ${fmtCompactVnd(openVal)}`,
        badgeCount: openDebts.length,
      };
    },
  },
  procurement_rfq: {
    id: 'procurement_rfq',
    title: 'Mua hàng RFQ & Đơn PO',
    shortLabel: 'Mua hàng PO',
    tagline: 'Đề xuất mua PR, So sánh báo giá NCC, Đơn PO, 3-Way Match & Đánh giá OTIF',
    categoryLabel: 'Chuỗi cung ứng',
    icon: ShoppingBag,
    iconTileClass: 'bg-violet-600 text-white shadow-violet-600/20',
    accentTextClass: 'text-violet-700 dark:text-violet-400',
    previewKind: 'procurement_po',
    highlights: ['So sánh báo giá RFQ nhà cung cấp', 'Phát hành PO & đối chiếu GRN'],
    liveSummary: (s) => {
      const openRfqs = (s?.rfqs || []).filter((r) => r.status !== 'received').length;
      return {
        primary: `${(s?.rfqs || []).length} đơn mua PO/RFQ`,
        secondary: `${openRfqs} đơn đang chờ nhận hàng`,
        badgeCount: openRfqs,
      };
    },
  },
  mrp_qc: {
    id: 'mrp_qc',
    title: 'Sản xuất (MRP) & Kiểm định QC',
    shortLabel: 'Sản xuất MRP',
    tagline: 'Định mức BoM, Lệnh sản xuất tự định khoản giá thành & Kiểm định chất lượng lô',
    categoryLabel: 'Sản xuất',
    icon: Factory,
    iconTileClass: 'bg-orange-600 text-white shadow-orange-600/20',
    accentTextClass: 'text-orange-700 dark:text-orange-400',
    previewKind: 'mrp_factory',
    highlights: ['Lệnh sản xuất theo định mức BoM', 'Kiểm soát chất lượng đầu ra QC'],
    liveSummary: (s) => {
      const running = (s?.manufacturingOrders || []).filter((m) => m.status !== 'done').length;
      return {
        primary: `${running} lệnh SX đang chạy`,
        secondary: `${(s?.boms || []).length} bộ định mức BoM`,
        badgeCount: running,
      };
    },
  },
  hrm_suite: {
    id: 'hrm_suite',
    title: 'Quản lý Nhân sự (HRM) Toàn diện — Hồ sơ, Chấm công, Nghỉ phép & Bảng lương',
    shortLabel: 'Nhân sự HRM',
    tagline: 'Hồ sơ Nhân viên, Sơ đồ Tổ chức, Hợp đồng lao động, Chấm công QR/GPS, Nghỉ phép, Bảng lương BHXH/TNCN, Tuyển dụng & Đánh giá KPI',
    categoryLabel: 'Nhân sự · HRM',
    icon: Users,
    iconTileClass: 'bg-rose-600 text-white shadow-rose-600/20',
    accentTextClass: 'text-rose-700 dark:text-rose-400',
    previewKind: 'hrm_org',
    highlights: ['Hồ sơ NV, HĐLĐ & Sơ đồ phòng ban', 'Chấm công, Nghỉ phép, Bảng lương & KPI'],
    liveSummary: (s) => {
      const pendingLeaves = (s?.leaveRequests || []).filter((l) => l.status === 'pending').length;
      const empCount = (s?.employeeContracts || []).length || (s?.employeeProfiles || []).length || 34;
      return {
        primary: `${empCount} nhân sự hoạt động`,
        secondary: `${pendingLeaves} đơn nghỉ phép chờ duyệt`,
        badgeCount: pendingLeaves,
      };
    },
  },
  maintenance: {
    id: 'maintenance',
    title: 'Bảo dưỡng Thiết bị',
    shortLabel: 'Bảo dưỡng',
    tagline: 'Danh mục máy móc thiết bị, Phiếu bảo trì sự cố/định kỳ Kanban & lịch sửa chữa',
    categoryLabel: 'Vận hành',
    icon: Wrench,
    iconTileClass: 'bg-amber-600 text-white shadow-amber-600/20',
    accentTextClass: 'text-amber-700 dark:text-amber-400',
    previewKind: 'mrp_factory',
    highlights: ['Theo dõi tình trạng thiết bị', 'Lịch bảo trì định kỳ phòng ngừa'],
    liveSummary: (s) => {
      const open = (s?.maintenanceRequests || []).filter((r) => r.stage !== 'done').length;
      return {
        primary: `${open} phiếu bảo trì đang mở`,
        secondary: `${(s?.maintenanceEquipment || []).length} thiết bị quản lý`,
        badgeCount: open,
      };
    },
  },
  pos_restaurant: {
    id: 'pos_restaurant',
    title: 'POS Nhà hàng / F&B',
    shortLabel: 'POS F&B',
    tagline: 'Sơ đồ bàn trực quan, Gửi phiếu bếp KDS, Tách/gộp bill & Thanh toán VietQR',
    categoryLabel: 'Cửa hàng F&B',
    icon: UtensilsCrossed,
    iconTileClass: 'bg-orange-500 text-white shadow-orange-500/20',
    accentTextClass: 'text-orange-700 dark:text-orange-400',
    previewKind: 'pos_counter',
    highlights: ['Sơ đồ khu vực & bàn trống/có khách', 'Gọi món gửi bếp & in hóa đơn'],
    liveSummary: (s) => {
      const occupied = (s?.restaurantTables || []).filter((t) => t.status === 'occupied').length;
      return {
        primary: `${occupied}/${(s?.restaurantTables || []).length} bàn đang phục vụ`,
        secondary: 'Gửi bếp & thanh toán nhanh',
        badgeCount: occupied,
      };
    },
  },
  rental: {
    id: 'rental',
    title: 'Cho thuê Tài sản (Rental)',
    shortLabel: 'Cho thuê',
    tagline: 'Đặt lịch tài sản cho thuê chống trùng ngày, thu tiền cọc & biên bản bàn giao',
    categoryLabel: 'Dịch vụ',
    icon: CalendarClock,
    iconTileClass: 'bg-teal-600 text-white shadow-teal-600/20',
    accentTextClass: 'text-teal-700 dark:text-teal-400',
    previewKind: 'stocktake_sop',
    highlights: ['Lịch đặt thuê theo khung ngày', 'Quản lý cọc & trả tài sản'],
    liveSummary: (s) => ({
      primary: `${(s?.rentals || []).length} hợp đồng thuê`,
      secondary: 'Kiểm soát lịch & tiền cọc',
      badgeCount: 0,
    }),
  },
  fleet: {
    id: 'fleet',
    title: 'Đội xe & Giao nhận (Fleet)',
    shortLabel: 'Đội xe',
    tagline: 'Tính cự ly tuyến giao hàng, Báo cáo hoàn tất đơn, Thu hộ COD & Nhật ký xăng dầu',
    categoryLabel: 'Vận tải',
    icon: Car,
    iconTileClass: 'bg-sky-600 text-white shadow-sky-600/20',
    accentTextClass: 'text-sky-700 dark:text-sky-400',
    previewKind: 'fleet_map',
    highlights: ['Tuyến giao hàng & tính km miễn phí', 'Báo cáo giao nhận & nộp COD'],
    liveSummary: (s) => {
      const activeTrips = (s?.deliveryTrips || []).filter((t) => t.status !== 'completed').length;
      return {
        primary: `${(s?.fleetVehicles || []).length} phương tiện · ${activeTrips} chuyến mở`,
        secondary: 'Đăng kiểm, xăng dầu & COD',
        badgeCount: activeTrips,
      };
    },
  },
  timesheet_budget: {
    id: 'timesheet_budget',
    title: 'Chấm công QR/GPS, Timesheet & Ngân sách',
    shortLabel: 'Chấm công QR/GPS',
    tagline: 'Chấm công QR Code & định vị GPS tại nơi làm việc, giờ dự án Billable & cảnh báo ngân sách',
    categoryLabel: 'Tiện ích Chung',
    icon: Clock,
    iconTileClass: 'bg-indigo-600 text-white shadow-indigo-600/20',
    accentTextClass: 'text-indigo-700 dark:text-indigo-400',
    previewKind: 'accounting_ledger',
    highlights: ['Quét QR & định vị GPS tại nơi làm việc', 'Kiểm soát giờ công & ngân sách'],
    liveSummary: (s) => ({
      primary: `${(s?.attendanceRecords || []).length} lượt chấm công QR/GPS`,
      secondary: `${(s?.attendanceLocations || []).length} điểm làm việc · ${(s?.budgets || []).length} ngân sách`,
      badgeCount: 0,
    }),
  },
  discuss: {
    id: 'discuss',
    title: 'Thảo luận & Họp Video',
    shortLabel: 'Thảo luận',
    tagline: 'Kênh chat nội bộ theo phòng ban, gọi thoại & họp Video chia sẻ màn hình',
    categoryLabel: 'Tiện ích Chung',
    icon: MessageSquare,
    iconTileClass: 'bg-emerald-600 text-white shadow-emerald-600/20',
    accentTextClass: 'text-emerald-700 dark:text-emerald-400',
    previewKind: 'collab_chat',
    highlights: ['Nhắn tin nhóm phòng ban', 'Phòng họp Video trực tuyến'],
    liveSummary: (s) => ({
      primary: `${(s?.discussChannels || []).length} kênh trao đổi`,
      secondary: 'Họp nhanh & gửi tệp nội bộ',
      badgeCount: 0,
    }),
  },
  docs_sheets_esg: {
    id: 'docs_sheets_esg',
    title: 'Tài liệu, Bảng tính & ESG',
    shortLabel: 'Tài liệu',
    tagline: 'Kho hồ sơ văn bản, bảng tính trực tuyến xuất Excel & theo dõi chỉ số ESG',
    categoryLabel: 'Tiện ích Chung',
    icon: FileSpreadsheet,
    iconTileClass: 'bg-blue-600 text-white shadow-blue-600/20',
    accentTextClass: 'text-blue-700 dark:text-blue-400',
    previewKind: 'docs_sheet',
    highlights: ['Thư mục hợp đồng & biểu mẫu', 'Bảng tính xuất Excel tức thì'],
    liveSummary: (s) => ({
      primary: `${(s?.workspaceDocs || []).length} tài liệu lưu trữ`,
      secondary: `${(s?.spreadsheets || []).length} bảng tính cộng tác`,
      badgeCount: 0,
    }),
  },
  knowledge_lms: {
    id: 'knowledge_lms',
    title: 'Kiến thức SOP & Học tập (eLearning)',
    shortLabel: 'Kiến thức & Học tập',
    tagline: 'Cẩm nang quy trình SOP công ty & khóa học eLearning trắc nghiệm cho nhân sự',
    categoryLabel: 'Tiện ích Chung',
    icon: BookOpen,
    iconTileClass: 'bg-violet-600 text-white shadow-violet-600/20',
    accentTextClass: 'text-violet-700 dark:text-violet-400',
    previewKind: 'docs_sheet',
    highlights: ['Kho bài viết quy trình SOP', 'Khóa học & bài thi nội bộ'],
    liveSummary: (s) => ({
      primary: `${(s?.knowledgeArticles || []).length} bài SOP nội bộ`,
      secondary: `${(s?.lmsCourses || []).length} khóa đào tạo eLearning`,
      badgeCount: 0,
    }),
  },
  events_surveys: {
    id: 'events_surveys',
    title: 'Sự kiện & Khảo sát',
    shortLabel: 'Sự kiện & Khảo sát',
    tagline: 'Tổ chức sự kiện công ty/khách hàng, check-in vé QR 1 chạm & thu thập khảo sát',
    categoryLabel: 'Tiện ích Chung',
    icon: CalendarDays,
    iconTileClass: 'bg-rose-500 text-white shadow-rose-500/20',
    accentTextClass: 'text-rose-700 dark:text-rose-400',
    previewKind: 'collab_chat',
    highlights: ['Check-in khách mời bằng mã QR', 'Khảo sát mức độ hài lòng'],
    liveSummary: (s) => ({
      primary: `${(s?.events || []).length} sự kiện · ${(s?.surveys || []).length} khảo sát`,
      secondary: 'Quản lý khách mời & chiến dịch',
      badgeCount: 0,
    }),
  },
  marketing_campaigns: {
    id: 'marketing_campaigns',
    title: 'Chiến dịch Marketing & Ngân sách ROAS',
    shortLabel: 'Chiến dịch MKT',
    tagline: 'Lập kế hoạch chiến dịch đa kênh, theo dõi ngân sách chi tiêu, lượt tiếp cận, Lead & ROAS',
    categoryLabel: 'Marketing & Thương hiệu',
    icon: Megaphone,
    iconTileClass: 'bg-fuchsia-600 text-white shadow-fuchsia-600/25',
    accentTextClass: 'text-fuchsia-700 dark:text-fuchsia-400',
    previewKind: 'executive_cockpit',
    highlights: ['Quản trị ngân sách & ROAS đa kênh', 'Liên kết trực tiếp khách hàng & đơn SO'],
    liveSummary: (s) => {
      const list = s?.marketingCampaigns || [];
      const active = list.filter((c) => c.status === 'active').length;
      const spend = list.reduce((sum, c) => sum + (c.spentVnd || 0), 0);
      return {
        primary: `${list.length} chiến dịch · ${active} đang chạy`,
        secondary: `Chi tiêu ${fmtCompactVnd(spend)}`,
        badgeCount: active,
      };
    },
  },
  marketing_trade_promo: {
    id: 'marketing_trade_promo',
    title: 'Trade Marketing, POSM & Chương trình KM',
    shortLabel: 'Trade & POSM',
    tagline: 'Triển khai trưng bày điểm bán GT/MT/HoReCa, cấp phát POSM & chương trình chiết khấu',
    categoryLabel: 'Marketing & Thương hiệu',
    icon: Gift,
    iconTileClass: 'bg-amber-600 text-white shadow-amber-600/25',
    accentTextClass: 'text-amber-700 dark:text-amber-400',
    previewKind: 'dms_route',
    highlights: ['Trưng bày kệ điểm bán GT/MT/HoReCa', 'Theo dõi ngân sách & SKU áp dụng'],
    liveSummary: (s) => {
      const list = s?.marketingTradePrograms || [];
      const running = list.filter((p) => p.status === 'active').length;
      return {
        primary: `${list.length} CT Trade · ${running} đang chạy`,
        secondary: 'POSM, Sampling & Chiết khấu trưng bày',
        badgeCount: running,
      };
    },
  },
  marketing_content_social: {
    id: 'marketing_content_social',
    title: 'Nội dung, Social Media & Lịch đăng bài',
    shortLabel: 'Content & Social',
    tagline: 'Lịch biên tập đa nền tảng (Facebook, TikTok, Zalo, YouTube), duyệt bài & đo tương tác',
    categoryLabel: 'Marketing & Thương hiệu',
    icon: Film,
    iconTileClass: 'bg-rose-600 text-white shadow-rose-600/25',
    accentTextClass: 'text-rose-700 dark:text-rose-400',
    previewKind: 'collab_chat',
    highlights: ['Lịch nội dung & kiểm duyệt Brand', 'Theo dõi lượt xem, tương tác & link bài'],
    liveSummary: (s) => {
      const list = s?.marketingContents || [];
      const published = list.filter((i) => i.status === 'published').length;
      return {
        primary: `${list.length} nội dung · ${published} đã đăng`,
        secondary: 'TikTok, Facebook, Zalo OA & Video',
        badgeCount: list.filter((i) => i.status === 'review').length,
      };
    },
  },
  marketing_crm_leads: {
    id: 'marketing_crm_leads',
    title: 'Phễu Lead Marketing & Chuyển đổi CRM',
    shortLabel: 'Lead & Phễu MKT',
    tagline: 'Thu thập Lead từ quảng cáo/Trade/Sự kiện, phân công Sales phụ trách & theo dõi tỷ lệ chốt',
    categoryLabel: 'Marketing & Thương hiệu',
    icon: UserPlus,
    iconTileClass: 'bg-indigo-600 text-white shadow-indigo-600/25',
    accentTextClass: 'text-indigo-700 dark:text-indigo-400',
    previewKind: 'sales_orders',
    highlights: ['Phân bổ Lead tự động cho đội Sales', 'Theo dõi giá trị ước tính & tỷ lệ chốt'],
    liveSummary: (s) => {
      const list = s?.marketingLeads || [];
      const fresh = list.filter((l) => l.stage === 'new').length;
      const wonVal = list
        .filter((l) => l.stage === 'won')
        .reduce((sum, l) => sum + (l.expectedValueVnd || 0), 0);
      return {
        primary: `${list.length} Lead · ${fresh} mới tiếp nhận`,
        secondary: `Đã chốt ${fmtCompactVnd(wonVal)}`,
        badgeCount: fresh,
      };
    },
  },
  executive_pro: {
    id: 'executive_pro',
    title: 'Trí tuệ Điều hành & AI Pro',
    shortLabel: 'AI & Pro Suite',
    tagline: 'AI Vision Quét Hóa Đơn, Dự báo Đứt hàng, Tuổi nợ AR/AP, Bảng lương BHXH/TNCN, OKR & Màn hình POS',
    categoryLabel: 'Quản trị & Phê duyệt',
    icon: Sparkles,
    iconTileClass: 'bg-indigo-600 text-white shadow-indigo-600/25',
    accentTextClass: 'text-indigo-700 dark:text-indigo-400',
    previewKind: 'executive_cockpit',
    highlights: ['AI Vision bóc tách hóa đơn NĐ123 & Ủy nhiệm chi', 'Dự báo đứt hàng, Tuổi nợ, Bảng lương & OKR'],
    liveSummary: (s) => {
      const lowStock = (s?.stockLots || []).filter((l) => l.qtyOnHand <= Math.max(5, l.minStockQty || 10)).length;
      const openDebts = (s?.debtEntries || []).filter((d) => d.remainingAmountVnd > 0).length;
      return {
        primary: `${lowStock} SKU sắp đứt hàng · ${openDebts} công nợ mở`,
        secondary: 'AI Scan · Payroll · OKR · TV War Room',
        badgeCount: lowStock,
      };
    },
  },
  reports_hub: {
    id: 'reports_hub',
    title: 'Trung tâm Báo cáo Tổng hợp 360°',
    shortLabel: 'Báo cáo 360°',
    tagline: 'Bán hàng đa chiều (Chi nhánh, NV, Tuyến, Địa bàn), XNT Kho, Mua hàng, Đi tuyến, Hợp đồng, Thu Chi & Sản xuất',
    categoryLabel: 'Quản trị & Phê duyệt',
    icon: BarChart3,
    iconTileClass: 'bg-[#00552B] text-white shadow-emerald-900/25',
    accentTextClass: 'text-[#00552B] dark:text-emerald-400',
    previewKind: 'executive_cockpit',
    highlights: [
      'Pivot bán hàng 7 tiêu chí: Chi nhánh, NV, Tuyến DMS, Địa bàn, Kênh, SKU, Khách hàng',
      '9 phân hệ báo cáo toàn diện · Xuất Excel 10 sheet & In PDF chuẩn CIP ROAR Coffee',
    ],
    liveSummary: (s) => {
      const orderCount = (s?.salesOrders?.length || 0) + (s?.retailReceipts?.length || 0);
      const lotCount = s?.stockLots?.length || 0;
      const rev = (s?.salesOrders || []).reduce((sum, o) => sum + (o.totalVnd || 0), 0);
      return {
        primary: `${orderCount} đơn hàng · ${lotCount} lô kho`,
        secondary: `Tổng DT ${fmtCompactVnd(rev)} · Xuất 10 sheet Excel`,
        badgeCount: 0,
      };
    },
  },
  roastery_pro_ops: {
    id: 'roastery_pro_ops',
    title: 'Xưởng Rang, Kho QR & Tài Chính Pro',
    shortLabel: 'Xưởng Rang Pro',
    tagline: 'Đồng bộ Web↔ERP trừ BOM FEFO, Giá thành & Hao hụt mẻ rang, Kiểm kê QR, Dòng tiền 90N + VietQR & Sao kê Excel',
    categoryLabel: 'Bán hàng, Kho WMS & Tài chính',
    icon: BarChart3,
    iconTileClass: 'bg-amber-600 text-white shadow-amber-600/25',
    accentTextClass: 'text-amber-700 dark:text-amber-400',
    previewKind: 'executive_cockpit',
    highlights: [
      'Đồng bộ đơn Web/POS trừ tồn kho BOM FEFO & tính giá vốn mẻ rang thực tế',
      'Kiểm kê mã vạch QR, Dự báo dòng tiền 90 ngày, VietQR thu nợ B2B & Sao kê Excel',
    ],
    liveSummary: (s) => {
      const lots = s?.stockLots?.length || 0;
      const ar = (s?.debtEntries || []).filter((d) => d.type === 'receivable' && d.remainingAmountVnd > 0).length;
      return {
        primary: `${lots} lô kho · ${ar} công nợ B2B mở`,
        secondary: 'Web Sync · Roast COGS · VietQR · Excel Recon',
        badgeCount: ar,
      };
    },
  },
};

export interface RoleDashboardKpi {
  label: string;
  value: string;
  hint: string;
  tone: 'default' | 'emerald' | 'amber' | 'rose' | 'sky' | 'indigo';
  targetModule: ErpSubModuleId;
}

export interface RoleFocusTask {
  title: string;
  detail: string;
  actionLabel: string;
  targetModule: ErpSubModuleId;
  urgent?: boolean;
}

export interface RoleDashboardProfile {
  headline: string;
  subline: string;
  kpis: RoleDashboardKpi[];
  focusTasks: RoleFocusTask[];
}

export function buildRoleDashboardProfile(
  rbac: EffectiveErpRbac,
  state: ErpSuiteState | null
): RoleDashboardProfile {
  const dept: CompanyDepartmentId = rbac.accountSpec?.departmentId || 'bod';
  const roleId = rbac.roleId;

  const salesOrders = state?.salesOrders || [];
  const totalRevenue = salesOrders.reduce((s, o) => s + (o.totalVnd || 0), 0);
  const openOrders = salesOrders.filter((o) => o.status === 'draft' || o.status === 'confirmed').length;
  const pendingApprovals = (state?.approvals || []).filter((a) => a.status.startsWith('pending')).length;
  const totalVaultCash = (state?.cashVaults || []).reduce((s, v) => s + (v.currentBalanceVnd || 0), 0);
  const openDebts = (state?.debtEntries || []).filter((d) => d.status !== 'paid');
  const openArVnd = openDebts
    .filter((d) => d.type === 'receivable')
    .reduce((s, d) => s + Math.max(0, d.remainingAmountVnd || 0), 0);
  const openApVnd = openDebts
    .filter((d) => d.type === 'payable')
    .reduce((s, d) => s + Math.max(0, d.remainingAmountVnd || 0), 0);
  const pendingTransfers = (state?.warehouseTransfers || []).filter((t) => t.status === 'pending').length;
  const stockLots = state?.stockLots || [];
  const stockVal = stockLots.reduce((s, l) => s + l.qtyOnHand * l.unitCostVnd, 0);
  const in30DaysIso = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
  const expiringLots = stockLots.filter((l) => l.qtyOnHand > 0 && l.expiryDate && l.expiryDate <= in30DaysIso).length;
  const activeTrips = (state?.deliveryTrips || []).filter((t) => t.status !== 'completed');
  const pendingCodVnd = (state?.adminCodRemittances || [])
    .filter((r) => r.status === 'pending_confirm')
    .reduce((s, r) => s + (r.submittedAmountVnd || 0), 0);
  const overdueReminders = (state?.debtReminders || []).filter((r) => r.status !== 'settled').length;
  const employeeCount = (state?.employeeProfiles || []).length || 34;
  const pendingLeaves = (state?.leaveRequests || []).filter((l) => l.status === 'pending').length;
  const openRfqs = (state?.rfqs || []).filter((r) => r.status !== 'received').length;
  const waitingEsign = (state?.esignDocs || []).filter((d) => d.status !== 'signed').length;
  const pendingRemits = (state?.storeRemittances || []).filter((r) => r.status === 'pending_confirm').length;

  // 1. BAN LÃNH ĐẠO (CEO / BOD / CFO)
  if (dept === 'bod') {
    return {
      headline:
        roleId === 'cfo'
          ? 'Bàn làm việc Tài chính Chiến lược & Dòng tiền'
          : 'Trung tâm Điều hành Cấp cao (Executive Cockpit)',
      subline:
        rbac.accountSpec?.demoScenario ||
        'Giám sát doanh thu hợp nhất, biên lợi nhuận, dòng tiền thực tế & phê duyệt vượt hạn mức.',
      kpis: [
        {
          label: 'Tổng doanh số đơn SO',
          value: fmtCompactVnd(totalRevenue),
          hint: `${salesOrders.length} đơn · ${openOrders} đang mở`,
          tone: 'indigo',
          targetModule: 'sales_fmcg',
        },
        {
          label: 'Tổng tồn quỹ & Két chi nhánh',
          value: fmtCompactVnd(totalVaultCash),
          hint: `${(state?.cashVaults || []).length} két / tài khoản quỹ`,
          tone: 'emerald',
          targetModule: 'cash_treasury',
        },
        {
          label: 'Hồ sơ chờ phê duyệt',
          value: `${pendingApprovals} phiếu`,
          hint: `Hạn mức duyệt ${fmtCompactVnd(rbac.approvalLimitVnd)}`,
          tone: pendingApprovals > 0 ? 'amber' : 'emerald',
          targetModule: 'approvals',
        },
        {
          label: 'Công nợ Phải thu (TK 131)',
          value: fmtCompactVnd(openArVnd),
          hint: `${overdueReminders} nhắc nợ đang theo dõi`,
          tone: openArVnd > 0 ? 'rose' : 'default',
          targetModule: 'accounting_gl',
        },
      ],
      focusTasks: [
        {
          title: 'Kiểm soát 360° & Dự báo dòng tiền What-If',
          detail: 'Xem báo cáo P&L hợp nhất đa chi nhánh, biên lợi nhuận ròng & ma trận 34 nhân sự.',
          actionLabel: 'Mở Kiểm soát 360°',
          targetModule: 'enterprise_suite',
        },
        {
          title: `${pendingApprovals} đề xuất đang chờ cấp lãnh đạo phê duyệt`,
          detail: 'Duyệt đơn hàng vượt hạn mức, đề xuất chi tiêu hoặc yêu cầu điều chỉnh.',
          actionLabel: 'Vào Phê duyệt',
          targetModule: 'approvals',
          urgent: pendingApprovals > 0,
        },
        {
          title: 'Theo dõi Két tiền chuỗi cửa hàng & Nộp COD',
          detail: `Hiện có ${pendingRemits} phiếu nộp tiền chi nhánh và ${fmtCompactVnd(pendingCodVnd)} COD chờ đối soát.`,
          actionLabel: 'Mở Két & Quỹ',
          targetModule: 'cash_treasury',
        },
      ],
    };
  }

  // 2. TÀI CHÍNH – KẾ TOÁN & KIỂM SOÁT
  if (dept === 'finance_audit') {
    return {
      headline: `Bàn làm việc ${rbac.roleName}`,
      subline:
        rbac.accountSpec?.demoScenario ||
        'Hạch toán sổ cái TT200, kiểm soát công nợ 131/331, đối soát két chi nhánh & hóa đơn VAT.',
      kpis: [
        {
          label: 'Phải thu khách hàng (131)',
          value: fmtCompactVnd(openArVnd),
          hint: `${overdueReminders} khoản nhắc nợ quá hạn`,
          tone: openArVnd > 0 ? 'amber' : 'emerald',
          targetModule: 'accounting_gl',
        },
        {
          label: 'Phải trả Nhà cung cấp (331)',
          value: fmtCompactVnd(openApVnd),
          hint: `${(state?.journalEntries || []).length} bút toán sổ cái`,
          tone: 'indigo',
          targetModule: 'accounting_gl',
        },
        {
          label: 'Tổng quỹ & Két tiền mặt',
          value: fmtCompactVnd(totalVaultCash),
          hint: `${pendingRemits} phiếu nộp chi nhánh chờ xác nhận`,
          tone: 'emerald',
          targetModule: 'cash_treasury',
        },
        {
          label: 'Hóa đơn VAT & Khóa kỳ',
          value: `${(state?.vatInvoices || []).length} HĐĐT`,
          hint: rbac.canClosePeriod ? 'Được phép khóa/mở sổ kỳ' : 'Theo dõi chứng từ thuế',
          tone: 'sky',
          targetModule: rbac.canIssueVatInvoice ? 'omnichannel_tax' : 'accounting_gl',
        },
      ],
      focusTasks: [
        {
          title: 'Đối soát Két tiền chi nhánh & Xác nhận nộp tiền COD',
          detail: `${pendingRemits} phiếu nộp tiền cửa hàng và ${fmtCompactVnd(pendingCodVnd)} tiền COD giao nhận chờ duyệt.`,
          actionLabel: 'Vào Két & Nộp tiền',
          targetModule: 'cash_treasury',
          urgent: pendingRemits > 0 || pendingCodVnd > 0,
        },
        {
          title: 'Kiểm tra Sổ cái TK 131/331 & Gửi nhắc nợ',
          detail: `Tổng công nợ phải thu ${fmtCompactVnd(openArVnd)}, tự động sinh bút toán đối trừ.`,
          actionLabel: 'Mở Kế toán GL',
          targetModule: 'accounting_gl',
        },
        {
          title: rbac.canClosePeriod ? 'Kiểm tra điều kiện Khóa sổ kỳ kế toán' : 'Kiểm tra Hóa đơn VAT đầu ra/vào',
          detail: rbac.canClosePeriod
            ? 'Rà soát chênh lệch tồn kho, bút toán nháp trước khi chốt sổ tháng.'
            : 'Xuất hóa đơn điện tử VAT & kiểm tra định khoản thuế 1331/3331.',
          actionLabel: rbac.canClosePeriod ? 'Vào Khóa sổ' : 'Vào HĐĐT VAT',
          targetModule: rbac.canClosePeriod ? 'power_governance' : 'omnichannel_tax',
        },
      ],
    };
  }

  // 3. NHÂN SỰ – HÀNH CHÍNH & PHÁP CHẾ
  if (dept === 'hr_legal') {
    const isLegal = roleId === 'legal_counsel';
    return {
      headline: isLegal
        ? 'Bàn làm việc Pháp chế & Ký kết Hợp đồng'
        : `Bàn làm việc ${rbac.roleName}`,
      subline:
        rbac.accountSpec?.demoScenario ||
        'Quản trị hồ sơ 34 nhân sự toàn diện, sơ đồ tổ chức, phép năm, hợp đồng & ký số.',
      kpis: [
        {
          label: 'Hồ sơ Nhân sự toàn diện',
          value: `${employeeCount} nhân sự`,
          hint: 'Đủ CCCD, bằng cấp, ngân hàng & Sơ đồ Tổ chức',
          tone: 'indigo',
          targetModule: 'hrm_suite',
        },
        {
          label: 'Đơn nghỉ phép chờ duyệt',
          value: `${pendingLeaves} đơn`,
          hint: `${(state?.employeeContracts || []).length} hợp đồng lao động`,
          tone: pendingLeaves > 0 ? 'amber' : 'emerald',
          targetModule: 'hrm_suite',
        },
        {
          label: 'Văn bản / HĐ chờ Ký điện tử',
          value: `${waitingEsign} hồ sơ`,
          hint: 'Chữ ký số xác thực SHA-256',
          tone: waitingEsign > 0 ? 'sky' : 'emerald',
          targetModule: 'esign',
        },
        {
          label: 'Kho tài liệu SOP & Đào tạo',
          value: `${(state?.workspaceDocs || []).length} tài liệu`,
          hint: `${(state?.knowledgeArticles || []).length} bài SOP nội bộ`,
          tone: 'default',
          targetModule: 'docs_sheets_esg',
        },
      ],
      focusTasks: [
        {
          title: 'Quản lý Hồ sơ Nhân sự & Sơ đồ Tổ chức',
          detail: 'Click trực tiếp tên nhân sự để xem chi tiết CCCD, bằng cấp, phúc lợi & sơ đồ cấp trên/cấp dưới.',
          actionLabel: 'Mở Nhân sự HRM',
          targetModule: 'hrm_suite',
        },
        {
          title: `${waitingEsign} hợp đồng / biên bản cần rà soát & ký điện tử`,
          detail: 'Kiểm tra tính pháp lý và ký xác thực SHA-256 trên hệ thống.',
          actionLabel: 'Vào Ký điện tử',
          targetModule: 'esign',
          urgent: isLegal && waitingEsign > 0,
        },
        {
          title: 'Xếp ca làm việc & Chấm công giờ dự án',
          detail: 'Cập nhật lịch ca toàn công ty và đồng bộ dữ liệu tính lương cuối tháng.',
          actionLabel: 'Mở Xếp ca',
          targetModule: 'planning_referrals',
        },
      ],
    };
  }

  // 4. KHỐI KINH DOANH (CCO / RSM / ASM / SUP / SALES EXEC / SALESMAN / SALES ADMIN)
  if (dept === 'sales') {
    const dmsPlanned = (state?.dmsRoutes || [])
      .flatMap((r) => r.visits)
      .filter((v) => v.status === 'planned').length;
    return {
      headline: `Bàn làm việc ${rbac.roleName}`,
      subline:
        rbac.accountSpec?.demoScenario ||
        'Lên đơn bán hàng SO, chăm sóc tuyến đại lý DMS, theo dõi giao hàng & nhắc công nợ.',
      kpis: [
        {
          label: 'Doanh số Đơn Bán (SO)',
          value: fmtCompactVnd(totalRevenue),
          hint: `${openOrders} đơn đang xử lý / chờ giao`,
          tone: 'indigo',
          targetModule: 'sales_fmcg',
        },
        {
          label: 'Điểm bán DMS cần viếng thăm',
          value: `${dmsPlanned} điểm`,
          hint: `${(state?.dmsRoutes || []).length} tuyến bán hàng T2–T7`,
          tone: dmsPlanned > 0 ? 'sky' : 'emerald',
          targetModule: 'dms_franchise',
        },
        {
          label: 'Nhắc nợ & Hạn mức Đại lý',
          value: `${overdueReminders} khoản`,
          hint: rbac.canApproveOrders ? `Hạn mức duyệt ${fmtCompactVnd(rbac.approvalLimitVnd)}` : 'Theo dõi thu hồi nợ',
          tone: overdueReminders > 0 ? 'rose' : 'emerald',
          targetModule: 'cash_treasury',
        },
        {
          label: 'Chuyến giao hàng đang chạy',
          value: `${activeTrips.length} chuyến`,
          hint: 'Theo dõi trạng thái giao & COD',
          tone: 'amber',
          targetModule: 'dms_franchise',
        },
      ],
      focusTasks: [
        {
          title: 'Lên đơn hàng SO & Kiểm tra bảng giá chiết khấu',
          detail: `${openOrders} đơn đang ở trạng thái nháp/xác nhận cần đẩy kho xuất FEFO.`,
          actionLabel: 'Mở Bán hàng SO',
          targetModule: 'sales_fmcg',
          urgent: openOrders > 0,
        },
        {
          title: 'Đi tuyến DMS, Tính cự ly giao hàng & Báo cáo giao nhận',
          detail: `${dmsPlanned} đại lý cần check-in theo lịch tuyến T2–T7 và theo dõi tuyến giao hàng.`,
          actionLabel: 'Vào Tuyến DMS',
          targetModule: 'dms_franchise',
        },
        {
          title: 'Nhắc công nợ quá hạn & Đối soát nộp tiền Admin',
          detail: `Có ${overdueReminders} điểm bán cần nhắc nợ để mở hạn mức lên đơn tiếp.`,
          actionLabel: 'Mở Nhắc nợ & COD',
          targetModule: 'cash_treasury',
        },
      ],
    };
  }

  // 5. MARKETING & E-COMMERCE
  if (dept === 'marketing_ecom') {
    const activeOrders = (state?.deliveryOrders || []).filter((d) => d.status !== 'completed').length;
    return {
      headline: `Bàn làm việc ${rbac.roleName}`,
      subline:
        rbac.accountSpec?.demoScenario ||
        'Vận hành chiến dịch khuyến mãi Loyalty, đơn đa kênh TMĐT, sự kiện QR & kho nội dung.',
      kpis: [
        {
          label: 'Hội viên Loyalty & Khuyến mãi',
          value: `${(state?.loyaltyMembers || []).length} khách`,
          hint: `${(state?.promoRules || []).length} chương trình đang chạy`,
          tone: 'rose',
          targetModule: 'retail_loyalty',
        },
        {
          label: 'Đơn Đa kênh & Sàn TMĐT',
          value: `${activeOrders} đơn mở`,
          hint: 'GrabFood, ShopeeFood, QR đặt món',
          tone: 'sky',
          targetModule: 'omnichannel_tax',
        },
        {
          label: 'Sự kiện & Khảo sát thị trường',
          value: `${(state?.events || []).length} sự kiện`,
          hint: `${(state?.surveys || []).length} biểu mẫu khảo sát`,
          tone: 'indigo',
          targetModule: 'events_surveys',
        },
        {
          label: 'Tài sản Nội dung & Đào tạo',
          value: `${(state?.knowledgeArticles || []).length} bài viết`,
          hint: `${(state?.workspaceDocs || []).length} tài liệu chiến dịch`,
          tone: 'emerald',
          targetModule: 'knowledge_lms',
        },
      ],
      focusTasks: [
        {
          title: 'Thiết lập Chương trình Khuyến mãi & Tích điểm Loyalty',
          detail: 'Tối ưu tỷ lệ khách quay lại bằng Voucher, Happy Hour & hạng thẻ thành viên.',
          actionLabel: 'Mở Loyalty & KM',
          targetModule: 'retail_loyalty',
        },
        {
          title: 'Quản trị Sự kiện khách hàng & Khảo sát phản hồi',
          detail: 'Tạo vé check-in QR 1 chạm và thu thập đánh giá sản phẩm mới.',
          actionLabel: 'Vào Sự kiện',
          targetModule: 'events_surveys',
        },
        {
          title: 'Phối hợp nhóm qua Kênh Thảo luận & Kho Tài liệu',
          detail: 'Trao đổi brief sáng tạo, lưu trữ kịch bản content và tài liệu thương hiệu.',
          actionLabel: 'Mở Thảo luận',
          targetModule: 'discuss',
        },
      ],
    };
  }

  // 6. KHO VẬN – CHUỖI CUNG ỨNG & GIAO NHẬN
  if (dept === 'supply_wms') {
    const isDriver = roleId === 'delivery_driver';
    const isProcurement = roleId === 'procurement_manager';
    return {
      headline: isDriver
        ? 'Bàn làm việc Tài xế & Giao nhận COD'
        : isProcurement
          ? 'Bàn làm việc Thu mua & Nhà cung cấp'
          : `Bàn làm việc ${rbac.roleName}`,
      subline:
        rbac.accountSpec?.demoScenario ||
        'Điều phối nhập xuất kho chuẩn FEFO, tính cự ly tuyến giao hàng, nộp COD & kiểm kê.',
      kpis: [
        {
          label: isDriver ? 'Chuyến giao hàng đang chạy' : 'Phiếu Kho chờ xuất / nhập',
          value: isDriver ? `${activeTrips.length} chuyến` : `${pendingTransfers} phiếu`,
          hint: isDriver ? 'Bấm để cập nhật trạng thái giao' : `${stockLots.length} lô hàng đang tồn`,
          tone: 'amber',
          targetModule: isDriver ? 'fleet' : 'warehouse_wms',
        },
        {
          label: 'Lô hàng cận date ≤30 ngày',
          value: `${expiringLots} lô`,
          hint: rbac.canViewCostAndMargin ? `Giá trị tồn ${fmtCompactVnd(stockVal)}` : 'Ưu tiên xuất FEFO (ẩn giá vốn)',
          tone: expiringLots > 0 ? 'rose' : 'emerald',
          targetModule: 'warehouse_wms',
        },
        {
          label: isDriver ? 'Tiền thu hộ COD chờ nộp' : 'Đơn mua hàng (PO / RFQ)',
          value: isDriver ? fmtCompactVnd(pendingCodVnd) : `${openRfqs} đơn mở`,
          hint: isDriver ? 'Nộp tiền về Admin / Thủ quỹ' : `${(state?.rfqs || []).length} tổng hồ sơ mua`,
          tone: 'sky',
          targetModule: isDriver ? 'fleet' : 'procurement_rfq',
        },
        {
          label: 'Phương tiện Đội xe & Kiểm kê',
          value: `${(state?.fleetVehicles || []).length} xe`,
          hint: `${(state?.stocktakes || []).filter((st) => st.status === 'counting').length} đợt kiểm kê mở`,
          tone: 'indigo',
          targetModule: isDriver ? 'fleet' : 'store_ops',
        },
      ],
      focusTasks: [
        {
          title: isDriver
            ? 'Nhận tuyến giao hàng, xem cự ly km & cập nhật giao xong'
            : `Xử lý ${pendingTransfers} phiếu Nhập/Xuất kho theo FEFO`,
          detail: isDriver
            ? 'Tính cự ly miễn phí, xác nhận giao thành công & nộp tiền COD cuối ca.'
            : 'Ưu tiên xuất lô sắp hết hạn trước, đảm bảo không âm tồn kệ Bin.',
          actionLabel: isDriver ? 'Mở Đội xe & Tuyến' : 'Mở Kho WMS',
          targetModule: isDriver ? 'fleet' : 'warehouse_wms',
          urgent: isDriver ? activeTrips.length > 0 : pendingTransfers > 0,
        },
        {
          title: isProcurement
            ? `Theo dõi ${openRfqs} báo giá RFQ & Đơn PO nhà cung cấp`
            : 'Kiểm kê định kỳ & In tem mã vạch lô hàng',
          detail: isProcurement
            ? 'So sánh giá NCC, phát hành PO và đối chiếu 3 chiều khi kho nhận hàng.'
            : 'Quét mã vạch kiểm đếm và in tem hạn sử dụng tại kho.',
          actionLabel: isProcurement ? 'Vào Mua hàng PO' : 'Vào Kiểm kê',
          targetModule: isProcurement ? 'procurement_rfq' : 'store_ops',
        },
      ],
    };
  }

  // 7. VẬN HÀNH CỬA HÀNG & POS
  if (dept === 'retail_ops') {
    const occupiedTables = (state?.restaurantTables || []).filter((t) => t.status === 'occupied').length;
    return {
      headline: `Bàn làm việc ${rbac.roleName}`,
      subline:
        rbac.accountSpec?.demoScenario ||
        'Bán hàng quầy POS, phục vụ bàn F&B, chốt ca kiểm đếm két & nộp tiền về Tổng công ty.',
      kpis: [
        {
          label: 'Két tiền mặt Cửa hàng',
          value: fmtCompactVnd(totalVaultCash),
          hint: `${pendingRemits} phiếu nộp tiền chờ xác nhận`,
          tone: 'emerald',
          targetModule: 'cash_treasury',
        },
        {
          label: 'Bàn F&B đang phục vụ',
          value: `${occupiedTables}/${(state?.restaurantTables || []).length} bàn`,
          hint: 'Chuyển/gộp bàn & gửi bếp KDS',
          tone: 'amber',
          targetModule: 'pos_restaurant',
        },
        {
          label: 'Hội viên Loyalty tại quầy',
          value: `${(state?.loyaltyMembers || []).length} thành viên`,
          hint: 'Tích điểm & áp dụng mã khuyến mãi',
          tone: 'rose',
          targetModule: 'retail_loyalty',
        },
        {
          label: 'Checklist SOP Ca & Kiểm kê',
          value: `${(state?.sopChecklists || []).length} SOP`,
          hint: 'Kiểm tra mở ca / đóng ca cửa hàng',
          tone: 'sky',
          targetModule: 'store_ops',
        },
      ],
      focusTasks: [
        {
          title: 'Mở Quầy POS Bán lẻ & Tích điểm Khách hàng',
          detail: 'Quét mã vạch tính tiền nhanh, hỗ trợ thanh toán VietQR & in bill nhiệt 80mm.',
          actionLabel: 'Mở POS Bán lẻ',
          targetModule: 'retail_loyalty',
        },
        {
          title: 'Chốt ca Két tiền mặt & Lập phiếu nộp tiền về Công ty',
          detail: 'Kiểm đếm mệnh giá cuối ca, đối chiếu lệch két và chuyển nộp về Thủ quỹ.',
          actionLabel: 'Vào Két & Nộp tiền',
          targetModule: 'cash_treasury',
        },
        {
          title: 'Hoàn tất Checklist SOP ca làm việc',
          detail: 'Kiểm tra vệ sinh ATTP, tồn quầy và đề xuất điều chuyển hàng bổ sung.',
          actionLabel: 'Mở Kiểm kê & SOP',
          targetModule: 'store_ops',
        },
      ],
    };
  }

  // 8. QUẢN TRỊ HỆ THỐNG ERP (IT ADMIN)
  return {
    headline: 'Trung tâm Quản trị Hệ thống ERP (System Admin)',
    subline:
      rbac.accountSpec?.demoScenario ||
      'Cấu hình phân quyền 34 tài khoản, nhập dữ liệu Excel, No-Code Studio & sao lưu đám mây.',
    kpis: [
      {
        label: 'Tài khoản & Ma trận RBAC',
        value: '34 chức danh',
        hint: '8 khối phòng ban đã cấu hình',
        tone: 'indigo',
        targetModule: 'enterprise_suite',
      },
      {
        label: 'Phân hệ ERP đang hoạt động',
        value: '30 phân hệ',
        hint: 'Toàn quyền cấu hình & bật/tắt',
        tone: 'emerald',
        targetModule: 'studio',
      },
      {
        label: 'Kỳ khóa sổ & Phạm vi CN',
        value: `${(state?.accountingPeriods || []).length} kỳ khóa`,
        hint: `${(state?.branchScopes || []).length} cấu hình chi nhánh`,
        tone: 'sky',
        targetModule: 'power_governance',
      },
      {
        label: 'Hồ sơ Nhân sự đồng bộ',
        value: `${employeeCount} hồ sơ`,
        hint: 'Đồng bộ 2 chiều tài khoản ↔ HRM',
        tone: 'amber',
        targetModule: 'hrm_suite',
      },
    ],
    focusTasks: [
      {
        title: 'Quản trị Ma trận Phân quyền 34 tài khoản & Audit Log',
        detail: 'Bật/tắt quyền xem giá vốn, duyệt đơn, khóa kỳ và xuất bộ cấu hình Excel/PDF.',
        actionLabel: 'Mở 34 TK & RBAC',
        targetModule: 'enterprise_suite',
      },
      {
        title: 'Nhập dữ liệu Excel hàng loạt & Kiểm tra Khóa sổ',
        detail: 'Import danh mục sản phẩm/khách hàng và kiểm soát bảo mật kỳ kế toán.',
        actionLabel: 'Mở Excel & Khóa sổ',
        targetModule: 'power_governance',
      },
      {
        title: 'Tùy biến biểu mẫu với NEXO Studio',
        detail: 'Thiết kế trường dữ liệu và ứng dụng nội bộ không cần viết code.',
        actionLabel: 'Mở Studio',
        targetModule: 'studio',
      },
    ],
  };
}

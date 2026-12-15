import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BarChart3,
  Beaker,
  Building2,
  Calculator,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Coffee,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  Monitor,
  Package,
  Percent,
  QrCode,
  Receipt,
  Stamp,
  Star,
  Tag,
  Trash2,
  UtensilsCrossed,
  Wallet,
  Wifi,
  Zap,
} from 'lucide-react';
import { AdaptiveLogo } from '../AdaptiveLogo';
import { CommunityUtilityBridgeBar } from '../CommunityUtilityBridgeBar';
import {
  ParLevelReorderPlanner,
  ShiftChecklistInventoryTool,
  StaffShiftPayrollTool,
} from './FnbOpsToolsPart1';
import {
  DeliveryAppPricingTool,
  LoyaltyStampVoucherBuilder,
  WifiVietQrStandeeBuilder,
} from './FnbGrowthToolsPart2';
import {
  CafeCapexPaybackPlanner,
  DailyDialInLogTool,
} from './FnbQualityLaunchToolsPart3';
import {
  FifoShelfLifeLabelTool,
  MenuEngineeringMatrixTool,
  PromoHappyHourSimulatorTool,
} from './FnbAdvancedToolsPart4';
import {
  GoogleReviewFeedbackStandeeTool,
  MiniCafePnlTool,
  WasteShrinkageLogTool,
} from './FnbAdvancedToolsPart5';
import {
  CashDrawerReconcileTool,
  MiniBarPosTool,
} from './FnbDailyOpsPart6';
import {
  BaristaPinClockTool,
  BatchRecipeScalerTool,
} from './FnbBarTeamPart7';
import {
  BaristaOnboardingQuizTool,
  MiniKdsBarQueueTool,
  SupplierPayablesTool,
  UtilityEquipmentCostTool,
} from './FnbOpsExpansionPart8';

export type FnbToolKey =
  | 'par_reorder'
  | 'shift_checklist'
  | 'staff_payroll'
  | 'app_pricing'
  | 'stamp_voucher'
  | 'wifi_vietqr'
  | 'espresso_dialin'
  | 'capex_payback'
  | 'menu_engineering'
  | 'fifo_labels'
  | 'promo_simulator'
  | 'waste_log'
  | 'review_standee'
  | 'mini_pnl'
  | 'mini_pos'
  | 'cash_drawer'
  | 'batch_scaler'
  | 'pin_clock'
  | 'kds_bar'
  | 'supplier_payables'
  | 'barista_quiz'
  | 'utility_cost';

type ToolGroup = 'Tất cả' | 'Vận hành' | 'Tăng trưởng' | 'Tài chính' | 'Chất lượng Bar';

interface FnbToolMeta {
  key: FnbToolKey;
  path: string;
  shortLabel: string;
  title: string;
  group: Exclude<ToolGroup, 'Tất cả'>;
  icon: React.ComponentType<{ className?: string }>;
}

const FNB_TOOLS: FnbToolMeta[] = [
  {
    key: 'par_reorder',
    path: '/du-bao-nguyen-lieu',
    shortLabel: 'Dự báo nguyên liệu',
    title: 'Dự Báo Hết Hàng & Kế Hoạch Nhập Nguyên Liệu (Par-Level)',
    group: 'Vận hành',
    icon: Package,
  },
  {
    key: 'shift_checklist',
    path: '/checklist-giao-ca',
    shortLabel: 'Checklist & Giao ca',
    title: 'Checklist Mở/Đóng Ca & Kiểm Kê Quầy Bar',
    group: 'Vận hành',
    icon: ClipboardCheck,
  },
  {
    key: 'staff_payroll',
    path: '/lich-ca-tinh-luong',
    shortLabel: 'Lịch ca & Tính lương',
    title: 'Xếp Lịch Ca Nhân Viên & Bảng Lương Quán Mini',
    group: 'Vận hành',
    icon: CalendarClock,
  },
  {
    key: 'fifo_labels',
    path: '/tem-han-dung-quay-bar',
    shortLabel: 'Tem hạn dùng FIFO',
    title: 'Trình Tạo Tem Hạn Dùng Quầy Bar & Kiểm Soát FIFO (A4 / 50×30mm)',
    group: 'Chất lượng Bar',
    icon: Tag,
  },
  {
    key: 'waste_log',
    path: '/nhat-ky-huy-hang',
    shortLabel: 'Sổ hủy & Thất thoát',
    title: 'Sổ Ghi Nhận Hủy Hàng & Thất Thoát Quầy Bar',
    group: 'Vận hành',
    icon: Trash2,
  },
  {
    key: 'espresso_dialin',
    path: '/so-dial-in-espresso',
    shortLabel: 'Sổ Dial-In Espresso',
    title: 'Sổ Dial-In Espresso Hằng Ngày & Trợ Lý Chỉnh Vị Quầy Bar',
    group: 'Chất lượng Bar',
    icon: Coffee,
  },
  {
    key: 'app_pricing',
    path: '/tinh-gia-app-giao-hang',
    shortLabel: 'Giá Grab / Shopee',
    title: 'Tính Giá Bán App Giao Hàng (GrabFood · ShopeeFood · BeFood)',
    group: 'Tăng trưởng',
    icon: Calculator,
  },
  {
    key: 'menu_engineering',
    path: '/ma-tran-menu',
    shortLabel: 'Ma trận Menu 4 góc',
    title: 'Ma Trận Tối Ưu Thực Đơn (Star / Plowhorse / Puzzle / Dog)',
    group: 'Tăng trưởng',
    icon: LayoutGrid,
  },
  {
    key: 'promo_simulator',
    path: '/mo-phong-khuyen-mai',
    shortLabel: 'Mô phỏng Khuyến mãi',
    title: 'Mô Phỏng Lãi/Lỗ Khuyến Mãi & Combo Giờ Vàng',
    group: 'Tăng trưởng',
    icon: Percent,
  },
  {
    key: 'stamp_voucher',
    path: '/tao-the-tich-diem',
    shortLabel: 'Thẻ tích điểm & Voucher',
    title: 'Trình Tạo Thẻ Tích Điểm & Standee Khuyến Mãi Có QR',
    group: 'Tăng trưởng',
    icon: Stamp,
  },
  {
    key: 'wifi_vietqr',
    path: '/tao-bien-qr-wifi-vietqr',
    shortLabel: 'Biển QR Wi-Fi + VietQR',
    title: 'Trình Tạo Biển QR Wi-Fi Tự Động & VietQR Chuyển Khoản 2-trong-1',
    group: 'Tăng trưởng',
    icon: Wifi,
  },
  {
    key: 'review_standee',
    path: '/tao-bien-danh-gia-qr',
    shortLabel: 'Biển QR Đánh giá 5★',
    title: 'Biển QR Đánh Giá 5★ Google Maps & Thu Góp Ý Riêng',
    group: 'Tăng trưởng',
    icon: Star,
  },
  {
    key: 'mini_pnl',
    path: '/bao-cao-lai-lo-quan',
    shortLabel: 'Báo cáo Lãi/Lỗ P&L',
    title: 'Báo Cáo Lãi/Lỗ Quán Nhanh Theo Tháng (Mini Café P&L)',
    group: 'Tài chính',
    icon: BarChart3,
  },
  {
    key: 'capex_payback',
    path: '/du-toan-mo-quan-capex',
    shortLabel: 'Dự toán mở quán CAPEX',
    title: 'Dự Toán Đầu Tư Mở Quán (CAPEX) & Thời Gian Hoàn Vốn',
    group: 'Tài chính',
    icon: Building2,
  },
  {
    key: 'mini_pos',
    path: '/mini-pos-quay-bar',
    shortLabel: 'Mini POS & Tem Ly',
    title: 'Mini POS Quầy Bar, VietQR Động & In Tem Ly Nhiệt (K80/K58/50×30mm)',
    group: 'Vận hành',
    icon: Receipt,
  },
  {
    key: 'cash_drawer',
    path: '/kiem-dem-ket-tien',
    shortLabel: 'Kiểm két & Chốt ca',
    title: 'Kiểm Đếm Két Tiền Mặt & Đối Soát Chốt Ca Cuối Ngày',
    group: 'Tài chính',
    icon: Wallet,
  },
  {
    key: 'batch_scaler',
    path: '/quy-doi-cong-thuc-me',
    shortLabel: 'Quy đổi công thức mẻ',
    title: 'Quy Đổi Công Thức Mẻ Lớn (1L–10L) & In Bảng SOP A4 Treo Quầy',
    group: 'Chất lượng Bar',
    icon: Beaker,
  },
  {
    key: 'pin_clock',
    path: '/cham-cong-pin-quay-bar',
    shortLabel: 'Chấm công mã PIN',
    title: 'Máy Chấm Công Nhân Viên Quầy Bar Bằng Mã PIN & Xuất Bảng Công',
    group: 'Vận hành',
    icon: KeyRound,
  },
  {
    key: 'kds_bar',
    path: '/man-hinh-bar-kds',
    shortLabel: 'Màn hình Bar KDS',
    title: 'Màn Hình Pha Chế KDS Quầy Bar & Bảng Gọi Số Lấy Ly Cho Khách',
    group: 'Vận hành',
    icon: Monitor,
  },
  {
    key: 'supplier_payables',
    path: '/so-cong-no-nha-cung-cap',
    shortLabel: 'Sổ Công Nợ NCC',
    title: 'Quản Lý Đơn Nhập Hàng (PO) & Sổ Công Nợ Nhà Cung Cấp',
    group: 'Tài chính',
    icon: FileSpreadsheet,
  },
  {
    key: 'barista_quiz',
    path: '/kiem-tra-thu-viec-barista',
    shortLabel: 'Test Barista 15 câu',
    title: 'Bài Kiểm Tra Thử Việc Barista (15 Câu SCA/ATTP) & Phiếu Chấm Thực Hành',
    group: 'Chất lượng Bar',
    icon: GraduationCap,
  },
  {
    key: 'utility_cost',
    path: '/uoc-tinh-dien-nuoc-thiet-bi',
    shortLabel: 'Điện/Nước & Thiết Bị',
    title: 'Ước Tính Tiền Điện, Nước, Đá Bi & Khấu Hao Thiết Bị Theo Tháng',
    group: 'Tài chính',
    icon: Zap,
  },
];

function buildLocalizedPath(pathname: string, targetPath: string): string {
  if (pathname.startsWith('/en/') || pathname === '/en') {
    return `/en${targetPath}`;
  }
  if (pathname.startsWith('/vi/') || pathname === '/vi') {
    return `/vi${targetPath}`;
  }
  return targetPath;
}

export const FnbSuiteHubPage: React.FC<{ initialTool?: FnbToolKey }> = ({
  initialTool = 'par_reorder',
}) => {
  const [activeTool, setActiveTool] = useState<FnbToolKey>(initialTool);
  const [activeGroup, setActiveGroup] = useState<ToolGroup>('Tất cả');
  const [expandedGrid, setExpandedGrid] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setActiveTool(initialTool);
  }, [initialTool]);

  const currentMeta = FNB_TOOLS.find((t) => t.key === activeTool) ?? FNB_TOOLS[0];
  const visibleTools =
    activeGroup === 'Tất cả' ? FNB_TOOLS : FNB_TOOLS.filter((t) => t.group === activeGroup);

  const handleSelectTool = (tool: FnbToolMeta) => {
    setActiveTool(tool.key);
    setExpandedGrid(false);
    const nextPath = buildLocalizedPath(location.pathname, tool.path);
    if (location.pathname !== nextPath) {
      navigate(nextPath);
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* Compact Unified F&B Suite Header (hidden when printing sheets/standees) */}
      <section className="print:hidden rounded-2xl bg-[#003D1F] text-[#F8F5EF] border border-[#C6A667]/30 overflow-hidden shadow-lg">
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-white/10">
          <div className="space-y-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
              <span className="h-3.5 w-px bg-[#C6A667]/35" />
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#E6CB8A]">
                <img
                  src="/favicon.svg"
                  alt="ROAR Coffee"
                  className="w-3.5 h-3.5 rounded-sm object-contain"
                />
                ROAR F&amp;B Toolkit · 22 Công Cụ Quán
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-serif font-bold tracking-tight text-white leading-snug">
              {currentMeta.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to={buildLocalizedPath(location.pathname, '/tao-menu-quan')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#112419] text-xs font-bold hover:bg-[#D6B97D] transition-colors"
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              Menu &amp; QR Bàn
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to={buildLocalizedPath(location.pathname, '/tien-ich-ca-phe')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-white text-xs font-semibold border border-white/15 hover:bg-white/15 transition-colors"
            >
              <Coffee className="w-3.5 h-3.5 text-[#E6CB8A]" />
              Tiện Ích User
            </Link>
            <Link
              to={buildLocalizedPath(location.pathname, '/cho-quan')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-white text-xs font-semibold border border-white/15 hover:bg-white/15 transition-colors"
            >
              <QrCode className="w-3.5 h-3.5 text-[#E6CB8A]" />
              Cổng Chủ Quán
            </Link>
          </div>
        </div>

        {/* Compact Group Filter + Sleek Single-Row Tool Strip (Expandable to Dense Grid) */}
        <div className="px-3 py-2.5 sm:px-4 sm:py-3 bg-[#002E17]/75 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(['Tất cả', 'Vận hành', 'Tăng trưởng', 'Tài chính', 'Chất lượng Bar'] as ToolGroup[]).map((grp) => {
                const count = grp === 'Tất cả' ? FNB_TOOLS.length : FNB_TOOLS.filter((t) => t.group === grp).length;
                return (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setActiveGroup(grp)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      activeGroup === grp
                        ? 'bg-[#C6A667] text-[#112419]'
                        : 'bg-white/8 text-[#D6E4DC] hover:bg-white/15'
                    }`}
                  >
                    {grp} ({count})
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setExpandedGrid((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-[11px] font-semibold text-[#E6CB8A] border border-white/10 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LayoutGrid className="w-3 h-3" />
              {expandedGrid ? 'Thu gọn 1 hàng' : `Mở lưới (${visibleTools.length})`}
              {expandedGrid ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {!expandedGrid ? (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {visibleTools.map((tool) => {
                const Icon = tool.icon;
                const isActive = tool.key === activeTool;
                return (
                  <button
                    key={tool.key}
                    type="button"
                    onClick={() => handleSelectTool(tool)}
                    className={`shrink-0 px-2.5 py-1.5 rounded-lg border transition-all inline-flex items-center gap-1.5 text-[11.5px] font-semibold cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#F8F5EF] text-[#003D1F] border-[#C6A667] shadow-xs font-bold'
                        : 'bg-white/6 text-[#E4EFE8] border-white/10 hover:bg-white/12 hover:border-[#C6A667]/40'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-[#00552B]' : 'text-[#C6A667]'
                      }`}
                    />
                    <span>{tool.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-1.5">
              {visibleTools.map((tool) => {
                const Icon = tool.icon;
                const isActive = tool.key === activeTool;
                return (
                  <button
                    key={tool.key}
                    type="button"
                    onClick={() => handleSelectTool(tool)}
                    className={`text-left px-2.5 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer ${
                      isActive
                        ? 'bg-[#F8F5EF] text-[#003D1F] border-[#C6A667] shadow-xs font-bold'
                        : 'bg-white/5 text-[#E4EFE8] border-white/10 hover:bg-white/12 hover:border-[#C6A667]/40'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-[#00552B]' : 'text-[#C6A667]'
                      }`}
                    />
                    <span className="text-[11px] font-semibold truncate">{tool.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Active Tool Context + Community & Pin Bridge Bar (hidden on print) */}
      <CommunityUtilityBridgeBar
        utilityLabel={currentMeta.shortLabel}
        defaultShareCaption={`Đang tối ưu vận hành quầy bar bằng "${currentMeta.shortLabel}" trong Bộ 22 Công Cụ Quán F&B của ROAR COFFEE! ☕🏪`}
        defaultBrewMethod="Espresso"
        communityLinks={[
          { label: 'Phòng Thử Nếm', path: '/phong-thu-nem' },
          { label: 'Thi Công Thức', path: '/cong-thuc' },
          { label: 'Hỏi Chuyên Gia', path: '/hoi-dap-roaster' },
          { label: 'Sự Kiện & Vé QR', path: '/su-kien-roar' },
        ]}
      />

      {/* Active Tool Panel */}
      <div>
        {activeTool === 'par_reorder' && <ParLevelReorderPlanner />}
        {activeTool === 'shift_checklist' && <ShiftChecklistInventoryTool />}
        {activeTool === 'staff_payroll' && <StaffShiftPayrollTool />}
        {activeTool === 'app_pricing' && <DeliveryAppPricingTool />}
        {activeTool === 'stamp_voucher' && <LoyaltyStampVoucherBuilder />}
        {activeTool === 'wifi_vietqr' && <WifiVietQrStandeeBuilder />}
        {activeTool === 'espresso_dialin' && <DailyDialInLogTool />}
        {activeTool === 'capex_payback' && <CafeCapexPaybackPlanner />}
        {activeTool === 'menu_engineering' && <MenuEngineeringMatrixTool />}
        {activeTool === 'fifo_labels' && <FifoShelfLifeLabelTool />}
        {activeTool === 'promo_simulator' && <PromoHappyHourSimulatorTool />}
        {activeTool === 'waste_log' && <WasteShrinkageLogTool />}
        {activeTool === 'review_standee' && <GoogleReviewFeedbackStandeeTool />}
        {activeTool === 'mini_pnl' && <MiniCafePnlTool />}
        {activeTool === 'mini_pos' && <MiniBarPosTool />}
        {activeTool === 'cash_drawer' && <CashDrawerReconcileTool />}
        {activeTool === 'batch_scaler' && <BatchRecipeScalerTool />}
        {activeTool === 'pin_clock' && <BaristaPinClockTool />}
        {activeTool === 'kds_bar' && <MiniKdsBarQueueTool />}
        {activeTool === 'supplier_payables' && <SupplierPayablesTool />}
        {activeTool === 'barista_quiz' && <BaristaOnboardingQuizTool />}
        {activeTool === 'utility_cost' && <UtilityEquipmentCostTool />}
      </div>
    </div>
  );
};

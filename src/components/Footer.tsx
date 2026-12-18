import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  CalendarDays,
  ChevronDown,
  Lock,
  Users,
} from 'lucide-react';
import { AdaptiveLogo } from './AdaptiveLogo';
import { PWAInstallButton } from './PWAInstallPrompt';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { recordAndFetchSiteTraffic } from '../lib/productionTrafficAnalytics';
import { hardRefreshToHome } from '../lib/hardRefreshHome';
import { SEO_LANDING_HUBS } from '../lib/seoLandingCatalog';

interface VisitStatsState {
  onlineNow: number;
  todayVisits: number;
  totalVisits: number;
}

interface FooterLinkItem {
  to: string;
  labelVi: string;
  labelEn: string;
  highlight?: boolean;
  rawPath?: boolean;
}

interface FooterSubGroup {
  id: string;
  titleVi: string;
  titleEn: string;
  links: FooterLinkItem[];
}

interface FooterTopGroup {
  id: string;
  titleVi: string;
  titleEn: string;
  adminOnly?: boolean;
  subGroups: FooterSubGroup[];
}

const VISITOR_SESSION_STORAGE_KEY = 'roar_visitor_session_id';

function getOrCreateVisitorSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(VISITOR_SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(VISITOR_SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

const FOOTER_DIRECTORY: FooterTopGroup[] = [
  {
    id: 'products',
    titleVi: 'Sản phẩm',
    titleEn: 'Products',
    subGroups: [
      {
        id: 'products-roasted',
        titleVi: 'Cà phê rang & Đặc sản',
        titleEn: 'Roasted & Specialty',
        links: [
          { to: '/coffee/roasted', labelVi: 'Cà phê rang xay', labelEn: 'Roasted Coffee' },
          { to: '/product/robusta-house-blend', labelVi: 'Robusta House Blend', labelEn: 'Robusta House Blend' },
          { to: '/product/arabica-selection', labelVi: 'Arabica Selection', labelEn: 'Arabica Selection' },
          { to: '/product/roar-espresso', labelVi: 'ROAR Espresso', labelEn: 'ROAR Espresso' },
          { to: '/product/roar-espresso-gold', labelVi: 'ROAR Espresso Gold', labelEn: 'ROAR Espresso Gold' },
          { to: '/signature-reserve', labelVi: 'Signature Reserve', labelEn: 'Signature Reserve' },
          { to: '/coffee/roasted-beans', labelVi: 'Cà phê Hạt rang (Theo kg)', labelEn: 'Roasted Beans (By kg)', highlight: true },
        ],
      },
      {
        id: 'products-green-gift',
        titleVi: 'Nhân xanh, Tiện lợi & Quà tặng',
        titleEn: 'Green Beans, Instant & Gifts',
        links: [
          { to: '/coffee/green-coffee', labelVi: 'Cà phê nhân xanh', labelEn: 'Green Coffee Beans' },
          { to: '/coffee/green-beans', labelVi: 'Ma trận Nhân xanh (27 SKU)', labelEn: '27-SKU Green Matrix' },
          { to: '/coffee/ca-phe-phin-giay', labelVi: 'Cà phê phin giấy', labelEn: 'Drip Bag Coffee' },
          { to: '/coffee/instant', labelVi: 'Cà phê hòa tan', labelEn: 'Instant Coffee' },
          { to: '/coffee/pepper', labelVi: 'Tiêu Tây Nguyên', labelEn: 'Highland Pepper' },
          { to: '/coffee/gift-vouchers', labelVi: 'Thẻ Quà Tặng Gift Voucher', labelEn: 'ROAR Gift Vouchers' },
        ],
      },
    ],
  },
  {
    id: 'discover',
    titleVi: 'Khám phá & Lab',
    titleEn: 'Discover & Lab',
    subGroups: [
      {
        id: 'discover-brand',
        titleVi: 'Thương hiệu & Vùng nguyên liệu',
        titleEn: 'Brand & Origins',
        links: [
          { to: '/about', labelVi: 'Về ROAR COFFEE', labelEn: 'About ROAR COFFEE' },
          { to: '/personalities', labelVi: '8 Linh Vật Bản Sắc', labelEn: 'Eight Brand Personalities' },
          { to: '/origins', labelVi: 'Vùng Nguyên Liệu', labelEn: 'Coffee Origins Map' },
          { to: '/farm-to-cup', labelVi: 'Từ Nông Trại Đến Tách', labelEn: 'From Farm to Cup' },
          { to: '/journal', labelVi: 'Tạp chí cà phê', labelEn: 'Coffee Journal' },
          { to: '/gia-thi-truong', labelVi: 'Giá thị trường', labelEn: 'Market Prices', highlight: true },
        ],
      },
      {
        id: 'discover-brew-play',
        titleVi: 'Pha chế, Tương tác & Ưu đãi',
        titleEn: 'Brewing, Interactive & Perks',
        links: [
          { to: '/giai-phap', labelVi: '9 Chuyên Trang Chọn Cà Phê Theo Gu', labelEn: '9 Curated Coffee Solution Hubs', highlight: true },
          { to: '/mua-ngay', labelVi: 'Mua Nhanh 30 Giây (Deal Hot)', labelEn: '30-Sec Quick Buy Deals', highlight: true },
          { to: '/so-sanh-chi-phi-1-ly', labelVi: 'Tính Tiền Tiết Kiệm Cà Phê 1 Năm', labelEn: '1-Year Coffee Savings Calculator', highlight: true },
          { to: '/mo-khoa-qua-nhom', labelVi: 'Mời 2 Bạn Mở Khóa 50K / Phin 0₫', labelEn: 'Invite 2 Friends · Unlock 50K Gift', highlight: true },
          { to: '/tim-gu-ca-phe', labelVi: 'Trắc Nghiệm Gu Cà Phê (30s)', labelEn: '30s Coffee Taste Quiz' },
          { to: '/tinh-calo-ly-ca-phe', labelVi: 'Tính Calo Ly Cà Phê Eat-Clean', labelEn: 'Coffee Calorie Calculator' },
          { to: '/soi-nhan-ca-phe-sach', labelVi: 'Soi Nhãn Cà Phê Sạch vs Tẩm', labelEn: 'Pure vs Adulterated Coffee Scanner' },
          { to: '/tools', labelVi: 'Trung tâm Tiện ích theo vai trò', labelEn: 'Role-Based Tools Directory' },
          { to: '/brewing', labelVi: 'Hướng dẫn pha chế', labelEn: 'Brewing Guide' },
          { to: '/brewing-handbook', labelVi: 'Cẩm nang pha chế (15 bài)', labelEn: 'Brewing Handbook (15 Guides)' },
          { to: '/coffee-lab', labelVi: 'Coffee Lab · Tìm Gu & Phối Trộn', labelEn: 'Coffee Lab · Taste & Blend' },
          { to: '/dau-gia', labelVi: 'Đấu Giá Live ROAR', labelEn: 'ROAR Live Auction' },
          { to: '/promotions', labelVi: 'Ưu đãi & Khuyến mãi', labelEn: 'Promotions & Vouchers' },
          { to: '/play', labelVi: 'ROAR Play & Win (Nhận Quà)', labelEn: 'ROAR Play & Win (Gifts)' },
        ],
      },
    ],
  },
  {
    id: 'partners',
    titleVi: 'Đối tác & Tiện ích Quán',
    titleEn: 'Partners & Cafe Tools',
    subGroups: [
      {
        id: 'partners-b2b',
        titleVi: 'Đại lý, B2B & Gia công OEM',
        titleEn: 'Distributors, B2B & OEM',
        links: [
          { to: '/bao-gia-si', labelVi: 'Bảng Giá Sỉ Quán & Dự Toán Lợi Nhuận', labelEn: 'Wholesale Price List & Profit Calc', highlight: true },
          { to: '/tuyen-koc-ctv', labelVi: 'Tuyển KOC / CTV Vốn 0₫ (Hoa hồng 12%)', labelEn: 'KOC & Affiliate Program (Up to 12%)', highlight: true },
          { to: '/dai-ly', labelVi: 'Đăng ký Đại lý Phân phối', labelEn: 'Become a Distributor', highlight: true },
          { to: '/cong-dai-ly', labelVi: 'Cổng Đại Lý & Bảng Giá Sỉ', labelEn: 'Distributor Self-Service Portal' },
          { to: '/partners', labelVi: 'Bán sỉ & HORECA', labelEn: 'Wholesale & HORECA' },
          { to: '/oem-export', labelVi: 'Gia công OEM & Xuất khẩu', labelEn: 'OEM / Private Label / Export' },
          { to: '/oem-studio', labelVi: 'Studio Thiết Kế Bao Bì OEM', labelEn: 'OEM Bag Mockup Studio', highlight: true },
          { to: '/dai-su', labelVi: 'Đại Sứ ROAR (Hoa hồng 8%)', labelEn: 'ROAR Ambassador (8% Comm.)' },
          { to: '/mau-thu-b2b', labelVi: 'Đăng Ký Bộ Mẫu Thử Cho Quán', labelEn: 'Request B2B Roast Sample Kit', highlight: true },
          { to: '/dat-lich-thu-nem', labelVi: 'Đặt Lịch Cupping & Tham Quan Xưởng', labelEn: 'Book Cupping & Roastery Tour' },
        ],
      },
      {
        id: 'partners-cafe-tools',
        titleVi: 'Tiện ích Quán, Chuẩn SCA & ESG',
        titleEn: 'Cafe Utilities, SCA & ESG',
        links: [
          { to: '/sop-barista', labelVi: 'Bộ Công Thức Quán & Tính Cost Ly', labelEn: 'Barista SOP & Cup Costing' },
          { to: '/cupping-lab', labelVi: 'SCA Cupping & Đường Cong Rang', labelEn: 'SCA Cupping & Roast Curve Lab' },
          { to: '/nuoc-pha-che', labelVi: 'Phân Tích Nước Pha Chế SCA', labelEn: 'Brew Water Chemistry Lab' },
          { to: '/bao-tri-may-pha', labelVi: 'Sổ Bảo Trì Máy Pha & Lọc Nước', labelEn: 'Equipment Maintenance Hub' },
          { to: '/tao-menu-quan', labelVi: 'Tạo Menu Quán & QR Đặt Bàn', labelEn: 'Cafe Menu & Table QR Builder' },
          { to: '/chung-thu-coa', labelVi: 'Chứng Thư Chất Lượng Số (COA)', labelEn: 'Digital COA & Traceability' },
          { to: '/chung-nhan-esg', labelVi: 'Chứng Nhận ESG & Dấu Chân Carbon', labelEn: 'ESG & Carbon Impact Ledger' },
        ],
      },
    ],
  },
  {
    id: 'support',
    titleVi: 'Hỗ trợ & Chính sách',
    titleEn: 'Support & Policies',
    subGroups: [
      {
        id: 'support-account',
        titleVi: 'Tài khoản & Đơn hàng',
        titleEn: 'Account & Orders',
        links: [
          { to: '/account', labelVi: 'Thành viên ROAR COFFEE', labelEn: 'ROAR COFFEE Members' },
          { to: '/orders/track', labelVi: 'Tra cứu đơn hàng', labelEn: 'Track Order' },
          { to: '/ho-tro-don-hang', labelVi: 'Hỗ Trợ Đơn Hàng & Đổi Trả (RMA)', labelEn: 'Order Support & RMA Center' },
          { to: '/cong-no-b2b', labelVi: 'Công Nợ & Hóa Đơn VAT B2B', labelEn: 'B2B Credit & VAT Portal' },
        ],
      },
      {
        id: 'support-legal',
        titleVi: 'Quy định & Bảo mật',
        titleEn: 'Terms & Privacy',
        links: [
          { to: '/shipping', labelVi: 'Giao hàng & Đổi trả', labelEn: 'Shipping & Returns' },
          { to: '/privacy', labelVi: 'Chính sách bảo mật', labelEn: 'Privacy Policy' },
          { to: '/terms', labelVi: 'Điều khoản sử dụng', labelEn: 'Terms & Conditions' },
          { to: '/contact', labelVi: 'Gửi liên hệ trực tiếp', labelEn: 'Contact Form' },
        ],
      },
    ],
  },
  {
    id: 'admin-ops',
    titleVi: 'Quản trị & Nội bộ',
    titleEn: 'Admin & Internal Ops',
    adminOnly: true,
    subGroups: [
      {
        id: 'admin-core',
        titleVi: 'Hệ thống CMS, Kho & Giao nhận',
        titleEn: 'CMS, Warehouse & Dispatch',
        links: [
          { to: '/erp', labelVi: 'ROAR ERP', labelEn: 'ROAR ERP', highlight: true, rawPath: true },
          { to: '/admin', labelVi: 'Bảng điều khiển Quản trị (CMS)', labelEn: 'Admin CMS Dashboard', highlight: true, rawPath: true },
          { to: '/admin?section=mini_pos', labelVi: 'Mini POS Quét Mã Tại Quầy', labelEn: 'Showroom Counter Mini POS', highlight: true, rawPath: true },
          { to: '/admin?section=ops_automation', labelVi: 'Đối Soát VietQR & Cảnh Báo Tự Động', labelEn: 'VietQR Auto-Reconcile & Alerts', rawPath: true },
          { to: '/hop-dong-khoa-gia', labelVi: 'Hợp Đồng Khóa Giá B2B', labelEn: 'B2B Price-Lock Contracts' },
          { to: '/giao-nhan-pod', labelVi: 'Điều Phối Giao Nhận & Ký POD', labelEn: 'Delivery Dispatch & Digital POD' },
          { to: '/cupping-lab', labelVi: 'Ghi Nhận QC Rang & Điểm SCA', labelEn: 'Roast QC & SCA Scoring' },
        ],
      },
      {
        id: 'admin-sales-tools',
        titleVi: 'Công cụ Kinh doanh & Truyền thông',
        titleEn: 'Sales Enablement & Utilities',
        links: [
          { to: '/bao-gia-dien-tu', labelVi: 'Tạo Báo Giá Ký Điện Tử (E-Sign)', labelEn: 'E-Sign Proposal Builder', highlight: true },
          { to: '/rut-gon-link', labelVi: 'Tiện Ích Rút Gọn Link (roarcoffee.vn/s)', labelEn: 'Short URL Manager (/s)' },
          { to: '/tai-lieu-doi-tac', labelVi: 'Kho Tài Liệu & POSM Đối Tác', labelEn: 'Partner Media Kit Vault' },
          { to: '/chung-nhan-esg', labelVi: 'Cấp Chứng Nhận ESG Doanh Nghiệp', labelEn: 'Issue Corporate ESG Certificate' },
        ],
      },
    ],
  },
];

export const Footer: React.FC = () => {
  const { lang, setLang, t, localePath } = useI18n();
  const { pathname } = useLocation();
  const { settings, showToast, apiFetch, user } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [visitStats, setVisitStats] = useState<VisitStatsState | null>(null);

  // Level-1 & Level-2 accordion state (all collapsed by default for a clean, compact footer)
  const [openLevel1, setOpenLevel1] = useState<Record<string, boolean>>({});
  const [openLevel2, setOpenLevel2] = useState<Record<string, boolean>>({});

  const isAdmin = user?.role === 'admin';

  const visibleGroups = useMemo(
    () => FOOTER_DIRECTORY.filter((group) => !group.adminOnly || isAdmin),
    [isAdmin]
  );

  // Collapse admin accordion entries automatically if user signs out of admin
  useEffect(() => {
    if (!isAdmin) {
      setOpenLevel1((prev) => {
        if (!prev['admin-ops']) return prev;
        const next = { ...prev };
        delete next['admin-ops'];
        return next;
      });
    }
  }, [isAdmin]);

  const toggleLevel1 = (groupId: string) => {
    setOpenLevel1((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const toggleLevel2 = (subId: string) => {
    setOpenLevel2((prev) => ({ ...prev, [subId]: !prev[subId] }));
  };

  const anyExpanded = Object.values(openLevel1).some(Boolean);

  const handleToggleAll = () => {
    if (anyExpanded) {
      setOpenLevel1({});
      setOpenLevel2({});
    } else {
      const nextL1: Record<string, boolean> = {};
      visibleGroups.forEach((g) => {
        nextL1[g.id] = true;
      });
      setOpenLevel1(nextL1);
    }
  };

  // Continue sending visitor analytics heartbeat in background so Admin analytics remain accurate
  useEffect(() => {
    let active = true;
    const sessionId = getOrCreateVisitorSessionId();

    const sendHeartbeat = async () => {
      try {
        const stats = await recordAndFetchSiteTraffic(apiFetch, sessionId, pathname || '/');
        if (active && typeof stats?.totalVisits === 'number') {
          setVisitStats({
            onlineNow: Math.max(1, stats.onlineNow),
            todayVisits: Math.max(1, stats.todayVisits),
            totalVisits: Math.max(1, stats.totalVisits),
          });
        }
      } catch {
        // Keep last known stats
      }
    };

    void sendHeartbeat();
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void sendHeartbeat();
    }, 35_000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [apiFetch, pathname]);

  const formatVisitCount = (val: number) =>
    new Intl.NumberFormat(lang === 'vi' ? 'vi-VN' : 'en-US').format(val);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), lang }),
      });
      if (res.ok) {
        setEmail('');
        showToast(t('Đã đăng ký nhận bản tin ROAR COFFEE.', 'Subscribed to ROAR COFFEE updates.'));
      } else {
        showToast(t('Vui lòng nhập địa chỉ email hợp lệ.', 'Please enter a valid email address.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#003D25] text-[#F8F5EF] pb-24 lg:pb-0">
      {/* Compact Brand + Newsletter + Contact Top Row */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 pb-5 border-b border-white/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Brand Summary */}
          <div className="lg:col-span-4 space-y-2">
            <a
              href={localePath('/')}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                void hardRefreshToHome(localePath('/'));
              }}
              aria-label="ROAR COFFEE®"
              className="inline-flex items-center cursor-pointer"
            >
              <AdaptiveLogo variant="auto" surface="dark" size="sm" />
            </a>
            <p className="text-[11px] tracking-[0.14em] uppercase text-[#C6A667] font-medium">
              {lang === 'vi'
                ? settings.tagline_vi || 'KHƠI BẢN LĨNH. ĐẬM CHẤT RIÊNG.'
                : settings.tagline_en || 'IGNITING COURAGE. DEFINING CHARACTER.'}
            </p>
            <p className="text-xs text-[#F8F5EF]/75 leading-relaxed max-w-sm">
              {t(
                'Thương hiệu cà phê Việt Nam kết nối bản sắc vùng nguyên liệu Tây Nguyên và quy chuẩn rang xay chuyên nghiệp.',
                'Vietnamese coffee brand uniting authentic highland origins and disciplined craft roasting.'
              )}
            </p>
          </div>

          {/* Newsletter */}
          <form onSubmit={handleSubscribe} className="lg:col-span-4 space-y-1.5">
            <label htmlFor="footer-newsletter" className="block text-[11px] font-medium text-[#C6A667]">
              {t('Đăng ký nhận bản tin & lô thu hoạch mới', 'Subscribe for Roast Releases & Harvest Notes')}
            </label>
            <div className="flex gap-1.5">
              <input
                id="footer-newsletter"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@domain.com"
                className="flex-1 min-w-0 bg-white/10 border border-white/20 rounded px-3 py-2 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-[#C6A667]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-[#C6A667] text-[#111111] text-xs font-semibold rounded hover:bg-[#d4b67a] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {t('Đăng ký', 'Join')}
              </button>
            </div>
          </form>

          {/* Compact Contact */}
          <div className="lg:col-span-4 lg:text-right space-y-1 text-xs text-[#F8F5EF]/80">
            <p className="text-[11px] font-semibold tracking-wider uppercase text-[#C6A667]">
              {t('Liên hệ nhanh', 'Direct Contact')}
            </p>
            <p className="truncate">
              {settings.contact_email || 'hello@roarcoffee.vn'}
              <span className="mx-1.5 text-white/30" aria-hidden="true">·</span>
              {settings.b2b_email || 'b2b@roarcoffee.vn'}
            </p>
            <p className="text-[11px] text-[#F8F5EF]/60">
              {lang === 'vi'
                ? settings.office_address_vi || 'TP. Hồ Chí Minh, Việt Nam'
                : settings.office_address_en || 'Ho Chi Minh City, Vietnam'}
            </p>
            <div className="pt-1 flex flex-wrap lg:justify-end items-center gap-3 text-[11px] text-[#F8F5EF]/80">
              <Link to={localePath('/contact')} className="underline underline-offset-4 hover:text-white">
                {t('Gửi liên hệ', 'Contact Form')}
              </Link>
              <PWAInstallButton variant="footer" />
            </div>
          </div>
        </div>
      </div>

      {/* 2-Level Collapsible Site Directory (Compact by Default) */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 border-b border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 mb-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#F8F5EF]/70">
            <span className="font-semibold text-[#C6A667] tracking-wide">
              {t('Danh mục điều hướng nhanh', 'Quick Site Directory')}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="text-[#F8F5EF]/65">
              {isAdmin
                ? t('Chế độ Quản trị viên (bao gồm mục Nội bộ)', 'Administrator view (includes Internal Ops)')
                : t('Bấm từng mục để mở danh sách 2 cấp', 'Select any category to expand')}
            </span>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <Link
              to={localePath('/tools')}
              className="text-[11px] font-semibold text-[#C6A667] hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap"
            >
              {t('Trung tâm Tiện ích →', 'Tools Directory →')}
            </Link>
            <button
              type="button"
              onClick={handleToggleAll}
              className="text-[11px] text-[#C6A667] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {anyExpanded ? t('Thu gọn tất cả', 'Collapse all') : t('Mở nhóm cấp 1', 'Expand groups')}
            </button>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            visibleGroups.length >= 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
          } gap-2.5 items-start`}
        >
          {visibleGroups.map((group) => {
            const isL1Open = Boolean(openLevel1[group.id]);
            const totalLinks = group.subGroups.reduce((acc, s) => acc + s.links.length, 0);

            return (
              <div
                key={group.id}
                className={`rounded-md border transition-colors ${
                  group.adminOnly
                    ? 'border-[#C6A667]/40 bg-[#002D1B]/70'
                    : 'border-white/12 bg-white/[0.03]'
                }`}
              >
                {/* Level 1 Header */}
                <button
                  type="button"
                  onClick={() => toggleLevel1(group.id)}
                  aria-expanded={isL1Open}
                  className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-white/[0.05] transition-colors cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C6A667]"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    {group.adminOnly && (
                      <Lock className="w-3.5 h-3.5 text-[#C6A667] shrink-0" aria-hidden="true" />
                    )}
                    <span className="text-xs font-semibold text-[#F8F5EF] truncate">
                      {t(group.titleVi, group.titleEn)}
                    </span>
                    <span className="text-[11px] text-[#F8F5EF]/45 tabular-nums shrink-0">
                      ({totalLinks})
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#C6A667] shrink-0 transition-transform duration-150 ${
                      isL1Open ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {/* Level 2 Sub-Groups (Hidden until Level 1 opens) */}
                {isL1Open && (
                  <div className="px-2 pb-2.5 pt-1.5 space-y-1.5 border-t border-white/10">
                    {group.subGroups.map((sub) => {
                      const isL2Open = Boolean(openLevel2[sub.id]);
                      return (
                        <div key={sub.id} className="rounded border border-white/8 bg-black/15">
                          <button
                            type="button"
                            onClick={() => toggleLevel2(sub.id)}
                            aria-expanded={isL2Open}
                            className="w-full min-h-[40px] px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.05] transition-colors cursor-pointer rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C6A667]"
                          >
                            <span className="text-[11.5px] font-medium text-[#C6A667] leading-snug">
                              {t(sub.titleVi, sub.titleEn)}
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-[#F8F5EF]/60 shrink-0 transition-transform duration-150 ${
                                isL2Open ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>

                          {/* Level 2 Links (Hidden until Level 2 opens) */}
                          {isL2Open && (
                            <ul className="px-3 pb-2.5 pt-1.5 space-y-2 border-t border-white/10 text-xs text-[#F8F5EF]/80">
                              {sub.links.map((item) => (
                                <li key={`${sub.id}-${item.to}`}>
                                  <Link
                                    to={item.rawPath ? item.to : localePath(item.to)}
                                    className={`block py-1 leading-snug hover:text-white hover:underline underline-offset-2 transition-colors ${
                                      item.highlight ? 'text-[#C6A667] font-medium' : ''
                                    }`}
                                  >
                                    {t(item.labelVi, item.labelEn)}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Always-Crawlable Sitewide SEO Hub & Viral Tools Link Matrix */}
      <nav
        aria-label={t('Chuyên trang chọn cà phê và công cụ tiện ích', 'Coffee solution hubs and viral tools')}
        className="border-b border-white/10 bg-[#00331E]/60"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5 text-[11px] leading-relaxed">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C6A667] shrink-0">
              {t('Tìm kiếm phổ biến:', 'Popular Searches:')}
            </span>
            <Link
              to={localePath('/giai-phap')}
              className="text-[#F3D79B] font-semibold hover:text-white hover:underline underline-offset-2 transition-colors"
            >
              {t('Tất cả 9 Chuyên trang Gu Cà Phê', 'All 9 Coffee Solution Hubs')}
            </Link>
            {SEO_LANDING_HUBS.map((hub) => (
              <React.Fragment key={hub.slug}>
                <span className="text-white/25" aria-hidden="true">·</span>
                <Link
                  to={localePath(hub.directPath)}
                  className="text-[#F8F5EF]/80 hover:text-white hover:underline underline-offset-2 transition-colors"
                >
                  {t(hub.keywordTagVi, hub.keywordTagEn)}
                </Link>
              </React.Fragment>
            ))}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5 text-[11px] leading-relaxed pt-2 border-t border-white/8">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C6A667] shrink-0">
              {t('Công cụ & Ưu đãi Viral:', 'Viral Tools & Deals:')}
            </span>
            {[
              { to: '/dung-thu-99k', vi: 'Dùng thử rang mộc 99K', en: '99K Pure-Roast Trial', gold: true },
              { to: '/mua-ngay', vi: 'Mua nhanh 30s (-15%)', en: '30s Quick Buy (-15%)', gold: true },
              { to: '/so-sanh-chi-phi-1-ly', vi: 'Tính tiền cà phê 1 năm', en: '1-Year Coffee Savings' },
              { to: '/mo-khoa-qua-nhom', vi: 'Mời 2 bạn mở khóa 50K', en: 'Invite 2 Friends · 50K Gift' },
              { to: '/tim-gu-ca-phe', vi: 'Trắc nghiệm Gu Cà Phê 30s', en: '30s Taste Quiz' },
              { to: '/tinh-calo-ly-ca-phe', vi: 'Tính Calo Eat-Clean', en: 'Coffee Calorie Calc' },
              { to: '/soi-nhan-ca-phe-sach', vi: 'Soi nhãn Cà phê Sạch', en: 'Pure Coffee Scanner' },
              { to: '/thu-thach-7-ngay', vi: 'Thử thách 7 Ngày Rang Mộc', en: '7-Day Pure Roast Challenge' },
              { to: '/anh-danh-gia', vi: 'Ảnh đánh giá khách thật (4.9★)', en: 'Verified Photo Reviews (4.9★)' },
              { to: '/nhac-het-hat', vi: 'Nhắc hết hạt & Mua lại 3s', en: '3s Smart Restock (-5%)' },
              { to: '/tra-cuu-don-hang', vi: 'Tra cứu đơn & Mua lại (-5%)', en: 'Track Order & 3s Reorder' },
              { to: '/qua-tang', vi: 'Thiệp sáng 0₫ tặng mã -10%', en: 'Free Morning E-Card (-10%)' },
              { to: '/bao-gia-si', vi: 'Bảng giá sỉ quán (5 bậc kg)', en: 'Cafe Wholesale Price List', gold: true },
              { to: '/tuyen-koc-ctv', vi: 'Tuyển KOC / CTV vốn 0₫', en: 'KOC & Affiliate Program' },
            ].map((item, idx) => (
              <React.Fragment key={item.to}>
                {idx > 0 && <span className="text-white/25" aria-hidden="true">·</span>}
                <Link
                  to={localePath(item.to)}
                  className={
                    item.gold
                      ? 'text-[#F3D79B] font-semibold hover:text-white hover:underline underline-offset-2 transition-colors'
                      : 'text-[#F8F5EF]/80 hover:text-white hover:underline underline-offset-2 transition-colors'
                  }
                >
                  {t(item.vi, item.en)}
                </Link>
              </React.Fragment>
            ))}
          </div>
        </div>
      </nav>

      {/* Admin-Only Live Website Traffic Bar (Hidden from standard users & guests) */}
      {isAdmin && (
        <div className="border-b border-white/10 bg-[#002D1B]/65">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#F8F5EF]/80">
            <div className="flex items-center gap-2 font-medium text-[#C6A667]">
              <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('Thống kê truy cập website (Chỉ Admin)', 'Website Traffic Statistics (Admin Only)')}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 tabular-nums">
              <div className="inline-flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="text-[#F8F5EF]/65">{t('Đang online:', 'Online now:')}</span>
                <strong className="text-white font-semibold">
                  {visitStats ? formatVisitCount(visitStats.onlineNow) : '1'}
                </strong>
              </div>

              <div className="inline-flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-[#C6A667]/85 shrink-0" aria-hidden="true" />
                <span className="text-[#F8F5EF]/65">{t('Hôm nay:', 'Today:')}</span>
                <strong className="text-white font-semibold">
                  {visitStats ? formatVisitCount(visitStats.todayVisits) : '—'}
                </strong>
              </div>

              <div className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#C6A667]/85 shrink-0" aria-hidden="true" />
                <span className="text-[#F8F5EF]/65">{t('Tổng lượt truy cập:', 'Total visits:')}</span>
                <strong className="text-white font-semibold">
                  {visitStats ? formatVisitCount(visitStats.totalVisits) : '—'}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Legal + Social Media Icons + Language (+ Admin-Only CMS link) */}
      {(() => {
        const safeHttpUrl = (raw: string | undefined, fallback: string) => {
          const v = String(raw || '').trim();
          return /^https?:\/\//i.test(v) ? v : fallback;
        };
        const zaloDigits =
          String(settings.zalo_phone || settings.hotline || '0904313192').replace(/\D/g, '') || '0904313192';
        const socialLinks = [
          {
            key: 'facebook',
            name: 'Facebook',
            enabled: settings.social_facebook_enabled !== '0',
            href: safeHttpUrl(settings.facebook_url, 'https://www.facebook.com/RoArCoffee.vn'),
            icon: (
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2V10H7.6v3h2.7v8h3.2z" />
              </svg>
            ),
          },
          {
            key: 'instagram',
            name: 'Instagram',
            enabled: settings.social_instagram_enabled !== '0',
            href: safeHttpUrl(settings.instagram_url, 'https://www.instagram.com/roarcoffee.vn'),
            icon: (
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 fill-none stroke-current"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="0.9" className="fill-current stroke-none" />
              </svg>
            ),
          },
          {
            key: 'tiktok',
            name: 'TikTok',
            enabled: settings.social_tiktok_enabled !== '0',
            href: safeHttpUrl(settings.tiktok_url, 'https://www.tiktok.com/@roarcoffee.vn'),
            icon: (
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                <path d="M16.6 5.8A4.4 4.4 0 0 0 19.5 7v2.9a7.3 7.3 0 0 1-3-.7v5.5a5.3 5.3 0 1 1-4.6-5.2v2.9a2.4 2.4 0 1 0 1.7 2.3V3h3a4.4 4.4 0 0 0 0 2.8z" />
              </svg>
            ),
          },
          {
            key: 'youtube',
            name: 'YouTube',
            enabled: settings.social_youtube_enabled !== '0',
            href: safeHttpUrl(settings.youtube_url, 'https://www.youtube.com/@RoArCoffeeShorts'),
            icon: (
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.2 28.4 28.4 0 0 0 2 12a28.4 28.4 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28.4 28.4 0 0 0 22 12a28.4 28.4 0 0 0-.4-4.8zM10 15.1V8.9l5.2 3.1L10 15.1z" />
              </svg>
            ),
          },
          {
            key: 'zalo',
            name: 'Zalo',
            enabled: settings.social_zalo_enabled !== '0',
            href: safeHttpUrl(settings.zalo_url, `https://zalo.me/${zaloDigits}`),
            icon: (
              <span className="text-[10px] font-bold tracking-tight leading-none" aria-hidden="true">
                Zalo
              </span>
            ),
          },
        ].filter((item) => item.enabled);

        return (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 sm:pr-20 lg:pr-24 pt-3 pb-6 lg:pb-4 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-[#F8F5EF]/60">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2 gap-y-1 text-center md:text-left">
              <span>
                © {new Date().getFullYear()} ROAR COFFEE®. {t('Bảo lưu mọi quyền.', 'All rights reserved.')}
              </span>
              <span className="opacity-30" aria-hidden="true">·</span>
              <span
                className="font-mono text-[11px] text-[#C6A667]/90 tracking-wide"
                title={t(
                  `Phiên bản v${__APP_VERSION__} (Build ${__APP_BUILD_DATE__})`,
                  `Version v${__APP_VERSION__} (Build ${__APP_BUILD_DATE__})`
                )}
              >
                v{__APP_VERSION__}
              </span>
            </div>

            {/* Social Media Icons */}
            {socialLinks.length > 0 && (
              <div
                className="flex items-center gap-2.5"
                aria-label={t('Kênh mạng xã hội ROAR COFFEE', 'ROAR COFFEE Social Channels')}
              >
                {socialLinks.map((item) => (
                  <a
                    key={item.key}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`ROAR COFFEE ${item.name}`}
                    title={item.name}
                    className="w-10 h-10 sm:w-8 sm:h-8 rounded-full border border-white/15 bg-white/5 text-[#F8F5EF]/80 hover:bg-[#C6A667] hover:text-[#111111] hover:border-[#C6A667] transition-colors flex items-center justify-center"
                  >
                    {item.icon}
                  </a>
                ))}
              </div>
            )}

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLang('vi')}
                  className={`cursor-pointer ${lang === 'vi' ? 'text-white font-semibold' : 'hover:text-white'}`}
                >
                  Tiếng Việt
                </button>
                <span>/</span>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`cursor-pointer ${lang === 'en' ? 'text-white font-semibold' : 'hover:text-white'}`}
                >
                  English
                </button>
              </div>

              <span className="opacity-30">|</span>
              <Link
                to="/erp"
                className="inline-flex items-center gap-1 text-[11px] tracking-wide text-[#C6A667] hover:text-white transition-colors"
              >
                <Lock className="w-3 h-3" aria-hidden="true" />
                {t('ROAR ERP', 'ROAR ERP')}
              </Link>

              {isAdmin && (
                <>
                  <span className="opacity-30">|</span>
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1 text-[11px] tracking-wide text-[#C6A667] hover:text-white transition-colors"
                  >
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    {t('Quản trị Website (CMS)', 'CMS Admin')}
                  </Link>
                </>
              )}
            </div>
          </div>
        );
      })()}
    </footer>
  );
};

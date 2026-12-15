import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Check,
  Copy,
  Megaphone,
  Package,
  ShoppingCart,
  Sun,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

interface AdminExecutiveMorningBriefProps {
  orders: any[];
  products: any[];
  inquiries: any[];
  customers: any[];
  promotions: any[];
  onNavigate: (section: any) => void;
  showToast: (msg: string) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')}₫`;

function parseDateMs(raw: any): number {
  if (!raw) return 0;
  if (typeof raw === 'number') return raw > 1e12 ? raw : raw * 1000;
  if (typeof raw === 'object' && typeof raw.seconds === 'number') return raw.seconds * 1000;
  const parsed = Date.parse(String(raw));
  return Number.isFinite(parsed) ? parsed : 0;
}

export const AdminExecutiveMorningBrief: React.FC<AdminExecutiveMorningBriefProps> = ({
  orders,
  products,
  inquiries,
  customers,
  promotions,
  onNavigate,
  showToast,
}) => {
  const { t, lang } = useI18n();
  const [copied, setCopied] = useState(false);

  const metrics = useMemo(() => {
    const now = Date.now();
    const ms24h = 24 * 60 * 60 * 1000;
    const ms7d = 7 * ms24h;

    let pendingOrders = 0;
    let rev24h = 0;
    let revPrev24h = 0;
    let rev7d = 0;
    let orders24h = 0;

    for (const o of orders || []) {
      const st = String(o?.order_status || o?.status || '').toLowerCase();
      const isCancelled = st.includes('cancel') || st.includes('hủy') || st.includes('huy');
      if (st === 'pending' || st === 'new' || st === 'chờ xác nhận') {
        pendingOrders += 1;
      }
      if (isCancelled) continue;

      const amount = Number(o?.total_vnd ?? o?.total_amount_vnd ?? o?.total ?? 0) || 0;
      const ts = parseDateMs(o?.created_at || o?.createdAt || o?.order_date);
      const age = ts > 0 ? now - ts : Number.POSITIVE_INFINITY;

      if (age <= ms24h) {
        rev24h += amount;
        orders24h += 1;
      } else if (age <= ms24h * 2) {
        revPrev24h += amount;
      }
      if (age <= ms7d) {
        rev7d += amount;
      }
    }

    const revDeltaPct =
      revPrev24h > 0
        ? Math.round(((rev24h - revPrev24h) / revPrev24h) * 100)
        : rev24h > 0
        ? 100
        : 0;

    const newB2bLeads = (inquiries || []).filter((inq) => {
      const st = String(inq?.status || 'new').toLowerCase();
      return st === 'new' || st === 'pending' || st === 'unquoted';
    }).length;

    let lowStockCount = 0;
    let inactiveSkuCount = 0;
    for (const p of products || []) {
      const st = String(p?.status || 'active').toLowerCase();
      if (st === 'inactive' || st === 'archived' || st === 'out_of_stock') {
        inactiveSkuCount += 1;
      }
      const stockVal = p?.stock_qty ?? p?.stock ?? p?.inventory_qty;
      if (typeof stockVal === 'number' && stockVal < 15) {
        lowStockCount += 1;
      }
    }

    const activePromos = (promotions || []).filter((pr) => {
      const activeFlag = pr?.is_active ?? pr?.active ?? true;
      return Boolean(activeFlag);
    }).length;

    const totalCustomers = (customers || []).length;

    return {
      pendingOrders,
      rev24h,
      revPrev24h,
      rev7d,
      orders24h,
      revDeltaPct,
      newB2bLeads,
      lowStockCount,
      inactiveSkuCount,
      activePromos,
      totalCustomers,
    };
  }, [orders, products, inquiries, customers, promotions]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return t('Bản Tin Điều Hành Buổi Sáng', 'Morning Executive Brief');
    if (hour < 18) return t('Bản Tin Điều Hành Buổi Chiều', 'Afternoon Executive Brief');
    return t('Bản Tin Tổng Kết Buổi Tối', 'Evening Operations Brief');
  }, [t]);

  const todayLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-US', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date());
    } catch {
      return new Date().toLocaleDateString();
    }
  }, [lang]);

  const handleCopyZaloReport = async () => {
    const lines = [
      `ROAR COFFEE — BÁO CÁO ĐIỀU HÀNH (${todayLabel})`,
      `• Đơn chờ xử lý ngay: ${metrics.pendingOrders} đơn`,
      `• Doanh thu 24h: ${fmtVnd(metrics.rev24h)} (${metrics.orders24h} đơn${
        metrics.revPrev24h > 0 ? ` | ${metrics.revDeltaPct >= 0 ? '+' : ''}${metrics.revDeltaPct}% so với hôm qua` : ''
      })`,
      `• Doanh thu 7 ngày gần nhất: ${fmtVnd(metrics.rev7d)}`,
      `• Lead B2B / Đại lý chưa báo giá: ${metrics.newB2bLeads} yêu cầu`,
      `• Cảnh báo kho SKU: ${metrics.lowStockCount} sắp hết (<15) | ${metrics.inactiveSkuCount} tạm ẩn`,
      `• Tổng thành viên: ${metrics.totalCustomers.toLocaleString('vi-VN')} | Khuyến mãi đang chạy: ${metrics.activePromos}`,
      `— Xuất tự động từ ROAR Admin CMS`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      showToast(t('Đã chép báo cáo điều hành — sẵn sàng dán vào nhóm Zalo!', 'Executive report copied — ready to paste into Zalo!'));
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      showToast(t('Không thể truy cập clipboard trên trình duyệt này.', 'Unable to access clipboard in this browser.'));
    }
  };

  return (
    <section className="rounded-2xl border border-[#00552B]/20 dark:border-[#2C4238] bg-gradient-to-br from-[#F4FAF6] via-white to-[#FFFBF2] dark:from-[#12221B] dark:via-[#16221D] dark:to-[#1C251F] p-4 sm:p-5 shadow-sm">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-[#2C4238]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00552B] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Sun className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 tracking-tight">
                {greeting}
              </h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-100/90 text-[#00552B] dark:bg-emerald-950/70 dark:text-emerald-300 capitalize">
                {todayLabel}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {t(
                'Ưu tiên xử lý nhanh trong 60 giây đầu ngày: đơn tồn, doanh thu 24h, lead B2B và tồn kho SKU.',
                '60-second daily priority radar: pending orders, 24h revenue, unquoted B2B leads, and SKU stock.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyZaloReport}
            className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied
              ? t('Đã chép báo cáo Zalo!', 'Copied Zalo Brief!')
              : t('Chép Báo Cáo Sáng Zalo', 'Copy Zalo Morning Brief')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('socialflow')}
            className="px-3 py-2 rounded-lg bg-white dark:bg-[#23362E] border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Megaphone className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            Social Flow
          </button>
        </div>
      </div>

      {/* 5 Live KPI Priority Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-4">
        {/* 1. Pending Orders */}
        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left group p-3.5 rounded-xl bg-white dark:bg-[#1B2B24] border border-slate-200/90 dark:border-[#2C4238] hover:border-[#00552B] transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('Đơn chờ xử lý', 'Pending Orders')}
            </span>
            <ShoppingCart className={`w-4 h-4 ${metrics.pendingOrders > 0 ? 'text-amber-600' : 'text-emerald-600'}`} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {metrics.pendingOrders}
            </span>
            <span className={`text-[11px] font-semibold ${metrics.pendingOrders > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
              {metrics.pendingOrders > 0 ? t('Cần duyệt ngay', 'Action needed') : t('Sạch đơn tồn', 'All clear')}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#00552B] dark:text-emerald-400 font-medium inline-flex items-center gap-0.5 group-hover:underline">
            {t('Mở quản lý đơn', 'Open orders')} <ArrowUpRight className="w-3 h-3" />
          </div>
        </button>

        {/* 2. 24h Revenue */}
        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className="text-left group p-3.5 rounded-xl bg-white dark:bg-[#1B2B24] border border-slate-200/90 dark:border-[#2C4238] hover:border-[#00552B] transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('Doanh thu 24h', '24h Revenue')}
            </span>
            <TrendingUp className="w-4 h-4 text-[#00552B] dark:text-emerald-400" />
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white truncate">
              {metrics.rev24h > 0 ? fmtVnd(metrics.rev24h) : fmtVnd(metrics.rev7d)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {metrics.rev24h > 0
                ? `${metrics.orders24h} ${t('đơn', 'orders')} · ${metrics.revDeltaPct >= 0 ? '+' : ''}${metrics.revDeltaPct}%`
                : t('Tổng 7 ngày gần nhất', 'Last 7 days total')}
            </div>
          </div>
        </button>

        {/* 3. Unquoted B2B Leads */}
        <button
          type="button"
          onClick={() => onNavigate('b2b')}
          className="text-left group p-3.5 rounded-xl bg-white dark:bg-[#1B2B24] border border-slate-200/90 dark:border-[#2C4238] hover:border-[#00552B] transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('Lead B2B mới', 'New B2B Leads')}
            </span>
            <Briefcase className={`w-4 h-4 ${metrics.newB2bLeads > 0 ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {metrics.newB2bLeads}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              / {(inquiries || []).length} {t('tổng', 'total')}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#00552B] dark:text-emerald-400 font-medium inline-flex items-center gap-0.5 group-hover:underline">
            {t('Lập báo giá B2B', 'Open B2B quotes')} <ArrowUpRight className="w-3 h-3" />
          </div>
        </button>

        {/* 4. Low Stock / Inactive SKUs */}
        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="text-left group p-3.5 rounded-xl bg-white dark:bg-[#1B2B24] border border-slate-200/90 dark:border-[#2C4238] hover:border-[#00552B] transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('Kho & SKU', 'Stock & SKUs')}
            </span>
            {metrics.lowStockCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-rose-500" />
            ) : (
              <Package className="w-4 h-4 text-emerald-600" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {metrics.lowStockCount}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('sắp hết (<15)', 'low (<15)')}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {(products || []).length} SKU · {metrics.inactiveSkuCount} {t('tạm ẩn', 'inactive')}
          </div>
        </button>

        {/* 5. Customers & Active Promos */}
        <button
          type="button"
          onClick={() => onNavigate('customers')}
          className="col-span-2 lg:col-span-1 text-left group p-3.5 rounded-xl bg-white dark:bg-[#1B2B24] border border-slate-200/90 dark:border-[#2C4238] hover:border-[#00552B] transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('Thành viên & KM', 'Members & Promos')}
            </span>
            <Users className="w-4 h-4 text-[#00552B] dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {metrics.totalCustomers}
            </span>
            <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
              {metrics.activePromos} {t('mã chạy', 'active promos')}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#00552B] dark:text-emerald-400 font-medium inline-flex items-center gap-0.5 group-hover:underline">
            {t('Xem phân khúc RFM', 'View RFM segments')} <ArrowUpRight className="w-3 h-3" />
          </div>
        </button>
      </div>
    </section>
  );
};

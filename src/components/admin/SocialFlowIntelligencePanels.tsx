import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Coffee,
  Copy,
  Flame,
  Heart,
  Image as ImageIcon,
  Package,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Wand2,
} from 'lucide-react';
import {
  getPlatformMeta,
  type SocialFlowPlatform,
  type SocialFlowPost,
  type SocialFlowPostStatus,
} from '../../lib/socialflowShared';

export interface SocialFlowUtmCampaignRow {
  utm_source: string;
  utm_campaign: string;
  promo_code: string;
  visits: number;
  orders_count: number;
  b2b_leads: number;
  revenue_vnd: number;
}

export interface SocialFlowUgcItem {
  id: string;
  source: 'review_5star' | 'community_post' | 'community_event';
  sourceLabel: string;
  author: string;
  title: string;
  quote: string;
  productName: string;
  rating?: number;
  hearts?: number;
  createdAt: string;
}

export interface SocialFlowInventoryAlert {
  id: string;
  kind: 'fresh_roast' | 'slow_mover' | 'bestseller';
  badge: string;
  productId?: number;
  productName: string;
  sku: string;
  inventory: number;
  priceVnd: number;
  reason: string;
  suggestedTopic: string;
  suggestedPromoCode: string;
}

export interface SocialFlowIntelligenceData {
  attribution: {
    totalVisits: number;
    totalOrders: number;
    totalB2bLeads: number;
    totalAttributedRevenueVnd: number;
    livePromoOrdersCount: number;
    livePromoOrdersRevenue: number;
    byCampaign: SocialFlowUtmCampaignRow[];
  };
  ugcItems: SocialFlowUgcItem[];
  inventoryAlerts: SocialFlowInventoryAlert[];
}

const POST_STATUS_BADGE: Record<SocialFlowPostStatus, { label: string; cls: string }> = {
  draft: { label: 'Nháp', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  pending_approval: { label: 'Chờ duyệt', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  scheduled: { label: 'Đã lên lịch', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300' },
  published: { label: 'Đã đăng', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
};

function formatVnd(amount: number): string {
  return `${Math.round(Number(amount || 0)).toLocaleString('vi-VN')}₫`;
}

// ============================================================================
// 1. TAB 1 PANEL: UTM ATTRIBUTION + FRESH ROAST & SLOW-MOVER INVENTORY RADAR
// ============================================================================
interface AttributionInventoryProps {
  intelligence: SocialFlowIntelligenceData | null;
  loading: boolean;
  onRefresh: () => void;
  onCopyText: (text: string, label: string) => void;
  onPromoteAlert: (alert: SocialFlowInventoryAlert, openBrandCard?: boolean) => void;
}

export const SocialFlowAttributionAndInventoryPanel: React.FC<AttributionInventoryProps> = ({
  intelligence,
  loading,
  onRefresh,
  onCopyText,
  onPromoteAlert,
}) => {
  const attribution = intelligence?.attribution;
  const inventoryAlerts = intelligence?.inventoryAlerts || [];

  const sampleUtmLink = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const topCode = inventoryAlerts[0]?.suggestedPromoCode || 'ROAR15';
    return `${origin}/shop?utm_source=facebook_page&utm_medium=socialflow&utm_campaign=roar_golden_hour&code=${encodeURIComponent(topCode)}`;
  }, [inventoryAlerts]);

  return (
    <div className="space-y-5">
      {/* A. UTM Attribution & Real Revenue Tracking */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              <BarChart3 className="w-3.5 h-3.5" />
              UTM Attribution · Đo doanh thu thật từ mạng xã hội
            </div>
            <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
              Hiệu quả chuyển đổi Đơn hàng & Lead B2B theo Chiến dịch
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tự động bắt tham số <span className="font-mono font-semibold">utm_source / utm_campaign / code</span> khi khách bấm từ Facebook, TikTok, Zalo OA vào cửa hàng ROAR và đặt đơn.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCopyText(sampleUtmLink, 'Link gắn UTM mẫu ROAR')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-slate-100 dark:hover:bg-[#22342C] text-slate-800 dark:text-slate-100 px-3 py-2 text-xs font-semibold transition"
            >
              <Copy className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              Copy link UTM gắn bài
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3 py-2 text-xs font-semibold transition disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Đồng bộ số liệu
            </button>
          </div>
        </div>

        {/* 4 Attribution KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>Lượt truy cập UTM</span>
              <Users className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            </div>
            <div className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
              {(attribution?.totalVisits || 0).toLocaleString('vi-VN')}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Từ link bài đăng & QR Brand Card
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>Đơn hàng UTM</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-1.5 text-xl font-bold text-emerald-700 dark:text-emerald-400">
              {(attribution?.totalOrders || 0).toLocaleString('vi-VN')}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              +{attribution?.livePromoOrdersCount || 0} đơn dùng Voucher toàn sàn
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>Lead B2B từ Social</span>
              <Flame className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <div className="mt-1.5 text-xl font-bold text-orange-600 dark:text-orange-400">
              {(attribution?.totalB2bLeads || 0).toLocaleString('vi-VN')}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Chủ quán & doanh nghiệp đặt mẫu thử
            </div>
          </div>

          <div className="rounded-xl border border-amber-300/70 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-900/20 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              <span>Doanh thu ghi nhận</span>
              <TrendingUp className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
            </div>
            <div className="mt-1.5 text-xl font-bold text-[#003D25] dark:text-[#C6A667]">
              {formatVnd(attribution?.totalAttributedRevenueVnd || 0)}
            </div>
            <div className="mt-0.5 text-[11px] text-amber-800/80 dark:text-amber-300/80">
              Voucher toàn sàn: {formatVnd(attribution?.livePromoOrdersRevenue || 0)}
            </div>
          </div>
        </div>

        {/* Campaign Breakdown Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#0E1512] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3.5 py-2.5 font-bold">Nguồn kênh (UTM)</th>
                <th className="px-3.5 py-2.5 font-bold">Chiến dịch</th>
                <th className="px-3.5 py-2.5 font-bold">Mã Voucher</th>
                <th className="px-3.5 py-2.5 font-bold text-right">Lượt truy cập</th>
                <th className="px-3.5 py-2.5 font-bold text-right">Đơn hàng</th>
                <th className="px-3.5 py-2.5 font-bold text-right">Lead B2B</th>
                <th className="px-3.5 py-2.5 font-bold text-right">Doanh thu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(attribution?.byCampaign || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3.5 py-5 text-center text-slate-500">
                    Chưa có sự kiện UTM nào. Hãy bấm &ldquo;Copy link UTM gắn bài&rdquo; để bắt đầu đo doanh thu thật.
                  </td>
                </tr>
              ) : (
                (attribution?.byCampaign || []).map((row, idx) => (
                  <tr
                    key={`${row.utm_source}-${row.utm_campaign}-${idx}`}
                    className="hover:bg-slate-50/70 dark:hover:bg-[#22342C]/40 transition"
                  >
                    <td className="px-3.5 py-2.5 font-bold text-[#00552B] dark:text-[#C6A667]">
                      {row.utm_source}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-800 dark:text-slate-200 font-mono text-[11px]">
                      {row.utm_campaign}
                    </td>
                    <td className="px-3.5 py-2.5">
                      {row.promo_code ? (
                        <span className="inline-block rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 px-2 py-0.5 font-mono text-[11px] font-bold">
                          {row.promo_code}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-200">
                      {Number(row.visits || 0).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-bold text-emerald-700 dark:text-emerald-400">
                      {Number(row.orders_count || 0).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-semibold text-orange-600 dark:text-orange-400">
                      {Number(row.b2b_leads || 0).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 dark:text-white">
                      {formatVnd(row.revenue_vnd)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* B. Inventory Slow-Mover & Fresh Roast Campaign Radar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              <Package className="w-3.5 h-3.5" />
              Radar Kho Hàng & Mẻ Rang Mới ROAR
            </div>
            <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
              Đề xuất đẩy đơn thông minh từ Tồn kho 14 ngày & Mẻ rang mới xuất xưởng
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tự quét bảng Mẻ rang và Sản phẩm ROAR để gợi ý bài đẩy đơn đúng lúc — bấm 1 chạm mở ngay AI Studio kèm sẵn sản phẩm & mã giảm giá.
            </p>
          </div>
          <span className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
            {inventoryAlerts.length} gợi ý ưu tiên
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {inventoryAlerts.map((alert) => {
            const isFresh = alert.kind === 'fresh_roast';
            const isSlow = alert.kind === 'slow_mover';
            const badgeCls = isFresh
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
              : isSlow
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                : 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300';

            return (
              <div
                key={alert.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8F5EF] dark:bg-[#0E1512] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${badgeCls}`}>
                      {isFresh ? <Coffee className="w-3 h-3" /> : isSlow ? <AlertTriangle className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                      {alert.badge}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">{alert.sku}</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {alert.productName}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {alert.reason}
                  </p>
                  <div className="flex items-center justify-between text-[11px] pt-1 text-slate-500 dark:text-slate-400">
                    <span>Giá: <strong className="text-slate-800 dark:text-slate-100">{formatVnd(alert.priceVnd)}</strong></span>
                    <span>Mã gợi ý: <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">{alert.suggestedPromoCode}</strong></span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onPromoteAlert(alert, false)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3 py-2 text-xs font-bold transition"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-[#C6A667]" />
                    Tạo chiến dịch đẩy đơn
                  </button>
                  <button
                    type="button"
                    onClick={() => onPromoteAlert(alert, true)}
                    title="Thiết kế ảnh Brand Card 9:16"
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] hover:bg-slate-100 dark:hover:bg-[#22342C] text-slate-800 dark:text-slate-100 px-2.5 py-2 text-xs font-semibold transition"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    Card
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. TAB 3 PANEL: SMART 7-DAY F&B GOLDEN-HOUR CALENDAR & 1-CLICK AUTO-FILL
// ============================================================================
interface SmartCalendarProps {
  posts: SocialFlowPost[];
  busyAction: string | null;
  onAutofillCalendar: () => void;
  onReschedulePost: (post: SocialFlowPost, nextScheduledAt: string) => void;
  onPublishPost: (post: SocialFlowPost) => void;
  onQuickSelectDate: (dateStr: string, goldenTime: string) => void;
}

const WEEKDAY_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const GOLDEN_SLOTS = [
  { time: '07:30', label: '07:30 Sáng công sở' },
  { time: '13:30', label: '13:30 Đầu giờ chiều' },
  { time: '20:30', label: '20:30 Chủ quán B2B' },
] as const;

export const SocialFlowSmartCalendarView: React.FC<SmartCalendarProps> = ({
  posts,
  busyAction,
  onAutofillCalendar,
  onReschedulePost,
  onPublishPost,
  onQuickSelectDate,
}) => {
  const days7 = useMemo(() => {
    const out: Array<{
      dateStr: string;
      weekday: string;
      dayMonth: string;
      isToday: boolean;
      posts: SocialFlowPost[];
    }> = [];
    const now = Date.now();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now + i * 86400000);
      const dateStr = d.toISOString().slice(0, 10);
      const dayPosts = posts
        .filter((p) => String(p.scheduled_at || '').slice(0, 10) === dateStr)
        .sort((a, b) => String(a.scheduled_at || '').localeCompare(String(b.scheduled_at || '')));
      out.push({
        dateStr,
        weekday: WEEKDAY_VI[d.getDay()],
        dayMonth: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
        isToday: i === 0,
        posts: dayPosts,
      });
    }
    return out;
  }, [posts]);

  const emptyDaysCount = useMemo(() => days7.filter((d) => d.posts.length === 0).length, [days7]);

  const otherPosts = useMemo(() => {
    const inWindow = new Set(days7.map((d) => d.dateStr));
    return posts.filter((p) => !inWindow.has(String(p.scheduled_at || '').slice(0, 10)));
  }, [days7, posts]);

  const shiftPostByOneDay = (post: SocialFlowPost): string => {
    const currentDateStr = String(post.scheduled_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10);
    const currentTime = String(post.scheduled_at || '').slice(11, 16) || '07:30';
    const nextDate = new Date(`${currentDateStr}T00:00:00Z`);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    return `${nextDate.toISOString().slice(0, 10)}T${currentTime}`;
  };

  return (
    <div className="space-y-4">
      {/* Golden-Hour Header Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#003D25] text-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C6A667]">
            <Clock className="w-3.5 h-3.5" />
            Lịch Giờ Vàng Ngành Cà Phê & F&B (7 ngày tới)
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/90">
            {GOLDEN_SLOTS.map((slot) => (
              <span
                key={slot.time}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 border border-white/15 px-2 py-0.5 text-[11px] font-semibold"
              >
                {slot.label}
              </span>
            ))}
            {emptyDaysCount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400 text-[#111111] px-2 py-0.5 text-[11px] font-bold">
                <AlertTriangle className="w-3 h-3" />
                Còn {emptyDaysCount} ngày trống lịch
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 text-[#111111] px-2 py-0.5 text-[11px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                Đã phủ kín cả 7 ngày!
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={busyAction === 'calendar-autofill' || emptyDaysCount === 0}
          onClick={onAutofillCalendar}
          className="inline-flex items-center gap-2 rounded-xl bg-[#C6A667] hover:bg-amber-300 text-[#111111] font-bold text-xs px-4 py-2.5 shadow-sm transition disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4" />
          {busyAction === 'calendar-autofill'
            ? 'AI đang lấp lịch...'
            : emptyDaysCount > 0
              ? `AI Lấp ${emptyDaysCount} ngày trống giờ vàng`
              : 'Lịch 7 ngày đã đầy'}
        </button>
      </div>

      {/* 7-Day Visual Calendar Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {days7.map((day, idx) => {
          const suggestedSlot = GOLDEN_SLOTS[idx % GOLDEN_SLOTS.length];
          return (
            <div
              key={day.dateStr}
              className={`rounded-2xl border p-3.5 space-y-2.5 transition ${
                day.posts.length === 0
                  ? 'border-amber-300/80 dark:border-amber-500/30 bg-amber-50/40 dark:bg-[#0E1512]'
                  : 'border-slate-200 dark:border-slate-800 bg-[#F8F5EF] dark:bg-[#0E1512]'
              }`}
            >
              <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center justify-center rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                      day.isToday
                        ? 'bg-[#00552B] text-white'
                        : 'bg-white dark:bg-[#16221D] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {day.isToday ? 'Hôm nay' : day.weekday}
                  </span>
                  <span className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1">
                    <CalendarIcon className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    {day.dayMonth}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {day.posts.length > 0 ? `${day.posts.length} bài` : 'Trống'}
                </span>
              </div>

              {day.posts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-amber-400/70 dark:border-amber-500/40 bg-white/80 dark:bg-[#16221D] p-3 text-center space-y-2">
                  <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    Chưa có bài đăng nào ngày {day.dayMonth}
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickSelectDate(day.dateStr, suggestedSlot.time)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-2.5 py-1.5 text-[11px] font-bold transition"
                  >
                    + Soạn bài lúc {suggestedSlot.time}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {day.posts.map((post) => {
                    const meta = getPlatformMeta(post.platform);
                    const st = POST_STATUS_BADGE[post.status] || POST_STATUS_BADGE.draft;
                    const timeStr = post.scheduled_at ? post.scheduled_at.slice(11, 16) : '07:30';
                    const isBusy = busyAction === `resched-${post.id}`;

                    return (
                      <div
                        key={post.id}
                        className="rounded-xl bg-white dark:bg-[#16221D] border border-slate-200/80 dark:border-slate-700/80 p-2.5 space-y-2 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${meta.bgClass} ${meta.textClass}`}>
                            {meta.shortLabel}
                          </span>
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                          {post.title}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                            ⏰ {timeStr}
                          </span>
                          {post.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() => onPublishPost(post)}
                              className="text-[#00552B] dark:text-[#C6A667] font-bold hover:underline"
                            >
                              Xuất bản ngay
                            </button>
                          )}
                        </div>

                        {/* 1-Click Golden-Hour Reschedule Buttons */}
                        {post.status !== 'published' && (
                          <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1">
                            <span className="text-[10px] text-slate-400 mr-0.5">Đổi giờ:</span>
                            {GOLDEN_SLOTS.map((slot) => (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={isBusy || timeStr === slot.time}
                                onClick={() => onReschedulePost(post, `${day.dateStr}T${slot.time}`)}
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold transition ${
                                  timeStr === slot.time
                                    ? 'bg-[#00552B] text-white'
                                    : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-[#C6A667] hover:text-[#111111]'
                                }`}
                              >
                                {slot.time}
                              </button>
                            ))}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onReschedulePost(post, shiftPostByOneDay(post))}
                              className="ml-auto rounded bg-slate-100 dark:bg-[#22342C] hover:bg-amber-200 dark:hover:bg-amber-900/50 text-slate-700 dark:text-slate-200 px-1.5 py-0.5 text-[10px] font-bold transition"
                              title="Dời sang ngày kế tiếp"
                            >
                              +1 ngày →
                            </button>
                          </div>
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

      {/* Posts outside the next 7 days */}
      {otherPosts.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Các bài viết ngoài khung 7 ngày tới ({otherPosts.length} bài)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {otherPosts.slice(0, 6).map((p) => {
              const meta = getPlatformMeta(p.platform);
              const todayStr = new Date().toISOString().slice(0, 10);
              return (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${meta.bgClass} ${meta.textClass}`}>
                        {meta.shortLabel}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {p.scheduled_at ? p.scheduled_at.replace('T', ' ').slice(0, 16) : 'Chưa đặt lịch'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white truncate">{p.title}</div>
                  </div>
                  {p.status !== 'published' && (
                    <button
                      type="button"
                      onClick={() => onReschedulePost(p, `${todayStr}T20:30`)}
                      className="shrink-0 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-2.5 py-1.5 text-[10px] font-bold transition"
                    >
                      Đưa lên hôm nay
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. TAB 6 PANEL: 2-WAY UGC RADAR (5★ REVIEWS + COMMUNITY BREW + WORKSHOPS)
// ============================================================================
interface UgcRadarProps {
  ugcItems: SocialFlowUgcItem[];
  busyAction: string | null;
  onCreateUgcPost: (item: SocialFlowUgcItem, platform: SocialFlowPlatform) => void;
  onOpenBrandCardFromUgc: (item: SocialFlowUgcItem) => void;
}

export const SocialFlowUgcRadarPanel: React.FC<UgcRadarProps> = ({
  ugcItems,
  busyAction,
  onCreateUgcPost,
  onOpenBrandCardFromUgc,
}) => {
  const [filter, setFilter] = useState<'all' | 'review_5star' | 'community_post' | 'community_event'>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return ugcItems;
    return ugcItems.filter((item) => item.source === filter);
  }, [ugcItems, filter]);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
            <Star className="w-3.5 h-3.5" />
            2-Way UGC Radar · Kéo nội dung thật từ khách hàng ROAR
          </div>
          <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
            Biến Đánh giá 5★, Công thức Cộng đồng & Workshop thành bài đăng Social 1 chạm
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Nội dung feedback thật giúp tăng tỷ lệ tin cậy và chốt đơn gấp 3 lần bài quảng cáo thuần.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', `Tất cả (${ugcItems.length})`],
              ['review_5star', 'Đánh giá 5★'],
              ['community_post', 'Cộng đồng ROAR'],
              ['community_event', 'Workshop'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                filter === key
                  ? 'bg-[#00552B] text-white'
                  : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-[#22342C]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
          Chưa có nội dung cộng đồng phù hợp bộ lọc này.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((item) => {
            const isReview = item.source === 'review_5star';
            const isEvent = item.source === 'community_event';
            const badgeCls = isReview
              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
              : isEvent
                ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300'
                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300';

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8F5EF] dark:bg-[#0E1512] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                      {isReview ? <Star className="w-3 h-3" /> : isEvent ? <CalendarIcon className="w-3 h-3" /> : <Heart className="w-3 h-3" />}
                      {item.sourceLabel}
                    </span>
                    {typeof item.hearts === 'number' && (
                      <span className="text-[11px] font-semibold text-slate-500">♥ {item.hearts}</span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">{item.title}</h4>
                  <p className="text-xs italic text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-3">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tác giả: <strong className="text-slate-800 dark:text-slate-200">{item.author}</strong> · SP:{' '}
                    <strong className="text-[#00552B] dark:text-[#C6A667]">{item.productName}</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={busyAction === `ugc-${item.id}`}
                    onClick={() => onCreateUgcPost(item, isEvent ? 'facebook_page' : 'facebook_page')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3 py-2 text-xs font-bold transition disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5 text-[#C6A667]" />
                    Đẩy bài Feedback → Lịch đăng
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenBrandCardFromUgc(item)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] hover:bg-slate-100 dark:hover:bg-[#22342C] text-slate-800 dark:text-slate-100 px-2.5 py-2 text-xs font-semibold transition"
                    title="Thiết kế thẻ Feedback 9:16 TikTok/Reels"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    9:16
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

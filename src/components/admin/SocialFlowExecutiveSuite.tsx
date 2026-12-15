import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Copy,
  FileBarChart2,
  FileSpreadsheet,
  Flame,
  Layers,
  Mic,
  Printer,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { type SocialFlowOverviewPayload } from '../../lib/socialflowShared';
import { scanSocialPolicyCompliance } from '../../lib/socialflowV11Engines';

export type ExecutiveNavTarget =
  | 'overview'
  | 'studio'
  | 'scheduler'
  | 'inbox'
  | 'channels'
  | 'growth'
  | 'b2b_kanban'
  | 'visual_studio'
  | 'creator_vault';

interface SocialFlowMorningRadarProps {
  data: SocialFlowOverviewPayload;
  ordersCount: number;
  inquiriesCount: number;
  onNavigateTab: (tab: ExecutiveNavTarget) => void;
  onOpenReport: () => void;
}

export const SocialFlowMorningRadar: React.FC<SocialFlowMorningRadarProps> = ({
  data,
  ordersCount,
  inquiriesCount,
  onNavigateTab,
  onOpenReport,
}) => {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Tổng kết cuối ngày';

  const pendingPosts = data.kpis.pendingPosts || 0;
  const hotLeads = data.kpis.hotLeads || 0;
  const unreadInbox = data.kpis.unreadInbox || 0;
  const scheduledPosts = data.posts.filter((p) => p.status === 'scheduled').length;

  // Next 7 days content coverage readiness
  const next7Days = useMemo(() => {
    const days: Array<{ iso: string; label: string; count: number }> = [];
    const now = new Date();
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(now.getTime() + i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const label = i === 0 ? 'Hôm nay' : `${d.getDate()}/${d.getMonth() + 1}`;
      const count = data.posts.filter(
        (p) => (p.status === 'scheduled' || p.status === 'pending_approval') && String(p.scheduled_at || '').startsWith(iso)
      ).length;
      days.push({ iso, label, count });
    }
    return days;
  }, [data.posts]);

  const coveredDaysCount = next7Days.filter((d) => d.count > 0).length;

  const actions = [
    {
      id: 'pending',
      label: 'Bài chờ duyệt đăng',
      value: pendingPosts,
      hint: pendingPosts > 0 ? 'Duyệt & quét Policy trước khi xuất bản' : 'Không còn bài tồn đọng',
      urgent: pendingPosts > 0,
      target: 'scheduler' as ExecutiveNavTarget,
      cta: 'Vào duyệt bài',
      icon: <CalendarClock className="w-4 h-4" />,
    },
    {
      id: 'hot_leads',
      label: 'Lead Nóng & Hộp thư',
      value: hotLeads + unreadInbox,
      hint: `${hotLeads} lead nóng · ${unreadInbox} tin chưa đọc`,
      urgent: hotLeads > 0 || unreadInbox > 0,
      target: 'inbox' as ExecutiveNavTarget,
      cta: 'Chốt inbox ngay',
      icon: <Flame className="w-4 h-4" />,
    },
    {
      id: 'b2b',
      label: 'Cơ hội Sỉ B2B',
      value: inquiriesCount,
      hint: `${ordersCount} đơn web đang đồng bộ`,
      urgent: inquiriesCount > 0,
      target: 'b2b_kanban' as ExecutiveNavTarget,
      cta: 'Mở B2B Kanban',
      icon: <Briefcase className="w-4 h-4" />,
    },
    {
      id: 'creative',
      label: 'Bài đã lên lịch',
      value: scheduledPosts,
      hint: 'Dựng Carousel 4:5 hoặc thu Voice AI cho mẻ mới',
      urgent: scheduledPosts < 2,
      target: 'visual_studio' as ExecutiveNavTarget,
      cta: 'Mở Media Lab',
      icon: <Layers className="w-4 h-4" />,
    },
  ];

  return (
    <div className="rounded-2xl border border-[#C6A667]/40 bg-gradient-to-r from-[#FAF6EE] via-white to-[#F2F8F4] dark:from-[#12221B] dark:via-[#16221D] dark:to-[#101C17] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#003D25] text-[#C6A667] flex items-center justify-center shrink-0">
            <Sun className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
              Morning Action Radar · {greeting} · {new Date().toLocaleDateString('vi-VN')}
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Ưu tiên điều hành truyền thông hôm nay
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('creator_vault')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] hover:border-[#00552B] px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-white transition"
          >
            <Mic className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            Voice AI & Policy Guard
          </button>
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#003D25] hover:bg-[#00552B] text-white px-3.5 py-1.5 text-xs font-bold transition"
          >
            <FileBarChart2 className="w-3.5 h-3.5 text-[#C6A667]" />
            Xuất Báo Cáo Điều Hành
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {actions.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigateTab(item.target)}
            className="text-left rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-[#0E1512]/95 hover:border-[#00552B] dark:hover:border-[#C6A667] p-3.5 transition group"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  item.urgent ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {item.urgent ? <BellRing className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                {item.label}
              </span>
              <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">{item.value}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{item.hint}</p>
            <div className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#00552B] dark:text-[#C6A667] group-hover:translate-x-0.5 transition-transform">
              {item.cta} <ArrowRight className="w-3 h-3" />
            </div>
          </button>
        ))}
      </div>

      {/* 7-Day Content Coverage Readiness Strip */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
          <span className="font-bold text-slate-900 dark:text-white">Độ phủ nội dung 7 ngày tới:</span>{' '}
          {coveredDaysCount}/7 ngày đã có bài lên lịch
        </div>
        <div className="grid grid-cols-7 gap-1.5 sm:min-w-[380px]">
          {next7Days.map((d) => (
            <button
              key={d.iso}
              type="button"
              onClick={() => onNavigateTab('scheduler')}
              title={`${d.label}: ${d.count} bài`}
              className={`rounded-lg px-2 py-1.5 text-center transition border ${
                d.count > 0
                  ? 'bg-[#00552B] text-white border-[#00552B]'
                  : 'bg-white dark:bg-[#0E1512] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-amber-500'
              }`}
            >
              <div className="text-[10px] font-semibold leading-tight truncate">{d.label}</div>
              <div className="text-xs font-extrabold tabular-nums mt-0.5">{d.count}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// EXECUTIVE SOCIAL REPORT MODAL (Printable PDF + Copy Zalo + Export CSV)
// ============================================================================

interface SocialFlowExecutiveReportModalProps {
  open: boolean;
  onClose: () => void;
  data: SocialFlowOverviewPayload;
  orders: any[];
  inquiries: any[];
  showToast: (msg: string) => void;
}

export const SocialFlowExecutiveReportModal: React.FC<SocialFlowExecutiveReportModalProps> = ({
  open,
  onClose,
  data,
  orders,
  inquiries,
  showToast,
}) => {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [directorNote, setDirectorNote] = useState(
    'Tập trung đẩy mạnh 3 video ngắn Fine Robusta & Arabica Cầu Đất trên TikTok/Reels, tối ưu lead B2B mẫu test quán và giữ tỷ lệ phản hồi inbox dưới 15 phút.'
  );

  const metrics = useMemo(() => {
    const publishedCount = data.posts.filter((p) => p.status === 'published').length;
    const scheduledCount = data.posts.filter((p) => p.status === 'scheduled').length;
    const pendingCount = data.posts.filter((p) => p.status === 'pending_approval').length;
    const multiplier = period === 'weekly' ? 7 : 30;
    const estPeriodReach = data.kpis.dailyReach * multiplier;

    const totalRevenue = orders.reduce((sum, o) => {
      const val = Number(o.total_vnd ?? o.total_amount ?? o.total ?? o.amount ?? 0);
      return sum + (Number.isFinite(val) ? val : 0);
    }, 0);

    const sortedChannels = [...data.channels].sort((a, b) => (b.daily_reach || 0) - (a.daily_reach || 0));
    const maxDailyReach = Math.max(1, ...sortedChannels.map((c) => c.daily_reach || 0));

    // Average Policy Guard compliance across all queued posts
    const queuedPosts = data.posts.filter((p) => p.status !== 'published');
    const avgPolicyScore =
      queuedPosts.length > 0
        ? Math.round(
            queuedPosts.reduce((acc, p) => acc + scanSocialPolicyCompliance(p.content || '').score, 0) /
              queuedPosts.length
          )
        : 100;

    return {
      publishedCount,
      scheduledCount,
      pendingCount,
      estPeriodReach,
      totalRevenue,
      sortedChannels,
      maxDailyReach,
      avgPolicyScore,
    };
  }, [data, orders, period]);

  if (!open) return null;

  const periodLabel = period === 'weekly' ? 'BÁO CÁO TUẦN (7 NGÀY)' : 'BÁO CÁO THÁNG (30 NGÀY)';
  const todayStr = new Date().toLocaleDateString('vi-VN');

  const buildPlainTextSummary = () => {
    const channelLines = metrics.sortedChannels
      .slice(0, 5)
      .map(
        (c, i) =>
          `${i + 1}. ${c.name} (${c.platform}): ${(c.followers || 0).toLocaleString('vi-VN')} followers · Reach/ngày ${(c.daily_reach || 0).toLocaleString('vi-VN')}`
      )
      .join('\n');

    return [
      `ROAR COFFEE® · ${periodLabel} (${todayStr})`,
      `──────────────────────────────`,
      `• Tổng Followers đa kênh: ${data.kpis.totalFollowers.toLocaleString('vi-VN')} (${data.kpis.activeChannels}/${data.channels.length} kênh active)`,
      `• Ước tính Reach ${period === 'weekly' ? '7 ngày' : '30 ngày'}: ${metrics.estPeriodReach.toLocaleString('vi-VN')} lượt`,
      `• Tỷ lệ tương tác trung bình: ${data.kpis.avgEngagementRate}% · Điểm an toàn Policy TB: ${metrics.avgPolicyScore}/100`,
      `• Nội dung: ${metrics.publishedCount} đã đăng · ${metrics.scheduledCount} đã lên lịch · ${metrics.pendingCount} chờ duyệt`,
      `• Inbox & Chuyển đổi: ${data.kpis.hotLeads} Lead nóng · ${inquiries.length} cơ hội B2B`,
      `• Đơn hàng đồng bộ web: ${orders.length} đơn · Tổng doanh số ${metrics.totalRevenue.toLocaleString('vi-VN')}₫`,
      ``,
      `TOP KÊNH NỔI BẬT:`,
      channelLines || 'Chưa có dữ liệu kênh.',
      ``,
      `CHỈ ĐẠO TRỌNG TÂM TIẾP THEO:`,
      directorNote.trim(),
    ].join('\n');
  };

  const handleExportCsv = () => {
    const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Chi So', 'Gia Tri', 'Ky Bao Cao', 'Ngay Lap'].join(','),
      [esc('Tong Followers'), data.kpis.totalFollowers, esc(periodLabel), esc(todayStr)].join(','),
      [esc('Uoc tinh Reach'), metrics.estPeriodReach, esc(periodLabel), esc(todayStr)].join(','),
      [esc('Tuong tac TB (%)'), data.kpis.avgEngagementRate, esc(periodLabel), esc(todayStr)].join(','),
      [esc('Diem Policy Guard TB'), metrics.avgPolicyScore, esc(periodLabel), esc(todayStr)].join(','),
      [esc('Lead Nong Inbox'), data.kpis.hotLeads, esc(periodLabel), esc(todayStr)].join(','),
      [esc('Co Hoi B2B'), inquiries.length, esc(periodLabel), esc(todayStr)].join(','),
      [esc('Don Hang Web'), orders.length, esc(periodLabel), esc(todayStr)].join(','),
      [esc('Doanh So Web (VND)'), metrics.totalRevenue, esc(periodLabel), esc(todayStr)].join(','),
      '',
      ['Kenh', 'Nen Tang', 'Followers', 'Reach/Ngay', 'Engagement (%)'].join(','),
      ...metrics.sortedChannels.map((c) =>
        [esc(c.name), esc(c.platform), c.followers || 0, c.daily_reach || 0, c.engagement_rate || 0].join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${rows.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roar-socialflow-report-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Đã xuất file báo cáo điều hành CSV!');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0">
      <div className="w-full max-w-3xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] shadow-2xl overflow-hidden my-6 print:shadow-none print:border-0 print:my-0">
        {/* Modal Header */}
        <div className="bg-[#003D25] text-white px-6 py-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#C6A667]">
              ROAR COFFEE® · Báo Cáo Điều Hành Truyền Thông
            </div>
            <h3 className="text-lg font-serif font-bold mt-0.5">
              Hiệu Suất Đa Kênh & Chuyển Đổi Kinh Doanh
            </h3>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <div className="inline-flex rounded-xl bg-white/10 p-1">
              <button
                type="button"
                onClick={() => setPeriod('weekly')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  period === 'weekly' ? 'bg-[#C6A667] text-[#111111]' : 'text-white/80 hover:text-white'
                }`}
              >
                Tuần (7 ngày)
              </button>
              <button
                type="button"
                onClick={() => setPeriod('monthly')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  period === 'monthly' ? 'bg-[#C6A667] text-[#111111]' : 'text-white/80 hover:text-white'
                }`}
              >
                Tháng (30 ngày)
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 bg-white/10 hover:bg-white/20 text-white"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Report Body */}
        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto print:max-h-none">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-bold text-[#00552B] dark:text-[#C6A667]">{periodLabel}</span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Policy Guard TB: <strong className="text-slate-900 dark:text-white">{metrics.avgPolicyScore}/100</strong> · Lập ngày {todayStr}
            </span>
          </div>

          {/* 4 Headline KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-3.5">
              <div className="text-xs text-slate-500">Tổng Followers</div>
              <div className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {data.kpis.totalFollowers.toLocaleString('vi-VN')}
              </div>
              <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                {data.kpis.activeChannels}/{data.channels.length} kênh active
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-3.5">
              <div className="text-xs text-slate-500">
                Reach {period === 'weekly' ? '7 ngày' : '30 ngày'}
              </div>
              <div className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {metrics.estPeriodReach.toLocaleString('vi-VN')}
              </div>
              <div className="text-xs text-slate-500 tabular-nums">Tương tác TB {data.kpis.avgEngagementRate}%</div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-3.5">
              <div className="text-xs text-slate-500">Lead Nóng & B2B</div>
              <div className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {data.kpis.hotLeads} / {inquiries.length}
              </div>
              <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold tabular-nums">
                {metrics.pendingCount} bài chờ duyệt
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-3.5">
              <div className="text-xs text-slate-500">Doanh số Web ({orders.length} đơn)</div>
              <div className="mt-1 text-lg font-extrabold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {metrics.totalRevenue.toLocaleString('vi-VN')}₫
              </div>
              <div className="text-xs text-slate-500 tabular-nums">{metrics.publishedCount} bài đã đăng</div>
            </div>
          </div>

          {/* Channel Breakdown with visual reach share bars */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="bg-slate-50 dark:bg-[#0E1512] px-4 py-2.5 text-xs font-bold text-slate-800 dark:text-white border-b border-slate-200 dark:border-slate-800">
              Hiệu suất từng kênh truyền thông ROAR COFFEE®
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {metrics.sortedChannels.slice(0, 6).map((ch) => {
                const reachPct = Math.max(6, Math.round(((ch.daily_reach || 0) / metrics.maxDailyReach) * 100));
                return (
                  <div key={ch.id} className="px-4 py-3 space-y-1.5 text-xs">
                    <div className="flex items-baseline justify-between gap-3">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">{ch.name}</span>
                        <span className="text-slate-500 ml-2">{ch.handle || ch.platform}</span>
                      </div>
                      <div className="text-right tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {(ch.followers || 0).toLocaleString('vi-VN')} flw
                        </span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          {(ch.daily_reach || 0).toLocaleString('vi-VN')} reach/ngày
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#00552B] dark:bg-[#C6A667]"
                        style={{ width: `${reachPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Editable Management Priority Note */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              Chỉ đạo trọng tâm kỳ tới (tự chèn vào bản Copy Zalo / PDF)
            </label>
            <textarea
              rows={3}
              value={directorNote}
              onChange={(e) => setDirectorNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] p-3 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0E1512] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            Đóng
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] hover:border-[#00552B] text-slate-800 dark:text-white px-3.5 py-2 text-xs font-bold transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              Xuất CSV
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(buildPlainTextSummary())
                  .then(() => showToast('Đã sao chép Báo cáo Điều hành chuẩn định dạng Zalo / Slack!'))
                  .catch(() => {});
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-4 py-2 text-xs font-bold transition"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Gửi Nhóm Zalo
            </button>
            <button
              type="button"
              onClick={() => {
                showToast('Đang mở hộp thoại in / lưu PDF...');
                window.print();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-4 py-2 text-xs font-bold transition"
            >
              <Printer className="w-3.5 h-3.5 text-[#C6A667]" />
              In / Lưu PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

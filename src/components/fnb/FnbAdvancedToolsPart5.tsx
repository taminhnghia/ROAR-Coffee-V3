import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  MessageSquareHeart,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Star,
  Trash2,
  Zap,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { generateGiftQrDataUrl } from '../gift/giftExportUtils';
import { PoweredByRoarFooter } from './FnbOpsToolsPart1';
import { VndNumberInput } from './fnbPrintUtils';
import {
  FNB_POS_DAILY_SYNC_KEY,
  FNB_UTILITY_SYNC_KEY,
  type PosDailySyncPayload,
  type UtilitySyncPayload,
} from './FnbOpsExpansionPart8';

function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// TOOL 12: BAR WASTE & SHRINKAGE LOG (/nhat-ky-huy-hang)
// ============================================================================
const WASTE_STORAGE_KEY = 'roar_fnb_waste_log_v1';

type WasteReason = 'mistake' | 'dial_in' | 'expired' | 'spill' | 'comp';

interface WasteEntry {
  id: string;
  date: string;
  shift: 'Ca Sáng' | 'Ca Chiều' | 'Ca Tối';
  item: string;
  qty: number;
  unit: string;
  unitCost: number;
  reason: WasteReason;
  staff: string;
}

const WASTE_REASONS: Record<WasteReason, { label: string; color: string }> = {
  mistake: { label: 'Pha sai / Đổi món', color: '#E11D48' },
  dial_in: { label: 'Test máy / Dial-in', color: '#00552B' },
  expired: { label: 'Hết hạn ATTP (FIFO)', color: '#D97706' },
  spill: { label: 'Đổ vỡ / Sự cố', color: '#7C3AED' },
  comp: { label: 'Mời khách / Sự kiện', color: '#0284C7' },
};

const DEFAULT_WASTE_ENTRIES: WasteEntry[] = [
  { id: 'w1', date: new Date().toISOString().slice(0, 10), shift: 'Ca Sáng', item: 'Hạt Espresso test sáng (3 shots)', qty: 60, unit: 'g', unitCost: 380, reason: 'dial_in', staff: 'Minh' },
  { id: 'w2', date: new Date().toISOString().slice(0, 10), shift: 'Ca Chiều', item: 'Sữa tươi thanh trùng hết hạn 72h', qty: 400, unit: 'ml', unitCost: 38, reason: 'expired', staff: 'Linh' },
  { id: 'w3', date: new Date().toISOString().slice(0, 10), shift: 'Ca Tối', item: 'Cà phê Muối pha nhầm ít đá', qty: 1, unit: 'ly', unitCost: 11500, reason: 'mistake', staff: 'Tuấn' },
];

export const WasteShrinkageLogTool: React.FC = () => {
  const { showToast, formatPrice } = useStore();
  const [monthlyRevEstimate, setMonthlyRevEstimate] = useState(180000000);
  const [entries, setEntries] = useState<WasteEntry[]>(() => {
    try {
      const raw = localStorage.getItem(WASTE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_WASTE_ENTRIES;
  });

  const [form, setForm] = useState({
    shift: 'Ca Sáng' as WasteEntry['shift'],
    item: '',
    qty: 1,
    unit: 'ly',
    unitCost: 14000,
    reason: 'mistake' as WasteReason,
    staff: 'Barista',
  });

  useEffect(() => {
    try {
      localStorage.setItem(WASTE_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore
    }
  }, [entries]);

  const stats = useMemo(() => {
    const totalLoss = entries.reduce((s, e) => s + e.qty * e.unitCost, 0);
    const uniqueDays = Math.max(1, new Set(entries.map((e) => e.date)).size);
    const avgDailyLoss = totalLoss / uniqueDays;
    const projectedMonthlyLoss = Math.round(avgDailyLoss * 30);
    const shrinkagePctOfRev = monthlyRevEstimate > 0 ? (projectedMonthlyLoss / monthlyRevEstimate) * 100 : 0;

    const byReason: Record<WasteReason, number> = {
      mistake: 0,
      dial_in: 0,
      expired: 0,
      spill: 0,
      comp: 0,
    };
    entries.forEach((e) => {
      byReason[e.reason] += e.qty * e.unitCost;
    });

    return { totalLoss, uniqueDays, avgDailyLoss, projectedMonthlyLoss, shrinkagePctOfRev, byReason };
  }, [entries, monthlyRevEstimate]);

  const addEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.item.trim()) {
      showToast('Vui lòng nhập tên món hoặc nguyên liệu hủy.');
      return;
    }
    setEntries((prev) => [
      {
        id: `w-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        shift: form.shift,
        item: form.item.trim(),
        qty: Math.max(1, form.qty),
        unit: form.unit.trim() || 'ly',
        unitCost: Math.max(0, form.unitCost),
        reason: form.reason,
        staff: form.staff.trim() || 'Barista',
      },
      ...prev,
    ]);
    setForm((prev) => ({ ...prev, item: '' }));
    showToast('Đã ghi nhận vào Sổ hủy hàng & thất thoát.');
  };

  const handleExportCsv = () => {
    downloadCsv('roar-waste-shrinkage-log.csv', [
      ['Ngày', 'Ca', 'Món / Nguyên liệu', 'SL', 'Đơn vị', 'Đơn giá vốn', 'Thành tiền thất thoát', 'Nguyên nhân', 'Nhân sự'],
      ...entries.map((e) => [
        e.date,
        e.shift,
        e.item,
        e.qty,
        e.unit,
        e.unitCost,
        e.qty * e.unitCost,
        WASTE_REASONS[e.reason].label,
        e.staff,
      ]),
    ]);
    showToast('Đã xuất file CSV Sổ Hủy Hàng!');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#00552B] dark:text-[#C6A667]">
              Bar Shrinkage Control
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-white">
              Sổ Ghi Nhận Hủy Hàng &amp; Thất Thoát Quầy Bar
            </h2>
            <p className="text-xs sm:text-sm text-[#202020]/65 dark:text-white/65 max-w-2xl">
              Ghi nhanh món pha lỗi, sữa hết hạn, test máy hoặc đổ vỡ theo từng ca để quy đổi ra tiền thất thoát
              thực tế hằng tháng và chặn lỗ ngầm kịp thời.
            </p>
          </div>
          <div className="print:hidden flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#00552B]/5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Xuất CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#004422] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> In Sổ PDF
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1813] border border-[#202020]/8 dark:border-white/8 p-4">
            <p className="text-[11px] text-[#202020]/60 dark:text-white/60">Tổng thất thoát đã ghi ({stats.uniqueDays} ngày)</p>
            <p className="text-xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1">
              {formatPrice(stats.totalLoss)}
            </p>
            <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-0.5 tabular-nums">
              TB: {formatPrice(Math.round(stats.avgDailyLoss))} / ngày
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1813] border border-[#202020]/8 dark:border-white/8 p-4">
            <p className="text-[11px] text-[#202020]/60 dark:text-white/60">Quy đổi thất thoát / tháng (30 ngày)</p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#202020] dark:text-white mt-1">
              {formatPrice(stats.projectedMonthlyLoss)}
            </p>
            <p
              className={`text-[11px] font-semibold mt-0.5 ${
                stats.shrinkagePctOfRev > 2 ? 'text-rose-600 dark:text-rose-400' : 'text-[#00552B] dark:text-[#7CE0A3]'
              }`}
            >
              {stats.shrinkagePctOfRev.toFixed(2)}% doanh thu tháng (Chuẩn tốt ≤ 2%)
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1813] border border-[#202020]/8 dark:border-white/8 p-4">
            <label className="block text-[11px] text-[#202020]/60 dark:text-white/60 mb-1">
              Doanh thu tháng ước tính (đ)
            </label>
            <VndNumberInput
              min={1000000}
              value={monthlyRevEstimate}
              onChangeValue={setMonthlyRevEstimate}
              className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-sm font-mono font-bold tabular-nums text-right"
            />
          </div>
        </div>

        {/* Reason Breakdown Bars */}
        <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 space-y-2.5 bg-[#FCFBF8] dark:bg-[#0E1813]">
          <p className="text-xs font-bold text-[#202020] dark:text-white">Cơ cấu thất thoát theo nguyên nhân</p>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {(Object.keys(WASTE_REASONS) as WasteReason[]).map((key) => {
              const amount = stats.byReason[key];
              const pct = stats.totalLoss > 0 ? (amount / stats.totalLoss) * 100 : 0;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium truncate">{WASTE_REASONS[key].label}</span>
                    <span className="font-mono tabular-nums font-bold">{pct.toFixed(0)}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: WASTE_REASONS[key].color }}
                    />
                  </div>
                  <p className="text-[10px] font-mono tabular-nums text-[#202020]/60 dark:text-white/60">
                    {formatPrice(amount)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Add Form */}
        <form onSubmit={addEntry} className="print:hidden rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 bg-[#FCFBF8] dark:bg-[#0E1813] grid grid-cols-2 md:grid-cols-12 gap-2.5 items-end">
          <div className="col-span-2 md:col-span-3">
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">Món / Nguyên liệu hủy</label>
            <input
              type="text"
              placeholder="VD: Sữa tươi, Latte pha lỗi..."
              value={form.item}
              onChange={(e) => setForm((p) => ({ ...p, item: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs"
            />
          </div>
          <div className="col-span-1 md:col-span-2">
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">Nguyên nhân</label>
            <select
              value={form.reason}
              onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value as WasteReason }))}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs"
            >
              {(Object.keys(WASTE_REASONS) as WasteReason[]).map((k) => (
                <option key={k} value={k}>{WASTE_REASONS[k].label}</option>
              ))}
            </select>
          </div>
          <div className="col-span-1 md:col-span-1">
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">SL</label>
            <input
              type="number"
              min={1}
              value={form.qty}
              onChange={(e) => setForm((p) => ({ ...p, qty: Math.max(1, Number(e.target.value) || 1) }))}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono"
            />
          </div>
          <div className="col-span-1 md:col-span-1">
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">ĐV</label>
            <input
              type="text"
              value={form.unit}
              onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs"
            />
          </div>
          <div className="col-span-1 md:col-span-2">
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">Giá vốn / ĐV (đ)</label>
            <VndNumberInput
              value={form.unitCost}
              onChangeValue={(next) => setForm((p) => ({ ...p, unitCost: next }))}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono text-right tabular-nums"
            />
          </div>
          <div className="col-span-1 md:col-span-1">
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">Ca</label>
            <select
              value={form.shift}
              onChange={(e) => setForm((p) => ({ ...p, shift: e.target.value as WasteEntry['shift'] }))}
              className="w-full px-2 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs"
            >
              <option value="Ca Sáng">Sáng</option>
              <option value="Ca Chiều">Chiều</option>
              <option value="Ca Tối">Tối</option>
            </select>
          </div>
          <div className="col-span-1 md:col-span-2">
            <button
              type="submit"
              className="w-full py-2 px-3 rounded-lg bg-[#00552B] text-white text-xs font-bold inline-flex items-center justify-center gap-1 hover:bg-[#004422] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Ghi sổ
            </button>
          </div>
        </form>

        {/* Entries Table */}
        <div className="overflow-x-auto rounded-xl border border-[#202020]/10 dark:border-white/10">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F8F5EF] dark:bg-[#0E1813] border-b border-[#202020]/10 dark:border-white/10 text-left text-[11px] text-[#202020]/65 dark:text-white/65">
                <th className="p-3">Ngày · Ca</th>
                <th className="p-3">Món / Nguyên liệu</th>
                <th className="p-3">Nguyên nhân</th>
                <th className="p-3 text-right">Số lượng</th>
                <th className="p-3 text-right">Thiệt hại</th>
                <th className="p-3">NV</th>
                <th className="p-3 print:hidden" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="p-3 font-mono text-[11px]">{entry.date} · {entry.shift}</td>
                  <td className="p-3 font-semibold text-[#202020] dark:text-white">{entry.item}</td>
                  <td className="p-3 font-medium" style={{ color: WASTE_REASONS[entry.reason].color }}>
                    {WASTE_REASONS[entry.reason].label}
                  </td>
                  <td className="p-3 text-right font-mono tabular-nums">{entry.qty} {entry.unit}</td>
                  <td className="p-3 text-right font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                    {formatPrice(entry.qty * entry.unitCost)}
                  </td>
                  <td className="p-3 text-[#202020]/70 dark:text-white/70">{entry.staff}</td>
                  <td className="p-3 text-right print:hidden">
                    <button
                      type="button"
                      onClick={() => setEntries((prev) => prev.filter((x) => x.id !== entry.id))}
                      className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PoweredByRoarFooter />
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 13: QR GOOGLE MAPS 5-STAR REVIEW & FEEDBACK STANDEE (/tao-bien-danh-gia-qr)
// ============================================================================
export const GoogleReviewFeedbackStandeeTool: React.FC = () => {
  const [cafeName, setCafeName] = useState('ROAR Partner Coffee House');
  const [headline, setHeadline] = useState('Hôm nay ly cà phê có làm bạn hài lòng?');
  const [googleReviewUrl, setGoogleReviewUrl] = useState('https://g.page/r/roarcoffee/review');
  const [feedbackUrl, setFeedbackUrl] = useState('https://zalo.me/0909000999');
  const [showPrivateFeedback, setShowPrivateFeedback] = useState(true);
  const [incentiveText, setIncentiveText] = useState('Gửi ảnh đánh giá cho quầy để nhận ưu đãi 10% cho lần ghé kế tiếp');
  const [theme, setTheme] = useState<'forest' | 'espresso' | 'cream'>('forest');
  const [reviewQr, setReviewQr] = useState('');
  const [feedbackQr, setFeedbackQr] = useState('');

  useEffect(() => {
    let active = true;
    generateGiftQrDataUrl(googleReviewUrl.trim() || 'https://roarcoffee.vn', 240).then((url) => {
      if (active) setReviewQr(url);
    });
    return () => {
      active = false;
    };
  }, [googleReviewUrl]);

  useEffect(() => {
    let active = true;
    if (!showPrivateFeedback) return;
    generateGiftQrDataUrl(feedbackUrl.trim() || 'https://roarcoffee.vn/contact', 200).then((url) => {
      if (active) setFeedbackQr(url);
    });
    return () => {
      active = false;
    };
  }, [feedbackUrl, showPrivateFeedback]);

  const themeClass =
    theme === 'forest'
      ? 'bg-gradient-to-b from-[#004A25] via-[#00391C] to-[#002813] text-[#F8F5EF] border-[#C6A667]/50'
      : theme === 'espresso'
        ? 'bg-gradient-to-b from-[#1B1714] via-[#13100E] to-[#0B0908] text-[#F8F5EF] border-[#C6A667]/45'
        : 'bg-gradient-to-b from-[#FCF9F2] via-[#FAF6EC] to-[#F3ECDD] text-[#202020] border-[#C6A667]/60';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Config Panel */}
      <div className="print:hidden lg:col-span-5 bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 rounded-2xl p-5 space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#00552B] dark:text-[#C6A667]">
            Local SEO &amp; Reputation Growth
          </p>
          <h2 className="text-lg font-bold text-[#202020] dark:text-white mt-0.5">
            Biển QR Đánh Giá 5★ Google Maps &amp; Góp Ý Riêng
          </h2>
          <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-1">
            Tăng thứ hạng tìm kiếm Google Maps tự nhiên, đồng thời đón góp ý chưa hài lòng trực tiếp về Zalo chủ quán.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">Tên quán</label>
            <input
              type="text"
              value={cafeName}
              onChange={(e) => setCafeName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] text-xs font-medium"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">Câu tiêu đề trên biển</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">Link đánh giá Google Maps của quán</label>
            <input
              type="url"
              value={googleReviewUrl}
              onChange={(e) => setGoogleReviewUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">Lời cảm ơn / Quà nhỏ (tùy chọn)</label>
            <input
              type="text"
              value={incentiveText}
              onChange={(e) => setIncentiveText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] text-xs"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={showPrivateFeedback}
              onChange={(e) => setShowPrivateFeedback(e.target.checked)}
              className="accent-[#00552B]"
            />
            Hiện thêm QR góp ý riêng gửi thẳng Zalo / Hotline chủ quán
          </label>
          {showPrivateFeedback && (
            <div>
              <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">Link Zalo / Form góp ý nội bộ</label>
              <input
                type="text"
                value={feedbackUrl}
                onChange={(e) => setFeedbackUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] text-xs font-mono"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1.5">Tông màu biển in</label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'forest', label: 'Lục Bảo ROAR' },
                { id: 'espresso', label: 'Espresso Đen' },
                { id: 'cream', label: 'Kem Ngà Sang' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    theme === t.id
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'border-[#202020]/15 dark:border-white/15'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="w-full py-2.5 rounded-xl bg-[#00552B] text-white text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-[#004422] cursor-pointer"
          >
            <Printer className="w-4 h-4" /> In Biển Standee A5 / Lưu PDF
          </button>
        </div>
      </div>

      {/* Live Printable A5 Standee Preview */}
      <div className="lg:col-span-7 flex justify-center">
        <div
          className={`w-full max-w-[460px] rounded-2xl border-2 p-6 sm:p-7 shadow-xl space-y-5 text-center ${themeClass}`}
        >
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.2em] font-bold text-[#C6A667]">{cafeName}</p>
            <h3 className="text-xl sm:text-2xl font-extrabold leading-snug text-balance">{headline}</h3>
            <div className="flex items-center justify-center gap-1 pt-1 text-[#E5B84B]">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="w-5 h-5 fill-current" />
              ))}
            </div>
          </div>

          <div className={`grid gap-4 ${showPrivateFeedback ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
            {/* Primary Google Review QR */}
            <div className="rounded-xl bg-white text-[#1A1A1A] p-4 shadow-md flex flex-col items-center space-y-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#00552B]">
                Hài lòng? Đánh giá 5★
              </span>
              {reviewQr ? (
                <img src={reviewQr} alt="Google Maps Review QR" className="w-36 h-36 object-contain" />
              ) : (
                <div className="w-36 h-36 flex items-center justify-center text-xs text-neutral-400">QR</div>
              )}
              <span className="text-[11px] font-semibold text-[#202020]/75">Quét bằng Camera để đánh giá Google Maps</span>
            </div>

            {/* Optional Private Owner Feedback QR */}
            {showPrivateFeedback && (
              <div className="rounded-xl bg-white/95 text-[#1A1A1A] p-4 shadow-md flex flex-col items-center space-y-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#8C6A2B] inline-flex items-center gap-1">
                  <MessageSquareHeart className="w-3.5 h-3.5" /> Cần cải thiện?
                </span>
                {feedbackQr ? (
                  <img src={feedbackQr} alt="Private Feedback QR" className="w-36 h-36 object-contain" />
                ) : (
                  <div className="w-36 h-36 flex items-center justify-center text-xs text-neutral-400">QR</div>
                )}
                <span className="text-[11px] font-semibold text-[#202020]/75">Gửi góp ý trực tiếp đến Quản lý quán</span>
              </div>
            )}
          </div>

          {incentiveText.trim() && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold border ${
                theme === 'cream'
                  ? 'bg-[#00552B]/8 border-[#00552B]/25 text-[#004A25]'
                  : 'bg-[#C6A667]/15 border-[#C6A667]/40 text-[#F4DFA8]'
              }`}
            >
              {incentiveText}
            </div>
          )}

          <PoweredByRoarFooter
            dark={theme !== 'cream'}
            light={theme === 'cream'}
            compact
            subtitle="F&B Partner"
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 14: MINI 1-PAGE MONTHLY CAFE P&L SNAPSHOT (/bao-cao-lai-lo-quan)
// ============================================================================
const PNL_STORAGE_KEY = 'roar_fnb_mini_pnl_v1';

interface PnlState {
  cafeName: string;
  monthLabel: string;
  revDineIn: number;
  revDeliveryNet: number;
  revRetailOther: number;
  costCogs: number;
  costLabor: number;
  costRent: number;
  costUtilities: number;
  costMarketing: number;
  costOther: number;
}

const DEFAULT_PNL: PnlState = {
  cafeName: 'ROAR Partner Café',
  monthLabel: new Date().toISOString().slice(0, 7),
  revDineIn: 145000000,
  revDeliveryNet: 42000000,
  revRetailOther: 13000000,
  costCogs: 58000000,
  costLabor: 40000000,
  costRent: 28000000,
  costUtilities: 11000000,
  costMarketing: 8000000,
  costOther: 6000000,
};

export const MiniCafePnlTool: React.FC = () => {
  const { showToast, formatPrice } = useStore();
  const [pnl, setPnl] = useState<PnlState>(() => {
    try {
      const raw = localStorage.getItem(PNL_STORAGE_KEY);
      if (raw) return { ...DEFAULT_PNL, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_PNL;
  });

  useEffect(() => {
    try {
      localStorage.setItem(PNL_STORAGE_KEY, JSON.stringify(pnl));
    } catch {
      // ignore
    }
  }, [pnl]);

  const calc = useMemo(() => {
    const totalRev = pnl.revDineIn + pnl.revDeliveryNet + pnl.revRetailOther;
    const grossProfit = totalRev - pnl.costCogs;
    const totalOpex = pnl.costLabor + pnl.costRent + pnl.costUtilities + pnl.costMarketing + pnl.costOther;
    const totalExpense = pnl.costCogs + totalOpex;
    const netProfit = totalRev - totalExpense;
    const pct = (v: number) => (totalRev > 0 ? (v / totalRev) * 100 : 0);

    const cogsPct = pct(pnl.costCogs);
    const laborPct = pct(pnl.costLabor);
    const rentPct = pct(pnl.costRent);
    const netPct = pct(netProfit);
    const primeCostPct = cogsPct + laborPct; // Industry golden rule: Prime Cost <= 55%

    const benchmarks = [
      { label: 'Nguyên liệu (COGS)', value: pnl.costCogs, pct: cogsPct, target: '≤ 32%', ok: cogsPct <= 32, color: '#00552B' },
      { label: 'Nhân sự (Labor)', value: pnl.costLabor, pct: laborPct, target: '≤ 22%', ok: laborPct <= 22, color: '#0284C7' },
      { label: 'Mặt bằng (Rent)', value: pnl.costRent, pct: rentPct, target: '≤ 15%', ok: rentPct <= 15, color: '#D97706' },
      { label: 'Điện / Nước / Vận hành', value: pnl.costUtilities + pnl.costOther, pct: pct(pnl.costUtilities + pnl.costOther), target: '≤ 10%', ok: pct(pnl.costUtilities + pnl.costOther) <= 10, color: '#7C3AED' },
      { label: 'Marketing / Ads', value: pnl.costMarketing, pct: pct(pnl.costMarketing), target: '≤ 6%', ok: pct(pnl.costMarketing) <= 6, color: '#C6A667' },
    ];

    return { totalRev, grossProfit, totalOpex, totalExpense, netProfit, cogsPct, laborPct, rentPct, netPct, primeCostPct, benchmarks };
  }, [pnl]);

  const handleExportCsv = () => {
    downloadCsv(`roar-cafe-pnl-${pnl.monthLabel}.csv`, [
      ['Báo cáo Lãi/Lỗ (P&L) Tháng', pnl.monthLabel, pnl.cafeName],
      ['Hạng mục', 'Số tiền (VND)', '% Doanh thu'],
      ['Doanh thu tại quán & mang đi', pnl.revDineIn, `${((pnl.revDineIn / Math.max(1, calc.totalRev)) * 100).toFixed(1)}%`],
      ['Doanh thu App giao hàng (Net)', pnl.revDeliveryNet, `${((pnl.revDeliveryNet / Math.max(1, calc.totalRev)) * 100).toFixed(1)}%`],
      ['Doanh thu bán hạt / bánh / khác', pnl.revRetailOther, `${((pnl.revRetailOther / Math.max(1, calc.totalRev)) * 100).toFixed(1)}%`],
      ['TỔNG DOANH THU', calc.totalRev, '100.0%'],
      ['Chi phí nguyên liệu (COGS)', pnl.costCogs, `${calc.cogsPct.toFixed(1)}%`],
      ['LỢI NHUẬN GỘP', calc.grossProfit, `${(100 - calc.cogsPct).toFixed(1)}%`],
      ['Nhân sự (Lương + Thưởng)', pnl.costLabor, `${calc.laborPct.toFixed(1)}%`],
      ['Thuê mặt bằng', pnl.costRent, `${calc.rentPct.toFixed(1)}%`],
      ['Điện / Nước / Internet', pnl.costUtilities, `${((pnl.costUtilities / Math.max(1, calc.totalRev)) * 100).toFixed(1)}%`],
      ['Marketing / Quảng cáo', pnl.costMarketing, `${((pnl.costMarketing / Math.max(1, calc.totalRev)) * 100).toFixed(1)}%`],
      ['Chi phí khác / Bảo trì', pnl.costOther, `${((pnl.costOther / Math.max(1, calc.totalRev)) * 100).toFixed(1)}%`],
      ['LỢI NHUẬN RÒNG (NET PROFIT)', calc.netProfit, `${calc.netPct.toFixed(1)}%`],
    ]);
    showToast('Đã xuất file CSV Báo cáo P&L tháng!');
  };

  const handleSyncPosToPnl = () => {
    try {
      const raw = localStorage.getItem(FNB_POS_DAILY_SYNC_KEY);
      if (!raw) {
        showToast('Chưa có dữ liệu đơn hàng Mini POS hôm nay để đồng bộ.');
        return;
      }
      const payload = JSON.parse(raw) as PosDailySyncPayload;
      if (!payload || payload.totalRevenue <= 0) {
        showToast('Mini POS hôm nay chưa ghi nhận doanh thu.');
        return;
      }
      const projectedMonthly = Math.round(payload.totalRevenue * 30);
      setPnl((prev) => ({ ...prev, revDineIn: projectedMonthly }));
      showToast(
        `Đã quy đổi doanh thu Mini POS hôm nay (${formatPrice(payload.totalRevenue)} × 30 ngày) = ${formatPrice(projectedMonthly)} vào P&L!`
      );
    } catch {
      showToast('Không thể đọc dữ liệu đồng bộ Mini POS.');
    }
  };

  const handleSyncUtilityToPnl = () => {
    try {
      const raw = localStorage.getItem(FNB_UTILITY_SYNC_KEY);
      if (!raw) {
        showToast('Hãy mở công cụ Ước tính Điện/Nước & Khấu hao để tính trước.');
        return;
      }
      const payload = JSON.parse(raw) as UtilitySyncPayload;
      const utilitiesTotal = Math.round((payload.monthlyElectricityVnd || 0) + (payload.monthlyWaterIceVnd || 0));
      const depTotal = Math.round(payload.monthlyDepreciationVnd || 0);
      setPnl((prev) => ({
        ...prev,
        costUtilities: utilitiesTotal > 0 ? utilitiesTotal : prev.costUtilities,
        costOther: depTotal > 0 ? depTotal : prev.costOther,
      }));
      showToast(
        `Đã đồng bộ Điện/Nước/Đá (${formatPrice(utilitiesTotal)}) & Khấu hao (${formatPrice(depTotal)}) vào P&L!`
      );
    } catch {
      showToast('Không thể đọc dữ liệu Điện/Nước & Thiết bị.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#00552B] dark:text-[#C6A667]">
              1-Page F&amp;B Financial Health
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-white">
              Báo Cáo Lãi/Lỗ Quán Nhanh Theo Tháng (Mini Café P&amp;L)
            </h2>
            <p className="text-xs sm:text-sm text-[#202020]/65 dark:text-white/65 max-w-2xl">
              Nhập tổng doanh thu và các nhóm chi phí chính trong tháng để xem ngay Lãi ròng, Prime Cost
              (COGS + Lương) và so sánh với tỷ lệ vàng của ngành F&amp;B.
            </p>
          </div>
          <div className="print:hidden flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncPosToPnl}
              className="px-3 py-2 rounded-xl border border-[#00552B]/25 bg-[#00552B]/8 text-[#00552B] dark:text-[#7CE0A3] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#00552B]/15 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Kéo DT Mini POS (×30d)
            </button>
            <button
              type="button"
              onClick={handleSyncUtilityToPnl}
              className="px-3 py-2 rounded-xl border border-[#C6A667]/40 bg-[#C6A667]/12 text-[#7A5B1F] dark:text-[#E6C987] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#C6A667]/20 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" /> Kéo Điện/Nước &amp; Khấu hao
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#00552B]/5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Xuất CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#004422] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> In P&amp;L PDF
            </button>
            <button
              type="button"
              onClick={() => {
                setPnl(DEFAULT_PNL);
                showToast('Đã khôi phục số liệu P&L mẫu.');
              }}
              className="px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Mẫu
            </button>
          </div>
        </div>

        {/* Top Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1813] border border-[#202020]/8 dark:border-white/8 p-3.5">
            <p className="text-[11px] text-[#202020]/60 dark:text-white/60">Tổng doanh thu tháng</p>
            <p className="text-lg font-bold font-mono tabular-nums text-[#202020] dark:text-white mt-0.5">
              {formatPrice(calc.totalRev)}
            </p>
            <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-0.5">Tháng {pnl.monthLabel}</p>
          </div>
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1813] border border-[#202020]/8 dark:border-white/8 p-3.5">
            <p className="text-[11px] text-[#202020]/60 dark:text-white/60">Prime Cost (COGS + Lương)</p>
            <p
              className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                calc.primeCostPct <= 55 ? 'text-[#00552B] dark:text-[#7CE0A3]' : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {calc.primeCostPct.toFixed(1)}%
            </p>
            <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-0.5">Chuẩn khỏe: ≤ 55% DT</p>
          </div>
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1813] border border-[#202020]/8 dark:border-white/8 p-3.5">
            <p className="text-[11px] text-[#202020]/60 dark:text-white/60">Tổng chi phí vận hành</p>
            <p className="text-lg font-bold font-mono tabular-nums text-[#202020] dark:text-white mt-0.5">
              {formatPrice(calc.totalExpense)}
            </p>
            <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-0.5">
              Lãi gộp: {formatPrice(calc.grossProfit)}
            </p>
          </div>
          <div
            className={`rounded-xl border p-3.5 ${
              calc.netProfit >= 0
                ? 'bg-[#00552B]/8 dark:bg-[#00552B]/25 border-[#00552B]/30'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/40'
            }`}
          >
            <p className="text-[11px] text-[#202020]/65 dark:text-white/65">Lợi nhuận ròng (Net Profit)</p>
            <p
              className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                calc.netProfit >= 0 ? 'text-[#00552B] dark:text-[#7CE0A3]' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatPrice(calc.netProfit)}
            </p>
            <p className="text-[11px] font-semibold mt-0.5 tabular-nums">
              Biên lãi ròng: {calc.netPct.toFixed(1)}% (Chuẩn ≥ 15%)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Editable Inputs */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 bg-[#FCFBF8] dark:bg-[#0E1813] space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                1. Doanh thu tháng (VND)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#202020]/65 dark:text-white/65 mb-1">Tên quán</label>
                  <input
                    type="text"
                    value={pnl.cafeName}
                    onChange={(e) => setPnl((p) => ({ ...p, cafeName: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#202020]/65 dark:text-white/65 mb-1">Kỳ báo cáo (Tháng)</label>
                  <input
                    type="month"
                    value={pnl.monthLabel}
                    onChange={(e) => setPnl((p) => ({ ...p, monthLabel: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono"
                  />
                </div>
              </div>
              {([
                { key: 'revDineIn', label: 'Tại quán & Mang đi' },
                { key: 'revDeliveryNet', label: 'App Giao Hàng (Thực nhận sau CK)' },
                { key: 'revRetailOther', label: 'Bán hạt rang / Bánh / Khác' },
              ] as const).map((f) => (
                <div key={f.key} className="flex items-center justify-between gap-3">
                  <label className="text-xs font-medium">{f.label}</label>
                  <VndNumberInput
                    value={pnl[f.key]}
                    onChangeValue={(next) => setPnl((prev) => ({ ...prev, [f.key]: next }))}
                    className="w-40 text-right px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono font-semibold tabular-nums"
                  />
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 bg-[#FCFBF8] dark:bg-[#0E1813] space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                2. Chi phí vận hành tháng (VND)
              </h3>
              {([
                { key: 'costCogs', label: 'Nguyên liệu pha chế (COGS)' },
                { key: 'costLabor', label: 'Lương, thưởng & BH nhân sự' },
                { key: 'costRent', label: 'Tiền thuê mặt bằng' },
                { key: 'costUtilities', label: 'Điện, nước, Wi-Fi, rác, POS' },
                { key: 'costMarketing', label: 'Marketing, Ads, Khuyến mãi' },
                { key: 'costOther', label: 'Bảo trì máy móc & chi phí khác' },
              ] as const).map((f) => (
                <div key={f.key} className="flex items-center justify-between gap-3">
                  <label className="text-xs font-medium">{f.label}</label>
                  <VndNumberInput
                    value={pnl[f.key]}
                    onChangeValue={(next) => setPnl((prev) => ({ ...prev, [f.key]: next }))}
                    className="w-40 text-right px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono font-semibold tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Benchmark Health Diagnostic */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 bg-[#FCFBF8] dark:bg-[#0E1813] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#202020] dark:text-white inline-flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                  Chẩn Đoán Tỷ Trọng Chi Phí Chuẩn F&amp;B
                </h3>
              </div>

              <div className="space-y-3.5">
                {calc.benchmarks.map((b) => (
                  <div key={b.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{b.label}</span>
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="text-[#202020]/65 dark:text-white/65">{formatPrice(b.value)}</span>
                        <span className={`font-bold ${b.ok ? 'text-[#00552B] dark:text-[#7CE0A3]' : 'text-rose-600 dark:text-rose-400'}`}>
                          {b.pct.toFixed(1)}%
                        </span>
                        <span className="text-[10px] text-[#202020]/50 dark:text-white/50">({b.target})</span>
                      </div>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, b.pct * 1.6)}%`,
                          backgroundColor: b.ok ? b.color : '#E11D48',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div
                className={`rounded-xl p-3.5 border text-xs space-y-1 ${
                  calc.netPct >= 15
                    ? 'bg-[#00552B]/8 border-[#00552B]/25 text-[#003D1F] dark:text-[#D9F5E4]'
                    : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/40 text-amber-950 dark:text-amber-200'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  {calc.netPct >= 15 ? (
                    <CheckCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#7CE0A3]" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                  )}
                  <span>
                    {calc.netPct >= 20
                      ? 'Sức khỏe tài chính Xuất Sắc (Biên lãi ròng ≥ 20%)'
                      : calc.netPct >= 15
                        ? 'Vận hành Khỏe Mạnh (Đạt chuẩn lãi ròng 15%–20%)'
                        : calc.netProfit > 0
                          ? 'Biên lãi ròng mỏng — Cần siết Prime Cost (COGS + Lương)'
                          : 'Quán đang âm dòng tiền — Cần rà soát ngay mặt bằng & định lượng'}
                  </span>
                </div>
                <p className="opacity-85 leading-relaxed">
                  {calc.cogsPct > 32
                    ? '• Tỷ lệ nguyên liệu đang vượt 32%: rà soát lại hao hụt quầy bar và Ma trận Menu để tăng giá các món Ngựa thồ.'
                    : calc.laborPct > 22
                      ? '• Quỹ lương đang vượt 22%: tối ưu lại lịch ca part-time giờ thấp điểm.'
                      : '• Cấu trúc chi phí cốt lõi đang cân bằng tốt. Có thể cân nhắc trích 3–5% tái đầu tư Loyalty & Google Maps.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <PoweredByRoarFooter />
      </div>
    </div>
  );
};

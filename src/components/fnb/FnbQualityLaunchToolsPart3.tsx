import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Coffee,
  Gauge,
  Plus,
  Printer,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { PoweredByRoarFooter } from './FnbOpsToolsPart1';
import { VndNumberInput } from './fnbPrintUtils';

// ============================================================================
// TOOL 7: DAILY ESPRESSO DIAL-IN LOG (/so-dial-in-espresso)
// ============================================================================
const DIALIN_STORAGE_KEY = 'roar_fnb_espresso_dialin_v1';

interface DialInEntry {
  id: string;
  timestamp: string;
  barista: string;
  beanName: string;
  grindSetting: string;
  doseG: number;
  yieldG: number;
  shotSec: number;
  tempC: number;
  taste: 'balanced' | 'sour_under' | 'bitter_over' | 'weak_channel';
  notes: string;
  approved: boolean;
}

const ROAR_BEAN_PRESETS = [
  'ROAR House Blend (70% Robusta Honey / 30% Arabica)',
  'ROAR Fine Robusta Honey Đắk Lắk (S18)',
  'ROAR Arabica Cầu Đất Washed 1.550m',
  'ROAR Culi Robusta Đậm Vị Gu Việt',
];

export const DailyDialInLogTool: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useStore();

  const [barista, setBarista] = useState('Barista Ca Sáng');
  const [beanName, setBeanName] = useState(ROAR_BEAN_PRESETS[0]);
  const [grindSetting, setGrindSetting] = useState('2.4');
  const [doseG, setDoseG] = useState(18);
  const [yieldG, setYieldG] = useState(36);
  const [shotSec, setShotSec] = useState(27);
  const [tempC, setTempC] = useState(93);
  const [taste, setTaste] = useState<DialInEntry['taste']>('balanced');
  const [notes, setNotes] = useState('Crema hạt dẻ dày, hậu ngọt chocolate, đạt chuẩn phục vụ.');

  const [entries, setEntries] = useState<DialInEntry[]>(() => {
    try {
      const raw = localStorage.getItem(DIALIN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'd-demo-1',
        timestamp: new Date().toLocaleString('vi-VN'),
        barista: 'Barista Trưởng',
        beanName: ROAR_BEAN_PRESETS[0],
        grindSetting: '2.4',
        doseG: 18,
        yieldG: 36,
        shotSec: 27,
        tempC: 93,
        taste: 'balanced',
        notes: 'Crema đẹp, ngọt hậu caramel — Khóa cỡ xay cho ca sáng.',
        approved: true,
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(DIALIN_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore
    }
  }, [entries]);

  const brewRatio = doseG > 0 ? (yieldG / doseG).toFixed(2) : '0.00';

  const coachingTip = useMemo(() => {
    if (taste === 'sour_under' || shotSec < 22) {
      return {
        tone: 'warn',
        text: t(
          'Chiết xuất nhanh / chua gắt (Under-extracted): Hãy chỉnh MỊN hơn 1–2 nấc trên máy xay, tăng nhẹ liều thêm +0.5g hoặc nâng nhiệt lên 93–94°C để kéo thời gian về 25–30 giây.',
          'Under-extracted / fast shot: Grind finer by 1–2 steps, increase dose +0.5g, or bump brew temp to 93–94°C to hit 25–30s.'
        ),
      };
    }
    if (taste === 'bitter_over' || shotSec > 34) {
      return {
        tone: 'warn',
        text: t(
          'Chiết xuất chậm / đắng gắt (Over-extracted): Hãy chỉnh THÔ hơn 1–2 nấc, giảm nhẹ liều -0.5g hoặc hạ nhiệt xuống 91–92°C để giữ độ ngọt sạch.',
          'Over-extracted / slow shot: Grind coarser by 1–2 steps, drop dose -0.5g, or lower temp to 91–92°C.'
        ),
      };
    }
    if (taste === 'weak_channel') {
      return {
        tone: 'warn',
        text: t(
          'Dòng chảy loãng / có dấu hiệu Channeling: Kiểm tra phân bổ bột (WDT), nén phẳng lực đều 15kg và cân lại liều bột cho khít giỏ lọc.',
          'Weak / Channeling detected: Re-check WDT distribution, level tamping pressure, and basket headspace.'
        ),
      };
    }
    return {
      tone: 'ok',
      text: t(
        `Thông số chuẩn đẹp (Tỷ lệ 1:${brewRatio} trong ${shotSec}s ở ${tempC}°C)! Có thể chốt sổ và mở bán ca này.`,
        `Dialed in cleanly (1:${brewRatio} in ${shotSec}s at ${tempC}°C)! Ready for service.`
      ),
    };
  }, [brewRatio, shotSec, t, taste, tempC]);

  const handleLogShot = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: DialInEntry = {
      id: `d-${Date.now()}`,
      timestamp: new Date().toLocaleString('vi-VN'),
      barista: barista.trim() || 'Barista',
      beanName: beanName.trim() || ROAR_BEAN_PRESETS[0],
      grindSetting: grindSetting.trim() || '-',
      doseG,
      yieldG,
      shotSec,
      tempC,
      taste,
      notes: notes.trim(),
      approved: taste === 'balanced' && shotSec >= 22 && shotSec <= 34,
    };
    setEntries((prev) => [entry, ...prev].slice(0, 40));
    showToast(t('Đã ghi nhận bản hiệu chỉnh Espresso vào sổ quầy!', 'Logged Espresso dial-in entry!'));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Shot Logger */}
      <form
        onSubmit={handleLogShot}
        className="lg:col-span-5 print:hidden bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3.5 text-xs"
      >
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <Sliders className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
          {t('Ghi Sổ Hiệu Chỉnh Espresso Sáng (Dial-In)', 'Log Morning Espresso Dial-In')}
        </h3>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] opacity-70 mb-0.5">{t('Barista thực hiện', 'Barista')}</label>
            <input type="text" value={barista} onChange={(e) => setBarista(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-semibold" />
          </div>
          <div>
            <label className="block text-[10px] opacity-70 mb-0.5">{t('Cỡ xay trên máy (Grind)', 'Grinder Setting')}</label>
            <input type="text" value={grindSetting} onChange={(e) => setGrindSetting(e.target.value)} placeholder="2.4" className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold text-center" />
          </div>
        </div>

        <div>
          <label className="block text-[10px] opacity-70 mb-0.5">{t('Dòng hạt / Lô rang đang dùng', 'Coffee Bean / Roast Batch')}</label>
          <select value={beanName} onChange={(e) => setBeanName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-semibold">
            {ROAR_BEAN_PRESETS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-4 gap-2">
          <div>
            <label className="block text-[10px] opacity-70 mb-0.5">Dose (g)</label>
            <input type="number" step={0.5} value={doseG} onChange={(e) => setDoseG(Number(e.target.value) || 18)} className="w-full px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-center font-bold" />
          </div>
          <div>
            <label className="block text-[10px] opacity-70 mb-0.5">Yield (g)</label>
            <input type="number" step={1} value={yieldG} onChange={(e) => setYieldG(Number(e.target.value) || 36)} className="w-full px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-center font-bold" />
          </div>
          <div>
            <label className="block text-[10px] opacity-70 mb-0.5">Time (s)</label>
            <input type="number" value={shotSec} onChange={(e) => setShotSec(Number(e.target.value) || 27)} className="w-full px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-center font-bold" />
          </div>
          <div>
            <label className="block text-[10px] opacity-70 mb-0.5">Temp (°C)</label>
            <input type="number" step={0.5} value={tempC} onChange={(e) => setTempC(Number(e.target.value) || 93)} className="w-full px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-center font-bold" />
          </div>
        </div>

        <div>
          <label className="block text-[10px] opacity-70 mb-1">{t('Cảm quan thử nếm (Taste Diagnosis)', 'Sensory Evaluation')}</label>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['balanced', t('Cân bằng · Ngọt hậu ✓', 'Balanced · Sweet ✓')],
                ['sour_under', t('Chua gắt · Chiết thiếu', 'Sour · Under')],
                ['bitter_over', t('Đắng khét · Chiết quá', 'Bitter · Over')],
                ['weak_channel', t('Loãng · Channeling', 'Weak · Channeling')],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTaste(k)}
                className={`px-2.5 py-2 rounded-lg text-[11px] font-bold cursor-pointer border ${
                  taste === k
                    ? 'bg-[#00552B] text-white border-[#00552B]'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Smart Coach Feedback */}
        <div
          className={`rounded-xl p-3 border text-[11px] leading-relaxed ${
            coachingTip.tone === 'ok'
              ? 'bg-[#00552B]/10 border-[#00552B]/30 text-[#003D25] dark:text-[#7CE0A6]'
              : 'bg-amber-500/12 border-amber-500/35 text-amber-800 dark:text-amber-200'
          }`}
        >
          <p className="font-bold flex items-center gap-1 mb-0.5">
            <Gauge className="w-3.5 h-3.5" /> {t(`Gợi ý chỉnh máy (Ratio 1:${brewRatio}):`, `Dial-In Coach (Ratio 1:${brewRatio}):`)}
          </p>
          <p>{coachingTip.text}</p>
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('Ghi chú thêm về thời tiết, độ ẩm, hương vị...', 'Notes on humidity, crema, flavor...')}
          className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
        />

        <button
          type="submit"
          className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> {t('Lưu Bản Chốt Cỡ Xay Hôm Nay', 'Save Today’s Dial-In Record')}
        </button>
      </form>

      {/* Right: Persistent Dial-In History Sheet */}
      <div className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#202020]/10 dark:border-white/10 pb-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#E6C987] font-bold">
              ESPRESSO QUALITY CONTROL LOG
            </p>
            <h3 className="text-base font-bold">{t(`Nhật Ký Chốt Cỡ Xay Quầy Bar (${entries.length})`, `Bar Dial-In History (${entries.length})`)}</h3>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="print:hidden px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> {t('In Sổ Dial-In', 'Print Log')}
          </button>
        </div>

        <div className="space-y-2.5">
          {entries.map((en) => {
            const ratio = en.doseG > 0 ? (en.yieldG / en.doseG).toFixed(2) : '0';
            return (
              <div
                key={en.id}
                className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/70 dark:bg-[#0E1512] p-3.5 space-y-1.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#00552B] dark:text-[#E6C987]">{en.beanName}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        en.approved
                          ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0A6]'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {en.approved ? t('Đạt chuẩn ✓', 'Approved ✓') : t('Đang tinh chỉnh', 'Adjusting')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] opacity-65">
                    <span>{en.barista} · {en.timestamp}</span>
                    <button
                      type="button"
                      onClick={() => setEntries((prev) => prev.filter((x) => x.id !== en.id))}
                      className="print:hidden hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 font-mono text-[11px] font-bold">
                  <span className="px-2 py-0.5 rounded bg-white dark:bg-[#16221C]">Grind: {en.grindSetting}</span>
                  <span className="px-2 py-0.5 rounded bg-white dark:bg-[#16221C]">{en.doseG}g → {en.yieldG}g (1:{ratio})</span>
                  <span className="px-2 py-0.5 rounded bg-white dark:bg-[#16221C]">{en.shotSec}s · {en.tempC}°C</span>
                </div>
                {en.notes && <p className="text-[11px] opacity-75 italic">“{en.notes}”</p>}
              </div>
            );
          })}
        </div>

        <PoweredByRoarFooter />
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 8: NEW CAFE CAPEX & PAYBACK PLANNER (/du-toan-mo-quan-capex)
// ============================================================================
interface CapexLine {
  id: string;
  label: string;
  amountVnd: number;
}

const CAPEX_MODELS: Record<
  'kiosk' | 'small_cafe' | 'specialty_lounge',
  {
    nameVi: string;
    nameEn: string;
    cupsDay: number;
    avgTicket: number;
    cogsPct: number;
    rentMonth: number;
    staffMonth: number;
    otherOpexMonth: number;
    lines: CapexLine[];
  }
> = {
  kiosk: {
    nameVi: 'Mô hình Take-Away / Kiosk (60–90tr)',
    nameEn: 'Take-Away / Kiosk (60–90M)',
    cupsDay: 90,
    avgTicket: 28000,
    cogsPct: 30,
    rentMonth: 8000000,
    staffMonth: 12000000,
    otherOpexMonth: 4500000,
    lines: [
      { id: 'c1', label: 'Đặt cọc mặt bằng (2 tháng)', amountVnd: 16000000 },
      { id: 'c2', label: 'Quầy xe gỗ/inox, bảng hiệu, đèn LED', amountVnd: 18000000 },
      { id: 'c3', label: 'Máy pha 1 Group + Máy xay + Lọc nước', amountVnd: 32000000 },
      { id: 'c4', label: 'Nguyên liệu khởi đầu (Hạt ROAR, sữa, ly)', amountVnd: 8000000 },
      { id: 'c5', label: 'Quỹ dự phòng vận hành 2 tháng đầu', amountVnd: 15000000 },
    ],
  },
  small_cafe: {
    nameVi: 'Quán Cà Phê Phố 40–60m² (220–350tr)',
    nameEn: 'Neighborhood Cafe 40–60m²',
    cupsDay: 140,
    avgTicket: 42000,
    cogsPct: 28,
    rentMonth: 22000000,
    staffMonth: 28000000,
    otherOpexMonth: 12000000,
    lines: [
      { id: 'c1', label: 'Đặt cọc mặt bằng (3 tháng)', amountVnd: 66000000 },
      { id: 'c2', label: 'Cải tạo, sơn sửa, ánh sáng, máy lạnh', amountVnd: 75000000 },
      { id: 'c3', label: 'Máy pha 2 Group + 2 Máy xay + Tủ mát + Lọc RO', amountVnd: 85000000 },
      { id: 'c4', label: 'Bàn ghế, quầy bar, ly tách, POS', amountVnd: 45000000 },
      { id: 'c5', label: 'Nguyên liệu đầu kỳ & Marketing khai trương', amountVnd: 20000000 },
      { id: 'c6', label: 'Quỹ dự phòng lưu động 3 tháng', amountVnd: 45000000 },
    ],
  },
  specialty_lounge: {
    nameVi: 'Specialty Lounge 100–150m² (700tr–1.1 tỷ)',
    nameEn: 'Specialty Lounge 100–150m²',
    cupsDay: 240,
    avgTicket: 58000,
    cogsPct: 26,
    rentMonth: 55000000,
    staffMonth: 65000000,
    otherOpexMonth: 28000000,
    lines: [
      { id: 'c1', label: 'Đặt cọc mặt bằng (3 tháng)', amountVnd: 165000000 },
      { id: 'c2', label: 'Thiết kế kiến trúc & Thi công nội thất cao cấp', amountVnd: 320000000 },
      { id: 'c3', label: 'Dàn máy Espresso Specialty + Grinder + Máy làm đá', amountVnd: 195000000 },
      { id: 'c4', label: 'Nội thất, âm thanh, POS, camera, máy lạnh', amountVnd: 120000000 },
      { id: 'c5', label: 'Nguyên liệu khởi đầu & Launch Campaign', amountVnd: 45000000 },
      { id: 'c6', label: 'Vốn lưu động dự phòng 3 tháng', amountVnd: 100000000 },
    ],
  },
};

export const CafeCapexPaybackPlanner: React.FC = () => {
  const { t, localePath } = useI18n();
  const [modelKey, setModelKey] = useState<'kiosk' | 'small_cafe' | 'specialty_lounge'>('small_cafe');
  const [lines, setLines] = useState<CapexLine[]>(CAPEX_MODELS.small_cafe.lines);
  const [cupsDay, setCupsDay] = useState(CAPEX_MODELS.small_cafe.cupsDay);
  const [avgTicket, setAvgTicket] = useState(CAPEX_MODELS.small_cafe.avgTicket);
  const [cogsPct, setCogsPct] = useState(CAPEX_MODELS.small_cafe.cogsPct);
  const [rentMonth, setRentMonth] = useState(CAPEX_MODELS.small_cafe.rentMonth);
  const [staffMonth, setStaffMonth] = useState(CAPEX_MODELS.small_cafe.staffMonth);
  const [otherOpexMonth, setOtherOpexMonth] = useState(CAPEX_MODELS.small_cafe.otherOpexMonth);
  const [newCapexLabel, setNewCapexLabel] = useState('');
  const [newCapexAmount, setNewCapexAmount] = useState('10000000');

  const applyModel = (key: 'kiosk' | 'small_cafe' | 'specialty_lounge') => {
    const m = CAPEX_MODELS[key];
    setModelKey(key);
    setLines(m.lines.map((l) => ({ ...l })));
    setCupsDay(m.cupsDay);
    setAvgTicket(m.avgTicket);
    setCogsPct(m.cogsPct);
    setRentMonth(m.rentMonth);
    setStaffMonth(m.staffMonth);
    setOtherOpexMonth(m.otherOpexMonth);
  };

  const metrics = useMemo(() => {
    const totalCapex = lines.reduce((s, l) => s + l.amountVnd, 0);
    const monthlyRev = cupsDay * avgTicket * 30;
    const grossProfitMonth = monthlyRev * (1 - cogsPct / 100);
    const totalOpexMonth = rentMonth + staffMonth + otherOpexMonth;
    const netProfitMonth = Math.round(grossProfitMonth - totalOpexMonth);
    const grossMarginPerCup = avgTicket * (1 - cogsPct / 100);
    const breakEvenCupsDay = grossMarginPerCup > 0 ? Math.ceil(totalOpexMonth / 30 / grossMarginPerCup) : 0;
    const paybackMonths = netProfitMonth > 0 ? Math.round((totalCapex / netProfitMonth) * 10) / 10 : null;
    const roiYear1Pct = totalCapex > 0 ? Math.round(((netProfitMonth * 12) / totalCapex) * 1000) / 10 : 0;
    return {
      totalCapex,
      monthlyRev,
      totalOpexMonth,
      netProfitMonth,
      breakEvenCupsDay,
      paybackMonths,
      roiYear1Pct,
    };
  }, [avgTicket, cogsPct, cupsDay, lines, otherOpexMonth, rentMonth, staffMonth]);

  const handleAddCapex = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCapexLabel.trim()) return;
    setLines((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, label: newCapexLabel.trim(), amountVnd: Math.max(0, Number(newCapexAmount) || 0) },
    ]);
    setNewCapexLabel('');
  };

  return (
    <div className="space-y-5">
      {/* Model Selector */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4">
        <div className="flex flex-wrap gap-2">
          {(['kiosk', 'small_cafe', 'specialty_lounge'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => applyModel(k)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                modelKey === k
                  ? 'bg-[#00552B] text-white'
                  : 'bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10'
              }`}
            >
              {t(CAPEX_MODELS[k].nameVi, CAPEX_MODELS[k].nameEn)}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-xl bg-[#C6A667] text-[#141414] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" /> {t('In Hồ Sơ Dự Toán Mở Quán', 'Print Feasibility Plan')}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Itemized CAPEX & OPEX */}
        <div className="lg:col-span-6 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
            {t('1. Hạng Mục Đầu Tư Ban Đầu (CAPEX)', '1. Initial Setup Investment (CAPEX)')}
          </h3>

          <div className="space-y-2">
            {lines.map((l) => (
              <div key={l.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={l.label}
                  onChange={(e) => setLines((prev) => prev.map((x) => (x.id === l.id ? { ...x, label: e.target.value } : x)))}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512]"
                />
                <VndNumberInput
                  value={l.amountVnd}
                  onChangeValue={(next) =>
                    setLines((prev) => prev.map((x) => (x.id === l.id ? { ...x, amountVnd: next } : x)))
                  }
                  className="w-36 px-2.5 py-1.5 rounded-lg border border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold text-right tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setLines((prev) => prev.filter((x) => x.id !== l.id))}
                  className="print:hidden p-1 opacity-45 hover:opacity-100 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddCapex} className="print:hidden flex gap-2">
            <input
              type="text"
              value={newCapexLabel}
              onChange={(e) => setNewCapexLabel(e.target.value)}
              placeholder={t('Thêm hạng mục đầu tư khác...', 'Add custom CAPEX line...')}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent"
            />
            <VndNumberInput
              value={Number(newCapexAmount) || 0}
              onChangeValue={(next) => setNewCapexAmount(String(next))}
              className="w-32 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent font-mono text-right tabular-nums"
            />
            <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-bold cursor-pointer">
              +
            </button>
          </form>

          <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5">
            <h4 className="font-bold text-[#00552B] dark:text-[#E6C987]">
              {t('2. Dự Báo Doanh Thu & Chi Phí Vận Hành Tháng (OPEX)', '2. Monthly Revenue & OPEX Assumptions')}
            </h4>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] opacity-65">{t('Số ly/ngày', 'Cups/day')}</label>
                <VndNumberInput min={1} value={cupsDay} onChangeValue={setCupsDay} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold text-right tabular-nums" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Giá TB/ly (₫)', 'Avg Ticket (₫)')}</label>
                <VndNumberInput min={1000} value={avgTicket} onChangeValue={setAvgTicket} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold text-right tabular-nums" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Giá vốn COGS (%)', 'COGS (%)')}</label>
                <input type="number" min={10} max={70} value={cogsPct} onChange={(e) => setCogsPct(Math.max(10, Number(e.target.value) || 28))} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold text-right tabular-nums" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Thuê mặt bằng/th', 'Rent / mo')}</label>
                <VndNumberInput value={rentMonth} onChangeValue={setRentMonth} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right tabular-nums" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Quỹ lương/tháng', 'Payroll / mo')}</label>
                <VndNumberInput value={staffMonth} onChangeValue={setStaffMonth} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right tabular-nums" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Điện nước & MKT', 'Utils & MKT')}</label>
                <VndNumberInput value={otherOpexMonth} onChangeValue={setOtherOpexMonth} className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right tabular-nums" />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Payback Dashboard & Cashflow Projection */}
        <div className="lg:col-span-6 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#E6C987] font-bold">
              CAFE FEASIBILITY &amp; PAYBACK FORECAST
            </p>
            <h3 className="text-lg font-bold mt-0.5 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
              {t('Phân Tích Hoàn Vốn & Hiệu Quả Đầu Tư', 'Investment Payback & ROI Analysis')}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#0F241A] text-[#F8F5EF] p-4 border border-[#C6A667]/40">
              <p className="text-[10px] uppercase tracking-wider text-[#E6C987]">{t('Tổng Vốn Đầu Tư (CAPEX)', 'Total CAPEX')}</p>
              <p className="font-mono text-xl font-extrabold mt-1 tabular-nums">
                {metrics.totalCapex.toLocaleString('vi-VN')}₫
              </p>
            </div>
            <div className="rounded-xl bg-[#0F241A] text-[#F8F5EF] p-4 border border-[#C6A667]/40">
              <p className="text-[10px] uppercase tracking-wider text-[#E6C987]">{t('Thời Gian Hoàn Vốn', 'Payback Period')}</p>
              <p className="font-mono text-xl font-extrabold mt-1 tabular-nums text-[#7CE0A6]">
                {metrics.paybackMonths ? `${metrics.paybackMonths} ${t('tháng', 'months')}` : t('Chưa có lãi', 'Unprofitable')}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 border border-[#202020]/8 dark:border-white/8">
              <p className="text-[10px] opacity-65">{t('Doanh thu dự kiến / tháng', 'Monthly Revenue')}</p>
              <p className="font-mono font-bold text-base tabular-nums mt-0.5">{metrics.monthlyRev.toLocaleString('vi-VN')}₫</p>
            </div>
            <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 border border-[#202020]/8 dark:border-white/8">
              <p className="text-[10px] opacity-65">{t('Lợi nhuận ròng / tháng', 'Est. Net Profit / mo')}</p>
              <p
                className={`font-mono font-bold text-base tabular-nums mt-0.5 ${
                  metrics.netProfitMonth > 0 ? 'text-[#00552B] dark:text-[#7CE0A6]' : 'text-red-600'
                }`}
              >
                {metrics.netProfitMonth >= 0 ? '+' : ''}
                {metrics.netProfitMonth.toLocaleString('vi-VN')}₫
              </p>
            </div>
            <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 border border-[#202020]/8 dark:border-white/8">
              <p className="text-[10px] opacity-65">{t('Điểm hòa vốn vận hành', 'Break-Even Volume')}</p>
              <p className="font-mono font-bold text-base tabular-nums mt-0.5">
                {metrics.breakEvenCupsDay} {t('ly / ngày', 'cups / day')}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 border border-[#202020]/8 dark:border-white/8">
              <p className="text-[10px] opacity-65">{t('Tỷ suất sinh lời năm đầu (ROI)', 'Year-1 ROI')}</p>
              <p className="font-mono font-bold text-base tabular-nums text-[#00552B] dark:text-[#E6C987] mt-0.5">
                {metrics.roiYear1Pct}% / {t('năm', 'yr')}
              </p>
            </div>
          </div>

          {/* 12-Month Payback Progress Bar */}
          {metrics.paybackMonths && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>{t('Tỷ lệ thu hồi vốn sau 12 tháng đầu', 'Capital Recovered after 12 Months')}</span>
                <span className="font-mono text-[#00552B] dark:text-[#E6C987]">
                  {Math.min(100, Math.round((12 / metrics.paybackMonths) * 100))}%
                </span>
              </div>
              <div className="h-3 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#00552B] to-[#C6A667]"
                  style={{ width: `${Math.min(100, Math.round((12 / metrics.paybackMonths) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {/* B2B Sample Kit CTA */}
          <div className="print:hidden rounded-xl bg-gradient-to-r from-[#0F241A] to-[#1A3B2B] text-[#F8F5EF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#E6C987] flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> {t('Chuẩn bị mở quán? Nhận Bộ Mẫu Thử Hạt Rang ROAR B2B', 'Opening a Cafe? Request ROAR B2B Roast Sample Kit')}
              </p>
              <p className="text-[11px] text-[#F8F5EF]/80">
                {t('Đội ngũ Q-Grader ROAR hỗ trợ chọn gu hạt, set máy pha và tối ưu cost ly dưới 26%.', 'ROAR Q-Graders help dial your blend and keep cup COGS under 26%.')}
              </p>
            </div>
            <Link
              to={localePath('/mau-thu-b2b')}
              className="px-4 py-2 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-xs font-extrabold shrink-0 text-center"
            >
              {t('Đăng Ký Mẫu Thử B2B', 'Request Sample Kit')}
            </Link>
          </div>

          <PoweredByRoarFooter />
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { Award, Flame, Plus, Printer, Thermometer, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';

interface ScaScores {
  fragrance: number;
  flavor: number;
  aftertaste: number;
  acidity: number;
  body: number;
  balance: number;
  uniformity: number;
  cleanCup: number;
  sweetness: number;
  overall: number;
  defects: number;
}

interface CurvePoint {
  min: number;
  bt: number;
  ror: number;
  event?: string;
}

interface RoastQcSheet {
  id: number;
  qc_code: string;
  batch_code: string;
  product_name: string;
  origin_region: string;
  roaster_name: string;
  roast_date: string;
  charge_temp_c: number;
  turning_point_c: number;
  first_crack_sec: number;
  drop_time_sec: number;
  drop_temp_c: number;
  dtr_pct: number;
  sca_total: number;
  scores_json: string;
  curve_json: string;
  tasting_notes: string;
}

const DEFAULT_SCORES: ScaScores = {
  fragrance: 8.5,
  flavor: 8.5,
  aftertaste: 8.25,
  acidity: 8.5,
  body: 8.25,
  balance: 8.5,
  uniformity: 10,
  cleanCup: 10,
  sweetness: 10,
  overall: 8.5,
  defects: 0,
};

const RADAR_AXES: { key: keyof ScaScores; labelVi: string; labelEn: string }[] = [
  { key: 'fragrance', labelVi: 'Hương thơm', labelEn: 'Aroma' },
  { key: 'flavor', labelVi: 'Hương vị', labelEn: 'Flavor' },
  { key: 'aftertaste', labelVi: 'Hậu vị', labelEn: 'Aftertaste' },
  { key: 'acidity', labelVi: 'Độ chua', labelEn: 'Acidity' },
  { key: 'body', labelVi: 'Thể chất', labelEn: 'Body' },
  { key: 'balance', labelVi: 'Cân bằng', labelEn: 'Balance' },
  { key: 'overall', labelVi: 'Tổng thể', labelEn: 'Overall' },
];

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const ScaCuppingRoastLab: React.FC<{ adminMode?: boolean }> = ({ adminMode = false }) => {
  const { t } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [sheets, setSheets] = useState<RoastQcSheet[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [scores, setScores] = useState<ScaScores>(DEFAULT_SCORES);

  // New QC Log Form (Admin / Roaster mode)
  const [showCreate, setShowCreate] = useState(false);
  const [batchCode, setBatchCode] = useState('');
  const [productName, setProductName] = useState('');
  const [originRegion, setOriginRegion] = useState('Cầu Đất, Đà Lạt (1.550m)');
  const [chargeTemp, setChargeTemp] = useState(196);
  const [firstCrackSec, setFirstCrackSec] = useState(505);
  const [dropTimeSec, setDropTimeSec] = useState(620);
  const [dropTemp, setDropTemp] = useState(206.5);
  const [tastingNotes, setTastingNotes] = useState('');

  const loadSheets = async () => {
    try {
      const res = await apiFetch('/api/specialty/roast-qc');
      if (res.ok) {
        const d = await res.json();
        const list: RoastQcSheet[] = Array.isArray(d.sheets) ? d.sheets : [];
        setSheets(list);
        if (list.length > 0 && selectedId === null) {
          setSelectedId(list[0].id);
          try {
            const parsed = JSON.parse(list[0].scores_json || '{}');
            setScores({ ...DEFAULT_SCORES, ...parsed });
          } catch {
            setScores(DEFAULT_SCORES);
          }
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadSheets();
  }, []);

  const activeSheet = useMemo(
    () => sheets.find((s) => s.id === selectedId) || sheets[0] || null,
    [sheets, selectedId]
  );

  const handleSelectSheet = (sheet: RoastQcSheet) => {
    setSelectedId(sheet.id);
    try {
      setScores({ ...DEFAULT_SCORES, ...JSON.parse(sheet.scores_json || '{}') });
    } catch {
      setScores(DEFAULT_SCORES);
    }
  };

  const scaTotal = useMemo(() => {
    const sum =
      scores.fragrance +
      scores.flavor +
      scores.aftertaste +
      scores.acidity +
      scores.body +
      scores.balance +
      scores.uniformity +
      scores.cleanCup +
      scores.sweetness +
      scores.overall -
      scores.defects * 2;
    return Number(Math.max(0, Math.min(100, sum)).toFixed(2));
  }, [scores]);

  const scaGrade = useMemo(() => {
    if (scaTotal >= 90) return { label: 'Outstanding Specialty (90+)', tone: 'text-amber-500' };
    if (scaTotal >= 85) return { label: 'Excellent Specialty (85–89.9)', tone: 'text-emerald-600 dark:text-emerald-400' };
    if (scaTotal >= 80) return { label: 'Very Good Specialty (80–84.9)', tone: 'text-sky-600 dark:text-sky-400' };
    return { label: 'Commercial Grade (<80)', tone: 'text-zinc-500' };
  }, [scaTotal]);

  const curvePoints: CurvePoint[] = useMemo(() => {
    if (!activeSheet) return [];
    try {
      const parsed = JSON.parse(activeSheet.curve_json || '[]');
      return Array.isArray(parsed) && parsed.length > 1 ? parsed : [];
    } catch {
      return [];
    }
  }, [activeSheet]);

  // SVG Radar Chart Geometry
  const radarData = useMemo(() => {
    const cx = 130;
    const cy = 130;
    const maxR = 88;
    const n = RADAR_AXES.length;
    const pts = RADAR_AXES.map((ax, i) => {
      const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
      const val = Math.max(6, Math.min(10, Number(scores[ax.key]) || 7));
      const norm = (val - 6) / 4; // map 6..10 to 0..1
      const r = 18 + norm * (maxR - 18);
      return {
        ...ax,
        val,
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle),
        lx: cx + (maxR + 24) * Math.cos(angle),
        ly: cy + (maxR + 18) * Math.sin(angle),
        gx: cx + maxR * Math.cos(angle),
        gy: cy + maxR * Math.sin(angle),
      };
    });
    const polygon = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    return { cx, cy, maxR, pts, polygon };
  }, [scores]);

  // SVG Roast Curve Geometry
  const roastChart = useMemo(() => {
    if (curvePoints.length < 2) return null;
    const w = 520;
    const h = 210;
    const padL = 38;
    const padR = 32;
    const padT = 18;
    const padB = 28;
    const maxMin = Math.max(11, ...curvePoints.map((p) => p.min));
    const mapX = (m: number) => padL + (m / maxMin) * (w - padL - padR);
    const mapBtY = (bt: number) => h - padB - ((Math.max(60, Math.min(230, bt)) - 60) / 170) * (h - padT - padB);
    const mapRorY = (ror: number) => h - padB - (Math.max(0, Math.min(22, ror)) / 22) * (h - padT - padB);

    const btPath = curvePoints
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.min).toFixed(1)} ${mapBtY(p.bt).toFixed(1)}`)
      .join(' ');
    const rorPath = curvePoints
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.min).toFixed(1)} ${mapRorY(p.ror).toFixed(1)}`)
      .join(' ');
    return { w, h, padL, padR, padT, padB, btPath, rorPath, mapX, mapBtY, mapRorY };
  }, [curvePoints]);

  const handleSaveQcSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchCode.trim() || !productName.trim()) {
      showToast(t('Nhập mã mẻ rang và tên dòng cà phê.', 'Enter batch code and coffee name.'));
      return;
    }
    const fcMin = Number((firstCrackSec / 60).toFixed(1));
    const dropMin = Number((dropTimeSec / 60).toFixed(1));
    const generatedCurve: CurvePoint[] = [
      { min: 0, bt: chargeTemp, ror: 0 },
      { min: 1.5, bt: 84, ror: 2.5 },
      { min: 3, bt: 119, ror: 16.5 },
      { min: 5, bt: 155, ror: 13.8 },
      { min: 7, bt: 183, ror: 10.2 },
      { min: fcMin, bt: 196.5, ror: 7.4, event: 'FC' },
      { min: dropMin, bt: dropTemp, ror: 4.2, event: 'DROP' },
    ];
    const res = await apiFetch('/api/specialty/roast-qc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batch_code: batchCode.trim().toUpperCase(),
        product_name: productName.trim(),
        origin_region: originRegion.trim(),
        charge_temp_c: chargeTemp,
        first_crack_sec: firstCrackSec,
        drop_time_sec: dropTimeSec,
        drop_temp_c: dropTemp,
        sca_total: scaTotal,
        scores,
        curve: generatedCurve,
        tasting_notes: tastingNotes.trim(),
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setSheets((prev) => [d.sheet, ...prev]);
      setSelectedId(d.sheet.id);
      setShowCreate(false);
      setBatchCode('');
      setProductName('');
      setTastingNotes('');
      showToast(t(`Đã lưu phiếu QC ${d.sheet.qc_code} (SCA ${scaTotal})!`, `Saved QC sheet ${d.sheet.qc_code}!`));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/35 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
              ROASTERY QC · SCA CUPPING & ROAST CURVE LAB
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold">
            {t('Phiếu Chấm Điểm Cupping Chuẩn SCA & Hồ Sơ Đường Cong Nhiệt Rang', 'SCA Cupping Protocol & Live Roast Profile Curve Lab')}
          </h2>
          <p className="text-xs text-[#F8F5EF]/80 max-w-2xl">
            {t(
              'Kiểm chứng minh bạch thông số mẻ rang thực tế (Bean Temp, RoR, First Crack, DTR %) và chấm thử nếm 10 tiêu chí chuẩn Hiệp Hội Cà Phê Đặc Sản (SCA).',
              'Inspect real batch roast telemetry (Bean Temp, RoR, First Crack, DTR %) and evaluate 10 official SCA sensory cupping criteria.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden shrink-0">
          {adminMode && (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-[#C6A667] text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Ghi nhận mẻ QC mới', 'Log New QC Sheet')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('In phiếu QC PDF', 'Print QC Report')}</span>
          </button>
        </div>
      </div>

      {/* Create Form (Admin Mode) */}
      {adminMode && showCreate && (
        <form
          onSubmit={handleSaveQcSheet}
          className="print:hidden bg-white dark:bg-[#16221C] rounded-2xl border border-[#C6A667]/40 p-5 space-y-3 text-xs"
        >
          <p className="font-bold text-sm text-[#00552B] dark:text-[#E6C987]">
            {t('Lưu Hồ Sơ Mẻ Rang & Điểm SCA Mới (lấy theo thanh chấm điểm bên dưới)', 'Save New Roast QC Sheet (uses current SCA scores below)')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={batchCode}
              onChange={(e) => setBatchCode(e.target.value)}
              placeholder={t('Mã mẻ rang (VD: ROAR-CD-2603C)', 'Batch Code')}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
            />
            <input
              type="text"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder={t('Tên dòng cà phê *', 'Coffee Product Name *')}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
            <input
              type="text"
              value={originRegion}
              onChange={(e) => setOriginRegion(e.target.value)}
              placeholder={t('Vùng nguyên liệu', 'Origin Region')}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
            <div>
              <label className="block text-[11px] font-semibold mb-0.5">{t('Nhiệt nạp (Charge °C)', 'Charge Temp °C')}</label>
              <input type="number" value={chargeTemp} onChange={(e) => setChargeTemp(Number(e.target.value) || 195)} className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-0.5">{t('First Crack (giây)', 'First Crack (sec)')}</label>
              <input type="number" value={firstCrackSec} onChange={(e) => setFirstCrackSec(Number(e.target.value) || 500)} className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-0.5">{t('Xả hạt Drop (giây / °C)', 'Drop (sec / °C)')}</label>
              <div className="flex gap-1.5">
                <input type="number" value={dropTimeSec} onChange={(e) => setDropTimeSec(Number(e.target.value) || 620)} className="w-1/2 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
                <input type="number" step="0.1" value={dropTemp} onChange={(e) => setDropTemp(Number(e.target.value) || 206)} className="w-1/2 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
              </div>
            </div>
          </div>
          <input
            type="text"
            value={tastingNotes}
            onChange={(e) => setTastingNotes(e.target.value)}
            placeholder={t('Ghi chú hương vị thử nếm (Tasting Notes)...', 'Cupping tasting notes...')}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#00552B] text-white font-bold cursor-pointer">
            {t(`Lưu Phiếu QC (Điểm SCA ${scaTotal})`, `Save QC Sheet (SCA ${scaTotal})`)}
          </button>
        </form>
      )}

      {/* Batch Selector Strip */}
      <div className="print:hidden flex flex-wrap gap-2">
        {sheets.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => handleSelectSheet(s)}
            className={`px-3.5 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
              activeSheet?.id === s.id
                ? 'bg-[#003D25] text-white border-[#C6A667]'
                : 'bg-white dark:bg-[#16221C] border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]/40'
            }`}
          >
            <p className="font-mono font-bold text-[11px] text-[#C6A667]">{s.batch_code} · SCA {s.sca_total}</p>
            <p className="font-semibold truncate max-w-[240px]">{s.product_name}</p>
          </button>
        ))}
      </div>

      {/* Main 2-Column Lab Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Roast Curve Chart & Telemetry */}
        <div className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#202020]/10 dark:border-white/10 pb-3">
            <div>
              <p className="text-[11px] font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                <span>{activeSheet?.qc_code || 'ROAST CURVE'} · {activeSheet?.batch_code}</span>
              </p>
              <h3 className="text-base font-bold mt-0.5">{activeSheet?.product_name}</h3>
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {activeSheet?.origin_region} · {activeSheet?.roaster_name} · {activeSheet?.roast_date}
              </p>
            </div>
            <div className="text-right font-mono text-xs">
              <p className="text-[10px] uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55">DTR %</p>
              <p className="text-xl font-bold text-[#00552B] dark:text-[#E6C987]">{activeSheet?.dtr_pct || 18.5}%</p>
            </div>
          </div>

          {/* KPI Telemetry Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
              <p className="text-[10px] uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55">Charge / TP</p>
              <p className="font-mono font-bold mt-0.5">{activeSheet?.charge_temp_c}°C / {activeSheet?.turning_point_c}°C</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
              <p className="text-[10px] uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55">First Crack</p>
              <p className="font-mono font-bold mt-0.5 text-amber-600 dark:text-amber-400">
                {formatSec(activeSheet?.first_crack_sec || 504)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
              <p className="text-[10px] uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55">Drop Time</p>
              <p className="font-mono font-bold mt-0.5">{formatSec(activeSheet?.drop_time_sec || 618)}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
              <p className="text-[10px] uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55">Drop Temp</p>
              <p className="font-mono font-bold mt-0.5 text-[#00552B] dark:text-[#C6A667]">{activeSheet?.drop_temp_c}°C</p>
            </div>
          </div>

          {/* SVG Roast Curve (BT + RoR) */}
          {roastChart && (
            <div className="rounded-xl bg-[#0D1914] p-3 text-[#F8F5EF]">
              <div className="flex items-center justify-between text-[10px] font-mono mb-2 px-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-[#E6C987] inline-block" /> Bean Temp (°C)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> RoR (°C/min)
                </span>
              </div>
              <svg viewBox={`0 0 ${roastChart.w} ${roastChart.h}`} className="w-full h-auto">
                {[80, 120, 160, 200].map((temp) => {
                  const y = roastChart.mapBtY(temp);
                  return (
                    <g key={temp}>
                      <line x1={roastChart.padL} y1={y} x2={roastChart.w - roastChart.padR} y2={y} stroke="rgba(255,255,255,0.1)" strokeDasharray="3 3" />
                      <text x={4} y={y + 3} fill="rgba(248,245,239,0.55)" fontSize="9" fontFamily="monospace">{temp}°</text>
                    </g>
                  );
                })}
                <path d={roastChart.rorPath} fill="none" stroke="#34d399" strokeWidth="2" strokeDasharray="4 2" />
                <path d={roastChart.btPath} fill="none" stroke="#E6C987" strokeWidth="2.8" />
                {curvePoints.map((pt, i) => (
                  <g key={i}>
                    <circle cx={roastChart.mapX(pt.min)} cy={roastChart.mapBtY(pt.bt)} r={pt.event ? 4.5 : 2.5} fill={pt.event ? '#f59e0b' : '#E6C987'} />
                    {pt.event && (
                      <text x={roastChart.mapX(pt.min) - 10} y={roastChart.mapBtY(pt.bt) - 8} fill="#fbbf24" fontSize="9" fontWeight="bold" fontFamily="monospace">
                        {pt.event} ({pt.bt}°)
                      </text>
                    )}
                  </g>
                ))}
              </svg>
            </div>
          )}

          {activeSheet?.tasting_notes && (
            <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#C6A667]/30 text-xs leading-relaxed">
              <p className="font-bold text-[#00552B] dark:text-[#C6A667] mb-1 inline-flex items-center gap-1.5">
                <Thermometer className="w-3.5 h-3.5" />
                <span>{t('Ghi chú thử nếm Q-Grader:', 'Q-Grader Cupping Notes:')}</span>
              </p>
              <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80">{activeSheet.tasting_notes}</p>
            </div>
          )}
        </div>

        {/* Right: Interactive SCA 10-Criteria Scoring & Radar Chart */}
        <div className="lg:col-span-5 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#202020]/10 dark:border-white/10 pb-3">
            <div>
              <p className="text-[11px] font-mono uppercase font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
                <Award className="w-3.5 h-3.5" />
                <span>SCA CUPPING SCORE</span>
              </p>
              <p className={`text-xs font-bold mt-0.5 ${scaGrade.tone}`}>{scaGrade.label}</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-extrabold font-mono tabular-nums text-[#003D25] dark:text-[#E6C987]">{scaTotal}</p>
              <p className="text-[10px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">/ 100 pts</p>
            </div>
          </div>

          {/* SVG Spider / Radar Chart */}
          <div className="flex justify-center">
            <svg viewBox="0 0 260 260" className="w-56 h-56">
              {[0.33, 0.66, 1].map((ring, idx) => (
                <circle key={idx} cx={radarData.cx} cy={radarData.cy} r={radarData.maxR * ring} fill="none" stroke="currentColor" className="text-[#202020]/12 dark:text-white/12" />
              ))}
              {radarData.pts.map((p) => (
                <g key={p.key}>
                  <line x1={radarData.cx} y1={radarData.cy} x2={p.gx} y2={p.gy} stroke="currentColor" className="text-[#202020]/10 dark:text-white/10" />
                  <text x={p.lx} y={p.ly} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="currentColor" className="text-[#202020]/80 dark:text-[#F1EFEA]/80">
                    {t(p.labelVi, p.labelEn)}
                  </text>
                </g>
              ))}
              <polygon points={radarData.polygon} fill="rgba(0,85,43,0.28)" stroke="#C6A667" strokeWidth="2.2" />
              {radarData.pts.map((p) => (
                <circle key={`dot-${p.key}`} cx={p.x} cy={p.y} r="3.5" fill="#00552B" stroke="#E6C987" strokeWidth="1.5" />
              ))}
            </svg>
          </div>

          {/* Interactive Sliders */}
          <div className="space-y-2 text-xs">
            {RADAR_AXES.map((ax) => (
              <div key={ax.key} className="grid grid-cols-12 items-center gap-2">
                <span className="col-span-4 font-semibold">{t(ax.labelVi, ax.labelEn)}</span>
                <input
                  type="range"
                  min={6}
                  max={10}
                  step={0.25}
                  value={scores[ax.key]}
                  onChange={(e) => setScores((prev) => ({ ...prev, [ax.key]: Number(e.target.value) }))}
                  className="col-span-6 accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
                />
                <span className="col-span-2 text-right font-mono font-bold">{Number(scores[ax.key]).toFixed(2)}</span>
              </div>
            ))}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-[11px]">
              <div className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] text-center">
                <p className="text-[#202020]/60 dark:text-[#F1EFEA]/60">Uniformity</p>
                <p className="font-mono font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {scores.uniformity}/10
                </p>
              </div>
              <div className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] text-center">
                <p className="text-[#202020]/60 dark:text-[#F1EFEA]/60">Clean Cup</p>
                <p className="font-mono font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {scores.cleanCup}/10
                </p>
              </div>
              <div className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] text-center">
                <p className="text-[#202020]/60 dark:text-[#F1EFEA]/60">Sweetness</p>
                <p className="font-mono font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {scores.sweetness}/10
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

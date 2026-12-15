import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Coffee,
  Download,
  Droplets,
  Flame,
  Gauge,
  Printer,
  ShoppingBag,
  Sliders,
  Upload,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from '../components/MediaImage';

/* ============================================================================
 * 1. ARTISAN / CROPSTER ROAST PROFILE RoR & DTR% ANALYZER
 *    Route: /phan-tich-me-rang-ror | /roast-ror-analyzer
 * ============================================================================ */

interface RoastPoint {
  sec: number;
  label: string;
  bt: number;
  et: number;
  ror: number;
}

interface RoastPreset {
  id: string;
  nameVi: string;
  nameEn: string;
  origin: string;
  batchCode: string;
  chargeTemp: number;
  greenKg: number;
  roastedKg: number;
  dryEndSec: number;
  fcSec: number;
  dropSec: number;
  csv: string;
}

const ROAST_PRESETS: RoastPreset[] = [
  {
    id: 'cau_dat_washed',
    nameVi: 'Cầu Đất Arabica Washed (Light-Medium Filter)',
    nameEn: 'Cau Dat Arabica Washed (Light-Medium Filter)',
    origin: 'Cầu Đất, Đà Lạt (1,550m)',
    batchCode: 'ROAR-CD-2612-04',
    chargeTemp: 192,
    greenKg: 12.0,
    roastedKg: 10.35,
    dryEndSec: 270,
    fcSec: 495,
    dropSec: 590,
    csv: [
      '0,192,212',
      '30,118,178',
      '60,92,168',
      '90,99,174',
      '120,113,184',
      '150,127,194',
      '180,140,203',
      '210,152,211',
      '240,162,218',
      '270,171,224',
      '300,179,229',
      '330,186,232',
      '360,192,235',
      '390,197,236',
      '420,201,236',
      '450,204.5,235',
      '480,207.2,234',
      '510,209.4,232',
      '540,211.2,230',
      '570,212.6,228',
      '590,213.4,227',
    ].join('\n'),
  },
  {
    id: 'bmt_fine_robusta',
    nameVi: 'Buôn Ma Thuột Fine Robusta Honey (Espresso)',
    nameEn: 'Buon Ma Thuot Fine Robusta Honey (Espresso)',
    origin: 'Buôn Ma Thuột, Đắk Lắk (750m)',
    batchCode: 'ROAR-BMT-2612-11',
    chargeTemp: 186,
    greenKg: 15.0,
    roastedKg: 12.6,
    dryEndSec: 300,
    fcSec: 540,
    dropSec: 675,
    csv: [
      '0,186,204',
      '30,112,172',
      '60,88,164',
      '90,95,170',
      '120,108,180',
      '150,121,190',
      '180,133,198',
      '210,144,206',
      '240,154,213',
      '270,163,219',
      '300,171,224',
      '330,178,228',
      '360,184.5,231',
      '390,190.5,234',
      '420,195.8,236',
      '450,200.5,237',
      '480,204.5,237',
      '510,208.0,236',
      '540,211.0,235',
      '570,213.5,233',
      '600,215.6,231',
      '630,217.4,230',
      '660,218.9,228',
      '675,219.5,227',
    ].join('\n'),
  },
  {
    id: 'defect_crash_flick',
    nameVi: 'Mẻ lỗi Crash + Flick (Mẫu đào tạo QC)',
    nameEn: 'Defective Crash & Flick Curve (QA Sample)',
    origin: 'Lô thử nghiệm QA',
    batchCode: 'ROAR-QA-DEFECT',
    chargeTemp: 218,
    greenKg: 10.0,
    roastedKg: 8.15,
    dryEndSec: 240,
    fcSec: 450,
    dropSec: 630,
    csv: [
      '0,218,240',
      '30,132,198',
      '60,104,186',
      '90,116,195',
      '120,132,208',
      '150,148,220',
      '180,163,229',
      '210,176,236',
      '240,187,242',
      '270,195,244',
      '300,201,243',
      '330,205,240',
      '360,208,237',
      '390,210,234',
      '420,211.5,231',
      '450,212.4,228',
      '480,212.8,226',
      '510,213.1,226',
      '540,214.0,230',
      '570,216.2,235',
      '600,219.4,240',
      '630,223.2,245',
    ].join('\n'),
  },
];

function formatMmSs(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function parseTimeToken(tok: string): number | null {
  const clean = tok.trim();
  if (!clean) return null;
  if (clean.includes(':')) {
    const parts = clean.split(':').map(Number);
    if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
      return parts[0] * 60 + parts[1];
    }
    return null;
  }
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

function parseRoastCsv(raw: string): RoastPoint[] {
  const rows: Array<{ sec: number; bt: number; et: number }> = [];
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const cols = trimmed.split(/[,\t;]+/);
    if (cols.length < 2) continue;
    const sec = parseTimeToken(cols[0]);
    const bt = Number(cols[1]);
    const et = cols.length >= 3 && Number.isFinite(Number(cols[2])) ? Number(cols[2]) : bt + 22;
    if (sec !== null && Number.isFinite(bt) && bt > 30 && bt < 290) {
      rows.push({ sec, bt, et });
    }
  }
  rows.sort((a, b) => a.sec - b.sec);

  // Find turning point (minimum BT in first 150s)
  let tpIdx = 0;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].sec <= 150 && rows[i].bt <= rows[tpIdx].bt) {
      tpIdx = i;
    }
  }

  return rows.map((r, i) => {
    let ror = 0;
    if (i > tpIdx) {
      const prev = rows[i - 1];
      const dtMin = (r.sec - prev.sec) / 60;
      if (dtMin > 0) {
        ror = Number(((r.bt - prev.bt) / dtMin).toFixed(1));
      }
    }
    return {
      sec: r.sec,
      label: formatMmSs(r.sec),
      bt: Number(r.bt.toFixed(1)),
      et: Number(r.et.toFixed(1)),
      ror: Math.max(-5, Math.min(30, ror)),
    };
  });
}

export const RoastRorAnalyzerPage: React.FC = () => {
  const { t, lang } = useI18n();
  const { showToast } = useStore();

  const [activePresetId, setActivePresetId] = useState<string>(ROAST_PRESETS[0].id);
  const [batchCode, setBatchCode] = useState(ROAST_PRESETS[0].batchCode);
  const [origin, setOrigin] = useState(ROAST_PRESETS[0].origin);
  const [greenKg, setGreenKg] = useState(ROAST_PRESETS[0].greenKg);
  const [roastedKg, setRoastedKg] = useState(ROAST_PRESETS[0].roastedKg);
  const [dryEndSec, setDryEndSec] = useState(ROAST_PRESETS[0].dryEndSec);
  const [fcSec, setFcSec] = useState(ROAST_PRESETS[0].fcSec);
  const [csvText, setCsvText] = useState(ROAST_PRESETS[0].csv);

  const loadPreset = (preset: RoastPreset) => {
    setActivePresetId(preset.id);
    setBatchCode(preset.batchCode);
    setOrigin(preset.origin);
    setGreenKg(preset.greenKg);
    setRoastedKg(preset.roastedKg);
    setDryEndSec(preset.dryEndSec);
    setFcSec(preset.fcSec);
    setCsvText(preset.csv);
  };

  const points = useMemo(() => parseRoastCsv(csvText), [csvText]);

  const analysis = useMemo(() => {
    if (points.length < 3) {
      return null;
    }
    const charge = points[0];
    const drop = points[points.length - 1];
    const totalSec = Math.max(1, drop.sec);
    let tp = points[0];
    for (const p of points) {
      if (p.sec <= 160 && p.bt < tp.bt) tp = p;
    }

    const effectiveDry = Math.min(Math.max(dryEndSec, tp.sec + 30), totalSec - 60);
    const effectiveFc = Math.min(Math.max(fcSec, effectiveDry + 30), totalSec - 15);
    const devSec = Math.max(0, totalSec - effectiveFc);
    const maillardSec = Math.max(0, effectiveFc - effectiveDry);

    const dryingPct = (effectiveDry / totalSec) * 100;
    const maillardPct = (maillardSec / totalSec) * 100;
    const dtrPct = (devSec / totalSec) * 100;
    const weightLossPct = greenKg > 0 ? ((greenKg - roastedKg) / greenKg) * 100 : 0;

    // Detect roast profile defects from RoR trajectory
    const postTpPoints = points.filter((p) => p.sec > tp.sec + 30);
    const maxRor = postTpPoints.reduce((m, p) => Math.max(m, p.ror), 0);
    const fcPoints = points.filter((p) => p.sec >= effectiveFc - 30 && p.sec <= effectiveFc + 60);
    const minFcRor = fcPoints.reduce((m, p) => Math.min(m, p.ror), 99);
    const devPoints = points.filter((p) => p.sec >= effectiveFc);

    let hasCrash = false;
    for (let i = 1; i < fcPoints.length; i++) {
      if (fcPoints[i - 1].ror - fcPoints[i].ror >= 3.5) {
        hasCrash = true;
      }
    }
    let hasFlick = false;
    if (devPoints.length >= 3) {
      const minDev = Math.min(...devPoints.slice(0, -1).map((p) => p.ror));
      const lastRor = devPoints[devPoints.length - 1].ror;
      if (lastRor - minDev >= 1.8) {
        hasFlick = true;
      }
    }
    const isBaked = dtrPct > 26 || (minFcRor <= 1.2 && devSec >= 90);
    const isUnderdeveloped = dtrPct < 13 || devSec < 50;
    const isScorched = charge.bt > 212 || maxRor > 21;

    const alerts: Array<{ severity: 'warn' | 'error' | 'ok'; titleVi: string; titleEn: string; fixVi: string; fixEn: string }> = [];
    if (isScorched) {
      alerts.push({
        severity: 'error',
        titleVi: 'Nguy cơ cháy bề mặt (Scorching / Tipping)',
        titleEn: 'Scorching / Tipping Risk',
        fixVi: `Nhiệt nạp ${charge.bt}°C hoặc RoR đỉnh ${maxRor}°C/phút quá cao. Hạ Charge Temp xuống 185–195°C và giữ gas 0% trong 30 giây đầu (Soak).`,
        fixEn: `Charge ${charge.bt}°C or peak RoR ${maxRor}°C/min is excessive. Lower charge to 185–195°C and add a 30s soak.`,
      });
    }
    if (hasCrash) {
      alerts.push({
        severity: 'error',
        titleVi: 'Phát hiện lỗi tụt RoR đột ngột (Crash tại First Crack)',
        titleEn: 'RoR Crash Detected at First Crack',
        fixVi: 'Giảm gas sớm hơn 45–60 giây trước First Crack thay vì cắt gas đột ngột ngay khi nổ lần 1, tăng quạt gió nhẹ 10–15%.',
        fixEn: 'Step down gas 45–60s prior to First Crack rather than cutting heat abruptly; increase airflow 10–15%.',
      });
    }
    if (hasFlick) {
      alerts.push({
        severity: 'error',
        titleVi: 'Phát hiện lỗi vọt RoR cuối mẻ (Flick — vị khét/tro)',
        titleEn: 'End-of-Roast RoR Flick Detected',
        fixVi: 'Sau khi nổ lần 1 bị giảm đà rồi bật tăng nhiệt mạnh về cuối. Giữ đường RoR giảm đều liên tục đến lúc xả hạt.',
        fixEn: 'RoR accelerated near drop causing roasty/ashy notes. Maintain a smoothly declining RoR curve to drop.',
      });
    }
    if (isBaked) {
      alerts.push({
        severity: 'warn',
        titleVi: 'Cảnh báo rang bị chai / phẳng vị (Baking)',
        titleEn: 'Baked / Flat Flavor Risk',
        fixVi: `DTR đạt ${dtrPct.toFixed(1)}% (hoặc RoR chạm ${minFcRor}°C/phút). Giữ đà nhiệt vào First Crack tối thiểu 5–7°C/phút và xả sớm hơn 20–30 giây.`,
        fixEn: `DTR is ${dtrPct.toFixed(1)}% (min RoR ${minFcRor}°C/min). Carry 5–7°C/min into FC and drop 20–30s earlier.`,
      });
    }
    if (isUnderdeveloped) {
      alerts.push({
        severity: 'warn',
        titleVi: 'Hạt thiếu phát triển lõi (Underdeveloped — vị cỏ/chua gắt)',
        titleEn: 'Underdeveloped Core Risk',
        fixVi: `DTR mới đạt ${dtrPct.toFixed(1)}% (${devSec}s). Kéo dài thời gian phát triển sau First Crack lên 15%–20% (≥ 65 giây).`,
        fixEn: `DTR is only ${dtrPct.toFixed(1)}% (${devSec}s). Extend post-FC development to 15%–20% (≥ 65s).`,
      });
    }
    if (alerts.length === 0) {
      alerts.push({
        severity: 'ok',
        titleVi: 'Đường cong RoR giảm đều chuẩn mực (Declining RoR đạt chuẩn)',
        titleEn: 'Healthy Continuously Declining RoR Curve',
        fixVi: `DTR ${dtrPct.toFixed(1)}% cân bằng, không ghi nhận Crash hay Flick. Phù hợp lưu làm hồ sơ mẫu (Master Profile) cho lô ${batchCode}.`,
        fixEn: `Balanced ${dtrPct.toFixed(1)}% DTR with zero Crash/Flick. Ready to lock as Master Profile for lot ${batchCode}.`,
      });
    }

    return {
      charge,
      tp,
      drop,
      totalSec,
      effectiveDry,
      effectiveFc,
      devSec,
      dryingPct,
      maillardPct,
      dtrPct,
      weightLossPct,
      maxRor,
      alerts,
    };
  }, [points, dryEndSec, fcSec, greenKg, roastedKg, batchCode]);

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      if (content.trim()) {
        setCsvText(content);
        setActivePresetId('custom');
        showToast(t(`Đã nạp dữ liệu file "${file.name}"`, `Imported "${file.name}"`));
      }
    };
    reader.readAsText(file);
  };

  const handleExportCsv = () => {
    const header = 'Time_Sec,Time_MMSS,BeanTemp_C,EnvTemp_C,RoR_C_per_Min';
    const body = points.map((p) => `${p.sec},${p.label},${p.bt},${p.et},${p.ror}`).join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${batchCode || 'roast-profile'}-ror.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
            {t('Xưởng Rang Chuyên Sâu · Phân tích đường cong Artisan / Cropster', 'Roastery QC Lab · Artisan / Cropster Curve Diagnostics')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA] tracking-tight text-balance">
            {t('Phân Tích Mẻ Rang DTR% & Biểu Đồ RoR (Rate of Rise)', 'Roast Profile DTR% & Rate-of-Rise (RoR) Analyzer')}
          </h1>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Nạp file CSV từ máy rang hoặc chọn mẻ mẫu để phân tích đường nhiệt BT × RoR, tỷ lệ phát triển DTR%, hao hụt trọng lượng và tự động bắt lỗi Crash, Flick, Baking.',
              'Import Artisan/Cropster CSV logs or inspect sample batches to graph Bean Temp × RoR, calculate DTR% & weight loss, and diagnose Crash, Flick, or Baking defects.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <label className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap hover:border-[#00552B]">
            <Upload className="w-3.5 h-3.5" />
            <span>{t('Tải file CSV Artisan', 'Upload CSV')}</span>
            <input type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('Xuất CSV RoR', 'Export CSV')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('In biên bản A4', 'Print A4 QC')}</span>
          </button>
        </div>
      </div>

      {/* Preset Selector */}
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {ROAST_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => loadPreset(preset)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              activePresetId === preset.id
                ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]'
                : 'bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]'
            }`}
          >
            {lang === 'vi' ? preset.nameVi : preset.nameEn}
          </button>
        ))}
      </div>

      {/* KPI Summary Strip */}
      {analysis && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
          {[
            { label: t('Tổng thời gian', 'Total Time'), val: formatMmSs(analysis.totalSec), sub: `TP ${formatMmSs(analysis.tp.sec)}` },
            { label: t('Nhiệt xả (Drop)', 'Drop Temp'), val: `${analysis.drop.bt}°C`, sub: `Charge ${analysis.charge.bt}°C` },
            { label: t('Tỷ lệ phát triển (DTR)', 'DTR %'), val: `${analysis.dtrPct.toFixed(1)}%`, sub: `${formatMmSs(analysis.devSec)} sau FC`, accent: true },
            { label: t('Hao hụt trọng lượng', 'Weight Loss'), val: `${analysis.weightLossPct.toFixed(1)}%`, sub: `${greenKg}kg → ${roastedKg}kg` },
            { label: t('Đỉnh RoR', 'Peak RoR'), val: `${analysis.maxRor}°C/m`, sub: t('Nhiệt tăng cực đại', 'Max climb rate') },
            { label: t('Nhiệt nổ lần 1 (FC)', 'First Crack'), val: formatMmSs(analysis.effectiveFc), sub: `Dry ${formatMmSs(analysis.effectiveDry)}` },
          ].map((kpi, i) => (
            <div
              key={i}
              className={`rounded-xl p-3.5 border ${
                kpi.accent
                  ? 'bg-[#003D25] text-white border-[#003D25]'
                  : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10'
              }`}
            >
              <p className={`text-[11px] ${kpi.accent ? 'text-[#E8D5A8]' : 'text-[#202020]/60 dark:text-[#F1EFEA]/60'}`}>
                {kpi.label}
              </p>
              <p className="text-xl font-bold font-mono mt-0.5">{kpi.val}</p>
              <p className={`text-[10.5px] font-mono mt-0.5 ${kpi.accent ? 'text-white/75' : 'text-[#202020]/50 dark:text-[#F1EFEA]/50'}`}>
                {kpi.sub}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Dual-Axis Recharts BT × RoR Graph */}
      <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>
                {t('Biểu đồ Nhiệt Hạt (BT °C) × Tốc Độ Tăng Nhiệt (RoR °C/phút)', 'Bean Temp (BT °C) × Rate of Rise (RoR °C/min)')}
              </span>
            </h2>
            <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
              {batchCode} · {origin}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#00552B] dark:bg-[#34D399]" /> BT (°C)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#C6A667]" /> RoR (°C/min)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t border-dashed border-[#64748B]" /> ET (°C)
            </span>
          </div>
        </div>

        <div className="h-[320px] sm:h-[370px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={points} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.16)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis
                yAxisId="temp"
                domain={[70, 255]}
                tick={{ fontSize: 11 }}
                unit="°C"
              />
              <YAxis
                yAxisId="ror"
                orientation="right"
                domain={[0, 26]}
                tick={{ fontSize: 11 }}
                unit="°/m"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0E1512',
                  borderColor: 'rgba(198,166,103,0.4)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#F8F5EF',
                }}
              />
              {analysis && (
                <ReferenceLine
                  yAxisId="temp"
                  x={formatMmSs(Math.round(analysis.effectiveDry / 30) * 30)}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                  label={{ value: 'Dry End', position: 'insideTopRight', fontSize: 10, fill: '#D97706' }}
                />
              )}
              {analysis && (
                <ReferenceLine
                  yAxisId="temp"
                  x={formatMmSs(Math.round(analysis.effectiveFc / 30) * 30)}
                  stroke="#DC2626"
                  strokeDasharray="4 4"
                  label={{ value: 'First Crack', position: 'insideTopRight', fontSize: 10, fill: '#DC2626' }}
                />
              )}
              <Line
                yAxisId="temp"
                type="monotone"
                dataKey="et"
                name="Env Temp (ET)"
                stroke="#94A3B8"
                strokeWidth={1.5}
                strokeDasharray="5 4"
                dot={false}
              />
              <Area
                yAxisId="ror"
                type="monotone"
                dataKey="ror"
                name="RoR (°C/min)"
                stroke="#C6A667"
                fill="#C6A667"
                fillOpacity={0.18}
                strokeWidth={2}
              />
              <Line
                yAxisId="temp"
                type="monotone"
                dataKey="bt"
                name="Bean Temp (BT)"
                stroke="#00552B"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
                activeDot={{ r: 5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* 3-Phase Split Bar */}
        {analysis && (
          <div className="space-y-2 pt-2 border-t border-[#202020]/8 dark:border-white/10">
            <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
              <span>{t('Phân bổ 3 giai đoạn mẻ rang', '3-Phase Roast Balance')}</span>
              <span className="font-mono text-[#00552B] dark:text-[#C6A667]">
                Drying {analysis.dryingPct.toFixed(1)}% · Maillard {analysis.maillardPct.toFixed(1)}% · DTR {analysis.dtrPct.toFixed(1)}%
              </span>
            </div>
            <div className="h-3 rounded-full overflow-hidden flex bg-[#202020]/10">
              <div className="bg-amber-400 h-full" style={{ width: `${analysis.dryingPct}%` }} title="Drying" />
              <div className="bg-[#C6A667] h-full" style={{ width: `${analysis.maillardPct}%` }} title="Maillard" />
              <div className="bg-[#00552B] h-full" style={{ width: `${analysis.dtrPct}%` }} title="Development (DTR)" />
            </div>
          </div>
        )}
      </div>

      {/* Diagnostic Engine + Raw CSV Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-2">
            <Gauge className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Chẩn đoán kỹ thuật mẻ rang (QA Roaster)', 'Automated Roast Curve Diagnostics')}</span>
          </h3>
          {analysis?.alerts.map((al, idx) => (
            <div
              key={idx}
              className={`rounded-xl p-4 border space-y-1 text-xs ${
                al.severity === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300/60 dark:border-rose-500/35 text-rose-950 dark:text-rose-100'
                  : al.severity === 'warn'
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300/60 dark:border-amber-500/35 text-amber-950 dark:text-amber-100'
                    : 'bg-[#00552B]/8 dark:bg-[#00552B]/25 border-[#00552B]/25 text-[#003D25] dark:text-emerald-100'
              }`}
            >
              <p className="font-bold inline-flex items-center gap-1.5">
                {al.severity === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                <span>{lang === 'vi' ? al.titleVi : al.titleEn}</span>
              </p>
              <p className="leading-relaxed opacity-90">{lang === 'vi' ? al.fixVi : al.fixEn}</p>
            </div>
          ))}
        </div>

        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3.5 print:hidden">
          <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Thông số mẻ & Dữ liệu CSV (giây, BT, ET)', 'Batch Parameters & CSV Log (sec, BT, ET)')}</span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Nhân xanh (kg)', 'Green (kg)')}</label>
              <input
                type="number"
                step={0.1}
                min={0.1}
                value={greenKg}
                onChange={(e) => setGreenKg(Math.max(0.1, Number(e.target.value) || 1))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Thành phẩm (kg)', 'Roasted (kg)')}</label>
              <input
                type="number"
                step={0.1}
                min={0.1}
                value={roastedKg}
                onChange={(e) => setRoastedKg(Math.max(0.1, Number(e.target.value) || 1))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Dry End (giây)', 'Dry End (sec)')}</label>
              <input
                type="number"
                step={5}
                value={dryEndSec}
                onChange={(e) => setDryEndSec(Math.max(60, Number(e.target.value) || 270))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('First Crack (giây)', 'First Crack (sec)')}</label>
              <input
                type="number"
                step={5}
                value={fcSec}
                onChange={(e) => setFcSec(Math.max(120, Number(e.target.value) || 495))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono font-bold"
              />
            </div>
          </div>
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setActivePresetId('custom');
            }}
            placeholder="0,192,212&#10;30,118,178..."
            className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-xs leading-relaxed"
          />
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. COFFEE MACHINE & GRINDER ADVISOR (BY BUDGET, CAPACITY & POWER)
 *    Route: /chon-may-pha-ca-phe | /equipment-advisor
 * ============================================================================ */

type UsageModel = 'home' | 'office' | 'takeaway' | 'cafe_1g' | 'cafe_2g';
type PowerPhase = '1phase_220v' | '3phase_380v';
type WaterSource = 'bottled' | 'tap_hard' | 'ro_mineral';
type DrinkFocus = 'viet_milk' | 'specialty_latte' | 'office_auto';

interface EquipmentTier {
  id: string;
  tierVi: string;
  tierEn: string;
  machineName: string;
  boilerSpec: string;
  grinderName: string;
  burrSpec: string;
  waterSpec: string;
  powerKw: string;
  estPriceMillion: number;
  maxCupsPerDay: number;
  whyVi: string;
  whyEn: string;
}

const EQUIPMENT_TIERS: Record<UsageModel, EquipmentTier[]> = {
  home: [
    {
      id: 'home_entry',
      tierVi: 'Khởi đầu tại nhà (8–16 triệu)',
      tierEn: 'Home Starter (8–16M VND)',
      machineName: 'Gemilai CRM 3005E / Breville 870 / Staresso Pro',
      boilerSpec: 'Thermoblock 1.45kW · PID ổn định nhiệt 93°C',
      grinderName: 'DF54 Single-Dose / Timemore C3 ESP',
      burrSpec: 'Lưỡi phẳng 54mm ít đọng bột (Low Retention)',
      waterSpec: 'Nước tinh khiết TDS 60–110ppm hoặc ca lọc Brita',
      powerKw: '1.5 kW (1 pha 220V)',
      estPriceMillion: 13,
      maxCupsPerDay: 15,
      whyVi: 'Làm nóng trong 45 giây, nhỏ gọn trên kệ bếp, kéo shot Robusta/Arabica chuẩn crema mà không cần lắp đường ống nước.',
      whyEn: 'Heats in 45s, compact counter footprint, pulls rich crema without direct plumbing.',
    },
    {
      id: 'home_prosumer',
      tierVi: 'Home Barista Chuyên Sâu (28–55 triệu)',
      tierEn: 'Prosumer Dual Boiler (28–55M VND)',
      machineName: 'Lelit Mara X / Profitec GO / Breville Dual Boiler',
      boilerSpec: 'Heat Exchanger hoặc Dual Boiler E61 · Đánh sữa khô mịn',
      grinderName: 'DF64 Gen 2 / Niche Zero / Eureka Mignon Specialita',
      burrSpec: 'Lưỡi phẳng 64mm DLC / Conical 63mm đa dụng Espresso & Pour-Over',
      waterSpec: 'Bình lọc làm mềm Resin (giữ GH 50–80ppm, tránh đóng cặn nồi hơi)',
      powerKw: '1.8–2.2 kW (1 pha 220V)',
      estPriceMillion: 42,
      maxCupsPerDay: 30,
      whyVi: 'Chiết xuất đồng đều tuyệt đối cho hạt Arabica Cầu Đất Light-Medium, đánh bọt microfoam Latte Art như quán Specialty.',
      whyEn: 'Thermal stability for light-medium Arabica and dry microfoam steam for specialty Latte Art.',
    },
  ],
  office: [
    {
      id: 'office_auto',
      tierVi: 'Văn phòng Tự Động 1 Chạm (22–48 triệu)',
      tierEn: 'Office Bean-to-Cup Auto (22–48M VND)',
      machineName: 'Philips 4300 / DeLonghi Magnifica Evo / Dr.Coffee F11',
      boilerSpec: 'Tự động xay-nén-chiết xuất 1 chạm · Bình nước 4L',
      grinderName: 'Tích hợp cối xay gốm / thép phẳng 64mm trong máy',
      burrSpec: 'Lưỡi gốm / thép phẳng tích hợp, chỉnh 9 mức độ mịn',
      waterSpec: 'Lõi lọc gắn bình chống cặn canxi (thay mỗi 3 tháng)',
      powerKw: '1.5–1.7 kW (1 pha 220V)',
      estPriceMillion: 32,
      maxCupsPerDay: 60,
      whyVi: 'Nhân sự tự bấm Americano / Espresso trong 35 giây không cần Barista, chi phí mỗi ly hạt ROAR chỉ ~4.500–6.000₫.',
      whyEn: '35-second one-touch Americano/Espresso with zero barista overhead; ~4,500–6,000 VND per cup.',
    },
  ],
  takeaway: [
    {
      id: 'takeaway_compact',
      tierVi: 'Xe Take-away & Kiosk 1-Group (35–65 triệu)',
      tierEn: 'Take-Away & Kiosk 1-Group (35–65M VND)',
      machineName: 'Casadio Undici A1 / Nuova Simonelli Appia Life 1G / Gemilai 3200D',
      boilerSpec: 'Nồi hơi đồng 5L · Hút nước trực tiếp từ bình 20L',
      grinderName: 'Fiorenzato F64E / Heycafe HC600',
      burrSpec: 'Lưỡi phẳng 64mm định lượng tự động theo giây',
      waterSpec: 'Bộ lọc 3M / Everpure + bình 20L dự phòng di động',
      powerKw: '2.8–3.2 kW (1 pha 220V · CB riêng 20A)',
      estPriceMillion: 52,
      maxCupsPerDay: 140,
      whyVi: 'Chịu tải giờ cao điểm sáng 7h–9h liên tục 30–40 ly/giờ mà không tụt áp suất hơi, dễ bảo trì phụ tùng tại Việt Nam.',
      whyEn: 'Sustains 30–40 cups/hr morning rush without pressure drop; widely available spare parts in Vietnam.',
    },
  ],
  cafe_1g: [
    {
      id: 'cafe_1g_std',
      tierVi: 'Quán Café Tiêu Chuẩn 1-Group (65–95 triệu)',
      tierEn: 'Standard Café 1-Group (65–95M VND)',
      machineName: 'Nuova Simonelli Appia Life 1G / Rancilio Classe 5 / Astoria Tanya',
      boilerSpec: 'Nồi hơi 5L HX chuyên nghiệp · Định lượng Volumetric tự ngắt',
      grinderName: 'Fiorenzato F64E / Mazzer Super Jolly V Pro',
      burrSpec: 'Lưỡi phẳng 64mm tốc độ cao (~3.5s/18g)',
      waterSpec: 'Hệ thống lọc 3 cấp Everpure / BWT Bestmax + đồng hồ áp suất',
      powerKw: '3.0–3.5 kW (1 pha 220V · dây 2.5mm²)',
      estPriceMillion: 78,
      maxCupsPerDay: 180,
      whyVi: 'Cân bằng hoàn hảo giữa vốn đầu tư và độ bền 5–7 năm, giữ hương vị ổn định khi chạy song song Espresso đá & Latte.',
      whyEn: 'Optimal CAPEX-to-reliability balance with volumetric dosing for consistent iced coffee & lattes.',
    },
  ],
  cafe_2g: [
    {
      id: 'cafe_2g_workhorse',
      tierVi: 'Quán Lớn / Chuỗi 2-Group Workhorse (115–185 triệu)',
      tierEn: 'High-Volume 2-Group Workhorse (115–185M VND)',
      machineName: 'Nuova Simonelli Appia Life 2G / Victoria Arduino Eagle One Prima / La Marzocco Linea Classic',
      boilerSpec: 'Nồi hơi 11L HX hoặc Dual Boiler PID độc lập từng group',
      grinderName: 'Mahlkönig E65S GbW / Fiorenzato F64 Evo (×2 máy cho Robusta & Arabica)',
      burrSpec: 'Lưỡi phẳng 65–75mm làm mát chủ động, xay theo gram (Grind-by-Weight)',
      waterSpec: 'Hệ RO công suất cao + lõi bù khoáng BWT giữ TDS 100–130ppm',
      powerKw: '4.5–5.5 kW (Ưu tiên 3 pha 380V hoặc 1 pha dây 4.0mm²)',
      estPriceMillion: 145,
      maxCupsPerDay: 450,
      whyVi: 'Kéo liên tục 2–4 shot song song trong khung giờ cao điểm, tách riêng 2 cối xay cho gu Robusta đậm Việt Nam & Arabica Specialty.',
      whyEn: 'Pulls 2–4 simultaneous shots at peak traffic with dual grinders dedicated to Robusta & Specialty Arabica.',
    },
  ],
};

export const CoffeeMachineAdvisorPage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { formatPrice, addToCart, showToast } = useStore();

  const [usage, setUsage] = useState<UsageModel>('takeaway');
  const [dailyCups, setDailyCups] = useState(85);
  const [budgetMillion, setBudgetMillion] = useState(60);
  const [powerPhase, setPowerPhase] = useState<PowerPhase>('1phase_220v');
  const [waterSource, setWaterSource] = useState<WaterSource>('tap_hard');
  const [drinkFocus, setDrinkFocus] = useState<DrinkFocus>('viet_milk');
  const [catalog, setCatalog] = useState<Product[]>([]);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => setCatalog(list.filter((p) => p.category === 'roasted_beans' || p.category === 'roasted')))
      .catch(() => {});
  }, []);

  const recommendation = useMemo(() => {
    const tiers = EQUIPMENT_TIERS[usage];
    if (tiers.length === 1) return tiers[0];
    // Pick tier closest to user budget
    return tiers.reduce((best, curr) =>
      Math.abs(curr.estPriceMillion - budgetMillion) < Math.abs(best.estPriceMillion - budgetMillion) ? curr : best
    );
  }, [usage, budgetMillion]);

  const financials = useMemo(() => {
    const monthlyCups = dailyCups * 26;
    const gramsPerCup = drinkFocus === 'viet_milk' ? 18 : 17;
    const monthlyKg = (monthlyCups * gramsPerCup) / 1000;
    const isPersonal = usage === 'home' || usage === 'office';
    const capexVnd = recommendation.estPriceMillion * 1_000_000;

    if (isPersonal) {
      const outsideCupPrice = 38000;
      const selfBrewCost = 6500;
      const monthlySavings = monthlyCups * (outsideCupPrice - selfBrewCost);
      const paybackMonths = monthlySavings > 0 ? capexVnd / monthlySavings : 0;
      return {
        isPersonal,
        monthlyCups,
        monthlyKg,
        monthlyBenefit: monthlySavings,
        paybackMonths,
      };
    }

    const avgSellPrice = usage === 'takeaway' ? 24000 : 38000;
    const avgGrossProfitPerCup = avgSellPrice - 8500;
    const monthlyGrossProfit = monthlyCups * avgGrossProfitPerCup;
    const netContribution = monthlyGrossProfit * 0.45; // after rent/staff share
    const paybackMonths = netContribution > 0 ? capexVnd / netContribution : 0;
    return {
      isPersonal,
      monthlyCups,
      monthlyKg,
      monthlyBenefit: netContribution,
      paybackMonths,
    };
  }, [dailyCups, drinkFocus, usage, recommendation.estPriceMillion]);

  const matchedBeans = useMemo(() => {
    if (catalog.length === 0) return [];
    const preferBeans = catalog.filter((p) => p.category === 'roasted_beans');
    const source = preferBeans.length >= 2 ? preferBeans : catalog;
    return source
      .slice()
      .sort((a, b) => {
        const textA = `${a.name_vi} ${a.coffee_type || ''}`.toLowerCase();
        const textB = `${b.name_vi} ${b.coffee_type || ''}`.toLowerCase();
        const score = (txt: string) => {
          if (drinkFocus === 'viet_milk') return txt.includes('robusta') || txt.includes('blend') ? 2 : 0;
          if (drinkFocus === 'specialty_latte') return txt.includes('arabica') || txt.includes('cầu đất') ? 2 : 0;
          return txt.includes('espresso') || txt.includes('blend') ? 2 : 0;
        };
        return score(textB) - score(textA);
      })
      .slice(0, 3);
  }, [catalog, drinkFocus]);

  const powerWarning =
    usage === 'cafe_2g' && powerPhase === '1phase_220v'
      ? t(
          'Máy 2-Group công suất 4.5–5.5kW chạy 1 pha 220V cần đi riêng dây Cadivi ≥ 4.0mm² và CB chống giật 32A để tránh sập áp giờ cao điểm.',
          '2-Group machines (4.5–5.5kW) on 1-phase 220V require a dedicated 4.0mm² cable and 32A breaker.'
        )
      : null;

  const waterAdvice =
    waterSource === 'tap_hard'
      ? t(
          'Nước máy cứng (TDS > 180ppm) bắt buộc lắp lõi làm mềm BWT Bestmax / Everpure ESO để tránh đóng vôi van điện từ sau 6 tháng.',
          'Hard tap water (>180ppm) requires a BWT Bestmax / Everpure resin softener to protect boiler valves.'
        )
      : waterSource === 'ro_mineral'
        ? t(
            'Nước RO tinh khiết (TDS < 20ppm) dễ ăn mòn nồi hơi đồng và làm vị cà phê nhạt — nên lắp thêm lõi bù khoáng đưa về 90–120ppm.',
            'Pure RO water (<20ppm) corrodes copper boilers and tastes flat — add a remineralizer targeting 90–120ppm.'
          )
        : t(
            'Dùng nước bình 20L uy tín (TDS 60–110ppm) rất an toàn cho máy hút bình Take-away và gia đình.',
            'Quality 20L bottled water (60–110ppm) is ideal for home and portable take-away pump setups.'
          );

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
            {t('Tư Vấn Kỹ Thuật Quầy Bar · Máy Pha, Máy Xay & Lọc Nước', 'Equipment Advisory · Espresso Machine, Grinder & Filtration')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA] tracking-tight text-balance">
            {t('Tư Vấn Chọn Máy Pha & Máy Xay Theo Ngân Sách + Công Suất', 'Coffee Machine & Grinder Selector by Budget & Daily Volume')}
          </h1>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Tránh mua dư công suất lãng phí vốn hoặc thiếu nồi hơi tụt áp giờ cao điểm. Hệ thống tính sẵn cấu hình máy, cối xay, lọc nước, tháng hoàn vốn và loại hạt ROAR phù hợp.',
              'Avoid overspending or under-sizing your boiler. Get matched espresso machine, grinder, water filtration specs, payback timeline, and compatible ROAR beans.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 print:hidden"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{t('In bảng cấu hình A4', 'Print Spec Sheet')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 4-Step Controls (6 cols) */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-5">
            {/* Step 1 */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                {t('01. Mô hình sử dụng của bạn', '01. Choose Your Setup Scenario')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    { id: 'home', vi: 'Gia đình / Home Barista', en: 'Home Barista', defaultCups: 4, defaultBudget: 18 },
                    { id: 'office', vi: 'Văn phòng (10–60 ly)', en: 'Office Pantry', defaultCups: 35, defaultBudget: 35 },
                    { id: 'takeaway', vi: 'Xe Take-away / Kiosk', en: 'Take-Away / Kiosk', defaultCups: 85, defaultBudget: 55 },
                    { id: 'cafe_1g', vi: 'Quán Café 1-Group', en: 'Standard Café 1-Group', defaultCups: 130, defaultBudget: 80 },
                    { id: 'cafe_2g', vi: 'Quán Lớn / Chuỗi 2-Group', en: 'High-Volume 2-Group', defaultCups: 260, defaultBudget: 150 },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setUsage(opt.id);
                      setDailyCups(opt.defaultCups);
                      setBudgetMillion(opt.defaultBudget);
                    }}
                    className={`px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold border cursor-pointer transition-colors ${
                      usage === opt.id
                        ? 'bg-[#00552B] text-white border-[#00552B] dark:bg-[#C6A667] dark:text-[#111111] dark:border-[#C6A667]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]'
                    }`}
                  >
                    {lang === 'vi' ? opt.vi : opt.en}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2 */}
            <div className="space-y-4 pt-3 border-t border-[#202020]/8 dark:border-white/10">
              <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                {t('02. Công suất mục tiêu & Ngân sách thiết bị', '02. Daily Volume & Equipment Budget')}
              </p>
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold">{t('Sản lượng dự kiến / ngày', 'Target Cups / Day')}</span>
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {dailyCups} {t('ly/ngày', 'cups/day')}
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={450}
                  step={2}
                  value={dailyCups}
                  onChange={(e) => setDailyCups(Number(e.target.value))}
                  className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold">{t('Ngân sách máy pha + máy xay', 'Machine + Grinder Budget')}</span>
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {budgetMillion} {t('triệu VNĐ', 'M VND')}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={180}
                  step={5}
                  value={budgetMillion}
                  onChange={(e) => setBudgetMillion(Number(e.target.value))}
                  className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
                />
              </div>
            </div>

            {/* Step 3 & 4 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#202020]/8 dark:border-white/10">
              <div>
                <label className="block text-xs font-bold text-[#00552B] dark:text-[#C6A667] mb-1.5">
                  {t('03. Nguồn điện mặt bằng', '03. Power Infrastructure')}
                </label>
                <select
                  value={powerPhase}
                  onChange={(e) => setPowerPhase(e.target.value as PowerPhase)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold"
                >
                  <option value="1phase_220v">{t('Điện dân dụng 1 pha (220V)', '1-Phase 220V Standard')}</option>
                  <option value="3phase_380v">{t('Điện sản xuất 3 pha (380V)', '3-Phase 380V Commercial')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#00552B] dark:text-[#C6A667] mb-1.5">
                  {t('03b. Nguồn nước cấp', '03b. Water Supply')}
                </label>
                <select
                  value={waterSource}
                  onChange={(e) => setWaterSource(e.target.value as WaterSource)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold"
                >
                  <option value="tap_hard">{t('Nước máy trực tiếp (có cặn vôi)', 'Municipal Tap Water')}</option>
                  <option value="ro_mineral">{t('Máy lọc RO gia đình / công nghiệp', 'RO Filtered Water')}</option>
                  <option value="bottled">{t('Bình nước tinh khiết 20L', '20L Bottled Water')}</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#202020]/8 dark:border-white/10">
              <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                {t('04. Gu đồ uống chủ lực', '04. Core Menu Focus')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'viet_milk', vi: 'Đậm vị Sữa đá / Espresso', en: 'Bold Viet Iced / Espresso' },
                    { id: 'specialty_latte', vi: 'Latte Art & Specialty', en: 'Specialty & Latte Art' },
                    { id: 'office_auto', vi: 'Nhanh gọn tự động', en: 'Fast Automated' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDrinkFocus(d.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      drinkFocus === d.id
                        ? 'bg-[#003D25] text-[#E8D5A8] border-[#003D25]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10'
                    }`}
                  >
                    {lang === 'vi' ? d.vi : d.en}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Recommended Architecture (6 cols) */}
        <div className="lg:col-span-6 space-y-5 lg:sticky lg:top-[116px]">
          <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#E8D5A8]">{t('Cấu hình khuyến nghị tối ưu', 'Recommended Equipment Stack')}</p>
                <h2 className="text-xl font-bold mt-0.5">{lang === 'vi' ? recommendation.tierVi : recommendation.tierEn}</h2>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <p className="text-[11px] text-[#E8D5A8]">{t('Dự toán trọn bộ', 'Est. Bundle')}</p>
                <p className="text-xl font-bold font-mono">~{recommendation.estPriceMillion}tr</p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs pt-2 border-t border-white/15">
              <div className="flex items-start gap-2.5">
                <Coffee className="w-4 h-4 text-[#C6A667] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">{t('Máy pha:', 'Espresso Machine:')} {recommendation.machineName}</p>
                  <p className="text-[#F8F5EF]/75">{recommendation.boilerSpec}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Gauge className="w-4 h-4 text-[#C6A667] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">{t('Máy xay:', 'Grinder:')} {recommendation.grinderName}</p>
                  <p className="text-[#F8F5EF]/75">{recommendation.burrSpec}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Droplets className="w-4 h-4 text-[#C6A667] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">{t('Xử lý nước:', 'Water Filtration:')} {recommendation.waterSpec}</p>
                  <p className="text-[#F8F5EF]/75">{waterAdvice}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Zap className="w-4 h-4 text-[#C6A667] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">{t('Công suất điện:', 'Power Load:')} {recommendation.powerKw}</p>
                  <p className="text-[#F8F5EF]/75">{lang === 'vi' ? recommendation.whyVi : recommendation.whyEn}</p>
                </div>
              </div>
            </div>

            {powerWarning && (
              <div className="rounded-lg bg-amber-500/20 border border-amber-300/35 p-3 text-xs text-amber-100 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <span>{powerWarning}</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-white/15 tabular-nums">
              <div>
                <p className="text-[10.5px] text-[#F8F5EF]/65">{t('Hạt rang / tháng', 'Beans / Month')}</p>
                <p className="text-base font-bold font-mono text-[#E8D5A8]">{financials.monthlyKg.toFixed(1)} kg</p>
              </div>
              <div>
                <p className="text-[10.5px] text-[#F8F5EF]/65">
                  {financials.isPersonal ? t('Tiết kiệm / tháng', 'Saved / Month') : t('Đóng góp lãi / tháng', 'Est. Net / Month')}
                </p>
                <p className="text-base font-bold font-mono text-white">
                  {formatPrice(Math.round(financials.monthlyBenefit))}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-[#F8F5EF]/65">{t('Hoàn vốn thiết bị', 'Est. Payback')}</p>
                <p className="text-base font-bold font-mono text-emerald-300">
                  {financials.paybackMonths > 0 ? `${financials.paybackMonths.toFixed(1)} ${t('tháng', 'mo')}` : '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Matched ROAR Coffee Beans */}
          {matchedBeans.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Hạt rang ROAR tương thích nhất với cấu hình này', 'Best-Matched ROAR Beans for This Setup')}
                </h3>
                <Link
                  to={localePath('/mau-thu-quan-cafe')}
                  className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>{t('Đặt bộ mẫu thử B2B', 'Order B2B Sample Kit')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="space-y-2.5">
                {matchedBeans.map((bean) => {
                  const v0 = bean.variants?.[0];
                  const priceVnd = v0?.priceVnd ?? bean.price_vnd;
                  const priceUsd = v0?.priceUsd ?? bean.price_usd;
                  return (
                    <div
                      key={bean.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8"
                    >
                      <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-white">
                        <MediaImage
                          imageKey={v0?.imageKey || bean.image_key}
                          alt={lang === 'vi' ? bean.name_vi : bean.name_en}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={localePath(`/product/${bean.slug}`)}
                          className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] truncate block"
                        >
                          {lang === 'vi' ? bean.name_vi : bean.name_en}
                        </Link>
                        <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 truncate">
                          {v0?.label || '500g'} · <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{formatPrice(priceVnd)}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          addToCart({
                            productId: bean.id,
                            slug: bean.slug,
                            sku: v0?.sku || bean.sku,
                            nameVi: bean.name_vi,
                            nameEn: bean.name_en,
                            variantLabel: v0?.label || '500g',
                            unitPriceVnd: priceVnd,
                            unitPriceUsd: priceUsd,
                            category: bean.category,
                            quantity: 1,
                            imageKey: v0?.imageKey || bean.image_key,
                          });
                          showToast(t(`Đã thêm "${bean.name_vi}" vào giỏ!`, `Added "${bean.name_en}" to cart!`));
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{t('Thêm giỏ', 'Add')}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

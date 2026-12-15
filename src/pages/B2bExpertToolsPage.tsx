import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileCheck2,
  Globe,
  MapPin,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

/* ============================================================================
 * 1. SCA / CQI 350g GREEN BEAN DEFECT COUNTER (/kiem-dinh-nhan-xanh)
 * ============================================================================ */

interface DefectSpec {
  id: string;
  cat: 1 | 2;
  nameVi: string;
  nameEn: string;
  perFullDefect: number; // e.g., 1 = 1 bean = 1 full defect; 5 = 5 beans = 1 full defect
}

const SCA_DEFECTS: DefectSpec[] = [
  // Category 1 (Primary Defects)
  { id: 'full_black', cat: 1, nameVi: 'Hạt đen toàn phần (Full Black)', nameEn: 'Full Black', perFullDefect: 1 },
  { id: 'full_sour', cat: 1, nameVi: 'Hạt chua toàn phần (Full Sour)', nameEn: 'Full Sour', perFullDefect: 1 },
  { id: 'dried_cherry', cat: 1, nameVi: 'Quả khô / Vỏ trấu nguyên quả (Pod)', nameEn: 'Dried Cherry / Pod', perFullDefect: 1 },
  { id: 'fungus', cat: 1, nameVi: 'Hạt nấm mốc (Fungus Damaged)', nameEn: 'Fungus Damaged', perFullDefect: 1 },
  { id: 'foreign_matter', cat: 1, nameVi: 'Tạp chất / Đá / Cành (Foreign Matter)', nameEn: 'Foreign Matter', perFullDefect: 1 },
  { id: 'severe_insect', cat: 1, nameVi: 'Sâu đục nặng ≥3 lỗ (Severe Insect)', nameEn: 'Severe Insect Damage', perFullDefect: 5 },
  // Category 2 (Secondary Defects)
  { id: 'partial_black', cat: 2, nameVi: 'Hạt đen một phần (Partial Black)', nameEn: 'Partial Black', perFullDefect: 3 },
  { id: 'partial_sour', cat: 2, nameVi: 'Hạt chua một phần (Partial Sour)', nameEn: 'Partial Sour', perFullDefect: 3 },
  { id: 'parchment', cat: 2, nameVi: 'Vỏ thóc (Parchment)', nameEn: 'Parchment', perFullDefect: 5 },
  { id: 'floater', cat: 2, nameVi: 'Hạt nổi / Bạc màu (Floater)', nameEn: 'Floater', perFullDefect: 5 },
  { id: 'immature', cat: 2, nameVi: 'Hạt non / Quaker (Immature)', nameEn: 'Immature / Unripe', perFullDefect: 5 },
  { id: 'withered', cat: 2, nameVi: 'Hạt teo nhăn (Withered)', nameEn: 'Withered', perFullDefect: 5 },
  { id: 'shell', cat: 2, nameVi: 'Hạt tai voi / Vỏ sò (Shell)', nameEn: 'Shell', perFullDefect: 5 },
  { id: 'broken_chipped', cat: 2, nameVi: 'Hạt vỡ / Sứt mẻ (Broken / Cut)', nameEn: 'Broken / Chipped / Cut', perFullDefect: 5 },
  { id: 'hull_husk', cat: 2, nameVi: 'Mảnh vỏ lụa / Vỏ trấu (Hull/Husk)', nameEn: 'Hull / Husk', perFullDefect: 5 },
  { id: 'slight_insect', cat: 2, nameVi: 'Sâu đục nhẹ 1–2 lỗ (Slight Insect)', nameEn: 'Slight Insect Damage', perFullDefect: 10 },
];

export const GreenBeanDefectCounterPage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { showToast } = useStore();

  const [lotCode, setLotCode] = useState('ROAR-DL-2026-S18');
  const [species, setSpecies] = useState<'robusta' | 'arabica'>('robusta');
  const [moisturePct, setMoisturePct] = useState(11.8);
  const [screenSize, setScreenSize] = useState<'S18' | 'S16' | 'S13'>('S18');
  const [counts, setCounts] = useState<Record<string, number>>({});

  const adjust = (id: string, delta: number) => {
    setCounts((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] || 0) + delta) }));
  };

  const summary = useMemo(() => {
    let cat1Full = 0;
    let cat2Full = 0;
    let totalBeansCounted = 0;
    for (const def of SCA_DEFECTS) {
      const c = counts[def.id] || 0;
      totalBeansCounted += c;
      const eq = c / def.perFullDefect;
      if (def.cat === 1) cat1Full += eq;
      else cat2Full += eq;
    }
    cat1Full = Number(cat1Full.toFixed(2));
    cat2Full = Number(cat2Full.toFixed(2));
    const totalFull = Number((cat1Full + cat2Full).toFixed(2));
    const moistureOk = moisturePct >= 10.0 && moisturePct <= 12.5;

    let gradeLabel = '';
    let gradeTone: 'emerald' | 'sky' | 'amber' | 'rose' = 'emerald';
    if (species === 'arabica') {
      if (cat1Full === 0 && cat2Full <= 5 && moistureOk) {
        gradeLabel = 'Specialty Grade (SCA Đặc Sản · ≤5 Lỗi cấp 2, 0 Lỗi cấp 1)';
        gradeTone = 'emerald';
      } else if (totalFull <= 8 && moistureOk) {
        gradeLabel = 'Premium Grade 1 (Chuẩn Xuất Khẩu Cao Cấp)';
        gradeTone = 'sky';
      } else if (totalFull <= 23) {
        gradeLabel = 'Exchange / Commercial Grade 2';
        gradeTone = 'amber';
      } else {
        gradeLabel = 'Below Standard (Cần bắn màu & sàng lọc lại)';
        gradeTone = 'rose';
      }
    } else {
      if (cat1Full === 0 && cat2Full <= 5 && moistureOk) {
        gradeLabel = 'Fine Robusta (CQI Chuẩn Đặc Sản · 0 Lỗi cấp 1, ≤5 Lỗi cấp 2)';
        gradeTone = 'emerald';
      } else if (totalFull <= 12 && moistureOk) {
        gradeLabel = 'Premium Robusta Grade 1 (Xuất khẩu chuẩn cao)';
        gradeTone = 'sky';
      } else if (totalFull <= 28) {
        gradeLabel = 'Commercial Robusta Grade 2';
        gradeTone = 'amber';
      } else {
        gradeLabel = 'Off-Grade (Cần tách đá, sàng trọng lực & bắn màu)';
        gradeTone = 'rose';
      }
    }

    return { cat1Full, cat2Full, totalFull, totalBeansCounted, moistureOk, gradeLabel, gradeTone };
  }, [counts, moisturePct, species]);

  const handlePrintSheet = () => {
    window.print();
    showToast(t('Đã mở hộp thoại in Biên bản kiểm định nhân xanh A4!', 'Opened A4 Green Bean Grading Report print dialog!'));
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-8 border border-[#C6A667]/30 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
            ROAR GREEN COFFEE QC · SCA / CQI 350G PROTOCOL
          </p>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold">
            {t('Bộ Đếm Lỗi Nhân Xanh Chuẩn SCA / CQI (Mẫu 350g)', 'SCA / CQI 350g Green Bean Physical Defect Counter')}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            {t(
              'Bấm đếm trực tiếp lỗi vật lý Cấp 1 & Cấp 2 trên mẫu 350g nhân xanh, tự quy đổi Full Defect Equivalents, kiểm tra độ ẩm 10–12.5% và phân hạng Specialty / Fine Robusta.',
              'Tap to tally Category 1 & 2 defects on a 350g green sample, auto-convert Full Defect Equivalents, and classify Specialty / Fine Robusta / Export grades.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => setCounts({})}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('Đặt lại mẫu', 'Reset Sample')}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintSheet}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d5b578] text-[#111111] text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{t('In Biên Bản QC (A4)', 'Print QC Sheet')}</span>
          </button>
        </div>
      </div>

      {/* Lot Header Controls */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 text-xs">
        <label className="space-y-1">
          <span className="font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Mã lô nhân xanh', 'Lot Code')}</span>
          <input
            type="text"
            value={lotCode}
            onChange={(e) => setLotCode(e.target.value)}
            className="w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono font-bold"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Giống hạt (Protocol)', 'Species')}</span>
          <select
            value={species}
            onChange={(e) => setSpecies(e.target.value as 'robusta' | 'arabica')}
            className="w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-semibold"
          >
            <option value="robusta">Robusta (CQI Fine Robusta)</option>
            <option value="arabica">Arabica (SCA Specialty)</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Độ ẩm mẫu (%) · Chuẩn 10–12.5%', 'Moisture % (10–12.5%)')}</span>
          <input
            type="number"
            step="0.1"
            min={7}
            max={18}
            value={moisturePct}
            onChange={(e) => setMoisturePct(Number(e.target.value) || 0)}
            className={`w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border px-3 py-2 font-mono font-bold tabular-nums ${
              summary.moistureOk ? 'border-emerald-500/50' : 'border-rose-500'
            }`}
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Cỡ sàng chính', 'Screen Size')}</span>
          <select
            value={screenSize}
            onChange={(e) => setScreenSize(e.target.value as 'S18' | 'S16' | 'S13')}
            className="w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono font-bold"
          >
            <option value="S18">Sàng 18 (≥7.1mm)</option>
            <option value="S16">Sàng 16 (≥6.3mm)</option>
            <option value="S13">Sàng 13 (≥5.0mm)</option>
          </select>
        </label>
      </div>

      {/* Live Grading Verdict Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 flex flex-col justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55">
              {t('Kết luận phân hạng mẫu 350g', 'Official 350g Classification')}
            </p>
            <p
              className={`mt-1 text-base sm:text-lg font-bold ${
                summary.gradeTone === 'emerald'
                  ? 'text-[#00552B] dark:text-emerald-400'
                  : summary.gradeTone === 'sky'
                    ? 'text-sky-700 dark:text-sky-300'
                    : summary.gradeTone === 'amber'
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {summary.gradeLabel}
            </p>
          </div>
          {!summary.moistureOk && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 rounded-lg px-3 py-2 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {t(`Độ ẩm ${moisturePct}% nằm ngoài vùng an toàn 10.0% – 12.5% (nguy cơ mốc hoặc hạt giòn vỡ).`, `Moisture ${moisturePct}% is outside the 10.0–12.5% export window.`)}
            </p>
          )}
        </div>

        <div className="lg:col-span-7 grid grid-cols-3 gap-3 tabular-nums">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-rose-500/25 p-4">
            <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">{t('Lỗi Cấp 1 (Primary)', 'Cat 1 Full Defects')}</p>
            <p className="text-3xl font-mono font-extrabold text-rose-700 dark:text-rose-300 mt-1">{summary.cat1Full}</p>
            <p className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Chuẩn Đặc Sản: 0 lỗi', 'Specialty max: 0')}</p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-amber-500/25 p-4">
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">{t('Lỗi Cấp 2 (Secondary)', 'Cat 2 Full Defects')}</p>
            <p className="text-3xl font-mono font-extrabold text-amber-800 dark:text-amber-300 mt-1">{summary.cat2Full}</p>
            <p className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Chuẩn Đặc Sản: ≤ 5 lỗi', 'Specialty max: 5')}</p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#00552B]/25 p-4">
            <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">{t('Tổng Full Defects', 'Total Full Defects')}</p>
            <p className="text-3xl font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] mt-1">{summary.totalFull}</p>
            <p className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{summary.totalBeansCounted} {t('hạt lỗi đã nhặt', 'beans tallied')}</p>
          </div>
        </div>
      </div>

      {/* Category 1 & Category 2 Counters */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2].map((catNum) => (
          <div key={catNum} className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#202020]/10 dark:border-white/10">
              <h2 className="text-sm font-bold text-[#202020] dark:text-white flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                {catNum === 1 ? t('Lỗi Cấp 1 — Primary Defects (Nghiêm trọng)', 'Category 1 — Primary Defects') : t('Lỗi Cấp 2 — Secondary Defects', 'Category 2 — Secondary Defects')}
              </h2>
              <span className="font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {catNum === 1 ? summary.cat1Full : summary.cat2Full} eq
              </span>
            </div>
            <div className="space-y-2">
              {SCA_DEFECTS.filter((d) => d.cat === catNum).map((def) => {
                const c = counts[def.id] || 0;
                const eq = Number((c / def.perFullDefect).toFixed(2));
                return (
                  <div key={def.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                        {lang === 'en' ? def.nameEn : def.nameVi}
                      </p>
                      <p className="text-[10.5px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
                        {def.perFullDefect} {t('hạt = 1 lỗi quy đổi', 'beans = 1 full')} · {eq} eq
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 print:hidden">
                      <button
                        type="button"
                        onClick={() => adjust(def.id, -1)}
                        className="w-7 h-7 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 flex items-center justify-center cursor-pointer hover:border-[#00552B]"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-9 text-center font-mono text-xs font-bold tabular-nums">{c}</span>
                      <button
                        type="button"
                        onClick={() => adjust(def.id, 1)}
                        className="w-7 h-7 rounded-lg bg-[#00552B] text-white flex items-center justify-center cursor-pointer hover:bg-[#003D25]"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => adjust(def.id, 5)}
                        className="px-2 h-7 rounded-lg bg-[#C6A667]/25 text-[#111111] dark:text-[#F3D79B] font-mono text-[10.5px] font-bold cursor-pointer hover:bg-[#C6A667]/40"
                      >
                        +5
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-[#F8F5EF] dark:bg-[#16221C] border border-[#00552B]/20 p-4 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
        <span className="font-medium text-[#202020]/80 dark:text-[#F1EFEA]/80">
          {t('Cần nguồn Cà Phê Nhân Xanh 27 SKU (Natural, Honey, Washed CBU) đã bắn màu sạch lỗi?', 'Need color-sorted 27-SKU Vietnam Green Coffee lots ready for roasting or export?')}
        </span>
        <Link to={localePath('/green-coffee')} className="inline-flex items-center gap-1.5 font-bold text-[#00552B] dark:text-[#C6A667] hover:underline">
          <span>{t('Xem bảng giá 27 SKU Nhân Xanh →', 'Explore 27-SKU Green Coffee →')}</span>
        </Link>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. EU DEFORESTATION REGULATION (EUDR) GEOJSON VALIDATOR (/eudr-xuat-khau)
 * ============================================================================ */

const EUDR_SAMPLE_PLOTS: Record<string, { label: string; farmName: string; region: string; geojson: string }> = {
  daklak_polygon: {
    label: 'Đắk Lắk · Cư M’gar (6.4 ha · Polygon >4ha)',
    farmName: 'ROAR Partner Farm — Cư M’gar Lot #08',
    region: 'Đắk Lắk, Việt Nam',
    geojson: JSON.stringify(
      {
        type: 'Feature',
        properties: { plot_id: 'VN-DL-CMG-008', crop: 'Robusta Fine S18', harvest_year: 2026 },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [108.081245, 12.824112],
              [108.083912, 12.824285],
              [108.084204, 12.822105],
              [108.081611, 12.821922],
              [108.081245, 12.824112],
            ],
          ],
        },
      },
      null,
      2
    ),
  },
  caudat_point: {
    label: 'Cầu Đất · Đà Lạt (2.2 ha · Smallholder <4ha)',
    farmName: 'ROAR Highland Arabica — Cầu Đất Lot #14',
    region: 'Lâm Đồng, Việt Nam',
    geojson: JSON.stringify(
      {
        type: 'Feature',
        properties: { plot_id: 'VN-LD-CD-014', crop: 'Arabica Bourbon Washed', area_ha: 2.2 },
        geometry: {
          type: 'Point',
          coordinates: [108.553218, 11.883462],
        },
      },
      null,
      2
    ),
  },
};

function computePolygonAreaHa(ring: number[][]): number {
  if (ring.length < 4) return 0;
  const R = 6371000; // Earth radius meters
  let total = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[i + 1];
    const radLon1 = (lon1 * Math.PI) / 180;
    const radLat1 = (lat1 * Math.PI) / 180;
    const radLon2 = (lon2 * Math.PI) / 180;
    const radLat2 = (lat2 * Math.PI) / 180;
    total += (radLon2 - radLon1) * (2 + Math.sin(radLat1) + Math.sin(radLat2));
  }
  const areaM2 = Math.abs((total * R * R) / 2);
  return Number((areaM2 / 10000).toFixed(2));
}

const EXPORT_DOC_CHECKLIST = [
  { id: 'dds', label: 'EUDR Due Diligence Statement (DDS) & GeoJSON WGS84 (6 chữ số thập phân)' },
  { id: 'eur1', label: 'C/O Form EUR.1 (Chứng nhận xuất xứ ưu đãi thuế 0% hiệp định EVFTA vào EU)' },
  { id: 'phyto', label: 'Phytosanitary Certificate (Chứng thư kiểm dịch thực vật Cục BVTV)' },
  { id: 'ico', label: 'ICO Certificate of Origin (Chứng nhận xuất xứ Tổ chức Cà phê Quốc tế)' },
  { id: 'fumigation', label: 'Fumigation Certificate (Chứng thư hun trùng Container xuất khẩu)' },
  { id: 'coa', label: 'Certificate of Analysis — COA (Độ ẩm ≤12.5%, Ochratoxin A, Dư lượng thuốc BVTV)' },
];

export const EudrComplianceCheckerPage: React.FC = () => {
  const { t, localePath } = useI18n();
  const { showToast } = useStore();

  const [farmName, setFarmName] = useState(EUDR_SAMPLE_PLOTS.daklak_polygon.farmName);
  const [rawGeoJson, setRawGeoJson] = useState(EUDR_SAMPLE_PLOTS.daklak_polygon.geojson);
  const [checkedDocs, setCheckedDocs] = useState<string[]>(['dds', 'eur1', 'coa']);

  const validation = useMemo(() => {
    const checks: Array<{ ok: boolean; label: string }> = [];
    let areaHa = 0;
    let ring: number[][] = [];
    let geomType = 'Unknown';

    try {
      const parsed = JSON.parse(rawGeoJson);
      const geom = parsed?.type === 'Feature' ? parsed.geometry : parsed?.type === 'FeatureCollection' ? parsed.features?.[0]?.geometry : parsed;
      geomType = geom?.type || 'Unknown';

      if (geomType === 'Polygon' && Array.isArray(geom.coordinates?.[0])) {
        ring = geom.coordinates[0];
        areaHa = computePolygonAreaHa(ring);
        const isClosed =
          ring.length >= 4 &&
          ring[0][0] === ring[ring.length - 1][0] &&
          ring[0][1] === ring[ring.length - 1][1];
        const has6Decimals = ring.every(
          (pt) =>
            Array.isArray(pt) &&
            pt.length >= 2 &&
            Math.abs(pt[0]) <= 180 &&
            Math.abs(pt[1]) <= 90 &&
            String(pt[0]).split('.')[1]?.length >= 5 &&
            String(pt[1]).split('.')[1]?.length >= 5
        );
        checks.push({ ok: true, label: 'Định dạng GeoJSON Polygon hợp lệ (RFC 7946).' });
        checks.push({
          ok: isClosed,
          label: isClosed
            ? `Đa giác khép kín hợp lệ (${ring.length - 1} đỉnh tọa độ).`
            : 'Lỗi EUDR: Điểm đầu và điểm cuối của Polygon chưa trùng khớp (chưa khép kín).',
        });
        checks.push({
          ok: has6Decimals,
          label: has6Decimals
            ? 'Độ chính xác tọa độ WGS84 đạt chuẩn EUDR (≥5–6 chữ số thập phân).'
            : 'Cảnh báo: EUDR khuyến nghị tọa độ tối thiểu 6 chữ số thập phân (~0.11m).',
        });
        checks.push({
          ok: areaHa > 0,
          label: `Diện tích tính toán cầu diện: ${areaHa} ha (${areaHa > 4 ? 'Bắt buộc dùng Polygon — ĐẠT' : 'Dưới 4ha — Dùng Polygon càng tối ưu'}).`,
        });
      } else if (geomType === 'Point' && Array.isArray(geom.coordinates)) {
        const declaredHa = Number(parsed?.properties?.area_ha || 2);
        areaHa = declaredHa;
        const okUnder4 = declaredHa <= 4;
        checks.push({ ok: true, label: `Tọa độ điểm Point hợp lệ (${geom.coordinates[1]}, ${geom.coordinates[0]}).` });
        checks.push({
          ok: okUnder4,
          label: okUnder4
            ? `Diện tích hộ tiểu điền ${declaredHa} ha ≤ 4 ha: Hợp lệ dùng tọa độ điểm theo Điều 9 EUDR.`
            : `Lỗi EUDR: Lô đất ${declaredHa} ha > 4 ha BẮT BUỘC phải cung cấp GeoJSON Polygon khép kín!`,
        });
      } else {
        checks.push({ ok: false, label: 'Không tìm thấy geometry hợp lệ (Polygon hoặc Point) trong GeoJSON.' });
      }
    } catch {
      checks.push({ ok: false, label: 'Cú pháp JSON không hợp lệ — kiểm tra lại dấu phẩy hoặc ngoặc nhọn.' });
    }

    const passed = checks.length > 0 && checks.every((c) => c.ok);
    return { checks, areaHa, ring, geomType, passed };
  }, [rawGeoJson]);

  const svgPoints = useMemo(() => {
    if (validation.ring.length < 4) return '';
    const lons = validation.ring.map((p) => p[0]);
    const lats = validation.ring.map((p) => p[1]);
    const minX = Math.min(...lons);
    const maxX = Math.max(...lons);
    const minY = Math.min(...lats);
    const maxY = Math.max(...lats);
    const spanX = Math.max(0.0001, maxX - minX);
    const spanY = Math.max(0.0001, maxY - minY);
    return validation.ring
      .map(([x, y]) => {
        const sx = 24 + ((x - minX) / spanX) * 192;
        const sy = 136 - ((y - minY) / spanY) * 112;
        return `${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');
  }, [validation.ring]);

  const handleDownloadDds = () => {
    if (!validation.passed) {
      showToast(t('Vui lòng sửa các lỗi GeoJSON trước khi xuất hồ sơ EUDR DDS.', 'Fix GeoJSON validation issues before exporting EUDR DDS.'));
      return;
    }
    const blob = new Blob([rawGeoJson], { type: 'application/geo+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-EUDR-DDS-${new Date().toISOString().slice(0, 10)}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('Đã tải xuống file GeoJSON chuẩn EUDR DDS!', 'Downloaded EUDR-compliant GeoJSON file!'));
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-8 border border-[#C6A667]/30 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
            ROAR EU EXPORT COMPLIANCE · EUDR 2025/2026
          </p>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold">
            {t('Kiểm Tra Chuẩn Chống Phá Rừng Châu Âu (EUDR) & Hồ Sơ Xuất Khẩu', 'EU Deforestation Regulation (EUDR) GeoJSON Validator')}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            {t(
              'Xác thực tọa độ đa giác GeoJSON WGS84, tính diện tích héc-ta (>4ha bắt buộc Polygon khép kín) và chuẩn bị bộ chứng từ xuất khẩu EVFTA sang thị trường EU.',
              'Validate WGS84 GeoJSON polygons, calculate spherical hectare area (>4ha closed-polygon mandate), and verify EU export documents.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadDds}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d5b578] text-[#111111] text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t('Tải file EUDR GeoJSON', 'Export EUDR GeoJSON')}</span>
          </button>
          <Link
            to={localePath('/xuat-khau-fob-cif')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold"
          >
            <span>{t('Tính giá FOB/CIF', 'FOB/CIF Calc')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#202020] dark:text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                {t('Dữ liệu GeoJSON Lô Vườn Trồng (WGS84)', 'Farm Plot GeoJSON (WGS84)')}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(EUDR_SAMPLE_PLOTS).map(([k, sample]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setFarmName(sample.farmName);
                      setRawGeoJson(sample.geojson);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[#00552B]/30 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/10 cursor-pointer"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 text-xs font-semibold"
            />
            <textarea
              rows={11}
              value={rawGeoJson}
              onChange={(e) => setRawGeoJson(e.target.value)}
              spellCheck={false}
              className="w-full rounded-xl bg-[#0D1411] text-emerald-200 border border-white/15 p-3.5 font-mono text-[11.5px] leading-relaxed focus:outline-none focus:border-[#C6A667]"
            />
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#202020] dark:text-white flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              {t('Checklist Chứng Từ Xuất Khẩu Cà Phê Việt Nam sang EU / US / JP', 'Vietnam Coffee Export Document Checklist')}
            </h2>
            <div className="space-y-2">
              {EXPORT_DOC_CHECKLIST.map((docItem) => {
                const checked = checkedDocs.includes(docItem.id);
                return (
                  <button
                    key={docItem.id}
                    type="button"
                    onClick={() =>
                      setCheckedDocs((prev) =>
                        prev.includes(docItem.id) ? prev.filter((x) => x !== docItem.id) : [...prev, docItem.id]
                      )
                    }
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs flex items-center gap-2.5 cursor-pointer ${
                      checked
                        ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-400/50'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10'
                    }`}
                  >
                    <span className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${checked ? 'bg-[#00552B] text-white' : 'border border-[#202020]/30'}`}>
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                    <span>{docItem.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-[116px]">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  {t('Trạng thái kiểm định EUDR', 'EUDR Validation Result')}
                </p>
                <p className={`text-lg font-bold mt-0.5 ${validation.passed ? 'text-[#00552B] dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {validation.passed ? t('ĐẠT CHUẨN NỘP CỔNG EU TRACES', 'EU TRACES READY ✓') : t('CHƯA ĐẠT — CẦN BỔ SUNG', 'NEEDS FIXES')}
                </p>
              </div>
              <span className="font-mono text-xl font-extrabold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {validation.areaHa} ha
              </span>
            </div>

            {/* SVG Polygon Plot Preview */}
            <div className="rounded-xl bg-[#0D1B14] border border-[#C6A667]/30 p-3">
              <svg viewBox="0 0 240 160" className="w-full h-40">
                <defs>
                  <pattern id="eudrGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#C6A667" strokeOpacity="0.14" strokeWidth="0.7" />
                  </pattern>
                </defs>
                <rect width="240" height="160" fill="url(#eudrGrid)" />
                {svgPoints ? (
                  <polygon points={svgPoints} fill="#00552B" fillOpacity="0.55" stroke="#C6A667" strokeWidth="2.5" />
                ) : (
                  <circle cx="120" cy="80" r="10" fill="#C6A667" fillOpacity="0.8" stroke="#FFFFFF" strokeWidth="2" />
                )}
                <text x="12" y="18" fill="#C6A667" fontSize="9" fontFamily="monospace">
                  {validation.geomType.toUpperCase()} · {validation.areaHa} HA · ZERO DEFORESTATION &gt; 2020-12-31
                </text>
              </svg>
            </div>

            <div className="space-y-2">
              {validation.checks.map((c, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-xl text-xs flex items-start gap-2 ${
                    c.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/35 text-rose-900 dark:text-rose-200'
                  }`}
                >
                  {c.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
                  <span>{c.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. CAFE LOCATION & FOOTFALL SCORECARD (/cham-diem-mat-bang-quan)
 * ============================================================================ */

interface SiteCriterion {
  id: string;
  labelVi: string;
  weight: number;
  hintVi: string;
}

const SITE_CRITERIA: SiteCriterion[] = [
  { id: 'frontage', labelVi: 'Chiều ngang mặt tiền & tầm nhìn từ xa', weight: 12, hintVi: 'Lý tưởng ≥ 4.5m, không bị cột điện/cây che biển' },
  { id: 'parking', labelVi: 'Chỗ đậu xe máy / ô tô thuận tiện', weight: 14, hintVi: 'Bắt buộc ≥ 10–15 xe máy cho quán take-away/ngồi lại' },
  { id: 'office_density', labelVi: 'Mật độ văn phòng, trường học, chung cư (300m)', weight: 14, hintVi: 'Khách uống lặp lại hàng ngày là sống còn' },
  { id: 'traffic', labelVi: 'Lưu lượng giao thông & hướng đi làm buổi sáng', weight: 10, hintVi: 'Bên phải chiều đi làm 6h30–9h30 lợi thế gấp đôi' },
  { id: 'sun_direction', labelVi: 'Hướng nắng chiều & độ thoáng mát', weight: 6, hintVi: 'Tránh hướng Tây gắt tốn điện máy lạnh & ngại ngồi' },
  { id: 'competitors', labelVi: 'Mức độ cạnh tranh trong bán kính 200m', weight: 8, hintVi: 'Có 2–3 quán đông là dấu hiệu cầu lớn, đừng sợ' },
  { id: 'rent_ratio', labelVi: 'Mức giá thuê so với doanh thu kỳ vọng', weight: 12, hintVi: 'An toàn nhất khi tiền thuê ≤ 12–15% doanh thu' },
  { id: 'lease_term', labelVi: 'Thời hạn hợp đồng & điều khoản tăng giá', weight: 8, hintVi: 'Tối thiểu 3–5 năm, trần tăng ≤ 10% sau 2 năm' },
  { id: 'utilities', labelVi: 'Hạ tầng điện 3 pha, cấp thoát nước & WC', weight: 8, hintVi: 'Máy pha 2 group + máy xay + điều hòa cần điện khỏe' },
  { id: 'renovation', labelVi: 'Hiện trạng bàn giao & chi phí cải tạo ban đầu', weight: 8, hintVi: 'Trần/sàn sẵn tốt giúp tiết kiệm 150–300 triệu CAPEX' },
];

interface SavedSiteCandidate {
  id: string;
  name: string;
  rentM: number;
  avgCupK: number;
  score: number;
  cupsForRentPerDay: number;
  redFlags: string[];
}

const SAVED_SITES_KEY = 'roar_saved_cafe_sites_v1';

export const CafeLocationScorecardPage: React.FC = () => {
  const { t, localePath } = useI18n();
  const { showToast } = useStore();

  const [siteName, setSiteName] = useState('Mặt bằng #1 — Nguyễn Đình Chiểu, Q.3');
  const [rentMillionVnd, setRentMillionVnd] = useState(28);
  const [avgCupPriceK, setAvgCupPriceK] = useState(38);
  const [expectedCupsPerDay, setExpectedCupsPerDay] = useState(140);
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(SITE_CRITERIA.map((c) => [c.id, 7]))
  );
  const [savedSites, setSavedSites] = useState<SavedSiteCandidate[]>(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_SITES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const analysis = useMemo(() => {
    const weightedSum = SITE_CRITERIA.reduce((sum, c) => sum + ((scores[c.id] || 5) / 10) * c.weight, 0);
    const totalScore = Math.round(weightedSum);
    const monthlyRevM = (expectedCupsPerDay * avgCupPriceK * 30) / 1000;
    const rentPct = monthlyRevM > 0 ? Number(((rentMillionVnd / monthlyRevM) * 100).toFixed(1)) : 100;
    // Gross margin per cup ~68%
    const grossProfitPerCupK = Math.max(5, avgCupPriceK * 0.68);
    const cupsForRentPerDay = Math.ceil((rentMillionVnd * 1000) / 30 / grossProfitPerCupK);

    const redFlags: string[] = [];
    if (rentPct > 18) redFlags.push(`Tiền thuê chiếm ${rentPct}% doanh thu dự kiến (ngưỡng nguy hiểm >18%).`);
    if ((scores.parking || 5) <= 4) redFlags.push('Điểm chỗ để xe quá thấp (≤4/10) — rủi ro mất 40% khách dừng mua.');
    if ((scores.lease_term || 5) <= 4) redFlags.push('Hợp đồng ngắn hạn (≤4/10) — dễ bị lấy lại mặt bằng trước khi hoàn vốn.');
    if ((scores.frontage || 5) <= 4) redFlags.push('Mặt tiền hẹp/khuất tầm nhìn — chi phí marketing kéo khách sẽ rất cao.');

    return { totalScore, monthlyRevM: Number(monthlyRevM.toFixed(1)), rentPct, cupsForRentPerDay, redFlags };
  }, [scores, rentMillionVnd, avgCupPriceK, expectedCupsPerDay]);

  const handleSaveSite = () => {
    const entry: SavedSiteCandidate = {
      id: `site-${Date.now()}`,
      name: siteName.trim() || 'Mặt bằng chưa đặt tên',
      rentM: rentMillionVnd,
      avgCupK: avgCupPriceK,
      score: analysis.totalScore,
      cupsForRentPerDay: analysis.cupsForRentPerDay,
      redFlags: analysis.redFlags,
    };
    const next = [entry, ...savedSites].slice(0, 3);
    setSavedSites(next);
    try {
      window.localStorage.setItem(SAVED_SITES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    showToast(t(`Đã lưu "${entry.name}" vào bảng so sánh tối đa 3 mặt bằng!`, `Saved "${entry.name}" to 3-site comparison!`));
  };

  const handleDeleteSite = (id: string) => {
    const next = savedSites.filter((s) => s.id !== id);
    setSavedSites(next);
    try {
      window.localStorage.setItem(SAVED_SITES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-8 border border-[#C6A667]/30 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
            ROAR F&B SITE SELECTION · 10-PILLAR SCORECARD
          </p>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold">
            {t('Chấm Điểm & So Sánh Mặt Bằng Mở Quán Cà Phê', 'Cafe Location & Footfall Scorecard')}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            {t(
              'Thẩm định mặt bằng dự định thuê theo 10 tiêu chí thực chiến ngành F&B, cảnh báo sớm rủi ro “đỏ”, tính số ly/ngày phải bán để gánh tiền thuê và so sánh song song 3 địa điểm.',
              'Score candidate cafe locations on 10 weighted F&B criteria, spot deal-breaker red flags, compute daily cups needed for rent, and compare up to 3 sites.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={handleSaveSite}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d5b578] text-[#111111] text-xs font-bold cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>{t('Lưu So Sánh (Tối đa 3)', 'Save to Compare')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{t('In PDF', 'Print PDF')}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="sm:col-span-2 space-y-1">
                <span className="font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Tên / Địa chỉ mặt bằng đang khảo sát', 'Candidate Site Name')}</span>
                <input
                  type="text"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-semibold"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Giá thuê mặt bằng (Triệu/tháng)', 'Monthly Rent (M VND)')}</span>
                <input
                  type="number"
                  min={2}
                  max={500}
                  value={rentMillionVnd}
                  onChange={(e) => setRentMillionVnd(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono font-bold tabular-nums"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Giá ly TB (k)', 'Avg Cup (k)')}</span>
                  <input
                    type="number"
                    min={15}
                    max={150}
                    value={avgCupPriceK}
                    onChange={(e) => setAvgCupPriceK(Math.max(10, Number(e.target.value) || 20))}
                    className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono font-bold tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Dự kiến ly/ngày', 'Cups / Day')}</span>
                  <input
                    type="number"
                    min={20}
                    max={1500}
                    value={expectedCupsPerDay}
                    onChange={(e) => setExpectedCupsPerDay(Math.max(10, Number(e.target.value) || 50))}
                    className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono font-bold tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
              {SITE_CRITERIA.map((c) => {
                const val = scores[c.id] || 5;
                return (
                  <div key={c.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                        {c.labelVi} <span className="text-[10.5px] font-mono opacity-55">({c.weight}%)</span>
                      </span>
                      <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">{val}/10</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={val}
                      onChange={(e) => setScores((prev) => ({ ...prev, [c.id]: Number(e.target.value) }))}
                      className="w-full accent-[#00552B] cursor-pointer"
                    />
                    <p className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{c.hintVi}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-[116px]">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Điểm Thẩm Định Mặt Bằng', 'Site Viability Score')}</p>
                <p
                  className={`text-4xl font-mono font-extrabold tabular-nums mt-1 ${
                    analysis.totalScore >= 78
                      ? 'text-[#00552B] dark:text-emerald-400'
                      : analysis.totalScore >= 60
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {analysis.totalScore}/100
                </p>
              </div>
              <div className="text-right text-xs tabular-nums">
                <p className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Tỷ lệ tiền thuê / Doanh thu', 'Rent / Revenue Ratio')}</p>
                <p className={`text-xl font-mono font-bold ${analysis.rentPct <= 15 ? 'text-[#00552B] dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {analysis.rentPct}%
                </p>
                <p className="text-[10.5px] opacity-60">{t(`DT ước tính ~${analysis.monthlyRevM}tr/tháng`, `Est. rev ~${analysis.monthlyRevM}M/mo`)}</p>
              </div>
            </div>

            <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 flex items-center justify-between gap-3 text-xs tabular-nums">
              <span className="flex items-center gap-2 font-semibold text-[#202020] dark:text-[#F1EFEA]">
                <Building2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                {t('Số ly tối thiểu/ngày CHỈ để gánh tiền thuê:', 'Min. daily cups JUST to pay rent:')}
              </span>
              <span className="font-mono text-base font-extrabold text-[#00552B] dark:text-[#C6A667] shrink-0">
                {analysis.cupsForRentPerDay} {t('ly/ngày', 'cups/day')}
              </span>
            </div>

            {analysis.redFlags.length === 0 ? (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{t('Không phát hiện Red Flag nguy hiểm! Mặt bằng có nền tảng tài chính an toàn để đàm phán ký thuê.', 'Zero critical Red Flags detected — financially sound to negotiate!')}</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                {analysis.redFlags.map((rf, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{rf}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {savedSites.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                {t(`So sánh nhanh ${savedSites.length} mặt bằng đã lưu`, `Comparing ${savedSites.length} Saved Locations`)}
              </p>
              <div className="space-y-2">
                {savedSites.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] flex items-center justify-between gap-3 text-xs tabular-nums">
                    <div className="min-w-0">
                      <p className="font-bold text-[#202020] dark:text-white truncate">{s.name}</p>
                      <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                        Thuê {s.rentM}tr/th · Gánh thuê: {s.cupsForRentPerDay} ly/ngày · {s.redFlags.length} cảnh báo
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-1 rounded-lg bg-[#00552B] text-white font-mono font-bold">{s.score}đ</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSite(s.id)}
                        className="p-1 text-[#202020]/45 hover:text-rose-600 cursor-pointer print:hidden"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 flex items-center justify-between gap-3 text-xs print:hidden">
            <span>{t('Chốt được mặt bằng? Tính tiếp vốn đầu tư CAPEX:', 'Picked a site? Run CAPEX & payback next:')}</span>
            <Link to={localePath('/du-toan-mo-quan-capex')} className="font-bold text-[#00552B] dark:text-[#C6A667] hover:underline shrink-0">
              {t('Dự toán CAPEX →', 'CAPEX Tool →')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

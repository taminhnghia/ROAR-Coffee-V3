import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flame, Pause, Play, RotateCcw, ShoppingBag, Thermometer } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from './MediaImage';
import { completeQuestStep } from '../lib/dailyQuestEngine';

interface RoastStageMeta {
  id: 'green' | 'light' | 'medium' | 'med_dark' | 'dark';
  progress: number;
  labelVi: string;
  labelEn: string;
  phaseVi: string;
  phaseEn: string;
  tempC: number;
  timeSec: number;
  agtron: number;
  color: [number, number, number];
  notesVi: string[];
  notesEn: string[];
  descVi: string;
  descEn: string;
  matchedSlug: string;
  fallbackCategory: string;
  acidity: number;
  sweetness: number;
  body: number;
  roastiness: number;
}

const ROAST_STAGES: RoastStageMeta[] = [
  {
    id: 'green',
    progress: 0,
    labelVi: 'Nhân Xanh',
    labelEn: 'Green Bean',
    phaseVi: 'Giai đoạn sấy khô ẩm (Drying)',
    phaseEn: 'Drying Phase',
    tempC: 145,
    timeSec: 180,
    agtron: 92,
    color: [142, 166, 122],
    notesVi: ['Cỏ tươi', 'Hạt tươi nguyên bản', 'Chưa phát triển đường'],
    notesEn: ['Fresh grass', 'Raw seed', 'Pre-caramelization'],
    descVi: 'Hạt nhân xanh Tây Nguyên sàng 18 chứa 11–12% độ ẩm, đang làm khô đồng đều trước khi bước vào phản ứng Maillard.',
    descEn: 'Highland Screen-18 green coffee at 11–12% moisture drying evenly before Maillard reactions begin.',
    matchedSlug: 'arabica-selection',
    fallbackCategory: 'green_bean',
    acidity: 35,
    sweetness: 20,
    body: 25,
    roastiness: 5,
  },
  {
    id: 'light',
    progress: 34,
    labelVi: 'Rang Sáng',
    labelEn: 'Light Roast',
    phaseVi: 'Ngay sau Tiếng Nổ 1 (First Crack)',
    phaseEn: 'Just Past First Crack',
    tempC: 198,
    timeSec: 540,
    agtron: 72,
    color: [164, 110, 62],
    notesVi: ['Hoa nhài trắng', 'Cam chanh tươi', 'Trà đào thanh'],
    notesEn: ['White jasmine', 'Crisp citrus', 'Peach tea'],
    descVi: 'Hạt nở rộ sau First Crack (196°C), giữ nguyên tối đa bản sắc vùng trồng Cầu Đất với độ chua trái cây trong trẻo.',
    descEn: 'Beans expand right after First Crack (196°C), preserving bright floral and citrus terroir of Cau Dat.',
    matchedSlug: 'arabica-selection',
    fallbackCategory: 'roasted',
    acidity: 92,
    sweetness: 76,
    body: 52,
    roastiness: 22,
  },
  {
    id: 'medium',
    progress: 58,
    labelVi: 'Rang Vừa',
    labelEn: 'Medium Roast',
    phaseVi: 'Phát triển đường Caramel (Sweet Peak)',
    phaseEn: 'Caramelization Sweet Peak',
    tempC: 210,
    timeSec: 650,
    agtron: 58,
    color: [118, 68, 36],
    notesVi: ['Caramel mật ong', 'Hạt dẻ rang', 'Cam chín dịu'],
    notesEn: ['Honey caramel', 'Toasted hazelnut', 'Sweet orange'],
    descVi: 'Đỉnh cao cân bằng giữa độ ngọt caramel, hương thơm lan tỏa và hậu vị sạch — lý tưởng cho Pour-Over, Cold Brew và Espresso sáng.',
    descEn: 'Peak harmony of honey caramel sweetness, rich aroma, and clean finish — ideal for Pour-Over and balanced Espresso.',
    matchedSlug: 'signature-reserve',
    fallbackCategory: 'roasted',
    acidity: 68,
    sweetness: 95,
    body: 74,
    roastiness: 48,
  },
  {
    id: 'med_dark',
    progress: 80,
    labelVi: 'Vừa-Đậm',
    labelEn: 'Medium-Dark',
    phaseVi: 'Chớm Tiếng Nổ 2 (Full City+)',
    phaseEn: 'Approaching Second Crack',
    tempC: 222,
    timeSec: 760,
    agtron: 46,
    color: [76, 40, 20],
    notesVi: ['Sô-cô-la đen 70%', 'Kẹo bơ cứng', 'Crema hổ phách dày'],
    notesEn: ['70% dark chocolate', 'Toffee', 'Thick tiger crema'],
    descVi: 'Đường chuyển hóa sâu tạo độ sánh dày và crema mịn chuẩn gu Espresso & Phin hiện đại, hầu như không còn vị chua gắt.',
    descEn: 'Deep sugar development builds syrupy body and thick crema for Espresso and modern Vietnamese Phin with low acidity.',
    matchedSlug: 'roar-espresso-gold',
    fallbackCategory: 'roasted',
    acidity: 34,
    sweetness: 84,
    body: 92,
    roastiness: 76,
  },
  {
    id: 'dark',
    progress: 100,
    labelVi: 'Rang Đậm',
    labelEn: 'Dark Roast',
    phaseVi: 'Sau Tiếng Nổ 2 (Bóng dầu nhẹ)',
    phaseEn: 'Past Second Crack (Light Oil Sheen)',
    tempC: 234,
    timeSec: 860,
    agtron: 36,
    color: [43, 21, 11],
    notesVi: ['Cacao đắng đậm', 'Gia vị ấm', 'Hậu vị sâu kéo dài'],
    notesEn: ['Bold dark cacao', 'Warm spice', 'Lingering deep finish'],
    descVi: 'Bề mặt hạt bắt đầu rịn tinh dầu tự nhiên, nội lực cực mạnh, chịu đá và hòa quyện tuyệt hảo cùng sữa đặc chuẩn Phin Việt.',
    descEn: 'Natural surface oils emerge for maximum body and strength — stands up boldly to ice and condensed milk.',
    matchedSlug: 'roar-dam-bold',
    fallbackCategory: 'roasted',
    acidity: 14,
    sweetness: 58,
    body: 98,
    roastiness: 96,
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const InteractiveRoastLab: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, formatPrice, showToast } = useStore();
  const isVi = lang === 'vi';

  const [progress, setProgress] = useState<number>(58);
  const [autoRoasting, setAutoRoasting] = useState<boolean>(false);
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => setProducts((Array.isArray(list) ? list : []).filter((p) => p && p.status !== 'draft')))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!autoRoasting) return;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setAutoRoasting(false);
          return 100;
        }
        return Math.min(100, prev + 1);
      });
    }, 85);
    return () => window.clearInterval(id);
  }, [autoRoasting]);

  // Interpolate metrics smoothly between adjacent stages
  const live = useMemo(() => {
    let lower = ROAST_STAGES[0];
    let upper = ROAST_STAGES[ROAST_STAGES.length - 1];
    for (let i = 0; i < ROAST_STAGES.length - 1; i++) {
      if (progress >= ROAST_STAGES[i].progress && progress <= ROAST_STAGES[i + 1].progress) {
        lower = ROAST_STAGES[i];
        upper = ROAST_STAGES[i + 1];
        break;
      }
    }
    const span = Math.max(1, upper.progress - lower.progress);
    const ratio = (progress - lower.progress) / span;
    const nearest = ratio < 0.5 ? lower : upper;

    const r = Math.round(lerp(lower.color[0], upper.color[0], ratio));
    const g = Math.round(lerp(lower.color[1], upper.color[1], ratio));
    const b = Math.round(lerp(lower.color[2], upper.color[2], ratio));

    const tempC = Math.round(lerp(lower.tempC, upper.tempC, ratio));
    const timeSec = Math.round(lerp(lower.timeSec, upper.timeSec, ratio));
    const agtron = Math.round(lerp(lower.agtron, upper.agtron, ratio));
    const beanScale = lerp(0.86, 1.08, progress / 100);
    const oilSheenOpacity = progress >= 78 ? Math.min(0.65, (progress - 78) / 34) : 0;

    return {
      stage: nearest,
      beanHex: `rgb(${r}, ${g}, ${b})`,
      beanDarkHex: `rgb(${Math.max(12, r - 28)}, ${Math.max(8, g - 22)}, ${Math.max(6, b - 16)})`,
      tempC,
      timeSec,
      agtron,
      beanScale,
      oilSheenOpacity,
      acidity: Math.round(lerp(lower.acidity, upper.acidity, ratio)),
      sweetness: Math.round(lerp(lower.sweetness, upper.sweetness, ratio)),
      body: Math.round(lerp(lower.body, upper.body, ratio)),
      roastiness: Math.round(lerp(lower.roastiness, upper.roastiness, ratio)),
      pastFirstCrack: tempC >= 196,
      pastSecondCrack: tempC >= 224,
    };
  }, [progress]);

  const matchedProduct = useMemo(() => {
    if (products.length === 0) return null;
    return (
      products.find((p) => p.slug === live.stage.matchedSlug) ||
      products.find((p) => p.category === live.stage.fallbackCategory) ||
      products.find((p) => p.category === 'roasted') ||
      null
    );
  }, [products, live.stage]);

  // SVG Roast Curve coordinates (viewBox 0 0 360 140)
  const curvePoints = useMemo(() => {
    const pts: Array<{ p: number; x: number; y: number }> = [];
    for (let p = 0; p <= 100; p += 5) {
      const x = 24 + (p / 100) * 316;
      // Classic S-curve: turning point dip then smooth rise
      const norm = p / 100;
      const tempNorm = 0.08 + Math.pow(norm, 0.82) * 0.86;
      const y = 118 - tempNorm * 96;
      pts.push({ p, x, y });
    }
    return pts;
  }, []);

  const cursorPoint = useMemo(() => {
    const x = 24 + (progress / 100) * 316;
    const tempNorm = 0.08 + Math.pow(progress / 100, 0.82) * 0.86;
    const y = 118 - tempNorm * 96;
    return { x, y };
  }, [progress]);

  const fullPathD = curvePoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-y lg:divide-y-0 divide-[#202020]/10 dark:divide-white/10">
        {/* LEFT: Interactive Roasting Chamber + Live Bean Color & Roast Curve */}
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                {t('Phòng Rang Ảo ROAR · Mô Phỏng Đường Cong Rang', 'ROAR Virtual Roastery · Interactive Roast Curve')}
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
                {t('Kéo Thanh Nhiệt Để Xem Hạt Cà Phê Biến Đổi Hương Vị', 'Scrub Temperature to Watch Bean Color & Flavor Evolve')}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (progress >= 100) setProgress(0);
                  completeQuestStep('explore');
                  setAutoRoasting((r) => !r);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                {autoRoasting ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{autoRoasting ? t('Tạm dừng', 'Pause') : t('Chạy mẻ rang', 'Auto Roast')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoRoasting(false);
                  setProgress(0);
                }}
                aria-label={t('Rang lại từ nhân xanh', 'Reset to green bean')}
                className="p-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-[#202020]/70 dark:text-[#F1EFEA]/75 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 5 Clickable Stage Presets */}
          <div className="flex flex-wrap gap-1.5">
            {ROAST_STAGES.map((st) => {
              const active = live.stage.id === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setAutoRoasting(false);
                    setProgress(st.progress);
                    completeQuestStep('explore');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-[#FAF7F0] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]'
                  }`}
                >
                  {isVi ? st.labelVi : st.labelEn}
                </button>
              );
            })}
          </div>

          {/* Visual Chamber: Live Transforming Coffee Bean + Telemetry Readout */}
          <div className="rounded-xl bg-[#0D1A13] text-[#F8F5EF] p-5 border border-[#C6A667]/25 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              {/* Animated Transforming Coffee Bean SVG */}
              <div className="sm:col-span-5 flex flex-col items-center justify-center">
                <svg viewBox="0 0 180 150" className="w-[168px] h-[140px]" role="img" aria-label={isVi ? live.stage.labelVi : live.stage.labelEn}>
                  <defs>
                    <radialGradient id="roast-drum-glow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor={progress > 65 ? '#D97706' : '#C6A667'} stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#0D1A13" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="bean-body-grad" x1="20%" y1="15%" x2="85%" y2="85%">
                      <stop offset="0%" stopColor={live.beanHex} />
                      <stop offset="100%" stopColor={live.beanDarkHex} />
                    </linearGradient>
                  </defs>

                  {/* Drum heat ring */}
                  <circle cx="90" cy="75" r="64" fill="url(#roast-drum-glow)" />
                  <circle
                    cx="90"
                    cy="75"
                    r="58"
                    fill="none"
                    stroke="#C6A667"
                    strokeOpacity="0.22"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />

                  {/* Dynamic Coffee Bean */}
                  <g
                    transform={`translate(90 75) scale(${live.beanScale.toFixed(3)}) rotate(${(-18 + progress * 0.24).toFixed(1)})`}
                    className="transition-transform duration-150"
                  >
                    {/* Bean silhouette */}
                    <ellipse
                      cx="0"
                      cy="0"
                      rx="34"
                      ry="46"
                      fill="url(#bean-body-grad)"
                      stroke="#F3D79B"
                      strokeOpacity="0.28"
                      strokeWidth="1.5"
                    />
                    {/* Classic S-shaped center crease */}
                    <path
                      d="M -2 -43 C -12 -18, 12 18, 2 43"
                      fill="none"
                      stroke="#140904"
                      strokeWidth={live.pastFirstCrack ? '3.4' : '2.2'}
                      strokeLinecap="round"
                      opacity="0.72"
                    />
                    {/* Chaff highlight inside crease when light/green */}
                    {progress < 52 && (
                      <path
                        d="M -2 -40 C -11 -16, 11 16, 2 40"
                        fill="none"
                        stroke="#E5D5B5"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                        opacity={(52 - progress) / 52}
                      />
                    )}
                    {/* Natural surface oil sheen after Second Crack */}
                    {live.oilSheenOpacity > 0 && (
                      <ellipse
                        cx="-12"
                        cy="-16"
                        rx="9"
                        ry="18"
                        fill="#FFFFFF"
                        opacity={live.oilSheenOpacity * 0.35}
                        transform="rotate(-14 -12 -16)"
                      />
                    )}
                  </g>

                  {/* Heat wisps */}
                  {progress > 20 && (
                    <g stroke="#C6A667" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.55">
                      <path d="M 38 30 Q 44 20 38 12" />
                      <path d="M 142 30 Q 136 20 142 12" />
                    </g>
                  )}
                </svg>
                <p className="text-xs font-semibold text-[#C6A667] text-center">
                  {isVi ? live.stage.labelVi : live.stage.labelEn} · Agtron #{live.agtron}
                </p>
              </div>

              {/* Telemetry & Roast Curve */}
              <div className="sm:col-span-7 space-y-3">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-lg bg-white/6 border border-white/10 p-2.5">
                    <span className="text-[10px] text-white/60 block">{t('Nhiệt hạt', 'Bean Temp')}</span>
                    <span className="font-mono text-lg font-bold text-[#C6A667] tabular-nums">{live.tempC}°C</span>
                  </div>
                  <div className="rounded-lg bg-white/6 border border-white/10 p-2.5">
                    <span className="text-[10px] text-white/60 block">{t('Thời gian', 'Roast Time')}</span>
                    <span className="font-mono text-lg font-bold text-white tabular-nums">{formatSec(live.timeSec)}</span>
                  </div>
                  <div className="rounded-lg bg-white/6 border border-white/10 p-2.5">
                    <span className="text-[10px] text-white/60 block">{t('Mức màu', 'Agtron')}</span>
                    <span className="font-mono text-lg font-bold text-white tabular-nums">#{live.agtron}</span>
                  </div>
                </div>

                {/* Live Roast Curve SVG */}
                <div className="rounded-lg bg-black/25 border border-white/10 p-2.5">
                  <svg viewBox="0 0 360 132" className="w-full h-auto">
                    {/* Reference gridlines */}
                    <line x1="24" y1="118" x2="340" y2="118" stroke="white" strokeOpacity="0.14" strokeWidth="1" />
                    <line x1="24" y1="68" x2="340" y2="68" stroke="white" strokeOpacity="0.08" strokeDasharray="3 3" />
                    <line x1="24" y1="26" x2="340" y2="26" stroke="white" strokeOpacity="0.08" strokeDasharray="3 3" />

                    {/* 1st Crack & 2nd Crack vertical guides */}
                    <line x1="131" y1="16" x2="131" y2="118" stroke="#C6A667" strokeOpacity="0.45" strokeDasharray="2 3" />
                    <text x="131" y="12" textAnchor="middle" fill="#C6A667" fontSize="9" fontFamily="monospace">
                      1st Crack (196°C)
                    </text>

                    <line x1="276" y1="16" x2="276" y2="118" stroke="#F59E0B" strokeOpacity="0.5" strokeDasharray="2 3" />
                    <text x="276" y="12" textAnchor="middle" fill="#F59E0B" fontSize="9" fontFamily="monospace">
                      2nd Crack (224°C)
                    </text>

                    {/* Full planned curve */}
                    <path d={fullPathD} fill="none" stroke="white" strokeOpacity="0.22" strokeWidth="2" />

                    {/* Highlighted active progress curve */}
                    <path
                      d={curvePoints
                        .filter((pt) => pt.p <= progress)
                        .concat([{ p: progress, x: cursorPoint.x, y: cursorPoint.y }])
                        .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
                        .join(' ')}
                      fill="none"
                      stroke="#C6A667"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />

                    {/* Live cursor dot */}
                    <circle cx={cursorPoint.x} cy={cursorPoint.y} r="5.5" fill="#C6A667" stroke="#0D1A13" strokeWidth="2" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Interactive Temperature Scrubber */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-white/80 inline-flex items-center gap-1.5">
                  <Thermometer className="w-3.5 h-3.5 text-[#C6A667]" />
                  {isVi ? live.stage.phaseVi : live.stage.phaseEn}
                </span>
                <span className="font-mono text-[11px] text-[#C6A667]">
                  {live.pastSecondCrack
                    ? t('Đã qua Tiếng Nổ 2 · Đậm sâu', 'Past 2nd Crack · Full Dark')
                    : live.pastFirstCrack
                      ? t('Đã qua Tiếng Nổ 1 · Phát triển hương', 'Past 1st Crack · Aroma Developing')
                      : t('Đang sấy & chuyển màu Maillard', 'Drying & Maillard Browning')}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={progress}
                onChange={(e) => {
                  setAutoRoasting(false);
                  setProgress(Number(e.target.value));
                }}
                aria-label={t('Kéo điều chỉnh mức rang', 'Scrub roast level')}
                className="w-full accent-[#C6A667] cursor-pointer h-2"
              />
            </div>
          </div>
        </div>

        {/* RIGHT: Flavor Evolution + Matched ROAR Coffee Product */}
        <div className="lg:col-span-5 p-6 sm:p-8 bg-[#FAF7F0]/65 dark:bg-[#0E1512]/55 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                {t('Biến đổi tầng hương tại mức rang hiện tại', 'Flavor Transformation at This Roast')}
              </p>
              <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                {(isVi ? live.stage.notesVi : live.stage.notesEn).join(' · ')}
              </p>
              <p className="text-xs sm:text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                {isVi ? live.stage.descVi : live.stage.descEn}
              </p>
            </div>

            {/* Dynamic 4-Metric Flavor Bars */}
            <div className="space-y-2.5 pt-3 border-t border-[#202020]/10 dark:border-white/10">
              {[
                { label: t('Chua thanh trái cây (Acidity)', 'Bright Acidity'), val: live.acidity },
                { label: t('Ngọt Caramel (Sweetness)', 'Caramel Sweetness'), val: live.sweetness },
                { label: t('Độ sánh đậm (Body)', 'Body & Mouthfeel'), val: live.body },
                { label: t('Socola & Nốt rang (Roast Depth)', 'Dark Cacao & Roast Depth'), val: live.roastiness },
              ].map((m) => (
                <div key={m.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#202020]/75 dark:text-[#F1EFEA]/80">{m.label}</span>
                    <span className="font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">{m.val}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/12 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-all duration-150"
                      style={{ width: `${m.val}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Real Matched ROAR Product Card */}
          {matchedProduct && (
            <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 space-y-3">
              <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                {t('Dòng hạt ROAR đúng chuẩn mức rang này', 'Matched ROAR Roast for This Curve')}
              </p>
              <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10">
                <Link
                  to={localePath(`/product/${matchedProduct.slug}`)}
                  className="w-16 h-20 rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF]"
                >
                  <MediaImage
                    imageKey={matchedProduct.image_key}
                    alt={isVi ? matchedProduct.name_vi : matchedProduct.name_en}
                    className="w-full h-full object-cover"
                  />
                </Link>
                <div className="min-w-0 flex-1 space-y-1">
                  <Link
                    to={localePath(`/product/${matchedProduct.slug}`)}
                    className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-1"
                  >
                    {isVi ? matchedProduct.name_vi : matchedProduct.name_en}
                  </Link>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 line-clamp-2">
                    {isVi ? matchedProduct.tasting_notes_vi || matchedProduct.subtitle_vi : matchedProduct.tasting_notes_en || matchedProduct.subtitle_en}
                  </p>
                  <p className="font-mono text-sm font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {formatPrice(matchedProduct.variants?.[0]?.priceVnd || matchedProduct.price_vnd)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {matchedProduct.category !== 'green_bean' && (
                  <button
                    type="button"
                    onClick={() => {
                      const v = matchedProduct.variants?.[0];
                      addToCart({
                        productId: matchedProduct.id,
                        slug: matchedProduct.slug,
                        sku: v?.sku || matchedProduct.sku,
                        nameVi: matchedProduct.name_vi,
                        nameEn: matchedProduct.name_en,
                        variantLabel: v?.label || 'Standard',
                        unitPriceVnd: v?.priceVnd || matchedProduct.price_vnd,
                        unitPriceUsd: v?.priceUsd || matchedProduct.price_usd,
                        quantity: 1,
                        imageKey: v?.imageKey || matchedProduct.image_key,
                      });
                      showToast(t(`Đã thêm ${matchedProduct.name_vi} vào giỏ`, `Added ${matchedProduct.name_en} to cart`));
                    }}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{t('Mua dòng hạt này', 'Add This Roast')}</span>
                  </button>
                )}
                <Link
                  to={localePath(`/product/${matchedProduct.slug}`)}
                  className="py-2.5 px-4 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>{t('Xem chi tiết', 'Details')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

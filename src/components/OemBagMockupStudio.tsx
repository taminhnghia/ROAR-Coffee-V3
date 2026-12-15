import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Download,
  FileSignature,
  ImagePlus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

type BagFinishId = 'matte_obsidian' | 'roar_emerald' | 'natural_kraft' | 'champagne_gold';
type BagWeight = '250g' | '500g' | '1kg';

interface BagFinishSpec {
  id: BagFinishId;
  nameVi: string;
  nameEn: string;
  bodyFill: string;
  bodyHighlight: string;
  bodyShadow: string;
  labelBg: string;
  labelInk: string;
  accentHex: string;
  subInk: string;
}

const BAG_FINISHES: BagFinishSpec[] = [
  {
    id: 'matte_obsidian',
    nameVi: 'Đen Mờ Obsidian',
    nameEn: 'Matte Obsidian',
    bodyFill: '#181A19',
    bodyHighlight: '#2B2F2D',
    bodyShadow: '#0C0D0C',
    labelBg: '#F8F5EF',
    labelInk: '#111111',
    accentHex: '#C6A667',
    subInk: '#4A4A48',
  },
  {
    id: 'roar_emerald',
    nameVi: 'Xanh Lục Bảo ROAR',
    nameEn: 'ROAR Heritage Emerald',
    bodyFill: '#004427',
    bodyHighlight: '#006338',
    bodyShadow: '#002616',
    labelBg: '#F8F5EF',
    labelInk: '#00361E',
    accentHex: '#C6A667',
    subInk: '#385144',
  },
  {
    id: 'natural_kraft',
    nameVi: 'Giấy Kraft Mộc Tự Nhiên',
    nameEn: 'Natural Craft Kraft',
    bodyFill: '#B68F62',
    bodyHighlight: '#C9A477',
    bodyShadow: '#8B6841',
    labelBg: '#161A18',
    labelInk: '#F8F5EF',
    accentHex: '#E0C284',
    subInk: '#CFC7B8',
  },
  {
    id: 'champagne_gold',
    nameVi: 'Vàng Champagne Cao Cấp',
    nameEn: 'Champagne Gold Foil',
    bodyFill: '#C6A667',
    bodyHighlight: '#DFC58B',
    bodyShadow: '#8E713A',
    labelBg: '#102218',
    labelInk: '#F8F5EF',
    accentHex: '#E6C987',
    subInk: '#CBD7D0',
  },
];

const WEIGHT_UNIT_PRICES: Record<BagWeight, number> = {
  '250g': 118000,
  '500g': 215000,
  '1kg': 395000,
};

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export const OemBagMockupStudio: React.FC = () => {
  const { lang, t } = useI18n();
  const { formatPrice, showToast } = useStore();
  const navigate = useNavigate();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [finishId, setFinishId] = useState<BagFinishId>('roar_emerald');
  const [weight, setWeight] = useState<BagWeight>('500g');
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [brandName, setBrandName] = useState('YOUR CAFE BRAND');
  const [blendName, setBlendName] = useState('SIGNATURE ESPRESSO BLEND');
  const [originText, setOriginText] = useState('Cầu Đất Arabica 70% · Đắk Lắk Fine Robusta 30%');
  const [roastLevel, setRoastLevel] = useState('Medium · Agtron #58');
  const [tastingNotes, setTastingNotes] = useState('Dark Chocolate · Roasted Hazelnut · Brown Sugar');
  const [roastDate, setRoastDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [orderQty, setOrderQty] = useState(50);
  const [logoDataUrl, setLogoDataUrl] = useState<string>('');
  const [exporting, setExporting] = useState(false);

  const finish = useMemo(
    () => BAG_FINISHES.find((f) => f.id === finishId) || BAG_FINISHES[1],
    [finishId]
  );

  const unitPriceVnd = useMemo(() => {
    const base = WEIGHT_UNIT_PRICES[weight];
    if (orderQty >= 200) return Math.round(base * 0.82);
    if (orderQty >= 100) return Math.round(base * 0.88);
    if (orderQty >= 50) return Math.round(base * 0.94);
    return base;
  }, [weight, orderQty]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
      showToast(t('Chỉ hỗ trợ ảnh PNG, JPG hoặc WEBP.', 'Only PNG, JPG, or WEBP logos are supported.'));
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      showToast(t('Logo tối đa 2MB.', 'Logo file must be 2MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      if (res.startsWith('data:image/png;base64,') || res.startsWith('data:image/jpeg;base64,') || res.startsWith('data:image/webp;base64,')) {
        setLogoDataUrl(res);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadPng = async () => {
    if (!svgRef.current) return;
    setExporting(true);
    try {
      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(svgRef.current);
      const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 960;
        canvas.height = 1200;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#F8F5EF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const pngUrl = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.download = `ROAR-OEM-${weight}-${side}.png`;
          link.href = pngUrl;
          link.click();
        }
        URL.revokeObjectURL(url);
        setExporting(false);
        showToast(t('Đã xuất ảnh mockup PNG độ nét cao.', 'Exported high-resolution PNG mockup.'));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setExporting(false);
        showToast(t('Không thể xuất ảnh PNG trên trình duyệt này.', 'Unable to export PNG on this browser.'));
      };
      img.src = url;
    } catch {
      setExporting(false);
    }
  };

  const handleAttachToProposal = () => {
    const sku = `ROAR-OEM-${weight.toUpperCase()}-${finish.id.slice(0, 3).toUpperCase()}`;
    const prefill = {
      title: `Đề Xuất Gia Công Rang & Bao Bì Private Label — ${brandName || 'Đối Tác'}`,
      clientCompany: brandName || '',
      notes: `Chất liệu túi: ${finish.nameVi} · Quy cách: ${weight} · Blend: ${blendName} (${originText}) · Mức rang: ${roastLevel} · Có van 1 chiều & in tem riêng theo mockup.`,
      items: [
        {
          sku,
          name: `Gia công OEM ${blendName} (${weight} · ${finish.nameVi})`,
          unit: 'Túi',
          qty: Math.max(20, orderQty),
          unitPriceVnd,
        },
        {
          sku: 'ROAR-OEM-PLATE',
          name: 'Thiết kế & In ấn bộ tem nhãn Private Label (Mặt trước + Mặt sau)',
          unit: 'Bộ',
          qty: 1,
          unitPriceVnd: orderQty >= 100 ? 0 : 850000,
        },
      ],
    };
    try {
      window.sessionStorage.setItem('roar_proposal_prefill', JSON.stringify(prefill));
    } catch {
      // ignore
    }
    showToast(t('Đã chuyển cấu hình bao bì OEM sang Báo giá Ký điện tử.', 'Attached OEM mockup specs to E-Sign Proposal.'));
    navigate('/bao-gia-dien-tu');
  };

  return (
    <section className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] overflow-hidden">
      <div className="px-5 sm:px-7 py-5 border-b border-[#202020]/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#00552B] dark:text-[#C6A667]">
            {t('ROAR Roastery OEM · Gia công thương hiệu riêng', 'ROAR Roastery OEM · Private Label Studio')}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#111111] dark:text-[#F8F5EF] mt-0.5">
            {t('Studio Thiết Kế Bao Bì & Tem Nhãn OEM', 'Private Label Bag & Label Mockup Studio')}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#111111] dark:text-white hover:bg-[#F8F5EF] dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? t('Đang xuất...', 'Exporting...') : t('Tải Mockup PNG', 'Download PNG')}</span>
          </button>
          <button
            type="button"
            onClick={handleAttachToProposal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSignature className="w-3.5 h-3.5" />
            <span>{t('Gắn vào Báo Giá E-Sign', 'Attach to E-Sign Quote')}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#202020]/10 dark:divide-white/10">
        {/* Left Live Bag Preview Canvas */}
        <div className="lg:col-span-6 p-6 sm:p-8 bg-[#F8F5EF] dark:bg-[#0E1712] flex flex-col items-center justify-between gap-4">
          <div className="w-full flex items-center justify-between text-xs text-[#202020]/65 dark:text-white/65">
            <span>
              {weight} · {lang === 'en' ? finish.nameEn : finish.nameVi} · {side === 'front' ? t('Mặt trước', 'Front view') : t('Mặt sau', 'Back view')}
            </span>
            <button
              type="button"
              onClick={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#17261F] border border-[#202020]/12 dark:border-white/12 text-[#111111] dark:text-white font-semibold hover:border-[#00552B] cursor-pointer whitespace-nowrap"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{side === 'front' ? t('Xoay xem mặt sau', 'Flip to Back') : t('Xoay xem mặt trước', 'Flip to Front')}</span>
            </button>
          </div>

          <div className="w-full max-w-[360px] mx-auto">
            <svg
              ref={svgRef}
              viewBox="0 0 480 600"
              className="w-full h-auto drop-shadow-[0_24px_36px_rgba(0,0,0,0.22)]"
              role="img"
              aria-label="OEM Coffee Pouch Mockup"
            >
              <defs>
                <linearGradient id="pouchBodyGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={finish.bodyShadow} />
                  <stop offset="16%" stopColor={finish.bodyFill} />
                  <stop offset="42%" stopColor={finish.bodyHighlight} />
                  <stop offset="82%" stopColor={finish.bodyFill} />
                  <stop offset="100%" stopColor={finish.bodyShadow} />
                </linearGradient>
                <linearGradient id="pouchTopSheen" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
                </linearGradient>
                <clipPath id="logoClip">
                  <rect x="196" y="182" width="88" height="58" rx="6" />
                </clipPath>
              </defs>

              {/* Ambient ground shadow */}
              <ellipse cx="240" cy="566" rx="142" ry="16" fill="#000000" opacity="0.18" />

              {/* Flat-bottom standing coffee pouch silhouette */}
              <path
                d="M 102 44 L 378 44 L 392 528 Q 392 554 366 556 L 114 556 Q 88 554 88 528 Z"
                fill="url(#pouchBodyGrad)"
              />

              {/* Top heat-seal header + tear notches */}
              <rect x="100" y="44" width="280" height="30" fill="url(#pouchTopSheen)" />
              <line x1="100" y1="74" x2="380" y2="74" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.5" />
              <line x1="100" y1="88" x2="380" y2="88" stroke="#000000" strokeOpacity="0.32" strokeWidth="1" strokeDasharray="4 4" />
              {/* Side gusset fold lines */}
              <line x1="126" y1="74" x2="114" y2="554" stroke="#FFFFFF" strokeOpacity="0.08" strokeWidth="1.5" />
              <line x1="354" y1="74" x2="366" y2="554" stroke="#000000" strokeOpacity="0.16" strokeWidth="1.5" />

              {/* One-way degas valve (visible on front upper center or back) */}
              <g transform="translate(240, 120)">
                <circle r="11" fill="#000000" opacity="0.32" />
                <circle r="9" fill={finish.bodyFill} stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.2" />
                <circle cx="-3" cy="-2" r="1.2" fill="#FFFFFF" opacity="0.45" />
                <circle cx="3" cy="-2" r="1.2" fill="#FFFFFF" opacity="0.45" />
                <circle cx="0" cy="3" r="1.2" fill="#FFFFFF" opacity="0.45" />
              </g>

              {side === 'front' ? (
                <g>
                  {/* Main Front Label Card */}
                  <rect
                    x="130"
                    y="156"
                    width="220"
                    height="332"
                    rx="10"
                    fill={finish.labelBg}
                  />
                  {/* Metallic champagne top rule */}
                  <rect x="130" y="156" width="220" height="8" rx="4" fill={finish.accentHex} />

                  {/* Brand Logo or Monogram */}
                  {logoDataUrl ? (
                    <image
                      href={logoDataUrl}
                      x="196"
                      y="182"
                      width="88"
                      height="58"
                      preserveAspectRatio="xMidYMid meet"
                      clipPath="url(#logoClip)"
                    />
                  ) : (
                    <g>
                      <circle cx="240" cy="208" r="22" fill="none" stroke={finish.accentHex} strokeWidth="1.8" />
                      <text
                        x="240"
                        y="214"
                        textAnchor="middle"
                        fill={finish.labelInk}
                        fontSize="16"
                        fontWeight="800"
                        letterSpacing="2"
                      >
                        {(brandName || 'ROAR').trim().slice(0, 2).toUpperCase()}
                      </text>
                    </g>
                  )}

                  {/* Brand Title */}
                  <text
                    x="240"
                    y="260"
                    textAnchor="middle"
                    fill={finish.accentHex}
                    fontSize="10.5"
                    fontWeight="700"
                    letterSpacing="2.4"
                  >
                    {(brandName || 'YOUR CAFE BRAND').slice(0, 26).toUpperCase()}
                  </text>

                  {/* Blend Name */}
                  <text
                    x="240"
                    y="292"
                    textAnchor="middle"
                    fill={finish.labelInk}
                    fontSize="15.5"
                    fontWeight="800"
                  >
                    {(blendName || 'SIGNATURE BLEND').slice(0, 24)}
                  </text>

                  <line x1="168" y1="308" x2="312" y2="308" stroke={finish.accentHex} strokeOpacity="0.55" strokeWidth="1" />

                  {/* Origin & Composition */}
                  <text
                    x="240"
                    y="330"
                    textAnchor="middle"
                    fill={finish.subInk}
                    fontSize="9.5"
                    fontWeight="600"
                  >
                    {originText.slice(0, 38)}
                  </text>

                  {/* Tasting Notes */}
                  <text
                    x="240"
                    y="362"
                    textAnchor="middle"
                    fill={finish.accentHex}
                    fontSize="8.5"
                    fontWeight="700"
                    letterSpacing="1.6"
                  >
                    TASTING NOTES
                  </text>
                  <text
                    x="240"
                    y="380"
                    textAnchor="middle"
                    fill={finish.labelInk}
                    fontSize="10"
                    fontWeight="600"
                  >
                    {tastingNotes.slice(0, 36)}
                  </text>

                  {/* Roast Level Indicator */}
                  <text
                    x="240"
                    y="412"
                    textAnchor="middle"
                    fill={finish.subInk}
                    fontSize="9"
                    fontWeight="600"
                  >
                    {roastLevel.slice(0, 32)}
                  </text>

                  {/* Bottom Spec Bar */}
                  <line x1="150" y1="436" x2="330" y2="436" stroke={finish.labelInk} strokeOpacity="0.14" strokeWidth="1" />
                  <text x="154" y="458" fill={finish.subInk} fontSize="8.5" fontWeight="600">
                    ROASTED: {roastDate}
                  </text>
                  <text x="326" y="458" textAnchor="end" fill={finish.labelInk} fontSize="11.5" fontWeight="800">
                    NET {weight.toUpperCase()}
                  </text>
                  <text x="240" y="478" textAnchor="middle" fill={finish.subInk} fontSize="7.5" opacity="0.75">
                    100% PURE ROASTED BY ROAR COFFEE VIETNAM
                  </text>
                </g>
              ) : (
                <g>
                  {/* Back Label Technical Sheet */}
                  <rect
                    x="130"
                    y="156"
                    width="220"
                    height="332"
                    rx="10"
                    fill={finish.labelBg}
                  />
                  <rect x="130" y="156" width="220" height="8" rx="4" fill={finish.accentHex} />

                  <text x="150" y="190" fill={finish.labelInk} fontSize="11" fontWeight="800">
                    HƯỚNG DẪN PHA CHẾ & BẢO QUẢN
                  </text>
                  <text x="150" y="210" fill={finish.subInk} fontSize="9">
                    • Espresso: 18g in → 36g out (27–30s · 93°C)
                  </text>
                  <text x="150" y="226" fill={finish.subInk} fontSize="9">
                    • Phin Việt: 25g bột → 75ml nước sôi 94°C
                  </text>
                  <text x="150" y="242" fill={finish.subInk} fontSize="9">
                    • Cold Brew: Tỉ lệ 1:10 · Ủ lạnh 14–16 giờ
                  </text>

                  <line x1="150" y1="262" x2="330" y2="262" stroke={finish.accentHex} strokeOpacity="0.45" strokeWidth="1" />

                  <text x="150" y="284" fill={finish.labelInk} fontSize="10.5" fontWeight="800">
                    THÔNG TIN GIA CÔNG OEM
                  </text>
                  <text x="150" y="302" fill={finish.subInk} fontSize="8.8">
                    Thương hiệu: {(brandName || 'YOUR CAFE BRAND').slice(0, 26)}
                  </text>
                  <text x="150" y="318" fill={finish.subInk} fontSize="8.8">
                    Thành phần: 100% Cà phê rang mộc nguyên chất
                  </text>
                  <text x="150" y="334" fill={finish.subInk} fontSize="8.8">
                    Ngày rang: {roastDate} · HSD: 12 tháng
                  </text>
                  <text x="150" y="350" fill={finish.subInk} fontSize="8.8">
                    Xưởng rang: ROAR Coffee Roastery · ISO/HACCP
                  </text>

                  {/* Decorative Barcode + Traceability Block */}
                  <g transform="translate(150, 386)">
                    {Array.from({ length: 28 }).map((_, idx) => (
                      <rect
                        key={idx}
                        x={idx * 4.2}
                        y={0}
                        width={idx % 3 === 0 ? 2.6 : 1.3}
                        height={36}
                        fill={finish.labelInk}
                        opacity="0.82"
                      />
                    ))}
                    <text x="0" y="50" fill={finish.subInk} fontSize="8" fontFamily="monospace">
                      8938549 · {weight.toUpperCase()} · {roastDate.replace(/-/g, '')}
                    </text>
                  </g>

                  {/* Mini QR placeholder */}
                  <rect x="282" y="384" width="48" height="48" rx="4" fill="none" stroke={finish.labelInk} strokeWidth="1.5" />
                  <rect x="288" y="390" width="12" height="12" fill={finish.labelInk} />
                  <rect x="312" y="390" width="12" height="12" fill={finish.labelInk} />
                  <rect x="288" y="414" width="12" height="12" fill={finish.labelInk} />
                  <rect x="304" y="406" width="8" height="8" fill={finish.accentHex} />
                  <rect x="316" y="418" width="8" height="8" fill={finish.labelInk} />
                  <text x="306" y="446" textAnchor="middle" fill={finish.subInk} fontSize="7">
                    COA QR
                  </text>
                </g>
              )}
            </svg>
          </div>

          <div className="w-full grid grid-cols-3 gap-3 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-center">
            <div>
              <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('Đơn giá ước tính', 'Est. Unit Price')}</p>
              <p className="text-sm font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                {formatPrice(unitPriceVnd)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('MOQ tối thiểu', 'Min Order')}</p>
              <p className="text-sm font-bold font-mono tabular-nums text-[#111111] dark:text-white">20 {t('túi', 'bags')}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('Tổng tạm tính', 'Est. Total')}</p>
              <p className="text-sm font-bold font-mono tabular-nums text-[#111111] dark:text-white">
                {formatPrice(unitPriceVnd * orderQty)}
              </p>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="lg:col-span-6 p-5 sm:p-7 space-y-5">
          {/* Pouch Material */}
          <div>
            <label className="block text-xs font-semibold text-[#111111] dark:text-white mb-2">
              {t('1. Chọn chất liệu & màu túi (có van 1 chiều)', '1. Pouch Material & Finish (One-way Valve)')}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {BAG_FINISHES.map((f) => {
                const active = f.id === finishId;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFinishId(f.id)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#00552B] bg-[#00552B]/6 dark:border-[#C6A667] dark:bg-[#C6A667]/12'
                        : 'border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]/50'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-md shrink-0 border border-black/15"
                      style={{ backgroundColor: f.bodyFill }}
                    />
                    <span className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                      {lang === 'en' ? f.nameEn : f.nameVi}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 ml-auto text-[#00552B] dark:text-[#C6A667] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weight & Qty */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#111111] dark:text-white mb-2">
                {t('2. Quy cách trọng lượng', '2. Net Weight')}
              </label>
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#F8F5EF] dark:bg-white/5">
                {(['250g', '500g', '1kg'] as BagWeight[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWeight(w)}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      weight === w
                        ? 'bg-white dark:bg-[#1C2C24] text-[#00552B] dark:text-[#C6A667] shadow-xs'
                        : 'text-[#202020]/70 dark:text-white/70'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111] dark:text-white mb-2">
                {t('3. Số lượng đặt gia công (túi)', '3. Production Quantity (bags)')}
              </label>
              <input
                type="number"
                min={20}
                max={5000}
                step={10}
                value={orderQty}
                onChange={(e) => setOrderQty(Math.max(20, Number(e.target.value) || 20))}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-sm font-mono tabular-nums text-[#111111] dark:text-white"
              />
            </div>
          </div>

          {/* Logo Upload */}
          <div>
            <label className="block text-xs font-semibold text-[#111111] dark:text-white mb-2">
              {t('4. Logo thương hiệu của bạn (PNG/JPG/WEBP ≤ 2MB)', '4. Upload Your Brand Logo (PNG/JPG/WEBP ≤ 2MB)')}
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#111111] dark:text-white hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{logoDataUrl ? t('Đổi ảnh logo', 'Replace Logo') : t('Tải ảnh logo lên', 'Upload Logo')}</span>
              </button>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setLogoDataUrl('')}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('Xóa logo', 'Remove')}</span>
                </button>
              )}
              <span className="text-[11px] text-[#202020]/55 dark:text-white/55">
                {t('Ảnh chỉ xử lý cục bộ ngay trên trình duyệt.', 'Processed locally in your browser.')}
              </span>
            </div>
          </div>

          {/* Text Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#202020]/75 dark:text-white/75 mb-1">
                {t('Tên thương hiệu / Quán', 'Brand / Cafe Name')}
              </label>
              <input
                type="text"
                maxLength={40}
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-sm text-[#111111] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/75 dark:text-white/75 mb-1">
                {t('Tên sản phẩm / Blend', 'Product / Blend Title')}
              </label>
              <input
                type="text"
                maxLength={40}
                value={blendName}
                onChange={(e) => setBlendName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-sm text-[#111111] dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#202020]/75 dark:text-white/75 mb-1">
                {t('Vùng trồng & Tỷ lệ phối trộn', 'Origin & Blend Ratio')}
              </label>
              <input
                type="text"
                maxLength={64}
                value={originText}
                onChange={(e) => setOriginText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-sm text-[#111111] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/75 dark:text-white/75 mb-1">
                {t('Ghi chú hương vị (Tasting Notes)', 'Tasting Notes')}
              </label>
              <input
                type="text"
                maxLength={60}
                value={tastingNotes}
                onChange={(e) => setTastingNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-sm text-[#111111] dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#202020]/75 dark:text-white/75 mb-1">
                  {t('Mức rang', 'Roast Level')}
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={roastLevel}
                  onChange={(e) => setRoastLevel(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs text-[#111111] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#202020]/75 dark:text-white/75 mb-1">
                  {t('Ngày rang', 'Roast Date')}
                </label>
                <input
                  type="date"
                  value={roastDate}
                  onChange={(e) => setRoastDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#101A15] text-xs font-mono text-[#111111] dark:text-white"
                />
              </div>
            </div>
          </div>

          <p className="text-xs text-[#202020]/65 dark:text-white/65 leading-relaxed pt-2 border-t border-[#202020]/10 dark:border-white/10">
            {t(
              'Từ 100 túi trở lên ROAR miễn phí 100% chi phí thiết kế & in tem Private Label, kèm chứng thư COA cho từng lô rang xuất xưởng.',
              'Orders of 100+ bags include complimentary Private Label design & printing plus a batch Digital COA.'
            )}
          </p>
        </div>
      </div>
    </section>
  );
};

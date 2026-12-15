import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Check,
  RefreshCw,
  ShoppingBag,
  Sliders,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { MediaImage } from '../components/MediaImage';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { formatVndNumber } from '../lib/currencyFormat';

interface BaristaLensAnalysis {
  isCoffeeImage: boolean;
  detectedSubject: string;
  roastOrExtractionLevel: string;
  qualityScore: number;
  headline: string;
  summary: string;
  observations: string[];
  dialInFixes: Array<{ parameter: string; recommendation: string }>;
  recommendedProducts: Array<{ slug: string; reason: string }>;
}

type ScanMode = 'auto' | 'crema' | 'beans' | 'grind';
type BrewMethod = 'auto' | 'phin' | 'espresso' | 'v60' | 'cold_brew';

async function compressImageToDataUrl(file: File, maxDim = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Cannot read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function BaristaLensPage() {
  const { lang, t, localePath } = useI18n();
  const { addToCart, setCartOpen } = useStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [scanMode, setScanMode] = useState<ScanMode>('auto');
  const [brewMethod, setBrewMethod] = useState<BrewMethod>('auto');
  const [userNote, setUserNote] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<BaristaLensAnalysis | null>(null);
  const [addedSlug, setAddedSlug] = useState<string | null>(null);

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams()).then((list) => {
      setCatalog(list || []);
    });
  }, []);

  const productBySlug = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of catalog) map.set(p.slug, p);
    return map;
  }, [catalog]);

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setAnalysis(null);
    if (!file.type.startsWith('image/')) {
      setErrorMsg(t('Vui lòng chọn tệp hình ảnh (JPG, PNG hoặc WebP).', 'Please select an image file (JPG, PNG, or WebP).'));
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPreviewDataUrl(dataUrl);
    } catch {
      setErrorMsg(t('Không thể đọc ảnh này. Vui lòng thử ảnh khác.', 'Unable to read this image. Please try another.'));
    }
  };

  const handleAnalyze = async () => {
    if (!previewDataUrl) {
      setErrorMsg(t('Hãy chụp hoặc tải lên một ảnh cà phê trước khi phân tích.', 'Please capture or upload a coffee photo first.'));
      return;
    }
    setAnalyzing(true);
    setErrorMsg(null);
    setAnalysis(null);

    try {
      const res = await fetch('/api/ai/barista-lens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: previewDataUrl,
          scanMode,
          brewMethod,
          lang,
          userNote: userNote.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            t('Không thể phân tích ảnh lúc này. Vui lòng thử lại.', 'Could not analyze photo right now.')
        );
        return;
      }
      setAnalysis(data.analysis as BaristaLensAnalysis);
    } catch {
      setErrorMsg(t('Lỗi kết nối máy chủ. Vui lòng thử lại.', 'Network error. Please retry.'));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleQuickAdd = (product: Product) => {
    const firstVar = product.variants?.[0];
    addToCart({
      productId: product.id,
      slug: product.slug,
      sku: firstVar?.sku || product.sku,
      nameVi: product.name_vi,
      nameEn: product.name_en,
      variantLabel: firstVar?.label || '250g',
      unitPriceVnd: firstVar?.priceVnd || product.price_vnd,
      unitPriceUsd: firstVar?.priceUsd || product.price_usd,
      category: product.category,
      quantity: 1,
      imageKey: product.image_key,
    });
    setAddedSlug(product.slug);
    setCartOpen(true);
    setTimeout(() => setAddedSlug((prev) => (prev === product.slug ? null : prev)), 2000);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0D1512] text-[#17211C] dark:text-[#EEF2EF]">
      {/* Quiet Editorial Header */}
      <section className="border-b border-[#E5DFD5] dark:border-[#1E2E27]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 pb-12 lg:pt-20 lg:pb-16">
          <div className="max-w-3xl">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#005B45] dark:text-[#6EE7B7] font-semibold">
              {t('ROAR AI Barista Lens · Phân Tích Hình Ảnh Thực Tế', 'ROAR AI Barista Lens · Visual Extraction Lab')}
            </p>
            <h1 className="mt-4 font-serif text-3xl sm:text-5xl leading-[1.12] tracking-tight text-[#121A16] dark:text-[#F5F7F5] [text-wrap:balance]">
              {t(
                'Chụp Một Bức Ảnh. Hiểu Trọn Độ Rang, Cỡ Xay & Lớp Crema.',
                'Snap One Photo. Read Roast, Grind & Crema Precision.'
              )}
            </h1>
            <p className="mt-5 text-base sm:text-lg leading-relaxed text-[#4C5B54] dark:text-[#A4B3AC] max-w-2xl">
              {t(
                'Tải lên ảnh tách Espresso, bề mặt hạt rang hoặc bã cà phê trong phin/V60. Chuyên gia Barista AI của ROAR sẽ chấm điểm chiết xuất, chỉ ra cách tinh chỉnh ngay lập tức và gợi ý dòng hạt hợp gu nhất.',
                'Upload your espresso crema, roasted beans, or brew bed. Receive an instant sensory & extraction readout, 3-step dial-in adjustments, and tailored ROAR bean matches.'
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Main 2-Column Studio */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Capture & Options */}
          <div className="lg:col-span-5 space-y-6">
            {/* Hidden inputs */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />

            {/* Upload Frame */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className="rounded-2xl border border-dashed border-[#C7BFB1] dark:border-[#2C4238] bg-[#FFFFFF] dark:bg-[#131E19] overflow-hidden"
            >
              {previewDataUrl ? (
                <div className="relative">
                  <img
                    src={previewDataUrl}
                    alt={t('Ảnh cà phê đang phân tích', 'Coffee photo for inspection')}
                    className="w-full aspect-[4/3] object-cover"
                  />
                  <div className="p-3.5 bg-[#FAF8F4] dark:bg-[#101915] border-t border-[#E5DFD5] dark:border-[#1E2E27] flex items-center justify-between gap-2">
                    <span className="text-xs text-[#5A6A62] dark:text-[#96A69E]">
                      {t('Ảnh đã sẵn sàng phân tích', 'Photo ready for analysis')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewDataUrl('');
                        setAnalysis(null);
                        setErrorMsg(null);
                      }}
                      className="text-xs font-semibold text-[#005B45] dark:text-[#6EE7B7] hover:underline"
                    >
                      {t('Đổi ảnh khác', 'Change photo')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-8 sm:p-10 text-center space-y-5">
                  <div className="w-12 h-12 rounded-full border border-[#D8D0C3] dark:border-[#2C4238] mx-auto flex items-center justify-center text-[#005B45] dark:text-[#6EE7B7]">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-serif text-xl text-[#121A16] dark:text-[#F5F7F5]">
                      {t('Chụp hoặc thả ảnh cà phê vào đây', 'Capture or drop a coffee photo')}
                    </p>
                    <p className="mt-1.5 text-xs text-[#6B7A72] dark:text-[#8E9F97]">
                      {t(
                        'Chụp đủ sáng ở góc nhìn trực diện vào hạt, bã phin/V60 hoặc bề mặt crema.',
                        'Shoot in clear light facing the beans, brew bed, or espresso crema.'
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#005B45] hover:bg-[#004635] text-white text-xs font-semibold transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {t('Chụp bằng Camera', 'Use Camera')}
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#121A16]/20 dark:border-[#EEF2EF]/20 text-[#121A16] dark:text-[#EEF2EF] hover:bg-black/5 dark:hover:bg-white/5 text-xs font-semibold transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {t('Chọn từ thư viện', 'Upload Photo')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Focus & Brew Method */}
            <div className="bg-[#FFFFFF] dark:bg-[#131E19] rounded-2xl border border-[#E5DFD5] dark:border-[#1E2E27] p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#2E3C35] dark:text-[#CBD5D0] mb-2">
                  {t('Chế độ soi', 'Inspection Focus')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'auto', vi: 'Tự động nhận diện', en: 'Auto Detect' },
                    { id: 'crema', vi: 'Lớp Crema / Espresso', en: 'Espresso Crema' },
                    { id: 'beans', vi: 'Hạt Cà Phê Rang', en: 'Roasted Beans' },
                    { id: 'grind', vi: 'Cỡ Xay / Bã Pha', en: 'Grind & Brew Bed' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setScanMode(item.id as ScanMode)}
                      className={`px-3 py-2 rounded-lg border text-left font-medium transition-colors ${
                        scanMode === item.id
                          ? 'border-[#005B45] bg-[#005B45]/8 text-[#005B45] dark:border-[#6EE7B7] dark:text-[#6EE7B7]'
                          : 'border-[#E5DFD5] dark:border-[#24382F] text-[#4C5B54] dark:text-[#A4B3AC]'
                      }`}
                    >
                      {lang === 'en' ? item.en : item.vi}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#2E3C35] dark:text-[#CBD5D0] mb-1.5">
                  {t('Dụng cụ bạn đang pha', 'Your Brewing Method')}
                </label>
                <select
                  value={brewMethod}
                  onChange={(e) => setBrewMethod(e.target.value as BrewMethod)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#DDD6CA] dark:border-[#24382F] bg-[#FAF8F4] dark:bg-[#0E1713] text-[#121A16] dark:text-[#F5F7F5]"
                >
                  <option value="auto">{t('Để AI tự nhận diện', 'Auto detect')}</option>
                  <option value="espresso">Espresso 9-Bar</option>
                  <option value="phin">{t('Phin Việt Nam', 'Vietnamese Phin')}</option>
                  <option value="v60">Pour-Over (V60 / Kalita)</option>
                  <option value="cold_brew">Cold Brew</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#2E3C35] dark:text-[#CBD5D0] mb-1.5">
                  {t('Ghi chú cảm nhận vị hiện tại (tùy chọn)', 'Current taste note (optional)')}
                </label>
                <input
                  type="text"
                  value={userNote}
                  onChange={(e) => setUserNote(e.target.value)}
                  placeholder={t(
                    'VD: Uống hơi chát hậu vị, hoặc phin chảy quá nhanh...',
                    'e.g. Slightly bitter finish, or fast drawdown...'
                  )}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#DDD6CA] dark:border-[#24382F] bg-[#FAF8F4] dark:bg-[#0E1713] text-[#121A16] dark:text-[#F5F7F5]"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                disabled={analyzing || !previewDataUrl}
                onClick={handleAnalyze}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#005B45] hover:bg-[#004635] text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${analyzing ? 'animate-spin' : ''}`} />
                {analyzing
                  ? t('Chuyên gia ROAR đang phân tích ảnh...', 'Analyzing coffee visual profile...')
                  : t('Phân Tích Ngay Với AI Barista Lens', 'Analyze with AI Barista Lens')}
              </button>
            </div>
          </div>

          {/* Right: Expert Readout */}
          <div className="lg:col-span-7">
            {!analysis ? (
              <div className="bg-[#FFFFFF] dark:bg-[#131E19] rounded-2xl border border-[#E5DFD5] dark:border-[#1E2E27] p-8 sm:p-10 space-y-6">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#005B45] dark:text-[#6EE7B7] font-semibold">
                  {t('Những gì AI Barista Lens đọc được từ ảnh', 'What AI Barista Lens Reads')}
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#121A16] dark:text-[#F5F7F5] [text-wrap:balance]">
                  {t(
                    'Chuẩn hóa ly cà phê tại nhà hoặc quầy bar của bạn chỉ qua một khung hình.',
                    'Calibrate your home cup or café bar from a single frame.'
                  )}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-[#ECE7DF] dark:border-[#1E2E27]">
                  <div>
                    <div className="font-serif text-lg text-[#121A16] dark:text-[#F5F7F5]">
                      {t('01. Độ Rang & Đồng Đều', '01. Roast & Uniformity')}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5A6A62] dark:text-[#96A69E]">
                      {t(
                        'Phát hiện màu rang (Light / Medium / Dark), độ dầu bề mặt và dấu hiệu cháy cạnh hạt.',
                        'Reads roast color degree, surface oils, and scorching cues.'
                      )}
                    </p>
                  </div>
                  <div>
                    <div className="font-serif text-lg text-[#121A16] dark:text-[#F5F7F5]">
                      {t('02. Crema & Cỡ Xay', '02. Crema & Grind')}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5A6A62] dark:text-[#96A69E]">
                      {t(
                        'Đánh giá độ mịn lớp crema hổ phách, vệt channeling hoặc độ mịn/thô của bột xay.',
                        'Inspects crema tiger-striping, channeling, and particle consistency.'
                      )}
                    </p>
                  </div>
                  <div>
                    <div className="font-serif text-lg text-[#121A16] dark:text-[#F5F7F5]">
                      {t('03. Toa Chỉnh 3 Bước', '03. 3-Step Dial-In')}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5A6A62] dark:text-[#96A69E]">
                      {t(
                        'Đề xuất chỉnh nhiệt nước, cỡ xay, thời gian ủ và gợi ý đúng dòng hạt ROAR phù hợp.',
                        'Delivers exact grind, temperature, and ratio fixes plus matched ROAR beans.'
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Summary Header */}
                <div className="bg-[#FFFFFF] dark:bg-[#131E19] rounded-2xl border border-[#E5DFD5] dark:border-[#1E2E27] p-6 sm:p-8 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#ECE7DF] dark:border-[#1E2E27]">
                    <div className="max-w-xl">
                      <p className="text-[11px] uppercase tracking-[0.18em] text-[#005B45] dark:text-[#6EE7B7] font-semibold">
                        {analysis.detectedSubject} · {analysis.roastOrExtractionLevel}
                      </p>
                      <h2 className="mt-2 font-serif text-2xl sm:text-3xl text-[#121A16] dark:text-[#F5F7F5]">
                        {analysis.headline}
                      </h2>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#4C5B54] dark:text-[#A4B3AC]">
                        {analysis.summary}
                      </p>
                    </div>
                    {analysis.isCoffeeImage && (
                      <div className="text-right shrink-0">
                        <div className="text-[11px] uppercase tracking-[0.14em] text-[#6B7A72]">
                          {t('Điểm trực quan', 'Visual Score')}
                        </div>
                        <div className="font-serif text-4xl text-[#005B45] dark:text-[#6EE7B7] tabular-nums">
                          {analysis.qualityScore}
                          <span className="text-base text-[#8E9F97]">/100</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Observations */}
                  {analysis.observations.length > 0 && (
                    <div>
                      <h3 className="text-xs uppercase tracking-[0.16em] font-semibold text-[#5A6A62] dark:text-[#96A69E] mb-3">
                        {t('Quan sát chuyên môn', 'Visual Inspection Notes')}
                      </h3>
                      <ul className="space-y-2 text-sm text-[#24322B] dark:text-[#DCE4DF]">
                        {analysis.observations.map((obs, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="text-[#005B45] dark:text-[#6EE7B7] font-mono text-xs mt-0.5 tabular-nums">
                              0{idx + 1}
                            </span>
                            <span>{obs}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* 3-Step Dial-In Fixes */}
                  {analysis.isCoffeeImage && analysis.dialInFixes.length > 0 && (
                    <div className="pt-5 border-t border-[#ECE7DF] dark:border-[#1E2E27]">
                      <div className="flex items-center gap-2 mb-3">
                        <Sliders className="w-4 h-4 text-[#005B45] dark:text-[#6EE7B7]" />
                        <h3 className="text-xs uppercase tracking-[0.16em] font-semibold text-[#5A6A62] dark:text-[#96A69E]">
                          {t('Tinh chỉnh chiết xuất đề xuất', 'Recommended Dial-In Adjustments')}
                        </h3>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {analysis.dialInFixes.map((fix, idx) => (
                          <div
                            key={idx}
                            className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#0E1713] border border-[#E5DFD5] dark:border-[#24382F]"
                          >
                            <div className="text-xs font-semibold text-[#005B45] dark:text-[#6EE7B7]">
                              {fix.parameter}
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-[#34443C] dark:text-[#CBD5D0]">
                              {fix.recommendation}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Matched ROAR Coffees */}
                {analysis.isCoffeeImage && analysis.recommendedProducts.length > 0 && (
                  <div className="bg-[#FFFFFF] dark:bg-[#131E19] rounded-2xl border border-[#E5DFD5] dark:border-[#1E2E27] p-6 sm:p-8">
                    <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#ECE7DF] dark:border-[#1E2E27]">
                      <h3 className="font-serif text-xl text-[#121A16] dark:text-[#F5F7F5]">
                        {t('Dòng Hạt ROAR Phù Hợp Nhất Với Gu Này', 'Best ROAR Matches for Your Cup')}
                      </h3>
                      <Link
                        to={localePath('/shop')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#005B45] dark:text-[#6EE7B7] hover:underline"
                      >
                        {t('Xem tất cả', 'Shop all')}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    <div className="divide-y divide-[#ECE7DF] dark:divide-[#1E2E27]">
                      {analysis.recommendedProducts.map((rec) => {
                        const prod = productBySlug.get(rec.slug);
                        if (!prod) return null;
                        const isAdded = addedSlug === prod.slug;
                        return (
                          <div
                            key={prod.slug}
                            className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="flex items-start gap-4 min-w-0">
                              <MediaImage
                                imageKey={prod.image_key}
                                alt={lang === 'en' ? prod.name_en || prod.name_vi : prod.name_vi}
                                className="w-16 h-16 rounded-lg object-cover border border-[#E5DFD5] dark:border-[#24382F] shrink-0"
                              />
                              <div className="min-w-0">
                                <Link
                                  to={localePath(`/product/${prod.slug}`)}
                                  className="font-serif text-lg text-[#121A16] dark:text-[#F5F7F5] hover:text-[#005B45] dark:hover:text-[#6EE7B7]"
                                >
                                  {lang === 'en' ? prod.name_en || prod.name_vi : prod.name_vi}
                                </Link>
                                <p className="mt-0.5 text-xs text-[#5A6A62] dark:text-[#96A69E]">
                                  {rec.reason}
                                </p>
                                <div className="mt-1.5 text-xs font-semibold text-[#005B45] dark:text-[#6EE7B7] tabular-nums">
                                  {formatVndNumber(prod.price_vnd)} ₫
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleQuickAdd(prod)}
                              className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#005B45] hover:bg-[#004635] text-white text-xs font-semibold transition-colors"
                            >
                              {isAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
                              {isAdded ? t('Đã thêm', 'Added') : t('Thêm vào giỏ', 'Add to Cart')}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Camera,
  Coffee,
  Download,
  ExternalLink,
  Image as ImageIcon,
  QrCode,
  Sparkles,
  Timer,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

type CardAspect = 'story_9_16' | 'feed_1_1';
type BackdropTheme = 'forest' | 'espresso' | 'parchment';
type BrewMethod = 'v60' | 'phin' | 'espresso' | 'coldbrew';

const METHOD_LABELS: Record<BrewMethod, string> = {
  v60: 'V60 Pour-Over',
  phin: 'Phin Việt Nam',
  espresso: 'Espresso 9-Bar',
  coldbrew: 'Cold Brew 16h',
};

export function RecipeCardStudioPage() {
  const { lang, localePath } = useI18n();
  const { showToast } = useStore();
  const isVi = lang === 'vi';

  const [aspect, setAspect] = useState<CardAspect>('story_9_16');
  const [theme, setTheme] = useState<BackdropTheme>('forest');
  const [beanName, setBeanName] = useState('Arabica Cầu Đất 1550m Washed');
  const [recipeTitle, setRecipeTitle] = useState('Sáng Mịn Hương Trà Đào & Mật Ong');
  const [authorName, setAuthorName] = useState('ROAR Barista');
  const [method, setMethod] = useState<BrewMethod>('v60');
  const [doseG, setDoseG] = useState<number>(16);
  const [ratio, setRatio] = useState<number>(15);
  const [tempC, setTempC] = useState<number>(92);
  const [brewTime, setBrewTime] = useState('02:45');
  const [notes, setNotes] = useState('Hoa nhài · Đào chín · Caramel mật ong · Hậu ngọt sạch');

  // 5-axis sensory radar (1..5)
  const [sweetness, setSweetness] = useState(4.5);
  const [acidity, setAcidity] = useState(4.2);
  const [body, setBody] = useState(3.4);
  const [aroma, setAroma] = useState(4.8);
  const [aftertaste, setAftertaste] = useState(4.4);

  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const totalWaterMl = Math.round(doseG * ratio);

  const timerPath = useMemo(() => {
    const params = new URLSearchParams({
      method,
      dose: String(doseG),
      ratio: String(ratio),
      temp: `${tempC}°C`,
      recipeTitle,
      author: authorName,
    });
    return `/dong-ho-pha-che?${params.toString()}`;
  }, [authorName, doseG, method, ratio, recipeTitle, tempC]);

  const qrFullUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    return `${origin}${timerPath}`;
  }, [timerPath]);

  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(qrFullUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#0E1714', light: '#FFFFFF' },
    })
      .then((url) => {
        if (mounted) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [qrFullUrl]);

  const drawCard = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = aspect === 'story_9_16' ? 1920 : 1080;
    canvas.width = W;
    canvas.height = H;

    const isLight = theme === 'parchment';
    const bgTop = theme === 'forest' ? '#072A19' : theme === 'espresso' ? '#17110E' : '#F6F1E7';
    const bgBot = theme === 'forest' ? '#0E1714' : theme === 'espresso' ? '#0B0908' : '#E9DFCE';
    const fg = isLight ? '#1A1614' : '#F8F5EF';
    const muted = isLight ? '#5F5549' : '#B6C2BC';
    const accent = isLight ? '#00552B' : '#C6A667';
    const panelBg = isLight ? 'rgba(255,255,255,0.84)' : 'rgba(14,23,20,0.82)';
    const panelBorder = isLight ? '#D7CBB8' : 'rgba(198,166,103,0.35)';

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, bgTop);
    grad.addColorStop(1, bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Optional uploaded coffee photo with vignette
    if (photoImg) {
      const photoH = aspect === 'story_9_16' ? 980 : 520;
      const scale = Math.max(W / photoImg.naturalWidth, photoH / photoImg.naturalHeight);
      const dw = photoImg.naturalWidth * scale;
      const dh = photoImg.naturalHeight * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, photoH);
      ctx.clip();
      ctx.drawImage(photoImg, (W - dw) / 2, (photoH - dh) / 2, dw, dh);
      const overlay = ctx.createLinearGradient(0, 0, 0, photoH);
      overlay.addColorStop(0, 'rgba(10,16,13,0.42)');
      overlay.addColorStop(0.55, 'rgba(10,16,13,0.18)');
      overlay.addColorStop(1, bgBot);
      ctx.fillStyle = overlay;
      ctx.fillRect(0, 0, W, photoH);
      ctx.restore();
    } else {
      // Subtle geometric contour lines
      ctx.strokeStyle = isLight ? 'rgba(0,85,43,0.08)' : 'rgba(198,166,103,0.09)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(W * 0.85, 220, 140 + i * 75, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Header brand strip
    ctx.fillStyle = photoImg ? '#F8F5EF' : accent;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('ROAR COFFEE VIETNAM · BREW RECIPE CARD', 72, 92);

    ctx.fillStyle = photoImg ? '#FFFFFF' : fg;
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText(beanName.slice(0, 32), 72, aspect === 'story_9_16' ? 195 : 168);

    ctx.fillStyle = photoImg ? '#E5E7EB' : muted;
    ctx.font = '32px sans-serif';
    ctx.fillText(`${recipeTitle.slice(0, 46)} · by ${authorName.slice(0, 22)}`, 72, aspect === 'story_9_16' ? 250 : 216);

    // Core Recipe Metrics Card
    const metricsY = aspect === 'story_9_16' ? 920 : 340;
    const cardW = W - 144;
    const cardH = aspect === 'story_9_16' ? 270 : 210;

    ctx.fillStyle = panelBg;
    ctx.strokeStyle = panelBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(72, metricsY, cardW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    const cols = [
      { k: 'METHOD', v: METHOD_LABELS[method] },
      { k: 'DOSE / WATER', v: `${doseG}g / ${totalWaterMl}ml` },
      { k: 'RATIO · TEMP', v: `1:${ratio} · ${tempC}°C` },
      { k: 'BREW TIME', v: brewTime },
    ];
    cols.forEach((col, i) => {
      const cx = 108 + (i % 2) * (cardW / 2 - 12);
      const cy = metricsY + (i < 2 ? 78 : aspect === 'story_9_16' ? 192 : 162);
      ctx.fillStyle = accent;
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(col.k, cx, cy - 28);
      ctx.fillStyle = fg;
      ctx.font = 'bold 38px sans-serif';
      ctx.fillText(col.v, cx, cy + 16);
    });

    // Sensory Radar Chart + Notes
    const radarY = aspect === 'story_9_16' ? 1235 : 585;
    const radarH = aspect === 'story_9_16' ? 360 : 250;
    ctx.fillStyle = panelBg;
    ctx.strokeStyle = panelBorder;
    ctx.beginPath();
    ctx.roundRect(72, radarY, cardW, radarH, 24);
    ctx.fill();
    ctx.stroke();

    const rcx = 265;
    const rcy = radarY + radarH / 2 + 8;
    const maxR = aspect === 'story_9_16' ? 115 : 82;
    const axes = [
      { label: 'Ngọt', val: sweetness },
      { label: 'Chua sáng', val: acidity },
      { label: 'Body', val: body },
      { label: 'Hương', val: aroma },
      { label: 'Hậu vị', val: aftertaste },
    ];

    // Radar rings
    for (let ring = 1; ring <= 5; ring++) {
      const rr = (maxR * ring) / 5;
      ctx.strokeStyle = isLight ? 'rgba(26,22,20,0.12)' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      axes.forEach((_, idx) => {
        const ang = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
        const px = rcx + Math.cos(ang) * rr;
        const py = rcy + Math.sin(ang) * rr;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();
    }

    // Radar polygon
    ctx.fillStyle = isLight ? 'rgba(0,85,43,0.28)' : 'rgba(198,166,103,0.34)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    axes.forEach((ax, idx) => {
      const ang = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
      const rr = (maxR * Math.min(5, Math.max(0.5, ax.val))) / 5;
      const px = rcx + Math.cos(ang) * rr;
      const py = rcy + Math.sin(ang) * rr;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Axis labels
    ctx.fillStyle = fg;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    axes.forEach((ax, idx) => {
      const ang = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
      const lx = rcx + Math.cos(ang) * (maxR + 34);
      const ly = rcy + Math.sin(ang) * (maxR + 28) + 6;
      ctx.fillText(ax.label, lx, ly);
    });
    ctx.textAlign = 'left';

    // Tasting notes column next to radar
    ctx.fillStyle = accent;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('TASTING NOTES', 490, radarY + 62);
    ctx.fillStyle = fg;
    ctx.font = '28px sans-serif';
    const words = notes.split(' ');
    let line = '';
    let ly = radarY + 110;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 470) {
        ctx.fillText(line, 490, ly);
        line = w;
        ly += 40;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 490, ly);

    // Bottom QR Bar linking directly to Guided Brew Timer
    const footY = aspect === 'story_9_16' ? 1635 : 865;
    const footH = aspect === 'story_9_16' ? 215 : 165;
    ctx.fillStyle = isLight ? '#00552B' : '#16221D';
    ctx.beginPath();
    ctx.roundRect(72, footY, cardW, footH, 24);
    ctx.fill();

    if (qrDataUrl) {
      const qrImg = new Image();
      await new Promise<void>((resolve) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = () => resolve();
        qrImg.src = qrDataUrl;
      });
      const qrSize = aspect === 'story_9_16' ? 165 : 130;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(98, footY + (footH - qrSize) / 2, qrSize, qrSize, 14);
      ctx.fill();
      ctx.drawImage(qrImg, 106, footY + (footH - qrSize) / 2 + 8, qrSize - 16, qrSize - 16);
    }

    ctx.fillStyle = '#C6A667';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('QUÉT QR ĐỂ PHA THEO CÔNG THỨC NÀY', 300, footY + 62);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '26px sans-serif';
    ctx.fillText('Mở trực tiếp Đồng Hồ Pha Chế ROAR', 300, footY + 106);
    ctx.fillStyle = '#B6C2BC';
    ctx.font = '22px monospace';
    ctx.fillText('roarcoffee.vn/dong-ho-pha-che', 300, footY + 146);
  }, [
    acidity,
    aftertaste,
    aroma,
    aspect,
    authorName,
    beanName,
    body,
    brewTime,
    doseG,
    method,
    notes,
    photoImg,
    qrDataUrl,
    ratio,
    recipeTitle,
    sweetness,
    tempC,
    theme,
    totalWaterMl,
  ]);

  useEffect(() => {
    void drawCard();
  }, [drawCard]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => setPhotoImg(img);
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `roar-recipe-card-${aspect}-${Date.now().toString().slice(-5)}.png`;
    a.click();
    showToast(isVi ? 'Đã xuất ảnh thẻ công thức PNG siêu nét!' : 'High-res PNG recipe card exported!');
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#1A1614] dark:text-[#F4EFE6] pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4DDD0] dark:border-[#2C4238]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
              ROAR SOCIAL BREW STUDIO · 9:16 STORY & QR DEEP-LINK
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
              {isVi ? 'Tạo Thẻ Công Thức Pha Chế Visual 9:16 + Mã QR' : 'Brew Recipe Visual Card Studio 9:16 + QR'}
            </h1>
            <p className="mt-2 text-sm text-[#5A534B] dark:text-[#A9B8B0] max-w-2xl">
              {isVi
                ? 'Biến ly cà phê vừa pha thành tấm thẻ Infographic chuẩn Story Instagram/TikTok kèm biểu đồ vị giác 5 trục và mã QR mở thẳng vào Đồng Hồ Pha Chế.'
                : 'Turn your morning brew into a shareable 9:16 or 1:1 infographic card with 5-axis flavor radar and a scannable QR launching the Guided Brew Timer.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={localePath(timerPath)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-sm font-semibold whitespace-nowrap hover:border-[#00552B]"
            >
              <Timer className="w-4 h-4" />
              {isVi ? 'Mở trên Đồng Hồ Pha' : 'Test in Brew Timer'}
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {isVi ? 'Tải ảnh PNG 1080p' : 'Export 1080p PNG'}
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="lg:col-span-7 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-5 space-y-5">
            {/* Aspect & Theme */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1.5">
                  {isVi ? 'Khổ khung hình xuất ảnh' : 'Export Aspect Ratio'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAspect('story_9_16')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                      aspect === 'story_9_16'
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'border-[#D4C9B8] dark:border-[#2C4238]'
                    }`}
                  >
                    9:16 Story / Reels
                  </button>
                  <button
                    type="button"
                    onClick={() => setAspect('feed_1_1')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                      aspect === 'feed_1_1'
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'border-[#D4C9B8] dark:border-[#2C4238]'
                    }`}
                  >
                    1:1 Square Feed
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1.5">
                  {isVi ? 'Phong cách màu thẻ' : 'Card Theme'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'forest', label: 'Forest' },
                    { id: 'espresso', label: 'Espresso' },
                    { id: 'parchment', label: 'Paper' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id as BackdropTheme)}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                        theme === t.id
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'border-[#D4C9B8] dark:border-[#2C4238]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Real Coffee Photo Upload */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1714] border border-[#E4DDD0] dark:border-[#2C4238]">
              <div className="flex items-center gap-2.5 text-xs">
                <Camera className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>
                  {photoImg
                    ? isVi
                      ? 'Đã chèn ảnh nền ly cà phê thực tế của bạn.'
                      : 'Custom coffee photo applied.'
                    : isVi
                      ? 'Chèn ảnh chụp ly cà phê thực tế làm nền thẻ (tùy chọn).'
                      : 'Upload your real coffee cup photo as card backdrop (optional).'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {photoImg && (
                  <button
                    type="button"
                    onClick={() => setPhotoImg(null)}
                    className="text-xs text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                  >
                    {isVi ? 'Gỡ ảnh' : 'Remove'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#16221D] border border-[#D4C9B8] dark:border-[#2C4238] text-xs font-semibold cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  {isVi ? 'Chọn ảnh chụp' : 'Choose Photo'}
                </button>
                <input ref={fileRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </div>
            </div>

            {/* Recipe Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                  {isVi ? 'Tên hạt cà phê / Vùng trồng' : 'Coffee Bean / Origin'}
                </label>
                <input
                  value={beanName}
                  onChange={(e) => setBeanName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                  {isVi ? 'Tên công thức' : 'Recipe Title'}
                </label>
                <input
                  value={recipeTitle}
                  onChange={(e) => setRecipeTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                  {isVi ? 'Người pha (Barista / Nickname)' : 'Brewer Name'}
                </label>
                <input
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                  {isVi ? 'Phương pháp pha' : 'Brew Method'}
                </label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as BrewMethod)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-white dark:bg-[#0E1714]"
                >
                  {(Object.keys(METHOD_LABELS) as BrewMethod[]).map((k) => (
                    <option key={k} value={k}>
                      {METHOD_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">Dose (g)</label>
                <input
                  type="number"
                  min={8}
                  max={100}
                  value={doseG}
                  onChange={(e) => setDoseG(Math.max(8, Number(e.target.value) || 16))}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                  Tỷ lệ 1:{ratio} ({totalWaterMl}ml)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={1.5}
                  max={20}
                  value={ratio}
                  onChange={(e) => setRatio(Math.max(1.5, Number(e.target.value) || 15))}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">Nhiệt (°C)</label>
                <input
                  type="number"
                  min={4}
                  max={100}
                  value={tempC}
                  onChange={(e) => setTempC(Math.max(4, Math.min(100, Number(e.target.value) || 92)))}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">Thời gian</label>
                <input
                  value={brewTime}
                  onChange={(e) => setBrewTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#6B6258] dark:text-[#9AA8A0] block mb-1">
                {isVi ? 'Ghi chú hương vị (Tasting Notes)' : 'Tasting Notes'}
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-transparent text-sm"
              />
            </div>

            {/* 5-Axis Sensory Sliders */}
            <div className="pt-3 border-t border-[#E4DDD0] dark:border-[#2C4238]">
              <div className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] mb-3 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                {isVi ? 'Biểu đồ hương vị 5 trục (1.0 – 5.0)' : '5-Axis Flavor Radar (1.0 – 5.0)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
                {[
                  { label: isVi ? 'Độ ngọt (Sweetness)' : 'Sweetness', val: sweetness, set: setSweetness },
                  { label: isVi ? 'Chua sáng (Acidity)' : 'Acidity', val: acidity, set: setAcidity },
                  { label: isVi ? 'Thể chất (Body)' : 'Body', val: body, set: setBody },
                  { label: isVi ? 'Hương thơm (Aroma)' : 'Aroma', val: aroma, set: setAroma },
                  { label: isVi ? 'Hậu vị (Aftertaste)' : 'Aftertaste', val: aftertaste, set: setAftertaste },
                ].map((ax) => (
                  <div key={ax.label} className="space-y-1">
                    <div className="flex justify-between">
                      <span>{ax.label}</span>
                      <span className="font-mono font-bold tabular-nums">{ax.val.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={0.1}
                      value={ax.val}
                      onChange={(e) => ax.set(Number(e.target.value))}
                      className="w-full accent-[#00552B]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live High-Res Canvas Preview */}
          <div className="lg:col-span-5 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-5 flex flex-col items-center">
            <div className="w-full flex items-center justify-between text-xs text-[#6B6258] dark:text-[#9AA8A0] mb-3">
              <span className="font-semibold flex items-center gap-1.5">
                <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                {isVi ? 'Xem trước trực tiếp' : 'Live Card Preview'}
              </span>
              <span className="font-mono">{aspect === 'story_9_16' ? '1080 × 1920' : '1080 × 1080'}</span>
            </div>
            <div className="w-full flex justify-center bg-[#0E1714] rounded-xl p-3 border border-[#2C4238]">
              <canvas
                ref={canvasRef}
                className="max-h-[580px] w-auto max-w-full rounded-lg shadow-lg"
              />
            </div>
            <div className="mt-3 w-full text-xs text-[#6B6258] dark:text-[#9AA8A0] flex items-center gap-1.5">
              <QrCode className="w-4 h-4 shrink-0 text-[#00552B] dark:text-[#C6A667]" />
              <span className="truncate">
                {isVi ? 'QR dẫn thẳng tới: ' : 'QR deep-links to: '}
                <span className="font-mono">{timerPath}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RecipeCardStudioPage;

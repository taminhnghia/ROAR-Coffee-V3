import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FlipHorizontal2,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Sparkles,
  Type,
  Gauge,
} from 'lucide-react';
import { generateGiftQrDataUrl } from '../gift/giftExportUtils';
import type { SocialFlowAiTeleprompter } from '../../lib/socialflowShared';

interface TeleprompterWidgetProps {
  script: SocialFlowAiTeleprompter | null;
  onPushToScheduler: (title: string, content: string, hashtags: string) => void;
}

export const SocialFlowTeleprompterWidget: React.FC<TeleprompterWidgetProps> = ({
  script,
  onPushToScheduler,
}) => {
  const scrollBoxRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const [fontSize, setFontSize] = useState(26);
  const [mirrored, setMirrored] = useState(false);
  const [customText, setCustomText] = useState('');

  useEffect(() => {
    if (script?.fullScript) {
      setCustomText(script.fullScript);
      setPlaying(false);
      if (scrollBoxRef.current) scrollBoxRef.current.scrollTop = 0;
    }
  }, [script?.fullScript]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      const el = scrollBoxRef.current;
      if (el) {
        const pxPerSec = 18 + speed * 14;
        el.scrollTop += pxPerSec * dt;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setPlaying(false);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed]);

  const handleReset = () => {
    setPlaying(false);
    if (scrollBoxRef.current) scrollBoxRef.current.scrollTop = 0;
  };

  const activeText =
    customText ||
    '[00:00 – 00:04 · HOOK]\nBạn đã từng thử hương vị hậu ngọt mật ong tự nhiên từ hạt Robusta chín cây Buôn Ma Thuột chưa?\n\n[00:04 – 00:18 · CÂU CHUYỆN]\nTại ROAR COFFEE®, mỗi mẻ rang đều được kiểm soát nhiệt độ riêng để giữ trọn tầng hương cacao và độ đậm bản lĩnh.\n\n[00:18 – 00:35 · KÊU GỌI]\nNhập mã ROAR15 ngay hôm nay để nhận ưu đãi mẻ rang mới nhất. Khơi bản lĩnh — Đậm chất riêng!';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16221D] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-2 text-xs font-semibold transition"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Tạm dừng cuộn' : 'Chạy máy nhắc chữ'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#22342C] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2D453A]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Về đầu
          </button>
          <button
            type="button"
            onClick={() => setMirrored((m) => !m)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              mirrored
                ? 'border-[#C6A667] bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#22342C] text-slate-700 dark:text-slate-200'
            }`}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            Lật gương
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <label className="inline-flex items-center gap-2">
            <Gauge className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            <span>Tốc độ: {speed}x</span>
            <input
              type="range"
              min={1}
              max={10}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-20 accent-[#00552B]"
            />
          </label>
          <label className="inline-flex items-center gap-2">
            <Type className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            <span>Cỡ chữ: {fontSize}px</span>
            <input
              type="range"
              min={18}
              max={48}
              step={2}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-20 accent-[#00552B]"
            />
          </label>
        </div>
      </div>

      {/* Teleprompter Viewport */}
      <div className="relative rounded-2xl overflow-hidden border-2 border-[#00552B]/40 bg-slate-950 text-[#F8F5EF] shadow-inner">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-12 border-y border-[#C6A667]/40 bg-amber-400/10 z-10" />
        <div
          ref={scrollBoxRef}
          className={`h-72 overflow-y-auto px-6 py-24 leading-relaxed whitespace-pre-wrap font-medium tracking-wide transition-transform ${
            mirrored ? '-scale-x-100' : ''
          }`}
          style={{ fontSize: `${fontSize}px` }}
        >
          {activeText}
        </div>
      </div>

      {/* Breakdown + Push */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Chỉnh sửa nhanh lời thoại nhắc chữ
          </label>
          <textarea
            rows={5}
            value={activeText}
            onChange={(e) => setCustomText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00552B]/40"
          />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16221D] p-3.5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {script?.title || 'Kịch bản Video ROAR COFFEE®'}
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-[#00552B] dark:text-emerald-300">
                ~{script?.durationSec || 40} giây
              </span>
            </div>
            {script?.sections && script.sections.length > 0 && (
              <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                {script.sections.map((sec, idx) => (
                  <div key={idx} className="text-[11px] rounded-lg bg-white dark:bg-[#22342C] p-2 border border-slate-200/70 dark:border-slate-700/70">
                    <div className="font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {sec.timecode} · {sec.label}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 italic">{sec.cue}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              onPushToScheduler(
                script?.title || 'Kịch bản Video ROAR COFFEE®',
                `${script?.caption || ''}\n\n${activeText}`.trim(),
                script?.hashtags || '#ROARCoffee #TikTokCoffee #KhoiBanLinh'
              )
            }
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] font-bold text-xs py-2.5 px-4 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Đẩy kịch bản vào Lịch đăng TikTok / Reels
          </button>
        </div>
      </div>
    </div>
  );
};

interface BrandCardDesignerProps {
  productName: string;
  productPrice: string;
  promoCode: string;
  topic: string;
  onNotify: (msg: string) => void;
}

const CARD_THEMES = {
  forest: {
    label: 'ROAR Forest Green',
    bgTop: '#06331C',
    bgBottom: '#0C1E15',
    accent: '#D9A760',
    textMain: '#FBF8F1',
    textSub: '#CBE3D4',
    badgeBg: '#D9A760',
    badgeText: '#141B16',
  },
  espresso: {
    label: 'Dark Espresso Roast',
    bgTop: '#241710',
    bgBottom: '#110B08',
    accent: '#E2B46D',
    textMain: '#FFF9F0',
    textSub: '#DEC7AC',
    badgeBg: '#E2B46D',
    badgeText: '#1B110B',
  },
  heritage: {
    label: 'Heritage Cream & Gold',
    bgTop: '#F8F2E4',
    bgBottom: '#EFE4CC',
    accent: '#00552B',
    textMain: '#141B16',
    textSub: '#48594F',
    badgeBg: '#00552B',
    badgeText: '#FFFFFF',
  },
} as const;

type BrandCardThemeKey = keyof typeof CARD_THEMES;
type BrandCardFormat = 'square' | 'story' | 'carousel';

interface CarouselSlideDef {
  step: string;
  tag: string;
  title: string;
  body: string;
  footer: string;
  showQr: boolean;
}

export const SocialFlowBrandCardDesigner: React.FC<BrandCardDesignerProps> = ({
  productName,
  productPrice,
  promoCode,
  topic,
  onNotify,
}) => {
  const [themeKey, setThemeKey] = useState<BrandCardThemeKey>('forest');
  const [format, setFormat] = useState<BrandCardFormat>('square');
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [headline, setHeadline] = useState(topic || 'KHƠI BẢN LĨNH · ĐẬM CHẤT RIÊNG');
  const [subtitle, setSubtitle] = useState(productName || 'ROAR Robusta Honey Buôn Ma Thuột — Rang Mộc Mới Mỗi Tuần');
  const [priceLabel, setPriceLabel] = useState(productPrice || 'Từ 185.000₫ · Hỗ trợ B2B & Mẫu thử');
  const [codeText, setCodeText] = useState((promoCode || 'ROAR15').toUpperCase());
  const [qrUrl, setQrUrl] = useState('https://roarcoffee.vn/promotions');
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (productName) setSubtitle(productName);
  }, [productName]);

  useEffect(() => {
    if (productPrice) setPriceLabel(productPrice);
  }, [productPrice]);

  useEffect(() => {
    if (promoCode) {
      const upper = promoCode.toUpperCase();
      setCodeText(upper);
      setQrUrl(`${window.location.origin}/promotions?code=${encodeURIComponent(upper)}&utm_source=brand_card`);
    }
  }, [promoCode]);

  useEffect(() => {
    if (topic) setHeadline(topic);
  }, [topic]);

  useEffect(() => {
    let active = true;
    generateGiftQrDataUrl(qrUrl || window.location.origin, 280)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrUrl]);

  const theme = CARD_THEMES[themeKey];

  const carouselSlides: CarouselSlideDef[] = [
    {
      step: '01 / 04',
      tag: 'MẺ RANG MỚI · HOOK',
      title: headline || 'KHƠI BẢN LĨNH · ĐẬM CHẤT RIÊNG',
      body: subtitle || 'ROAR Robusta Honey Buôn Ma Thuột — Rang Mộc 100% Hạt Chín Mọng.',
      footer: 'Lướt sang phải để xem hương vị & ưu đãi độc quyền →',
      showQr: false,
    },
    {
      step: '02 / 04',
      tag: 'CHẤT LƯỢNG VÙNG TRỒNG',
      title: '100% HẠT RANG MỘC TÂY NGUYÊN',
      body: 'Hương cacao đắng nhẹ, hậu ngọt caramel sâu, lớp crema dày ổn định cho cả pha phin truyền thống lẫn Espresso pha máy.',
      footer: 'Rang mới hằng tuần · Kiểm soát chuẩn Agtron & Cupping',
      showQr: false,
    },
    {
      step: '03 / 04',
      tag: 'BẢNG GIÁ & ƯU ĐÃI SỈ/LẺ',
      title: priceLabel || 'Từ 185.000₫ · Chiết khấu sỉ tới 22%',
      body: 'Hỗ trợ quán cà phê & văn phòng: gửi mẫu thử 250g, tư vấn tỷ lệ pha máy tối ưu giá cốt ly & giao hàng toàn quốc.',
      footer: `Áp dụng mã ${codeText || 'ROAR15'} ngay trong tuần này`,
      showQr: false,
    },
    {
      step: '04 / 04',
      tag: 'ĐẶT HÀNG & NHẬN MẪU THỬ',
      title: `NHẬP MÃ ${codeText || 'ROAR15'} NGAY HÔM NAY`,
      body: 'Quét mã QR bên dưới để áp dụng ưu đãi trực tiếp tại ROAR COFFEE® hoặc nhắn tin nhận báo giá sỉ B2B.',
      footer: 'ROAR COFFEE® · Khơi Bản Lĩnh. Đậm Chất Riêng.',
      showQr: true,
    },
  ];

  const renderCardCanvas = async (
    targetFormat: BrandCardFormat,
    slideIndex: number
  ): Promise<string> => {
    const isStory = targetFormat === 'story';
    const W = 1080;
    const H = isStory ? 1920 : 1080;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Frame border
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 3;
    ctx.strokeRect(46, 46, W - 92, H - 92);
    ctx.globalAlpha = 1;

    const wrapText = (text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) => {
      const words = text.split(/\s+/);
      let line = '';
      let currentY = y;
      let linesDrawn = 0;
      for (const word of words) {
        const testLine = line ? `${line} ${word}` : word;
        if (ctx.measureText(testLine).width > maxWidth && line) {
          ctx.fillText(line, x, currentY);
          line = word;
          currentY += lineHeight;
          linesDrawn += 1;
          if (linesDrawn >= maxLines - 1) break;
        } else {
          line = testLine;
        }
      }
      if (line) ctx.fillText(line, x, currentY);
      return currentY + lineHeight;
    };

    const drawQrBox = async (x: number, y: number, size: number) => {
      if (!qrDataUrl) return;
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.fillStyle = '#FBF8F1';
          ctx.fillRect(x, y, size, size);
          ctx.drawImage(img, x + 10, y + 10, size - 20, size - 20);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = qrDataUrl;
      });
    };

    // Header
    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('ROAR COFFEE® · VIETNAM ROASTERY', 86, isStory ? 160 : 125);

    ctx.fillStyle = theme.textSub;
    ctx.font = '500 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('KHƠI BẢN LĨNH. ĐẬM CHẤT RIÊNG.', 86, isStory ? 202 : 165);

    if (targetFormat === 'carousel') {
      const slide = carouselSlides[slideIndex] || carouselSlides[0];
      // Step pill top-right
      ctx.fillStyle = theme.badgeBg;
      ctx.fillRect(830, 92, 160, 48);
      ctx.fillStyle = theme.badgeText;
      ctx.font = 'bold 22px monospace';
      ctx.fillText(slide.step, 864, 124);

      ctx.fillStyle = theme.accent;
      ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(slide.tag, 86, 255);

      ctx.fillStyle = theme.textMain;
      ctx.font = 'bold 62px Georgia, serif';
      const afterTitle = wrapText(slide.title, 86, 330, 900, 76, 3);

      ctx.fillStyle = theme.textSub;
      ctx.font = '500 34px system-ui, -apple-system, sans-serif';
      wrapText(slide.body, 86, afterTitle + 32, 900, 50, 4);

      if (slide.showQr) {
        ctx.fillStyle = themeKey === 'heritage' ? 'rgba(0, 85, 43, 0.08)' : 'rgba(255, 255, 255, 0.06)';
        ctx.fillRect(86, 700, 908, 270);
        ctx.fillStyle = theme.badgeBg;
        ctx.fillRect(126, 750, 420, 88);
        ctx.fillStyle = theme.badgeText;
        ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
        ctx.fillText('MÃ ƯU ĐÃI ĐỘC QUYỀN', 152, 782);
        ctx.font = 'bold 36px monospace';
        ctx.fillText(codeText || 'ROAR15', 152, 822);
        ctx.fillStyle = theme.textSub;
        ctx.font = '500 24px system-ui, -apple-system, sans-serif';
        ctx.fillText(slide.footer, 126, 905);
        await drawQrBox(722, 720, 232);
      } else {
        ctx.fillStyle = theme.accent;
        ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
        ctx.fillText(slide.footer, 86, 955);
      }
      return canvas.toDataURL('image/png');
    }

    if (isStory) {
      // Vertical 9:16 TikTok / Reels / Zalo Story layout
      ctx.fillStyle = theme.badgeBg;
      ctx.fillRect(86, 280, 360, 54);
      ctx.fillStyle = theme.badgeText;
      ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
      ctx.fillText('MẺ RANG MỚI TUẦN NÀY', 114, 315);

      ctx.fillStyle = theme.textMain;
      ctx.font = 'bold 78px Georgia, serif';
      const nextY = wrapText(headline || 'ROAR COFFEE®', 86, 445, 900, 94, 4);

      ctx.fillStyle = theme.textSub;
      ctx.font = '600 40px system-ui, -apple-system, sans-serif';
      const afterSubY = wrapText(subtitle, 86, nextY + 36, 900, 56, 3);

      ctx.fillStyle = theme.accent;
      ctx.font = 'bold 38px system-ui, -apple-system, sans-serif';
      ctx.fillText(priceLabel, 86, afterSubY + 46);

      // Story bottom conversion box
      ctx.fillStyle = themeKey === 'heritage' ? 'rgba(0, 85, 43, 0.08)' : 'rgba(255, 255, 255, 0.07)';
      ctx.fillRect(86, 1220, 908, 540);

      ctx.fillStyle = theme.badgeBg;
      ctx.fillRect(130, 1275, 460, 108);
      ctx.fillStyle = theme.badgeText;
      ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
      ctx.fillText('MÃ ƯU ĐÃI ĐỘC QUYỀN', 162, 1316);
      ctx.font = 'bold 44px monospace';
      ctx.fillText(codeText || 'ROAR15', 162, 1364);

      ctx.fillStyle = theme.textSub;
      ctx.font = '500 30px system-ui, -apple-system, sans-serif';
      wrapText('Quét mã QR hoặc bấm link trên Bio để đặt mẻ rang mới & nhận mẫu thử B2B tại ROAR COFFEE®.', 130, 1450, 500, 44, 4);

      await drawQrBox(665, 1320, 290);
      return canvas.toDataURL('image/png');
    }

    // Standard 1:1 Square Feed
    ctx.fillStyle = theme.textMain;
    ctx.font = 'bold 64px Georgia, serif';
    const nextY = wrapText(headline || 'ROAR COFFEE®', 86, 290, 900, 78, 3);

    ctx.fillStyle = theme.textSub;
    ctx.font = '600 34px system-ui, -apple-system, sans-serif';
    const afterSubY = wrapText(subtitle, 86, nextY + 24, 900, 48, 2);

    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(priceLabel, 86, afterSubY + 26);

    ctx.fillStyle = themeKey === 'heritage' ? 'rgba(0, 85, 43, 0.08)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(86, 680, 908, 290);

    ctx.fillStyle = theme.badgeBg;
    ctx.fillRect(126, 730, 410, 84);
    ctx.fillStyle = theme.badgeText;
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('MÃ ƯU ĐÃI ĐỘC QUYỀN', 152, 762);
    ctx.font = 'bold 34px monospace';
    ctx.fillText(codeText || 'ROAR15', 152, 800);

    ctx.fillStyle = theme.textSub;
    ctx.font = '500 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('Quét mã QR để áp dụng ưu đãi trực tiếp', 126, 868);
    ctx.fillText('hoặc đặt bộ mẫu thử rang mới tại ROAR.', 126, 904);

    await drawQrBox(722, 710, 232);
    return canvas.toDataURL('image/png');
  };

  const triggerDownload = (dataUrl: string, filename: string) => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
  };

  const handleDownloadCurrent = async () => {
    const slug = (codeText || 'roar').toLowerCase();
    const dataUrl = await renderCardCanvas(format, activeSlideIdx);
    const suffix =
      format === 'story' ? 'story-9x16' : format === 'carousel' ? `carousel-slide-${activeSlideIdx + 1}` : 'square-1x1';
    triggerDownload(dataUrl, `roar-brand-card-${slug}-${suffix}.png`);
    onNotify(
      format === 'story'
        ? 'Đã xuất ảnh Story dọc 9:16 (1080×1920 PNG) cho TikTok / Reels / Zalo!'
        : format === 'carousel'
        ? `Đã xuất Slide ${activeSlideIdx + 1}/4 Carousel ROAR (1080×1080 PNG)!`
        : 'Đã xuất ảnh Brand Card Vuông 1:1 (1080×1080 PNG)!'
    );
  };

  const handleDownloadAllCarousel = async () => {
    const slug = (codeText || 'roar').toLowerCase();
    for (let i = 0; i < carouselSlides.length; i++) {
      const dataUrl = await renderCardCanvas('carousel', i);
      triggerDownload(dataUrl, `roar-carousel-${slug}-slide-${i + 1}.png`);
      await new Promise((r) => setTimeout(r, 180));
    }
    onNotify('Đã xuất trọn bộ 4 Slide Carousel PNG chuẩn Facebook/Instagram!');
  };

  const currentSlide = carouselSlides[activeSlideIdx] || carouselSlides[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Controls */}
      <div className="lg:col-span-5 space-y-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16221D] p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Tùy chỉnh Brand Card &amp; Story 9:16 ROAR
        </div>

        {/* Format Selector */}
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'square', label: 'Vuông 1:1', sub: 'FB / IG Feed' },
              { id: 'story', label: 'Dọc 9:16', sub: 'TikTok / Reels' },
              { id: 'carousel', label: 'Carousel 4', sub: '4 Slide bán sỉ' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFormat(f.id)}
              className={`rounded-xl px-2 py-2 text-center border transition ${
                format === f.id
                  ? 'border-[#C6A667] bg-[#003D25] text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] text-slate-700 dark:text-slate-200'
              }`}
            >
              <div className="text-[11px] font-bold">{f.label}</div>
              <div className={`text-[9px] ${format === f.id ? 'text-[#C6A667]' : 'text-slate-400'}`}>{f.sub}</div>
            </button>
          ))}
        </div>

        {/* Theme Selector */}
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(CARD_THEMES) as BrandCardThemeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setThemeKey(key)}
              className={`rounded-xl px-2.5 py-2 text-[11px] font-semibold border transition ${
                themeKey === key
                  ? 'border-[#00552B] bg-[#00552B] text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#22342C] text-slate-700 dark:text-slate-200'
              }`}
            >
              {CARD_THEMES[key].label.split(' ')[0]}
            </button>
          ))}
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Tiêu đề chính</label>
          <input
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Sản phẩm / Mô tả</label>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Giá / Thông điệp phụ</label>
            <input
              type="text"
              value={priceLabel}
              onChange={(e) => setPriceLabel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Mã Voucher</label>
            <input
              type="text"
              value={codeText}
              onChange={(e) => setCodeText(e.target.value.toUpperCase())}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Đường dẫn mã QR (gắn sẵn UTM)</label>
          <input
            type="url"
            value={qrUrl}
            onChange={(e) => setQrUrl(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleDownloadCurrent}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-semibold text-xs py-2.5 px-4 transition"
          >
            <Download className="w-4 h-4" />
            {format === 'story'
              ? 'Tải ảnh Story dọc 9:16 (1080×1920 PNG)'
              : format === 'carousel'
              ? `Tải Slide ${activeSlideIdx + 1}/4 hiện tại (PNG)`
              : 'Tải ảnh Brand Card 1:1 (1080×1080 PNG)'}
          </button>

          {format === 'carousel' && (
            <button
              type="button"
              onClick={handleDownloadAllCarousel}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] font-bold text-xs py-2.5 px-4 transition"
            >
              <Download className="w-4 h-4" />
              Tải trọn bộ cả 4 Slide Carousel PNG
            </button>
          )}
        </div>
      </div>

      {/* Live Preview */}
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        {format === 'carousel' && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {carouselSlides.map((s, idx) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveSlideIdx(idx)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition ${
                  activeSlideIdx === idx
                    ? 'bg-[#00552B] border-[#00552B] text-white'
                    : 'bg-white dark:bg-[#0E1512] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Slide {idx + 1}
              </button>
            ))}
          </div>
        )}

        <div
          className={`w-full rounded-3xl p-6 flex flex-col justify-between shadow-xl border relative overflow-hidden ${
            format === 'story' ? 'max-w-[300px] aspect-[9/16]' : 'max-w-[440px] aspect-square'
          }`}
          style={{
            background: `linear-gradient(135deg, ${theme.bgTop}, ${theme.bgBottom})`,
            borderColor: `${theme.accent}55`,
          }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-bold tracking-[0.2em] uppercase" style={{ color: theme.accent }}>
                ROAR COFFEE® · VIETNAM ROASTERY
              </div>
              {format === 'carousel' && (
                <span
                  className="rounded px-2 py-0.5 text-[10px] font-mono font-bold"
                  style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                >
                  {currentSlide.step}
                </span>
              )}
            </div>
            <div className="text-[10px] tracking-widest mt-0.5 opacity-80" style={{ color: theme.textSub }}>
              KHƠI BẢN LĨNH. ĐẬM CHẤT RIÊNG.
            </div>

            {format === 'carousel' ? (
              <>
                <div className="mt-4 text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
                  {currentSlide.tag}
                </div>
                <h4 className="mt-1.5 text-xl font-serif font-bold leading-snug line-clamp-3" style={{ color: theme.textMain }}>
                  {currentSlide.title}
                </h4>
                <p className="mt-2.5 text-xs leading-relaxed" style={{ color: theme.textSub }}>
                  {currentSlide.body}
                </p>
              </>
            ) : (
              <>
                {format === 'story' && (
                  <span
                    className="inline-block mt-4 rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                  >
                    Mẻ rang mới tuần này
                  </span>
                )}
                <h4
                  className={`mt-4 font-serif font-bold leading-snug line-clamp-3 ${
                    format === 'story' ? 'text-xl' : 'text-2xl'
                  }`}
                  style={{ color: theme.textMain }}
                >
                  {headline || 'KHƠI BẢN LĨNH · ĐẬM CHẤT RIÊNG'}
                </h4>
                <p className="mt-2 text-xs font-medium line-clamp-2" style={{ color: theme.textSub }}>
                  {subtitle}
                </p>
                <div className="mt-2.5 text-sm font-bold" style={{ color: theme.accent }}>
                  {priceLabel}
                </div>
              </>
            )}
          </div>

          {format === 'carousel' && !currentSlide.showQr ? (
            <div
              className="rounded-xl p-3 text-xs font-semibold"
              style={{
                backgroundColor: themeKey === 'heritage' ? 'rgba(0, 85, 43, 0.08)' : 'rgba(255,255,255,0.06)',
                color: theme.accent,
              }}
            >
              {currentSlide.footer}
            </div>
          ) : (
            <div
              className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 ${
                format === 'story' ? 'flex-col text-center' : ''
              }`}
              style={{
                backgroundColor: themeKey === 'heritage' ? 'rgba(0, 85, 43, 0.08)' : 'rgba(255,255,255,0.06)',
              }}
            >
              <div className="min-w-0">
                <div
                  className="inline-block rounded-lg px-3 py-1.5"
                  style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                >
                  <div className="text-[9px] font-bold uppercase tracking-wider opacity-80">Mã ưu đãi</div>
                  <div className="text-base font-mono font-extrabold leading-tight">{codeText || 'ROAR15'}</div>
                </div>
                <div className="mt-2 text-[11px] leading-snug" style={{ color: theme.textSub }}>
                  Quét QR để đặt hàng &amp; áp dụng mã trực tiếp tại ROAR COFFEE®.
                </div>
              </div>
              <div className="shrink-0 w-24 h-24 rounded-xl bg-[#F8F5EF] p-1.5 flex items-center justify-center shadow">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="ROAR QR" className="w-full h-full object-contain" />
                ) : (
                  <QrCode className="w-10 h-10 text-[#111111]" />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

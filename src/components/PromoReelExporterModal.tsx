import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Film, Play, Sparkles, Square, Video, X } from 'lucide-react';
import { resolveMediaUrl } from '../lib/media';

export interface PromoReelProductLite {
  id: number | string;
  slug?: string;
  name_vi: string;
  name_en?: string;
  subtitle_vi?: string;
  price_vnd: number;
  image_key?: string;
  variants?: Array<{ priceVnd?: number; label?: string }>;
}

interface PromoReelExporterModalProps {
  open: boolean;
  onClose: () => void;
  products: PromoReelProductLite[];
  defaultPromoCode?: string;
  defaultBrandNote?: string;
  onExported?: (msg: string) => void;
}

type ReelTemplateId = 'heritage_gold' | 'flash_sale' | 'spotlight_review' | 'minimal_roast';

const REEL_TEMPLATES: Array<{
  id: ReelTemplateId;
  label: string;
  bgTop: string;
  bgBottom: string;
  accent: string;
  badge: string;
}> = [
  { id: 'heritage_gold', label: 'Heritage Rang Mộc (Xanh × Vàng)', bgTop: '#003D25', bgBottom: '#07160F', accent: '#C6A667', badge: 'ROAR COFFEE® · RANG MỘC TÂY NGUYÊN' },
  { id: 'flash_sale', label: 'Flash Sale Năng Lượng', bgTop: '#4A0D12', bgBottom: '#140708', accent: '#F6C453', badge: '⚡ FLASH DEAL HÔM NAY · FREESHIP 350K' },
  { id: 'spotlight_review', label: 'Review 5 Sao Đậm Gu', bgTop: '#1B140E', bgBottom: '#090705', accent: '#E6C27A', badge: '★★★★★ KHÁCH HÀNG ĐÁNH GIÁ 5.0' },
  { id: 'minimal_roast', label: 'Specialty Tối Giản', bgTop: '#102A22', bgBottom: '#0A1210', accent: '#6EE7B7', badge: 'SPECIALTY HIGHLAND · MẺ RANG MỚI' },
];

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

export const PromoReelExporterModal: React.FC<PromoReelExporterModalProps> = ({
  open,
  onClose,
  products,
  defaultPromoCode = 'ROARWELCOME10',
  defaultBrandNote = 'roarcoffee.vn · Hotline/Zalo 0904.313.192',
  onExported,
}) => {
  const [selectedId, setSelectedId] = useState<string>('');
  const [templateId, setTemplateId] = useState<ReelTemplateId>('heritage_gold');
  const [headline, setHeadline] = useState('Khơi Bản Lĩnh Sáng Nay — Cà Phê Rang Mộc 100%');
  const [promoCode, setPromoCode] = useState(defaultPromoCode);
  const [ctaText, setCtaText] = useState('Đặt Mẻ Rang Mới Ngay · Giảm 10%');
  const [durationSec, setDurationSec] = useState<6 | 8>(6);
  const [previewPlaying, setPreviewPlaying] = useState(true);
  const [recording, setRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (open && defaultPromoCode) {
      setPromoCode(defaultPromoCode);
    }
  }, [open, defaultPromoCode]);

  const activeProduct = useMemo(() => {
    if (!products.length) return null;
    return products.find((p) => String(p.id) === selectedId) || products[0];
  }, [products, selectedId]);

  const activeTemplate = useMemo(
    () => REEL_TEMPLATES.find((t) => t.id === templateId) || REEL_TEMPLATES[0],
    [templateId]
  );

  const displayPrice = useMemo(() => {
    if (!activeProduct) return '185.000₫';
    const minVar = activeProduct.variants?.[0]?.priceVnd;
    const val = minVar && minVar > 0 ? minVar : activeProduct.price_vnd || 185000;
    return `${Math.round(val).toLocaleString('vi-VN')}₫`;
  }, [activeProduct]);

  // Preload product image cleanly for Canvas drawing
  useEffect(() => {
    if (!open || !activeProduct?.image_key) {
      loadedImageRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImageRef.current = img;
    };
    img.onerror = () => {
      loadedImageRef.current = null;
    };
    img.src = resolveMediaUrl(activeProduct.image_key);
  }, [open, activeProduct?.image_key]);

  const drawFrame = (ctx: CanvasRenderingContext2D, progress01: number) => {
    const W = 720;
    const H = 1280;

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W * 0.4, H);
    bgGrad.addColorStop(0, activeTemplate.bgTop);
    bgGrad.addColorStop(1, activeTemplate.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Animated golden light rings
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(progress01 * Math.PI * 4);
    ctx.strokeStyle = activeTemplate.accent;
    ctx.globalAlpha = 0.12 + pulse * 0.08;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, 540, 260 + pulse * 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, 540, 325 - pulse * 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Top badge pill
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.strokeStyle = activeTemplate.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(70, 72, W - 140, 50, 25);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = activeTemplate.accent;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(activeTemplate.badge, W / 2, 104);
    ctx.restore();

    // Product showcase card with smooth Ken Burns zoom
    const cardX = 110;
    const cardY = 175;
    const cardW = 500;
    const cardH = 560;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 32);
    ctx.clip();

    const img = loadedImageRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      const zoom = 1.02 + progress01 * 0.1;
      const scale = Math.max((cardW * zoom) / img.naturalWidth, (cardH * zoom) / img.naturalHeight);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const dx = cardX + (cardW - drawW) / 2;
      const dy = cardY + (cardH - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);
    } else {
      ctx.fillStyle = '#0F2A1E';
      ctx.fillRect(cardX, cardY, cardW, cardH);
      ctx.fillStyle = activeTemplate.accent;
      ctx.font = '700 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ROAR COFFEE®', W / 2, cardY + cardH / 2);
    }

    // Subtle bottom vignette inside card
    const cardGrad = ctx.createLinearGradient(0, cardY + cardH - 180, 0, cardY + cardH);
    cardGrad.addColorStop(0, 'rgba(0,0,0,0)');
    cardGrad.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = cardGrad;
    ctx.fillRect(cardX, cardY + cardH - 180, cardW, 180);
    ctx.restore();

    // Card golden border
    ctx.save();
    ctx.strokeStyle = activeTemplate.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 32);
    ctx.stroke();
    ctx.restore();

    // Floating animated Price tag
    const priceBounce = Math.sin(progress01 * Math.PI * 6) * 6;
    ctx.save();
    ctx.fillStyle = activeTemplate.accent;
    ctx.beginPath();
    ctx.roundRect(cardX + cardW - 210, cardY + cardH - 86 + priceBounce, 190, 68, 18);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = '800 32px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(displayPrice, cardX + cardW - 115, cardY + cardH - 42 + priceBounce);
    ctx.restore();

    // Kinetic Product Name & Headline (slide-in entrance)
    const slideOffset = Math.max(0, 1 - progress01 * 4) * 32;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 34px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    const titleLines = wrapCanvasText(ctx, activeProduct?.name_vi || 'ROAR COFFEE® Rang Mộc', W - 96);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, W / 2, 805 + idx * 44 + slideOffset);
    });

    ctx.fillStyle = '#E5E7EB';
    ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
    const subLines = wrapCanvasText(ctx, headline, W - 110);
    subLines.forEach((line, idx) => {
      ctx.fillText(line, W / 2, 922 + idx * 34);
    });
    ctx.restore();

    // Promo Voucher Box
    if (promoCode.trim()) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.strokeStyle = activeTemplate.accent;
      ctx.setLineDash([10, 6]);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(120, 1020, W - 240, 74, 18);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = activeTemplate.accent;
      ctx.font = '800 30px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`MÃ ƯU ĐÃI: ${promoCode.trim().toUpperCase()}`, W / 2, 1068);
      ctx.restore();
    }

    // Bottom CTA button bar + progress scrub line
    ctx.save();
    ctx.fillStyle = activeTemplate.accent;
    ctx.beginPath();
    ctx.roundRect(90, 1122, W - 180, 70, 35);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = '800 26px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ctaText.slice(0, 38), W / 2, 1166);

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(defaultBrandNote, W / 2, 1236);

    // Bottom video progress bar
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, H - 8, W, 8);
    ctx.fillStyle = activeTemplate.accent;
    ctx.fillRect(0, H - 8, W * progress01, 8);
    ctx.restore();
  };

  // Live preview animation loop
  useEffect(() => {
    if (!open || !previewPlaying || recording) return;
    let startTs: number | null = null;
    const loop = (ts: number) => {
      if (startTs === null) startTs = ts;
      const elapsed = (ts - startTs) / 1000;
      const p = (elapsed % durationSec) / durationSec;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) drawFrame(ctx, p);
      rafRef.current = window.requestAnimationFrame(loop);
    };
    rafRef.current = window.requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  });

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      onExported?.('Trình duyệt này chưa hỗ trợ MediaRecorder — hãy mở bằng Chrome/Edge để xuất video 9:16.');
      return;
    }

    setRecording(true);
    setRecordProgress(0);
    const stream = canvas.captureStream(30);
    const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    });

    recorder.start(100);
    const ctx = canvas.getContext('2d');
    const totalMs = durationSec * 1000;
    const startMs = performance.now();

    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        const elapsed = now - startMs;
        const p = Math.min(1, elapsed / totalMs);
        if (ctx) drawFrame(ctx, p);
        setRecordProgress(Math.round(p * 100));
        if (elapsed < totalMs) {
          window.requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      window.requestAnimationFrame(step);
    });

    recorder.stop();
    const blob = await donePromise;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-Reel-9x16-${activeProduct?.slug || 'promo'}-${Date.now()}.webm`;
    a.click();
    URL.revokeObjectURL(url);

    setRecording(false);
    setRecordProgress(0);
    onExported?.('Đã xuất Video dọc 9:16 (.webm) thành công — sẵn sàng đăng TikTok / Facebook Reels / YouTube Shorts!');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#141F1A] border border-[#C6A667]/35 shadow-2xl">
        <div className="px-5 py-4 bg-[#003D25] text-white flex items-center justify-between gap-3 sticky top-0 z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <Film className="w-5 h-5 text-[#C6A667] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                Xuất Video Ngắn 9:16 Tự Động (TikTok · Reels · Shorts)
              </h2>
              <p className="text-[11px] text-emerald-100/80 truncate">
                Render trực tiếp trên trình duyệt chuẩn dọc 720×1280 · Miễn phí 100% không cần app dựng phim
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={recording}
            aria-label="Đóng"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: Live 9:16 Preview Canvas */}
          <div className="md:col-span-5 flex flex-col items-center gap-3">
            <div className="w-full max-w-[260px] aspect-[9/16] rounded-2xl overflow-hidden border-2 border-[#C6A667]/50 shadow-xl bg-black relative">
              <canvas ref={canvasRef} width={720} height={1280} className="w-full h-full object-contain block" />
              {recording && (
                <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center gap-2 text-white">
                  <Video className="w-7 h-7 text-[#C6A667] animate-pulse" />
                  <p className="text-xs font-bold">Đang xuất video... {recordProgress}%</p>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewPlaying((v) => !v)}
                disabled={recording}
                className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {previewPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{previewPlaying ? 'Tạm dừng xem' : 'Chạy thử'}</span>
              </button>
              <span className="text-[11px] font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums">
                9:16 · {durationSec}s · 30fps
              </span>
            </div>
          </div>

          {/* Right: Reel Studio Settings */}
          <div className="md:col-span-7 space-y-4 text-xs">
            <label className="block space-y-1">
              <span className="font-bold text-[#202020] dark:text-white">1. Chọn sản phẩm ROAR làm nhân vật chính</span>
              <select
                value={activeProduct ? String(activeProduct.id) : ''}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2.5 font-semibold"
              >
                {products.slice(0, 40).map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name_vi} — {(p.variants?.[0]?.priceVnd || p.price_vnd || 0).toLocaleString('vi-VN')}₫
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1.5">
              <span className="font-bold text-[#202020] dark:text-white">2. Phong cách màu & chuyển động</span>
              <div className="grid grid-cols-2 gap-2">
                {REEL_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplateId(tpl.id)}
                    className={`p-2.5 rounded-xl border text-left font-semibold cursor-pointer transition-colors ${
                      templateId === tpl.id
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'border-[#202020]/12 dark:border-white/15 hover:border-[#00552B]'
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="font-bold text-[#202020] dark:text-white">3. Câu Hook nổi bật trên video</span>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value.slice(0, 90))}
                className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-bold text-[#202020] dark:text-white">4. Mã giảm giá / Mã Đại sứ</span>
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.slice(0, 24))}
                  className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono font-bold uppercase"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[#202020] dark:text-white">5. Thời lượng xuất</span>
                <select
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value) === 8 ? 8 : 6)}
                  className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-semibold"
                >
                  <option value={6}>6 giây (Siêu nhanh TikTok/Story)</option>
                  <option value={8}>8 giây (Reels / Shorts tiêu chuẩn)</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-bold text-[#202020] dark:text-white">6. Nút kêu gọi hành động (CTA cuối màn hình)</span>
              <input
                type="text"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value.slice(0, 42))}
                className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2"
              />
            </label>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={recording || !activeProduct}
                onClick={handleExportVideo}
                className="flex-1 py-3 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                {recording ? <Sparkles className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>
                  {recording ? `Đang ghi hình ${recordProgress}%...` : 'Xuất & Tải Video 9:16 (.webm)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

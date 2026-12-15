import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Play,
  Sparkles,
  Square,
  SplitSquareHorizontal,
  Star,
  Upload,
} from 'lucide-react';
import { resolveMediaUrl } from '../../lib/media';

interface LabProps {
  mode: 'video_studio' | 'before_after';
  products: any[];
  showToast: (msg: string) => void;
}

type VideoAspect = '9:16' | '1:1' | '16:9';
type VideoFilterId = 'none' | 'warm-fnb' | 'golden-hour' | 'cinema-film' | 'crisp-sale' | 'bw-editorial';

const COLOR_FILTERS: Array<{ id: VideoFilterId; label: string; css: string }> = [
  { id: 'none', label: 'Màu gốc tự nhiên', css: 'none' },
  { id: 'warm-fnb', label: 'Ấm áp Rang Mộc (F&B)', css: 'contrast(1.08) saturate(1.24) sepia(0.14) brightness(1.03)' },
  { id: 'golden-hour', label: 'Nắng Chiều Cao Nguyên', css: 'sepia(0.24) saturate(1.3) brightness(1.05) contrast(1.06)' },
  { id: 'cinema-film', label: 'Điện Ảnh Phim Nhựa', css: 'contrast(1.16) saturate(0.92) sepia(0.1) brightness(0.96)' },
  { id: 'crisp-sale', label: 'Nét Căng Chốt Sale', css: 'contrast(1.15) saturate(1.28) brightness(1.04)' },
  { id: 'bw-editorial', label: 'Đen Trắng Nghệ Thuật', css: 'grayscale(1) contrast(1.18) brightness(1.04)' },
];

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1,
  panX = 0,
  panY = 0
) {
  const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
  const dr = dw / Math.max(1, dh);
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  let sx = 0;
  let sy = 0;
  if (ir > dr) {
    sw = img.naturalHeight * dr;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dr;
    sy = (img.naturalHeight - sh) / 2;
  }
  const zw = sw / Math.max(1, zoom);
  const zh = sh / Math.max(1, zoom);
  const zsx = Math.max(0, Math.min(img.naturalWidth - zw, sx + (sw - zw) / 2 + panX * (sw - zw) * 0.5));
  const zsy = Math.max(0, Math.min(img.naturalHeight - zh, sy + (sh - zh) / 2 + panY * (sh - zh) * 0.5));
  ctx.drawImage(img, zsx, zsy, zw, zh, dx, dy, dw, dh);
}

export const SocialFlowVideoAndFeedbackLab: React.FC<LabProps> = ({ mode, products, showToast }) => {
  // ---------- VIDEO STUDIO STATE ----------
  const [selectedProdId, setSelectedProdId] = useState<string>(() => String(products[0]?.id || ''));
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null);
  const [aspect, setAspect] = useState<VideoAspect>('9:16');
  const [colorFilter, setColorFilter] = useState<VideoFilterId>('warm-fnb');
  const [durationSec, setDurationSec] = useState<number>(8);
  const [hookHeadline, setHookHeadline] = useState('MẺ RANG MỘC MỚI TUẦN NÀY');
  const [priceTag, setPriceTag] = useState('CHỈ TỪ 145.000₫');
  const [ctaFooter, setCtaFooter] = useState('ROARCOFFEE.VN · NHẬP MÃ ROAR15 GIẢM 15%');
  const [subtitleText, setSubtitleText] = useState(
    '100% Hạt chín đỏ tuyển chọn Cầu Đất & Đắk Lắk\nRang mộc không tẩm bơ hương liệu — Hậu ngọt sạch\nĐặt ngay mẻ nóng vừa ra lò tuần này tại ROAR COFFEE®'
  );
  const [includeOutro, setIncludeOutro] = useState(true);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string | null>(null);

  const videoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // ---------- BEFORE/AFTER & FEEDBACK STATE ----------
  const [cardMode, setCardMode] = useState<'before_after' | 'feedback'>('before_after');
  const [beforeLabel, setBeforeLabel] = useState('TRƯỚC: CÀ PHÊ TRỘN HƯƠNG LIỆU');
  const [afterLabel, setAfterLabel] = useState('SAU: ROAR RANG MỘC 100%');
  const [beforeNote, setBeforeNote] = useState('Đắng khét, dễ say gắt, không rõ ngày rang');
  const [afterNote, setAfterNote] = useState('Crema dày mịn, thơm chocolate, minh bạch QR từng mẻ');
  const [cardHeadline, setCardHeadline] = useState('CHUYỂN SANG HẠT RANG MỘC — KHÁC BIỆT TỪ NGỤM ĐẦU TIÊN');
  const [beforePhotoUrl, setBeforePhotoUrl] = useState<string | null>(null);
  const [afterPhotoUrl, setAfterPhotoUrl] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('Anh Minh Khôi — Chủ quán Mộc Coffee Q.3');
  const [reviewQuote, setReviewQuote] = useState(
    'Chuyển qua hạt Robusta Honey của ROAR 4 tháng nay, khách khen ly sữa đá béo thơm rõ rệt mà chi phí cốt giảm gần 18%. Giao hàng đúng hẹn, mẻ nào cũng mới!'
  );
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewBadge, setReviewBadge] = useState('ĐÃ XÁC THỰC ĐƠN HÀNG · LÔ RANG TUẦN NÀY');

  const cardCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === selectedProdId) || products[0] || null,
    [products, selectedProdId]
  );

  const activePhotoUrl = useMemo(() => {
    if (customPhotoUrl) return customPhotoUrl;
    const raw = selectedProduct?.image_url || selectedProduct?.images?.[0] || '';
    return raw ? resolveMediaUrl(raw) : '';
  }, [customPhotoUrl, selectedProduct]);

  useEffect(() => {
    if (!selectedProduct) return;
    const p = Number(selectedProduct.price_vnd || selectedProduct.variants?.[0]?.price_vnd || 0);
    if (p > 0) setPriceTag(`CHỈ TỪ ${p.toLocaleString('vi-VN')}₫`);
  }, [selectedProduct?.id]);

  // Load main product image for Video Studio
  useEffect(() => {
    if (!activePhotoUrl) {
      loadedImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImgRef.current = img;
    };
    img.onerror = () => {
      loadedImgRef.current = null;
    };
    img.src = activePhotoUrl;
  }, [activePhotoUrl]);

  const videoDims = useMemo(() => {
    if (aspect === '1:1') return { w: 720, h: 720 };
    if (aspect === '16:9') return { w: 1280, h: 720 };
    return { w: 720, h: 1280 };
  }, [aspect]);

  const drawVideoFrame = (ctx: CanvasRenderingContext2D, progress: number) => {
    const { w, h } = videoDims;
    const filterCss = COLOR_FILTERS.find((f) => f.id === colorFilter)?.css || 'none';
    const lines = subtitleText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    ctx.save();
    ctx.fillStyle = '#09150F';
    ctx.fillRect(0, 0, w, h);

    const outroStart = includeOutro ? 0.82 : 1.01;
    if (progress < outroStart) {
      const sceneP = progress / Math.min(1, outroStart);
      // Background Ken Burns photo
      if (loadedImgRef.current) {
        ctx.save();
        ctx.filter = filterCss;
        const zoom = 1.03 + sceneP * 0.14;
        const panX = Math.sin(sceneP * Math.PI) * 0.35;
        drawCoverImage(ctx, loadedImgRef.current, 0, 0, w, h, zoom, panX, -0.1 * sceneP);
        ctx.restore();
      } else {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#003D25');
        g.addColorStop(1, '#12211A');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      // Contrast scrim top & bottom
      const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.34);
      topGrad.addColorStop(0, 'rgba(5, 14, 10, 0.88)');
      topGrad.addColorStop(1, 'rgba(5, 14, 10, 0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, w, h * 0.34);

      const botGrad = ctx.createLinearGradient(0, h * 0.56, 0, h);
      botGrad.addColorStop(0, 'rgba(5, 14, 10, 0)');
      botGrad.addColorStop(0.55, 'rgba(5, 14, 10, 0.78)');
      botGrad.addColorStop(1, 'rgba(5, 14, 10, 0.94)');
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, h * 0.56, w, h * 0.44);

      // Brand header strip
      ctx.fillStyle = '#C6A667';
      ctx.font = `700 ${Math.round(w * 0.032)}px system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText('ROAR COFFEE® · SPECIALTY ROASTERY', w * 0.06, h * 0.075);

      // Animated Headline slide-in
      const headlineAlpha = Math.min(1, sceneP * 5);
      ctx.save();
      ctx.globalAlpha = headlineAlpha;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(w * 0.062)}px Georgia, serif`;
      const headLines = wrapTextLines(ctx, hookHeadline, w * 0.86);
      headLines.slice(0, 2).forEach((ln, idx) => {
        ctx.fillText(ln, w * 0.06, h * 0.145 + idx * (w * 0.075));
      });
      ctx.restore();

      // Price Tag ribbon
      if (priceTag.trim()) {
        const py = h * 0.27;
        ctx.fillStyle = '#C6A667';
        ctx.beginPath();
        ctx.roundRect(w * 0.06, py, Math.min(w * 0.58, priceTag.length * (w * 0.025) + 40), h * 0.052, 10);
        ctx.fill();
        ctx.fillStyle = '#111111';
        ctx.font = `800 ${Math.round(w * 0.033)}px system-ui, sans-serif`;
        ctx.textBaseline = 'middle';
        ctx.fillText(priceTag, w * 0.06 + 18, py + h * 0.026);
        ctx.textBaseline = 'alphabetic';
      }

      // Active Subtitle line synced to progress
      if (lines.length > 0) {
        const subIdx = Math.min(lines.length - 1, Math.floor(sceneP * lines.length));
        const activeSub = lines[subIdx];
        ctx.font = `700 ${Math.round(w * 0.044)}px system-ui, sans-serif`;
        const wrappedSub = wrapTextLines(ctx, activeSub, w * 0.84);
        const boxH = wrappedSub.length * (w * 0.058) + 34;
        const boxY = h * 0.72 - boxH / 2;

        ctx.fillStyle = 'rgba(0, 61, 37, 0.86)';
        ctx.strokeStyle = 'rgba(198, 166, 103, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(w * 0.06, boxY, w * 0.88, boxH, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FAF8F3';
        ctx.textAlign = 'center';
        wrappedSub.forEach((ln, idx) => {
          ctx.fillText(ln, w / 2, boxY + 34 + idx * (w * 0.056));
        });
      }

      // Footer CTA
      ctx.fillStyle = '#E6C987';
      ctx.font = `700 ${Math.round(w * 0.028)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(ctaFooter, w / 2, h * 0.92);
    } else {
      // Brand Outro Screen
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#003D25');
      g.addColorStop(1, '#071710');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(198, 166, 103, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);

      ctx.fillStyle = '#C6A667';
      ctx.textAlign = 'center';
      ctx.font = `800 ${Math.round(w * 0.09)}px Georgia, serif`;
      ctx.fillText('ROAR COFFEE®', w / 2, h * 0.44);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 ${Math.round(w * 0.036)}px system-ui, sans-serif`;
      ctx.fillText('KHƠI BẢN LĨNH · RANG MỘC ĐẶC SẢN', w / 2, h * 0.51);

      ctx.fillStyle = '#E6C987';
      ctx.font = `700 ${Math.round(w * 0.032)}px system-ui, sans-serif`;
      ctx.fillText(ctaFooter, w / 2, h * 0.62);
    }

    // Bottom progress bar
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, h - 8, w, 8);
    ctx.fillStyle = '#C6A667';
    ctx.fillRect(0, h - 8, w * Math.min(1, progress), 8);
    ctx.restore();
  };

  // Static preview render when not animating
  useEffect(() => {
    if (mode !== 'video_studio' || isPlayingPreview || isRecording) return;
    const canvas = videoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const timer = window.setTimeout(() => drawVideoFrame(ctx, 0.22), 80);
    return () => window.clearTimeout(timer);
  }, [
    mode,
    aspect,
    colorFilter,
    hookHeadline,
    priceTag,
    ctaFooter,
    subtitleText,
    includeOutro,
    activePhotoUrl,
    isPlayingPreview,
    isRecording,
  ]);

  // Live preview loop
  useEffect(() => {
    if (!isPlayingPreview || mode !== 'video_studio') return;
    const canvas = videoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const start = performance.now();
    const totalMs = durationSec * 1000;
    const tick = (now: number) => {
      const p = ((now - start) % totalMs) / totalMs;
      drawVideoFrame(ctx, p);
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [isPlayingPreview, mode, durationSec, aspect, colorFilter, hookHeadline, priceTag, ctaFooter, subtitleText, includeOutro]);

  const handleRecordAndExportVideo = async () => {
    const canvas = videoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      showToast('Trình duyệt này chưa hỗ trợ ghi video MediaRecorder.');
      return;
    }

    setIsPlayingPreview(false);
    setIsRecording(true);
    setRecordProgress(0);
    if (exportedVideoUrl) {
      URL.revokeObjectURL(exportedVideoUrl);
      setExportedVideoUrl(null);
    }

    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      recorder.start();
      const start = performance.now();
      const totalMs = durationSec * 1000;

      await new Promise<void>((resolve) => {
        const step = (now: number) => {
          const elapsed = now - start;
          const p = Math.min(1, elapsed / totalMs);
          drawVideoFrame(ctx, p);
          setRecordProgress(Math.round(p * 100));
          if (p >= 1) {
            resolve();
          } else {
            window.requestAnimationFrame(step);
          }
        };
        window.requestAnimationFrame(step);
      });

      recorder.stop();
      const blob = await donePromise;
      const url = URL.createObjectURL(blob);
      setExportedVideoUrl(url);

      const a = document.createElement('a');
      a.href = url;
      a.download = `roar-video-${aspect.replace(':', 'x')}-${Date.now()}.webm`;
      a.click();
      showToast(`Đã xuất Video ${aspect} (${durationSec}s · 0đ API) thành công!`);
    } catch {
      showToast('Không thể xuất video lúc này, vui lòng thử lại.');
    } finally {
      setIsRecording(false);
      setRecordProgress(0);
    }
  };

  // ---------- BEFORE/AFTER & FEEDBACK CANVAS RENDER ----------
  useEffect(() => {
    if (mode !== 'before_after') return;
    const canvas = cardCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1080;

    const renderCard = (imgBefore?: HTMLImageElement | null, imgAfter?: HTMLImageElement | null) => {
      ctx.save();
      ctx.fillStyle = '#0D1C15';
      ctx.fillRect(0, 0, W, H);

      if (cardMode === 'before_after') {
        // Top header bar
        ctx.fillStyle = '#003D25';
        ctx.fillRect(0, 0, W, 170);
        ctx.fillStyle = '#C6A667';
        ctx.font = '700 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ROAR COFFEE® · SO SÁNH CHẤT LƯỢNG THỰC TẾ', W / 2, 56);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 34px Georgia, serif';
        const hl = wrapTextLines(ctx, cardHeadline, W - 96);
        hl.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, W / 2, 108 + i * 40));

        // Left (Before) & Right (After) Split Panels
        const panelY = 190;
        const panelH = 740;
        const halfW = W / 2 - 12;

        // Left Panel
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(16, panelY, halfW - 12, panelH, 20);
        ctx.clip();
        if (imgBefore) {
          ctx.filter = 'saturate(0.45) contrast(0.92) brightness(0.78)';
          drawCoverImage(ctx, imgBefore, 16, panelY, halfW - 12, panelH);
          ctx.filter = 'none';
        } else {
          ctx.fillStyle = '#2A2522';
          ctx.fillRect(16, panelY, halfW - 12, panelH);
        }
        const gL = ctx.createLinearGradient(0, panelY + panelH * 0.55, 0, panelY + panelH);
        gL.addColorStop(0, 'rgba(0,0,0,0)');
        gL.addColorStop(1, 'rgba(15,10,8,0.92)');
        ctx.fillStyle = gL;
        ctx.fillRect(16, panelY + panelH * 0.55, halfW - 12, panelH * 0.45);
        ctx.restore();

        // Right Panel
        const rightX = W / 2 + 8;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(rightX, panelY, halfW - 12, panelH, 20);
        ctx.clip();
        if (imgAfter) {
          ctx.filter = 'contrast(1.08) saturate(1.22)';
          drawCoverImage(ctx, imgAfter, rightX, panelY, halfW - 12, panelH);
          ctx.filter = 'none';
        } else {
          const gRbg = ctx.createLinearGradient(rightX, panelY, rightX + halfW, panelY + panelH);
          gRbg.addColorStop(0, '#00552B');
          gRbg.addColorStop(1, '#12291E');
          ctx.fillStyle = gRbg;
          ctx.fillRect(rightX, panelY, halfW - 12, panelH);
        }
        const gR = ctx.createLinearGradient(0, panelY + panelH * 0.55, 0, panelY + panelH);
        gR.addColorStop(0, 'rgba(0,0,0,0)');
        gR.addColorStop(1, 'rgba(0,38,22,0.94)');
        ctx.fillStyle = gR;
        ctx.fillRect(rightX, panelY + panelH * 0.55, halfW - 12, panelH * 0.45);
        ctx.restore();

        // Labels & Notes
        ctx.fillStyle = '#FCA5A5';
        ctx.font = '800 22px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(beforeLabel, 38, panelY + panelH - 115);
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '500 22px system-ui, sans-serif';
        wrapTextLines(ctx, beforeNote, halfW - 60)
          .slice(0, 3)
          .forEach((ln, i) => ctx.fillText(ln, 38, panelY + panelH - 76 + i * 30));

        ctx.fillStyle = '#C6A667';
        ctx.font = '800 22px system-ui, sans-serif';
        ctx.fillText(afterLabel, rightX + 22, panelY + panelH - 115);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 22px system-ui, sans-serif';
        wrapTextLines(ctx, afterNote, halfW - 60)
          .slice(0, 3)
          .forEach((ln, i) => ctx.fillText(ln, rightX + 22, panelY + panelH - 76 + i * 30));

        // Center VS circle
        ctx.fillStyle = '#C6A667';
        ctx.beginPath();
        ctx.arc(W / 2, panelY + panelH / 2, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111111';
        ctx.font = '900 28px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('VS', W / 2, panelY + panelH / 2 + 2);
        ctx.textBaseline = 'alphabetic';

        // Footer bar
        ctx.fillStyle = '#C6A667';
        ctx.font = '700 22px system-ui, sans-serif';
        ctx.fillText('ROARCOFFEE.VN · RANG MỘC ĐẶC SẢN TÂY NGUYÊN · ĐẶT MẪU THỬ 99K', W / 2, 1020);
      } else {
        // 5-Star Customer Feedback Card
        const bgGrad = ctx.createLinearGradient(0, 0, W, H);
        bgGrad.addColorStop(0, '#003D25');
        bgGrad.addColorStop(1, '#0B1812');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // Soft product photo backdrop on top half
        if (imgAfter) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(64, 64, W - 128, 420, 28);
          ctx.clip();
          drawCoverImage(ctx, imgAfter, 64, 64, W - 128, 420);
          const sc = ctx.createLinearGradient(0, 260, 0, 484);
          sc.addColorStop(0, 'rgba(0,0,0,0)');
          sc.addColorStop(1, 'rgba(0, 36, 22, 0.85)');
          ctx.fillStyle = sc;
          ctx.fillRect(64, 260, W - 128, 224);
          ctx.restore();
        }

        // Badge line
        ctx.fillStyle = '#C6A667';
        ctx.font = '700 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(reviewBadge, W / 2, 540);

        // Stars
        ctx.fillStyle = '#FBBF24';
        ctx.font = '700 44px system-ui, sans-serif';
        ctx.fillText('★'.repeat(reviewStars) + '☆'.repeat(5 - reviewStars), W / 2, 600);

        // Quote box
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.strokeStyle = 'rgba(198,166,103,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(72, 636, W - 144, 250, 24);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FAF8F3';
        ctx.font = 'italic 600 30px Georgia, serif';
        const qLines = wrapTextLines(ctx, `"${reviewQuote}"`, W - 220);
        qLines.slice(0, 5).forEach((ln, i) => {
          ctx.fillText(ln, W / 2, 696 + i * 42);
        });

        // Customer attribution
        ctx.fillStyle = '#C6A667';
        ctx.font = '800 26px system-ui, sans-serif';
        ctx.fillText(`— ${customerName}`, W / 2, 946);

        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.font = '600 20px system-ui, sans-serif';
        ctx.fillText('ROAR COFFEE® · KHƠI BẢN LĨNH · ROARCOFFEE.VN', W / 2, 1018);
      }

      ctx.restore();
    };

    const srcA = beforePhotoUrl || activePhotoUrl;
    const srcB = afterPhotoUrl || activePhotoUrl;
    let imgA: HTMLImageElement | null = null;
    let imgB: HTMLImageElement | null = null;
    let pending = (srcA ? 1 : 0) + (srcB ? 1 : 0);

    if (pending === 0) {
      renderCard(null, null);
      return;
    }
    const done = () => {
      pending -= 1;
      if (pending <= 0) renderCard(imgA, imgB);
    };
    if (srcA) {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => {
        imgA = i;
        done();
      };
      i.onerror = done;
      i.src = srcA;
    }
    if (srcB) {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => {
        imgB = i;
        done();
      };
      i.onerror = done;
      i.src = srcB;
    }
  }, [
    mode,
    cardMode,
    beforeLabel,
    afterLabel,
    beforeNote,
    afterNote,
    cardHeadline,
    beforePhotoUrl,
    afterPhotoUrl,
    activePhotoUrl,
    customerName,
    reviewQuote,
    reviewStars,
    reviewBadge,
  ]);

  const handleDownloadCardPng = () => {
    const canvas = cardCanvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `roar-${cardMode}-${Date.now()}.png`;
    a.click();
    showToast('Đã xuất ảnh PNG 1080×1080 sắc nét!');
  };

  const handleFileUpload = (file: File | undefined, setter: (url: string) => void) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  if (mode === 'video_studio') {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Internal Video Studio (0đ Phí API · Xuất File .WebM Trực Tiếp)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tạo video ngắn chuyển động Ken Burns kèm phụ đề tự động, nhãn giá & Brand Outro cho TikTok, Reels & Shorts.
              </p>
            </div>
            <Film className="w-5 h-5 text-[#C6A667]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Nạp ảnh từ sản phẩm ROAR</span>
              <select
                value={selectedProdId}
                onChange={(e) => {
                  setSelectedProdId(e.target.value);
                  setCustomPhotoUrl(null);
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                {products.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name_vi}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Hoặc tải ảnh nền riêng</span>
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:border-[#00552B]">
                <Upload className="w-3.5 h-3.5" />
                <span>Chọn ảnh từ máy</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], setCustomPhotoUrl)}
                />
              </label>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tỷ lệ khung hình</span>
              <div className="grid grid-cols-3 gap-1">
                {(['9:16', '1:1', '16:9'] as VideoAspect[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspect(r)}
                    className={`rounded-lg py-1.5 text-xs font-mono font-bold transition ${
                      aspect === r
                        ? 'bg-[#00552B] text-white'
                        : 'bg-slate-100 dark:bg-[#0E1512] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Bộ lọc màu điện ảnh</span>
              <select
                value={colorFilter}
                onChange={(e) => setColorFilter(e.target.value as VideoFilterId)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                {COLOR_FILTERS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Thời lượng (giây)</span>
              <select
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
              >
                <option value={6}>6 giây (Teaser nhanh)</option>
                <option value={8}>8 giây (Reels chuẩn)</option>
                <option value={12}>12 giây (Storytelling)</option>
                <option value={15}>15 giây (TikTok Full)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tiêu đề Hook lớn</span>
              <input
                type="text"
                value={hookHeadline}
                onChange={(e) => setHookHeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Nhãn giá / Ưu đãi</span>
              <input
                type="text"
                value={priceTag}
                onChange={(e) => setPriceTag(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Các câu phụ đề tự động chuyển cảnh (mỗi dòng 1 câu)
            </span>
            <textarea
              rows={3}
              value={subtitleText}
              onChange={(e) => setSubtitleText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <input
              type="text"
              value={ctaFooter}
              onChange={(e) => setCtaFooter(e.target.value)}
              placeholder="Dòng CTA chân video"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includeOutro}
                onChange={(e) => setIncludeOutro(e.target.checked)}
                className="rounded border-slate-300 text-[#00552B]"
              />
              Chèn màn hình kết thương hiệu ROAR Outro
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setIsPlayingPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {isPlayingPreview ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />}
              {isPlayingPreview ? 'Dừng xem thử' : 'Chạy xem thử mượt'}
            </button>
            <button
              type="button"
              disabled={isRecording}
              onClick={handleRecordAndExportVideo}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-4 py-2 text-xs font-bold transition disabled:opacity-50"
            >
              {isRecording ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C6A667]" />
                  Đang ghi Video ({recordProgress}%)...
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-[#C6A667]" />
                  Xuất & Tải Video .WebM ({durationSec}s)
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Canvas Preview */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 flex flex-col items-center gap-3">
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800 dark:text-white">Xem Trước Khung Hình ({aspect})</span>
            <span className="font-mono text-slate-500 tabular-nums">
              {videoDims.w}×{videoDims.h}px
            </span>
          </div>
          <canvas
            ref={videoCanvasRef}
            width={videoDims.w}
            height={videoDims.h}
            className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-black shadow-md ${
              aspect === '9:16' ? 'max-h-[480px] w-auto' : 'w-full h-auto'
            }`}
          />
          {exportedVideoUrl && (
            <a
              href={exportedVideoUrl}
              download={`roar-video-${aspect.replace(':', 'x')}.webm`}
              className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:underline"
            >
              Tải lại file Video vừa xuất (.webm)
            </a>
          )}
        </div>
      </div>
    );
  }

  // ---------- BEFORE/AFTER & FEEDBACK CARD STUDIO ----------
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      <div className="xl:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Studio Ảnh Trước–Sau & Thẻ Feedback 5 Sao (1080×1080)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tạo ảnh đối chiếu thuyết phục hoặc thẻ đánh giá khách hàng chuẩn thẩm mỹ ROAR để đăng Facebook/Instagram/Zalo.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0E1512]">
            <button
              type="button"
              onClick={() => setCardMode('before_after')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                cardMode === 'before_after'
                  ? 'bg-white dark:bg-[#16221D] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <SplitSquareHorizontal className="w-3.5 h-3.5" />
              Trước – Sau
            </button>
            <button
              type="button"
              onClick={() => setCardMode('feedback')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                cardMode === 'feedback'
                  ? 'bg-white dark:bg-[#16221D] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Star className="w-3.5 h-3.5 text-amber-500" />
              Feedback 5 Sao
            </button>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Ảnh sản phẩm ROAR mặc định</span>
          <select
            value={selectedProdId}
            onChange={(e) => setSelectedProdId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            {products.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.name_vi}
              </option>
            ))}
          </select>
        </label>

        {cardMode === 'before_after' ? (
          <div className="space-y-3">
            <input
              type="text"
              value={cardHeadline}
              onChange={(e) => setCardHeadline(e.target.value)}
              placeholder="Tiêu đề chính"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <input
                  type="text"
                  value={beforeLabel}
                  onChange={(e) => setBeforeLabel(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white"
                />
                <textarea
                  rows={2}
                  value={beforeNote}
                  onChange={(e) => setBeforeNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer hover:text-[#00552B]">
                  <ImageIcon className="w-3.5 h-3.5" />
                  Đổi ảnh Trước (Trái)
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFileUpload(e.target.files?.[0], setBeforePhotoUrl)} />
                </label>
              </div>
              <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <input
                  type="text"
                  value={afterLabel}
                  onChange={(e) => setAfterLabel(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white"
                />
                <textarea
                  rows={2}
                  value={afterNote}
                  onChange={(e) => setAfterNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] cursor-pointer">
                  <ImageIcon className="w-3.5 h-3.5" />
                  Đổi ảnh Sau (Phải)
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFileUpload(e.target.files?.[0], setAfterPhotoUrl)} />
                </label>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Tên khách hàng / Chủ quán"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <select
                value={reviewStars}
                onChange={(e) => setReviewStars(Number(e.target.value))}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value={5}>5 Sao ★★★★★</option>
                <option value={4}>4 Sao ★★★★☆</option>
              </select>
            </div>
            <input
              type="text"
              value={reviewBadge}
              onChange={(e) => setReviewBadge(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
            />
            <textarea
              rows={4}
              value={reviewQuote}
              onChange={(e) => setReviewQuote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
        )}

        <button
          type="button"
          onClick={handleDownloadCardPng}
          className="inline-flex items-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-4 py-2.5 text-xs font-bold transition"
        >
          <Download className="w-4 h-4 text-[#C6A667]" />
          Tải Ảnh PNG 1080×1080 Sắc Nét
        </button>
      </div>

      <div className="xl:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 flex flex-col items-center gap-3">
        <div className="w-full flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800 dark:text-white">Xem Trước Ảnh Trực Tiếp</span>
          <span className="font-mono text-slate-500">1080×1080 PNG</span>
        </div>
        <canvas
          ref={cardCanvasRef}
          width={1080}
          height={1080}
          className="w-full max-w-[460px] h-auto rounded-xl border border-slate-200 dark:border-slate-700 shadow-md"
        />
      </div>
    </div>
  );
};

export default SocialFlowVideoAndFeedbackLab;

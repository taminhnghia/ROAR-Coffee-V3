import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Crop,
  Crosshair,
  Download,
  Eye,
  Film,
  Image as ImageIcon,
  Layers,
  Plus,
  QrCode,
  Sparkles,
  SplitSquareHorizontal,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react';
import { resolveMediaUrl } from '../../lib/media';
import { SocialFlowVideoAndFeedbackLab } from './SocialFlowVideoAndFeedbackLab';
import { SocialFlowSalesKitLab } from './SocialFlowSalesKitLab';

interface SocialFlowVisualStudioTabProps {
  products: any[];
  promotions?: any[];
  showToast: (msg: string) => void;
}

type VisualSubTab = 'carousel' | 'watermark' | 'smart_crop' | 'video_studio' | 'before_after' | 'sales_kit';

interface CarouselSlide {
  id: string;
  tag: string;
  headline: string;
  body: string;
  footer: string;
  accentPrice?: string;
}

interface CarouselTheme {
  id: string;
  name: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  textPrimary: string;
  textMuted: string;
  cardBg: string;
}

const CAROUSEL_THEMES: CarouselTheme[] = [
  {
    id: 'roar_forest',
    name: 'ROAR Forest Gold',
    bgStart: '#003D25',
    bgEnd: '#001F13',
    accent: '#C6A667',
    textPrimary: '#FFFFFF',
    textMuted: '#D1FAE5',
    cardBg: 'rgba(255,255,255,0.08)',
  },
  {
    id: 'espresso_noir',
    name: 'Espresso Noir',
    bgStart: '#1C1410',
    bgEnd: '#0B0806',
    accent: '#E2B46D',
    textPrimary: '#FFFBF5',
    textMuted: '#D6C7B8',
    cardBg: 'rgba(226,180,109,0.1)',
  },
  {
    id: 'warm_highland',
    name: 'Highland Cream',
    bgStart: '#FAF5EC',
    bgEnd: '#EFE4D2',
    accent: '#00552B',
    textPrimary: '#1A1A1A',
    textMuted: '#5C5144',
    cardBg: 'rgba(0,85,43,0.07)',
  },
  {
    id: 'sale_bold',
    name: 'Flash Sale Bold',
    bgStart: '#991B1B',
    bgEnd: '#450A0A',
    accent: '#FBBF24',
    textPrimary: '#FFFFFF',
    textMuted: '#FEE2E2',
    cardBg: 'rgba(251,191,36,0.12)',
  },
  {
    id: 'minimal_editorial',
    name: 'Minimal Editorial',
    bgStart: '#FFFFFF',
    bgEnd: '#F1F5F9',
    accent: '#003D25',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    cardBg: 'rgba(15,23,42,0.05)',
  },
];

interface CarouselPresetTemplate {
  id: string;
  label: string;
  themeId: string;
  slides: CarouselSlide[];
}

const CAROUSEL_TEMPLATES: CarouselPresetTemplate[] = [
  {
    id: 'roast_check',
    label: '3 Dấu hiệu Rang Mộc',
    themeId: 'roar_forest',
    slides: [
      {
        id: 't1-1',
        tag: 'ROAR COFFEE® · BÍ QUYẾT CHỌN HẠT',
        headline: '3 Dấu Hiệu Nhận Biết Cà Phê Rang Mộc 100% Tại Nhà',
        body: 'Chỉ mất 15 giây quan sát độ tơi bột và mùi hương để phân biệt cà phê rang mộc nguyên bản với cà phê tẩm bơ cháy.',
        footer: 'Vuốt sang để kiểm tra ly sáng của bạn →',
      },
      {
        id: 't1-2',
        tag: 'DẤU HIỆU 01 · HƯƠNG THƠM',
        headline: 'Thơm Dịu Caramel & Cacao, Không Nồng Gắt',
        body: 'Hạt rang mộc chuẩn xưởng ROAR tỏa hương tự nhiên, không lưu mùi hương liệu hóa học hay dầu cháy trên tay.',
        footer: 'ROARCOFFEE.VN · Xưởng Rang Nguyên Bản',
      },
      {
        id: 't1-3',
        tag: 'DẤU HIỆU 02 · ĐỘ TƠI BỘT',
        headline: 'Bột Khô Tơi Nhẹ, Nở Bông Khi Châm Nước Sôi',
        body: 'Không tẩm bơ đường nên bột rất tơi xốp, nổi đều trên mặt nước khi ủ phin 92°C và tạo lớp crema vàng óng khi pha máy.',
        footer: 'ROARCOFFEE.VN · 100% Hạt Chín Đỏ',
      },
      {
        id: 't1-4',
        tag: 'DẤU HIỆU 03 · HẬU VỊ',
        headline: 'Tỉnh Táo Êm Bụng, Hậu Ngọt Sạch Kéo Dài',
        body: 'Không gắt cổ, không cồn cào tim đập nhanh. Trải nghiệm mẻ rang mới nhất tuần này tại roarcoffee.vn.',
        footer: 'Dùng mã ROAR15 cho đơn rang mới tuần này',
        accentPrice: 'ƯU ĐÃI -15%',
      },
    ],
  },
  {
    id: 'b2b_cost',
    label: 'Giá Vốn B2B Chủ Quán',
    themeId: 'espresso_noir',
    slides: [
      {
        id: 't2-1',
        tag: 'ROAR B2B · GIẢI PHÁP CHỦ QUÁN',
        headline: 'Bóc Tách Giá Vốn 1 Ly Espresso Chuẩn Quán Chỉ 4.500đ',
        body: 'Quán đông khách nhưng cuối tháng vẫn mỏng lợi nhuận? Xem ngay bài toán tối ưu 18g hạt pha máy không hao hụt.',
        footer: 'Vuốt xem bảng định lượng thực tế →',
        accentPrice: 'GIÁ SỈ XƯỞNG',
      },
      {
        id: 't2-2',
        tag: 'BƯỚC 01 · ĐỘ ỔN ĐỊNH MẺ RANG',
        headline: '10 Mẻ Như 1 — Không Đổ Bỏ Shot Đầu Ngày',
        body: 'Xưởng ROAR kiểm soát nhiệt độ theo biểu đồ rang chuẩn, giúp barista chỉnh cỡ xay một lần, chiết xuất ổn định cả tuần.',
        footer: 'ROAR B2B · Hỗ trợ profile rang riêng',
      },
      {
        id: 't2-3',
        tag: 'BƯỚC 02 · TỶ LỆ PHỐI TRỘN VÀNG',
        headline: '70% Fine Robusta + 30% Arabica Cầu Đất',
        body: 'Vừa đủ độ đậm hậu ngọt cho cà phê sữa đá, vừa bung hương thơm nức quán cho Latte & Americano văn phòng.',
        footer: 'Gửi mẫu test miễn phí cho quán mới & quán chuyển nguồn',
      },
      {
        id: 't2-4',
        tag: 'ĐĂNG KÝ MẪU TEST QUÁN',
        headline: 'Nhận Ngay Bộ 3 Gu Hạt Test & Bảng Giá Sỉ',
        body: 'Nhắn tin trực tiếp hoặc gửi yêu cầu tại mục Đối Tác B2B trên roarcoffee.vn — xưởng rang giao mẫu trong 24–48 giờ.',
        footer: 'ROARCOFFEE.VN/B2B · Đồng hành cùng chủ quán Việt',
        accentPrice: 'MẪU TEST FREE',
      },
    ],
  },
  {
    id: 'corp_gift',
    label: 'Quà Tặng Doanh Nghiệp',
    themeId: 'warm_highland',
    slides: [
      {
        id: 't3-1',
        tag: 'ROAR CORPORATE GIFTING',
        headline: 'Quà Tặng Đối Tác Sang Trọng — Dùng Thực Tế Mỗi Sáng',
        body: 'Hộp quà cà phê đặc sản Việt Nam thiết kế xanh rừng ép kim vàng, khắc/in logo doanh nghiệp theo yêu cầu.',
        footer: 'Vuốt xem 3 gói ngân sách linh hoạt →',
      },
      {
        id: 't3-2',
        tag: 'BÊN TRONG HỘP QUÀ',
        headline: 'Hạt Đặc Sản Cầu Đất · Phin Nhôm Khắc Logo · Hạt Dinh Dưỡng',
        body: 'Kết hợp tinh tế giữa Arabica/Robusta rang mới, bộ phin cao cấp và hạt điều/macca Tây Nguyên chuẩn xuất khẩu.',
        footer: 'Chiết khấu doanh nghiệp lên đến 25% theo số lượng',
      },
      {
        id: 't3-3',
        tag: 'CAM KẾT TIẾN ĐỘ B2B',
        headline: 'Xuất Hóa Đơn VAT · Giao Đa Điểm Toàn Quốc',
        body: 'Hỗ trợ thiết kế thiệp chúc mừng riêng, đóng gói chuẩn cao cấp và giao đúng hẹn đến từng văn phòng đối tác.',
        footer: 'Liên hệ ngay ROARCOFFEE.VN để nhận Catalogue Quà Tặng',
        accentPrice: 'IN LOGO RIÊNG',
      },
    ],
  },
  {
    id: 'phin_guide',
    label: 'Công Thức Pha Phin 90s',
    themeId: 'minimal_editorial',
    slides: [
      {
        id: 't4-1',
        tag: 'ROAR BREWING LAB · HƯỚNG DẪN',
        headline: 'Công Thức Pha Phin Đậm Hậu Ngọt Chuẩn Quán Tại Nhà',
        body: 'Chỉ cần chỉnh đúng nhiệt độ nước 92°C và 30 giây ủ nở bột, ly cà phê phin sáng của bạn sẽ thơm gấp đôi.',
        footer: 'Lưu lại ngay để thử sáng mai →',
      },
      {
        id: 't4-2',
        tag: 'TỶ LỆ CHUẨN 1 : 4',
        headline: '25g Cà Phê Rang Mộc · 100ml Nước Sôi 92°C',
        body: 'Rót trước 30ml nước đều mặt bột, đậy nắp ủ đúng 45 giây cho cà phê nở bung khí CO₂ rồi mới châm tiếp 70ml còn lại.',
        footer: 'Tránh dùng nước sôi 100°C làm cháy khét vị ngọt',
      },
      {
        id: 't4-3',
        tag: 'GỢI Ý HẠT PHÙ HỢP',
        headline: 'Chọn Gu Đậm Robusta Honey Hay Gu Thơm Blend Việt',
        body: 'ROAR hỗ trợ xay chuẩn cỡ phin ngay trước khi đóng gói van một chiều để giữ trọn hương thơm đến giọt cuối.',
        footer: 'Đặt ngay tại ROARCOFFEE.VN · Giao nhanh toàn quốc',
      },
    ],
  },
];

type WatermarkPosition = 'bottom-right' | 'top-left' | 'center-diagonal' | 'tile-grid';
type PromoFrameStyle = 'none' | 'roar-heritage' | 'flash-sale' | 'tet-gold';
type ExportAspect = 'original' | '1:1' | '4:5' | '9:16';

interface UploadedPhoto {
  id: string;
  name: string;
  src: string;
}

interface CropPreset {
  id: string;
  platform: string;
  label: string;
  width: number;
  height: number;
  ratioText: string;
}

const CROP_PRESETS: CropPreset[] = [
  { id: 'fb_cover', platform: 'Facebook Page', label: 'Ảnh bìa Cover', width: 820, height: 312, ratioText: '820×312' },
  { id: 'avatar', platform: 'TikTok / IG', label: 'Avatar Thương Hiệu', width: 800, height: 800, ratioText: '800×800' },
  { id: 'yt_thumb', platform: 'YouTube', label: 'Thumbnail Video', width: 1280, height: 720, ratioText: '1280×720' },
  { id: 'ig_feed', platform: 'Shopee / IG', label: 'Ảnh Vuông Feed', width: 1080, height: 1080, ratioText: '1080×1080' },
  { id: 'zalo_oa', platform: 'Zalo OA', label: 'Banner Tin Broadcast', width: 1200, height: 628, ratioText: '1200×628' },
  { id: 'reels_916', platform: 'TikTok / Reels', label: 'Video Dọc 9:16', width: 1080, height: 1920, ratioText: '1080×1920' },
];

function resolveProductPriceVnd(prod: any): number {
  return Number(prod?.price_vnd ?? prod?.price ?? 0) || 0;
}

function resolveProductPhotoSrc(prod: any): string {
  if (!prod) return resolveMediaUrl('product_robusta_house');
  if (typeof prod.image_url === 'string' && prod.image_url.trim()) return prod.image_url;
  return resolveMediaUrl(prod.image_key || 'product_robusta_house');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 8
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) break;
    } else {
      line = testLine;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function triggerCanvasDownload(canvas: HTMLCanvasElement, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png', 0.96);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export const SocialFlowVisualStudioTab: React.FC<SocialFlowVisualStudioTabProps> = ({
  products,
  promotions = [],
  showToast,
}) => {
  const [subTab, setSubTab] = useState<VisualSubTab>('carousel');

  // ==================== 1. CAROUSEL STUDIO STATE ====================
  const [slides, setSlides] = useState<CarouselSlide[]>(CAROUSEL_TEMPLATES[0].slides);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [carouselThemeId, setCarouselThemeId] = useState<string>('roar_forest');
  const [carouselRatio, setCarouselRatio] = useState<'4:5' | '1:1'>('4:5');
  const [brandHandle, setBrandHandle] = useState('@roarcoffee.vn · ROAR COFFEE®');
  const [selectedCarouselProductId, setSelectedCarouselProductId] = useState('');
  const [carouselBgPhoto, setCarouselBgPhoto] = useState<string | null>(null);
  const [showProductInset, setShowProductInset] = useState<boolean>(true);
  const carouselCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeTheme = CAROUSEL_THEMES.find((t) => t.id === carouselThemeId) || CAROUSEL_THEMES[0];
  const activeSlide = slides[activeSlideIdx] || slides[0];

  const renderCarouselToCanvas = async (
    canvas: HTMLCanvasElement,
    slide: CarouselSlide,
    idx: number,
    total: number
  ) => {
    const width = 1080;
    const height = carouselRatio === '4:5' ? 1350 : 1080;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, activeTheme.bgStart);
    grad.addColorStop(1, activeTheme.bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Optional uploaded or product background image
    let loadedPhoto: HTMLImageElement | null = null;
    if (carouselBgPhoto) {
      try {
        loadedPhoto = await loadHtmlImage(carouselBgPhoto);
        const scale = Math.max(width / loadedPhoto.width, height / loadedPhoto.height);
        const drawW = loadedPhoto.width * scale;
        const drawH = loadedPhoto.height * scale;
        ctx.save();
        ctx.globalAlpha = showProductInset ? 0.12 : 0.22;
        ctx.drawImage(loadedPhoto, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
        ctx.restore();
      } catch {
        loadedPhoto = null;
      }
    }

    // Heritage frame border
    ctx.strokeStyle = activeTheme.accent;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 3;
    ctx.strokeRect(46, 46, width - 92, height - 92);
    ctx.globalAlpha = 1;

    // Top bar: brand handle & slide indicator
    ctx.fillStyle = activeTheme.accent;
    ctx.font = 'bold 25px system-ui, -apple-system, sans-serif';
    ctx.fillText(brandHandle.toUpperCase(), 92, 118);

    const counterText = `${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    const counterWidth = ctx.measureText(counterText).width;
    ctx.fillStyle = activeTheme.textMuted;
    ctx.font = 'bold 25px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(counterText, width - 92 - counterWidth, 118);

    // Tag pill
    const tagY = carouselRatio === '4:5' ? 235 : 200;
    ctx.font = 'bold 23px system-ui, -apple-system, sans-serif';
    const tagBoxW = Math.min(width - 184, ctx.measureText(slide.tag.toUpperCase()).width + 54);
    ctx.fillStyle = activeTheme.cardBg;
    ctx.beginPath();
    ctx.roundRect(92, tagY - 36, tagBoxW, 52, 12);
    ctx.fill();

    ctx.fillStyle = activeTheme.accent;
    ctx.fillText(slide.tag.toUpperCase(), 118, tagY);

    // Optional accent price/offer ribbon top-right below header
    if (slide.accentPrice?.trim()) {
      ctx.font = '800 24px system-ui, -apple-system, sans-serif';
      const pw = Math.min(300, ctx.measureText(slide.accentPrice.trim()).width + 44);
      ctx.fillStyle = activeTheme.accent;
      ctx.beginPath();
      ctx.roundRect(width - 92 - pw, tagY - 36, pw, 52, 12);
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.textAlign = 'center';
      ctx.fillText(slide.accentPrice.trim(), width - 92 - pw / 2, tagY);
      ctx.textAlign = 'left';
    }

    // Headline
    ctx.fillStyle = activeTheme.textPrimary;
    ctx.font = '800 62px Georgia, serif';
    const afterHeadY = wrapCanvasText(ctx, slide.headline, 92, tagY + 108, width - 184, 78, 4);

    // Accent divider
    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(92, afterHeadY + 10, 130, 6);

    // Body copy (narrower if product inset photo is displayed on bottom-right)
    const hasInset = Boolean(loadedPhoto && showProductInset);
    const bodyMaxW = hasInset ? width - 470 : width - 184;
    ctx.fillStyle = activeTheme.textMuted;
    ctx.font = '500 34px system-ui, -apple-system, sans-serif';
    wrapCanvasText(ctx, slide.body, 92, afterHeadY + 86, bodyMaxW, 52, 6);

    // Crisp framed Product Photo Inset (bottom-right)
    if (hasInset && loadedPhoto) {
      const boxSize = carouselRatio === '4:5' ? 310 : 250;
      const boxX = width - 92 - boxSize;
      const boxY = height - 165 - boxSize;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxSize, boxSize, 24);
      ctx.clip();
      const s = Math.max(boxSize / loadedPhoto.width, boxSize / loadedPhoto.height);
      const dw = loadedPhoto.width * s;
      const dh = loadedPhoto.height * s;
      ctx.drawImage(loadedPhoto, boxX + (boxSize - dw) / 2, boxY + (boxSize - dh) / 2, dw, dh);
      ctx.restore();

      ctx.strokeStyle = activeTheme.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxSize, boxSize, 24);
      ctx.stroke();
    }

    // Bottom footer bar & pagination dots
    const footerY = height - 102;
    ctx.fillStyle = activeTheme.textPrimary;
    ctx.font = '600 25px system-ui, -apple-system, sans-serif';
    ctx.fillText(slide.footer, 92, footerY);

    const dotSpacing = 22;
    const startDotsX = width - 92 - (total - 1) * dotSpacing;
    for (let d = 0; d < total; d += 1) {
      ctx.beginPath();
      ctx.arc(startDotsX + d * dotSpacing, footerY - 8, d === idx ? 8 : 5, 0, Math.PI * 2);
      ctx.fillStyle = d === idx ? activeTheme.accent : activeTheme.textMuted;
      ctx.globalAlpha = d === idx ? 1 : 0.4;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  useEffect(() => {
    if (subTab === 'carousel' && carouselCanvasRef.current && activeSlide) {
      void renderCarouselToCanvas(carouselCanvasRef.current, activeSlide, activeSlideIdx, slides.length);
    }
  }, [
    subTab,
    activeSlide,
    activeSlideIdx,
    slides.length,
    carouselThemeId,
    carouselRatio,
    brandHandle,
    carouselBgPhoto,
    showProductInset,
  ]);

  const handleApplyCarouselTemplate = (tpl: CarouselPresetTemplate) => {
    setSlides(tpl.slides.map((s) => ({ ...s, id: `${s.id}-${Date.now()}` })));
    setCarouselThemeId(tpl.themeId);
    setActiveSlideIdx(0);
    showToast(`Đã nạp mẫu Carousel "${tpl.label}" (${tpl.slides.length} slide)!`);
  };

  const handleAutoFillCarouselFromProduct = (productId: string) => {
    setSelectedCarouselProductId(productId);
    const prod = products.find((p) => String(p.id) === productId);
    if (!prod) return;
    const priceVnd = resolveProductPriceVnd(prod);
    const priceText = priceVnd > 0 ? `${priceVnd.toLocaleString('vi-VN')}₫` : 'Giá xưởng ưu đãi';
    const photoSrc = resolveProductPhotoSrc(prod);

    const generated: CarouselSlide[] = [
      {
        id: `sl-p1-${Date.now()}`,
        tag: `ROAR COFFEE® · ${prod.coffee_type || prod.category || 'SPECIALTY'}`,
        headline: prod.name_vi || prod.name_en || 'Hạt Cà Phê Nguyên Bản',
        body:
          prod.subtitle_vi ||
          prod.description_vi?.slice(0, 155) ||
          'Rang mộc từng mẻ nhỏ mỗi tuần tại xưởng ROAR COFFEE® Việt Nam, không tẩm bơ, không hương liệu.',
        footer: `Giá niêm yết ${priceText} · Vuốt xem hương vị →`,
        accentPrice: priceVnd > 0 ? priceText : undefined,
      },
      {
        id: `sl-p2-${Date.now()}`,
        tag: 'HỒ SƠ HƯƠNG VỊ & VÙNG TRỒNG',
        headline: prod.origin_region || 'Vùng Nguyên Liệu Tuyển Chọn Việt Nam',
        body: `Hương vị nổi bật: ${prod.tasting_notes_vi || 'Caramel, cacao đen, hậu ngọt kéo dài'}. ${prod.roast_profile_vi ? `Mức rang: ${prod.roast_profile_vi}.` : 'Rang mới mỗi tuần, đóng túi van 1 chiều chuẩn specialty.'}`,
        footer: '100% Hạt chín đỏ · Minh bạch nguồn gốc',
      },
      {
        id: `sl-p3-${Date.now()}`,
        tag: 'GỢI Ý PHA CHẾ CHUẨN GU',
        headline: 'Pha Phin Đậm Đà Hay Pha Máy Crema Dày',
        body: 'Đội ngũ thợ rang ROAR hỗ trợ xay đúng cỡ cho Phin truyền thống, Espresso, Pour-Over hoặc Cold Brew ngay trước khi đóng gói.',
        footer: 'Giao nhanh toàn quốc · Có giá sỉ cho quán B2B',
      },
      {
        id: `sl-p4-${Date.now()}`,
        tag: 'ĐẶT MẺ RANG MỚI TUẦN NÀY',
        headline: `Trải Nghiệm ${prod.name_vi || 'ROAR COFFEE®'}`,
        body: `Đặt trực tiếp tại roarcoffee.vn để nhận mẻ rang mới xuất xưởng cùng ưu đãi thành viên ROAR Loyalty.`,
        footer: 'ROARCOFFEE.VN · Khơi Bản Lĩnh Việt',
        accentPrice: priceVnd > 0 ? priceText : 'ĐẶT NGAY',
      },
    ];
    setSlides(generated);
    setActiveSlideIdx(0);
    setCarouselBgPhoto(photoSrc);
    setShowProductInset(true);
    showToast(`Đã dựng Carousel 4 slide kèm ảnh thật & giá ${priceText} từ "${prod.name_vi}"!`);
  };

  const moveSlide = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= slides.length) return;
    setSlides((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setActiveSlideIdx(target);
  };

  const duplicateActiveSlide = () => {
    if (!activeSlide) return;
    const copy: CarouselSlide = { ...activeSlide, id: `sl-copy-${Date.now()}` };
    setSlides((prev) => {
      const next = [...prev];
      next.splice(activeSlideIdx + 1, 0, copy);
      return next;
    });
    setActiveSlideIdx(activeSlideIdx + 1);
    showToast('Đã nhân bản slide hiện tại.');
  };

  const handleDownloadAllSlides = async () => {
    const offscreen = document.createElement('canvas');
    for (let i = 0; i < slides.length; i += 1) {
      await renderCarouselToCanvas(offscreen, slides[i], i, slides.length);
      triggerCanvasDownload(offscreen, `roar-carousel-slide-${i + 1}-${carouselRatio.replace(':', 'x')}.png`);
      await new Promise((r) => setTimeout(r, 180));
    }
    showToast(`Đã tải xuống trọn bộ ${slides.length} ảnh Carousel PNG!`);
  };

  // ==================== 2. BATCH WATERMARK & FRAME STATE ====================
  const [wmPhotos, setWmPhotos] = useState<UploadedPhoto[]>([]);
  const [activeWmPhotoId, setActiveWmPhotoId] = useState<string>('');
  const [wmBrandText, setWmBrandText] = useState('ROAR COFFEE® · ROARCOFFEE.VN');
  const [wmPosition, setWmPosition] = useState<WatermarkPosition>('bottom-right');
  const [wmOpacity, setWmOpacity] = useState(0.78);
  const [wmFrame, setWmFrame] = useState<PromoFrameStyle>('roar-heritage');
  const [wmRibbon, setWmRibbon] = useState('RANG MỘC MỚI MỖI TUẦN');
  const [wmPriceBadge, setWmPriceBadge] = useState('CHỈ TỪ 145.000₫');
  const [wmRatio, setWmRatio] = useState<ExportAspect>('1:1');
  const [wmCompareOriginal, setWmCompareOriginal] = useState(false);
  const [wmDragActive, setWmDragActive] = useState(false);
  const wmCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeWmPhoto = wmPhotos.find((p) => p.id === activeWmPhotoId) || wmPhotos[0] || null;

  const renderWatermarkToCanvas = async (canvas: HTMLCanvasElement, photo: UploadedPhoto) => {
    const img = await loadHtmlImage(photo.src);
    let outW = 1080;
    let outH = 1080;
    if (wmRatio === 'original') {
      outW = Math.min(1600, Math.max(800, img.naturalWidth || 1080));
      outH = Math.round((outW * (img.naturalHeight || 1080)) / (img.naturalWidth || 1080));
    } else if (wmRatio === '4:5') {
      outW = 1080;
      outH = 1350;
    } else if (wmRatio === '9:16') {
      outW = 1080;
      outH = 1920;
    }

    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = Math.max(outW / img.width, outH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, (outW - dw) / 2, (outH - dh) / 2, dw, dh);

    if (wmFrame === 'roar-heritage') {
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = Math.max(12, outW * 0.014);
      ctx.strokeRect(24, 24, outW - 48, outH - 48);
      ctx.fillStyle = 'rgba(0, 61, 37, 0.94)';
      ctx.fillRect(0, outH - 110, outW, 110);
      ctx.fillStyle = '#C6A667';
      ctx.font = `bold ${Math.round(outW * 0.031)}px system-ui, sans-serif`;
      ctx.fillText(wmRibbon || 'ROAR COFFEE® SPECIALTY', 48, outH - 44);
    } else if (wmFrame === 'flash-sale') {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = Math.max(16, outW * 0.019);
      ctx.strokeRect(8, 8, outW - 16, outH - 16);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(0, outH - 118, outW, 118);
      ctx.fillStyle = '#FEF08A';
      ctx.font = `900 ${Math.round(outW * 0.034)}px system-ui, sans-serif`;
      ctx.fillText(wmRibbon || 'FLASH SALE ROAR COFFEE®', 44, outH - 46);
    } else if (wmFrame === 'tet-gold') {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = Math.max(14, outW * 0.017);
      ctx.strokeRect(18, 18, outW - 36, outH - 36);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.94)';
      ctx.fillRect(0, outH - 115, outW, 115);
      ctx.fillStyle = '#FDE68A';
      ctx.font = `bold ${Math.round(outW * 0.032)}px Georgia, serif`;
      ctx.fillText(wmRibbon || 'QUÀ TẶNG THƯỢNG HẠNG ROAR', 48, outH - 46);
    }

    if (wmPriceBadge.trim()) {
      const badgeW = Math.min(outW * 0.44, 390);
      const badgeH = 74;
      ctx.fillStyle = wmFrame === 'flash-sale' ? '#FACC15' : '#003D25';
      ctx.beginPath();
      ctx.roundRect(outW - badgeW - 36, 36, badgeW, badgeH, 16);
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = wmFrame === 'flash-sale' ? '#7F1D1D' : '#FFFFFF';
      ctx.font = `800 ${Math.round(outW * 0.027)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(wmPriceBadge.trim(), outW - badgeW / 2 - 36, 83);
      ctx.textAlign = 'left';
    }

    if (wmBrandText.trim()) {
      ctx.save();
      ctx.globalAlpha = wmOpacity;
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 8;
      const fontSize = Math.round(outW * 0.027);
      ctx.font = `800 ${fontSize}px system-ui, sans-serif`;

      if (wmPosition === 'bottom-right') {
        const tw = ctx.measureText(wmBrandText).width;
        ctx.fillText(wmBrandText, outW - tw - 44, outH - 44);
      } else if (wmPosition === 'top-left') {
        ctx.fillText(wmBrandText, 44, 78);
      } else if (wmPosition === 'center-diagonal') {
        ctx.translate(outW / 2, outH / 2);
        ctx.rotate(-Math.PI / 6);
        ctx.textAlign = 'center';
        ctx.font = `900 ${Math.round(outW * 0.044)}px system-ui, sans-serif`;
        ctx.fillText(wmBrandText, 0, 0);
      } else if (wmPosition === 'tile-grid') {
        ctx.rotate(-Math.PI / 8);
        ctx.font = `700 ${Math.round(outW * 0.024)}px system-ui, sans-serif`;
        for (let gx = -outW; gx < outW * 1.5; gx += 420) {
          for (let gy = -outH; gy < outH * 1.5; gy += 220) {
            ctx.fillText(wmBrandText, gx, gy);
          }
        }
      }
      ctx.restore();
    }
  };

  useEffect(() => {
    if (subTab === 'watermark' && wmCanvasRef.current && activeWmPhoto && !wmCompareOriginal) {
      renderWatermarkToCanvas(wmCanvasRef.current, activeWmPhoto).catch(() => {});
    }
  }, [
    subTab,
    activeWmPhoto,
    wmBrandText,
    wmPosition,
    wmOpacity,
    wmFrame,
    wmRibbon,
    wmPriceBadge,
    wmRatio,
    wmCompareOriginal,
  ]);

  const handleUploadWmPhotos = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const id = `wm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          setWmPhotos((prev) => {
            const next = [...prev, { id, name: file.name, src: reader.result as string }];
            if (!activeWmPhotoId) setActiveWmPhotoId(id);
            return next;
          });
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAddRoarProductPhoto = (prod: any) => {
    const photoSrc = resolveProductPhotoSrc(prod);
    const id = `prod-${prod.id}-${Date.now()}`;
    setWmPhotos((prev) => [...prev, { id, name: prod.name_vi || 'ROAR Product', src: photoSrc }]);
    setActiveWmPhotoId(id);
    const priceVnd = resolveProductPriceVnd(prod);
    if (priceVnd > 0) {
      setWmPriceBadge(`${priceVnd.toLocaleString('vi-VN')}₫`);
    }
    showToast(`Đã nạp ảnh thật "${prod.name_vi}" vào Batch Watermark Studio.`);
  };

  const handleDownloadAllWatermarked = async () => {
    if (wmPhotos.length === 0) return;
    const offscreen = document.createElement('canvas');
    let exported = 0;
    for (let i = 0; i < wmPhotos.length; i += 1) {
      try {
        await renderWatermarkToCanvas(offscreen, wmPhotos[i]);
        triggerCanvasDownload(offscreen, `roar-wm-${i + 1}-${wmPhotos[i].name.replace(/\.[^.]+$/, '')}.png`);
        exported += 1;
        await new Promise((r) => setTimeout(r, 180));
      } catch {
        // skip
      }
    }
    showToast(`Đã xuất ${exported}/${wmPhotos.length} ảnh đóng dấu thương hiệu ROAR!`);
  };

  // ==================== 3. MULTI-PLATFORM SMART CROP STATE ====================
  const [cropSourcePhoto, setCropSourcePhoto] = useState<string | null>(() =>
    products[0] ? resolveProductPhotoSrc(products[0]) : resolveMediaUrl('product_robusta_house')
  );
  const [cropFocalX, setCropFocalX] = useState(50);
  const [cropFocalY, setCropFocalY] = useState(50);
  const [cropZoom, setCropZoom] = useState(1.0);
  const [cropShowBadge, setCropShowBadge] = useState(true);
  const focalStageRef = useRef<HTMLDivElement | null>(null);

  const updateFocalFromPointer = (clientX: number, clientY: number) => {
    const el = focalStageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.max(0, Math.min(100, Math.round(((clientY - rect.top) / rect.height) * 100)));
    setCropFocalX(xPct);
    setCropFocalY(yPct);
  };

  const exportSingleCrop = async (preset: CropPreset) => {
    if (!cropSourcePhoto) {
      showToast('Vui lòng chọn hoặc tải 1 ảnh gốc trước khi xuất!');
      return;
    }
    try {
      const img = await loadHtmlImage(cropSourcePhoto);
      const canvas = document.createElement('canvas');
      canvas.width = preset.width;
      canvas.height = preset.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const baseScale = Math.max(preset.width / img.width, preset.height / img.height);
      const scale = baseScale * cropZoom;
      const drawW = img.width * scale;
      const drawH = img.height * scale;

      const maxOffsetX = Math.max(0, drawW - preset.width);
      const maxOffsetY = Math.max(0, drawH - preset.height);
      const offsetX = -(maxOffsetX * (cropFocalX / 100));
      const offsetY = -(maxOffsetY * (cropFocalY / 100));

      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

      if (cropShowBadge) {
        const badgeH = Math.max(36, Math.round(preset.height * 0.072));
        const fontSize = Math.max(15, Math.round(badgeH * 0.44));
        ctx.fillStyle = 'rgba(0, 61, 37, 0.9)';
        ctx.beginPath();
        ctx.roundRect(22, preset.height - badgeH - 22, Math.min(preset.width - 44, fontSize * 12), badgeH, 10);
        ctx.fill();
        ctx.fillStyle = '#C6A667';
        ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
        ctx.fillText('ROAR COFFEE® · VN', 38, preset.height - 22 - badgeH * 0.34);
      }

      triggerCanvasDownload(canvas, `roar-${preset.id}-${preset.width}x${preset.height}.png`);
      showToast(`Đã xuất ảnh ${preset.platform} (${preset.ratioText})!`);
    } catch {
      showToast('Ảnh ngoài bị giới hạn CORS — hãy tải ảnh từ máy tính hoặc chọn sản phẩm ROAR để xuất PNG.');
    }
  };

  const exportAllCrops = async () => {
    if (!cropSourcePhoto) {
      showToast('Vui lòng tải ảnh gốc trước!');
      return;
    }
    for (const preset of CROP_PRESETS) {
      await exportSingleCrop(preset);
      await new Promise((r) => setTimeout(r, 180));
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('carousel')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
              subTab === 'carousel'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4 text-[#C6A667]" />
            Carousel Studio (4:5 · 1:1)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('watermark')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
              subTab === 'watermark'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Stamp className="w-4 h-4 text-[#C6A667]" />
            Batch Watermark & Khung Sale
          </button>
          <button
            type="button"
            onClick={() => setSubTab('smart_crop')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
              subTab === 'smart_crop'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Crop className="w-4 h-4 text-[#C6A667]" />
            Smart Crop 6 Tỷ Lệ Đa Kênh
          </button>
          <button
            type="button"
            onClick={() => setSubTab('video_studio')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
              subTab === 'video_studio'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Film className="w-4 h-4 text-[#C6A667]" />
            Video Studio (0đ API · WebM)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('before_after')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
              subTab === 'before_after'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <SplitSquareHorizontal className="w-4 h-4 text-[#C6A667]" />
            Trước–Sau & Feedback 5★
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sales_kit')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
              subTab === 'sales_kit'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <QrCode className="w-4 h-4 text-[#C6A667]" />
            Bảng Giá, QR & vCard
          </button>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Đồng bộ {products.length} ảnh thật sản phẩm ROAR · Xuất PNG 1080p trực tiếp
        </span>
      </div>

      {/* ==================== SUBTAB 1: CAROUSEL STUDIO ==================== */}
      {subTab === 'carousel' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Thiết Kế Bộ Ảnh Trượt Carousel Chuẩn ROAR COFFEE®
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Chọn mẫu kịch bản có sẵn hoặc nạp trực tiếp ảnh & giá thật từ sản phẩm ROAR.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['4:5', '1:1'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setCarouselRatio(r)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                        carouselRatio === r
                          ? 'bg-[#003D25] text-[#C6A667] border-[#003D25]'
                          : 'bg-white dark:bg-[#0E1512] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 One-Click ROAR Campaign Templates */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Mẫu Carousel nhanh 1 chạm
                </div>
                <div className="flex flex-wrap gap-2">
                  {CAROUSEL_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleApplyCarouselTemplate(tpl)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] hover:border-[#00552B] dark:hover:border-[#C6A667] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 transition"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Product Fill + Brand Handle */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tự động điền từ sản phẩm ROAR
                  </label>
                  <select
                    value={selectedCarouselProductId}
                    onChange={(e) => handleAutoFillCarouselFromProduct(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">-- Chọn sản phẩm (tự nạp ảnh & giá thật) --</option>
                    {products.map((p) => {
                      const pv = resolveProductPriceVnd(p);
                      return (
                        <option key={p.id} value={String(p.id)}>
                          {p.name_vi || p.name_en} {pv > 0 ? `(${pv.toLocaleString('vi-VN')}₫)` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Chữ ký thương hiệu đầu slide
                  </label>
                  <input
                    value={brandHandle}
                    onChange={(e) => setBrandHandle(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Theme Swatches & Photo inset toggle */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Bảng màu chủ đạo</span>
                  {carouselBgPhoto && (
                    <div className="flex items-center gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 cursor-pointer font-medium">
                        <input
                          type="checkbox"
                          checked={showProductInset}
                          onChange={(e) => setShowProductInset(e.target.checked)}
                          className="accent-[#00552B]"
                        />
                        Hiện khung ảnh góc phải
                      </label>
                      <button
                        type="button"
                        onClick={() => setCarouselBgPhoto(null)}
                        className="text-rose-600 hover:underline font-semibold"
                      >
                        Gỡ ảnh
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {CAROUSEL_THEMES.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setCarouselThemeId(theme.id)}
                      className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                        carouselThemeId === theme.id
                          ? 'border-[#C6A667] ring-2 ring-[#C6A667]/30 bg-slate-50 dark:bg-[#0E1512] text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ background: `linear-gradient(135deg, ${theme.bgStart}, ${theme.accent})` }}
                      />
                      {theme.name}
                    </button>
                  ))}
                  <label className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#00552B] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Tải ảnh riêng
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => typeof r.result === 'string' && setCarouselBgPhoto(r.result);
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Slide Strip + Reorder & Duplicate Controls */}
              <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                {slides.map((sl, idx) => (
                  <button
                    key={sl.id}
                    type="button"
                    onClick={() => setActiveSlideIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums transition ${
                      idx === activeSlideIdx
                        ? 'bg-[#00552B] text-white'
                        : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Slide {idx + 1}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const next: CarouselSlide = {
                      id: `sl-${Date.now()}`,
                      tag: `ĐIỂM NỔI BẬT 0${slides.length + 1}`,
                      headline: 'Tiêu đề ngắn gọn, đánh trúng nỗi đau khách hàng',
                      body: 'Nội dung súc tích 2–3 dòng để người xem đọc mượt trên điện thoại.',
                      footer: 'ROARCOFFEE.VN · Đặt ngay hôm nay',
                    };
                    setSlides((prev) => [...prev, next]);
                    setActiveSlideIdx(slides.length);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border border-dashed border-[#00552B] text-[#00552B] dark:text-[#C6A667] dark:border-[#C6A667]"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm
                </button>

                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    disabled={activeSlideIdx === 0}
                    onClick={() => moveSlide(activeSlideIdx, -1)}
                    title="Chuyển slide lên trước"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 hover:border-[#00552B]"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={activeSlideIdx >= slides.length - 1}
                    onClick={() => moveSlide(activeSlideIdx, 1)}
                    title="Chuyển slide xuống sau"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 hover:border-[#00552B]"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={duplicateActiveSlide}
                    title="Nhân bản slide này"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#00552B]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {slides.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlides((prev) => prev.filter((_, i) => i !== activeSlideIdx));
                        setActiveSlideIdx((i) => Math.max(0, i - 1));
                      }}
                      title="Xóa slide này"
                      className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Active Slide Editor */}
              {activeSlide && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Nhãn chuyên mục (Tag)
                      </label>
                      <input
                        value={activeSlide.tag}
                        onChange={(e) =>
                          setSlides((prev) =>
                            prev.map((s, i) => (i === activeSlideIdx ? { ...s, tag: e.target.value } : s))
                          )
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Tem giá / Ưu đãi (tùy chọn)
                      </label>
                      <input
                        value={activeSlide.accentPrice || ''}
                        placeholder="VD: 145.000₫ hoặc -15%"
                        onChange={(e) =>
                          setSlides((prev) =>
                            prev.map((s, i) => (i === activeSlideIdx ? { ...s, accentPrice: e.target.value } : s))
                          )
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Tiêu đề lớn (Headline)
                    </label>
                    <input
                      value={activeSlide.headline}
                      onChange={(e) =>
                        setSlides((prev) =>
                          prev.map((s, i) => (i === activeSlideIdx ? { ...s, headline: e.target.value } : s))
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-sm font-semibold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Nội dung diễn giải
                    </label>
                    <textarea
                      rows={3}
                      value={activeSlide.body}
                      onChange={(e) =>
                        setSlides((prev) =>
                          prev.map((s, i) => (i === activeSlideIdx ? { ...s, body: e.target.value } : s))
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Dòng chân trang (Footer CTA)
                    </label>
                    <input
                      value={activeSlide.footer}
                      onChange={(e) =>
                        setSlides((prev) =>
                          prev.map((s, i) => (i === activeSlideIdx ? { ...s, footer: e.target.value } : s))
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Live Canvas Preview Right */}
          <div className="xl:col-span-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4 sticky top-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  Slide {activeSlideIdx + 1}/{slides.length} · Tỷ lệ {carouselRatio}
                </span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {carouselRatio === '4:5' ? '1080×1350px' : '1080×1080px'}
                </span>
              </div>
              <div className="rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center p-2">
                <canvas ref={carouselCanvasRef} className="w-full max-w-[380px] h-auto rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!carouselCanvasRef.current) return;
                    triggerCanvasDownload(
                      carouselCanvasRef.current,
                      `roar-carousel-slide-${activeSlideIdx + 1}.png`
                    );
                    showToast(`Đã tải Slide ${activeSlideIdx + 1} PNG!`);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#0E1512] dark:hover:bg-slate-800 text-slate-900 dark:text-white py-2.5 px-3 text-xs font-bold transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải Slide Này
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAllSlides}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white py-2.5 px-3 text-xs font-bold transition"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                  Tải Trọn Bộ ({slides.length} PNG)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUBTAB 2: BATCH WATERMARK & FRAME ==================== */}
      {subTab === 'watermark' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Đóng Dấu Bản Quyền & Khung Khuyến Mãi Hàng Loạt
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kéo thả nhiều ảnh từ máy tính hoặc chọn trực tiếp ảnh sản phẩm ROAR để áp cùng lúc khung thương hiệu & tem giá.
                </p>
              </div>

              {/* Drag and Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setWmDragActive(true);
                }}
                onDragLeave={() => setWmDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setWmDragActive(false);
                  handleUploadWmPhotos(e.dataTransfer.files);
                }}
                className={`rounded-xl border-2 border-dashed p-5 text-center transition ${
                  wmDragActive
                    ? 'border-[#00552B] bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-[#0E1512]'
                }`}
              >
                <Upload className="w-6 h-6 text-[#00552B] dark:text-[#C6A667] mx-auto mb-2" />
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Kéo thả nhiều ảnh vào đây hoặc{' '}
                  <label className="text-[#00552B] dark:text-[#C6A667] underline cursor-pointer">
                    chọn từ máy tính
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handleUploadWmPhotos(e.target.files)}
                    />
                  </label>
                </div>
              </div>

              {/* Quick pick from ROAR catalog (real bundled photos!) */}
              {products.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    Nạp nhanh ảnh thật từ danh mục ROAR ({products.length} sản phẩm)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {products.slice(0, 8).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleAddRoarProductPhoto(p)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] hover:border-[#00552B] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition"
                      >
                        <img
                          src={resolveProductPhotoSrc(p)}
                          alt={p.name_vi}
                          className="w-4 h-4 rounded object-cover"
                        />
                        <span className="max-w-[160px] truncate">{p.name_vi || p.name_en}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Queue Strip */}
              {wmPhotos.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  {wmPhotos.map((ph) => (
                    <div
                      key={ph.id}
                      onClick={() => setActiveWmPhotoId(ph.id)}
                      className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 cursor-pointer transition ${
                        activeWmPhoto?.id === ph.id
                          ? 'border-[#C6A667]'
                          : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img src={ph.src} alt={ph.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setWmPhotos((prev) => prev.filter((item) => item.id !== ph.id));
                        }}
                        className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setWmPhotos([])}
                    className="ml-auto text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Xóa hàng đợi
                  </button>
                </div>
              )}

              {/* Settings Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Chữ Watermark thương hiệu
                  </label>
                  <input
                    value={wmBrandText}
                    onChange={(e) => setWmBrandText(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Vị trí đóng dấu
                  </label>
                  <select
                    value={wmPosition}
                    onChange={(e) => setWmPosition(e.target.value as WatermarkPosition)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="bottom-right">Góc phải dưới (Gọn đẹp)</option>
                    <option value="top-left">Góc trái trên</option>
                    <option value="center-diagonal">Chéo giữa chống sao chép</option>
                    <option value="tile-grid">Phủ lưới chéo toàn ảnh</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Khung chiến dịch
                  </label>
                  <select
                    value={wmFrame}
                    onChange={(e) => setWmFrame(e.target.value as PromoFrameStyle)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="roar-heritage">ROAR Heritage (Xanh Rừng & Viền Vàng)</option>
                    <option value="flash-sale">Flash Sale Đỏ Vàng Nổi Bật</option>
                    <option value="tet-gold">Quà Tặng / Lễ Tết Đỏ Đô</option>
                    <option value="none">Không dùng khung (Chỉ đóng dấu)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tỷ lệ xuất ảnh
                  </label>
                  <select
                    value={wmRatio}
                    onChange={(e) => setWmRatio(e.target.value as ExportAspect)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="1:1">Vuông 1:1 (1080×1080 — Shopee / FB / IG)</option>
                    <option value="4:5">Chân dung 4:5 (1080×1350 — Feed tối ưu)</option>
                    <option value="9:16">Dọc 9:16 (1080×1920 — Story / Reels)</option>
                    <option value="original">Giữ nguyên tỷ lệ gốc</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Dòng chữ thanh chân khung
                  </label>
                  <input
                    value={wmRibbon}
                    onChange={(e) => setWmRibbon(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tem giá / Ưu đãi góc phải trên
                  </label>
                  <input
                    value={wmPriceBadge}
                    onChange={(e) => setWmPriceBadge(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                  <span>Độ đậm Watermark</span>
                  <span>{Math.round(wmOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={wmOpacity}
                  onChange={(e) => setWmOpacity(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>
            </div>
          </div>

          <div className="xl:col-span-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4 sticky top-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                  Xem trước ({wmPhotos.length} ảnh)
                </span>
                {activeWmPhoto && (
                  <button
                    type="button"
                    onClick={() => setWmCompareOriginal((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#00552B]"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {wmCompareOriginal ? 'Xem sau khi đóng dấu' : 'So sánh ảnh gốc'}
                  </button>
                )}
              </div>
              {activeWmPhoto ? (
                <>
                  <div className="rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center p-2">
                    {wmCompareOriginal ? (
                      <img
                        src={activeWmPhoto.src}
                        alt={activeWmPhoto.name}
                        className="w-full max-w-[360px] h-auto rounded-lg"
                      />
                    ) : (
                      <canvas ref={wmCanvasRef} className="w-full max-w-[360px] h-auto rounded-lg" />
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!wmCanvasRef.current) return;
                        triggerCanvasDownload(wmCanvasRef.current, `roar-wm-${activeWmPhoto.name}.png`);
                        showToast('Đã tải ảnh hiện tại!');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#0E1512] text-slate-900 dark:text-white py-2.5 px-3 text-xs font-bold transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Tải Ảnh Này
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadAllWatermarked}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white py-2.5 px-3 text-xs font-bold transition"
                    >
                      <Check className="w-3.5 h-3.5 text-[#C6A667]" />
                      Xuất Hàng Loạt ({wmPhotos.length})
                    </button>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
                  <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Kéo thả ảnh hoặc bấm chọn nhanh sản phẩm ROAR ở cột trái để bắt đầu.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUBTAB 3: MULTI-PLATFORM 6-RATIO SMART CROP ==================== */}
      {subTab === 'smart_crop' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Smart Crop 1 Ảnh Ra 6 Khung Hình Đa Nền Tảng (Chạm Chọn Tâm Điểm Trực Tiếp)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Nhấn trực tiếp lên điểm trung tâm trên ảnh gốc để căn khung đồng loạt cho Facebook Cover, Avatar, YouTube, Shopee/IG, Zalo OA & Reels 9:16.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-2 text-xs font-bold cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5 text-[#C6A667]" />
                  Tải Ảnh Gốc
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const r = new FileReader();
                      r.onload = () => typeof r.result === 'string' && setCropSourcePhoto(r.result);
                      r.readAsDataURL(f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={!cropSourcePhoto}
                  onClick={exportAllCrops}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6A667] hover:bg-amber-400 disabled:opacity-40 text-[#111111] px-3.5 py-2 text-xs font-bold transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải Cả 6 Định Dạng PNG
                </button>
              </div>
            </div>

            {/* Interactive Focal Stage + Sliders */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-slate-200 dark:border-slate-800 items-center">
              <div className="lg:col-span-4">
                <div
                  ref={focalStageRef}
                  onClick={(e) => updateFocalFromPointer(e.clientX, e.clientY)}
                  className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-900 cursor-crosshair border border-slate-200 dark:border-slate-700 select-none"
                  title="Nhấn vào vị trí cần giữ làm trung tâm"
                >
                  {cropSourcePhoto ? (
                    <>
                      <img
                        src={cropSourcePhoto}
                        alt="Ảnh gốc chọn tâm"
                        className="w-full h-full object-cover pointer-events-none"
                      />
                      <div
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 border-[#C6A667] bg-[#003D25]/60 flex items-center justify-center pointer-events-none shadow-md transition-all duration-100"
                        style={{ left: `${cropFocalX}%`, top: `${cropFocalY}%` }}
                      >
                        <Crosshair className="w-4 h-4 text-[#C6A667]" />
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                      Chọn ảnh gốc bên dưới
                    </div>
                  )}
                </div>
                <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 text-center tabular-nums">
                  Chạm lên ảnh để đặt tâm khung hình · X {cropFocalX}% · Y {cropFocalY}%
                </div>
              </div>

              <div className="lg:col-span-8 space-y-4">
                {products.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                      Chọn nhanh ảnh thật sản phẩm ROAR
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {products.slice(0, 7).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setCropSourcePhoto(resolveProductPhotoSrc(p))}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] hover:border-[#00552B] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          <img
                            src={resolveProductPhotoSrc(p)}
                            alt={p.name_vi}
                            className="w-4 h-4 rounded object-cover"
                          />
                          <span className="max-w-[140px] truncate">{p.name_vi || p.name_en}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                      <span>Tâm ngang (X)</span>
                      <span>{cropFocalX}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={cropFocalX}
                      onChange={(e) => setCropFocalX(Number(e.target.value))}
                      className="w-full accent-[#00552B]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                      <span>Tâm dọc (Y)</span>
                      <span>{cropFocalY}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={cropFocalY}
                      onChange={(e) => setCropFocalY(Number(e.target.value))}
                      className="w-full accent-[#00552B]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                      <span>Phóng to (Zoom)</span>
                      <span>{cropZoom.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={2.2}
                      step={0.1}
                      value={cropZoom}
                      onChange={(e) => setCropZoom(Number(e.target.value))}
                      className="w-full accent-[#00552B]"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cropShowBadge}
                    onChange={(e) => setCropShowBadge(e.target.checked)}
                    className="rounded accent-[#00552B]"
                  />
                  Gắn nhãn bản quyền nhỏ ROAR COFFEE® ở góc trái dưới
                </label>
              </div>
            </div>
          </div>

          {/* 6-Ratio Preview Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CROP_PRESETS.map((preset) => (
              <div
                key={preset.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{preset.platform}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{preset.label}</div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {preset.ratioText}
                  </span>
                </div>

                <div className="w-full bg-slate-100 dark:bg-[#0E1512] rounded-xl overflow-hidden flex items-center justify-center p-2 min-h-[160px]">
                  <div
                    className="relative overflow-hidden rounded-lg bg-slate-900 max-h-[180px] max-w-full"
                    style={{
                      aspectRatio: `${preset.width} / ${preset.height}`,
                      width: preset.width >= preset.height ? '100%' : 'auto',
                      height: preset.height > preset.width ? '170px' : 'auto',
                    }}
                  >
                    {cropSourcePhoto ? (
                      <>
                        <img
                          src={cropSourcePhoto}
                          alt={preset.label}
                          className="w-full h-full object-cover transition-transform duration-150"
                          style={{
                            objectPosition: `${cropFocalX}% ${cropFocalY}%`,
                            transform: `scale(${cropZoom})`,
                          }}
                        />
                        {cropShowBadge && (
                          <span className="absolute bottom-1.5 left-1.5 rounded bg-[#003D25]/90 text-[#C6A667] px-1.5 py-0.5 text-[9px] font-bold tracking-wider">
                            ROAR COFFEE®
                          </span>
                        )}
                      </>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 p-4 text-center">
                        Chọn ảnh gốc để xem trước
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!cropSourcePhoto}
                  onClick={() => exportSingleCrop(preset)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-[#00552B] hover:text-white dark:bg-[#0E1512] dark:hover:bg-[#00552B] disabled:opacity-40 text-slate-800 dark:text-slate-200 py-2 px-3 text-xs font-bold transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải {preset.ratioText} PNG
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'video_studio' && (
        <SocialFlowVideoAndFeedbackLab mode="video_studio" products={products} showToast={showToast} />
      )}

      {subTab === 'before_after' && (
        <SocialFlowVideoAndFeedbackLab mode="before_after" products={products} showToast={showToast} />
      )}

      {subTab === 'sales_kit' && (
        <SocialFlowSalesKitLab products={products} promotions={promotions} showToast={showToast} />
      )}
    </div>
  );
};

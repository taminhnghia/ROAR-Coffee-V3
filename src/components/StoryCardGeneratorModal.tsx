import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Film, Share2, Sparkles, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';
import { OFFICIAL_LOGOS } from '../lib/media';
import { exportAnimatedReelsVideo } from '../lib/reelsVideoExporter';

export interface StoryArchetypePreset {
  slug: string;
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  taglineEn: string;
  quoteVi: string;
  quoteEn: string;
  coffeeVi: string;
  coffeeEn: string;
  metrics: { body: number; aroma: number; acidity: number; sweetness: number };
}

const ARCHETYPE_PRESETS: StoryArchetypePreset[] = [
  {
    slug: 'tiger',
    nameVi: 'Gu Hổ — Bản Lĩnh Quyết Đoán',
    nameEn: 'Tiger — Bold & Decisive',
    taglineVi: 'Đậm đặc nội lực · Hậu vị socola đen sâu lắng',
    taglineEn: 'Full-bodied intensity · Deep dark chocolate finish',
    quoteVi: 'Một ngụm đậm sâu, cả ngày dẫn đầu.',
    quoteEn: 'One bold sip to lead the entire day.',
    coffeeVi: 'Robusta Honey S18 Đắk Lắk',
    coffeeEn: 'Dak Lak Robusta Honey S18',
    metrics: { body: 95, aroma: 84, acidity: 32, sweetness: 72 },
  },
  {
    slug: 'lion',
    nameVi: 'Gu Sư Tử — Khí Chất Thủ Lĩnh',
    nameEn: 'Lion — Sovereign Balance',
    taglineVi: 'Cân bằng hoàn hảo · Hạt dẻ rang & caramel',
    taglineEn: 'Commanding balance · Roasted hazelnut & caramel',
    quoteVi: 'Vững vàng trong từng quyết định lớn.',
    quoteEn: 'Steady focus behind every decisive move.',
    coffeeVi: 'ROAR Signature Espresso Blend',
    coffeeEn: 'ROAR Signature Espresso Blend',
    metrics: { body: 88, aroma: 90, acidity: 55, sweetness: 82 },
  },
  {
    slug: 'fox',
    nameVi: 'Gu Cáo — Sáng Tạo Linh Hoạt',
    nameEn: 'Fox — Agile & Expressive',
    taglineVi: 'Thanh thoát · Hương cam chanh & hoa trắng',
    taglineEn: 'Lively & bright · Citrus blossom & crisp finish',
    quoteVi: 'Ý tưởng hay bắt đầu từ tách cà phê sáng trong trẻo.',
    quoteEn: 'Sharp ideas begin with a vibrant morning pour.',
    coffeeVi: 'Arabica Cầu Đất CBU Washed',
    coffeeEn: 'Cau Dat Arabica CBU Washed',
    metrics: { body: 62, aroma: 96, acidity: 88, sweetness: 86 },
  },
  {
    slug: 'eagle',
    nameVi: 'Gu Đại Bàng — Tầm Nhìn Xa',
    nameEn: 'Eagle — High-Altitude Clarity',
    taglineVi: 'Sạch vị · Hậu ngọt mật ong kéo dài',
    taglineEn: 'Clean clarity · Lingering wild honey sweetness',
    quoteVi: 'Nhìn xa hơn ồn ào, giữ tâm trí sắc bén.',
    quoteEn: 'See above the noise with crystal-clear focus.',
    coffeeVi: 'Culi S18 Tuyển Chọn Cao Nguyên',
    coffeeEn: 'Highland Selected Culi Peaberry S18',
    metrics: { body: 86, aroma: 88, acidity: 48, sweetness: 79 },
  },
  {
    slug: 'wolf',
    nameVi: 'Gu Sói — Bền Bỉ Kiên Định',
    nameEn: 'Wolf — Relentless Endurance',
    taglineVi: 'Đậm êm · Ít chua · Chịu đá xuất sắc',
    taglineEn: 'Smooth strength · Low acidity · Built for iced coffee',
    quoteVi: 'Bền bỉ từng bước, chạm đích không ồn ào.',
    quoteEn: 'Relentless momentum from dawn till dusk.',
    coffeeVi: 'Phin Truyền Thống Robusta Natural',
    coffeeEn: 'Traditional Phin Robusta Natural',
    metrics: { body: 92, aroma: 80, acidity: 28, sweetness: 75 },
  },
  {
    slug: 'owl',
    nameVi: 'Gu Cú Mèo — Chiều Sâu Trí Tuệ',
    nameEn: 'Owl — Deep & Contemplative',
    taglineVi: 'Hương gỗ thông, cacao & thảo mộc dịu nhẹ',
    taglineEn: 'Cedarwood, raw cacao & gentle herbal depth',
    quoteVi: 'Tĩnh lặng thưởng thức, sâu sắc tư duy.',
    quoteEn: 'Quiet craft for deep, uninterrupted thought.',
    coffeeVi: 'Fine Robusta Anaerobic Lâm Đồng',
    coffeeEn: 'Lam Dong Fine Robusta Anaerobic',
    metrics: { body: 80, aroma: 94, acidity: 70, sweetness: 88 },
  },
  {
    slug: 'black-panther',
    nameVi: 'Gu Báo Đen — Signature Reserve',
    nameEn: 'Black Panther — Signature Reserve',
    taglineVi: 'Phiên bản giới hạn · Đẳng cấp tinh tuyển',
    taglineEn: 'Limited micro-lot · Rare high-altitude elegance',
    quoteVi: 'Khác biệt không cần phô trương.',
    quoteEn: 'Rare character needs no introduction.',
    coffeeVi: 'ROAR Black Panther Reserve Micro-Lot',
    coffeeEn: 'ROAR Black Panther Reserve Micro-Lot',
    metrics: { body: 90, aroma: 97, acidity: 76, sweetness: 92 },
  },
  {
    slug: 'dragon',
    nameVi: 'Gu Rồng — Khí Phách Bứt Phá',
    nameEn: 'Dragon — Imperial Mastery',
    taglineVi: 'Hào khí Á Đông · Hậu vị sô-cô-la mật ong & gia vị ấm',
    taglineEn: 'Imperial character · Dark cacao, highland honey & warm spice',
    quoteVi: 'Vươn tầm cao nguyên, đánh thức khí phách dẫn đầu.',
    quoteEn: 'Rise above the highlands, awaken relentless vision.',
    coffeeVi: 'ROAR Imperial Dragon Highland Blend',
    coffeeEn: 'ROAR Imperial Dragon Highland Blend',
    metrics: { body: 94, aroma: 96, acidity: 68, sweetness: 91 },
  },
];

type ThemeStyle = 'forest' | 'obsidian' | 'ivory';
type AspectFormat = '9:16' | '1:1';

const THEMES: Record<
  ThemeStyle,
  {
    labelVi: string;
    labelEn: string;
    bgTop: string;
    bgBottom: string;
    cardBg: string;
    border: string;
    primaryText: string;
    mutedText: string;
    accent: string;
    barBg: string;
    glowColor: string;
    watermarkTint: string;
    isDark: boolean;
  }
> = {
  forest: {
    labelVi: 'Xanh Rừng ROAR',
    labelEn: 'ROAR Forest',
    bgTop: '#003D25',
    bgBottom: '#06150F',
    cardBg: 'rgba(255, 255, 255, 0.055)',
    border: 'rgba(198, 166, 103, 0.45)',
    primaryText: '#F8F5EF',
    mutedText: 'rgba(248, 245, 239, 0.74)',
    accent: '#C6A667',
    barBg: 'rgba(255, 255, 255, 0.14)',
    glowColor: 'rgba(198, 166, 103, 0.14)',
    watermarkTint: '#D8BA7A',
    isDark: true,
  },
  obsidian: {
    labelVi: 'Đen Reserve',
    labelEn: 'Reserve Obsidian',
    bgTop: '#171717',
    bgBottom: '#050505',
    cardBg: 'rgba(198, 166, 103, 0.065)',
    border: 'rgba(198, 166, 103, 0.55)',
    primaryText: '#F8F5EF',
    mutedText: 'rgba(248, 245, 239, 0.72)',
    accent: '#D4B574',
    barBg: 'rgba(255, 255, 255, 0.14)',
    glowColor: 'rgba(212, 181, 116, 0.13)',
    watermarkTint: '#D4B574',
    isDark: true,
  },
  ivory: {
    labelVi: 'Kem Editorial',
    labelEn: 'Warm Ivory',
    bgTop: '#FAF6EE',
    bgBottom: '#EDE4D1',
    cardBg: 'rgba(0, 85, 43, 0.048)',
    border: 'rgba(0, 85, 43, 0.28)',
    primaryText: '#1A241E',
    mutedText: 'rgba(26, 36, 30, 0.7)',
    accent: '#00552B',
    barBg: 'rgba(0, 85, 43, 0.12)',
    glowColor: 'rgba(0, 85, 43, 0.075)',
    watermarkTint: '#00552B',
    isDark: false,
  },
};

/** Draws a deterministic visual QR-style finder + data matrix seeded from the invite string */
function drawStylizedQr(
  ctx: CanvasRenderingContext2D,
  seedText: string,
  x: number,
  y: number,
  size: number,
  fgColor: string,
  bgColor: string
) {
  const cells = 21;
  const cell = size / cells;
  ctx.fillStyle = bgColor;
  ctx.fillRect(x, y, size, size);

  const drawFinder = (cx: number, cy: number) => {
    ctx.fillStyle = fgColor;
    ctx.fillRect(x + cx * cell, y + cy * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = bgColor;
    ctx.fillRect(x + (cx + 1) * cell, y + (cy + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = fgColor;
    ctx.fillRect(x + (cx + 2) * cell, y + (cy + 2) * cell, 3 * cell, 3 * cell);
  };

  drawFinder(0, 0);
  drawFinder(cells - 7, 0);
  drawFinder(0, cells - 7);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  ctx.fillStyle = fgColor;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= cells - 8;
      const inBottomLeft = r >= cells - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      const bit = ((hash ^ (r * 31 + c * 17) ^ ((r + 1) * (c + 3) * 13)) >>> 0) % 5;
      if (bit === 0 || bit === 2) {
        ctx.fillRect(x + c * cell + 0.5, y + r * cell + 0.5, cell - 1, cell - 1);
      }
    }
  }
}

function createTintedLogoCanvas(img: HTMLImageElement, tintColor: string): HTMLCanvasElement | null {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.drawImage(img, 0, 0, w, h);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = tintColor;
  octx.fillRect(0, 0, w, h);
  octx.globalCompositeOperation = 'source-over';
  return off;
}

function drawCornerFlourishes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  // Top-right
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  // Bottom-left
  ctx.moveTo(x, y + h - len);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + len, y + h);
  // Bottom-right
  ctx.moveTo(x + w - len, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - len);
  ctx.stroke();
  ctx.restore();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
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
  return lines;
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontWeight: string,
  baseSize: number,
  minSize: number,
  fontFamily: string
) {
  let size = baseSize;
  ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
  }
  ctx.fillText(text, x, y, maxWidth);
}

export interface StoryCardGeneratorProps {
  initialArchetypeSlug?: string;
  initialAchievement?: string;
  mode?: 'inline' | 'modal';
  open?: boolean;
  onClose?: () => void;
}

export const StoryCardGenerator: React.FC<StoryCardGeneratorProps> = ({
  initialArchetypeSlug = 'tiger',
  initialAchievement = '',
  mode = 'inline',
  open = true,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const { user, showToast } = useStore();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const verticalLogoRef = useRef<HTMLImageElement | null>(null);
  const horizontalLogoRef = useRef<HTMLImageElement | null>(null);
  const [logosVersion, setLogosVersion] = useState(0);

  const [archetypeSlug, setArchetypeSlug] = useState(initialArchetypeSlug);
  const [themeKey, setThemeKey] = useState<ThemeStyle>('forest');
  const [aspect, setAspect] = useState<AspectFormat>('9:16');
  const [displayName, setDisplayName] = useState(user?.fullName || 'ROAR Coffee Lover');
  const [customQuote, setCustomQuote] = useState(initialAchievement);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingVideoPct, setExportingVideoPct] = useState<number | null>(null);

  // Preload official ROAR COFFEE monochrome logos for authentic watermark & crest art
  useEffect(() => {
    let active = true;
    const loadImg = (src: string, target: React.MutableRefObject<HTMLImageElement | null>) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (!active) return;
        target.current = img;
        setLogosVersion((v) => v + 1);
      };
      img.src = src;
    };
    loadImg(OFFICIAL_LOGOS.vertical, verticalLogoRef);
    loadImg(OFFICIAL_LOGOS.horizontal, horizontalLogoRef);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initialArchetypeSlug) setArchetypeSlug(initialArchetypeSlug);
  }, [initialArchetypeSlug]);

  useEffect(() => {
    if (user?.fullName && displayName === 'ROAR Coffee Lover') {
      setDisplayName(user.fullName);
    }
  }, [user?.fullName]);

  const preset = useMemo(
    () => ARCHETYPE_PRESETS.find((a) => a.slug === archetypeSlug) || ARCHETYPE_PRESETS[0],
    [archetypeSlug]
  );

  const referralCode = useMemo(() => {
    if (user?.memberCode) return user.memberCode;
    const slugPart = (displayName || 'ROAR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase()
      .slice(0, 6);
    return `ROAR-${slugPart || 'FRIEND'}`;
  }, [user?.memberCode, displayName]);

  const shareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    return `${origin}/account?ref=${encodeURIComponent(referralCode)}&gu=${encodeURIComponent(preset.slug)}`;
  }, [referralCode, preset.slug]);

  const drawPoster = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const W = 1080;
    const H = aspect === '9:16' ? 1920 : 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const th = THEMES[themeKey];
    const isStory = aspect === '9:16';
    // Vietnamese-complete typography stack (no Georgia fallback that breaks Vietnamese diacritics)
    const sansFont = '"Be Vietnam Pro", "Plus Jakarta Sans", system-ui, sans-serif';
    const serifFont = '"Playfair Display", "Be Vietnam Pro", "Plus Jakarta Sans", sans-serif';
    const monoFont = '"JetBrains Mono", monospace';

    // 1. Background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, th.bgTop);
    grad.addColorStop(1, th.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 1b. Studio Ambient Radial Glows & Geometric Rings
    const topGlow = ctx.createRadialGradient(W * 0.5, H * 0.24, 40, W * 0.5, H * 0.24, W * 0.72);
    topGlow.addColorStop(0, th.glowColor);
    topGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, W, H);

    const centerGlow = ctx.createRadialGradient(W * 0.5, H * 0.54, 20, W * 0.5, H * 0.54, W * 0.55);
    centerGlow.addColorStop(0, th.glowColor);
    centerGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, W, H);

    // 1c. Authentic ROAR COFFEE Logo Watermark Background Art
    const pad = isStory ? 64 : 48;
    const innerFramePad = pad + 14;
    ctx.save();
    ctx.beginPath();
    ctx.rect(innerFramePad, innerFramePad, W - innerFramePad * 2, H - innerFramePad * 2);
    ctx.clip();

    // Subtle concentric heritage rings behind the central crest
    const crestCenterY = isStory ? H * 0.52 : H * 0.5;
    ctx.strokeStyle = th.watermarkTint;
    ctx.globalAlpha = th.isDark ? 0.08 : 0.07;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(W / 2, crestCenterY, isStory ? 395 : 310, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = th.isDark ? 0.05 : 0.045;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.arc(W / 2, crestCenterY, isStory ? 445 : 352, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw tinted ROAR COFFEE vertical logo watermark pattern + hero center crest
    const vLogoImg = verticalLogoRef.current;
    if (vLogoImg) {
      const tintedVertical = createTintedLogoCanvas(vLogoImg, th.watermarkTint);
      if (tintedVertical) {
        const aspectRatio = tintedVertical.width / tintedVertical.height;

        // Subtle diagonal repeating background monogram pattern
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.rotate(-Math.PI / 11);
        ctx.globalAlpha = th.isDark ? 0.032 : 0.028;
        const tileH = isStory ? 210 : 165;
        const tileW = tileH * aspectRatio;
        const stepX = tileW + 150;
        const stepY = tileH + 135;
        for (let ty = -H; ty <= H; ty += stepY) {
          const rowShift = Math.round(ty / stepY) % 2 === 0 ? 0 : stepX * 0.5;
          for (let tx = -W; tx <= W; tx += stepX) {
            ctx.drawImage(tintedVertical, tx + rowShift - tileW / 2, ty - tileH / 2, tileW, tileH);
          }
        }
        ctx.restore();

        // Large central collector crest watermark
        const crestH = isStory ? 680 : 480;
        const crestW = crestH * aspectRatio;
        ctx.globalAlpha = th.isDark ? 0.075 : 0.06;
        ctx.drawImage(tintedVertical, (W - crestW) / 2, crestCenterY - crestH / 2, crestW, crestH);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // 2. Subtle architectural double frame + gold corner brackets
    ctx.strokeStyle = th.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

    ctx.strokeStyle = th.border;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.strokeRect(innerFramePad, innerFramePad, W - innerFramePad * 2, H - innerFramePad * 2);
    ctx.globalAlpha = 1;

    drawCornerFlourishes(ctx, pad, pad, W - pad * 2, H - pad * 2, isStory ? 34 : 26, th.accent);

    const innerSafeW = W - innerFramePad * 2 - 56;
    const boxX = pad + 64;
    const boxW = W - (pad + 64) * 2;
    const footerH = isStory ? 268 : 182;
    const footerY = H - pad - footerH - (isStory ? 36 : 26);

    // 3. Brand Header with Official ROAR Logo Crest
    let cursorY = pad + (isStory ? 66 : 42);
    const hLogoImg = horizontalLogoRef.current;
    if (hLogoImg) {
      const tintedHoriz = createTintedLogoCanvas(hLogoImg, th.accent);
      if (tintedHoriz) {
        const logoH = isStory ? 54 : 38;
        const logoW = logoH * (tintedHoriz.width / tintedHoriz.height);
        ctx.drawImage(tintedHoriz, (W - logoW) / 2, cursorY, logoW, logoH);
        cursorY += logoH + (isStory ? 34 : 24);
      } else {
        cursorY += isStory ? 30 : 18;
      }
    } else {
      cursorY += isStory ? 30 : 18;
    }

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'center';
    ctx.fillStyle = th.accent;
    drawFittedText(
      ctx,
      lang === 'en' ? 'OFFICIAL COFFEE IDENTITY CARD' : 'THẺ GU CÀ PHÊ CHÍNH HÃNG',
      W / 2,
      cursorY,
      innerSafeW,
      '700',
      isStory ? 23 : 19,
      14,
      sansFont
    );

    cursorY += isStory ? 52 : 34;
    ctx.fillStyle = th.mutedText;
    const ownerLabel =
      lang === 'en'
        ? `COFFEE IDENTITY OF ${(displayName || 'GUEST').toUpperCase()}`
        : `CHÂN DUNG GU CÀ PHÊ CỦA ${(displayName || 'BẠN').toUpperCase()}`;
    drawFittedText(ctx, ownerLabel, W / 2, cursorY, innerSafeW, '500', isStory ? 24 : 19, 14, sansFont);

    // Subtle ornamental hairline divider under owner label
    cursorY += isStory ? 26 : 16;
    ctx.strokeStyle = th.border;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 90, cursorY);
    ctx.lineTo(W / 2 + 90, cursorY);
    ctx.stroke();

    // 4. Main Headline (Archetype Name — Playfair Display + Be Vietnam Pro)
    cursorY += isStory ? 84 : 54;
    ctx.fillStyle = th.primaryText;
    ctx.font = `700 ${isStory ? 64 : 46}px ${serifFont}`;
    const titleMaxW = W - pad * 2 - 120;
    const titleLines = wrapCanvasText(ctx, lang === 'en' ? preset.nameEn : preset.nameVi, titleMaxW);
    for (const ln of titleLines.slice(0, 2)) {
      ctx.fillText(ln, W / 2, cursorY, titleMaxW);
      cursorY += isStory ? 78 : 54;
    }

    // Tagline
    ctx.fillStyle = th.accent;
    drawFittedText(
      ctx,
      lang === 'en' ? preset.taglineEn : preset.taglineVi,
      W / 2,
      cursorY + 6,
      innerSafeW,
      '600',
      isStory ? 27 : 21,
      15,
      sansFont
    );
    cursorY += isStory ? 78 : 42;

    // 5. Sensory Profile Bars Box
    const compactSquare = !isStory && titleLines.length > 1;
    const boxH = isStory ? 430 : compactSquare ? 236 : 258;
    ctx.fillStyle = th.cardBg;
    ctx.fillRect(boxX, cursorY, boxW, boxH);
    ctx.strokeStyle = th.border;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, cursorY, boxW, boxH);

    const bars = [
      { label: lang === 'en' ? 'Body / Intensity' : 'Độ đậm đà (Body)', value: preset.metrics.body },
      { label: lang === 'en' ? 'Aroma Complexity' : 'Độ lan tỏa hương (Aroma)', value: preset.metrics.aroma },
      { label: lang === 'en' ? 'Bright Acidity' : 'Vị chua thanh (Acidity)', value: preset.metrics.acidity },
      { label: lang === 'en' ? 'Sweet Aftertaste' : 'Hậu ngọt kéo dài (Sweetness)', value: preset.metrics.sweetness },
    ];

    const barTop = cursorY + (isStory ? 54 : compactSquare ? 30 : 34);
    const barGap = isStory ? 95 : compactSquare ? 51 : 55;
    const innerPad = 44;
    const trackW = boxW - innerPad * 2;
    const barLabelMaxW = trackW - 120;

    bars.forEach((b, idx) => {
      const by = barTop + idx * barGap;
      ctx.textAlign = 'left';
      ctx.fillStyle = th.primaryText;
      drawFittedText(ctx, b.label, boxX + innerPad, by, barLabelMaxW, '600', isStory ? 25 : 18, 14, sansFont);

      ctx.textAlign = 'right';
      ctx.fillStyle = th.accent;
      ctx.font = `700 ${isStory ? 25 : 18}px ${monoFont}`;
      ctx.fillText(`${b.value}/100`, boxX + boxW - innerPad, by);

      // Track
      const trackY = by + (isStory ? 18 : 10);
      const trackH = isStory ? 15 : 9;
      ctx.fillStyle = th.barBg;
      ctx.fillRect(boxX + innerPad, trackY, trackW, trackH);
      ctx.fillStyle = th.accent;
      ctx.fillRect(boxX + innerPad, trackY, (trackW * b.value) / 100, trackH);
    });

    cursorY += boxH + (isStory ? 74 : 34);

    // 6. Quote + Recommended Coffee (clamped safely above footerY)
    const quoteText = (customQuote.trim() || (lang === 'en' ? preset.quoteEn : preset.quoteVi)).replace(/^"|"$/g, '');
    ctx.textAlign = 'center';
    ctx.fillStyle = th.primaryText;
    ctx.font = `italic 500 ${isStory ? 35 : 23}px ${serifFont}`;
    const quoteMaxW = W - pad * 2 - 140;
    const quoteLineHeight = isStory ? 50 : 31;
    const maxQuoteLines = isStory ? 3 : 2;
    const quoteLines = wrapCanvasText(ctx, `“${quoteText}”`, quoteMaxW).slice(0, maxQuoteLines);

    const matchLineReserve = isStory ? 70 : 40;
    const maxQuoteBottomY = footerY - matchLineReserve;
    for (const qln of quoteLines) {
      if (cursorY > maxQuoteBottomY) break;
      ctx.fillText(qln, W / 2, cursorY, quoteMaxW);
      cursorY += quoteLineHeight;
    }

    const matchY = Math.min(cursorY + (isStory ? 28 : 10), footerY - (isStory ? 32 : 20));
    ctx.fillStyle = th.mutedText;
    drawFittedText(
      ctx,
      `${lang === 'en' ? 'SIGNATURE MATCH:' : 'GỢI Ý HẠT RANG CHUẨN GU:'}  ${lang === 'en' ? preset.coffeeEn : preset.coffeeVi}`,
      W / 2,
      matchY,
      boxW,
      '600',
      isStory ? 22 : 17,
      13,
      sansFont
    );

    // 7. Bottom Referral + QR Footer Panel
    ctx.fillStyle = th.cardBg;
    ctx.fillRect(boxX, footerY, boxW, footerH);
    ctx.strokeStyle = th.border;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, footerY, boxW, footerH);

    const footerPadX = isStory ? 32 : 24;
    const qrSize = isStory ? 184 : 130;
    const qrGap = isStory ? 30 : 24;
    const qrX = boxX + footerPadX;
    const qrY = footerY + (footerH - qrSize) / 2;
    drawStylizedQr(ctx, shareUrl, qrX, qrY, qrSize, '#111111', '#FFFFFF');

    const textX = qrX + qrSize + qrGap;
    const textMaxW = boxX + boxW - footerPadX - textX;
    const footerCenterY = footerY + footerH / 2;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = th.accent;
    drawFittedText(
      ctx,
      lang === 'en' ? 'SCAN OR USE INVITE CODE · GET 50.000₫ OFF' : 'QUÉT MÃ HOẶC NHẬP MÃ · NHẬN NGAY 50.000₫',
      textX,
      footerCenterY - (isStory ? 54 : 38),
      textMaxW,
      '700',
      isStory ? 21 : 18,
      13,
      sansFont
    );

    ctx.fillStyle = th.primaryText;
    drawFittedText(
      ctx,
      referralCode,
      textX,
      footerCenterY + (isStory ? 2 : 1),
      textMaxW,
      '700',
      isStory ? 44 : 32,
      20,
      monoFont
    );

    ctx.fillStyle = th.mutedText;
    drawFittedText(
      ctx,
      'roarcoffee.vn · Igniting Courage. Defining Character.',
      textX,
      footerCenterY + (isStory ? 56 : 40),
      textMaxW,
      '500',
      isStory ? 20 : 16,
      12,
      sansFont
    );

    ctx.textBaseline = 'alphabetic';
  }, [aspect, themeKey, preset, displayName, customQuote, lang, referralCode, shareUrl, logosVersion]);

  useEffect(() => {
    if (mode === 'modal' && !open) return;
    drawPoster();
    let active = true;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      Promise.allSettled([
        document.fonts.load('700 64px "Playfair Display"', 'Gu Hổ Bản Lĩnh Quyết Đoán'),
        document.fonts.load('italic 500 35px "Playfair Display"', 'Một ngụm đậm sâu'),
        document.fonts.load('700 24px "Be Vietnam Pro"', 'CHÂN DUNG GU CÀ PHÊ'),
        document.fonts.load('700 44px "JetBrains Mono"', 'ROAR-000001'),
        document.fonts.ready,
      ]).then(() => {
        if (active) drawPoster();
      });
    }
    return () => {
      active = false;
    };
  }, [drawPoster, mode, open]);

  if (mode === 'modal' && !open) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-Story-Gu-${preset.slug}-${aspect.replace(':', 'x')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(t('Đã tải Thẻ Gu Cà Phê chất lượng cao (.PNG)!', 'Downloaded high-res Coffee Identity Card (.PNG)!'));
  };

  const handleShareNative = async () => {
    const canvas = canvasRef.current;
    const shareTitle = `${lang === 'en' ? preset.nameEn : preset.nameVi} — ROAR COFFEE®`;
    const shareText = t(
      `Gu cà phê của mình là ${preset.nameVi} tại ROAR COFFEE®! Nhập mã ${referralCode} để nhận ưu đãi 50.000₫ khi thử gu của bạn:`,
      `My ROAR COFFEE® archetype is ${preset.nameEn}! Use code ${referralCode} for 50.000₫ off:`
    );

    if (canvas && typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (blob) {
          const file = new File([blob], `ROAR-Gu-${preset.slug}.png`, { type: 'image/png' });
          if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
            await navigator.share({ title: shareTitle, text: shareText, url: shareUrl, files: [file] });
            return;
          }
        }
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch {
        // User canceled or browser blocked file share -> fallback to copy
      }
    }
    await copyShareText(`${shareText} ${shareUrl}`);
    setCopiedLink(true);
    showToast(t('Đã sao chép nội dung + link mời bạn để dán lên Story/Zalo!', 'Copied invite caption & link for Story/Zalo!'));
    window.setTimeout(() => setCopiedLink(false), 2500);
  };

  const bodyContent = (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Controls */}
      <div className="lg:col-span-7 min-w-0 space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
            {t('Chia sẻ mạng xã hội · Kèm mã mời nhận 50.000₫', 'Social Story Studio · Includes 50.000₫ Invite Code')}
          </p>
          <h3 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Tạo Thẻ "Gu Cà Phê" chuẩn Story 9:16', 'Create Your 9:16 Coffee Character Card')}
          </h3>
          <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Chọn bản lĩnh gu vị của bạn, tùy chỉnh tên và tải ngay tấm thẻ thiết kế riêng để đăng Story Facebook, Instagram, Zalo hoặc TikTok. Ai dùng mã trên thẻ đều nhận ưu đãi và cộng điểm thưởng cho bạn.',
              'Pick your coffee archetype, personalize your name, and export a studio-grade card for Instagram, Facebook, Zalo, or TikTok Stories with your personal invite code.'
            )}
          </p>
        </div>

        {/* Archetype Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
            {t(`1. Chọn 1 trong ${ARCHETYPE_PRESETS.length} Gu Cá Tính ROAR`, `1. Choose 1 of ${ARCHETYPE_PRESETS.length} Coffee Archetypes`)}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ARCHETYPE_PRESETS.map((a) => {
              const active = a.slug === archetypeSlug;
              return (
                <button
                  key={a.slug}
                  type="button"
                  onClick={() => setArchetypeSlug(a.slug)}
                  className={`min-w-0 px-3 py-2 rounded-lg text-xs font-semibold text-left border transition-colors cursor-pointer whitespace-nowrap truncate ${
                    active
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15 hover:border-[#00552B] text-[#202020] dark:text-[#F1EFEA]'
                  }`}
                >
                  {(lang === 'en' ? a.nameEn : a.nameVi).split('—')[0].trim()}
                </button>
              );
            })}
          </div>
        </div>

        {/* Name & Custom Quote */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] mb-1">
              {t('2. Tên hiển thị trên thẻ', '2. Name on Card')}
            </label>
            <input
              type="text"
              maxLength={32}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t('Nhập tên của bạn...', 'Your name...')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] mb-1">
              {t('3. Câu nói / Thành tích (tùy chọn)', '3. Custom Quote or Game Score (optional)')}
            </label>
            <input
              type="text"
              maxLength={80}
              value={customQuote}
              onChange={(e) => setCustomQuote(e.target.value)}
              placeholder={lang === 'en' ? preset.quoteEn : preset.quoteVi}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
            />
          </div>
        </div>

        {/* Theme & Aspect Format — stacked cleanly so labels never overlap or clip */}
        <div className="space-y-4">
          <div className="space-y-1.5 min-w-0">
            <span className="block text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
              {t('4. Phong cách màu thẻ', '4. Card Theme')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(Object.keys(THEMES) as ThemeStyle[]).map((tk) => {
                const active = themeKey === tk;
                const swatchClass =
                  tk === 'forest'
                    ? 'bg-[#003D25] border-white/40'
                    : tk === 'obsidian'
                      ? 'bg-[#171717] border-[#C6A667]/60'
                      : 'bg-[#F5F1E8] border-[#202020]/25';
                return (
                  <button
                    key={tk}
                    type="button"
                    onClick={() => setThemeKey(tk)}
                    className={`min-w-0 w-full px-3 py-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-2 ${
                      active
                        ? 'bg-[#00552B] text-white border-[#00552B] shadow-xs'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15 hover:border-[#00552B] text-[#202020] dark:text-[#F1EFEA]'
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full border shrink-0 ${swatchClass}`} aria-hidden="true" />
                    <span className="truncate">{lang === 'en' ? THEMES[tk].labelEn : THEMES[tk].labelVi}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 min-w-0">
            <span className="block text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
              {t('5. Khổ ảnh xuất', '5. Export Format')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {([
                { id: '9:16', labelVi: 'Story 9:16 (TikTok / IG / FB)', labelEn: 'Story 9:16 (TikTok / IG / FB)' },
                { id: '1:1', labelVi: 'Vuông 1:1 (Zalo / Post)', labelEn: 'Square 1:1 (Zalo / Post)' },
              ] as const).map((f) => {
                const active = aspect === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAspect(f.id)}
                    className={`min-w-0 w-full px-3 py-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-center ${
                      active
                        ? 'bg-[#00552B] text-white border-[#00552B] shadow-xs'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15 hover:border-[#00552B] text-[#202020] dark:text-[#F1EFEA]'
                    }`}
                  >
                    {lang === 'en' ? f.labelEn : f.labelVi}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-2 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{t(`Tải ảnh ${aspect} (.PNG)`, `Download ${aspect} PNG`)}</span>
          </button>

          <button
            type="button"
            disabled={exportingVideoPct !== null}
            onClick={async () => {
              setExportingVideoPct(1);
              try {
                const { ext } = await exportAnimatedReelsVideo({
                  eyebrow: t('ROAR COFFEE® · THẺ GU BẢN SẮC', 'ROAR COFFEE® · COFFEE ARCHETYPE'),
                  headline: lang === 'en' ? preset.nameEn : preset.nameVi,
                  subtitle:
                    customQuote.trim() ||
                    (lang === 'en' ? preset.taglineEn : preset.taglineVi),
                  stats: [
                    { label: t('Chủ nhân thẻ gu', 'Member'), value: displayName || 'ROAR Member' },
                    {
                      label: t('Dòng cà phê đại diện', 'Signature Roast'),
                      value: lang === 'en' ? preset.coffeeEn : preset.coffeeVi,
                    },
                    {
                      label: t('Độ đậm / Hương thơm', 'Body / Aroma'),
                      value: `${preset.metrics.body}% · ${preset.metrics.aroma}%`,
                    },
                    { label: t('Mã mời ưu đãi', 'Invite Code'), value: referralCode },
                  ],
                  footerNote: `roarcoffee.vn · ${referralCode}`,
                  fileName: `ROAR-Reels-Gu-${preset.slug}`,
                  onProgress: (pct) => setExportingVideoPct(pct),
                });
                showToast(
                  t(
                    `Đã xuất Video Reels 9:16 (.${ext}) kèm nhạc nền!`,
                    `Exported 9:16 Reels video (.${ext}) with ambient audio!`
                  )
                );
              } catch (err: any) {
                showToast(err?.message || t('Trình duyệt chưa hỗ trợ xuất video.', 'Video export not supported in this browser.'));
              } finally {
                setExportingVideoPct(null);
              }
            }}
            className="px-4 py-2.5 rounded-lg bg-[#14201B] hover:bg-[#1E2F28] text-[#F4EFE6] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Film className="w-4 h-4 text-[#C6A667]" />
            <span>
              {exportingVideoPct !== null
                ? t(`Đang dựng Reels ${exportingVideoPct}%...`, `Rendering ${exportingVideoPct}%...`)
                : t('Xuất Video Reels 9:16', 'Export 9:16 Reels Video')}
            </span>
          </button>

          <button
            type="button"
            onClick={handleShareNative}
            className="px-4 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-4 h-4" />
            <span>{t('Chia sẻ lên Story / Zalo', 'Share to Story / Zalo')}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await copyShareText(shareUrl);
              setCopiedLink(true);
              showToast(t('Đã sao chép link mời kèm mã ưu đãi!', 'Copied personal invite link!'));
              window.setTimeout(() => setCopiedLink(false), 2200);
            }}
            className="px-4 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copiedLink ? <Check className="w-4 h-4 text-[#00552B]" /> : <Copy className="w-4 h-4" />}
            <span>{copiedLink ? t('Đã chép link', 'Copied') : t('Chép link mời', 'Copy Invite Link')}</span>
          </button>
        </div>

        <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 font-mono">
          {t('Mã giới thiệu nhúng trên thẻ:', 'Embedded invite code:')} <strong>{referralCode}</strong>
        </p>
      </div>

      {/* Right: Live High-Res Canvas Preview */}
      <div className="lg:col-span-5 flex flex-col items-center">
        <div
          className={`w-full rounded-xl overflow-hidden border border-[#202020]/15 dark:border-[#C6A667]/30 shadow-lg bg-[#081711] ${
            aspect === '9:16' ? 'max-w-[280px] aspect-[9/16]' : 'max-w-[360px] aspect-square'
          }`}
        >
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>
        <span className="mt-2.5 text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
          <span>{t('Xem trước trực tiếp · Xuất ảnh sắc nét 1080px', 'Live preview · Crisp 1080px PNG export')}</span>
        </span>
      </div>
    </div>
  );

  if (mode === 'inline') {
    return (
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-8">
        {bodyContent}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/15 dark:border-[#C6A667]/30 max-w-5xl w-full p-5 sm:p-8 relative max-h-[92vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
        {bodyContent}
      </div>
    </div>
  );
};

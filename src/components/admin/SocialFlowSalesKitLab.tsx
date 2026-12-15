import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Contact,
  Copy,
  Download,
  FileSpreadsheet,
  QrCode,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { resolveMediaUrl } from '../../lib/media';

interface SocialFlowSalesKitLabProps {
  products: any[];
  promotions?: any[];
  showToast: (msg: string) => void;
}

type KitMode = 'pricelist' | 'qr_poster' | 'vcard_avatar';

const PRICELIST_THEMES = [
  {
    id: 'roar_forest',
    name: 'ROAR Forest Gold',
    bgTop: '#003D25',
    bgBottom: '#001A0F',
    accent: '#C6A667',
    card: 'rgba(255,255,255,0.07)',
    text: '#FFFFFF',
    muted: '#CBD5E1',
  },
  {
    id: 'espresso_noir',
    name: 'Espresso Noir',
    bgTop: '#1B1410',
    bgBottom: '#0A0806',
    accent: '#E2B86B',
    card: 'rgba(255,255,255,0.06)',
    text: '#FAF5EE',
    muted: '#C7B8A8',
  },
  {
    id: 'heritage_cream',
    name: 'Cream Heritage',
    bgTop: '#F8F4EC',
    bgBottom: '#EDE4D3',
    accent: '#004D2C',
    card: '#FFFFFF',
    text: '#1A1613',
    muted: '#57534E',
  },
];

const TIER_PRESETS = [
  { id: 'retail', label: 'Bảng Giá Bán Lẻ', discountPct: 0, note: 'Rang mộc mới mỗi tuần · Giao toàn quốc' },
  { id: 's5', label: 'Sỉ Quán 5kg (-15%)', discountPct: 15, note: 'Ưu đãi chủ quán khởi nghiệp · Tặng mẫu test gu' },
  { id: 's20', label: 'Sỉ Quán 20kg (-25%)', discountPct: 25, note: 'Chiết khấu ổn định · Hỗ trợ VAT & công thức pha' },
  { id: 'npp', label: 'Đại Lý / NPP 50kg (-32%)', discountPct: 32, note: 'Giá xưởng trực tiếp · Bảo hành độ đồng nhất 100 mẻ' },
];

const TOUCHPOINT_DESTINATIONS = [
  { path: '/trial-99k', label: 'Gói Trải Nghiệm 99K', defaultHeadline: 'THỬ GU CÀ PHÊ RANG MỘC CHỈ 99K', defaultCta: 'Quét QR đặt bộ dùng thử trong 30 giây' },
  { path: '/trace', label: 'Truy Xuất Mẻ Rang (/trace)', defaultHeadline: 'TRUY XUẤT NGUỒN GỐC MẺ RANG', defaultCta: 'Quét QR kiểm tra ngày rang & nông trại' },
  { path: '/shop', label: 'Cửa Hàng Trực Tuyến (/shop)', defaultHeadline: 'ĐẶT MẺ RANG MỚI TẠI XƯỞNG', defaultCta: 'Quét QR nhận ưu đãi đặt hàng hôm nay' },
  { path: '/brew-timer', label: 'Trợ Lý Pha Chế (/brew-timer)', defaultHeadline: 'PHA PHIN & ESPRESSO CHUẨN GU ROAR', defaultCta: 'Quét QR mở đồng hồ bấm giờ & công thức' },
  { path: '/wholesale', label: 'Báo Giá Sỉ B2B (/wholesale)', defaultHeadline: 'NGUỒN HẠT RANG MỘC ỔN ĐỊNH CHO QUÁN', defaultCta: 'Quét QR nhận bảng giá sỉ & bộ mẫu thử' },
  { path: '/subscription', label: 'Đặt Định Kỳ (/subscription)', defaultHeadline: 'CÀ PHÊ TƯƠI GIAO ĐỊNH KỲ TẬN NHÀ', defaultCta: 'Quét QR đăng ký giao mỗi 2 tuần — Tiết kiệm 12%' },
];

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.trim().split(/\s+/);
  let line = '';
  let currentY = y;
  let count = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      count += 1;
      if (count >= maxLines) {
        ctx.fillText(`${line.slice(0, Math.max(0, line.length - 1))}…`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export const SocialFlowSalesKitLab: React.FC<SocialFlowSalesKitLabProps> = ({
  products,
  promotions = [],
  showToast,
}) => {
  const [kitMode, setKitMode] = useState<KitMode>('pricelist');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const siteOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';

  // ===== A. MENU & BẢNG GIÁ PNG =====
  const [themeId, setThemeId] = useState(PRICELIST_THEMES[0].id);
  const [tierId, setTierId] = useState(TIER_PRESETS[0].id);
  const [priceHeadline, setPriceHeadline] = useState('BẢNG GIÁ CÀ PHÊ RANG MỘC ROAR COFFEE®');
  const [priceHotline, setPriceHotline] = useState('Hotline / Zalo Sỉ: 0909 888 666 · roarcoffee.vn');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    products.slice(0, 6).map((p) => String(p.id))
  );
  const priceCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (selectedIds.length === 0 && products.length > 0) {
      setSelectedIds(products.slice(0, 6).map((p) => String(p.id)));
    }
  }, [products, selectedIds.length]);

  const activeTheme = useMemo(
    () => PRICELIST_THEMES.find((t) => t.id === themeId) || PRICELIST_THEMES[0],
    [themeId]
  );
  const activeTier = useMemo(
    () => TIER_PRESETS.find((t) => t.id === tierId) || TIER_PRESETS[0],
    [tierId]
  );

  const selectedProducts = useMemo(() => {
    const picked = products.filter((p) => selectedIds.includes(String(p.id)));
    return (picked.length > 0 ? picked : products).slice(0, 6);
  }, [products, selectedIds]);

  useEffect(() => {
    if (kitMode !== 'pricelist') return;
    let cancelled = false;
    const renderPriceList = async () => {
      const canvas = priceCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = 1080;
      const H = 1350;
      canvas.width = W;
      canvas.height = H;

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, activeTheme.bgTop);
      grad.addColorStop(1, activeTheme.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Subtle gold frame
      ctx.strokeStyle = activeTheme.accent;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 28);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Top header
      ctx.fillStyle = activeTheme.accent;
      ctx.font = '700 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(`ROAR COFFEE® · ${activeTier.label.toUpperCase()}`, 76, 108);

      ctx.fillStyle = activeTheme.text;
      ctx.font = '800 44px system-ui, -apple-system, sans-serif';
      drawWrappedText(ctx, priceHeadline, 76, 168, W - 152, 54, 2);

      ctx.fillStyle = activeTheme.muted;
      ctx.font = '500 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(activeTier.note, 76, 258);

      // Divider
      ctx.fillStyle = activeTheme.accent;
      ctx.fillRect(76, 282, 160, 4);

      // Product rows
      let rowY = 320;
      const rowH = 122;
      const list = selectedProducts.length > 0
        ? selectedProducts
        : [
            { name: 'ROAR Robusta Honey Đắk Lắk', weight: '500g', price: 185000, roast_level: 'Rang vừa đậm' },
            { name: 'ROAR Arabica Cầu Đất Washed', weight: '500g', price: 245000, roast_level: 'Rang vừa sáng' },
            { name: 'ROAR Espresso House Blend', weight: '1kg', price: 320000, roast_level: 'Rang pha máy' },
          ];

      list.forEach((p, idx) => {
        ctx.fillStyle = activeTheme.card;
        drawRoundedRect(ctx, 72, rowY, W - 144, rowH - 14, 18);
        ctx.fill();

        const basePrice = Number(p.price || 195000);
        const finalPrice = Math.round(basePrice * (1 - activeTier.discountPct / 100));

        // Index badge
        ctx.fillStyle = activeTheme.accent;
        ctx.font = '800 22px monospace';
        ctx.fillText(`0${idx + 1}`, 98, rowY + 48);

        // Name & subtitle
        ctx.fillStyle = activeTheme.text;
        ctx.font = '700 26px system-ui, -apple-system, sans-serif';
        const title = String(p.name || 'Sản phẩm ROAR').slice(0, 38);
        ctx.fillText(title, 152, rowY + 46);

        ctx.fillStyle = activeTheme.muted;
        ctx.font = '500 19px system-ui, -apple-system, sans-serif';
        const metaLine = [p.weight || p.unit || 'Gói tiêu chuẩn', p.roast_level || '100% Rang mộc']
          .filter(Boolean)
          .join(' · ');
        ctx.fillText(metaLine, 152, rowY + 80);

        // Price right-aligned
        ctx.textAlign = 'right';
        ctx.fillStyle = activeTheme.accent;
        ctx.font = '800 32px monospace';
        ctx.fillText(formatVnd(finalPrice), W - 102, rowY + 52);

        if (activeTier.discountPct > 0) {
          ctx.fillStyle = activeTheme.muted;
          ctx.font = '500 18px monospace';
          ctx.fillText(`Gốc ${formatVnd(basePrice)} (-${activeTier.discountPct}%)`, W - 102, rowY + 82);
        } else {
          ctx.fillStyle = activeTheme.muted;
          ctx.font = '500 18px system-ui, -apple-system, sans-serif';
          ctx.fillText('Có sẵn mẻ mới', W - 102, rowY + 82);
        }
        ctx.textAlign = 'left';

        rowY += rowH;
      });

      // Footer QR box
      const footerY = 1090;
      ctx.fillStyle = activeTheme.card;
      drawRoundedRect(ctx, 72, footerY, W - 144, 186, 22);
      ctx.fill();

      const targetPath = activeTier.discountPct > 0 ? '/wholesale' : '/shop';
      const qrUrl = `${siteOrigin}${targetPath}?utm_source=pricelist_png&utm_campaign=${activeTier.id}`;
      try {
        const qrDataUrl = await QRCode.toDataURL(qrUrl, {
          width: 152,
          margin: 1,
          color: { dark: '#003D25', light: '#FFFFFF' },
        });
        const qrImg = await loadImage(qrDataUrl);
        if (cancelled) return;
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, 94, footerY + 18, 150, 150, 14);
        ctx.fill();
        ctx.drawImage(qrImg, 100, footerY + 24, 138, 138);
      } catch {
        // ignore QR fallback
      }

      ctx.fillStyle = activeTheme.accent;
      ctx.font = '700 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('QUÉT QR ĐỂ ĐẶT HÀNG / NHẬN BÁO GIÁ NGAY', 274, footerY + 62);

      ctx.fillStyle = activeTheme.text;
      ctx.font = '700 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(priceHotline, 274, footerY + 106);

      ctx.fillStyle = activeTheme.muted;
      ctx.font = '500 19px system-ui, -apple-system, sans-serif';
      ctx.fillText(`Cập nhật: ${new Date().toLocaleDateString('vi-VN')} · Cam kết rang mộc nguyên chất`, 274, footerY + 146);
    };

    void renderPriceList();
    return () => {
      cancelled = true;
    };
  }, [kitMode, activeTheme, activeTier, priceHeadline, priceHotline, selectedProducts, siteOrigin]);

  // ===== B. TOUCHPOINT POSTER QR + UTM =====
  const [destPath, setDestPath] = useState(TOUCHPOINT_DESTINATIONS[0].path);
  const [utmSource, setUtmSource] = useState('standee_quay');
  const [utmCampaign, setUtmCampaign] = useState('roar_q2_launch');
  const [posterHeadline, setPosterHeadline] = useState(TOUCHPOINT_DESTINATIONS[0].defaultHeadline);
  const [posterCta, setPosterCta] = useState(TOUCHPOINT_DESTINATIONS[0].defaultCta);
  const [posterVoucher, setPosterVoucher] = useState(promotions?.[0]?.code || 'ROARWELCOME10');
  const posterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const fullUtmUrl = useMemo(() => {
    const cleanSource = utmSource.trim() || 'offline_qr';
    const cleanCampaign = utmCampaign.trim() || 'roar_touchpoint';
    return `${siteOrigin}${destPath}?utm_source=${encodeURIComponent(cleanSource)}&utm_medium=qr_poster&utm_campaign=${encodeURIComponent(cleanCampaign)}`;
  }, [siteOrigin, destPath, utmSource, utmCampaign]);

  useEffect(() => {
    if (kitMode !== 'qr_poster') return;
    let cancelled = false;
    const renderPoster = async () => {
      const canvas = posterCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = 1080;
      const H = 1350;
      canvas.width = W;
      canvas.height = H;

      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#003D25');
      grad.addColorStop(0.6, '#002617');
      grad.addColorStop(1, '#0C1410');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Decorative double frame
      ctx.strokeStyle = 'rgba(198,166,103,0.45)';
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 32);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#C6A667';
      ctx.font = '800 28px system-ui, -apple-system, sans-serif';
      ctx.fillText('ROAR COFFEE® · KHƠI BẢN LĨNH', W / 2, 134);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 54px system-ui, -apple-system, sans-serif';
      drawWrappedText(ctx, posterHeadline, W / 2, 224, W - 180, 68, 2);

      ctx.fillStyle = '#D1FAE5';
      ctx.font = '500 26px system-ui, -apple-system, sans-serif';
      drawWrappedText(ctx, posterCta, W / 2, 370, W - 200, 38, 2);

      // Center QR pedestal
      const qrBoxSize = 460;
      const qrBoxX = (W - qrBoxSize) / 2;
      const qrBoxY = 445;

      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 32);
      ctx.fill();

      try {
        const qrDataUrl = await QRCode.toDataURL(fullUtmUrl, {
          width: 410,
          margin: 1,
          color: { dark: '#002B19', light: '#FFFFFF' },
        });
        const qrImg = await loadImage(qrDataUrl);
        if (cancelled) return;
        ctx.drawImage(qrImg, qrBoxX + 25, qrBoxY + 25, 410, 410);
      } catch {
        // fallback ignored
      }

      // Voucher bar
      if (posterVoucher.trim()) {
        ctx.fillStyle = 'rgba(198,166,103,0.16)';
        ctx.strokeStyle = '#C6A667';
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, 180, 965, W - 360, 118, 20);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#E5D3A3';
        ctx.font = '600 22px system-ui, -apple-system, sans-serif';
        ctx.fillText('NHẬP MÃ ƯU ĐÃI KHI ĐẶT ĐƠN', W / 2, 1008);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 42px monospace';
        ctx.fillText(posterVoucher.trim().toUpperCase(), W / 2, 1060);
      }

      // Bottom UTM & brand signoff
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 20px monospace';
      ctx.fillText(`Đích đến: ${destPath} · Nguồn: ${utmSource}`, W / 2, 1165);

      ctx.fillStyle = '#C6A667';
      ctx.font = '700 24px system-ui, -apple-system, sans-serif';
      ctx.fillText('100% CÀ PHÊ RANG MỘC NGUYÊN CHẤT · ROARCOFFEE.VN', W / 2, 1235);
      ctx.textAlign = 'left';
    };

    void renderPoster();
    return () => {
      cancelled = true;
    };
  }, [kitMode, posterHeadline, posterCta, posterVoucher, fullUtmUrl, destPath, utmSource]);

  // ===== C. VCARD (.vcf + PNG) & CAMPAIGN AVATAR FRAME =====
  const [repName, setRepName] = useState('Nguyễn Minh Khôi');
  const [repTitle, setRepTitle] = useState('Giám đốc Phát triển B2B · ROAR COFFEE®');
  const [repPhone, setRepPhone] = useState('0909888666');
  const [repEmail, setRepEmail] = useState('b2b@roarcoffee.vn');
  const [repWebsite, setRepWebsite] = useState('https://roarcoffee.vn');
  const [repAddress, setRepAddress] = useState('Xưởng Rang ROAR, TP. Thủ Đức, TP.HCM');
  const vcardCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [avatarSrc, setAvatarSrc] = useState<string>(() =>
    products?.[0]?.image_url ? resolveMediaUrl(products[0].image_url) : ''
  );
  const [avatarBadgeText, setAvatarBadgeText] = useState('ROAR COFFEE® · MẺ RANG MỚI');
  const [avatarRingStyle, setAvatarRingStyle] = useState<'forest_gold' | 'b2b_official' | 'launch_red'>('forest_gold');
  const avatarCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const vcardPayload = useMemo(() => {
    return [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${repName}`,
      `ORG:ROAR COFFEE`,
      `TITLE:${repTitle}`,
      `TEL;TYPE=CELL:${repPhone}`,
      `EMAIL:${repEmail}`,
      `URL:${repWebsite}`,
      `ADR:;;${repAddress};;;;`,
      'END:VCARD',
    ].join('\n');
  }, [repName, repTitle, repPhone, repEmail, repWebsite, repAddress]);

  useEffect(() => {
    if (kitMode !== 'vcard_avatar') return;
    let cancelled = false;
    const renderVcard = async () => {
      const canvas = vcardCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = 1050;
      const H = 600;
      canvas.width = W;
      canvas.height = H;

      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#003D25');
      grad.addColorStop(1, '#0F1814');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(198,166,103,0.45)';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 24);
      ctx.stroke();

      // Left brand + details
      ctx.fillStyle = '#C6A667';
      ctx.font = '800 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('ROAR COFFEE® · OFFICIAL B2B CARD', 68, 98);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 46px system-ui, -apple-system, sans-serif';
      ctx.fillText(repName || 'ROAR Representative', 68, 178);

      ctx.fillStyle = '#D1FAE5';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(repTitle, 68, 220);

      ctx.fillStyle = '#C6A667';
      ctx.fillRect(68, 250, 120, 4);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '500 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(`Hotline / Zalo: ${repPhone}`, 68, 316);
      ctx.fillText(`Email: ${repEmail}`, 68, 360);
      ctx.fillText(`Web: ${repWebsite}`, 68, 404);
      drawWrappedText(ctx, `Địa chỉ: ${repAddress}`, 68, 448, 560, 32, 2);

      // Right QR
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 686, 124, 290, 290, 22);
      ctx.fill();
      try {
        const qrDataUrl = await QRCode.toDataURL(vcardPayload, {
          width: 256,
          margin: 1,
          color: { dark: '#002B19', light: '#FFFFFF' },
        });
        const qrImg = await loadImage(qrDataUrl);
        if (cancelled) return;
        ctx.drawImage(qrImg, 703, 141, 256, 256);
      } catch {
        // ignore
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#C6A667';
      ctx.font = '700 18px system-ui, -apple-system, sans-serif';
      ctx.fillText('QUÉT QR LƯU DANH BẠ', 831, 452);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 15px system-ui, -apple-system, sans-serif';
      ctx.fillText('Tự động lưu trên iOS & Android', 831, 480);
      ctx.textAlign = 'left';
    };

    void renderVcard();
    return () => {
      cancelled = true;
    };
  }, [kitMode, repName, repTitle, repPhone, repEmail, repWebsite, repAddress, vcardPayload]);

  useEffect(() => {
    if (kitMode !== 'vcard_avatar') return;
    let cancelled = false;
    const renderAvatar = async () => {
      const canvas = avatarCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const S = 1080;
      canvas.width = S;
      canvas.height = S;

      const palette =
        avatarRingStyle === 'b2b_official'
          ? { bg: '#0F172A', ring: '#C6A667', ribbon: '#003D25', text: '#FFFFFF' }
          : avatarRingStyle === 'launch_red'
          ? { bg: '#2B0A0A', ring: '#F59E0B', ribbon: '#991B1B', text: '#FEF3C7' }
          : { bg: '#003D25', ring: '#C6A667', ribbon: '#002617', text: '#FFFFFF' };

      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, S, S);

      // Circular photo clip
      ctx.save();
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, 460, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      if (avatarSrc) {
        try {
          const img = await loadImage(avatarSrc);
          if (cancelled) return;
          const scale = Math.max(920 / img.width, 920 / img.height);
          const drawW = img.width * scale;
          const drawH = img.height * scale;
          ctx.drawImage(img, (S - drawW) / 2, (S - drawH) / 2, drawW, drawH);
        } catch {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(80, 80, 920, 920);
        }
      } else {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(80, 80, 920, 920);
      }
      ctx.restore();

      // Gold outer ring
      ctx.strokeStyle = palette.ring;
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, 470, 0, Math.PI * 2);
      ctx.stroke();

      // Bottom campaign ribbon
      ctx.fillStyle = palette.ribbon;
      drawRoundedRect(ctx, 130, 855, S - 260, 120, 60);
      ctx.fill();
      ctx.strokeStyle = palette.ring;
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = palette.text;
      ctx.font = '800 34px system-ui, -apple-system, sans-serif';
      ctx.fillText(avatarBadgeText.toUpperCase().slice(0, 34), S / 2, 928);
      ctx.textAlign = 'left';
    };

    void renderAvatar();
    return () => {
      cancelled = true;
    };
  }, [kitMode, avatarSrc, avatarBadgeText, avatarRingStyle]);

  const downloadCanvasPng = (ref: React.RefObject<HTMLCanvasElement | null>, filename: string) => {
    const canvas = ref.current;
    if (!canvas) return;
    try {
      const link = document.createElement('a');
      link.download = filename;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast(`Đã xuất file ${filename} (PNG độ phân giải cao)!`);
    } catch {
      showToast('Ảnh tải từ nguồn ngoài bị giới hạn CORS — vui lòng tải ảnh từ máy tính để xuất PNG.');
    }
  };

  const downloadVcfFile = () => {
    const blob = new Blob([vcardPayload], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `roar-contact-${repName.toLowerCase().replace(/\s+/g, '-')}.vcf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Đã tải tệp danh thiếp số .VCF!');
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarSrc(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const toggleProductId = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 6) {
        showToast('Bảng giá hiển thị đẹp nhất với tối đa 6 sản phẩm nổi bật.');
        return prev;
      }
      return [...prev, id];
    });
  };

  return (
    <div className="space-y-5">
      {/* Mode Switcher */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'pricelist' as const, label: 'Bảng Giá Lẻ / Sỉ PNG', icon: FileSpreadsheet },
            { id: 'qr_poster' as const, label: 'Poster QR + UTM Quầy / Bao Bì', icon: QrCode },
            { id: 'vcard_avatar' as const, label: 'Danh Thiếp vCard & Khung Avatar', icon: Contact },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setKitMode(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
                  kitMode === item.id
                    ? 'bg-[#00552B] text-white'
                    : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 text-[#C6A667]" />
                {item.label}
              </button>
            );
          })}
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          QR thật quét trực tiếp bằng camera · Xuất PNG 1080p & tệp .VCF
        </span>
      </div>

      {/* MODE A: MENU & BẢNG GIÁ PNG */}
      {kitMode === 'pricelist' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Thiết kế Menu & Bảng Giá Sỉ/Lẻ (1080×1350)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tự động đồng bộ giá sản phẩm ROAR, tính chiết khấu theo bậc sỉ và gắn mã QR đặt hàng.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Bậc giá áp dụng</label>
              <div className="grid grid-cols-2 gap-2">
                {TIER_PRESETS.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setTierId(tier.id)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                      tierId === tier.id
                        ? 'border-[#00552B] bg-[#00552B]/10 text-[#00552B] dark:border-[#C6A667] dark:bg-[#C6A667]/15 dark:text-[#C6A667]'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Phong cách màu sắc</label>
              <div className="grid grid-cols-3 gap-2">
                {PRICELIST_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      themeId === t.id
                        ? 'border-[#00552B] bg-[#00552B] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Tiêu đề & Hotline chân trang</label>
              <input
                type="text"
                value={priceHeadline}
                onChange={(e) => setPriceHeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={priceHotline}
                onChange={(e) => setPriceHotline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Chọn sản phẩm lên bảng giá (tối đa 6)
                </span>
                <span className="font-mono text-slate-500 tabular-nums">{selectedProducts.length}/6</span>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {products.slice(0, 14).map((p) => {
                  const idStr = String(p.id);
                  const checked = selectedIds.includes(idStr);
                  return (
                    <button
                      key={idStr}
                      type="button"
                      onClick={() => toggleProductId(idStr)}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                        checked
                          ? 'border-[#00552B] bg-[#00552B]/10 dark:border-[#C6A667] dark:bg-[#C6A667]/10'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512]'
                      }`}
                    >
                      <span className="truncate font-semibold text-slate-900 dark:text-white">{p.name}</span>
                      <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                        {formatVnd(Number(p.price || 0))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => downloadCanvasPng(priceCanvasRef, `roar-bang-gia-${activeTier.id}.png`)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white py-2.5 px-4 text-xs font-bold transition"
            >
              <Download className="w-4 h-4 text-[#C6A667]" />
              Tải Bảng Giá PNG (1080×1350)
            </button>
          </div>

          <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#0E1512] p-5 flex flex-col items-center">
            <canvas
              ref={priceCanvasRef}
              className="w-full max-w-[440px] rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800"
            />
          </div>
        </div>
      )}

      {/* MODE B: TOUCHPOINT POSTER QR + UTM */}
      {kitMode === 'qr_poster' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Poster Điểm Chạm QR + Tracking UTM (1080×1350)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Dùng in standee quầy bar, thẻ cảm ơn trong hộp hàng, hoặc dán trực tiếp lên bao bì.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Trang đích khi khách quét QR</label>
              <select
                value={destPath}
                onChange={(e) => {
                  const next = e.target.value;
                  setDestPath(next);
                  const found = TOUCHPOINT_DESTINATIONS.find((d) => d.path === next);
                  if (found) {
                    setPosterHeadline(found.defaultHeadline);
                    setPosterCta(found.defaultCta);
                  }
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-semibold"
              >
                {TOUCHPOINT_DESTINATIONS.map((d) => (
                  <option key={d.path} value={d.path}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">utm_source</label>
                <input
                  type="text"
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">utm_campaign</label>
                <input
                  type="text"
                  value={utmCampaign}
                  onChange={(e) => setUtmCampaign(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Nội dung hiển thị trên Poster</label>
              <input
                type="text"
                value={posterHeadline}
                onChange={(e) => setPosterHeadline(e.target.value)}
                placeholder="Tiêu đề chính..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-semibold"
              />
              <input
                type="text"
                value={posterCta}
                onChange={(e) => setPosterCta(e.target.value)}
                placeholder="Lời kêu gọi hành động..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={posterVoucher}
                onChange={(e) => setPosterVoucher(e.target.value)}
                placeholder="Mã giảm giá (bỏ trống nếu không dùng)"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-mono uppercase"
              />
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-[#0E1512] border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500">Liên kết UTM gắn trong QR:</div>
              <div className="text-[11px] font-mono text-slate-800 dark:text-slate-200 break-all">{fullUtmUrl}</div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadCanvasPng(posterCanvasRef, `roar-qr-poster-${utmSource}.png`)}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white py-2.5 px-4 text-xs font-bold whitespace-nowrap transition"
              >
                <Download className="w-4 h-4 text-[#C6A667]" />
                Tải Poster QR PNG
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(fullUtmUrl);
                  setCopiedUrl(true);
                  setTimeout(() => setCopiedUrl(false), 1800);
                  showToast('Đã sao chép đường dẫn UTM!');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                Sao chép Link
              </button>
            </div>
          </div>

          <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#0E1512] p-5 flex flex-col items-center">
            <canvas
              ref={posterCanvasRef}
              className="w-full max-w-[440px] rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800"
            />
          </div>
        </div>
      )}

      {/* MODE C: VCARD (.vcf + PNG) & CAMPAIGN AVATAR FRAME */}
      {kitMode === 'vcard_avatar' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* vCard Generator */}
          <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Danh Thiếp Số QR B2B (vCard .VCF & PNG)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Khách hàng / chủ quán quét mã QR để lưu ngay SĐT & Email vào danh bạ điện thoại.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={downloadVcfFile}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#00552B]/30 bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667] px-3 py-2 text-xs font-bold whitespace-nowrap"
                >
                  <Contact className="w-3.5 h-3.5" />
                  Tải .VCF
                </button>
                <button
                  type="button"
                  onClick={() => downloadCanvasPng(vcardCanvasRef, `roar-vcard-${repPhone}.png`)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-[#C6A667]" />
                  Tải Card PNG
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={repName}
                onChange={(e) => setRepName(e.target.value)}
                placeholder="Họ và tên"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-semibold"
              />
              <input
                type="text"
                value={repTitle}
                onChange={(e) => setRepTitle(e.target.value)}
                placeholder="Chức danh"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={repPhone}
                onChange={(e) => setRepPhone(e.target.value)}
                placeholder="Số điện thoại / Zalo"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-mono"
              />
              <input
                type="email"
                value={repEmail}
                onChange={(e) => setRepEmail(e.target.value)}
                placeholder="Email công việc"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={repWebsite}
                onChange={(e) => setRepWebsite(e.target.value)}
                placeholder="Website"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={repAddress}
                onChange={(e) => setRepAddress(e.target.value)}
                placeholder="Địa chỉ xưởng / showroom"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs"
              />
            </div>

            <div className="rounded-2xl bg-slate-100/70 dark:bg-[#0E1512] p-3 flex justify-center">
              <canvas
                ref={vcardCanvasRef}
                className="w-full max-w-[560px] rounded-xl shadow-md border border-slate-200 dark:border-slate-800"
              />
            </div>
          </div>

          {/* Campaign Avatar Frame */}
          <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Khung Avatar Chiến Dịch (1080×1080)</h3>
            </div>

            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:border-[#00552B] transition w-full justify-center">
                <Upload className="w-4 h-4 text-[#C6A667]" />
                Tải ảnh chân dung / logo từ máy tính
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>

              <input
                type="text"
                value={avatarBadgeText}
                onChange={(e) => setAvatarBadgeText(e.target.value)}
                placeholder="Dòng chữ trên dải khung chiến dịch..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-semibold"
              />

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'forest_gold' as const, label: 'ROAR Gold' },
                  { id: 'b2b_official' as const, label: 'B2B Partner' },
                  { id: 'launch_red' as const, label: 'Flash Sale' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setAvatarRingStyle(st.id)}
                    className={`rounded-lg py-1.5 text-xs font-bold border transition ${
                      avatarRingStyle === st.id
                        ? 'border-[#00552B] bg-[#00552B] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-100/70 dark:bg-[#0E1512] p-3 flex justify-center">
              <canvas
                ref={avatarCanvasRef}
                className="w-full max-w-[280px] rounded-2xl shadow-md border border-slate-200 dark:border-slate-800"
              />
            </div>

            <button
              type="button"
              onClick={() => downloadCanvasPng(avatarCanvasRef, `roar-avatar-frame-${avatarRingStyle}.png`)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white py-2.5 px-4 text-xs font-bold transition"
            >
              <Download className="w-4 h-4 text-[#C6A667]" />
              Tải Avatar Chiến Dịch PNG
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

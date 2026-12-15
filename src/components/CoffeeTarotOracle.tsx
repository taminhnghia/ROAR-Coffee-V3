import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Coffee,
  Copy,
  Download,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Tag,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type Product, useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from './MediaImage';
import { gameSound } from './games/RoarGamesSound';

interface TarotCardDef {
  id: string;
  roman: string;
  mood: 'focus' | 'creative' | 'chill' | 'power';
  titleVi: string;
  titleEn: string;
  archetypeVi: string;
  archetypeEn: string;
  fortuneVi: string;
  fortuneEn: string;
  brewTipVi: string;
  brewTipEn: string;
  luckyTime: string;
  flavorVi: string;
  flavorEn: string;
  productMatchKeywords: string[];
  accentHex: string;
}

const TAROT_DECK: TarotCardDef[] = [
  {
    id: 'dawn-roaster',
    roman: 'I',
    mood: 'focus',
    titleVi: 'Người Gác Lò Bình Minh',
    titleEn: 'The Dawn Roaster',
    archetypeVi: 'Tỉnh Táo · Quyết Đoán',
    archetypeEn: 'Sharp · Decisive',
    fortuneVi: 'Một ý tưởng lớn sẽ gõ cửa trước 10h sáng. Đừng chần chừ — sự tập trung sắc bén hôm nay giúp bạn giải quyết gọn gàng việc khó nhất tuần.',
    fortuneEn: 'A breakthrough idea arrives before 10 AM. Stay locked in — sharp focus today clears your hardest milestone of the week.',
    brewTipVi: 'Phin nhôm truyền thống 22g · Ủ 40 giây · Thưởng thức đen đá ít đường.',
    brewTipEn: 'Traditional 22g Phin · 40s bloom · Iced black coffee with light sweetness.',
    luckyTime: '07:45 – 09:30',
    flavorVi: 'Sô-cô-la đắng · Hạnh nhân rang · Hậu ngọt kéo dài',
    flavorEn: 'Dark chocolate · Roasted almond · Lingering sweet finish',
    productMatchKeywords: ['lion', 'phin', 'dam-bold', 'robusta'],
    accentHex: '#C6A667',
  },
  {
    id: 'highland-tiger',
    roman: 'II',
    mood: 'power',
    titleVi: 'Mãnh Hổ Cao Nguyên',
    titleEn: 'The Highland Tiger',
    archetypeVi: 'Bản Lĩnh · Dẫn Đầu',
    archetypeEn: 'Fearless · Commanding',
    fortuneVi: 'Ngày tuyệt vời để chốt thỏa thuận hoặc trình bày kế hoạch táo bạo. Khí chất tự tin của bạn sẽ thuyết phục cả những người khó tính nhất.',
    fortuneEn: 'An auspicious day to close a deal or pitch a bold vision. Your steady conviction wins over even the toughest room.',
    brewTipVi: 'Double Espresso 18g chiết xuất 28 giây · Crema dày màu cánh gián.',
    brewTipEn: '18g Double Espresso · 28s extraction · Thick tiger-stripe crema.',
    luckyTime: '08:30 – 10:15',
    flavorVi: 'Caramel cháy · Gia vị ấm · Body dày bùng nổ',
    flavorEn: 'Burnt caramel · Warm spice · Full-bodied punch',
    productMatchKeywords: ['tiger', 'espresso', 'culi', 'robusta'],
    accentHex: '#D99B52',
  },
  {
    id: 'velvet-alchemist',
    roman: 'III',
    mood: 'creative',
    titleVi: 'Nhà Giả Kim Nhung Mịn',
    titleEn: 'The Velvet Alchemist',
    archetypeVi: 'Sáng Tạo · Bay Bổng',
    archetypeEn: 'Inventive · Fluid',
    fortuneVi: 'Một cuộc trò chuyện ngẫu nhiên chiều nay sẽ mở ra cánh cửa mới. Hãy giữ tâm trí cởi mở và ghi chép lại mọi tia sáng cảm hứng.',
    fortuneEn: 'An unexpected afternoon conversation opens a fresh path. Keep your mind open and capture every spark of inspiration.',
    brewTipVi: 'Latte sữa yến mạch hoặc Bạc Xỉu ít ngọt · Nhiệt độ sữa 62°C.',
    brewTipEn: 'Oat milk latte or light Bac Xiu · Silky 62°C microfoam.',
    luckyTime: '13:30 – 15:00',
    flavorVi: 'Hạt phỉ · Vani dịu · Hương hoa cà phê thanh thoát',
    flavorEn: 'Hazelnut · Soft vanilla · Delicate coffee blossom',
    productMatchKeywords: ['fox', 'arabica', 'espresso-gold'],
    accentHex: '#E0B973',
  },
  {
    id: 'quiet-monk',
    roman: 'IV',
    mood: 'chill',
    titleVi: 'Thiền Sư Phố Núi',
    titleEn: 'The Highland Monk',
    archetypeVi: 'Tĩnh Lặng · Cân Bằng',
    archetypeEn: 'Centered · Balanced',
    fortuneVi: 'Chậm lại một nhịp chính là cách đi nhanh nhất hôm nay. Một tách Pour-Over ấm nóng sẽ đưa bạn trở về trạng thái minh mẫn tuyệt đối.',
    fortuneEn: 'Slowing down one beat is the fastest move today. A warm Pour-Over restores complete clarity and inner calm.',
    brewTipVi: 'V60 tỷ lệ 1:16 · Nước 91°C · Rót 3 nhịp chậm đều tay.',
    brewTipEn: 'V60 1:16 ratio · 91°C water · Three steady concentric pours.',
    luckyTime: '09:30 – 11:00',
    flavorVi: 'Trà ô long · Vỏ cam vàng · Chua thanh mật ong',
    flavorEn: 'Oolong tea · Citrus zest · Honeyed bright acidity',
    productMatchKeywords: ['arabica', 'cau-dat', 'signature'],
    accentHex: '#7CE0A8',
  },
  {
    id: 'golden-eagle',
    roman: 'V',
    mood: 'power',
    titleVi: 'Đại Bàng Săn Đỉnh',
    titleEn: 'The Golden Eagle',
    archetypeVi: 'Tầm Nhìn · Đột Phá',
    archetypeEn: 'Visionary · Unstoppable',
    fortuneVi: 'Tài lộc và cơ hội đang xoay về phía những người dám nhìn xa. Hãy đầu tư thời gian cho mục tiêu 6 tháng tới thay vì vụn vặt.',
    fortuneEn: 'Momentum favors long-range thinkers today. Invest your best hours into your 6-month leap rather than small distractions.',
    brewTipVi: 'Americano đá từ hạt rang vừa · Giữ trọn tầng hương thảo mộc.',
    brewTipEn: 'Iced Americano from medium roast · Crisp herbal clarity.',
    luckyTime: '10:00 – 11:30',
    flavorVi: 'Ca cao nguyên chất · Mận chín · Hậu vị sang trọng',
    flavorEn: 'Pure cacao · Ripe plum · Noble clean finish',
    productMatchKeywords: ['eagle', 'espresso-gold', 'signature-reserve'],
    accentHex: '#D8BA7D',
  },
  {
    id: 'dalat-muse',
    roman: 'VI',
    mood: 'chill',
    titleVi: 'Nàng Thơ Mưa Đà Lạt',
    titleEn: 'The Da Lat Rain Muse',
    archetypeVi: 'Dịu Dàng · Sâu Lắng',
    archetypeEn: 'Poetic · Reflective',
    fortuneVi: 'Một tin nhắn ấm áp từ người cũ hoặc đồng nghiệp thân thiết sẽ làm sáng bừng buổi chiều. Đừng quên tự thưởng cho mình một khoảng nghỉ xứng đáng.',
    fortuneEn: 'A warm message from a dear friend or colleague brightens your afternoon. Treat yourself to a well-earned slow pause.',
    brewTipVi: 'Cold Brew ủ lạnh 14 tiếng · Thêm 1 lát cam vàng tươi.',
    brewTipEn: '14-hour Cold Brew · Serve over clear ice with a fresh orange twist.',
    luckyTime: '15:00 – 17:00',
    flavorVi: 'Đào chín · Mật hoa rừng · Ngọt dịu thanh mát',
    flavorEn: 'Ripe peach · Forest nectar · Crisp sweet smoothness',
    productMatchKeywords: ['arabica', 'instant-gold', 'fox'],
    accentHex: '#9FD9B8',
  },
  {
    id: 'espresso-maverick',
    roman: 'VII',
    mood: 'creative',
    titleVi: 'Kẻ Phá Cách Espresso',
    titleEn: 'The Espresso Maverick',
    archetypeVi: 'Độc Bản · Năng Lượng',
    archetypeEn: 'Original · Electric',
    fortuneVi: 'Hôm nay là ngày để phá bỏ lối mòn. Thử một công thức pha mới hoặc một hướng tiếp cận khác biệt — kết quả sẽ vượt kỳ vọng!',
    fortuneEn: 'Today rewards breaking routine. Try a new recipe or an unconventional angle — the outcome will exceed expectations.',
    brewTipVi: 'Espresso Tonic · 1 shot Espresso nóng rót chậm trên nước tonic lạnh.',
    brewTipEn: 'Espresso Tonic · Fresh hot shot layered slowly over chilled tonic.',
    luckyTime: '14:00 – 16:00',
    flavorVi: 'Quả mọng đỏ · Sô-cô-la sữa · Sảng khoái tức thì',
    flavorEn: 'Red berries · Milk chocolate · Instant bright lift',
    productMatchKeywords: ['instant-gold', 'espresso', 'honey'],
    accentHex: '#E5B263',
  },
  {
    id: 'midnight-panther',
    roman: 'VIII',
    mood: 'focus',
    titleVi: 'Báo Đen Tuyệt Phẩm',
    titleEn: 'The Midnight Panther',
    archetypeVi: 'Đẳng Cấp · Tinh Tuyển',
    archetypeEn: 'Refined · Rare',
    fortuneVi: 'Chất lượng vượt lên số lượng. Chỉ cần chọn đúng 1 việc quan trọng nhất và làm tới nơi tới chốn, hôm nay sẽ trở thành dấu ấn rực rỡ.',
    fortuneEn: 'Quality eclipses volume today. Choose your single highest-leverage craft and execute it flawlessly.',
    brewTipVi: 'Pha thủ công chậm rãi từ hạt Signature Reserve mới rang dưới 14 ngày.',
    brewTipEn: 'Slow artisan brew with Signature Reserve roasted under 14 days ago.',
    luckyTime: '08:00 – 10:00',
    flavorVi: 'Rượu vang nhẹ · Nho đen · Cacao thượng hạng',
    flavorEn: 'Fine wine notes · Blackcurrant · Artisan dark cacao',
    productMatchKeywords: ['signature-reserve', 'panther', 'reserve'],
    accentHex: '#C6A667',
  },
  {
    id: 'imperial-dragon',
    roman: 'IX',
    mood: 'power',
    titleVi: 'Rồng Thăng Long Khí Phách',
    titleEn: 'The Imperial Dragon',
    archetypeVi: 'Hưng Thịnh · Bứt Phá',
    archetypeEn: 'Sovereign · Ascending',
    fortuneVi: 'Vận khí đang lên như rồng gặp mây. Mọi dự định lớn bạn ấp ủ suốt thời gian qua đã hội tụ đủ thiên thời — hãy bước lên và dẫn dắt cuộc chơi!',
    fortuneEn: 'Your momentum ascends like a dragon through golden clouds. Every ambition you prepared now aligns — step forward and command the moment.',
    brewTipVi: 'Pour-Over V60 hoặc Espresso nguyên bản từ ROAR Rồng Thăng Long · Nước 92°C.',
    brewTipEn: 'V60 Pour-Over or Single Espresso with ROAR Imperial Dragon · 92°C water.',
    luckyTime: '08:00 – 10:30',
    flavorVi: 'Mật hoa rừng · Quả mọng đỏ · Cacao nhung mượt · Hậu ngọt vương giả',
    flavorEn: 'Wildflower honey · Red berries · Velvety cacao · Regal sweet finish',
    productMatchKeywords: ['rong-thang-long', 'dragon', 'signature-reserve'],
    accentHex: '#E6C272',
  },
];

const MOOD_FILTERS = [
  { id: 'all', vi: 'Tất cả năng lượng', en: 'All Vibes' },
  { id: 'focus', vi: 'Cần tỉnh táo gấp', en: 'Deep Focus' },
  { id: 'power', vi: 'Quyết định lớn', en: 'Bold Moves' },
  { id: 'creative', vi: 'Sáng tạo bay bổng', en: 'Creative Spark' },
  { id: 'chill', vi: 'Thư giãn nhẹ nhàng', en: 'Slow Chill' },
] as const;

const TAROT_VOUCHER_CODE = 'ROARTAROT15';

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
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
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

export const CoffeeTarotOracle: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, formatPrice, setPendingVoucherCode, showToast, user } = useStore();

  const [products, setProducts] = useState<Product[]>([]);
  const [mood, setMood] = useState<(typeof MOOD_FILTERS)[number]['id']>('all');
  const [drawnCard, setDrawnCard] = useState<TarotCardDef | null>(null);
  const [isFlipping, setIsFlipping] = useState(false);
  const [copiedVoucher, setCopiedVoucher] = useState(false);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [soundMuted, setSoundMuted] = useState(gameSound.muted);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        setProducts(
          list.filter((p) => p.status !== 'draft' && p.category !== 'green_bean' && !p.slug.startsWith('gift-voucher-'))
        );
      })
      .catch(() => {});
  }, []);

  const visibleDeck = useMemo(
    () => (mood === 'all' ? TAROT_DECK : TAROT_DECK.filter((c) => c.mood === mood)),
    [mood]
  );

  const matchedProduct = useMemo(() => {
    if (!drawnCard || products.length === 0) return null;
    for (const kw of drawnCard.productMatchKeywords) {
      const hit = products.find((p) => `${p.slug} ${p.name_vi} ${p.name_en}`.toLowerCase().includes(kw));
      if (hit) return hit;
    }
    return products[0];
  }, [drawnCard, products]);

  const handleDrawCard = (specificCard?: TarotCardDef) => {
    setIsFlipping(true);
    if (specificCard) {
      gameSound.tarotFlip();
    } else {
      gameSound.tarotShuffle();
    }
    const pool = visibleDeck.length > 0 ? visibleDeck : TAROT_DECK;
    const chosen = specificCard || pool[Math.floor(Math.random() * pool.length)];
    window.setTimeout(() => {
      setDrawnCard(chosen);
      setIsFlipping(false);
      gameSound.fortuneReveal();
    }, 320);
  };

  const handleApplyVoucher = () => {
    setPendingVoucherCode(TAROT_VOUCHER_CODE);
    navigator.clipboard?.writeText(TAROT_VOUCHER_CODE).catch(() => {});
    setCopiedVoucher(true);
    setTimeout(() => setCopiedVoucher(false), 2000);
    showToast(
      t(
        `Đã lưu & áp dụng mã ${TAROT_VOUCHER_CODE} (-15% tối đa 80.000₫) vào giỏ hàng!`,
        `Applied ${TAROT_VOUCHER_CODE} (15% OFF up to 80,000 VND) to your checkout!`
      )
    );
  };

  const handleAddRecommendedToCart = () => {
    if (!matchedProduct) return;
    const firstVar = matchedProduct.variants?.[0];
    addToCart({
      productId: matchedProduct.id,
      slug: matchedProduct.slug,
      sku: matchedProduct.sku,
      nameVi: matchedProduct.name_vi,
      nameEn: matchedProduct.name_en,
      variantLabel: firstVar?.label || '250g',
      unitPriceVnd: firstVar?.priceVnd || matchedProduct.price_vnd,
      unitPriceUsd: firstVar?.priceUsd || matchedProduct.price_usd,
      quantity: 1,
      imageKey: matchedProduct.image_key,
    });
    setPendingVoucherCode(TAROT_VOUCHER_CODE);
    showToast(
      t(
        `Đã thêm ${matchedProduct.name_vi} & tự động gắn mã ${TAROT_VOUCHER_CODE} (-15%)!`,
        `Added ${matchedProduct.name_en} & applied ${TAROT_VOUCHER_CODE} (-15%)!`
      )
    );
  };

  const handleDownloadStoryPng = () => {
    if (!drawnCard) return;
    setDownloadingPng(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Deep luxury forest emerald gradient background
      const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
      grad.addColorStop(0, '#07140E');
      grad.addColorStop(0.5, '#0B2418');
      grad.addColorStop(1, '#12100A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      // Subtle golden radial aura
      const glow = ctx.createRadialGradient(540, 560, 40, 540, 560, 520);
      glow.addColorStop(0, 'rgba(198,166,103,0.26)');
      glow.addColorStop(1, 'rgba(198,166,103,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 1080, 1920);

      // Outer gold hairline frame
      ctx.strokeStyle = 'rgba(198,166,103,0.55)';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, 56, 56, 968, 1808, 36);
      ctx.stroke();

      // Inner hairline frame
      ctx.strokeStyle = 'rgba(198,166,103,0.25)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, 80, 80, 920, 1760, 28);
      ctx.stroke();

      // Header brand
      ctx.textAlign = 'center';
      ctx.fillStyle = '#C6A667';
      ctx.font = '600 28px monospace';
      ctx.fillText('ROAR COFFEE® · QUẺ CÀ PHÊ HÔM NAY', 540, 170);

      ctx.fillStyle = 'rgba(248,245,239,0.65)';
      ctx.font = '500 24px sans-serif';
      const todayLabel = new Date().toLocaleDateString('vi-VN', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
      ctx.fillText(todayLabel.toUpperCase(), 540, 222);

      // Roman numeral medallion
      ctx.beginPath();
      ctx.arc(540, 390, 96, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(198,166,103,0.12)';
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#E6CC93';
      ctx.font = 'bold 64px Georgia, serif';
      ctx.fillText(drawnCard.roman, 540, 412);

      // Card Title
      ctx.fillStyle = '#F8F5EF';
      ctx.font = 'bold 58px Georgia, serif';
      ctx.fillText(lang === 'vi' ? drawnCard.titleVi : drawnCard.titleEn, 540, 568);

      ctx.fillStyle = drawnCard.accentHex;
      ctx.font = '600 30px monospace';
      ctx.fillText(
        (lang === 'vi' ? drawnCard.archetypeVi : drawnCard.archetypeEn).toUpperCase(),
        540,
        626
      );

      // Fortune panel
      drawRoundedRect(ctx, 118, 690, 844, 410, 28);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(198,166,103,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#F8F5EF';
      ctx.font = 'italic 36px Georgia, serif';
      const fortune = `“${lang === 'vi' ? drawnCard.fortuneVi : drawnCard.fortuneEn}”`;
      wrapCanvasText(ctx, fortune, 540, 790, 740, 56);

      // Coffee pairing panel
      drawRoundedRect(ctx, 118, 1145, 844, 340, 28);
      ctx.fillStyle = 'rgba(0,61,37,0.55)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(198,166,103,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#C6A667';
      ctx.font = '600 24px monospace';
      ctx.fillText('LY CÀ PHÊ CHÂN ÁI HÔM NAY', 540, 1212);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 42px sans-serif';
      const recName = matchedProduct
        ? lang === 'vi'
          ? matchedProduct.name_vi
          : matchedProduct.name_en
        : 'ROAR Signature Reserve';
      ctx.fillText(recName.slice(0, 34), 540, 1280);

      ctx.fillStyle = 'rgba(248,245,239,0.85)';
      ctx.font = '500 26px sans-serif';
      wrapCanvasText(
        ctx,
        lang === 'vi' ? drawnCard.flavorVi : drawnCard.flavorEn,
        540,
        1345,
        740,
        40
      );

      ctx.fillStyle = '#E6CC93';
      ctx.font = '600 24px monospace';
      ctx.fillText(`KHUNG GIỜ ĐẸP: ${drawnCard.luckyTime}`, 540, 1448);

      // Voucher footer strip
      drawRoundedRect(ctx, 118, 1530, 844, 165, 24);
      ctx.fillStyle = '#C6A667';
      ctx.fill();

      ctx.fillStyle = '#0E1512';
      ctx.font = '700 24px monospace';
      ctx.fillText('ĐẶC QUYỀN QUẺ CÀ PHÊ · GIẢM NGAY 15%', 540, 1592);

      ctx.font = '900 46px monospace';
      ctx.fillText(`CODE: ${TAROT_VOUCHER_CODE}`, 540, 1658);

      // Referral footer
      const refCode = user?.memberCode || 'ROARVIP';
      ctx.fillStyle = 'rgba(248,245,239,0.72)';
      ctx.font = '500 24px monospace';
      ctx.fillText(`roarcoffee.vn/tarot?ref=${refCode}`, 540, 1776);

      const link = document.createElement('a');
      link.download = `ROAR-Coffee-Tarot-${drawnCard.id}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();

      showToast(
        t(
          'Đã tải ảnh Story 9:16 siêu nét! Đăng lên Instagram / TikTok / Zalo khoe quẻ ngay nhé.',
          'Downloaded 9:16 Story PNG card! Share your coffee reading on Instagram or TikTok.'
        )
      );
    } finally {
      setDownloadingPng(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('QUẺ CÀ PHÊ HÀNG NGÀY · STORY 9:16 + VOUCHER -15%', 'DAILY COFFEE TAROT · 9:16 STORY + 15% VOUCHER')}</span>
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Rút Quẻ “Hôm Nay Uống Gì?”', 'Draw Your Daily Coffee Tarot')}
          </h2>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 max-w-2xl">
            {t(
              'Chọn tâm trạng hôm nay rồi lật 1 lá bài Tarot Cao Nguyên để nhận thông điệp ngày mới, gợi ý ly cà phê chân ái, ảnh Story 9:16 cực chất và mã ưu đãi 15%.',
              'Pick your vibe and flip a Highland Tarot card to reveal your daily fortune, ideal ROAR pairing, a 9:16 Story card PNG, and an instant 15% voucher.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              gameSound.muted = !soundMuted;
              setSoundMuted(gameSound.muted);
            }}
            title={soundMuted ? t('Bật âm thanh lật bài', 'Unmute tarot audio') : t('Tắt âm thanh', 'Mute audio')}
            className="p-3 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#C6A667] hover:border-[#C6A667] cursor-pointer transition"
            aria-label={t('Bật tắt âm thanh', 'Toggle sound')}
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => handleDrawCard()}
            className="px-5 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${isFlipping ? 'animate-spin' : ''}`} />
            <span>{drawnCard ? t('Rút Lá Bài Khác', 'Draw Another Card') : t('Rút Quẻ Ngẫu Nhiên', 'Draw Random Card')}</span>
          </button>
        </div>
      </div>

      {/* Mood Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {MOOD_FILTERS.map((m) => {
          const active = mood === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMood(m.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                active
                  ? 'bg-[#00552B] text-white border-[#00552B] dark:bg-[#C6A667] dark:text-[#0E1512] dark:border-[#C6A667]'
                  : 'bg-white dark:bg-[#16221C] text-[#202020]/75 dark:text-[#F1EFEA]/80 border-[#202020]/10 dark:border-white/10 hover:border-[#C6A667]'
              }`}
            >
              {t(m.vi, m.en)}
            </button>
          );
        })}
      </div>

      {/* Interactive Card Spread + Revealed Reading */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 9-card Celestial Highland Mystery Deck */}
        <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {visibleDeck.map((card) => {
            const isSelected = drawnCard?.id === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleDrawCard(card)}
                className={`group relative rounded-xl p-3.5 text-left border transition-all duration-300 cursor-pointer overflow-hidden ${
                  isSelected
                    ? 'bg-gradient-to-br from-[#0A3A24] via-[#0F241A] to-[#1A150B] text-[#F8F5EF] border-[#E6C783] shadow-[0_10px_24px_rgba(198,166,103,0.22)] -translate-y-0.5'
                    : 'bg-gradient-to-br from-[#13201A] via-[#0D1713] to-[#0A110E] text-[#F8F5EF] border-[#C6A667]/30 hover:border-[#E6C783] hover:-translate-y-1 hover:shadow-lg'
                }`}
              >
                {/* Delicate Gold Corner Filigree */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1.5 rounded-lg border border-[#C6A667]/20 group-hover:border-[#C6A667]/45 transition-colors"
                />
                <div className="relative z-10 flex items-center justify-between text-[10px] font-mono text-[#E6C783]">
                  <span className="font-bold">{card.roman}</span>
                  <span className="opacity-75">✦</span>
                </div>
                <div className="relative z-10 my-4 flex flex-col items-center text-center space-y-1.5">
                  <div
                    className={`w-11 h-11 rounded-full border flex items-center justify-center font-serif text-base font-bold transition-transform duration-300 group-hover:scale-105 ${
                      isSelected
                        ? 'border-[#E6C783] bg-[#C6A667]/25 text-[#FFF2CE]'
                        : 'border-[#C6A667]/50 bg-[#C6A667]/10 text-[#E6CC93]'
                    }`}
                  >
                    {card.roman}
                  </div>
                  <p className="text-[11px] font-bold leading-snug line-clamp-2 min-h-[28px] flex items-center">
                    {isSelected ? t(card.titleVi, card.titleEn) : t('Chạm để lật quẻ', 'Tap to Reveal')}
                  </p>
                </div>
                <p className="relative z-10 text-[9px] font-mono text-center uppercase tracking-wider text-white/60 truncate">
                  {t(card.archetypeVi, card.archetypeEn)}
                </p>
              </button>
            );
          })}
        </div>

        {/* Right: Reading Result & Action Panel */}
        <div className="lg:col-span-7">
          {!drawnCard ? (
            <div className="rounded-2xl border border-dashed border-[#C6A667]/50 bg-white dark:bg-[#16221C] p-10 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-[#00552B]/10 dark:bg-[#C6A667]/15 border border-[#C6A667]/40 flex items-center justify-center">
                <Coffee className="w-7 h-7 text-[#00552B] dark:text-[#C6A667]" />
              </div>
              <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('Chọn 1 lá bài bất kỳ bên cạnh để mở thông điệp hôm nay', 'Select any card on the left to unveil today’s reading')}
              </h3>
              <p className="text-sm text-[#202020]/65 dark:text-[#F1EFEA]/65 max-w-md mx-auto">
                {t(
                  'Mỗi quẻ đi kèm công thức pha chuẩn vị, gợi ý dòng hạt hợp năng lượng và mã giảm giá 15% độc quyền.',
                  'Each reading unlocks a tailored brew recipe, matched ROAR blend, downloadable 9:16 Story PNG, and a 15% voucher.'
                )}
              </p>
            </div>
          ) : (
            <div
              className={`rounded-2xl border border-[#C6A667]/55 bg-gradient-to-br from-[#0F241A] via-[#0B1611] to-[#17130B] text-[#F8F5EF] p-6 sm:p-8 shadow-xl space-y-6 transition-opacity duration-300 ${
                isFlipping ? 'opacity-30' : 'opacity-100'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#C6A667]">
                    LÁ BÀI SỐ {drawnCard.roman} · {t(drawnCard.archetypeVi, drawnCard.archetypeEn)}
                  </p>
                  <h3 className="mt-1 text-2xl sm:text-3xl font-serif font-bold text-white">
                    {t(drawnCard.titleVi, drawnCard.titleEn)}
                  </h3>
                </div>
                <div className="text-right font-mono text-xs text-white/75 tabular-nums">
                  <span className="block text-[10px] uppercase tracking-wider text-[#C6A667]">
                    {t('Khung giờ vàng', 'Lucky Brew Window')}
                  </span>
                  <span className="font-bold text-white">{drawnCard.luckyTime}</span>
                </div>
              </div>

              <blockquote className="text-base sm:text-lg font-serif italic leading-relaxed text-[#F8F5EF]/95 border-l-2 border-[#C6A667] pl-4">
                “{t(drawnCard.fortuneVi, drawnCard.fortuneEn)}”
              </blockquote>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
                  <p className="font-mono uppercase tracking-wider text-[10px] text-[#C6A667]">
                    {t('Nốt hương hợp mệnh hôm nay', 'Today’s Tasting Notes')}
                  </p>
                  <p className="text-white/90 font-medium">{t(drawnCard.flavorVi, drawnCard.flavorEn)}</p>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
                  <p className="font-mono uppercase tracking-wider text-[10px] text-[#C6A667]">
                    {t('Gợi ý pha chế chuẩn gu', 'Barista Brew Tip')}
                  </p>
                  <p className="text-white/90 font-medium">{t(drawnCard.brewTipVi, drawnCard.brewTipEn)}</p>
                </div>
              </div>

              {/* Matched ROAR Product */}
              {matchedProduct && (
                <div className="rounded-xl bg-white/5 border border-[#C6A667]/30 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                  <Link
                    to={localePath(`/product/${matchedProduct.slug}`)}
                    className="w-16 h-20 rounded-lg overflow-hidden bg-black/40 shrink-0"
                  >
                    <MediaImage
                      imageKey={matchedProduct.image_key}
                      alt={matchedProduct.name_vi}
                      className="w-full h-full object-cover"
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-widest text-[#C6A667]">
                      {t('Sản phẩm chân ái cho quẻ này', 'Curated ROAR Pairing')}
                    </p>
                    <Link
                      to={localePath(`/product/${matchedProduct.slug}`)}
                      className="text-base font-bold text-white hover:text-[#E6CC93] block truncate"
                    >
                      {lang === 'vi' ? matchedProduct.name_vi : matchedProduct.name_en}
                    </Link>
                    <p className="text-xs font-mono text-[#E6CC93] font-semibold mt-0.5 tabular-nums">
                      {formatPrice(matchedProduct.price_vnd, matchedProduct.price_usd)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddRecommendedToCart}
                    className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#b59454] text-[#0E1512] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{t('Đặt ngay (-15%)', 'Add (-15%)')}</span>
                  </button>
                </div>
              )}

              {/* Voucher + 9:16 Story Download Actions */}
              <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Tag className="w-4 h-4 text-[#C6A667]" />
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-widest text-white/60">
                      {t('Mã đặc quyền quẻ hôm nay (-15%)', 'Unlocked Tarot Voucher (-15%)')}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold text-[#E6CC93] tracking-wider">
                        {TAROT_VOUCHER_CODE}
                      </span>
                      <button
                        type="button"
                        onClick={handleApplyVoucher}
                        className="text-xs font-semibold text-white/85 hover:text-[#E6CC93] underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedVoucher ? <Check className="w-3.5 h-3.5 text-[#7CE0A8]" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedVoucher ? t('Đã áp dụng', 'Applied') : t('Áp dụng ngay', 'Apply')}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={downloadingPng}
                  onClick={handleDownloadStoryPng}
                  className="px-4 py-2.5 rounded-xl border border-[#C6A667] text-[#E6CC93] hover:bg-[#C6A667]/15 font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {downloadingPng
                      ? t('Đang xuất ảnh...', 'Exporting...')
                      : t('Tải Ảnh Story 9:16 (PNG)', 'Download 9:16 Story PNG')}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

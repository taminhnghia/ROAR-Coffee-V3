import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Check, Compass, Download, ShoppingBag, Sliders } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from './MediaImage';
import { CoffeeCompareButton } from './CoffeeCompareBar';

interface FlavorNote {
  id: string;
  labelVi: string;
  labelEn: string;
  familyVi: string;
  familyEn: string;
  color: string;
  descVi: string;
  descEn: string;
  keywords: string[];
  scaSeed: [number, number, number, number, number, number]; // Aroma, Acidity, Sweetness, Body, Aftertaste, Balance
}

const SCA_AXES = [
  { key: 'aroma', vi: 'Hương thơm', en: 'Aroma' },
  { key: 'acidity', vi: 'Độ chua thanh', en: 'Acidity' },
  { key: 'sweetness', vi: 'Độ ngọt hậu', en: 'Sweetness' },
  { key: 'body', vi: 'Độ sánh (Body)', en: 'Body' },
  { key: 'aftertaste', vi: 'Hậu vị sâu', en: 'Aftertaste' },
  { key: 'balance', vi: 'Độ cân bằng', en: 'Balance' },
] as const;

const FLAVOR_NOTES: FlavorNote[] = [
  {
    id: 'dark-chocolate',
    labelVi: 'Socola Đen & Cacao',
    labelEn: 'Dark Chocolate & Cocoa',
    familyVi: 'Đậm & Sâu',
    familyEn: 'Deep & Bold',
    color: '#4A2C2A',
    descVi: 'Đậm vị cacao nguyên chất, hậu đắng thanh sang trọng — linh hồn của Robusta Đắk Lắk và Espresso chuẩn gu Việt.',
    descEn: 'Rich dark cocoa depth with a refined finish — signature of Central Highlands Robusta and bold espresso blends.',
    keywords: ['socola', 'chocolate', 'cacao', 'cocoa', 'robusta', 'đậm', 'phin', 'tiger', 'lion'],
    scaSeed: [8, 3, 7, 10, 9, 8],
  },
  {
    id: 'caramel',
    labelVi: 'Caramel & Đường Nâu',
    labelEn: 'Caramel & Brown Sugar',
    familyVi: 'Ngọt Bùi',
    familyEn: 'Sweet & Smooth',
    color: '#8B5A2B',
    descVi: 'Ngọt ấm từ phản ứng caramel hóa hạt chín cây 100%, đặc biệt nổi bật ở các lô sơ chế Honey.',
    descEn: 'Warm caramelized sweetness from 100% ripe-picked cherries, shining in Honey-processed lots.',
    keywords: ['caramel', 'mật ong', 'honey', 'đường', 'ngọt', 'sweet', 'espresso'],
    scaSeed: [8, 5, 10, 8, 9, 9],
  },
  {
    id: 'nutty',
    labelVi: 'Hạt Dẻ & Hạnh Nhân',
    labelEn: 'Hazelnut & Almond',
    familyVi: 'Béo Bùi',
    familyEn: 'Roasted Nutty',
    color: '#B5894C',
    descVi: 'Béo bùi tự nhiên, cân bằng hoàn hảo khi kết hợp cùng sữa đặc hoặc sữa tươi thanh trùng.',
    descEn: 'Toasted hazelnut warmth that pairs seamlessly with condensed milk or steamed microfoam.',
    keywords: ['hạt dẻ', 'hazelnut', 'hạnh nhân', 'almond', 'nut', 'bùi', 'culi', 'lion', 'wolf'],
    scaSeed: [8, 4, 8, 9, 8, 9],
  },
  {
    id: 'citrus',
    labelVi: 'Cam Quýt & Chanh Vàng',
    labelEn: 'Citrus & Lemon Zest',
    familyVi: 'Chua Thanh',
    familyEn: 'Bright & Fruity',
    color: '#C97B2E',
    descVi: 'Độ chua thanh tao đánh thức vị giác từ Arabica vùng cao 1.500m Cầu Đất & Sơn La.',
    descEn: 'Sparkling citrus clarity from 1,500m high-altitude Cau Dat and Son La Arabica.',
    keywords: ['cam', 'citrus', 'chanh', 'arabica', 'cầu đất', 'cbu', 'washed', 'fox', 'eagle'],
    scaSeed: [9, 10, 8, 6, 8, 8],
  },
  {
    id: 'floral',
    labelVi: 'Hoa Trắng & Trà Nhài',
    labelEn: 'White Blossom & Jasmine',
    familyVi: 'Hương Hoa',
    familyEn: 'Floral & Tea-like',
    color: '#2F6F4E',
    descVi: 'Thanh khiết như trà ô long, hương hoa cà phê trắng tinh tế cho gu Pour-Over V60 và Cold Brew.',
    descEn: 'Delicate jasmine blossom and clean tea-like elegance tailored to V60 Pour-Over and Cold Brew.',
    keywords: ['hoa', 'floral', 'jasmine', 'trà', 'tea', 'arabica', 'reserve', 'owl', 'black-panther'],
    scaSeed: [10, 8, 8, 5, 9, 9],
  },
  {
    id: 'berry',
    labelVi: 'Trái Cây Chín & Mật',
    labelEn: 'Ripe Berry & Stone Fruit',
    familyVi: 'Trái Cây',
    familyEn: 'Fruity Natural',
    color: '#8E3B46',
    descVi: 'Nốt quả mọng chín đỏ và mứt trái cây từ quy trình phơi giàn Natural chín mọng Tây Nguyên.',
    descEn: 'Lush ripe berry and stone fruit sweetness developed through raised-bed Natural drying.',
    keywords: ['trái cây', 'fruit', 'berry', 'natural', 'nat', 'mứt', 'reserve', 'măng đen'],
    scaSeed: [9, 8, 10, 7, 9, 8],
  },
  {
    id: 'spice',
    labelVi: 'Gia Vị & Tiêu Tây Nguyên',
    labelEn: 'Highland Spice & Pepper',
    familyVi: 'Bản Địa',
    familyEn: 'Terroir Spice',
    color: '#5C6B43',
    descVi: 'Cay nồng ấm áp và thơm thảo mộc núi rừng từ hạt Tiêu Đen, Tiêu Sọ và Culi peaberry tuyển chọn.',
    descEn: 'Aromatic highland warmth from Dak Lak black & white pepper and dense Culi peaberry lots.',
    keywords: ['tiêu', 'pepper', 'gia vị', 'spice', 'culi', 'thảo mộc', 'wood', 'gỗ'],
    scaSeed: [8, 4, 6, 9, 10, 7],
  },
  {
    id: 'cream',
    labelVi: 'Vani & Kem Béo Mịn',
    labelEn: 'Vanilla & Silky Crema',
    familyVi: 'Êm Mượt',
    familyEn: 'Creamy & Velvety',
    color: '#C6A667',
    descVi: 'Kết cấu sánh mịn, hương vani dịu ngọt — lý tưởng cho Latte, Bạc xỉu và cà phê hòa tan cao cấp.',
    descEn: 'Velvety mouthfeel with gentle vanilla notes — crafted for Latte, Bac Xiu, and premium instant lines.',
    keywords: ['vani', 'vanilla', 'kem', 'cream', 'sữa', 'milk', 'instant', 'hòa tan', 'gold', 'silver'],
    scaSeed: [8, 4, 9, 9, 8, 10],
  },
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function buildWedgePath(cx: number, cy: number, rInner: number, rOuter: number, startAngle: number, endAngle: number) {
  const p1 = polarToCartesian(cx, cy, rOuter, endAngle);
  const p2 = polarToCartesian(cx, cy, rOuter, startAngle);
  const p3 = polarToCartesian(cx, cy, rInner, startAngle);
  const p4 = polarToCartesian(cx, cy, rInner, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${p1.x} ${p1.y} A ${rOuter} ${rOuter} 0 ${largeArc} 0 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${rInner} ${rInner} 0 ${largeArc} 1 ${p4.x} ${p4.y} Z`;
}

function averageSeeds(notes: FlavorNote[]): number[] {
  if (notes.length === 0) return [8, 6, 8, 8, 8, 8];
  return [0, 1, 2, 3, 4, 5].map((idx) =>
    Math.round(notes.reduce((sum, n) => sum + n.scaSeed[idx], 0) / notes.length)
  );
}

function getTasteArchetype(scores: number[], isVi: boolean): { title: string; subtitle: string; brewTip: string } {
  const [, acidity, sweetness, body] = scores;
  if (body >= 8 && acidity <= 5) {
    return isVi
      ? {
          title: 'Nhà Chinh Phục Gu Đậm Sâu',
          subtitle: 'Đề cao thể chất dày sánh, crema hổ phách và hậu vị cacao kéo dài',
          brewTip: 'Phin truyền thống 1:4 · Espresso 9 Bar · 90–92°C',
        }
      : {
          title: 'Bold Heritage Connoisseur',
          subtitle: 'Values heavy syrupy body, thick crema, and lingering dark cocoa',
          brewTip: 'Phin 1:4 · 9-Bar Espresso · 90–92°C',
        };
  }
  if (acidity >= 8) {
    return isVi
      ? {
          title: 'Nghệ Nhân Hương Hoa & Chua Thanh',
          subtitle: 'Yêu sự trong trẻo của Arabica vùng cao Cầu Đất, hương hoa và trái cây tươi',
          brewTip: 'Pour-Over V60 1:16 · Cold Brew 14h · 92–94°C',
        }
      : {
          title: 'Highland Terroir Explorer',
          subtitle: 'Seeks crisp Cau Dat Arabica clarity, jasmine aroma, and stone-fruit sparkle',
          brewTip: 'V60 Pour-Over 1:16 · 14h Cold Brew · 92–94°C',
        };
  }
  if (sweetness >= 9) {
    return isVi
      ? {
          title: 'Tín Đồ Hậu Ngọt Mật Ong',
          subtitle: 'Ưu tiên nốt caramel chín mọng, êm dịu không gắt, cân bằng cả nóng lẫn đá',
          brewTip: 'Phin Honey · Latte Sữa Tươi · Moka Pot 91°C',
        }
      : {
          title: 'Honey-Sweet Velvet Palate',
          subtitle: 'Gravitates toward ripe caramel sweetness, silky finish, hot or iced',
          brewTip: 'Honey Phin · Flat White · Moka Pot 91°C',
        };
  }
  return isVi
    ? {
        title: 'Người Cân Bằng Hương Vị Chuẩn SCA',
        subtitle: 'Trân trọng cấu trúc hài hòa giữa hương thơm, độ ngọt và thể chất sạch sẽ',
        brewTip: 'AeroPress / Espresso Blend / Phin Hài Hòa · 91–92°C',
      }
    : {
        title: 'Balanced SCA Harmony Seeker',
        subtitle: 'Appreciates poised symmetry between aroma, sweetness, and clean body',
        brewTip: 'AeroPress / Balanced Espresso / Phin · 91–92°C',
      };
}

export const FlavorWheelExplorer: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const isVi = lang === 'vi';
  const { addToCart, formatPrice, showToast } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([FLAVOR_NOTES[0].id]);
  const [passportName, setPassportName] = useState<string>('');
  const [scaScores, setScaScores] = useState<number[]>(FLAVOR_NOTES[0].scaSeed);
  const [showPassportBuilder, setShowPassportBuilder] = useState<boolean>(false);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => setProducts((Array.isArray(list) ? list : []).filter((p) => p.status === 'active')))
      .catch(() => {});
  }, []);

  const selectedNotes = useMemo(
    () => FLAVOR_NOTES.filter((n) => selectedIds.includes(n.id)),
    [selectedIds]
  );

  const primaryNote = selectedNotes[0] || FLAVOR_NOTES[0];

  const toggleNote = (id: string) => {
    setSelectedIds((prev) => {
      let next: string[];
      if (prev.includes(id)) {
        if (prev.length === 1) return prev; // Keep at least 1 selected
        next = prev.filter((item) => item !== id);
      } else if (prev.length >= 3) {
        next = [...prev.slice(1), id];
      } else {
        next = [...prev, id];
      }
      const nextNotes = FLAVOR_NOTES.filter((n) => next.includes(n.id));
      setScaScores(averageSeeds(nextNotes));
      return next;
    });
  };

  const matchedProducts = useMemo(() => {
    const activeKeywords = Array.from(new Set(selectedNotes.flatMap((n) => n.keywords)));
    const scored = products
      .filter((p) => p.sub_category !== 'Gift Voucher')
      .map((p) => {
        const hay = `${p.name_vi} ${p.name_en} ${p.tasting_notes_vi} ${p.tasting_notes_en} ${p.coffee_type} ${p.processing_method} ${p.mascot_slug} ${p.category}`.toLowerCase();
        const score = activeKeywords.reduce((acc, kw) => acc + (hay.includes(kw) ? 1 : 0), 0);
        return { p, score };
      })
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score || (b.p.featured || 0) - (a.p.featured || 0));
    return scored.slice(0, 6).map((r) => r.p);
  }, [products, selectedNotes]);

  const archetype = useMemo(() => getTasteArchetype(scaScores, isVi), [scaScores, isVi]);
  const topMatch = matchedProducts[0];

  const downloadTastePassportPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient (Deep ROAR Forest)
    const grad = ctx.createLinearGradient(0, 0, 1080, 640);
    grad.addColorStop(0, '#002E1C');
    grad.addColorStop(0.55, '#004426');
    grad.addColorStop(1, '#0D2218');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 640);

    // Subtle Heritage Frame
    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, 1028, 588);
    ctx.strokeStyle = 'rgba(198,166,103,0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(38, 38, 1004, 564);

    // Header
    ctx.fillStyle = '#C6A667';
    ctx.font = '700 15px monospace';
    ctx.fillText('ROAR COFFEE® VIETNAM  ·  OFFICIAL COFFEE TASTE PASSPORT', 68, 86);

    const holder = passportName.trim() || (isVi ? 'Khách Quý ROAR' : 'ROAR Connoisseur');
    ctx.fillStyle = '#F8F5EF';
    ctx.font = '700 42px Georgia, serif';
    ctx.fillText(holder.slice(0, 28), 68, 146);

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 22px sans-serif';
    ctx.fillText(archetype.title, 68, 186);

    ctx.fillStyle = 'rgba(248,245,239,0.78)';
    ctx.font = '400 16px sans-serif';
    ctx.fillText(archetype.subtitle.slice(0, 66), 68, 218);

    // Flavor Pills (clean sharp rounded badges)
    let badgeX = 68;
    const badgeY = 250;
    selectedNotes.forEach((n) => {
      const label = isVi ? n.labelVi : n.labelEn;
      ctx.font = '600 14px sans-serif';
      const w = Math.min(260, ctx.measureText(label).width + 36);
      ctx.fillStyle = n.color;
      ctx.fillRect(badgeX, badgeY, w, 34);
      ctx.strokeStyle = 'rgba(248,245,239,0.35)';
      ctx.strokeRect(badgeX, badgeY, w, 34);
      ctx.fillStyle = '#F8F5EF';
      ctx.fillText(label, badgeX + 16, badgeY + 22);
      badgeX += w + 12;
    });

    // Brew Recommendation Box
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(68, 322, 540, 118);
    ctx.strokeStyle = 'rgba(198,166,103,0.45)';
    ctx.strokeRect(68, 322, 540, 118);
    ctx.fillStyle = '#C6A667';
    ctx.font = '700 12px monospace';
    ctx.fillText(isVi ? 'LÔ HẠT ROAR HỢP GU NHẤT #1' : '#1 MATCHED ROAR SIGNATURE LOT', 88, 352);
    ctx.fillStyle = '#F8F5EF';
    ctx.font = '700 22px sans-serif';
    const roastTitle = topMatch ? (isVi ? topMatch.name_vi : topMatch.name_en) : 'ROAR Espresso Heritage';
    ctx.fillText(roastTitle.slice(0, 38), 88, 386);
    ctx.fillStyle = 'rgba(248,245,239,0.78)';
    ctx.font = '400 14px sans-serif';
    ctx.fillText(`${isVi ? 'Pha chuẩn' : 'Ideal Brew'}: ${archetype.brewTip}`, 88, 418);

    // Footer metadata
    ctx.fillStyle = 'rgba(248,245,239,0.55)';
    ctx.font = '600 13px monospace';
    const stampDate = new Date().toLocaleDateString(isVi ? 'vi-VN' : 'en-US');
    ctx.fillText(`ROARCOFFEE.VN  ·  ISSUED ${stampDate}  ·  CENTRAL HIGHLANDS VIETNAM`, 68, 568);

    // Right: 6-Axis SCA Radar Chart
    const rcx = 825;
    const rcy = 320;
    const maxR = 148;

    // Grid rings
    [0.33, 0.66, 1].forEach((scale) => {
      ctx.beginPath();
      SCA_AXES.forEach((_, idx) => {
        const angle = (idx * 60 - 90) * (Math.PI / 180);
        const px = rcx + Math.cos(angle) * maxR * scale;
        const py = rcy + Math.sin(angle) * maxR * scale;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.strokeStyle = 'rgba(248,245,239,0.18)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });

    // Spokes + Labels
    SCA_AXES.forEach((axis, idx) => {
      const angle = (idx * 60 - 90) * (Math.PI / 180);
      const px = rcx + Math.cos(angle) * maxR;
      const py = rcy + Math.sin(angle) * maxR;
      ctx.beginPath();
      ctx.moveTo(rcx, rcy);
      ctx.lineTo(px, py);
      ctx.strokeStyle = 'rgba(248,245,239,0.22)';
      ctx.stroke();

      const lx = rcx + Math.cos(angle) * (maxR + 30);
      const ly = rcy + Math.sin(angle) * (maxR + 22);
      ctx.fillStyle = '#F8F5EF';
      ctx.font = '700 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${isVi ? axis.vi : axis.en} (${scaScores[idx]})`, lx, ly + 4);
    });
    ctx.textAlign = 'left';

    // Data Polygon
    ctx.beginPath();
    scaScores.forEach((val, idx) => {
      const angle = (idx * 60 - 90) * (Math.PI / 180);
      const ratio = Math.max(0.15, val / 10);
      const px = rcx + Math.cos(angle) * maxR * ratio;
      const py = rcy + Math.sin(angle) * maxR * ratio;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(198,166,103,0.38)';
    ctx.fill();
    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Trigger download
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `roar-taste-passport-${Date.now().toString(36)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(t('Đã tải thẻ Hộ Chiếu Gu Cà Phê ROAR (PNG)!', 'Downloaded your ROAR Coffee Taste Passport (PNG)!'));
  };

  const sliceAngle = 360 / FLAVOR_NOTES.length;

  return (
    <section className="space-y-6">
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Interactive SVG Wheel */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <svg
            viewBox="0 0 320 320"
            className="w-full max-w-[310px] h-auto select-none drop-shadow-sm"
            role="img"
            aria-label={t('Bánh xe hương vị cà phê ROAR', 'ROAR Coffee Flavor Wheel')}
          >
            {FLAVOR_NOTES.map((note, idx) => {
              const start = idx * sliceAngle + 1.2;
              const end = (idx + 1) * sliceAngle - 1.2;
              const isSelected = selectedIds.includes(note.id);
              const mid = (start + end) / 2;
              const labelPt = polarToCartesian(160, 160, isSelected ? 112 : 106, mid);
              const d = buildWedgePath(160, 160, 56, isSelected ? 152 : 142, start, end);
              return (
                <g
                  key={note.id}
                  onClick={() => toggleNote(note.id)}
                  className="cursor-pointer transition-all duration-200"
                >
                  <path
                    d={d}
                    fill={note.color}
                    opacity={isSelected ? 1 : 0.72}
                    stroke={isSelected ? '#F8F5EF' : 'rgba(255,255,255,0.25)'}
                    strokeWidth={isSelected ? 2.6 : 1}
                  />
                  <text
                    x={labelPt.x}
                    y={labelPt.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#F8F5EF"
                    fontSize="9.5"
                    fontWeight={isSelected ? '700' : '600'}
                    className="pointer-events-none"
                  >
                    {(isVi ? note.familyVi : note.familyEn).slice(0, 11)}
                  </text>
                </g>
              );
            })}
            <circle cx="160" cy="160" r="52" fill="#003D25" stroke="#C6A667" strokeWidth="2.5" />
            <text x="160" y="151" textAnchor="middle" fill="#C6A667" fontSize="9" fontWeight="700" letterSpacing="1.5">
              {selectedIds.length}/3 {t('NỐT', 'NOTES')}
            </text>
            <text x="160" y="169" textAnchor="middle" fill="#F8F5EF" fontSize="10" fontWeight="700">
              {t('HƯƠNG VỊ', 'FLAVOR')}
            </text>
          </svg>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-2 text-center">
            {t('Chạm tối đa 3 lát hương vị cùng lúc để phối hồ sơ gu cá nhân', 'Tap up to 3 slices simultaneously to blend your personal flavor profile')}
          </p>
        </div>

        {/* Selected Flavor Detail + Multi-Select + Taste Passport Toggle */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                <span>{t('Bánh Xe Hương Vị & Hộ Chiếu Gu SCA', 'Interactive Flavor Wheel & SCA Taste Passport')}</span>
              </p>
              <button
                type="button"
                onClick={() => setShowPassportBuilder((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Award className="w-3.5 h-3.5 text-[#C6A667]" />
                <span>{showPassportBuilder ? t('Ẩn Hộ Chiếu Gu', 'Hide Passport') : t('Tạo Hộ Chiếu Gu (PNG)', 'Create Taste Passport')}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedNotes.map((n) => (
                <span
                  key={n.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold text-white"
                  style={{ backgroundColor: n.color }}
                >
                  <span>{isVi ? n.labelVi : n.labelEn}</span>
                </span>
              ))}
            </div>
            <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
              {isVi ? primaryNote.descVi : primaryNote.descEn}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {FLAVOR_NOTES.map((note) => {
              const active = selectedIds.includes(note.id);
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => toggleNote(note.id)}
                  className={`text-left px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors flex items-center justify-between gap-1.5 ${
                    active
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: note.color }} />
                    <span className="truncate">{isVi ? note.familyVi : note.familyEn}</span>
                  </span>
                  {active && <Check className="w-3 h-3 shrink-0 text-[#C6A667]" />}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {t(`Tìm thấy ${matchedProducts.length} dòng ROAR khớp với ${selectedNotes.length} nốt hương bạn chọn`, `Matched ${matchedProducts.length} ROAR lots for your ${selectedNotes.length} selected notes`)}
            </span>
            <Link to={localePath('/shop')} className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1">
              <span>{t('Xem toàn bộ cửa hàng', 'View Full Catalog')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Expandable ROAR Coffee Taste Passport Card Generator */}
      {showPassportBuilder && (
        <div className="bg-[#003D25] text-[#F8F5EF] rounded-2xl border border-[#C6A667]/40 p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-1">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C6A667] inline-flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                <span>{t('Hộ Chiếu Gu Cà Phê Cá Nhân · Chuẩn 6 Trục SCA', 'Personal Coffee Taste Passport · 6-Axis SCA')}</span>
              </p>
              <h3 className="text-xl sm:text-2xl font-bold">{archetype.title}</h3>
              <p className="text-xs text-[#F8F5EF]/75">{archetype.subtitle}</p>
            </div>

            <div className="max-w-sm">
              <label className="block text-[11px] font-semibold text-[#C6A667] mb-1">
                {t('Tên in trên Thẻ Hộ Chiếu Gu của bạn', 'Your Name on the Passport Card')}
              </label>
              <input
                type="text"
                value={passportName}
                onChange={(e) => setPassportName(e.target.value)}
                placeholder={t('Ví dụ: Minh Khôi / Quán Cà Phê Sáng...', 'e.g., Alex Nguyen')}
                className="w-full px-3.5 py-2 rounded-lg bg-black/25 border border-[#C6A667]/40 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#C6A667]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
              {SCA_AXES.map((axis, idx) => (
                <div key={axis.key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#F8F5EF]/85 font-medium">{isVi ? axis.vi : axis.en}</span>
                    <span className="font-mono font-bold tabular-nums text-[#C6A667]">{scaScores[idx]}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={scaScores[idx]}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setScaScores((prev) => prev.map((v, i) => (i === idx ? val : v)));
                    }}
                    className="w-full accent-[#C6A667] cursor-pointer"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col items-center justify-between gap-4 bg-black/20 border border-[#C6A667]/30 rounded-xl p-5">
            {/* Live Mini 6-Axis Radar SVG */}
            <svg viewBox="0 0 240 210" className="w-full max-w-[230px] h-auto">
              {[0.33, 0.66, 1].map((scale) => {
                const pts = SCA_AXES.map((_, idx) => {
                  const pt = polarToCartesian(120, 105, 70 * scale, idx * 60);
                  return `${pt.x},${pt.y}`;
                }).join(' ');
                return <polygon key={scale} points={pts} fill="none" stroke="rgba(248,245,239,0.22)" strokeWidth="1" />;
              })}
              {SCA_AXES.map((axis, idx) => {
                const end = polarToCartesian(120, 105, 70, idx * 60);
                const lbl = polarToCartesian(120, 105, 88, idx * 60);
                return (
                  <g key={axis.key}>
                    <line x1="120" y1="105" x2={end.x} y2={end.y} stroke="rgba(248,245,239,0.2)" strokeWidth="1" />
                    <text x={lbl.x} y={lbl.y} textAnchor="middle" dominantBaseline="central" fill="#F8F5EF" fontSize="8.5" fontWeight="600">
                      {isVi ? axis.vi : axis.en}
                    </text>
                  </g>
                );
              })}
              <polygon
                points={scaScores
                  .map((val, idx) => {
                    const pt = polarToCartesian(120, 105, Math.max(10, (val / 10) * 70), idx * 60);
                    return `${pt.x},${pt.y}`;
                  })
                  .join(' ')}
                fill="rgba(198,166,103,0.42)"
                stroke="#C6A667"
                strokeWidth="2.2"
              />
            </svg>

            <div className="text-center space-y-1">
              <p className="text-[11px] text-[#C6A667] font-mono uppercase">{t('Đề xuất pha chuẩn', 'Recommended Brew')}</p>
              <p className="text-xs font-semibold text-[#F8F5EF]">{archetype.brewTip}</p>
            </div>

            <button
              type="button"
              onClick={downloadTastePassportPng}
              className="w-full py-2.5 px-4 rounded-lg bg-[#C6A667] hover:bg-[#b59556] text-[#111111] font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{t('Tải Thẻ Hộ Chiếu Gu (PNG 1080px)', 'Download Taste Passport (PNG)')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Matching Products Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {matchedProducts.map((p) => {
          const firstVar = p.variants?.[0];
          const isKg = (p.pricing_tiers && p.pricing_tiers.length > 0) || p.category === 'roasted_beans';
          return (
            <div
              key={p.slug}
              className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <Link to={localePath(`/product/${p.slug}`)} className="block aspect-[4/3] bg-[#F8F5EF] dark:bg-[#0E1512] overflow-hidden">
                  <MediaImage
                    imageKey={p.image_key}
                    alt={lang === 'vi' ? p.name_vi : p.name_en}
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                  />
                </Link>
                <div className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-[#00552B] dark:text-[#C6A667] font-bold">{p.sku}</span>
                    <span className="opacity-60">{p.origin_region || 'Tây Nguyên'}</span>
                  </div>
                  <Link
                    to={localePath(`/product/${p.slug}`)}
                    className="font-bold text-sm text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-1 block"
                  >
                    {lang === 'vi' ? p.name_vi : p.name_en}
                  </Link>
                  <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-2">
                    {lang === 'vi' ? p.tasting_notes_vi || p.subtitle_vi : p.tasting_notes_en || p.subtitle_en}
                  </p>
                </div>
              </div>
              <div className="px-4 pb-4 pt-2 border-t border-[#202020]/8 dark:border-white/8 flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-sm text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {formatPrice(p.price_vnd, p.price_usd)}
                  {isKg && <span className="text-[11px] font-normal">/kg</span>}
                </span>
                <div className="flex items-center gap-1.5">
                  <CoffeeCompareButton product={p} compact />
                  <button
                    type="button"
                    onClick={() => {
                      addToCart({
                        productId: p.id,
                        slug: p.slug,
                        sku: p.sku,
                        nameVi: p.name_vi,
                        nameEn: p.name_en,
                        variantLabel: isKg ? '1 kg' : firstVar?.label || 'Standard',
                        unitPriceVnd: isKg ? p.pricing_tiers?.[0]?.priceVnd || p.price_vnd : firstVar?.priceVnd || p.price_vnd,
                        unitPriceUsd: isKg ? p.pricing_tiers?.[0]?.priceUsd || p.price_usd : firstVar?.priceUsd || p.price_usd,
                        quantity: 1,
                        imageKey: p.image_key,
                        unit: isKg ? 'kg' : 'unit',
                        pricingTiers: isKg ? p.pricing_tiers : undefined,
                      });
                      showToast(t(`Đã thêm ${p.name_vi} vào giỏ hàng`, `Added ${p.name_en} to cart`));
                    }}
                    className="px-2.5 py-1.5 rounded bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3 h-3" />
                    <span>{t('Thêm', 'Add')}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

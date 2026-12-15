import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Coffee, Headphones, Shuffle, ShoppingBag, Sparkles, Timer } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from './MediaImage';
import { roarCafeAudio, type CafeTrackId } from './RoarCafeAudioEngine';
import { completeQuestStep } from '../lib/dailyQuestEngine';

type MoodId = 'deadline' | 'rainy' | 'deep_focus' | 'weekend';
type PairingId = 'black' | 'savory' | 'pastry' | 'milk';

interface MoodOption {
  id: MoodId;
  vi: string;
  en: string;
  subVi: string;
  subEn: string;
}

interface PairingOption {
  id: PairingId;
  vi: string;
  en: string;
}

const MOOD_OPTIONS: MoodOption[] = [
  { id: 'deadline', vi: 'Sáng bứt tốc · Chạy Deadline', en: 'Morning Sprint · High Focus', subVi: 'Cần tỉnh táo mạnh, hậu ngọt gọn', subEn: 'Strong clarity & crisp alertness' },
  { id: 'rainy', vi: 'Chiều mưa · Thư thái Chill', en: 'Rainy Afternoon · Slow Chill', subVi: 'Hương thơm dịu lan tỏa, ấm áp', subEn: 'Warm aromatics & calm balance' },
  { id: 'deep_focus', vi: 'Làm việc sâu · Học tập', en: 'Deep Work · Study Flow', subVi: 'Tỉnh táo bền bỉ không bồn chồn', subEn: 'Steady focus without jitters' },
  { id: 'weekend', vi: 'Cuối tuần · Trải nghiệm hương', en: 'Weekend · Tasting Ritual', subVi: 'Tầng hương hoa quả tinh tế', subEn: 'Delicate floral & fruit layers' },
];

const PAIRING_OPTIONS: PairingOption[] = [
  { id: 'black', vi: 'Uống đen nguyên bản', en: 'Pure Black Coffee' },
  { id: 'savory', vi: 'Bánh mì / Đồ ăn sáng mặn', en: 'Banh Mi / Savory Breakfast' },
  { id: 'pastry', vi: 'Bánh ngọt / Croissant / Socola', en: 'Pastry / Croissant / Chocolate' },
  { id: 'milk', vi: 'Pha sữa đặc / Sữa yến mạch', en: 'Condensed or Oat Milk' },
];

interface RitualRecommendation {
  titleVi: string;
  titleEn: string;
  recipeVi: string;
  recipeEn: string;
  whyVi: string;
  whyEn: string;
  productSlug: string;
  trackId: CafeTrackId;
  trackLabelVi: string;
  trackLabelEn: string;
}

function resolveRitual(mood: MoodId, pairing: PairingId): RitualRecommendation {
  if (pairing === 'milk' || (mood === 'deadline' && pairing === 'savory')) {
    return {
      titleVi: 'Cà Phê Sữa Đá Phin Truyền Thống',
      titleEn: 'Classic Iced Phin Milk Coffee',
      recipeVi: '25g ROAR Đậm Bold · 80ml nước 93°C · 25ml sữa đặc · Đá viên già',
      recipeEn: '25g ROAR Bold · 80ml water at 93°C · 25ml condensed milk · Dense ice',
      whyVi: 'Nền Robusta Honey Đắk Lắk cực dày giúp cắt vị béo sữa đặc và giữ hương cacao đậm kể cả khi đá tan.',
      whyEn: 'Full-bodied Dak Lak Robusta Honey cuts cleanly through creamy milk and stays punchy over ice.',
      productSlug: 'roar-dam-bold',
      trackId: 'saigon_jazz_lounge',
      trackLabelVi: 'Saigon Jazz Lounge',
      trackLabelEn: 'Saigon Jazz Lounge',
    };
  }
  if (mood === 'weekend' || (mood === 'rainy' && pairing === 'pastry')) {
    return {
      titleVi: 'Pour-Over V60 Hoa Nhài & Cam Chín',
      titleEn: 'Floral Jasmine & Sweet Citrus V60',
      recipeVi: '16g Arabica Cầu Đất · 240ml nước 91°C · 3 nhịp rót trong 2:30',
      recipeEn: '16g Cau Dat Arabica · 240ml water at 91°C · 3 pours in 2:30',
      whyVi: 'Độ chua thanh tự nhiên làm bừng sáng lớp bơ của Croissant hoặc bánh ngọt mà không gây ngấy.',
      whyEn: 'Crisp highland acidity lifts buttery pastries and chocolate with an aromatic, tea-like finish.',
      productSlug: 'arabica-selection',
      trackId: 'dalat_rain',
      trackLabelVi: 'Mưa Nhẹ Đà Lạt',
      trackLabelEn: 'Da Lat Rain',
    };
  }
  if (mood === 'deep_focus') {
    return {
      titleVi: 'Americano Đá Cân Bằng · Tỉnh Táo Bền Bỉ',
      titleEn: 'Balanced Iced Americano · Steady Focus',
      recipeVi: '18g Espresso Gold → 36g cốt Espresso + 110ml nước lọc mát + Đá',
      recipeEn: '18g Espresso Gold → 36g shot + 110ml chilled water + Ice',
      whyVi: 'Tỷ lệ phối Robusta & Arabica vàng mang lại caffeine đều đặn 3–4 giờ liền mà hậu vị vẫn êm mượt socola.',
      whyEn: 'Golden Robusta-Arabica harmony delivers steady 3–4 hour focus with a clean hazelnut chocolate finish.',
      productSlug: 'roar-espresso-gold',
      trackId: 'highland_dawn',
      trackLabelVi: 'Bình Minh Cao Nguyên',
      trackLabelEn: 'Highland Dawn',
    };
  }
  if (mood === 'rainy') {
    return {
      titleVi: 'Phin Nóng Di Sản · Ấm Sâu Hậu Caramel',
      titleEn: 'Hot Heritage Phin · Warm Caramel Finish',
      recipeVi: '22g ROAR Phin Di Sản · 90ml nước 92°C · Ủ 45 giây nhỏ giọt chậm',
      recipeEn: '22g ROAR Phin Heritage · 90ml at 92°C · 45s bloom & slow drip',
      whyVi: 'Lý tưởng cho buổi chiều mưa: từng giọt cà phê sánh nóng lan tỏa mùi hạt dẻ rang và caramel ấm bụng.',
      whyEn: 'Made for rainy afternoons: syrupy hot drops filled with toasted hazelnut and comforting caramel.',
      productSlug: 'roar-phin-heritage',
      trackId: 'dalat_rain',
      trackLabelVi: 'Mưa Nhẹ Đà Lạt',
      trackLabelEn: 'Da Lat Rain',
    };
  }
  return {
    titleVi: 'Signature Reserve Đen Đá Không Đường',
    titleEn: 'Signature Reserve Iced Black',
    recipeVi: '20g Signature Reserve · 95ml nước 92°C · Lắc nhẹ với đá tạo lớp bọt mịn',
    recipeEn: '20g Signature Reserve · 95ml at 92°C · Shaken lightly over ice',
    whyVi: 'Đậm vừa sang trọng, đủ tỉnh táo cho cả sáng mà vẫn cảm nhận trọn vẹn chiều sâu cacao và mật ong rừng.',
    whyEn: 'Refined medium-bold depth that powers your morning with dark cacao and wild honey clarity.',
    productSlug: 'signature-reserve',
    trackId: 'highland_dawn',
    trackLabelVi: 'Bình Minh Cao Nguyên',
    trackLabelEn: 'Highland Dawn',
  };
}

export const MoodPairingPicker: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const navigate = useNavigate();
  const { addToCart, formatPrice, showToast } = useStore();
  const isVi = lang === 'vi';

  const [mood, setMood] = useState<MoodId>('deadline');
  const [pairing, setPairing] = useState<PairingId>('black');
  const [products, setProducts] = useState<Product[]>([]);
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) =>
        setProducts(
          (Array.isArray(list) ? list : []).filter(
            (p) => p && p.status !== 'draft' && p.category !== 'green_bean'
          )
        )
      )
      .catch(() => {});
  }, []);

  const ritual = useMemo(() => resolveRitual(mood, pairing), [mood, pairing]);

  const matchedProduct = useMemo(() => {
    if (products.length === 0) return null;
    return (
      products.find((p) => p.slug === ritual.productSlug) ||
      products.find((p) => p.category === 'roasted') ||
      products[0]
    );
  }, [products, ritual.productSlug]);

  const handleRandomPick = () => {
    setSpinning(true);
    window.setTimeout(() => {
      const nextMood = MOOD_OPTIONS[Math.floor(Math.random() * MOOD_OPTIONS.length)].id;
      const nextPairing = PAIRING_OPTIONS[Math.floor(Math.random() * PAIRING_OPTIONS.length)].id;
      setMood(nextMood);
      setPairing(nextPairing);
      setSpinning(false);
      completeQuestStep('explore');
    }, 260);
  };

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-y lg:divide-y-0 divide-[#202020]/10 dark:divide-white/10">
        {/* LEFT: Mood & Food Pairing Selectors */}
        <div className="lg:col-span-6 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {t('Trợ Lý Phối Món & Tâm Trạng ROAR', 'ROAR Mood & Food Pairing Assistant')}
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
                {t('Hôm Nay Uống Gì? Chọn Tâm Trạng Ra Ngay Công Thức & Nhạc Quán', 'What Should You Brew Today? Match Mood, Food & Music')}
              </h2>
            </div>

            <button
              type="button"
              onClick={handleRandomPick}
              className="px-3.5 py-2 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Shuffle className={`w-3.5 h-3.5 ${spinning ? 'animate-spin' : ''}`} />
              <span>{t('Gợi ý ngẫu nhiên', 'Surprise Me')}</span>
            </button>
          </div>

          {/* Step 1: Mood / Time */}
          <div className="space-y-2.5">
            <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] block">
              01. {t('Khung giờ & trạng thái hiện tại của bạn', 'Your Current Mood & Moment')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MOOD_OPTIONS.map((m) => {
                const active = mood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMood(m.id);
                      completeQuestStep('explore');
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'bg-[#FAF7F0] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B]'
                    }`}
                  >
                    <p className="text-xs font-bold">{isVi ? m.vi : m.en}</p>
                    <p className={`text-[11px] mt-0.5 ${active ? 'text-white/80' : 'text-[#202020]/60 dark:text-[#F1EFEA]/60'}`}>
                      {isVi ? m.subVi : m.subEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Pairing */}
          <div className="space-y-2.5 pt-3 border-t border-[#202020]/10 dark:border-white/10">
            <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] block">
              02. {t('Bạn đang dùng kèm món gì?', 'Pairing With')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PAIRING_OPTIONS.map((p) => {
                const active = pairing === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPairing(p.id)}
                    className={`px-3.5 py-2.5 rounded-lg border text-xs font-semibold text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#202020] dark:bg-[#C6A667] text-white dark:text-[#111111] border-[#202020] dark:border-[#C6A667]'
                        : 'bg-[#FAF7F0] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B]'
                    }`}
                  >
                    {isVi ? p.vi : p.en}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT: Curated ROAR Ritual Result + Ecosystem 1-Click Actions */}
        <div className="lg:col-span-6 p-6 sm:p-8 bg-[#FAF7F0]/65 dark:bg-[#0E1512]/55 flex flex-col justify-between gap-5">
          <div className={`space-y-4 transition-opacity duration-200 ${spinning ? 'opacity-40' : 'opacity-100'}`}>
            <div className="rounded-xl bg-[#003D25] text-[#F8F5EF] p-5 space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C6A667]">
                {t('GỢI Ý NGHI THỨC HÔM NAY', 'TODAY’S CURATED RITUAL')}
              </p>
              <h3 className="text-xl font-bold leading-snug">{isVi ? ritual.titleVi : ritual.titleEn}</h3>
              <p className="text-xs font-mono text-[#E3C482]">{isVi ? ritual.recipeVi : ritual.recipeEn}</p>
              <p className="text-xs text-white/80 leading-relaxed pt-1">{isVi ? ritual.whyVi : ritual.whyEn}</p>
            </div>

            {matchedProduct && (
              <div className="flex items-center justify-between gap-3.5 p-3.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10">
                <Link to={localePath(`/product/${matchedProduct.slug}`)} className="flex items-center gap-3 min-w-0">
                  <div className="w-14 h-16 rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF]">
                    <MediaImage
                      imageKey={matchedProduct.image_key}
                      alt={isVi ? matchedProduct.name_vi : matchedProduct.name_en}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] block">
                      {t('Dòng hạt hợp nhất', 'Ideal ROAR Roast')}
                    </span>
                    <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                      {isVi ? matchedProduct.name_vi : matchedProduct.name_en}
                    </p>
                    <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {formatPrice(matchedProduct.variants?.[0]?.priceVnd || matchedProduct.price_vnd)}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    const v = matchedProduct.variants?.[0];
                    addToCart({
                      productId: matchedProduct.id,
                      slug: matchedProduct.slug,
                      sku: v?.sku || matchedProduct.sku,
                      nameVi: matchedProduct.name_vi,
                      nameEn: matchedProduct.name_en,
                      variantLabel: v?.label || 'Standard',
                      unitPriceVnd: v?.priceVnd || matchedProduct.price_vnd,
                      unitPriceUsd: v?.priceUsd || matchedProduct.price_usd,
                      quantity: 1,
                      imageKey: v?.imageKey || matchedProduct.image_key,
                    });
                    showToast(t(`Đã thêm ${matchedProduct.name_vi} vào giỏ`, `Added ${matchedProduct.name_en} to cart`));
                  }}
                  className="px-3.5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{t('Thêm vào giỏ', 'Add')}</span>
                </button>
              </div>
            )}
          </div>

          {/* Connected Ecosystem 1-Tap Launchers */}
          <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 space-y-2">
            <p className="text-[11px] font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {t('Kích hoạt trọn bộ trải nghiệm ngay lập tức:', 'Launch the full sensory ritual in one tap:')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  roarCafeAudio.setTrack(ritual.trackId);
                  roarCafeAudio.start();
                  showToast(
                    t(
                      `Đang phát nhạc quán "${ritual.trackLabelVi}"!`,
                      `Now playing "${ritual.trackLabelEn}"!`
                    )
                  );
                }}
                className="px-3 py-2.5 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/35 text-[#202020] dark:text-[#F3D79B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Headphones className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Bật Nhạc Hợp Gu', 'Play Mood Track')}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate(localePath('/dong-ho-pha-che'))}
                className="px-3 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Timer className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                <span>{t('Bấm Giờ Pha Ngay', 'Open Brew Timer')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  roarCafeAudio.setTrack(ritual.trackId);
                  window.dispatchEvent(new CustomEvent('roar-open-focus-lounge'));
                }}
                className="px-3 py-2.5 rounded-lg bg-[#003D25] hover:bg-[#00552B] text-[#F3D79B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Coffee className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Phòng Tập Trung', 'Focus Lounge')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

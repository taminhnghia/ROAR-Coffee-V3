import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Download, RotateCcw, Share2, ShoppingBag, Sparkles, Ticket } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { exportViralStoryCardPng } from '../lib/viralResultCardExporter';
import { MediaImage } from './MediaImage';
import { StoryCardGenerator } from './StoryCardGeneratorModal';

interface QuizOption {
  id: string;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  weights: Partial<Record<string, number>>;
}

interface QuizQuestion {
  id: string;
  titleVi: string;
  titleEn: string;
  options: QuizOption[];
}

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'gear',
    titleVi: 'Ở nhà hoặc văn phòng, bạn hay pha cà phê bằng cách nào?',
    titleEn: 'How do you usually brew coffee at home or the office?',
    options: [
      {
        id: 'phin',
        labelVi: 'Phin nhôm / Phin inox truyền thống',
        labelEn: 'Traditional Vietnamese Phin',
        descVi: 'Chờ từng giọt đậm đà, sánh kẹo',
        descEn: 'Slow, syrupy, full-bodied drip',
        weights: { tiger: 3, lion: 2, wolf: 2 },
      },
      {
        id: 'espresso',
        labelVi: 'Máy pha Espresso / Moka Pot',
        labelEn: 'Espresso Machine / Moka Pot',
        descVi: 'Crema dày, đậm mượt, nhanh gọn',
        descEn: 'Thick crema, rich and punchy',
        weights: { lion: 3, eagle: 2, fox: 1, 'black-panther': 2 },
      },
      {
        id: 'pourover',
        labelVi: 'Pour-Over V60 / Cold Brew / Pháp',
        labelEn: 'Pour-Over V60 / Cold Brew / French Press',
        descVi: 'Thanh trong, tôn vinh hương hoa quả',
        descEn: 'Clean clarity & floral aromatics',
        weights: { fox: 3, owl: 3, eagle: 2, 'black-panther': 2 },
      },
      {
        id: 'instant',
        labelVi: 'Pha nhanh gọn không cần dụng cụ',
        labelEn: 'Quick & Easy (No Gear)',
        descVi: 'Tiện lợi tại bàn làm việc hay đi công tác',
        descEn: 'Convenient at desk or travel',
        weights: { wolf: 2, fox: 2, tiger: 1 },
      },
    ],
  },
  {
    id: 'taste',
    titleVi: 'Gu vị giác khiến bạn gật gù ngay ngụm đầu tiên là gì?',
    titleEn: 'Which flavor profile wins you over on the very first sip?',
    options: [
      {
        id: 'bold',
        labelVi: 'Đậm mạnh, socola đen, đánh thức tỉnh táo tức thì',
        labelEn: 'Bold, dark chocolate, instant wake-up punch',
        descVi: 'Ít chua, hậu vị sâu và bền',
        descEn: 'Low acidity, long intense finish',
        weights: { tiger: 4, wolf: 2 },
      },
      {
        id: 'balanced',
        labelVi: 'Cân bằng êm mượt, caramel & hạt dẻ rang',
        labelEn: 'Balanced caramel & toasted hazelnut',
        descVi: 'Đậm vừa phải, dễ uống cả ngày',
        descEn: 'Smooth all-day versatility',
        weights: { lion: 4, eagle: 2 },
      },
      {
        id: 'bright',
        labelVi: 'Thơm thanh hương hoa, cam quýt, hậu ngọt sạch',
        labelEn: 'Bright floral, citrus & clean sweet finish',
        descVi: 'Tinh tế chuẩn Arabica vùng cao',
        descEn: 'Refined high-altitude Arabica',
        weights: { fox: 4, owl: 3 },
      },
      {
        id: 'rare',
        labelVi: 'Đa tầng hương phức hợp, độc bản và sang trọng',
        labelEn: 'Complex, rare micro-lot character',
        descVi: 'Trải nghiệm khác biệt chuẩn Reserve',
        descEn: 'Signature Reserve exclusivity',
        weights: { 'black-panther': 4, eagle: 3, owl: 2 },
      },
    ],
  },
  {
    id: 'style',
    titleVi: 'Bạn thích thưởng thức ly cà phê theo kiểu nào nhất?',
    titleEn: 'How do you love drinking your cup?',
    options: [
      {
        id: 'milk-ice',
        labelVi: 'Cà phê sữa đá / Bạc xỉu / Latte béo mịn',
        labelEn: 'Iced Milk Coffee / Latte / Bac Xiu',
        descVi: 'Cần nền cà phê đủ lực quyện cùng sữa',
        descEn: 'Strong roast backbone that cuts through milk',
        weights: { tiger: 3, lion: 3, wolf: 2 },
      },
      {
        id: 'black-ice',
        labelVi: 'Đen đá / Americano lạnh sảng khoái',
        labelEn: 'Iced Black / Cold Americano',
        descVi: 'Gọn gàng, tỉnh táo, không đường hoặc ít đường',
        descEn: 'Crisp, refreshing, zero or light sugar',
        weights: { eagle: 3, fox: 2, wolf: 2 },
      },
      {
        id: 'black-hot',
        labelVi: 'Đen nóng nguyên bản thưởng thức từng tầng hương',
        labelEn: 'Hot Black to savor every aromatic layer',
        descVi: 'Nhâm nhi chậm rãi, cảm nhận hậu vị ngọt tự nhiên',
        descEn: 'Slow mindful tasting of natural sweetness',
        weights: { owl: 3, 'black-panther': 3, fox: 2 },
      },
    ],
  },
  {
    id: 'rhythm',
    titleVi: 'Khoảnh khắc cà phê quan trọng nhất trong ngày của bạn?',
    titleEn: 'When is your most essential coffee ritual of the day?',
    options: [
      {
        id: 'morning-power',
        labelVi: '6h–8h sáng: Nạp năng lượng dẫn đầu ngày mới',
        labelEn: '6–8 AM: High-energy launch to lead the day',
        descVi: 'Cần caffeine cao & tinh thần quyết đoán',
        descEn: 'High caffeine & decisive focus',
        weights: { tiger: 3, lion: 2, eagle: 2 },
      },
      {
        id: 'creative-work',
        labelVi: '9h–11h sáng: Bật cảm hứng sáng tạo & họp hành',
        labelEn: '9–11 AM: Creative flow & deep strategy',
        descVi: 'Thơm thư thái, duy trì tập trung bền bỉ',
        descEn: 'Aromatic calm & sustained clarity',
        weights: { fox: 3, eagle: 2, 'black-panther': 2 },
      },
      {
        id: 'afternoon-calm',
        labelVi: 'Chiều hoặc tối: Đọc sách, suy tư & làm việc sâu',
        labelEn: 'Afternoon / Evening: Deep work & quiet reflection',
        descVi: 'Êm dịu, ít gắt, không gây bồn chồn',
        descEn: 'Smooth, gentle, contemplative',
        weights: { owl: 4, wolf: 2, 'black-panther': 2 },
      },
    ],
  },
];

interface ArchetypeMatch {
  slug: string;
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  taglineEn: string;
  summaryVi: string;
  summaryEn: string;
  brewTipVi: string;
  brewTipEn: string;
  keywords: string[];
}

const ARCHETYPES: ArchetypeMatch[] = [
  {
    slug: 'tiger',
    nameVi: 'Hổ (Tiger) — Bản Lĩnh Quyết Đoán',
    nameEn: 'Tiger — Bold & Decisive',
    taglineVi: 'Đậm đặc nội lực · Socola đen & Cacao nguyên bản',
    taglineEn: 'Full-bodied power · Dark chocolate & cocoa depth',
    summaryVi: 'Bạn chuộng chất cà phê thẳng thắn, giàu nội lực và tỉnh táo tức thì. Dòng Robusta Honey hoặc Phin Đậm là "vũ khí" chuẩn gu nhất cho mỗi buổi sáng.',
    summaryEn: 'You love unapologetic intensity and immediate focus. Central Highlands Robusta Honey and bold Phin blends are built for your pace.',
    brewTipVi: 'Pha Phin 25g với nước 93°C, thêm 20ml sữa đặc cho ly nâu đá sánh đặc hoàn hảo.',
    brewTipEn: 'Brew 25g in a Phin at 93°C with 20ml condensed milk for rich iced milk coffee.',
    keywords: ['robusta', 'tiger', 'phin', 'dam', 'honey'],
  },
  {
    slug: 'lion',
    nameVi: 'Sư Tử (Lion) — Khí Chất Thủ Lĩnh',
    nameEn: 'Lion — Sovereign Balance',
    taglineVi: 'Cân bằng hoàn hảo · Hạt dẻ rang & Caramel êm mượt',
    taglineEn: 'Commanding balance · Roasted hazelnut & caramel',
    summaryVi: 'Bạn đề cao sự tròn vị, vững chãi — đủ đậm để pha sữa ngon nhưng vẫn đủ êm để uống đen đá cả ngày mà không bị gắt cổ.',
    summaryEn: 'You appreciate structured balance — strong enough for milk drinks yet smooth enough to sip black all day.',
    brewTipVi: 'Chiết xuất Espresso 18g thu 36ml trong 27 giây hoặc pha Phin lớn dùng chung văn phòng.',
    brewTipEn: 'Pull 18g Espresso to 36ml in 27s or batch brew for the whole office.',
    keywords: ['house-blend', 'lion', 'espresso', 'robusta-house'],
  },
  {
    slug: 'fox',
    nameVi: 'Cáo (Fox) — Sáng Tạo Linh Hoạt',
    nameEn: 'Fox — Agile & Expressive',
    taglineVi: 'Thơm sáng tinh tế · Cam quýt & Hoa trắng Cầu Đất',
    taglineEn: 'Vibrant & bright · Citrus blossom & Cau Dat florals',
    summaryVi: 'Gu thưởng thức hiện đại, yêu tầng hương phong phú và vị chua thanh sảng khoái đánh thức cảm hứng sáng tạo.',
    summaryEn: 'Modern, expressive palate drawn to lively citrus brightness and aromatic complexity.',
    brewTipVi: 'Pha V60 tỷ lệ 1:15 ở 91°C hoặc Espresso Tonic cùng 1 lát cam vàng tươi.',
    brewTipEn: 'Pour-Over V60 at 1:15 (91°C) or serve as an iced Espresso Tonic with orange zest.',
    keywords: ['arabica', 'fox', 'espresso', 'cbu'],
  },
  {
    slug: 'eagle',
    nameVi: 'Đại Bàng (Eagle) — Tầm Nhìn Vươn Xa',
    nameEn: 'Eagle — High-Altitude Clarity',
    taglineVi: 'Hậu vị dài · Sắc nét chuẩn Espresso Gold & Cầu Đất',
    taglineEn: 'Long crisp finish · Espresso Gold & Highland precision',
    summaryVi: 'Bạn thích sự rõ nét, tinh gọn và đẳng cấp trong từng ngụm cà phê — hậu ngọt kéo dài không pha tạp.',
    summaryEn: 'You value crisp definition, clean sweetness, and elevated craft in every single cup.',
    brewTipVi: 'Pha Americano lạnh không đường hoặc Espresso Gold đôi để cảm nhận lớp crema dày mượt.',
    brewTipEn: 'Enjoy as an unsweetened iced Americano or double Espresso Gold.',
    keywords: ['gold', 'eagle', 'arabica', 'espresso-gold'],
  },
  {
    slug: 'wolf',
    nameVi: 'Sói (Wolf) — Kiên Định Bền Bỉ',
    nameEn: 'Wolf — Resilient & Steady',
    taglineVi: 'Đậm bùi Culi hạt tròn · Tập trung bền bỉ suốt ngày dài',
    taglineEn: 'Dense Culi peaberry · Sustained deep endurance',
    summaryVi: 'Bạn cần nguồn năng lượng đều đặn và hương vị hạt rang ấm áp đồng hành trong những giờ làm việc căng thẳng.',
    summaryEn: 'You seek reliable endurance and warm roasted depth through long focused sessions.',
    brewTipVi: 'Thử Culi S18 rang vừa-đậm pha Phin hoặc Moka Pot để khai thác tối đa độ sánh.',
    brewTipEn: 'Try Culi S18 peaberry in a Phin or Moka Pot for extra syrupy body.',
    keywords: ['culi', 'wolf', 'robusta', 'instant'],
  },
  {
    slug: 'owl',
    nameVi: 'Cú Mèo (Owl) — Chiều Sâu Trí Tuệ',
    nameEn: 'Owl — Quiet Wisdom',
    taglineVi: 'Êm dịu sâu lắng · Hương trà hoa & Hậu ngọt thanh',
    taglineEn: 'Calm depth · Floral tea notes & gentle sweetness',
    summaryVi: 'Cà phê với bạn là một nghi thức lắng đọng để đọc sách, suy ngẫm và tận hưởng những tầng hương nhẹ nhàng tinh tế.',
    summaryEn: 'Coffee is your mindful ritual for reading, deep thinking, and savoring delicate aromatic layers.',
    brewTipVi: 'Pha Pour-Over hoặc Cold Brew ủ lạnh 14 giờ cho vị ngọt êm, gần như không đắng chát.',
    brewTipEn: 'Brew Pour-Over or 14-hour Cold Brew for silky low-bitterness sweetness.',
    keywords: ['arabica', 'owl', 'selection', 'tinh-te'],
  },
  {
    slug: 'black-panther',
    nameVi: 'Báo Đen (Black Panther) — Signature Reserve',
    nameEn: 'Black Panther — Signature Reserve',
    taglineVi: 'Tinh tuyển giới hạn · Đẳng cấp thưởng thức & Quà biếu',
    taglineEn: 'Limited Reserve · Rare exclusivity & executive gifting',
    summaryVi: 'Bạn có gu thẩm mỹ khắt khe, chỉ hài lòng với những lô hạt tuyển chọn chín đỏ 100% có chiều sâu hương vị khác biệt.',
    summaryEn: 'Discerning taste reserved for 100% ripe micro-lots with unmistakable signature presence.',
    brewTipVi: 'Thưởng thức đen nóng ở 60°C trong tách sứ mỏng để cảm trọn tầng hương Reserve.',
    brewTipEn: 'Sip hot black at 60°C from thin porcelain to unlock full Reserve aromatics.',
    keywords: ['signature', 'reserve', 'black-panther', 'gold', 'arabica'],
  },
];

const QUIZ_STORAGE_KEY = 'roar_taste_quiz_result_v1';

export const CoffeeTasteQuiz: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, setCartOpen, setPendingVoucherCode, formatPrice, showToast } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, QuizOption>>({});
  const [resultSlug, setResultSlug] = useState<string | null>(() => {
    try {
      return localStorage.getItem(QUIZ_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [storyOpen, setStoryOpen] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) =>
        setProducts((Array.isArray(list) ? list : []).filter((p) => p.status === 'active' && p.category !== 'green_bean' && p.sub_category !== 'Gift Voucher'))
      )
      .catch(() => {});
  }, []);

  const handleChoose = (q: QuizQuestion, opt: QuizOption) => {
    const nextAnswers = { ...answers, [q.id]: opt };
    setAnswers(nextAnswers);
    if (step + 1 < QUIZ_QUESTIONS.length) {
      setStep(step + 1);
    } else {
      // Tally archetype scores
      const scores: Record<string, number> = {};
      for (const a of ARCHETYPES) scores[a.slug] = 0;
      for (const chosen of Object.values(nextAnswers)) {
        for (const [k, v] of Object.entries(chosen.weights)) {
          scores[k] = (scores[k] || 0) + (v || 0);
        }
      }
      const winner = Object.entries(scores).sort((a, b) => b[1] - a[1])[0]?.[0] || 'tiger';
      setResultSlug(winner);
      try {
        localStorage.setItem(QUIZ_STORAGE_KEY, winner);
      } catch {
        // ignore
      }
    }
  };

  const handleRestart = () => {
    setResultSlug(null);
    setAnswers({});
    setStep(0);
    try {
      localStorage.removeItem(QUIZ_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const matchedArchetype = useMemo(
    () => (resultSlug ? ARCHETYPES.find((a) => a.slug === resultSlug) || ARCHETYPES[0] : null),
    [resultSlug]
  );

  const recommendedProducts = useMemo(() => {
    if (!matchedArchetype) return [];
    const scored = products.map((p) => {
      const hay = `${p.slug} ${p.name_vi} ${p.name_en} ${p.mascot_slug} ${p.tasting_notes_vi} ${p.category}`.toLowerCase();
      let score = p.mascot_slug === matchedArchetype.slug ? 10 : 0;
      for (const kw of matchedArchetype.keywords) {
        if (hay.includes(kw)) score += 2;
      }
      return { p, score };
    });
    return scored
      .sort((a, b) => b.score - a.score || (b.p.featured || 0) - (a.p.featured || 0))
      .slice(0, 2)
      .map((x) => x.p);
  }, [matchedArchetype, products]);

  if (matchedArchetype) {
    const comboTotalVnd = recommendedProducts.reduce((sum, p) => {
      const firstVar = p.variants?.[0];
      const isKg = (p.pricing_tiers && p.pricing_tiers.length > 0) || p.category === 'roasted_beans';
      return sum + (isKg ? p.pricing_tiers?.[0]?.priceVnd || p.price_vnd : firstVar?.priceVnd || p.price_vnd);
    }, 0);
    const comboDiscountedVnd = Math.round(comboTotalVnd * 0.85);

    const handleAddMatchedCombo = () => {
      recommendedProducts.forEach((p) => {
        const firstVar = p.variants?.[0];
        const isKg = (p.pricing_tiers && p.pricing_tiers.length > 0) || p.category === 'roasted_beans';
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
      });
      setPendingVoucherCode('ROARGU15');
      setCartOpen(true);
      showToast(
        t(
          'Đã thêm Combo Chuẩn Gu (2 sản phẩm) & gắn mã ROARGU15 (-15%) vào giỏ hàng!',
          'Added your matched 2-item Combo & applied ROARGU15 (-15%)!'
        )
      );
    };

    const handleExportMbtiPng = async () => {
      setExportingPng(true);
      try {
        await exportViralStoryCardPng({
          kicker: lang === 'vi' ? 'ROAR COFFEE® · HỒ SƠ GU CÀ PHÊ 30 GIÂY' : 'ROAR COFFEE® · 30S COFFEE ARCHETYPE',
          title: lang === 'vi' ? matchedArchetype.nameVi : matchedArchetype.nameEn,
          heroValue: '98%',
          heroUnit: lang === 'vi' ? 'ĐỘ CHUẨN GU CÀ PHÊ' : 'TASTE MATCH SCORE',
          verdictBadge: lang === 'vi' ? matchedArchetype.taglineVi : matchedArchetype.taglineEn,
          verdictTone: 'emerald',
          verdictSummary: lang === 'vi' ? matchedArchetype.brewTipVi : matchedArchetype.brewTipEn,
          metrics: [
            {
              label: lang === 'vi' ? 'Dòng hợp gu #1' : 'Top Match #1',
              value: (lang === 'vi' ? recommendedProducts[0]?.name_vi : recommendedProducts[0]?.name_en) || 'ROAR Pure Roast',
              accent: 'gold',
            },
            {
              label: lang === 'vi' ? 'Dòng hợp gu #2' : 'Top Match #2',
              value: (lang === 'vi' ? recommendedProducts[1]?.name_vi : recommendedProducts[1]?.name_en) || 'ROAR Arabica',
              accent: 'emerald',
            },
            {
              label: lang === 'vi' ? 'Mã ưu đãi riêng' : 'Personal Code',
              value: 'ROARGU15 (-15%)',
              accent: 'gold',
            },
          ],
          targetUrl: `https://roarcoffee.vn/tim-gu-ca-phe?gu=${matchedArchetype.slug}&utm_source=story_9x16`,
          voucherCode: 'ROARGU15',
          voucherSubtitle:
            lang === 'vi'
              ? 'Giảm 15% Combo 2 túi chuẩn gu + Đổi gu miễn phí 7 ngày'
              : '15% OFF your matched 2-bag combo + 7-day free exchange',
          ctaLine: lang === 'vi' ? 'Quét QR tìm gu cà phê 30s tại roarcoffee.vn/tim-gu-ca-phe' : 'Scan QR to take the 30s quiz at roarcoffee.vn/tim-gu-ca-phe',
          fileSlug: `gu-ca-phe-${matchedArchetype.slug}`,
        });
        showToast(t('Đã tải Thẻ Gu Cà Phê 9:16 sắc nét — sẵn sàng đăng Story/TikTok!', 'Downloaded 9:16 Coffee Archetype PNG!'));
      } catch {
        showToast(t('Không thể xuất ảnh lúc này.', 'Could not export image right now.'));
      } finally {
        setExportingPng(false);
      }
    };

    const handleShareArchetype = async () => {
      const shareUrl = `https://roarcoffee.vn/tim-gu-ca-phe?utm_source=user_share&gu=${matchedArchetype.slug}`;
      const text =
        lang === 'vi'
          ? `Gu cà phê của mình là ${matchedArchetype.nameVi}! Thử trắc nghiệm 30 giây tại ROAR COFFEE® để tìm gu & nhận mã giảm 15% ROARGU15:`
          : `My ROAR Coffee archetype is ${matchedArchetype.nameEn}! Take the 30s taste quiz & get 15% off with ROARGU15:`;
      try {
        if (typeof navigator !== 'undefined' && navigator.share) {
          await navigator.share({ title: matchedArchetype.nameVi, text, url: shareUrl });
          return;
        }
        await navigator.clipboard?.writeText(`${text} ${shareUrl}`);
        showToast(t('Đã sao chép kết quả Gu Cà Phê — dán gửi bạn bè ngay!', 'Copied quiz result link to share!'));
      } catch {
        // user cancelled share
      }
    };

    return (
      <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-[#C6A667]/25 overflow-hidden">
        <div className="bg-[#003D25] text-[#F8F5EF] p-6 sm:p-8 flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#C6A667] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t('KẾT QUẢ BẢN ĐỒ GU CÀ PHÊ CỦA BẠN · CHUẨN GU 98%', 'YOUR ROAR COFFEE ARCHETYPE · 98% MATCH')}</span>
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold">
              {lang === 'vi' ? matchedArchetype.nameVi : matchedArchetype.nameEn}
            </h2>
            <p className="text-sm font-medium text-[#C6A667]">
              {lang === 'vi' ? matchedArchetype.taglineVi : matchedArchetype.taglineEn}
            </p>
            <p className="text-sm text-[#F8F5EF]/85 leading-relaxed">
              {lang === 'vi' ? matchedArchetype.summaryVi : matchedArchetype.summaryEn}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportingPng}
              onClick={handleExportMbtiPng}
              className="px-4 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d7b97b] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {exportingPng
                  ? t('Đang xuất 9:16...', 'Exporting...')
                  : t('Tải Thẻ Gu 9:16 + QR', 'Download 9:16 Card')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setStoryOpen(true)}
              className="px-3.5 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>{t('Tùy chỉnh Story', 'Customize Story')}</span>
            </button>
            <button
              type="button"
              onClick={handleShareArchetype}
              className="px-3.5 py-2.5 rounded-lg border border-white/25 hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t('Khoe bạn bè', 'Share Result')}</span>
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="px-3.5 py-2.5 rounded-lg border border-white/20 hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('Làm lại', 'Retake')}</span>
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* 1-Tap Matched Combo Offer Bar */}
          {recommendedProducts.length >= 2 && (
            <div className="rounded-xl bg-gradient-to-r from-[#003D25] to-[#00552B] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#C6A667]/40">
              <div className="space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#F3D79B] inline-flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5" />
                  <span>{t('ƯU ĐÃI RIÊNG SAU TRẮC NGHIỆM · MÃ ROARGU15 (-15%)', 'POST-QUIZ EXCLUSIVE · CODE ROARGU15 (-15%)')}</span>
                </p>
                <p className="text-sm sm:text-base font-bold">
                  {t(
                    'Đặt trọn Bộ Đôi Chuẩn Gu — Không sợ mua nhầm vị, đổi gu miễn phí 7 ngày',
                    'Grab Your Matched 2-Bag Combo — 7-Day Free Taste Exchange'
                  )}
                </p>
                <p className="text-xs text-emerald-100/85 font-mono tabular-nums">
                  <span className="line-through opacity-70 mr-2">{formatPrice(comboTotalVnd)}</span>
                  <strong className="text-[#F3D79B] text-sm">{formatPrice(comboDiscountedVnd)}</strong>
                  <span className="ml-2 text-emerald-200">{t('(Đã áp mã -15%)', '(15% OFF applied)')}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddMatchedCombo}
                className="px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b979] text-[#111111] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-md"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{t('Thêm Combo Chuẩn Gu (-15%)', 'Add Matched Combo (-15%)')}</span>
              </button>
            </div>
          )}

          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-4 text-xs sm:text-sm">
            <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
              {t('Gợi ý pha chế chuẩn gu:', 'Recommended Brew Tip:')}
            </span>{' '}
            <span className="text-[#202020]/80 dark:text-[#F1EFEA]/80">
              {lang === 'vi' ? matchedArchetype.brewTipVi : matchedArchetype.brewTipEn}
            </span>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('2 Dòng Cà Phê ROAR Hợp Gu Bạn Nhất', 'Top 2 ROAR Coffees Matched to You')}
              </h3>
              <Link
                to={localePath(`/personalities/${matchedArchetype.slug}`)}
                className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1"
              >
                <span>{t('Đọc câu chuyện cá tính', 'Read archetype story')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recommendedProducts.map((p) => {
                const firstVar = p.variants?.[0];
                const isKg = (p.pricing_tiers && p.pricing_tiers.length > 0) || p.category === 'roasted_beans';
                return (
                  <div
                    key={p.slug}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0E1512] p-4 flex gap-4 items-center"
                  >
                    <Link
                      to={localePath(`/product/${p.slug}`)}
                      className="w-24 h-24 rounded-lg overflow-hidden shrink-0 bg-white dark:bg-[#16221C]"
                    >
                      <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                    </Link>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Link
                        to={localePath(`/product/${p.slug}`)}
                        className="font-bold text-sm hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-1 block"
                      >
                        {lang === 'vi' ? p.name_vi : p.name_en}
                      </Link>
                      <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-2">
                        {lang === 'vi' ? p.tasting_notes_vi || p.subtitle_vi : p.tasting_notes_en || p.subtitle_en}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="font-mono font-bold text-sm text-[#00552B] dark:text-[#C6A667] tabular-nums">
                          {formatPrice(p.price_vnd, p.price_usd)}
                        </span>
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
                          className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{t('Thêm vào giỏ', 'Add to Cart')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <StoryCardGenerator
          mode="modal"
          open={storyOpen}
          initialArchetypeSlug={matchedArchetype.slug}
          onClose={() => setStoryOpen(false)}
        />
      </section>
    );
  }

  const currentQ = QUIZ_QUESTIONS[step];
  const progressPct = ((step + 1) / QUIZ_QUESTIONS.length) * 100;

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-mono font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
            {t(`CÂU HỎI ${step + 1} / ${QUIZ_QUESTIONS.length}`, `QUESTION ${step + 1} OF ${QUIZ_QUESTIONS.length}`)}
          </span>
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="text-xs font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65 hover:underline cursor-pointer"
            >
              {t('← Quay lại', '← Back')}
            </button>
          )}
        </div>
        <div className="h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
          <div className="h-full bg-[#00552B] dark:bg-[#C6A667] transition-all duration-300" style={{ width: `${progressPct}%` }} />
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] pt-1">
          {lang === 'vi' ? currentQ.titleVi : currentQ.titleEn}
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {currentQ.options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => handleChoose(currentQ, opt)}
            className="group text-left p-4 sm:p-5 rounded-xl border border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF] dark:bg-[#0E1512] hover:border-[#00552B] dark:hover:border-[#C6A667] hover:bg-white dark:hover:bg-[#192820] transition-all cursor-pointer flex flex-col justify-between gap-2"
          >
            <span className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667]">
              {lang === 'vi' ? opt.labelVi : opt.labelEn}
            </span>
            <span className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {lang === 'vi' ? opt.descVi : opt.descEn}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};

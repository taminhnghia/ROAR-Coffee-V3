import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronRight, Flame, ShoppingBag, Sparkles, Tag } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';

interface RoastDropOptionItem {
  id: string;
  name_vi: string;
  name_en: string;
  origin_vi: string;
  origin_en: string;
  notes_vi: string;
  notes_en: string;
  product_slug: string;
  votes_count: number;
}

interface DailyPollItem {
  id: string;
  questionVi: string;
  questionEn: string;
  optionA: {
    labelVi: string;
    labelEn: string;
    subVi: string;
    subEn: string;
    baseVotes: number;
    productSlug: string;
    productNameVi: string;
    productNameEn: string;
  };
  optionB: {
    labelVi: string;
    labelEn: string;
    subVi: string;
    subEn: string;
    baseVotes: number;
    productSlug: string;
    productNameVi: string;
    productNameEn: string;
  };
}

const DAILY_POLLS: DailyPollItem[] = [
  {
    id: 'phin-vs-coldbrew',
    questionVi: 'Sáng nay bạn chọn kèo nào để khởi động ngày mới?',
    questionEn: 'Which morning ritual wins your vote today?',
    optionA: {
      labelVi: 'Phin Sữa Đá Truyền Thống',
      labelEn: 'Traditional Iced Milk Phin',
      subVi: 'Đậm đặc nội lực · Nhỏ từng giọt',
      subEn: 'Syrupy strength · Slow drip',
      baseVotes: 428,
      productSlug: 'roar-phin-heritage',
      productNameVi: 'ROAR Phin Di Sản',
      productNameEn: 'ROAR Phin Heritage',
    },
    optionB: {
      labelVi: 'Cold Brew Thanh Mát',
      labelEn: 'Crisp Highland Cold Brew',
      subVi: 'Êm dịu ít chua · Hương hoa quả',
      subEn: 'Silky low-acid · Floral finish',
      baseVotes: 291,
      productSlug: 'arabica-selection',
      productNameVi: 'Arabica Selection Cầu Đất',
      productNameEn: 'Cau Dat Arabica Selection',
    },
  },
  {
    id: 'robusta-vs-arabica',
    questionVi: 'Giữa 2 cực hương vị Việt Nam, bạn thuộc team nào?',
    questionEn: 'Between Vietnam’s two iconic bean worlds, pick your side:',
    optionA: {
      labelVi: 'Team Robusta Đắk Lắk Đậm Sâu',
      labelEn: 'Dak Lak Robusta Boldness',
      subVi: 'Sô-cô-la đen · Tỉnh táo tức thì',
      subEn: 'Dark chocolate · Instant focus',
      baseVotes: 512,
      productSlug: 'robusta-house-blend',
      productNameVi: 'Robusta House Blend',
      productNameEn: 'Robusta House Blend',
    },
    optionB: {
      labelVi: 'Team Arabica Cầu Đất Thơm Thanh',
      labelEn: 'Cau Dat Arabica Aromatics',
      subVi: 'Hoa nhài · Cam chanh · Hậu mật ong',
      subEn: 'Jasmine · Citrus · Honey finish',
      baseVotes: 379,
      productSlug: 'ca-phe-rang-xay-thom-500g',
      productNameVi: 'ROAR Rang Xay Thơm (500g)',
      productNameEn: 'ROAR Aromatic Ground (500g)',
    },
  },
  {
    id: 'black-vs-salted',
    questionVi: 'Gu uống đá quen thuộc mỗi chiều của bạn là gì?',
    questionEn: 'Your go-to iced coffee style in the afternoon?',
    optionA: {
      labelVi: 'Đen Đá Không Đường',
      labelEn: 'Pure Iced Black Coffee',
      subVi: 'Trọn vị rang mộc nguyên bản',
      subEn: 'Pure clean-roast clarity',
      baseVotes: 364,
      productSlug: 'roar-dam-bold',
      productNameVi: 'ROAR Đậm Bold',
      productNameEn: 'ROAR Bold',
    },
    optionB: {
      labelVi: 'Cà Phê Muối Kem Béo Mặn',
      labelEn: 'Salted Cream Coffee',
      subVi: 'Đậm cà phê hòa kem muối mịn',
      subEn: 'Rich roast meets velvety salted cream',
      baseVotes: 441,
      productSlug: 'ca-phe-muoi-chill',
      productNameVi: 'ROAR Cà Phê Muối Chill',
      productNameEn: 'ROAR Salted Coffee Chill',
    },
  },
  {
    id: 'espresso-vs-v60',
    questionVi: 'Nếu có 5 phút tự pha tại nhà, bạn chọn dụng cụ nào?',
    questionEn: 'With 5 minutes to brew at home, which gear do you reach for?',
    optionA: {
      labelVi: 'Máy Espresso 9 Bar',
      labelEn: '9-Bar Espresso Machine',
      subVi: 'Crema dày hổ phách · Pha Latte nhanh',
      subEn: 'Thick crema · Instant Latte base',
      baseVotes: 398,
      productSlug: 'roar-espresso-gold',
      productNameVi: 'ROAR Espresso Gold',
      productNameEn: 'ROAR Espresso Gold',
    },
    optionB: {
      labelVi: 'Pour-Over V60 / Phin Giấy',
      labelEn: 'Pour-Over V60 / Drip Bag',
      subVi: 'Thư giãn rót tay · Tách sạch trong',
      subEn: 'Mindful hand-pour · Clean cup',
      baseVotes: 317,
      productSlug: 'ca-phe-phin-giay-gu-viet-hop-10',
      productNameVi: 'Phin Giấy Gu Việt (10g)',
      productNameEn: 'Viet Classic Drip Bag (10g)',
    },
  },
  {
    id: 'medium-vs-dark',
    questionVi: 'Mức rang nào khiến bạn hài lòng nhất khi mở túi hạt?',
    questionEn: 'Which roast degree wins you over the moment you open the bag?',
    optionA: {
      labelVi: 'Rang Vừa Hài Hòa (Medium)',
      labelEn: 'Balanced Medium Roast',
      subVi: 'Giữ trọn hương hạt dẻ & hậu ngọt',
      subEn: 'Preserves hazelnut aroma & sweetness',
      baseVotes: 465,
      productSlug: 'ca-phe-rang-xay-hai-hoa-500g',
      productNameVi: 'ROAR Rang Xay Hài Hòa 500g',
      productNameEn: 'ROAR Balanced Ground 500g',
    },
    optionB: {
      labelVi: 'Rang Đậm Nội Lực (Medium-Dark)',
      labelEn: 'Bold Medium-Dark Roast',
      subVi: 'Dày sánh · Chịu sữa & đá cực tốt',
      subEn: 'Heavy body · Stands up to milk & ice',
      baseVotes: 409,
      productSlug: 'ca-phe-rang-xay-dam-500g',
      productNameVi: 'ROAR Rang Xay Đậm 500g',
      productNameEn: 'ROAR Bold Ground 500g',
    },
  },
];

const STORAGE_KEY = 'roar_daily_poll_votes_v1';

interface PollStorage {
  votes: Record<string, 'A' | 'B'>;
  totalPoints: number;
}

function loadPollStorage(): PollStorage {
  if (typeof window === 'undefined') return { votes: {}, totalPoints: 0 };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { votes: {}, totalPoints: 0 };
    const parsed = JSON.parse(raw);
    return {
      votes: parsed?.votes && typeof parsed.votes === 'object' ? parsed.votes : {},
      totalPoints: Number(parsed?.totalPoints || 0),
    };
  } catch {
    return { votes: {}, totalPoints: 0 };
  }
}

function getTodayPollIndex(): number {
  const now = new Date();
  const daySeed = now.getFullYear() * 366 + now.getMonth() * 31 + now.getDate();
  return daySeed % DAILY_POLLS.length;
}

interface DailyCoffeePollCardProps {
  compact?: boolean;
}

export const DailyCoffeePollCard: React.FC<DailyCoffeePollCardProps> = ({ compact = false }) => {
  const { lang, t, localePath } = useI18n();
  const { apiFetch, addToCart, setCartOpen, setPendingVoucherCode, refreshUser, showToast } = useStore();
  const isVi = lang === 'vi';

  const [pollOffset, setPollOffset] = useState(0);
  const [storeState, setStoreState] = useState<PollStorage>(() => loadPollStorage());
  const [products, setProducts] = useState<Product[]>([]);
  const [roastOptions, setRoastOptions] = useState<RoastDropOptionItem[]>([]);
  const [myRoastVoteId, setMyRoastVoteId] = useState<string | null>(null);
  const [earlyBirdVoucher, setEarlyBirdVoucher] = useState('ROARDROP15');
  const [votingDropId, setVotingDropId] = useState<string | null>(null);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        if (Array.isArray(list)) setProducts(list.filter((p) => p.status === 'active'));
      })
      .catch(() => {});

    if (!compact) {
      apiFetch('/api/community/commerce/overview')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.roastDrop && Array.isArray(data.roastDrop.options)) {
            setRoastOptions(data.roastDrop.options);
            setMyRoastVoteId(data.roastDrop.myVoteOptionId || null);
            if (data.roastDrop.earlyBirdVoucher) {
              setEarlyBirdVoucher(String(data.roastDrop.earlyBirdVoucher));
            }
          }
        })
        .catch(() => {});
    }
  }, [apiFetch, compact]);

  const activePollIndex = (getTodayPollIndex() + pollOffset) % DAILY_POLLS.length;
  const poll = DAILY_POLLS[activePollIndex];
  const userChoice = storeState.votes[poll.id] || null;

  const stats = useMemo(() => {
    const countA = poll.optionA.baseVotes + (userChoice === 'A' ? 1 : 0);
    const countB = poll.optionB.baseVotes + (userChoice === 'B' ? 1 : 0);
    const total = countA + countB;
    const pctA = Math.round((countA / total) * 100);
    const pctB = 100 - pctA;
    return { countA, countB, total, pctA, pctB };
  }, [poll, userChoice]);

  const handleVote = (side: 'A' | 'B') => {
    if (userChoice) return;
    const next: PollStorage = {
      votes: { ...storeState.votes, [poll.id]: side },
      totalPoints: storeState.totalPoints + 15,
    };
    setStoreState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      const existingBeans = Number(window.localStorage.getItem('roar_bonus_beans_v1') || '0');
      window.localStorage.setItem('roar_bonus_beans_v1', String(existingBeans + 15));
    } catch {
      // ignore
    }
    showToast(
      t(
        'Cảm ơn bạn đã bình chọn! +15 ROAR Bean đã được ghi nhận hôm nay.',
        'Vote recorded! +15 ROAR Beans credited today.'
      )
    );
  };

  const pickedOption = userChoice === 'A' ? poll.optionA : userChoice === 'B' ? poll.optionB : null;
  const votedCount = Object.keys(storeState.votes).length;

  const handleQuickAddBySlug = (slug: string, labelSuffix?: string, applyVoucher?: string) => {
    const matched = products.find((p) => p.slug === slug) || products[0];
    if (!matched) return;
    const firstVar = matched.variants?.[0] || {
      label: 'Standard',
      priceVnd: matched.price_vnd,
      priceUsd: matched.price_usd,
    };
    addToCart({
      productId: matched.id,
      slug: matched.slug,
      sku: matched.sku,
      nameVi: matched.name_vi,
      nameEn: matched.name_en,
      variantLabel: labelSuffix ? `${firstVar.label} · ${labelSuffix}` : firstVar.label,
      unitPriceVnd: firstVar.priceVnd,
      unitPriceUsd: firstVar.priceUsd,
      quantity: 1,
      imageKey: matched.image_key,
      unit: 'unit',
    });
    if (applyVoucher) setPendingVoucherCode(applyVoucher);
    setCartOpen(true);
    showToast(
      t(
        `Đã thêm ${matched.name_vi} vào giỏ hàng${applyVoucher ? ` + gắn sẵn mã ${applyVoucher} (-15%)` : ''}!`,
        `Added ${matched.name_en} to cart${applyVoucher ? ` + applied ${applyVoucher} (-15%)` : ''}!`
      )
    );
  };

  const handleVoteRoastDrop = async (opt: RoastDropOptionItem) => {
    if (myRoastVoteId || votingDropId) return;
    setVotingDropId(opt.id);
    try {
      const res = await apiFetch('/api/community/commerce/roast-drop/vote', {
        method: 'POST',
        body: JSON.stringify({ optionId: opt.id }),
      });
      const data = res.ok ? await res.json() : null;
      if (data?.ok) {
        if (Array.isArray(data.options)) setRoastOptions(data.options);
        setMyRoastVoteId(String(data.myVoteOptionId || opt.id));
        const code = String(data.earlyBirdVoucher || earlyBirdVoucher);
        setEarlyBirdVoucher(code);
        setPendingVoucherCode(code);
        if (Number(data.pointsAwarded || 0) > 0) {
          refreshUser();
        }
        showToast(
          t(
            `Đã bình chọn "${opt.name_vi}"!${data.pointsAwarded ? ` +${data.pointsAwarded} điểm thưởng &` : ''} Mở khóa mã đặt trước ${code} (-15%).`,
            `Voted for "${opt.name_en}"!${data.pointsAwarded ? ` +${data.pointsAwarded} pts &` : ''} Unlocked early-bird code ${code} (-15%).`
          )
        );
      }
    } finally {
      setVotingDropId(null);
    }
  };

  const totalRoastDropVotes = useMemo(
    () => roastOptions.reduce((sum, item) => sum + Number(item.votes_count || 0), 0),
    [roastOptions]
  );

  return (
    <div className="space-y-6">
    <section
      aria-labelledby="daily-coffee-poll-heading"
      className={`bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 ${
        compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'
      } space-y-4`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              {t('Bình Chọn Gu Nhanh Mỗi Ngày', 'Daily Coffee Showdown')}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {t('+15 ROAR Bean / lượt', '+15 ROAR Beans / vote')}
            </span>
            {votedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#202020]/65 dark:text-[#F1EFEA]/70">
                  {t(`Đã chọn ${votedCount}/${DAILY_POLLS.length} kèo`, `${votedCount}/${DAILY_POLLS.length} voted`)}
                </span>
              </>
            )}
          </p>
          <h3
            id="daily-coffee-poll-heading"
            className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance"
          >
            {isVi ? poll.questionVi : poll.questionEn}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => setPollOffset((o) => o + 1)}
          className="text-xs font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/75 hover:text-[#00552B] dark:hover:text-[#C6A667] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{t('Xem kèo khác', 'Next Matchup')}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 2-Column 1-Tap Choice Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {([
          { side: 'A' as const, opt: poll.optionA, pct: stats.pctA, count: stats.countA },
          { side: 'B' as const, opt: poll.optionB, pct: stats.pctB, count: stats.countB },
        ]).map(({ side, opt, pct, count }) => {
          const picked = userChoice === side;
          return (
            <button
              key={side}
              type="button"
              disabled={Boolean(userChoice)}
              onClick={() => handleVote(side)}
              className={`relative overflow-hidden text-left rounded-xl border p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00552B] ${
                userChoice ? 'cursor-default' : 'cursor-pointer hover:border-[#00552B] dark:hover:border-[#C6A667]'
              } ${
                picked
                  ? 'border-[#00552B] dark:border-[#C6A667] bg-[#FAF7F0] dark:bg-[#0E1512]'
                  : 'border-[#202020]/12 dark:border-white/15 bg-[#FAF7F0]/55 dark:bg-[#0E1512]/55'
              }`}
            >
              {/* Animated Result Fill Bar */}
              {userChoice && (
                <div
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                    picked
                      ? 'bg-[#00552B]/14 dark:bg-[#C6A667]/18'
                      : 'bg-[#202020]/5 dark:bg-white/6'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              )}

              <div className="relative flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                      {side}.
                    </span>
                    <span className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {isVi ? opt.labelVi : opt.labelEn}
                    </span>
                    {picked && <Check className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />}
                  </div>
                  <p className="text-xs text-[#202020]/68 dark:text-[#F1EFEA]/72">
                    {isVi ? opt.subVi : opt.subEn}
                  </p>
                </div>

                {userChoice ? (
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <p className="text-lg font-bold text-[#00552B] dark:text-[#C6A667] leading-none">
                      {pct}%
                    </p>
                    <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/60 mt-1">
                      {count.toLocaleString()}
                    </p>
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0 pt-0.5">
                    {t('Chọn', 'Vote')}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Post-Vote Match Recommendation */}
      {pickedOption ? (
        <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="text-[#202020]/75 dark:text-[#F1EFEA]/80">
            <span className="font-mono tabular-nums font-semibold text-[#202020] dark:text-[#F1EFEA]">
              {stats.total.toLocaleString()} {t('lượt bình chọn', 'votes')}
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              {t('Gợi ý hợp gu bạn vừa chọn:', 'Matched to your vote:')}{' '}
              <strong className="text-[#00552B] dark:text-[#C6A667]">
                {isVi ? pickedOption.productNameVi : pickedOption.productNameEn}
              </strong>
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleQuickAddBySlug(pickedOption.productSlug)}
              className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>{t('Thêm ngay vào giỏ', 'Add to Cart')}</span>
            </button>
            <Link
              to={localePath(`/product/${pickedOption.productSlug}`)}
              className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t('Xem chi tiết', 'Explore This Coffee')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-[#202020]/58 dark:text-[#F1EFEA]/62">
          {t(
            'Chạm chọn 1 trong 2 gu bên trên để xem tỷ lệ cộng đồng ROAR COFFEE và nhận +15 ROAR Bean ngay.',
            'Tap either side to reveal live community results and earn +15 ROAR Beans instantly.'
          )}
        </p>
      )}
    </section>

    {/* Limited Roast Drop Vote & Early-Bird Pre-Order (-15%) */}
    {!compact && roastOptions.length > 0 && (
      <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#00552B]/20 dark:border-[#C6A667]/25 p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('Bình Chọn Mẻ Rang Giới Hạn Tháng Tới · Early-Bird -15%', 'Next Limited Roast Drop Vote · Early-Bird -15%')}</span>
            </p>
            <h3 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Bạn Muốn Xưởng ROAR Rang Mẻ Micro-Lot Nào Tiếp Theo?', 'Which Micro-Lot Should ROAR Roastery Drop Next?')}
            </h3>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
              {t(
                'Bình chọn 1 chạm để nhận +15 điểm ROAR Member & mở khóa ngay mã đặt trước -15% cho dòng hạt bạn yêu thích.',
                'Vote in 1 tap to earn +15 ROAR Member Points and instantly unlock 15% OFF early-bird pre-order.'
              )}
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#C6A667]/40 text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5" />
            <span>{earlyBirdVoucher} (-15%)</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {roastOptions.map((opt) => {
            const pct = totalRoastDropVotes > 0 ? Math.round((opt.votes_count / totalRoastDropVotes) * 100) : 0;
            const isMine = myRoastVoteId === opt.id;
            const isVoting = votingDropId === opt.id;
            return (
              <div
                key={opt.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                  isMine
                    ? 'border-[#00552B] dark:border-[#C6A667] bg-[#FAF7F0] dark:bg-[#0E1512]'
                    : 'border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF]/60 dark:bg-[#0E1512]/60'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-[#00552B] dark:text-[#C6A667] font-semibold">
                      {isVi ? opt.origin_vi : opt.origin_en}
                    </span>
                    <span className="font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                      {pct}% ({opt.votes_count})
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {isVi ? opt.name_vi : opt.name_en}
                  </h4>
                  <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                    {isVi ? opt.notes_vi : opt.notes_en}
                  </p>
                  <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#00552B] dark:bg-[#C6A667] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {!myRoastVoteId ? (
                    <button
                      type="button"
                      disabled={Boolean(votingDropId)}
                      onClick={() => handleVoteRoastDrop(opt)}
                      className="w-full py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      {isVoting ? t('Đang ghi nhận...', 'Voting...') : t('Bình chọn (+15đ & mở -15%)', 'Vote (+15 pts & -15%)')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickAddBySlug(
                          opt.product_slug,
                          t('Đặt trước Early-Bird', 'Early-Bird Pre-Order'),
                          earlyBirdVoucher
                        )
                      }
                      className={`w-full py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        isMine
                          ? 'bg-[#00552B] hover:bg-[#003D25] text-white'
                          : 'bg-[#C6A667] hover:bg-[#b59454] text-[#111111]'
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>
                        {isMine
                          ? t(`Đặt trước 1 chạm (-15% · ${earlyBirdVoucher})`, `1-Tap Pre-Order (-15%)`)
                          : t('Thêm mẻ này (-15%)', 'Pre-Order (-15%)')}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    )}
    </div>
  );
};

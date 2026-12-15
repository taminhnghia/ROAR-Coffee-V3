import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Gavel,
  Heart,
  Radio,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import {
  parseConfiguredAuctionItems,
  type LiveAuctionItemConfig,
} from './admin/AdminSlashAuctionManager';
import { MediaImage } from './MediaImage';
import { gameSound } from './games/RoarGamesSound';

interface BidEvent {
  id: string;
  bidderName: string;
  amountVnd: number;
  isMe: boolean;
  timeLabel: string;
  message?: string;
}

interface FloatingReaction {
  id: number;
  emoji: string;
  leftPct: number;
}

const RIVAL_BIDDERS = [
  'Minh Khôi · Q.1',
  'Lan Anh · Đà Lạt',
  'Huy Barista · HN',
  'Thảo Vy · Thủ Đức',
  'Đức Anh · Đà Nẵng',
  'Quốc Bảo · Cần Thơ',
  'Ngọc Hân · Q.7',
];

const LIVE_COMMENTS = [
  'Hạt này pha Phin thơm nức luôn!',
  'Giá này quá hời rồi mọi người ơi!',
  'Mới nhận mẻ hôm qua, crema dày đỉnh thật',
  'Trả thêm 10K chốt liền tay nào!',
  'Rang mộc 100% uống tỉnh táo cả ngày',
];

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

export const LiveAuctionSection: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { settings, user, addToCart, formatPrice, showToast } = useStore();
  const navigate = useNavigate();

  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setCatalogProducts(list || []))
      .catch(() => {});
  }, []);

  const auctionLots = useMemo(
    () => parseConfiguredAuctionItems(settings.live_auction_items_json, catalogProducts),
    [settings.live_auction_items_json, catalogProducts]
  );

  const [lotIdx, setLotIdx] = useState(0);
  const activeLot: LiveAuctionItemConfig = auctionLots[lotIdx] || auctionLots[0];

  const [currentBidVnd, setCurrentBidVnd] = useState<number>(activeLot.startPriceVnd);
  const [highestBidder, setHighestBidder] = useState<string>(t('Giá khởi điểm', 'Opening Bid'));
  const [isUserLeading, setIsUserLeading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(activeLot.durationSec || 90);
  const [ended, setEnded] = useState(false);
  const [crowdMode, setCrowdMode] = useState(true);
  const [viewerCount, setViewerCount] = useState(148);
  const [likeCount, setLikeCount] = useState(1240);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [customBid, setCustomBid] = useState('');
  const [events, setEvents] = useState<BidEvent[]>([]);
  const reactionIdRef = useRef(1);

  // Reset lot room when switching product lot
  const initLot = (lot: LiveAuctionItemConfig) => {
    setCurrentBidVnd(lot.startPriceVnd);
    setHighestBidder(t('Giá khởi điểm sàn', 'Opening Price'));
    setIsUserLeading(false);
    setSecondsLeft(lot.durationSec || 90);
    setEnded(false);
    setCustomBid('');
    setEvents([
      {
        id: `init-${Date.now()}`,
        bidderName: 'ROAR Live Host',
        amountVnd: lot.startPriceVnd,
        isMe: false,
        timeLabel: nowTimeStr(),
        message: t(
          `Mở phiên đấu giá ${lot.nameVi} từ ${lot.startPriceVnd.toLocaleString('vi-VN')}₫! Ai trả cao nhất khi hết giờ chốt ngay!`,
          `Live auction started for ${lot.nameEn} from ${lot.startPriceVnd.toLocaleString('en-US')}₫!`
        ),
      },
    ]);
  };

  useEffect(() => {
    initLot(activeLot);
  }, [activeLot.slug, lotIdx]);

  // Countdown tick
  useEffect(() => {
    if (ended) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setEnded(true);
          return 0;
        }
        return prev - 1;
      });
      setViewerCount((v) => Math.max(92, v + (Math.random() > 0.5 ? 2 : -1)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [ended]);

  // Optional live crowd energy (simulated competing bids up to ~78% of buyNowPrice)
  useEffect(() => {
    if (ended || !crowdMode) return;
    const capVnd = Math.round(activeLot.buyNowPriceVnd * 0.78);
    const id = window.setInterval(() => {
      if (Math.random() > 0.42) return;
      setCurrentBidVnd((curr) => {
        if (curr + activeLot.bidStepVnd > capVnd) return curr;
        const nextAmt = curr + activeLot.bidStepVnd;
        const rival = RIVAL_BIDDERS[Math.floor(Math.random() * RIVAL_BIDDERS.length)];
        setHighestBidder(rival);
        setIsUserLeading(false);
        setEvents((prev) => [
          {
            id: `rival-${Date.now()}-${Math.random()}`,
            bidderName: rival,
            amountVnd: nextAmt,
            isMe: false,
            timeLabel: nowTimeStr(),
            message: Math.random() > 0.6 ? LIVE_COMMENTS[Math.floor(Math.random() * LIVE_COMMENTS.length)] : undefined,
          },
          ...prev.slice(0, 18),
        ]);
        return nextAmt;
      });
    }, 6500);
    return () => window.clearInterval(id);
  }, [ended, crowdMode, activeLot.buyNowPriceVnd, activeLot.bidStepVnd]);

  const spawnReaction = (emoji: string) => {
    const id = reactionIdRef.current++;
    setLikeCount((c) => c + 1);
    setReactions((prev) => [...prev.slice(-10), { id, emoji, leftPct: 14 + Math.random() * 72 }]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 1100);
  };

  const placeBid = (incrementVnd: number) => {
    if (ended) return;
    const nextAmt = currentBidVnd + Math.max(activeLot.bidStepVnd, incrementVnd);
    const myName = user?.fullName || t('Bạn (Khách Live)', 'You (Live Bidder)');
    setCurrentBidVnd(nextAmt);
    setHighestBidder(myName);
    setIsUserLeading(true);
    gameSound.playCorrect();
    spawnReaction('🔥');
    // Anti-snipe rule: bids in the final 10s extend timer to 12s
    setSecondsLeft((s) => (s < 12 ? 12 : s));
    setEvents((prev) => [
      {
        id: `me-${Date.now()}`,
        bidderName: myName,
        amountVnd: nextAmt,
        isMe: true,
        timeLabel: nowTimeStr(),
      },
      ...prev.slice(0, 18),
    ]);
    showToast(
      t(
        `Bạn đang dẫn đầu với mức giá ${nextAmt.toLocaleString('vi-VN')}₫!`,
        `You are leading with ${nextAmt.toLocaleString('en-US')}₫!`
      )
    );
  };

  const handleCustomBid = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customBid.replace(/[^\d]/g, ''));
    const minReq = currentBidVnd + activeLot.bidStepVnd;
    if (!val || val < minReq) {
      showToast(
        t(
          `Giá đấu phải từ ${minReq.toLocaleString('vi-VN')}₫ trở lên.`,
          `Minimum bid is ${minReq.toLocaleString('en-US')}₫.`
        )
      );
      return;
    }
    placeBid(val - currentBidVnd);
    setCustomBid('');
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = chatInput.trim();
    if (!msg) return;
    setEvents((prev) => [
      {
        id: `chat-${Date.now()}`,
        bidderName: user?.fullName || t('Bạn', 'You'),
        amountVnd: 0,
        isMe: true,
        timeLabel: nowTimeStr(),
        message: msg,
      },
      ...prev.slice(0, 18),
    ]);
    setChatInput('');
  };

  const handleClaimAuctionItem = (finalPriceVnd: number, isBuyNow = false) => {
    const matched = catalogProducts.find((p) => p.slug === activeLot.slug);
    addToCart({
      productId: matched?.id || 9000 + lotIdx,
      slug: activeLot.slug,
      sku: matched?.sku || `AUCTION-${activeLot.slug.toUpperCase().slice(0, 8)}`,
      nameVi: isBuyNow ? `${activeLot.nameVi} (Mua Ngay Live)` : `${activeLot.nameVi} (Thắng Đấu Giá)`,
      nameEn: isBuyNow ? `${activeLot.nameEn} (Live Buy Now)` : `${activeLot.nameEn} (Auction Win)`,
      variantLabel: isBuyNow ? t('Chốt Mua Ngay Live', 'Live Buy Now') : t('Giá Thắng Đấu Giá Live', 'Live Auction Win'),
      unitPriceVnd: finalPriceVnd,
      unitPriceUsd: Math.round((finalPriceVnd / 25000) * 100) / 100,
      quantity: 1,
      imageKey: activeLot.imageKey,
      unit: 'unit',
    });
    gameSound.victoryFanfare();
    showToast(
      t(
        `Đã thêm ${activeLot.nameVi} vào giỏ với giá ${finalPriceVnd.toLocaleString('vi-VN')}₫!`,
        `Added ${activeLot.nameEn} to cart at ${finalPriceVnd.toLocaleString('en-US')}₫!`
      )
    );
    navigate(localePath('/checkout'));
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const savingsPct = Math.max(0, Math.round((1 - currentBidVnd / Math.max(1, activeLot.retailPriceVnd)) * 100));

  return (
    <div className="space-y-4">
      {/* Main TikTok-Style Live Auction Stage */}
      <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-[#071A12] via-[#0C261B] to-[#111915] border border-[#C6A667]/35 text-[#F8F5EF] shadow-xl">
        {/* Top Live Status Bar */}
        <div className="px-4 py-2.5 bg-black/35 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-rose-600 text-white text-[11px] font-extrabold tracking-wider uppercase">
              <Radio className="w-3 h-3" />
              LIVE AUCTION
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-white/80 font-mono tabular-nums">
              <Eye className="w-3.5 h-3.5 text-[#C6A667]" />
              {viewerCount.toLocaleString('vi-VN')} {t('đang xem', 'watching')}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-rose-300 font-mono tabular-nums">
              <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
              {likeCount.toLocaleString('vi-VN')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-white/75 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={crowdMode}
                onChange={(e) => setCrowdMode(e.target.checked)}
                className="accent-[#C6A667]"
              />
              <span>{t('Sôi động phòng đấu', 'Live Crowd Mode')}</span>
            </label>
            <button
              type="button"
              onClick={() => initLot(activeLot)}
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('Phiên mới', 'New Round')}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
          {/* Left 7 cols: Live Visual Product Stage + Bid Controls */}
          <div className="lg:col-span-7 min-w-0 overflow-hidden p-4 sm:p-5 space-y-4 border-b lg:border-b-0 lg:border-r border-white/10 relative">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              {/* Visual Showcase Card with Floating Reactions */}
              <div className="sm:col-span-5 relative aspect-[4/5] rounded-xl overflow-hidden bg-black/40 border border-[#C6A667]/30">
                <MediaImage
                  imageKey={activeLot.imageKey}
                  alt={lang === 'vi' ? activeLot.nameVi : activeLot.nameEn}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25" />

                {/* Floating Reactions */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                  {reactions.map((r) => (
                    <span
                      key={r.id}
                      style={{ left: `${r.leftPct}%` }}
                      className="absolute bottom-6 text-xl animate-bounce opacity-95"
                    >
                      {r.emoji}
                    </span>
                  ))}
                </div>

                {/* Countdown Overlay */}
                <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-1 rounded-md font-mono text-xs font-extrabold inline-flex items-center gap-1 tabular-nums ${
                      secondsLeft <= 15 && !ended
                        ? 'bg-rose-600 text-white'
                        : 'bg-black/75 text-[#FDE68A] border border-[#C6A667]/40'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {ended ? t('ĐÃ CHỐT', 'ENDED') : `${mm}:${ss}`}
                  </span>
                  {savingsPct > 0 && (
                    <span className="px-2 py-1 rounded-md bg-[#00552B] text-[#86EFAC] font-mono text-[11px] font-bold">
                      -{savingsPct}%
                    </span>
                  )}
                </div>

                {/* Quick Reaction Tap Buttons */}
                <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                  {['❤️', '🔥', '☕'].map((emo) => (
                    <button
                      key={emo}
                      type="button"
                      onClick={() => spawnReaction(emo)}
                      className="w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 flex items-center justify-center text-sm cursor-pointer active:scale-125 transition-transform"
                    >
                      {emo}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price & Quick Bid Actions */}
              <div className="sm:col-span-7 min-w-0 space-y-3">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#C6A667]">
                    {t(`Lô đấu giá #${lotIdx + 1}/${auctionLots.length} · Chống bắn tỉa +12s`, `Lot #${lotIdx + 1}/${auctionLots.length} · Anti-snipe +12s`)}
                  </p>
                  <h2 className="text-lg sm:text-xl font-bold text-white leading-snug mt-0.5">
                    {lang === 'vi' ? activeLot.nameVi : activeLot.nameEn}
                  </h2>
                  <p className="text-xs text-white/70 mt-1">
                    {lang === 'vi' ? activeLot.subtitleVi : activeLot.subtitleEn}
                  </p>
                </div>

                {/* Current Highest Bid Panel */}
                <div className="rounded-xl bg-black/35 border border-[#C6A667]/35 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-white/70">
                    <span>{t('Giá đấu cao nhất hiện tại', 'Current Highest Bid')}</span>
                    <span className="line-through font-mono tabular-nums">
                      {t('Giá lẻ:', 'Retail:')} {formatPrice(activeLot.retailPriceVnd)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-2xl sm:text-3xl font-mono font-extrabold text-[#C6A667] tabular-nums">
                      {formatPrice(currentBidVnd)}
                    </p>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold inline-flex items-center gap-1 ${
                        isUserLeading
                          ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                          : 'bg-white/10 text-white/85'
                      }`}
                    >
                      <Trophy className="w-3 h-3 text-[#C6A667]" />
                      <span className="truncate max-w-[140px]">{highestBidder}</span>
                    </span>
                  </div>
                </div>

                {/* Action Buttons: Either Bid Now or Win Claim */}
                {ended ? (
                  <div className="rounded-xl p-3.5 bg-emerald-950/70 border border-emerald-400/40 space-y-2.5">
                    <div className="flex items-center gap-2 text-emerald-200 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {isUserLeading
                          ? t(
                              `CHÚC MỪNG! Bạn đã thắng phiên đấu giá với giá ${formatPrice(currentBidVnd)}!`,
                              `CONGRATS! You won this auction at ${formatPrice(currentBidVnd)}!`
                            )
                          : t(
                              `Phiên đã chốt cho ${highestBidder} (${formatPrice(currentBidVnd)}). Bạn vẫn có thể Mua Ngay hoặc mở phiên mới!`,
                              `Closed to ${highestBidder} (${formatPrice(currentBidVnd)}). Start a new round or Buy Now!`
                            )}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {isUserLeading ? (
                        <button
                          type="button"
                          onClick={() => handleClaimAuctionItem(currentBidVnd, false)}
                          className="flex-1 py-2.5 px-4 rounded-lg bg-[#C6A667] hover:bg-[#D5B87B] text-[#111111] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ShoppingBag className="w-4 h-4" />
                          <span>{t('Chốt đơn giá thắng ngay!', 'Claim Winning Price')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => initLot(activeLot)}
                          className="flex-1 py-2 px-3 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-bold cursor-pointer"
                        >
                          {t('Mở phiên đấu giá tiếp theo', 'Start Next Round')}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {/* Quick TikTok-Style 1-Tap Bid Buttons */}
                    <div className="grid grid-cols-3 gap-2">
                      {[activeLot.bidStepVnd, activeLot.bidStepVnd * 2, activeLot.bidStepVnd * 5].map((step) => (
                        <button
                          key={step}
                          type="button"
                          onClick={() => placeBid(step)}
                          className="py-2.5 px-2 rounded-lg bg-[#C6A667] hover:bg-[#D9BC80] text-[#0E1512] text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform shadow"
                        >
                          <Gavel className="w-3.5 h-3.5 shrink-0" />
                          <span>+{Math.round(step / 1000)}K</span>
                        </button>
                      ))}
                    </div>

                    {/* Custom Bid + Buy Now (stacked cleanly to prevent column overflow) */}
                    <div className="space-y-2">
                      <form onSubmit={handleCustomBid} className="flex items-center gap-1.5 min-w-0">
                        <input
                          type="number"
                          step={5000}
                          value={customBid}
                          onChange={(e) => setCustomBid(e.target.value)}
                          placeholder={t(
                            `Trả giá từ ${((currentBidVnd + activeLot.bidStepVnd) / 1000).toLocaleString('vi-VN')}K...`,
                            `Bid from ${((currentBidVnd + activeLot.bidStepVnd) / 1000).toLocaleString()}K...`
                          )}
                          className="flex-1 min-w-0 w-full px-3 py-2 rounded-lg bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/45 font-mono"
                        />
                        <button
                          type="submit"
                          className="shrink-0 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#006B37] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          {t('Đặt giá', 'Bid')}
                        </button>
                      </form>
                      <button
                        type="button"
                        onClick={() => handleClaimAuctionItem(activeLot.buyNowPriceVnd, true)}
                        className="w-full px-3.5 py-2 rounded-lg bg-white/12 hover:bg-white/20 border border-[#C6A667]/45 text-[#FDE68A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Zap className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {t('Mua ngay', 'Buy Now')} {formatPrice(activeLot.buyNowPriceVnd)}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right 5 cols: Live Bid Stream & Interactive Chat */}
          <div className="lg:col-span-5 min-w-0 p-4 flex flex-col justify-between bg-black/20 min-h-[340px] max-h-[430px]">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="text-xs font-bold text-[#C6A667] inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                {t('Nhật Ký Trả Giá & Bình Luận Live', 'Live Bids & Viewer Feed')}
              </span>
              <span className="text-[10px] font-mono text-white/55">
                {events.length} {t('tương tác', 'events')}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto py-2.5 space-y-2 pr-1">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className={`rounded-lg px-2.5 py-2 text-xs border ${
                    ev.isMe
                      ? 'bg-[#00552B]/40 border-[#C6A667]/45'
                      : 'bg-white/5 border-white/8'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-bold truncate ${ev.isMe ? 'text-[#FDE68A]' : 'text-emerald-200'}`}>
                      {ev.bidderName}
                    </span>
                    <span className="text-[10px] font-mono text-white/45 shrink-0">{ev.timeLabel}</span>
                  </div>
                  {ev.amountVnd > 0 && (
                    <p className="text-[11px] font-mono font-bold text-[#C6A667] mt-0.5">
                      {t('Trả giá:', 'Bid:')} {formatPrice(ev.amountVnd)}
                    </p>
                  )}
                  {ev.message && <p className="text-[11px] text-white/85 mt-0.5 leading-snug">{ev.message}</p>}
                </div>
              ))}
            </div>

            <form onSubmit={handleSendChat} className="pt-2 border-t border-white/10 flex items-center gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t('Bình luận hoặc hỏi rang xay...', 'Send live comment...')}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/45"
              />
              <button
                type="submit"
                className="p-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] cursor-pointer"
                aria-label={t('Gửi bình luận', 'Send comment')}
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Upcoming / Switchable Auction Lots */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Các Lô Cà Phê Đang Mở Đấu Giá', 'Live Auction Lots Lineup')}</span>
          </h3>
          <Link to={localePath('/shop')} className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline">
            {t('Xem tất cả sản phẩm →', 'Browse all products →')}
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {auctionLots.map((lot, idx) => {
            const active = idx === lotIdx;
            return (
              <button
                key={`${lot.slug}-${idx}`}
                type="button"
                onClick={() => setLotIdx(idx)}
                className={`text-left rounded-xl p-2.5 border transition-colors cursor-pointer flex items-center gap-2.5 ${
                  active
                    ? 'bg-[#00552B] text-white border-[#C6A667]'
                    : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/50'
                }`}
              >
                <div className="w-12 h-14 rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF]">
                  <MediaImage imageKey={lot.imageKey} alt={lot.nameVi} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-[10px] font-mono font-bold ${active ? 'text-[#FDE68A]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                    {t('Khởi điểm', 'From')} {formatPrice(lot.startPriceVnd)}
                  </p>
                  <p className={`text-xs font-bold line-clamp-2 leading-snug ${active ? 'text-white' : 'text-[#202020] dark:text-[#F1EFEA]'}`}>
                    {lang === 'vi' ? lot.nameVi : lot.nameEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

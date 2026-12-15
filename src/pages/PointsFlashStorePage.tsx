import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, Coins, Copy, Flame, Gift, ShoppingBag, Sparkles, Ticket } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface FlashItem {
  key: string;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  retailVnd: number;
  pointsCost: number;
  totalStock: number;
  claimed: number;
  remaining: number;
  category: string;
}

interface FlashClaim {
  id: number;
  voucher_code: string;
  item_key: string;
  item_title_vi: string;
  item_title_en: string;
  points_spent: number;
  status: string;
  created_at: string;
}

function getNextDropCountdown(): { labelVi: string; labelEn: string; remainingText: string } {
  const now = new Date();
  const h = now.getHours();
  const target = new Date(now);
  let slotLabelVi = 'Khung 12:00 Trưa';
  let slotLabelEn = '12:00 Noon Drop';

  if (h < 12) {
    target.setHours(12, 0, 0, 0);
  } else if (h < 20) {
    target.setHours(20, 0, 0, 0);
    slotLabelVi = 'Khung 20:00 Tối';
    slotLabelEn = '20:00 Evening Drop';
  } else {
    target.setDate(target.getDate() + 1);
    target.setHours(12, 0, 0, 0);
    slotLabelVi = 'Khung 12:00 Ngày Mai';
    slotLabelEn = 'Tomorrow 12:00 Drop';
  }

  const diffSec = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return { labelVi: slotLabelVi, labelEn: slotLabelEn, remainingText: `${hrs}:${mins}:${secs}` };
}

export const PointsFlashStorePage: React.FC = () => {
  const { lang, localePath } = useI18n();
  const { user, apiFetch } = useStore();
  const vi = lang === 'vi';

  const [items, setItems] = useState<FlashItem[]>([]);
  const [myClaims, setMyClaims] = useState<FlashClaim[]>([]);
  const [availablePoints, setAvailablePoints] = useState(0);
  const [loading, setLoading] = useState(true);
  const [redeemingKey, setRedeemingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string; code?: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState('');
  const [countdown, setCountdown] = useState(() => getNextDropCountdown());

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getNextDropCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const loadStore = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/points-flash-store');
      const data = await res.json();
      if (res.ok && data?.ok) {
        setItems(data.items || []);
        setMyClaims(data.myClaims || []);
        setAvailablePoints(Number(data.availablePoints || 0));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadStore();
  }, [loadStore, user?.id]);

  const handleRedeem = async (item: FlashItem) => {
    if (!user) {
      setFeedback({
        type: 'err',
        text: vi ? 'Vui lòng đăng nhập tài khoản ROAR Club để đổi điểm lấy quà 0₫.' : 'Please sign in to redeem ROAR Points.',
      });
      return;
    }
    setRedeemingKey(item.key);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/points-flash-store/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemKey: item.key }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setAvailablePoints(Number(data.availablePoints ?? availablePoints));
        setFeedback({
          type: 'ok',
          text: vi
            ? `Đổi thành công "${item.titleVi}" bằng ${item.pointsCost} điểm ROAR!`
            : `Redeemed "${item.titleEn}" for ${item.pointsCost} ROAR Points!`,
          code: data.voucherCode,
        });
        await loadStore();
      } else {
        setFeedback({ type: 'err', text: data?.error || (vi ? 'Không thể đổi điểm lúc này.' : 'Redemption failed.') });
      }
    } catch (e: any) {
      setFeedback({ type: 'err', text: e?.message || (vi ? 'Không thể đổi điểm lúc này.' : 'Redemption failed.') });
    } finally {
      setRedeemingKey(null);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(''), 1800);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0A0F0C] text-[#1A1F1C] dark:text-[#F4F1EA] pb-20">
      <section className="bg-gradient-to-br from-[#003D25] via-[#00552B] to-[#0C2418] text-white py-10 sm:py-14 px-4">
        <div className="max-w-6xl mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-mono text-[#E6C57F]">
              <span>ROAR POINTS FLASH STORE</span>
              <span aria-hidden="true">·</span>
              <span>{vi ? 'Mở Suất 12:00 & 20:00 Hàng Ngày' : 'Daily 12:00 & 20:00 Flash Drops'}</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold leading-tight text-balance">
              {vi ? 'Đổi Điểm ROAR Săn Quà 0₫' : 'ROAR Points Flash Store · 0₫ Rewards'}
            </h1>
            <p className="text-sm text-white/80 leading-relaxed">
              {vi
                ? 'Dùng điểm ROAR tích từ 115+ Mini-Game, Điểm Danh & Đơn Hàng để đổi trực tiếp cà phê hạt rang mới, phin giấy, hạt dinh dưỡng và ly giữ nhiệt giới hạn.'
                : 'Spend ROAR Points earned from 115+ Mini-Games, Check-ins & Orders to claim fresh-roast coffee, drip bags, snacks, and limited tumblers.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="rounded-xl bg-black/25 border border-white/15 px-4 py-3">
              <div className="text-[11px] text-white/65 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#E6C57F]" />
                <span>{vi ? countdown.labelVi : countdown.labelEn}</span>
              </div>
              <div className="text-xl font-mono font-bold tabular-nums text-[#E6C57F] mt-0.5">
                {countdown.remainingText}
              </div>
            </div>
            <div className="rounded-xl bg-black/25 border border-[#C6A667]/40 px-4 py-3">
              <div className="text-[11px] text-white/65 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-[#E6C57F]" />
                <span>{vi ? 'Ví Điểm ROAR' : 'Your Points'}</span>
              </div>
              <div className="text-xl font-mono font-bold tabular-nums text-white mt-0.5">
                {user ? `${availablePoints.toLocaleString('vi-VN')}đ` : '—'}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-8 space-y-8">
        {feedback && (
          <div
            className={`rounded-xl border px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-100'
            }`}
          >
            <span className="font-medium">{feedback.text}</span>
            {feedback.code && (
              <button
                type="button"
                onClick={() => copyCode(feedback.code!)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-mono text-xs font-bold cursor-pointer"
              >
                {copiedCode === feedback.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{feedback.code}</span>
              </button>
            )}
          </div>
        )}

        {!user && (
          <div className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-bold text-base">{vi ? 'Đăng nhập để mở khóa ví điểm ROAR' : 'Sign in to unlock your ROAR Points wallet'}</h2>
              <p className="text-xs text-[#202020]/70 dark:text-[#F4F1EA]/70">
                {vi ? 'Chưa có điểm? Ghé Đấu Trường Mini-Game /play kiếm ngay 50–300 điểm mỗi ngày!' : 'Need points? Visit /play to earn 50–300 points daily!'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link to={localePath('/tai-khoan')} className="px-4 py-2.5 rounded-xl bg-[#00552B] text-white text-xs font-bold">
                {vi ? 'Đăng Nhập Ngay' : 'Sign In'}
              </Link>
              <Link to={localePath('/play')} className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-bold">
                {vi ? 'Chơi Game Kiếm Điểm' : 'Earn Points'}
              </Link>
            </div>
          </div>
        )}

        {/* Flash Items Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-56 rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/8 dark:border-white/8 animate-pulse" />
              ))
            : items.map((item) => {
                const pctLeft = Math.round((item.remaining / Math.max(1, item.totalStock)) * 100);
                const canAfford = user && availablePoints >= item.pointsCost && item.remaining > 0;
                return (
                  <article
                    key={item.key}
                    className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
                        <span className="font-medium text-[#00552B] dark:text-[#C6A667]">{item.category}</span>
                        <span className="font-mono tabular-nums line-through">{item.retailVnd.toLocaleString('vi-VN')}₫</span>
                      </div>
                      <h3 className="font-serif text-lg font-bold leading-snug">
                        {vi ? item.titleVi : item.titleEn}
                      </h3>
                      <p className="text-xs text-[#202020]/70 dark:text-[#F4F1EA]/70 leading-relaxed">
                        {vi ? item.subtitleVi : item.subtitleEn}
                      </p>

                      {/* Remaining Stock Gauge */}
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-[#202020]/65 dark:text-[#F4F1EA]/65">
                            {vi ? 'Suất Flash còn lại' : 'Remaining Flash stock'}
                          </span>
                          <strong className={item.remaining <= 5 ? 'text-rose-600 dark:text-rose-400' : 'text-[#00552B] dark:text-[#C6A667]'}>
                            {item.remaining}/{item.totalStock}
                          </strong>
                        </div>
                        <div className="h-2 rounded-full bg-[#202020]/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className={`h-full transition-all ${item.remaining <= 5 ? 'bg-rose-500' : 'bg-[#00552B] dark:bg-[#C6A667]'}`}
                            style={{ width: `${pctLeft}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-3">
                      <div className="font-mono tabular-nums">
                        <div className="text-[10px] text-[#202020]/55 dark:text-[#F4F1EA]/55">{vi ? 'CHỈ CẦN' : 'ONLY'}</div>
                        <div className="text-lg font-extrabold text-[#00552B] dark:text-[#C6A667]">
                          {item.pointsCost} {vi ? 'điểm' : 'pts'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={redeemingKey === item.key || item.remaining <= 0}
                        onClick={() => handleRedeem(item)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                          item.remaining <= 0
                            ? 'bg-gray-200 dark:bg-white/10 text-gray-500 cursor-not-allowed'
                            : canAfford
                              ? 'bg-[#00552B] hover:bg-[#003D25] text-white'
                              : 'bg-[#C6A667]/20 hover:bg-[#C6A667]/35 text-[#1A1F1C] dark:text-[#F3D79B] border border-[#C6A667]/45'
                        }`}
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>
                          {item.remaining <= 0
                            ? vi
                              ? 'Hết Suất'
                              : 'Sold Out'
                            : redeemingKey === item.key
                              ? vi
                                ? 'Đang đổi...'
                                : 'Redeeming...'
                              : vi
                                ? 'Đổi Quà 0₫'
                                : 'Redeem 0₫'}
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
        </div>

        {/* My Redeemed Flash Vouchers */}
        {myClaims.length > 0 && (
          <section className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Ticket className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                <h2 className="font-serif text-xl font-bold">{vi ? 'Kho Quà Flash Đã Đổi Của Bạn' : 'Your Redeemed Flash Rewards'}</h2>
              </div>
              <Link to={localePath('/checkout')} className="inline-flex items-center gap-1 text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:underline">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{vi ? 'Dùng tại Giỏ hàng' : 'Use at Checkout'}</span>
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myClaims.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{vi ? c.item_title_vi : c.item_title_en || c.item_title_vi}</div>
                    <div className="text-xs font-mono text-[#202020]/60 dark:text-[#F4F1EA]/60 tabular-nums">
                      -{c.points_spent}đ · {new Date(c.created_at).toLocaleDateString('vi-VN')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyCode(c.voucher_code)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] font-mono text-xs font-bold cursor-pointer shrink-0"
                  >
                    {copiedCode === c.voucher_code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{c.voucher_code}</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quick Link to Earn More Points */}
        <div className="rounded-2xl bg-[#00552B]/8 dark:bg-[#C6A667]/10 border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Flame className="w-6 h-6 text-[#00552B] dark:text-[#C6A667] shrink-0" />
            <div>
              <h3 className="font-bold text-sm">{vi ? 'Thiếu điểm đổi quà? Săn ngay tại Đấu Trường 115+ Mini-Game!' : 'Need more points? Play 115+ Mini-Games!'}</h3>
              <p className="text-xs text-[#202020]/70 dark:text-[#F4F1EA]/70">
                {vi ? 'Mỗi ngày có 3 lượt chơi miễn phí/game + thưởng điểm danh + Giải Đấu Hàng Xóm Tuần.' : '3 free plays/game daily + check-in streaks + Weekly Neighbor League.'}
              </p>
            </div>
          </div>
          <Link
            to={localePath('/play')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#E6C57F]" />
            <span>{vi ? 'Vào Đấu Trường ROAR Play' : 'Open ROAR Play'}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

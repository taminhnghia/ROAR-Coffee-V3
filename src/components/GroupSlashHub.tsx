import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Copy, Flame, Gift, Scissors, Share2, Sparkles, Tag, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';
import { MediaImage } from './MediaImage';
import type { GroupSlashProductSpec } from '../lib/viralEngagementCatalog';
import { gameSound } from './games/RoarGamesSound';

interface SlashSession {
  code: string;
  ownerUserId: number;
  ownerName: string;
  productSlug: string;
  productNameVi: string;
  productNameEn: string;
  imageKey: string;
  basePriceVnd: number;
  maxDiscountVnd: number;
  currentDiscountVnd: number;
  finalPriceVnd: number;
  minOrderVnd: number;
  status: 'active' | 'locked';
  voucherCode: string;
  expiresAt: string;
  helpersCount: number;
  helpers: Array<{ name: string; amountVnd: number; createdAt: string }>;
}

const SLASH_FP_KEY = 'roar_slash_fp_v1';
function getOrCreateFingerprint(): string {
  try {
    let fp = localStorage.getItem(SLASH_FP_KEY);
    if (!fp) {
      fp = `fp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
      localStorage.setItem(SLASH_FP_KEY, fp);
    }
    return fp;
  } catch {
    return `fp_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const GroupSlashHub: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const [searchParams] = useSearchParams();
  const { apiFetch, user, showToast, refreshUser, setPendingVoucherCode } = useStore();

  const [products, setProducts] = useState<GroupSlashProductSpec[]>([]);
  const [mySessions, setMySessions] = useState<SlashSession[]>([]);
  const [invitedSession, setInvitedSession] = useState<SlashSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState('');
  const [helperNameInput, setHelperNameInput] = useState(user?.fullName || '');

  const slashParam = searchParams.get('slash') || '';

  const loadSlash = useCallback(async () => {
    try {
      const qs = slashParam ? `?code=${encodeURIComponent(slashParam)}` : '';
      const res = await apiFetch(`/api/viral/slash${qs}`);
      if (res.ok) {
        const d = await res.json();
        setProducts(d.products || []);
        setMySessions(d.mySessions || []);
        setInvitedSession(d.invitedSession || null);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, slashParam]);

  useEffect(() => {
    void loadSlash();
  }, [loadSlash, user?.id]);

  const handleStartSlash = async (productSlug: string) => {
    if (!user) {
      showToast(t('Vui lòng đăng nhập để mở phiên Chém Giá Tập Thể!', 'Sign in to launch a Group Slash deal!'));
      return;
    }
    setBusyCode(productSlug);
    try {
      const res = await apiFetch('/api/viral/slash/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productSlug }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể mở phiên Chém Giá.', 'Could not start slash session.'));
        return;
      }
      gameSound.playCorrect();
      showToast(
        t(
          'Đã mở phiên Chém Giá & tự chém mở hàng -10.000₫! Gửi link cho bạn bè chém tiếp nhé.',
          'Slash deal started with -10,000₫ opening cut! Share your link with friends.'
        )
      );
      await loadSlash();
    } finally {
      setBusyCode('');
    }
  };

  const handleHelpSlash = async (session: SlashSession) => {
    setBusyCode(session.code);
    try {
      const res = await apiFetch('/api/viral/slash/help', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: session.code,
          helperName: helperNameInput.trim() || user?.fullName || 'Bạn bè ROAR',
          fingerprint: getOrCreateFingerprint(),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể bấm Chém Giá hộ.', 'Could not slash this deal.'));
        return;
      }
      gameSound.victoryFanfare();
      setInvitedSession(d.session);
      showToast(
        d.helperBonusPts > 0
          ? t(
              `Tuyệt vời! Bạn vừa chém giảm -${Number(d.slashAmountVnd).toLocaleString('vi-VN')}₫ cho ${session.ownerName} & nhận ngay +${d.helperBonusPts} điểm ROAR!`,
              `Awesome! You slashed -${Number(d.slashAmountVnd).toLocaleString('en-US')}₫ and earned +${d.helperBonusPts} ROAR pts!`
            )
          : t(
              `Đã chém giảm -${Number(d.slashAmountVnd).toLocaleString('vi-VN')}₫ cho ${session.ownerName}!`,
              `Slashed -${Number(d.slashAmountVnd).toLocaleString('en-US')}₫ for ${session.ownerName}!`
            )
      );
      if (d.helperBonusPts > 0) await refreshUser();
    } finally {
      setBusyCode('');
    }
  };

  const handleLockVoucher = async (session: SlashSession) => {
    setBusyCode(session.code);
    try {
      const res = await apiFetch('/api/viral/slash/lock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: session.code }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể chốt mã giảm giá.', 'Could not lock slash voucher.'));
        return;
      }
      gameSound.victoryFanfare();
      if (d.voucherCode) setPendingVoucherCode(d.voucherCode);
      showToast(
        t(
          `Chốt mã ${d.voucherCode} thành công & đã gắn sẵn vào giỏ hàng!`,
          `Locked voucher ${d.voucherCode} & queued for checkout!`
        )
      );
      await Promise.all([loadSlash(), refreshUser()]);
    } finally {
      setBusyCode('');
    }
  };

  const shareSlashLink = async (session: SlashSession) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const url = `${origin}${localePath('/chem-gia-tap-the')}?slash=${encodeURIComponent(session.code)}`;
    const text = t(
      `Giúp mình 1 cú bấm Chém Giá gói ${session.productNameVi} trên ROAR COFFEE® nhé (bạn cũng nhận ngay +15 điểm ROAR): ${url}`,
      `Tap once to slash the price of ${session.productNameEn} on ROAR COFFEE® (you earn +15 ROAR pts too!): ${url}`
    );
    await copyShareText(text);
    showToast(t('Đã sao chép link Chém Giá! Gửi ngay vào Zalo/Facebook để bạn bè bấm giảm giá.', 'Slash link copied! Share to Zalo or Messenger.'));
  };

  const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}₫`;

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#131F19] p-6 text-center text-xs">
        {t('Đang tải Sàn Chém Giá Tập Thể...', 'Loading Group Slash Deals...')}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Incoming Friend Slash Card */}
      {invitedSession && (
        <div className="rounded-2xl border-2 border-[#E6C987] bg-gradient-to-br from-[#0A251A] via-[#0F3323] to-[#071A12] text-white p-5 sm:p-6 space-y-4 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FDE047] flex items-center gap-1.5">
                <Scissors className="w-3.5 h-3.5" />
                <span>{t('LỜI NHỜ CHÉM GIÁ TẬP THỂ', 'FRIEND GROUP SLASH INVITE')}</span>
              </p>
              <h3 className="mt-1 text-lg sm:text-xl font-black">
                {invitedSession.ownerName} {t('đang nhờ bạn chém giá', 'needs your slash on')}{' '}
                <span className="text-[#FDE047]">
                  {lang === 'vi' ? invitedSession.productNameVi : invitedSession.productNameEn}
                </span>
              </h3>
            </div>
            <div className="text-right">
              <p className="text-xs line-through text-white/55">{fmtVnd(invitedSession.basePriceVnd)}</p>
              <p className="text-xl font-black tabular-nums text-emerald-300">{fmtVnd(invitedSession.finalPriceVnd)}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-[#FDE047]">
                {t(`Đã chém giảm: -${fmtVnd(invitedSession.currentDiscountVnd)}`, `Slashed: -${fmtVnd(invitedSession.currentDiscountVnd)}`)}
              </span>
              <span className="text-white/75">
                {t(`Mục tiêu tối đa: -${fmtVnd(invitedSession.maxDiscountVnd)}`, `Max Slash: -${fmtVnd(invitedSession.maxDiscountVnd)}`)}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-[#FDE047] to-emerald-400 transition-all"
                style={{
                  width: `${Math.min(100, Math.round((invitedSession.currentDiscountVnd / Math.max(1, invitedSession.maxDiscountVnd)) * 100))}%`,
                }}
              />
            </div>
          </div>

          {invitedSession.status === 'active' ? (
            <div className="flex flex-wrap items-center gap-2.5">
              {!user && (
                <input
                  type="text"
                  value={helperNameInput}
                  onChange={(e) => setHelperNameInput(e.target.value)}
                  placeholder={t('Tên của bạn (tùy chọn)', 'Your name (optional)')}
                  className="px-3 py-2.5 rounded-xl bg-black/30 border border-white/15 text-xs text-white placeholder:text-white/50"
                />
              )}
              <button
                type="button"
                disabled={busyCode === invitedSession.code}
                onClick={() => handleHelpSlash(invitedSession)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE047] hover:brightness-105 text-[#071A12] text-xs sm:text-sm font-black shadow-lg cursor-pointer"
              >
                <Scissors className="w-4 h-4" />
                <span>
                  {busyCode === invitedSession.code
                    ? t('Đang chém giá...', 'Slashing...')
                    : t('Chém Giá Hộ Ngay (-8K ~ -14K · Tặng Bạn +15đ)', 'Slash Now (-8K ~ -14K · Earn +15 pts)')}
                </span>
              </button>
            </div>
          ) : (
            <div className="text-xs font-bold text-emerald-300">
              {t('Phiên Chém Giá này đã hoàn tất & chốt mã giảm giá thành công!', 'This Group Slash deal has already been locked!')}
            </div>
          )}
        </div>
      )}

      {/* Header */}
      <div className="rounded-2xl border border-[#C6A667]/30 bg-gradient-to-br from-[#0A251A] to-[#061811] text-white p-5 sm:p-6 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E6C987] flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5" />
          <span>{t('SĂN DEAL VIRAL · CHÉM GIÁ TẬP THỂ', 'VIRAL DEAL · GROUP PRICE SLASH')}</span>
        </p>
        <h3 className="text-xl sm:text-2xl font-black">
          {t('Chọn Cà Phê Yêu Thích · Rủ Bạn Chém Giá Giảm Đến 80.000₫', 'Pick Your Coffee · Invite Friends to Slash Up To 80,000₫ Off')}
        </h3>
        <p className="text-xs text-white/75 max-w-2xl">
          {t(
            'Mở phiên tặng sẵn -10.000₫ mở hàng. Mỗi người bạn bấm hộ chém thêm 8.000₫–14.000₫ và người bấm hộ cũng nhận ngay +15 điểm ROAR. Chốt mã giảm giá bất cứ lúc nào sau khi có ít nhất 1 bạn tiếp sức!',
            'Start with an instant -10,000₫ cut. Each friend slashes another 8,000₫–14,000₫ and earns +15 ROAR pts. Lock your personal checkout voucher after just 1 friend helps!'
          )}
        </p>
      </div>

      {/* My Active & Locked Slash Sessions */}
      {mySessions.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-black text-[#202020] dark:text-white flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Phiên Chém Giá Của Bạn', 'Your Active Slash Deals')}</span>
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {mySessions.map((s) => {
              const pct = Math.min(100, Math.round((s.currentDiscountVnd / Math.max(1, s.maxDiscountVnd)) * 100));
              return (
                <div
                  key={s.code}
                  className="rounded-2xl border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#131F19] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#202020]/10 dark:border-white/10 shrink-0 bg-[#F8F5EF] dark:bg-[#0E1512]">
                        <MediaImage imageKey={s.imageKey} alt={s.productNameVi} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-black text-[#202020] dark:text-white truncate">
                          {lang === 'vi' ? s.productNameVi : s.productNameEn}
                        </p>
                        <div className="flex items-center gap-2 text-xs mt-0.5">
                          <span className="line-through opacity-55">{fmtVnd(s.basePriceVnd)}</span>
                          <span className="font-mono font-black text-[#00552B] dark:text-[#C6A667]">
                            {fmtVnd(s.finalPriceVnd)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] shrink-0">
                      -{fmtVnd(s.currentDiscountVnd)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="h-2 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-[#00552B] to-[#C6A667]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-[11px] text-[#202020]/65 dark:text-white/65">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {s.helpersCount} {t('bạn đã chém hộ', 'friends slashed')}
                      </span>
                      <span>
                        {t(`Tối đa -${fmtVnd(s.maxDiscountVnd)}`, `Max -${fmtVnd(s.maxDiscountVnd)}`)}
                      </span>
                    </div>
                  </div>

                  {s.status === 'locked' && s.voucherCode ? (
                    <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/30 p-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                          {t('Đã chốt mã giảm giá', 'Locked Checkout Voucher')}
                        </p>
                        <p className="font-mono text-sm font-black text-[#00552B] dark:text-[#FDE047]">{s.voucherCode}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          setPendingVoucherCode(s.voucherCode);
                          await copyShareText(s.voucherCode);
                          showToast(t(`Đã sao chép & gắn mã ${s.voucherCode} vào giỏ hàng!`, `Copied & queued ${s.voucherCode}!`));
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {t('Dùng ngay', 'Use Code')}
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => shareSlashLink(s)}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        {t('Gửi bạn chém tiếp', 'Share to Slash More')}
                      </button>
                      <button
                        type="button"
                        disabled={s.helpersCount < 1 || busyCode === s.code}
                        onClick={() => handleLockVoucher(s)}
                        className={`py-2 px-3 rounded-xl text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                          s.helpersCount >= 1
                            ? 'bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12]'
                            : 'bg-[#202020]/10 dark:bg-white/10 opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {t('Chốt mã', 'Lock Code')}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Select Product to Start New Slash */}
      <div className="space-y-3">
        <h4 className="text-sm font-black text-[#202020] dark:text-white flex items-center gap-2">
          <Gift className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
          <span>{t('Chọn Sản Phẩm Mở Phiên Chém Giá Mới', 'Pick a Coffee to Launch Group Slash')}</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {products.map((p) => (
            <div
              key={p.slug}
              className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#131F19] overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <MediaImage imageKey={p.imageKey} alt={p.nameVi} className="w-full h-full object-cover" />
                </div>
                <div className="p-3.5 space-y-1">
                  <p className="text-sm font-black text-[#202020] dark:text-white line-clamp-1">
                    {lang === 'vi' ? p.nameVi : p.nameEn}
                  </p>
                  <p className="text-[11px] text-[#202020]/65 dark:text-white/65">
                    {lang === 'vi' ? p.variantVi : p.variantEn}
                  </p>
                  <div className="pt-1 flex items-baseline justify-between gap-2">
                    <span className="text-xs line-through opacity-55">{fmtVnd(p.basePriceVnd)}</span>
                    <span className="font-mono text-sm font-black text-[#00552B] dark:text-[#C6A667]">
                      {t('Còn ', 'Down to ')}
                      {fmtVnd(p.basePriceVnd - p.maxDiscountVnd)}
                    </span>
                  </div>
                </div>
              </div>
              <div className="p-3.5 pt-0">
                <button
                  type="button"
                  disabled={busyCode === p.slug}
                  onClick={() => handleStartSlash(p.slug)}
                  className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  <span>
                    {busyCode === p.slug
                      ? t('Đang mở...', 'Starting...')
                      : t(`Mở Chém Giá (-${fmtVnd(p.maxDiscountVnd)})`, `Start Slash (-${fmtVnd(p.maxDiscountVnd)})`)}
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default GroupSlashHub;

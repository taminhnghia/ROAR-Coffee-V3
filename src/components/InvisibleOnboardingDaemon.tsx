import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check, CheckCircle2, Gift, QrCode, UserCheck, X } from 'lucide-react';
import { stripLocalePrefix, useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import {
  cacheIssuedMemberCard,
  executeInvisibleOnboarding,
  hasManualLogoutInSession,
  INVISIBLE_MEMBER_EVENT,
  isInvisibleAutoAccount,
  sanitizeReferralCode,
  type InvisibleOnboardingResponse,
} from '../lib/invisibleOnboarding';

export const InvisibleOnboardingDaemon: React.FC = () => {
  const { pathname, search } = useLocation();
  const { t, localePath } = useI18n();
  const { user, apiFetch, setAuthSession, refreshUser, setPendingVoucherCode, showToast } = useStore();

  const [banner, setBanner] = useState<InvisibleOnboardingResponse | null>(null);
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [claimName, setClaimName] = useState('');
  const [claimPhone, setClaimPhone] = useState('');
  const [savingClaim, setSavingClaim] = useState(false);
  const [claimSaved, setClaimSaved] = useState(false);
  const inFlightRef = useRef<string>('');

  // Listen for explicit 1-click / QR scanner activations fired from anywhere in the app
  useEffect(() => {
    const handler = (evt: Event) => {
      const detail = (evt as CustomEvent<InvisibleOnboardingResponse>).detail;
      if (!detail?.ok || !detail.user) return;
      setBanner(detail);
      setShowClaimForm(false);
      setClaimSaved(false);
      setClaimName('');
      setClaimPhone('');
    };
    window.addEventListener(INVISIBLE_MEMBER_EVENT, handler);
    return () => window.removeEventListener(INVISIBLE_MEMBER_EVENT, handler);
  }, []);

  // Auto-activate membership silently when arriving via QR code scan or instant-join link
  useEffect(() => {
    if (user || hasManualLogoutInSession()) return;

    const cleanPath = stripLocalePrefix(pathname).toLowerCase();
    const params = new URLSearchParams(search);
    const hasQrParam =
      params.get('qr') === '1' ||
      params.get('join') === '1' ||
      params.get('autojoin') === '1';
    const refParam = sanitizeReferralCode(params.get('ref') || params.get('invite') || '');
    const pathCodeMatch = cleanPath.match(/^\/(?:invite|ref|qr|join)\/([a-z0-9_-]{4,32})$/i);
    const pathRefCode = sanitizeReferralCode(pathCodeMatch?.[1] || '');

    const isInstantEntryRoute =
      cleanPath === '/join' ||
      cleanPath === '/qr' ||
      cleanPath === '/thanh-vien-nhanh' ||
      Boolean(pathRefCode) ||
      (cleanPath === '/moi-ban' && (Boolean(refParam) || hasQrParam)) ||
      hasQrParam;

    if (!isInstantEntryRoute) return;

    const referralCode = pathRefCode || refParam;
    const dedupeKey = `${cleanPath}:${referralCode}:${hasQrParam ? '1' : '0'}`;
    if (inFlightRef.current === dedupeKey) return;
    inFlightRef.current = dedupeKey;

    let cancelled = false;
    executeInvisibleOnboarding(apiFetch, {
      referralCode,
      sourceChannel: hasQrParam || cleanPath.startsWith('/qr') ? 'qr_scan' : 'instant_link',
    })
      .then(async (result) => {
        if (cancelled || !result.ok || !result.user) return;
        if (result.token) {
          setAuthSession(result.user, result.token);
        }
        if (result.card) {
          cacheIssuedMemberCard(result.card);
        }
        if (result.promoCode) {
          setPendingVoucherCode(result.promoCode);
        }
        await refreshUser().catch(() => {});

        // Show subtle floating pass confirmation when landing outside the dedicated QR page
        const isDedicatedQrPage =
          cleanPath === '/moi-ban' ||
          cleanPath.startsWith('/invite') ||
          cleanPath.startsWith('/ref') ||
          cleanPath.startsWith('/qr') ||
          cleanPath.startsWith('/join') ||
          cleanPath === '/thanh-vien-nhanh';

        if (!isDedicatedQrPage) {
          setBanner(result);
        } else {
          showToast(
            result.isNewMember
              ? t(
                  `Đã kích hoạt thành viên ROAR tức thì (+${result.user.points?.available || 50} điểm & mã ${result.promoCode || 'ROARWELCOME10'})!`,
                  `Instant ROAR Membership active (+${result.user.points?.available || 50} pts & ${result.promoCode || 'ROARWELCOME10'})!`
                )
              : t('Chào mừng bạn trở lại ROAR Club!', 'Welcome back to ROAR Club!')
          );
        }
      })
      .catch(() => {
        inFlightRef.current = '';
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, search, user, apiFetch, setAuthSession, refreshUser, setPendingVoucherCode, showToast, t]);

  if (!banner?.user) return null;

  const pointsVal = banner.user.points?.available ?? 50;
  const promoCode = banner.promoCode || 'ROARWELCOME10';
  const canPersonalize = isInvisibleAutoAccount(user || banner.user) && !claimSaved;

  const handleQuickClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (claimName.trim().length < 2 && claimPhone.trim().length < 8) {
      showToast(t('Nhập tên hoặc số Zalo để lưu thông tin thẻ.', 'Enter your name or phone to personalize.'));
      return;
    }
    setSavingClaim(true);
    try {
      const res = await apiFetch('/api/onboarding/upgrade-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: claimName.trim(),
          phone: claimPhone.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        showToast(data?.error || t('Không thể cập nhật thông tin.', 'Could not save details.'));
        return;
      }
      if (data.user && data.token) {
        setAuthSession(data.user, data.token);
      }
      if (data.card) {
        cacheIssuedMemberCard(data.card);
      }
      setClaimSaved(true);
      setShowClaimForm(false);
      showToast(t('Đã lưu tên & số Zalo vào thẻ ROAR Club của bạn!', 'Saved your name & Zalo to your ROAR Club card!'));
    } finally {
      setSavingClaim(false);
    }
  };

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed z-[65] right-4 bottom-20 sm:bottom-6 w-[calc(100vw-2rem)] max-w-sm rounded-xl bg-white dark:bg-[#141E19] border border-[#00552B]/25 dark:border-[#C6A667]/35 shadow-xl p-4 text-[#202020] dark:text-[#F1EFEA] transition-transform duration-200"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <CheckCircle2 className="w-5 h-5 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-[11px] font-mono tracking-wider text-[#00552B] dark:text-[#C6A667] font-semibold">
              {banner.isNewMember
                ? t('THÀNH VIÊN ROAR TỨC THÌ', 'INSTANT ROAR MEMBER')
                : t('CHÀO MỪNG TRỞ LẠI', 'WELCOME BACK')}
            </p>
            <h3 className="text-sm font-bold truncate mt-0.5">{banner.user.fullName}</h3>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5 tabular-nums">
              {banner.user.memberCode} · +{pointsVal} {t('điểm', 'pts')} · {promoCode}
            </p>
            {banner.inviter && (
              <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] mt-1">
                {t(`Đã gắn tuyến F1 từ ${banner.inviter.fullName}`, `Linked as F1 under ${banner.inviter.fullName}`)}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setBanner(null)}
          aria-label={t('Đóng thông báo thành viên', 'Close member confirmation')}
          className="p-1.5 rounded-lg text-[#202020]/50 dark:text-[#F1EFEA]/50 hover:text-[#202020] dark:hover:text-white cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {canPersonalize && !showClaimForm && (
        <button
          type="button"
          onClick={() => setShowClaimForm(true)}
          className="mt-3 w-full py-2 px-3 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/10 dark:border-white/10 text-xs font-medium text-left flex items-center justify-between gap-2 hover:border-[#00552B]/40 cursor-pointer"
        >
          <span className="truncate">{t('Đặt tên & số Zalo lên thẻ (tùy chọn)', 'Add your name & Zalo (optional)')}</span>
          <UserCheck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
        </button>
      )}

      {showClaimForm && (
        <form onSubmit={handleQuickClaim} className="mt-3 pt-3 border-t border-[#202020]/8 dark:border-white/10 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={claimName}
              onChange={(e) => setClaimName(e.target.value)}
              placeholder={t('Tên của bạn', 'Your name')}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
            />
            <input
              type="tel"
              value={claimPhone}
              onChange={(e) => setClaimPhone(e.target.value)}
              placeholder={t('Số Zalo / SĐT', 'Phone / Zalo')}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={savingClaim}
              className="flex-1 py-1.5 px-3 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savingClaim ? t('Đang lưu...', 'Saving...') : t('Lưu vào thẻ', 'Save to card')}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowClaimForm(false)}
              className="py-1.5 px-2.5 rounded-lg text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 hover:text-[#202020] cursor-pointer whitespace-nowrap"
            >
              {t('Để sau', 'Later')}
            </button>
          </div>
        </form>
      )}

      <div className="mt-3 pt-3 border-t border-[#202020]/8 dark:border-white/10 grid grid-cols-2 gap-2">
        <Link
          to={localePath(banner.promotionsUrl || '/promotions')}
          onClick={() => setBanner(null)}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25] whitespace-nowrap"
        >
          <Gift className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
          <span>{t('Dùng ưu đãi', 'Use Offer')}</span>
        </Link>
        <Link
          to={localePath('/moi-ban')}
          onClick={() => setBanner(null)}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap"
        >
          <QrCode className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          <span>{t('Thẻ & QR tôi', 'My QR Card')}</span>
        </Link>
      </div>
    </aside>
  );
};

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Coins,
  Gamepad2,
  LogIn,
  Maximize2,
  Minimize2,
  Share2,
  ShieldCheck,
  UserCheck,
  Ticket,
  X,
} from 'lucide-react';
import { AdaptiveLogo } from '../components/AdaptiveLogo';
import { SocialShareBar } from '../components/SocialShareBar';
import { buildCanonicalShareUrl } from '../lib/socialShare';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { captureReferralFromUrl, getStoredReferralCode } from '../lib/roarCubeEngine';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import type { RedeemedVoucher } from '../games/arrow-cube-v1/types/game';

const LazyArrowCubeAwayV1 = lazyWithRetry(() => import('../games/arrow-cube-v1/App'));

function readInitialArrowSummary() {
  if (typeof window === 'undefined') {
    return { beans: 250, activeVouchers: 0, level: 1, doubleCoins: false };
  }
  try {
    const raw = window.localStorage.getItem('arrow_puzzle_3d_player_v2');
    if (raw) {
      const p = JSON.parse(raw) as {
        coins?: number;
        currentLevel?: number;
        redeemedVouchers?: Array<{ used?: boolean; expiresAt?: number }>;
      };
      const now = Date.now();
      const activeVouchers = Array.isArray(p.redeemedVouchers)
        ? p.redeemedVouchers.filter((v) => !v.used && (v.expiresAt ?? now) >= now).length
        : 0;
      return {
        beans: typeof p.coins === 'number' ? p.coins : 250,
        activeVouchers,
        level: typeof p.currentLevel === 'number' ? p.currentLevel : 1,
        doubleCoins: false,
      };
    }
  } catch {
    // fallback
  }
  return { beans: 250, activeVouchers: 0, level: 1, doubleCoins: false };
}

export const RoarCubePage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { theme, cart, setPendingVoucherCode, showToast, user: storeUser, clearAuthSession } = useStore();

  const [walletSummary, setWalletSummary] = useState(readInitialArrowSummary);
  const [walletSeq, setWalletSeq] = useState(0);
  const [adminSeq, setAdminSeq] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const isAdmin = storeUser?.role === 'admin';

  const handleRequireMemberLogin = useCallback(() => {
    const returnTo = encodeURIComponent(localePath('/game'));
    navigate(`${localePath('/account')}?redirect=${returnTo}`);
  }, [localePath, navigate]);

  const handleMemberSignOut = useCallback(() => {
    clearAuthSession();
    showToast(t('Đã đăng xuất tài khoản Thành viên ROAR.', 'Signed out of your ROAR Member Account.'));
  }, [clearAuthSession, showToast, t]);

  // Capture ?ref=CODE if user landed directly on /game?ref=...
  useEffect(() => {
    captureReferralFromUrl();
  }, [searchParams]);

  // Open Admin CMS automatically if ?admin=1 and verified admin member
  useEffect(() => {
    if (searchParams.get('admin') === '1' && isAdmin) {
      setAdminSeq((s) => s + 1);
      const next = new URLSearchParams(searchParams);
      next.delete('admin');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, isAdmin, setSearchParams]);

  // Optional External Embed Pro Iframe URL (only when explicitly configured via env or query)
  const externalIframeUrl = useMemo(() => {
    const queryEmbed = (searchParams.get('embedUrl') || '').trim();
    const envEmbed = (import.meta.env.VITE_ROAR_CUBE_GAME_URL || '').trim();
    const raw = queryEmbed || envEmbed;
    if (!raw) return '';
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
      parsed.searchParams.set('embed', 'roar');
      parsed.searchParams.set('theme', theme === 'dark' ? 'dark' : 'light');
      const ref = getStoredReferralCode();
      if (ref) parsed.searchParams.set('ref', ref);
      return parsed.toString();
    } catch {
      return '';
    }
  }, [searchParams, theme]);

  const expectedIframeOrigin = useMemo(() => {
    if (!externalIframeUrl) return '';
    try {
      return new URL(externalIframeUrl).origin;
    } catch {
      return '';
    }
  }, [externalIframeUrl]);

  // Core Voucher-to-Checkout Bridge (ROAR_APPLY_VOUCHER)
  const applyVoucherCodeToWebsite = useCallback(
    (code: string, titleLabel?: string) => {
      const clean = String(code || '').trim().toUpperCase();
      if (!clean) return;
      setPendingVoucherCode(clean);
      try {
        window.sessionStorage.setItem('roar_pending_promo', clean);
      } catch {
        // ignore
      }
      window.dispatchEvent(
        new CustomEvent('ROAR_APPLY_VOUCHER', {
          detail: { code: clean, title: titleLabel },
        })
      );
      showToast(
        t(
          `Đã áp dụng Voucher ${clean}${titleLabel ? ` (${titleLabel})` : ''} vào Giỏ hàng ROAR Coffee!`,
          `Applied Voucher ${clean}${titleLabel ? ` (${titleLabel})` : ''} to your ROAR Coffee Cart!`
        )
      );
      if (cart.length > 0) {
        navigate(localePath('/checkout'));
      } else {
        navigate(localePath('/shop'));
      }
    },
    [cart.length, localePath, navigate, setPendingVoucherCode, showToast, t]
  );

  const handleApplyVoucherObject = useCallback(
    (voucher: RedeemedVoucher) => {
      applyVoucherCodeToWebsite(voucher.code, voucher.title);
    },
    [applyVoucherCodeToWebsite]
  );

  // Strict origin-checked window.postMessage Bridge for Iframe Pro Mode
  useEffect(() => {
    if (!externalIframeUrl || !expectedIframeOrigin) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== expectedIframeOrigin) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'ROAR_APPLY_VOUCHER' && typeof data.code === 'string') {
        applyVoucherCodeToWebsite(data.code, typeof data.title === 'string' ? data.title : undefined);
      } else if (data.type === 'ROAR_SYNC_WALLET') {
        setWalletSummary((prev) => ({
          beans: typeof data.beans === 'number' ? data.beans : prev.beans,
          activeVouchers: typeof data.activeVouchers === 'number' ? data.activeVouchers : prev.activeVouchers,
          level: typeof data.level === 'number' ? data.level : prev.level,
          doubleCoins: Boolean(data.doubleCoins),
        }));
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [externalIframeUrl, expectedIframeOrigin, applyVoucherCodeToWebsite]);

  const handleIframeLoad = () => {
    if (!iframeRef.current?.contentWindow || !expectedIframeOrigin) return;
    iframeRef.current.contentWindow.postMessage(
      {
        type: 'ROAR_HOST_INIT',
        theme,
        ref: getStoredReferralCode(),
        user: storeUser
          ? { uid: `member-${storeUser.id}`, displayName: storeUser.fullName, memberCode: storeUser.memberCode }
          : null,
      },
      expectedIframeOrigin
    );
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showToast(t('Trình duyệt hiện tại không hỗ trợ toàn màn hình.', 'Fullscreen is not supported on this browser.'));
    }
  };

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const openWallet = () => {
    if (externalIframeUrl && iframeRef.current?.contentWindow && expectedIframeOrigin) {
      iframeRef.current.contentWindow.postMessage({ type: 'ROAR_OPEN_WALLET' }, expectedIframeOrigin);
      return;
    }
    setWalletSeq((s) => s + 1);
  };

  return (
    <div
      ref={containerRef}
      className="h-[100dvh] w-full flex flex-col overflow-hidden bg-[#0D1117] text-[#F8F5EF]"
    >
      {/* COMPACT ROAR COFFEE BRAND HEADER (Always keeps Back to ROAR Coffee visible on Mobile & PWA App) */}
      <header className="shrink-0 pt-safe bg-[#08130E] border-b border-[#C6A667]/25 z-30">
        <div className="min-h-[52px] px-2.5 sm:px-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <Link
            to={localePath('/')}
            aria-label={t('Quay về trang chủ ROAR Coffee', 'Back to ROAR Coffee Homepage')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#C6A667]/15 hover:bg-[#C6A667]/25 border border-[#C6A667]/40 text-xs font-bold text-[#F8F5EF] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
            <span>{t('ROAR Coffee', 'ROAR Coffee')}</span>
          </Link>

          <Link
            to={localePath('/shop')}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#F8F5EF] transition-colors whitespace-nowrap shrink-0"
          >
            <span>{t('Menu đặt món', 'Coffee Menu')}</span>
          </Link>

          <Link
            to={localePath('/play')}
            className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/6 hover:bg-white/12 text-xs font-medium text-[#F8F5EF]/85 transition-colors whitespace-nowrap shrink-0"
          >
            <Gamepad2 className="w-3.5 h-3.5 text-[#C6A667]" />
            <span>{t('53 Mini-Game', '53 Games')}</span>
          </Link>

          <Link to={localePath('/')} className="hidden xl:flex items-center shrink-0">
            <AdaptiveLogo variant="horizontal" surface="dark" size="sm" />
          </Link>

          <div className="hidden md:flex items-center gap-1.5 min-w-0">
            <span className="text-xs sm:text-sm font-bold text-[#F8F5EF] truncate">ROAR Cube 3D</span>
            {walletSummary.doubleCoins && (
              <span className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded bg-[#C6A667] text-[#0E1512] text-[10px] font-extrabold whitespace-nowrap">
                x2 XU
              </span>
            )}
          </div>
        </div>

        {/* Right: ROAR Beans Counter, Voucher Wallet Button, Google SSO, Admin CMS, Fullscreen */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={openWallet}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#12261D] border border-[#C6A667]/35 text-xs font-bold text-[#C6A667] tabular-nums whitespace-nowrap cursor-pointer hover:bg-[#183327]"
            title={t('Số dư ROAR Beans (Xu)', 'ROAR Beans Balance')}
          >
            <Coins className="w-3.5 h-3.5 text-[#C6A667]" />
            <span>{walletSummary.beans.toLocaleString('vi-VN')}</span>
            <span className="hidden sm:inline text-[10px] uppercase tracking-wider opacity-80">Xu</span>
          </button>

          <button
            type="button"
            onClick={openWallet}
            className="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#006B37] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Ticket className="w-3.5 h-3.5 text-[#C6A667]" />
            <span>{t('Ví Voucher', 'Vouchers')}</span>
            {walletSummary.activeVouchers > 0 && (
              <span className="px-1.5 rounded-full bg-[#C6A667] text-[#0E1512] text-[10px] font-extrabold tabular-nums">
                {walletSummary.activeVouchers}
              </span>
            )}
          </button>

          {storeUser ? (
            <Link
              to={localePath('/account')}
              title={t(`Thành viên ROAR: ${storeUser.fullName} (${storeUser.memberCode})`, `ROAR Member: ${storeUser.fullName} (${storeUser.memberCode})`)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 border border-[#C6A667]/25 text-xs font-semibold text-[#F8F5EF] transition-colors whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
              <span className="max-w-[100px] truncate">{storeUser.fullName || 'ROAR Member'}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleRequireMemberLogin}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C6A667]/45 text-[#C6A667] hover:bg-[#C6A667]/12 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('Đăng nhập Thành viên', 'Member Sign In')}</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setAdminSeq((s) => s + 1)}
              title="ROAR Cube 3D Admin CMS"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#C6A667]/20 border border-[#C6A667]/45 text-[#C6A667] text-xs font-bold cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">CMS</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShareOpen((v) => !v)}
            aria-label={t('Chia sẻ game lên mạng xã hội', 'Share game on social media')}
            title={t('Chia sẻ mạng xã hội', 'Share on Social')}
            className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-bold text-[#F8F5EF] cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
            <span className="hidden sm:inline">{t('Chia sẻ', 'Share')}</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={t('Toàn màn hình', 'Toggle Fullscreen')}
            className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[#F8F5EF] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
        </div>
      </header>

      {/* Mobile & Desktop Social Share Popover Sheet */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
          onClick={() => setShareOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0D1A14] border border-[#C6A667]/40 p-4 sm:p-5 shadow-2xl space-y-3 text-[#F8F5EF]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#C6A667]" />
                <h3 className="text-sm font-bold">
                  {t('Chia sẻ ARROW Cube 3D lên mạng xã hội', 'Share ARROW Cube 3D')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#F8F5EF]/75">
              {t(
                `Rủ bạn bè cùng chinh phục Màn ${walletSummary.level} & đổi Voucher ROAR COFFEE®!`,
                `Invite friends to beat Level ${walletSummary.level} & unlock ROAR COFFEE® vouchers!`
              )}
            </p>
            <SocialShareBar
              lang={lang}
              label=""
              darkSurface
              onNotify={showToast}
              payload={{
                url: buildCanonicalShareUrl(localePath('/game')),
                title: 'ARROW Cube Away 3D — ROAR COFFEE®',
                text:
                  lang === 'en'
                    ? `I reached Level ${walletSummary.level} in ROAR Cube 3D! Play & earn real ROAR COFFEE® vouchers:`
                    : `Mình đã chinh phục Màn ${walletSummary.level} trong ROAR Cube 3D! Chơi ngay để săn Voucher ROAR COFFEE®:`,
                hashtags: ['ROARCOFFEE', 'RoarCube3D', 'ArrowCubeAway'],
              }}
            />
          </div>
        </div>
      )}

      {/* GAME STAGE: EXACT calc(100dvh - 52px) WITH touch-action: none */}
      <main
        className="relative flex-1 w-full overflow-hidden"
        style={{ height: 'calc(100dvh - 52px)', touchAction: 'none' }}
      >
        {externalIframeUrl ? (
          <iframe
            ref={iframeRef}
            src={externalIframeUrl}
            onLoad={handleIframeLoad}
            title="ROAR Cube 3D"
            className="w-full h-full border-0 block"
            allow="fullscreen; clipboard-write"
          />
        ) : (
          <Suspense
            fallback={
              <div className="w-full h-full flex flex-col items-center justify-center bg-[#0D1117] text-[#F8F5EF] gap-3">
                <div className="w-10 h-10 rounded-xl border-2 border-[#C6A667]/30 border-t-[#C6A667] animate-spin" />
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#C6A667]">
                  {t('Đang khởi tạo ARROW Cube Away 3D...', 'Loading ARROW Cube Away 3D...')}
                </p>
              </div>
            }
          >
            <LazyArrowCubeAwayV1
              embedded
              memberUser={storeUser}
              onRequireMemberLogin={handleRequireMemberLogin}
              onMemberSignOut={handleMemberSignOut}
              externalOpenWalletSeq={walletSeq}
              externalOpenAdminSeq={adminSeq}
              onApplyVoucher={handleApplyVoucherObject}
              onWalletSummaryChange={setWalletSummary}
            />
          </Suspense>
        )}
      </main>
    </div>
  );
};

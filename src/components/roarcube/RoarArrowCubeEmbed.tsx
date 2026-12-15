import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Box,
  Check,
  ExternalLink,
  Maximize2,
  Minimize2,
  RefreshCw,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { getStoredReferralCode } from '../../lib/roarCubeEngine';
import type { RoarPlayerVoucher } from '../../lib/roarCubeStore';
import type { ActiveDrawerTab } from './RoarCubeGame';

const LazyBuiltInRoarCube = lazy(() => import('./RoarCubeGame'));

export const OFFICIAL_ARROW_CUBE_URL = 'https://arrow-cube-away-v1-0.vercel.app/';

export interface RoarArrowCubeEmbedProps {
  /** 'fullscreen' for /game route, 'hub' for inside the 22-game PlayGamesPage arena */
  variant?: 'fullscreen' | 'hub';
  /** Custom override URL from env, CMS config, or query param */
  customEmbedUrl?: string;
  /** Signal to open built-in wallet drawer when in built-in mode */
  openDrawerSignal?: { tab: ActiveDrawerTab; seq: number } | null;
  onWalletSummaryChange?: (summary: {
    beans: number;
    activeVouchers: number;
    level: number;
    doubleCoins: boolean;
  }) => void;
  /** Optional callback for 22-game hub reward claim integration */
  onHubClaimBonus?: () => void;
  canClaimHubBonus?: boolean;
  fbUser?: { uid: string; displayName: string | null; photoURL: string | null } | null;
}

export const RoarArrowCubeEmbed: React.FC<RoarArrowCubeEmbedProps> = ({
  variant = 'hub',
  customEmbedUrl,
  openDrawerSignal,
  onWalletSummaryChange,
  onHubClaimBonus,
  canClaimHubBonus = false,
  fbUser = null,
}) => {
  const { t, localePath } = useI18n();
  const navigate = useNavigate();
  const { theme, cart, setPendingVoucherCode, showToast } = useStore();

  const [engineMode, setEngineMode] = useState<'vercel_official' | 'builtin_3d'>('vercel_official');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [quickVoucherCode, setQuickVoucherCode] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const resolvedIframeUrl = useMemo(() => {
    const base = (customEmbedUrl || OFFICIAL_ARROW_CUBE_URL).trim();
    try {
      const parsed = new URL(base);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return OFFICIAL_ARROW_CUBE_URL;
      parsed.searchParams.set('embed', 'roar');
      parsed.searchParams.set('theme', theme === 'dark' ? 'dark' : 'light');
      const ref = getStoredReferralCode();
      if (ref) parsed.searchParams.set('ref', ref);
      return parsed.toString();
    } catch {
      return OFFICIAL_ARROW_CUBE_URL;
    }
  }, [customEmbedUrl, theme]);

  const expectedOrigin = useMemo(() => {
    try {
      return new URL(resolvedIframeUrl).origin;
    } catch {
      return 'https://arrow-cube-away-v1-0.vercel.app';
    }
  }, [resolvedIframeUrl]);

  const applyVoucherCodeToStore = useCallback(
    (rawCode: string, label?: string) => {
      const clean = String(rawCode || '').trim().toUpperCase();
      if (!clean) {
        showToast(t('Hãy dán mã Voucher (VD: ROAR-10P-XXXX) từ game vào ô bên cạnh.', 'Paste your ROAR voucher code (e.g. ROAR-10P-XXXX) first.'));
        return;
      }
      setPendingVoucherCode(clean);
      try {
        window.sessionStorage.setItem('roar_pending_promo', clean);
      } catch {
        // ignore
      }
      window.dispatchEvent(
        new CustomEvent('ROAR_APPLY_VOUCHER', {
          detail: { code: clean, label },
        })
      );
      showToast(
        t(
          `Đã áp dụng mã ${clean}${label ? ` (${label})` : ''} vào Giỏ hàng ROAR Coffee!`,
          `Applied ${clean}${label ? ` (${label})` : ''} to your ROAR Coffee Cart!`
        )
      );
      setQuickVoucherCode('');
      if (cart.length > 0) {
        navigate(localePath('/checkout'));
      } else {
        navigate(localePath('/shop'));
      }
    },
    [cart.length, localePath, navigate, setPendingVoucherCode, showToast, t]
  );

  // Strict origin-validated postMessage bridge with the Vercel Arrow Cube Away 3D app
  useEffect(() => {
    if (engineMode !== 'vercel_official') return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== expectedOrigin) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'ROAR_APPLY_VOUCHER' && typeof data.code === 'string') {
        applyVoucherCodeToStore(data.code, typeof data.title === 'string' ? data.title : undefined);
      } else if (data.type === 'ROAR_SYNC_WALLET' && onWalletSummaryChange) {
        onWalletSummaryChange({
          beans: typeof data.beans === 'number' ? data.beans : 0,
          activeVouchers: typeof data.activeVouchers === 'number' ? data.activeVouchers : 0,
          level: typeof data.level === 'number' ? data.level : 1,
          doubleCoins: Boolean(data.doubleCoins),
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [engineMode, expectedOrigin, applyVoucherCodeToStore, onWalletSummaryChange]);

  // If header clicks "Ví Voucher" while in official iframe mode, prompt/switch cleanly
  useEffect(() => {
    if (openDrawerSignal?.tab === 'wallet' && engineMode === 'vercel_official') {
      if (iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage({ type: 'ROAR_OPEN_WALLET' }, expectedOrigin);
      }
    }
  }, [openDrawerSignal, engineMode, expectedOrigin]);

  const handleIframeLoad = () => {
    setIframeLoaded(true);
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'ROAR_HOST_INIT',
          theme,
          ref: getStoredReferralCode(),
          user: fbUser,
        },
        expectedOrigin
      );
    }
  };

  const toggleStageFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showToast(t('Trình duyệt hiện tại không hỗ trợ toàn màn hình.', 'Fullscreen is not supported here.'));
    }
  };

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const handleApplyBuiltInVoucher = useCallback(
    (v: RoarPlayerVoucher) => {
      applyVoucherCodeToStore(v.code, v.titleVi);
    },
    [applyVoucherCodeToStore]
  );

  const isHub = variant === 'hub';

  return (
    <div
      ref={stageRef}
      className={`w-full flex flex-col overflow-hidden ${
        isHub
          ? 'rounded-2xl border border-[#C6A667]/30 bg-[#0D1117] shadow-xl'
          : 'h-full bg-[#0D1117]'
      }`}
    >
      {/* Compact Enterprise Control & Voucher Bridge Bar */}
      <div className="shrink-0 px-3 py-2 bg-[#0B1712] border-b border-[#C6A667]/25 flex flex-wrap items-center justify-between gap-2 text-xs text-[#F8F5EF]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex items-center rounded-lg bg-[#14251D] border border-white/10 p-0.5">
            <button
              type="button"
              onClick={() => {
                setEngineMode('vercel_official');
                setIframeLoaded(false);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                engineMode === 'vercel_official'
                  ? 'bg-[#00552B] text-white'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>{t('Arrow Cube 3D (Bản Gốc)', 'Arrow Cube 3D (Live)')}</span>
            </button>
            <button
              type="button"
              onClick={() => setEngineMode('builtin_3d')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                engineMode === 'builtin_3d'
                  ? 'bg-[#00552B] text-white'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>{t('Bản Tích Hợp ROAR', 'Built-in ROAR 3D')}</span>
            </button>
          </div>

          {isHub && canClaimHubBonus && onHubClaimBonus && (
            <button
              type="button"
              onClick={onHubClaimBonus}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#D5B87B] text-[#0E1512] text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t('Nhận quà lượt chơi ROAR', 'Claim Hub Reward')}</span>
            </button>
          )}
        </div>

        {/* Instant Voucher Paste-to-Checkout Bridge (ROAR-TOP / 10P / UP / 25K / VIP) */}
        <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyVoucherCodeToStore(quickVoucherCode);
            }}
            className="flex items-center gap-1 bg-[#14251D] border border-[#C6A667]/35 rounded-lg pl-2 pr-1 py-0.5"
          >
            <Ticket className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
            <input
              type="text"
              value={quickVoucherCode}
              onChange={(e) => setQuickVoucherCode(e.target.value.toUpperCase())}
              placeholder={t('Dán mã ROAR-10P-...', 'Paste ROAR-10P-...')}
              className="w-32 sm:w-36 bg-transparent text-[11px] font-mono text-[#F8F5EF] placeholder:text-white/40 focus:outline-none"
            />
            <button
              type="submit"
              className="px-2 py-1 rounded-md bg-[#00552B] hover:bg-[#006B37] text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
            >
              {t('Dùng ngay', 'Apply')}
            </button>
          </form>

          {engineMode === 'vercel_official' && (
            <button
              type="button"
              onClick={() => {
                setIframeLoaded(false);
                setReloadKey((k) => k + 1);
              }}
              title={t('Tải lại game', 'Reload game')}
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-white/80 hover:text-white cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}

          {isHub && (
            <Link
              to={localePath('/game')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C6A667]/40 text-[#C6A667] hover:bg-[#C6A667]/12 text-[11px] font-bold whitespace-nowrap"
            >
              <ExternalLink className="w-3 h-3" />
              <span className="hidden sm:inline">{t('Mở trang riêng', 'Full Page')}</span>
            </Link>
          )}

          {isHub && (
            <button
              type="button"
              onClick={toggleStageFullscreen}
              title={t('Toàn màn hình', 'Fullscreen')}
              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-white/80 hover:text-white cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Main 3D Interactive Stage */}
      <div
        className={`relative w-full overflow-hidden ${
          isHub
            ? isFullscreen
              ? 'flex-1 h-full'
              : 'h-[74dvh] min-h-[580px] max-h-[820px]'
            : 'flex-1 h-full'
        }`}
        style={{ touchAction: 'none' }}
      >
        {engineMode === 'vercel_official' ? (
          <>
            {!iframeLoaded && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0D1117] text-[#F8F5EF] gap-3">
                <div className="w-9 h-9 rounded-xl border-2 border-[#C6A667]/30 border-t-[#C6A667] animate-spin" />
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#C6A667]">
                  {t('Đang kết nối Arrow Cube 3D...', 'Connecting to Arrow Cube 3D...')}
                </p>
              </div>
            )}
            <iframe
              key={reloadKey}
              ref={iframeRef}
              src={resolvedIframeUrl}
              onLoad={handleIframeLoad}
              title="Arrow Cube 3D · ROAR Coffee"
              className="w-full h-full border-0 block bg-[#0D1117]"
              allow="fullscreen; clipboard-write; clipboard-read"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </>
        ) : (
          <Suspense
            fallback={
              <div className="w-full h-full flex flex-col items-center justify-center bg-[#0A1611] text-[#F8F5EF] gap-3">
                <div className="w-9 h-9 rounded-xl border-2 border-[#C6A667]/30 border-t-[#C6A667] animate-spin" />
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#C6A667]">
                  {t('Đang tải ROAR Cube 3D nội bộ...', 'Loading Built-in ROAR Cube 3D...')}
                </p>
              </div>
            }
          >
            <LazyBuiltInRoarCube
              openDrawerSignal={openDrawerSignal}
              onApplyVoucherToCheckout={handleApplyBuiltInVoucher}
              onWalletSummaryChange={onWalletSummaryChange}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
};

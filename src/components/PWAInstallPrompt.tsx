import React, { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Share, Smartphone, Wifi, WifiOff, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { TOTAL_GAMES_COUNT } from '../lib/gamesCatalog';

const PWA_BANNER_DISMISSED_KEY = 'roar_pwa_banner_dismissed';

interface PWAInstallButtonProps {
  variant?: 'footer' | 'drawer' | 'header';
  className?: string;
}

const PWAInstallGuideModal: React.FC<{
  open: boolean;
  isIOS: boolean;
  onClose: () => void;
}> = ({ open, isIOS, onClose }) => {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Hướng dẫn cài đặt ứng dụng ROAR COFFEE', 'Install ROAR COFFEE App Guide')}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/10 dark:border-white/15 p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="ROAR COFFEE Icon"
              className="w-11 h-11 rounded-xl border border-[#C6A667]/40 shrink-0"
            />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#00552B] dark:text-[#C6A667]">
                PWA · ROAR COFFEE®
              </p>
              <h3 className="text-base font-bold">
                {isIOS
                  ? t('Cài đặt trên iPhone / iPad', 'Install on iPhone / iPad')
                  : t('Cài đặt Ứng dụng Web ROAR', 'Install ROAR COFFEE Web App')}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Đóng', 'Close')}
            className="p-1.5 rounded-lg text-[#202020]/60 dark:text-[#F1EFEA]/60 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-2.5 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed list-decimal pl-4">
            <li>
              {t('Nhấn biểu tượng', 'Tap the')}{' '}
              <span className="inline-flex items-center gap-1 font-semibold text-[#00552B] dark:text-[#C6A667]">
                <Share className="w-3.5 h-3.5" /> {t('Chia sẻ (Share)', 'Share')}
              </span>{' '}
              {t('trên thanh công cụ Safari.', 'button in Safari.')}
            </li>
            <li>
              {t('Cuộn xuống và chọn', 'Scroll down and select')}{' '}
              <strong>{t('Thêm vào Màn hình chính (Add to Home Screen)', 'Add to Home Screen')}</strong>.
            </li>
            <li>
              {t('Nhấn', 'Tap')} <strong>{t('Thêm (Add)', 'Add')}</strong>{' '}
              {t('để mở ROAR COFFEE như ứng dụng riêng toàn màn hình.', 'to launch ROAR COFFEE in standalone mode.')}
            </li>
          </ol>
        ) : (
          <ol className="space-y-2.5 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed list-decimal pl-4">
            <li>
              {t(
                'Trên Chrome / Edge, nhấn biểu tượng "Cài đặt ứng dụng" ở góc phải thanh địa chỉ URL hoặc mở Menu trình duyệt (⋮).',
                'In Chrome or Edge, click the "Install app" icon in the address bar or open browser menu (⋮).'
              )}
            </li>
            <li>
              {t(
                'Chọn "Cài đặt ROAR COFFEE" / "Install app" để truy cập nhanh danh mục 27 SKU & đặt hàng ngay cả khi mạng yếu.',
                'Choose "Install ROAR COFFEE" for one-tap access and offline catalog browsing.'
              )}
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
        >
          {t('Đã hiểu', 'Got it')}
        </button>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'footer',
  className = '',
}) => {
  const { t } = useI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const isDrawer = variant === 'drawer';
  const isHeader = variant === 'header';

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const label = isHeader
    ? t('Cài App', 'Install App')
    : isInstallable
      ? t('Cài đặt Ứng dụng ROAR', 'Install ROAR App')
      : isIOS
        ? t('Thêm vào Màn hình chính (iOS)', 'Add to Home Screen (iOS)')
        : t('Cài ứng dụng ROAR COFFEE', 'Install ROAR App');

  const buttonClasses = isDrawer
    ? `w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/10 transition-colors cursor-pointer ${className}`
    : isHeader
      ? `hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-[#00552B]/8 dark:bg-[#C6A667]/12 hover:bg-[#00552B] hover:text-white dark:hover:bg-[#C6A667] dark:hover:text-[#111111] text-xs font-semibold text-[#00552B] dark:text-[#C6A667] transition-colors cursor-pointer whitespace-nowrap ${className}`
      : `inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-white/25 bg-white/8 hover:bg-[#C6A667] hover:text-[#111111] hover:border-[#C6A667] text-xs font-medium text-[#F8F5EF] transition-colors cursor-pointer ${className}`;

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        title={t('Cài đặt ứng dụng web ROAR COFFEE', 'Install ROAR COFFEE web app')}
        className={buttonClasses}
      >
        {isIOS && !isInstallable ? (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{label}</span>
      </button>

      <PWAInstallGuideModal open={showGuide} isIOS={isIOS} onClose={() => setShowGuide(false)} />
    </>
  );
};

export const PWAInstallBanner: React.FC = () => {
  const { t } = useI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(true);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PWA_BANNER_DISMISSED_KEY);
      if (saved !== '1') {
        const timer = window.setTimeout(() => setDismissed(false), 3200);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // ignore storage issues
    }
  }, []);

  if (isInstalled || dismissed || (!isInstallable && !isIOS)) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(PWA_BANNER_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) handleDismiss();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <div
        role="region"
        aria-label={t('Cài đặt ứng dụng ROAR COFFEE', 'Install ROAR COFFEE App')}
        className="lg:hidden fixed bottom-[76px] left-3 right-3 z-40 rounded-xl bg-[#002D1B]/95 text-[#F8F5EF] border border-[#C6A667]/40 shadow-xl px-3 py-2.5 flex items-center gap-2.5 backdrop-blur-md"
      >
        <img
          src="/pwa-192x192.png"
          alt="ROAR COFFEE"
          className="w-9 h-9 rounded-lg border border-[#C6A667]/45 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-white truncate">
            {t('Cài App ROAR COFFEE', 'Install ROAR COFFEE App')}
          </p>
          <p className="text-[11px] text-[#F8F5EF]/75 truncate">
            {t(
              `Mở 1 chạm · Chơi ${TOTAL_GAMES_COUNT} game & đặt hạt mượt hơn`,
              `1-tap launch · Smoother shopping & ${TOTAL_GAMES_COUNT} games`
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={handleInstall}
          className="px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-[11px] font-bold shrink-0 cursor-pointer"
        >
          {t('Cài ngay', 'Install')}
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t('Đóng gợi ý cài ứng dụng', 'Dismiss install prompt')}
          className="p-1 rounded-md text-[#F8F5EF]/70 hover:text-white cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <PWAInstallGuideModal open={showGuide} isIOS={isIOS} onClose={() => setShowGuide(false)} />
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();
  const wasOfflineRef = useRef(false);
  const [justRestored, setJustRestored] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
      setJustRestored(false);
      return;
    }
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setJustRestored(true);
      const timer = window.setTimeout(() => setJustRestored(false), 3800);
      return () => window.clearTimeout(timer);
    }
  }, [isOnline]);

  if (isOnline && !justRestored) return null;

  if (justRestored) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-4 left-4 z-[95] flex items-center gap-2 rounded-lg bg-[#00552B] px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-emerald-400/30"
      >
        <Wifi className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
        <span>
          {t(
            'Đã kết nối lại mạng — Dữ liệu giỏ hàng & công cụ đã sẵn sàng đồng bộ.',
            'Back online — Cart & tool state ready to sync.'
          )}
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-4 left-4 z-[95] flex items-center gap-2 rounded-lg bg-[#9A5B13] px-3.5 py-2 text-xs font-medium text-white shadow-lg border border-white/20"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {t(
          'Đang ngoại tuyến — Giỏ hàng & danh mục lưu tạm vẫn hoạt động an toàn.',
          'Offline Mode — Cart & cached catalog remain active.'
        )}
      </span>
    </div>
  );
};

export const PWAUpdateBanner: React.FC = () => {
  const { t } = useI18n();
  const [updateReady, setUpdateReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    let cancelled = false;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const handleControllerChange = () => {
      if (!cancelled && hadController) {
        setUpdateReady(true);
      }
    };

    const bindRegistration = (reg: ServiceWorkerRegistration) => {
      if (cancelled) return;
      if (reg.waiting && hadController) {
        waitingWorkerRef.current = reg.waiting;
        setUpdateReady(true);
      }
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller && !cancelled) {
            waitingWorkerRef.current = reg.waiting || installing;
            setUpdateReady(true);
          }
        });
      });
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (reg) bindRegistration(reg);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  if (!updateReady || dismissed) return null;

  const handleApplyUpdate = () => {
    const waiting = waitingWorkerRef.current;
    if (waiting) {
      try {
        waiting.postMessage({ type: 'SKIP_WAITING' });
      } catch {
        // fallback to direct reload
      }
    }
    window.location.reload();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 right-4 z-[105] max-w-sm rounded-xl bg-[#002D1B]/95 text-[#F8F5EF] border border-[#C6A667]/50 shadow-2xl px-3.5 py-2.5 flex items-center gap-3 backdrop-blur-md"
    >
      <div className="w-8 h-8 rounded-lg bg-[#C6A667]/20 text-[#C6A667] flex items-center justify-center shrink-0">
        <RefreshCw className="w-4 h-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-white leading-tight">
          {t('ROAR COFFEE có bản cập nhật mới', 'New ROAR COFFEE update available')}
        </p>
        <p className="text-[11px] text-[#F8F5EF]/75 leading-snug mt-0.5">
          {t('Tải lại để dùng tính năng & dữ liệu mới nhất.', 'Refresh to load the latest improvements.')}
        </p>
      </div>
      <button
        type="button"
        onClick={handleApplyUpdate}
        className="px-2.5 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-[11px] font-bold shrink-0 cursor-pointer"
      >
        {t('Cập nhật', 'Update')}
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label={t('Để sau', 'Later')}
        className="p-1 rounded-md text-[#F8F5EF]/70 hover:text-white cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

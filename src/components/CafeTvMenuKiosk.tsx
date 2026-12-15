import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Cloud,
  Coffee,
  Maximize2,
  Minimize2,
  Monitor,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { useUserToolCloudSync } from '../lib/userToolCloudSync';

type KioskThemeId = 'heritage_forest' | 'espresso_noir' | 'specialty_parchment';
type MenuSectionKey = 'phin' | 'espresso' | 'signature';

interface KioskMenuItem {
  id: string;
  section: MenuSectionKey;
  name: string;
  note: string;
  priceK: number; // in thousands VND, e.g., 35 = 35K
  featured?: boolean;
  soldOut?: boolean;
}

interface KioskState {
  shopName: string;
  slogan: string;
  hotline: string;
  wifiSsid: string;
  wifiPass: string;
  promoBanner: string;
  theme: KioskThemeId;
  items: KioskMenuItem[];
}

const STORAGE_KEY = 'roar_tv_menu_kiosk_v1';

const DEFAULT_STATE: KioskState = {
  shopName: 'ROAR SIGNATURE COFFEE BAR',
  slogan: '100% Hạt Rang Mộc Tây Nguyên · Chiết Xuất Chuẩn SCA',
  hotline: '0909 123 456',
  wifiSsid: 'ROAR_COFFEE_GUEST',
  wifiPass: 'roarcoffee2026',
  promoBanner: 'COMBO SÁNG TỈNH TÁO: Phin Sữa Đá + Bánh Sừng Bò chỉ 59K (06:30 – 10:30)',
  theme: 'heritage_forest',
  items: [
    { id: 'p1', section: 'phin', name: 'Cà Phê Đen Đá Phin ROAR', note: 'Robusta Cư M’gar rang mộc đậm sâu', priceK: 29, featured: true },
    { id: 'p2', section: 'phin', name: 'Cà Phê Sữa Đá Sài Gòn', note: 'Phin truyền thống · Sữa đặc béo bùi', priceK: 35, featured: true },
    { id: 'p3', section: 'phin', name: 'Bạc Xỉu 3 Tầng Kem Sữa', note: 'Êm mượt hương vani & hạt dẻ rang', priceK: 39 },
    { id: 'p4', section: 'phin', name: 'Cà Phê Muối Huế Đặc Biệt', note: 'Kem muối biển đánh bông mịn', priceK: 42 },
    { id: 'e1', section: 'espresso', name: 'Espresso Single / Double', note: 'Blend Arabica Cầu Đất · Crema dày', priceK: 35 },
    { id: 'e2', section: 'espresso', name: 'Americano Đá / Nóng', note: 'Thanh sạch, hậu vị ngọt tự nhiên', priceK: 42 },
    { id: 'e3', section: 'espresso', name: 'Latte Nghệ Thuật', note: 'Sữa tươi thanh trùng đánh microfoam', priceK: 49, featured: true },
    { id: 'e4', section: 'espresso', name: 'Cappuccino Chuẩn Ý', note: 'Cân bằng 1/3 espresso · sữa · bọt', priceK: 49 },
    { id: 's1', section: 'signature', name: 'Cold Brew Cam Sả Mật Ong', note: 'Ủ lạnh 14 giờ Cầu Đất Arabica', priceK: 55, featured: true },
    { id: 's2', section: 'signature', name: 'Cà Phê Kem Trứng Hà Nội', note: 'Bông béo ấm áp, thơm cacao đen', priceK: 48 },
    { id: 's3', section: 'signature', name: 'Cà Phê Cốt Dừa Bến Tre', note: 'Đá xay mịn cùng cốt dừa tươi', priceK: 52 },
    { id: 's4', section: 'signature', name: 'Pour-Over V60 Cầu Đất Reserve', note: 'Hương hoa nhài, cam chanh thanh tao', priceK: 65 },
  ],
};

const THEME_STYLES: Record<
  KioskThemeId,
  {
    labelVi: string;
    labelEn: string;
    bg: string;
    card: string;
    text: string;
    muted: string;
    accent: string;
    border: string;
    badge: string;
  }
> = {
  heritage_forest: {
    labelVi: 'Lục Bảo ROAR Heritage',
    labelEn: 'ROAR Heritage Forest',
    bg: 'bg-gradient-to-br from-[#002B19] via-[#003E24] to-[#081A12]',
    card: 'bg-black/22',
    text: 'text-[#F8F5EF]',
    muted: 'text-[#F8F5EF]/70',
    accent: 'text-[#E7C983]',
    border: 'border-[#C6A667]/30',
    badge: 'bg-[#C6A667] text-[#111111]',
  },
  espresso_noir: {
    labelVi: 'Bảng Đen Espresso Noir',
    labelEn: 'Espresso Noir Board',
    bg: 'bg-gradient-to-br from-[#121312] via-[#1B1D1B] to-[#0A0B0A]',
    card: 'bg-white/5',
    text: 'text-[#F5F2EB]',
    muted: 'text-[#F5F2EB]/65',
    accent: 'text-[#D6B06A]',
    border: 'border-white/15',
    badge: 'bg-[#D6B06A] text-[#111111]',
  },
  specialty_parchment: {
    labelVi: 'Giấy Kem Specialty Sáng',
    labelEn: 'Specialty Light Parchment',
    bg: 'bg-gradient-to-br from-[#FAF6EE] via-[#F4ECE0] to-[#EDE3D2]',
    card: 'bg-white/80',
    text: 'text-[#1D241E]',
    muted: 'text-[#1D241E]/68',
    accent: 'text-[#00552B]',
    border: 'border-[#00552B]/20',
    badge: 'bg-[#00552B] text-white',
  },
};

const SECTION_LABELS: Record<MenuSectionKey, { vi: string; en: string }> = {
  phin: { vi: 'CÀ PHÊ PHIN & VIỆT NAM', en: 'VIETNAMESE PHIN CLASSICS' },
  espresso: { vi: 'ESPRESSO & SỮA TƯƠI', en: 'ESPRESSO & MILK BAR' },
  signature: { vi: 'SIGNATURE & SPECIALTY', en: 'SIGNATURE & SPECIALTY' },
};

export const CafeTvMenuKiosk: React.FC = () => {
  const { lang, t } = useI18n();
  const isVi = lang === 'vi';
  const { showToast } = useStore();

  const [state, setState] = useState<KioskState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return { ...DEFAULT_STATE, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_STATE;
  });

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wifiQrUrl, setWifiQrUrl] = useState('');
  const [newSection, setNewSection] = useState<MenuSectionKey>('signature');
  const [newName, setNewName] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newPriceK, setNewPriceK] = useState('45');
  const [clockText, setClockText] = useState('');
  const kioskRef = useRef<HTMLDivElement | null>(null);

  const cloudSync = useUserToolCloudSync<KioskState>('tvMenu', state, (cloud) => {
    setState((prev) => ({
      ...prev,
      ...cloud,
      items: Array.isArray(cloud.items) && cloud.items.length > 0 ? cloud.items : prev.items,
    }));
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
    };
    updateClock();
    const id = window.setInterval(updateClock, 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const payload = `WIFI:T:WPA;S:${state.wifiSsid || 'ROAR_GUEST'};P:${state.wifiPass || ''};;`;
    QRCode.toDataURL(payload, { width: 160, margin: 1, color: { dark: '#002B19', light: '#FFFFFF' } })
      .then((url) => setWifiQrUrl(url))
      .catch(() => {});
  }, [state.wifiSsid, state.wifiPass]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && kioskRef.current) {
        await kioskRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    const price = Math.max(5, Number(newPriceK) || 35);
    if (!name) return;
    setState((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `m-${Date.now().toString(36)}`,
          section: newSection,
          name,
          note: newNote.trim() || 'Pha mới trực tiếp tại quầy',
          priceK: price,
        },
      ],
    }));
    setNewName('');
    setNewNote('');
    showToast(t(`Đã thêm "${name}" lên bảng Menu TV`, `Added "${name}" to TV Menu Board`));
  };

  const toggleSoldOut = (id: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, soldOut: !it.soldOut } : it)),
    }));
  };

  const toggleFeatured = (id: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, featured: !it.featured } : it)),
    }));
  };

  const removeItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== id),
    }));
  };

  const updateItemPrice = (id: string, priceK: number) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, priceK: Math.max(1, priceK) } : it)),
    }));
  };

  const theme = THEME_STYLES[state.theme];

  const grouped = useMemo(
    () => ({
      phin: state.items.filter((i) => i.section === 'phin'),
      espresso: state.items.filter((i) => i.section === 'espresso'),
      signature: state.items.filter((i) => i.section === 'signature'),
    }),
    [state.items]
  );

  return (
    <section className="space-y-6">
      {/* Top Control Header */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono font-semibold uppercase tracking-[0.15em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
            <Monitor className="w-3.5 h-3.5" />
            <span>{t('Chế Độ Trình Chiếu TV Menu Quán 16:9 (B2B Kiosk)', '16:9 Digital Café TV Menu Board Kiosk')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Biến TV / iPad Quầy Bar Thành Bảng Menu Điện Tử Chuẩn Roastery', 'Turn Any TV or iPad into a Live Roastery Menu Display')}
          </h2>
          <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {t('Sửa tên món, cập nhật giá hoặc đánh dấu Hết Món tức thì, kèm mã QR Wi-Fi tự động — bấm Toàn Màn Hình để chiếu ngay tại quán.', 'Edit items, prices, Sold Out badges, and auto Wi-Fi QR codes — launch Fullscreen 16:9 right behind your bar.')}
          </p>
          <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5 pt-0.5">
            <Cloud className="w-3.5 h-3.5" />
            <span>
              {cloudSync.signedIn
                ? cloudSync.status === 'syncing'
                  ? t('Đang đồng bộ thực đơn lên đám mây...', 'Syncing menu to cloud...')
                  : t('Đã đồng bộ thực đơn đa thiết bị qua tài khoản ROAR', 'Synced across your devices via ROAR account')
                : t('Đang lưu trên máy · Đăng nhập để đồng bộ thực đơn giữa điện thoại & TV quán', 'Saved locally · Sign in to sync menu between phone & café TV')}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setState(DEFAULT_STATE);
              showToast(t('Đã khôi phục thực đơn mẫu ROAR', 'Reset to default ROAR menu'));
            }}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#00552B] whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('Mẫu mặc định', 'Reset')}</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4 text-[#C6A667]" /> : <Maximize2 className="w-4 h-4 text-[#C6A667]" />}
            <span>{isFullscreen ? t('Thoát Toàn Màn Hình', 'Exit Fullscreen') : t('Chiếu Toàn Màn Hình TV', 'Launch TV Fullscreen')}</span>
          </button>
        </div>
      </div>

      {/* LIVE 16:9 DIGITAL TV MENU PREVIEW / FULLSCREEN TARGET */}
      <div
        ref={kioskRef}
        className={`${theme.bg} ${theme.text} ${
          isFullscreen ? 'fixed inset-0 z-[9999] rounded-none p-6 sm:p-10 overflow-y-auto' : 'rounded-2xl border p-5 sm:p-8 shadow-xl'
        } ${theme.border} flex flex-col justify-between gap-6`}
      >
        {/* TV Top Bar */}
        <div className={`flex flex-wrap items-center justify-between gap-4 pb-4 border-b ${theme.border}`}>
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <Coffee className={`w-6 h-6 ${theme.accent}`} />
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight uppercase">
                {state.shopName}
              </h3>
            </div>
            <p className={`text-xs sm:text-sm ${theme.muted}`}>{state.slogan}</p>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className={`text-2xl sm:text-3xl font-mono font-bold tabular-nums ${theme.accent}`}>
                {clockText || '08:30'}
              </p>
              <p className={`text-[11px] font-mono ${theme.muted}`}>
                HOTLINE: {state.hotline}
              </p>
            </div>
            {isFullscreen && (
              <button
                type="button"
                onClick={toggleFullscreen}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>ESC</span>
              </button>
            )}
          </div>
        </div>

        {/* 3-Column Menu Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-1">
          {(['phin', 'espresso', 'signature'] as MenuSectionKey[]).map((secKey) => (
            <div key={secKey} className={`rounded-xl border ${theme.border} ${theme.card} p-4 sm:p-5 space-y-3.5`}>
              <h4 className={`text-xs sm:text-sm font-mono font-extrabold tracking-[0.14em] pb-2 border-b ${theme.border} ${theme.accent}`}>
                {isVi ? SECTION_LABELS[secKey].vi : SECTION_LABELS[secKey].en}
              </h4>
              <div className="space-y-3">
                {grouped[secKey].map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-start justify-between gap-3 ${item.soldOut ? 'opacity-40 line-through' : ''}`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm sm:text-[15px] leading-tight">{item.name}</span>
                        {item.featured && !item.soldOut && (
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-extrabold uppercase ${theme.badge}`}>
                            BEST
                          </span>
                        )}
                        {item.soldOut && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-red-600 text-white uppercase no-underline">
                            {t('HẾT', 'OUT')}
                          </span>
                        )}
                      </div>
                      <p className={`text-[11px] sm:text-xs ${theme.muted} line-clamp-1`}>{item.note}</p>
                    </div>
                    <span className={`font-mono font-extrabold text-base sm:text-lg tabular-nums shrink-0 ${theme.accent}`}>
                      {item.priceK}K
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* TV Bottom Strip: Promo Banner + Auto Wi-Fi QR */}
        <div className={`pt-4 border-t ${theme.border} flex flex-wrap items-center justify-between gap-4`}>
          <div className={`flex-1 min-w-[260px] rounded-xl border ${theme.border} ${theme.card} px-4 py-3`}>
            <span className={`text-[10px] font-mono uppercase font-bold tracking-widest block ${theme.accent}`}>
              {t('ƯU ĐÃI TẠI QUẦY HÔM NAY', 'TODAY’S BAR SPECIAL')}
            </span>
            <p className="text-sm sm:text-base font-bold mt-0.5">{state.promoBanner}</p>
          </div>

          <div className={`flex items-center gap-3 rounded-xl border ${theme.border} ${theme.card} px-3.5 py-2`}>
            {wifiQrUrl && (
              <img
                src={wifiQrUrl}
                alt="Wi-Fi QR"
                className="w-14 h-14 rounded-lg bg-white p-1 shrink-0"
              />
            )}
            <div className="text-xs space-y-0.5">
              <p className={`font-bold inline-flex items-center gap-1 ${theme.accent}`}>
                <Wifi className="w-3.5 h-3.5" />
                <span>{t('Quét kết nối Wi-Fi miễn phí', 'Scan for Free Wi-Fi')}</span>
              </p>
              <p className="font-mono font-bold text-[11px]">{state.wifiSsid}</p>
              <p className={`font-mono text-[11px] ${theme.muted}`}>Pass: {state.wifiPass}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Editor Panel (Hidden in Fullscreen) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Brand & Theme Config */}
        <div className="lg:col-span-5 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
            01. {t('Cấu hình Quán, Wi-Fi & Giao Diện TV', 'Shop Info, Wi-Fi QR & TV Theme')}
          </h3>

          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(THEME_STYLES) as KioskThemeId[]).map((tid) => (
              <button
                key={tid}
                type="button"
                onClick={() => setState((prev) => ({ ...prev, theme: tid }))}
                className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                  state.theme === tid
                    ? 'bg-[#00552B] text-white border-[#00552B]'
                    : 'bg-[#FAF7F0] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15'
                }`}
              >
                {isVi ? THEME_STYLES[tid].labelVi : THEME_STYLES[tid].labelEn}
              </button>
            ))}
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1 opacity-75">{t('Tên quán hiển thị trên TV', 'Café Display Title')}</label>
              <input
                value={state.shopName}
                onChange={(e) => setState((p) => ({ ...p, shopName: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 opacity-75">{t('Dòng mô tả (Slogan)', 'Tagline')}</label>
              <input
                value={state.slogan}
                onChange={(e) => setState((p) => ({ ...p, slogan: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1 opacity-75">Wi-Fi SSID</label>
                <input
                  value={state.wifiSsid}
                  onChange={(e) => setState((p) => ({ ...p, wifiSsid: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 opacity-75">Wi-Fi Password</label>
                <input
                  value={state.wifiPass}
                  onChange={(e) => setState((p) => ({ ...p, wifiPass: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1 opacity-75">{t('Thanh khuyến mãi cuối màn hình', 'Bottom Promo Ticker')}</label>
              <input
                value={state.promoBanner}
                onChange={(e) => setState((p) => ({ ...p, promoBanner: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
          </div>
        </div>

        {/* Live Item Manager */}
        <div className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
            02. {t('Quản lý món nhanh (Bật/Tắt Hết Món · Best Seller · Đổi giá)', 'Quick Menu Editor (Sold Out · Best Seller · Price)')}
          </h3>

          <form onSubmit={addItem} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
            <select
              value={newSection}
              onChange={(e) => setNewSection(e.target.value as MenuSectionKey)}
              className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
            >
              <option value="phin">{t('Phin & Việt', 'Phin')}</option>
              <option value="espresso">Espresso</option>
              <option value="signature">Signature</option>
            </select>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('Tên món mới (VD: Matcha Latte)', 'New drink name')}
              className="sm:col-span-4 px-2.5 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
            />
            <input
              type="number"
              min={5}
              max={500}
              value={newPriceK}
              onChange={(e) => setNewPriceK(e.target.value)}
              placeholder="45"
              className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
            />
            <button
              type="submit"
              className="sm:col-span-3 px-3 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Thêm món', 'Add Item')}</span>
            </button>
          </form>

          <div className="max-h-[290px] overflow-y-auto divide-y divide-[#202020]/8 dark:divide-white/8 pr-1">
            {state.items.map((item) => (
              <div key={item.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0 flex-1">
                  <span className={`font-bold ${item.soldOut ? 'line-through opacity-50' : ''}`}>{item.name}</span>
                  <span className="text-[10px] font-mono opacity-55 ml-2 uppercase">{item.section}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    min={5}
                    max={999}
                    value={item.priceK}
                    onChange={(e) => updateItemPrice(item.id, Number(e.target.value))}
                    aria-label="Price in K VND"
                    className="w-16 px-2 py-1 rounded bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono font-bold text-right tabular-nums"
                  />
                  <span className="text-[11px] font-mono opacity-60">K</span>
                  <button
                    type="button"
                    onClick={() => toggleFeatured(item.id)}
                    title="Best Seller"
                    className={`p-1.5 rounded border cursor-pointer ${
                      item.featured
                        ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                        : 'border-[#202020]/15 dark:border-white/15 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSoldOut(item.id)}
                    className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer border whitespace-nowrap ${
                      item.soldOut
                        ? 'bg-red-600 text-white border-red-600'
                        : 'border-[#202020]/15 dark:border-white/15 hover:border-red-500'
                    }`}
                  >
                    {item.soldOut ? t('Đã hết', 'Out') : t('Còn hàng', 'In Stock')}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label="Delete item"
                    className="p-1.5 rounded border border-[#202020]/15 dark:border-white/15 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5" />
            <span>{t('Mọi thay đổi tự động lưu trực tiếp trên thiết bị quầy bar.', 'All menu edits auto-save locally on your bar device.')}</span>
          </p>
        </div>
      </div>
    </section>
  );
};

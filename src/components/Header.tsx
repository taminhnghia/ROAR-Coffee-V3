import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Gamepad2,
  Gift,
  Menu,
  Monitor,
  Moon,
  ScanBarcode,
  ScanQrCode,
  Search,
  ShoppingBag,
  Sun,
  Ticket,
  User,
  X,
  Phone,
  Mail,
  Pin,
  PinOff,
} from 'lucide-react';
import { AdaptiveLogo } from './AdaptiveLogo';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { GlobalSearchModal } from './GlobalSearchModal';
import { MemberAvatar } from './MemberAvatar';
import { prefetchRoute } from '../lib/routePrefetch';
import { MediaImage } from './MediaImage';
import { PWAInstallButton } from './PWAInstallPrompt';
import { stripLocalePrefix, useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { groupSubMenuItems, parseCmsMenus, type CmsMenuItem, type CmsSubMenuItem, type SubMenuGroup } from '../lib/cmsNavigation';
import { TOTAL_GAMES_COUNT } from '../lib/gamesCatalog';
import { hardRefreshToHome } from '../lib/hardRefreshHome';
import {
  findPinItemByPath,
  loadHubPinnedIds,
  MAX_HUB_PINS,
  PINNABLE_UTILITIES_CATALOG,
  subscribeHubPins,
  toggleHubPinById,
} from '../lib/pinnedUtilities';

function isExternalHref(path: string): boolean {
  return /^https?:\/\//i.test(path);
}

function resolveTopMenuPath(item: CmsMenuItem): string {
  const raw = (item.path || '').trim();
  if (raw && !raw.startsWith('#')) return raw;
  if (item.id === 'm-discover' || raw === '#discover') return '/about';
  if (item.id === 'm-partners' || raw === '#partners') return '/partners';
  const firstChild = (item.children || []).find((c) => c.visible !== false && c.path && !c.path.startsWith('#'));
  return firstChild?.path || '/shop';
}

function resolveSubMenuGroupPath(group: SubMenuGroup): string {
  const label = `${group.groupVi} ${group.groupEn}`.toLowerCase();
  if (/rang xay|roasted coffee\b/.test(label) && !/hạt rang|beans/.test(label)) return '/coffee/roasted';
  if (/hạt rang|roasted coffee beans/.test(label)) return '/coffee/roasted-beans';
  if (/nhân xanh|green coffee/.test(label)) return '/coffee/green-coffee';
  if (/phin giấy|drip bag/.test(label)) return '/coffee/ca-phe-phin-giay';
  if (/hòa tan|instant/.test(label)) return '/coffee/instant';
  if (/tiêu|pepper/.test(label)) return '/coffee/pepper';
  if (/quà tặng doanh nghiệp|corporate gifting/.test(label)) return '/signature-reserve#gifting';
  if (/quà tặng|gift|voucher/.test(label)) return '/coffee/gift-vouchers';
  if (/bản sắc|identity|brand/.test(label)) return '/about';
  if (/nguồn gốc|pha chế|origins|brewing/.test(label)) return '/origins';
  if (/coffee lab/.test(label)) return '/coffee-lab';
  if (/tạp chí|trò chơi|journal/.test(label)) return '/journal';
  if (/cộng đồng|community/.test(label)) return '/community';
  if (/thương mại nội địa|domestic commercial/.test(label)) return '/partners';
  if (/sản xuất|quốc tế|manufacturing|global/.test(label)) return '/oem-export';
  const highlighted = group.items.find((i) => i.highlight && i.path && !i.path.startsWith('#'));
  if (highlighted) return highlighted.path;
  const first = group.items.find((i) => i.path && !i.path.startsWith('#'));
  return first?.path || '/shop';
}

const DISCOVER_VISUAL_MAP: Array<{
  match: RegExp;
  imageKey: string;
  kickerVi: string;
  kickerEn: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  ctaPath: string;
  ctaVi: string;
  ctaEn: string;
}> = [
  {
    match: /bản sắc|identity|brand/i,
    imageKey: 'mascot_dragon',
    kickerVi: 'Bản sắc ROAR',
    kickerEn: 'ROAR Identity',
    titleVi: '8 Linh Vật · 8 Khí Phách Thưởng Thức',
    titleEn: '8 Brand Mascots · 8 Roast Characters',
    descVi: 'Từ Hổ Đậm Vị, Sư Tử Phin đến Báo Đen Reserve và Rồng Thăng Long.',
    descEn: 'From bold Tiger Robusta and Lion Phin to Panther Reserve & Imperial Dragon.',
    ctaPath: '/personalities',
    ctaVi: 'Khám phá 8 Linh Vật',
    ctaEn: 'Explore 8 Mascots',
  },
  {
    match: /nguồn gốc|pha chế|origin|brewing/i,
    imageKey: 'product_brewing_ritual',
    kickerVi: 'Vùng trồng & Pha chế',
    kickerEn: 'Origins & Craft',
    titleVi: 'Cao Nguyên 1.500m & 15 Cẩm Nang Pha',
    titleEn: '1,500m Highlands & 15 Brew Guides',
    descVi: 'Chuẩn hóa tỷ lệ Phin Việt, Espresso, Pour-Over và Cold Brew ngay tại nhà.',
    descEn: 'Master Phin, Espresso, V60 Pour-Over, and Cold Brew ratios effortlessly.',
    ctaPath: '/brewing-handbook',
    ctaVi: 'Mở Cẩm Nang Pha Chế',
    ctaEn: 'Open Brewing Handbook',
  },
  {
    match: /coffee lab|lab/i,
    imageKey: 'journal_cupping_lab',
    kickerVi: 'ROAR Coffee Lab',
    kickerEn: 'ROAR Coffee Lab',
    titleVi: 'Tìm Gu 30 Giây & Tự Phối Trộn Nhãn Riêng',
    titleEn: '30s Taste Quiz & Custom Blend Studio',
    descVi: 'Cá nhân hóa tỷ lệ Robusta/Arabica, in tên riêng lên bao bì và thiết kế hộp quà.',
    descEn: 'Customize your Robusta/Arabica ratio, print personal labels, and build gift boxes.',
    ctaPath: '/tim-gu-ca-phe',
    ctaVi: 'Thử Tìm Gu 30s',
    ctaEn: 'Take 30s Quiz',
  },
  {
    match: /tạp chí|trò chơi|journal|play/i,
    imageKey: 'hero_highland_harvest_banner',
    kickerVi: 'Tạp chí & ROAR Play',
    kickerEn: 'Journal & ROAR Play',
    titleVi: `${TOTAL_GAMES_COUNT} Game & Mini-Game Săn Voucher & Quà Cà Phê Thật`,
    titleEn: `${TOTAL_GAMES_COUNT} Games · Win Real Coffee & Vouchers`,
    descVi: 'Chơi miễn phí mỗi ngày, tích Tiền ROAR và đổi mã giảm đến 100K hoặc Freeship.',
    descEn: 'Play free daily, earn ROAR Coins, and unlock vouchers up to 100K or Freeship.',
    ctaPath: '/play',
    ctaVi: `Vào Sảnh ${TOTAL_GAMES_COUNT} Game`,
    ctaEn: `Enter ${TOTAL_GAMES_COUNT}-Game Hub`,
  },
  {
    match: /cộng đồng|community/i,
    imageKey: 'journal_coldbrew_gifting',
    kickerVi: 'Cộng đồng ROAR',
    kickerEn: 'ROAR Community',
    titleVi: 'Khoe Ly, Hợp Gu 2 Người & Mua Chung',
    titleEn: 'Brew Feed, Taste Match & Group Orders',
    descVi: 'Chia sẻ công thức pha ngon, kiểm tra độ hợp gu và gom đơn nhận giá sỉ.',
    descEn: 'Share signature recipes, compare coffee chemistry, and save via group orders.',
    ctaPath: '/community',
    ctaVi: 'Tham gia Cộng đồng',
    ctaEn: 'Join Community',
  },
];

const SHOP_VISUAL_MAP: Array<{
  match: RegExp;
  imageKey: string;
  kickerVi: string;
  kickerEn: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  ctaPath: string;
  ctaVi: string;
  ctaEn: string;
}> = [
  {
    match: /rang xay|roasted coffee$/i,
    imageKey: 'product_robusta_house',
    kickerVi: 'Cà Phê Rang Xay',
    kickerEn: 'Roasted Coffee',
    titleVi: '100% Rang Mộc Cao Nguyên · 8 Linh Vật',
    titleEn: '100% Pure Highland Roast · 8 Mascots',
    descVi: 'Chuẩn gu Phin truyền thống, Espresso đậm đà đến Signature Reserve giới hạn.',
    descEn: 'From bold Vietnamese Phin and Espresso blends to limited Signature Reserve.',
    ctaPath: '/coffee/roasted',
    ctaVi: 'Xem Cà Phê Rang Xay',
    ctaEn: 'Shop Roasted Coffee',
  },
  {
    match: /hạt rang|roasted coffee beans/i,
    imageKey: 'product_roasting_drum_clean',
    kickerVi: 'Cà Phê Hạt Rang',
    kickerEn: 'Roasted Coffee Beans',
    titleVi: 'Hạt Rang Nguyên Chất S18 · 5 Mốc Giá Kg',
    titleEn: 'Whole S18 Roasted Beans · 5 Kg Tiers',
    descVi: 'Rang mới mỗi tuần cho quán cà phê, máy Espresso, văn phòng & khách sỉ.',
    descEn: 'Freshly roasted weekly for cafes, espresso bars, offices & wholesale.',
    ctaPath: '/coffee/roasted-beans',
    ctaVi: 'Xem Bảng Giá Hạt Rang',
    ctaEn: 'Shop Roasted Beans',
  },
  {
    match: /phin giấy|drip bag/i,
    imageKey: 'drip_dam_vi_box10',
    kickerVi: 'Cà Phê Phin Giấy',
    kickerEn: 'Drip Bag Coffee',
    titleVi: '3 Gu Phin Giấy · Pha Chuẩn Trong 60 Giây',
    titleEn: '3 Drip Bag Styles · 60-Second Brew',
    descVi: 'Đậm Vị · Gu Việt · Vị Thanh — Hộp 10 phin dùng thử hoặc Túi Zip 30 phin tiết kiệm.',
    descEn: 'Đậm Vị · Gu Việt · Vị Thanh — Box of 10 or 30-bag zip pouch for daily brewing.',
    ctaPath: '/coffee/ca-phe-phin-giay',
    ctaVi: 'Mua Cà Phê Phin Giấy',
    ctaEn: 'Shop Drip Bags',
  },
  {
    match: /nhân xanh|green coffee/i,
    imageKey: 'product_green_coffee_beans',
    kickerVi: 'Cà Phê Nhân Xanh B2B',
    kickerEn: 'Green Coffee Beans',
    titleVi: 'Ma Trận 27 Cấu Hình S14 · S16 · S18',
    titleEn: '27-SKU Matrix · S14 · S16 · S18',
    descVi: 'Robusta, Arabica, Culi sơ chế Natural / Honey / Washed CBU chuẩn xuất khẩu.',
    descEn: 'Export-grade Robusta, Arabica & Culi in Natural, Honey & Washed CBU.',
    ctaPath: '/coffee/green-beans',
    ctaVi: 'Mở Ma Trận Nhân Xanh',
    ctaEn: 'Open Green Matrix',
  },
  {
    match: /hòa tan|instant/i,
    imageKey: 'instant_gold_chill',
    kickerVi: 'Cà Phê Hòa Tan',
    kickerEn: 'Instant Coffee',
    titleVi: 'Bộ Sưu Tập Hòa Tan Silver & Gold',
    titleEn: 'Silver & Gold Instant Collection',
    descVi: 'Cà phê Muối, 3in1 và đen hòa tan đậm vị, tiện lợi mọi lúc mọi nơi.',
    descEn: 'Salted coffee, 3-in-1 and rich black instant sticks ready anywhere.',
    ctaPath: '/coffee/instant',
    ctaVi: 'Xem Cà Phê Hòa Tan',
    ctaEn: 'Shop Instant Coffee',
  },
  {
    match: /tiêu|pepper/i,
    imageKey: 'pepper_black_grinder_jar',
    kickerVi: 'Tiêu Tây Nguyên',
    kickerEn: 'Highland Pepper',
    titleVi: 'Tiêu Đen & Tiêu Sọ Đắk Lắk · Cối Xay 70g',
    titleEn: 'Highland Black & White Pepper · 70g Grinder',
    descVi: 'Hạt tiêu chín cây thơm nồng tự nhiên, có lọ xay sẵn 45g/90g và lọ cối xay tiện lợi.',
    descEn: 'Aromatic sun-dried highland pepper in 45g/90g ground jars & 70g grinders.',
    ctaPath: '/coffee/pepper',
    ctaVi: 'Xem Tiêu Tây Nguyên',
    ctaEn: 'Shop Highland Pepper',
  },
  {
    match: /quà tặng|gift|voucher/i,
    imageKey: 'merch_roar_mug',
    kickerVi: 'Quà Tặng & Gift Voucher',
    kickerEn: 'Gifts & Gift Vouchers',
    titleVi: 'Merchandise ROAR (Ly, Phin, Bình, Nón, Dù) & Voucher',
    titleEn: 'ROAR Merchandise (Mug, Phin, Tumbler, Cap) & Vouchers',
    descVi: 'Quà tặng thương hiệu chính hãng, hộp quà thiết kế riêng & thẻ E-Voucher 50K–1M.',
    descEn: 'Official ROAR branded merchandise, custom gift boxes & 50K–1M E-Vouchers.',
    ctaPath: '/coffee/gift-vouchers',
    ctaVi: 'Xem Quà Tặng & Voucher',
    ctaEn: 'Shop Gifts & Vouchers',
  },
];

export const Header: React.FC = () => {
  const { lang, setLang, t, localePath } = useI18n();
  const {
    cartCount,
    setCartOpen,
    user,
    theme,
    themeMode,
    setThemeMode,
    settings,
    setPendingVoucherCode,
    showToast,
  } = useStore();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const cleanPath = stripLocalePrefix(pathname);

  const handleClaimMenuVoucher = (code: string, targetPath = '/shop') => {
    setPendingVoucherCode(code);
    showToast(
      t(
        `Đã lưu mã ${code} — tự động áp dụng khi thanh toán!`,
        `Saved code ${code} — auto-applied at checkout!`
      )
    );
    closeAll();
    navigate(localePath(targetPath));
  };

  const [openMegaId, setOpenMegaId] = useState<string | null>(null);
  const [activeLevel2GroupKey, setActiveLevel2GroupKey] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerExpanded, setDrawerExpanded] = useState<string | null>('m-coffee');
  const [drawerSubExpanded, setDrawerSubExpanded] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState<'desktop' | 'mobile' | null>(null);
  const desktopThemeMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileThemeMenuRef = useRef<HTMLDivElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickbarPaused, setQuickbarPaused] = useState(false);
  const quickbarScrollRef = useRef<HTMLDivElement | null>(null);
  const quickbarDragRef = useRef<{ active: boolean; startX: number; startScrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const quickbarResumeTimerRef = useRef<number | null>(null);
  const [pinnedToolIds, setPinnedToolIds] = useState<string[]>(() => loadHubPinnedIds());
  const [pinBarExpanded, setPinBarExpanded] = useState(false);

  useEffect(() => subscribeHubPins(setPinnedToolIds), []);

  const currentPinnableTool = useMemo(() => findPinItemByPath(cleanPath), [cleanPath]);
  const isCurrentToolPinned = currentPinnableTool ? pinnedToolIds.includes(currentPinnableTool.id) : false;

  const pinnedQuickbarItems = useMemo(() => {
    const isManager = user?.role === 'admin' || user?.role === 'b2b_partner';
    return pinnedToolIds
      .map((id) => PINNABLE_UTILITIES_CATALOG.find((item) => item.id === id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .filter((item) => !item.managerOnly || isManager)
      .slice(0, MAX_HUB_PINS);
  }, [pinnedToolIds, user?.role]);

  const handleToggleCurrentToolPin = () => {
    if (!currentPinnableTool) return;
    const res = toggleHubPinById(currentPinnableTool.id);
    if (res.limitReached) {
      showToast(
        t(
          `Thanh thước đã đủ ${MAX_HUB_PINS} công cụ ghim — hãy bỏ ghim 1 mục trước.`,
          `Pin bar already has ${MAX_HUB_PINS} pinned tools — unpin one first.`
        )
      );
      setPinBarExpanded(true);
    } else if (res.added) {
      showToast(
        t(
          `Đã ghim "${currentPinnableTool.labelVi}" lên thanh thước cố định!`,
          `Pinned "${currentPinnableTool.labelEn}" to your fixed quickbar!`
        )
      );
    } else {
      showToast(
        t(
          `Đã bỏ ghim "${currentPinnableTool.labelVi}" khỏi thanh thước.`,
          `Unpinned "${currentPinnableTool.labelEn}" from quickbar.`
        )
      );
    }
  };

  useEffect(() => {
    setActiveLevel2GroupKey(null);
    setPinBarExpanded(false);
  }, [openMegaId, cleanPath]);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    const onOpenSearch = () => setSearchOpen(true);
    window.addEventListener('keydown', onShortcut);
    window.addEventListener('roar-open-search', onOpenSearch);
    return () => {
      window.removeEventListener('keydown', onShortcut);
      window.removeEventListener('roar-open-search', onOpenSearch);
    };
  }, []);

  useEffect(() => {
    if (!themeMenuOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        (desktopThemeMenuRef.current && desktopThemeMenuRef.current.contains(target)) ||
        (mobileThemeMenuRef.current && mobileThemeMenuRef.current.contains(target))
      ) {
        return;
      }
      setThemeMenuOpen(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setThemeMenuOpen(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [themeMenuOpen]);

  const allMenus = useMemo(() => parseCmsMenus(settings.cms_menus_json), [settings.cms_menus_json]);

  const headerMenus = useMemo(
    () => allMenus.filter((m) => m.location === 'header' && m.visible),
    [allMenus]
  );

  const quickBarMenus = useMemo(
    () => allMenus.filter((m) => m.location === 'header_quickbar' && m.visible),
    [allMenus]
  );

  useEffect(() => {
    const el = quickbarScrollRef.current;
    if (!el || quickBarMenus.length === 0) return;
    let rafId = 0;
    let lastTs = 0;
    const speedPxPerSec = 32;

    const tick = (ts: number) => {
      if (lastTs && !quickbarPaused && !quickbarDragRef.current.active) {
        const dt = Math.min(0.05, (ts - lastTs) / 1000);
        const halfWidth = el.scrollWidth / 2;
        if (halfWidth > 0) {
          el.scrollLeft += speedPxPerSec * dt;
          if (el.scrollLeft >= halfWidth) {
            el.scrollLeft -= halfWidth;
          } else if (el.scrollLeft < 0) {
            el.scrollLeft += halfWidth;
          }
        }
      }
      lastTs = ts;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (quickbarResumeTimerRef.current !== null) {
        window.clearTimeout(quickbarResumeTimerRef.current);
      }
    };
  }, [quickbarPaused, quickBarMenus.length]);

  const activeMegaItem: CmsMenuItem | null = useMemo(() => {
    if (!openMegaId) return null;
    const found = headerMenus.find((m) => m.id === openMegaId);
    if (!found) return null;
    const visibleChildren = (found.children || []).filter((c) => c.visible !== false);
    return visibleChildren.length > 0 ? found : null;
  }, [headerMenus, openMegaId]);

  const activeMegaGroups = useMemo(() => {
    if (!activeMegaItem?.children?.length) return [];
    return groupSubMenuItems(activeMegaItem.children);
  }, [activeMegaItem]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchOpen(false);
    setDrawerOpen(false);
    navigate(`${localePath('/shop')}?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const closeAll = () => {
    setOpenMegaId(null);
    setActiveLevel2GroupKey(null);
    setDrawerOpen(false);
  };

  const renderNavLink = (
    item: { path: string; labelVi: string; labelEn: string; openInNewTab?: boolean },
    className: string,
    onMouseEnter?: () => void,
    tabIndex?: number
  ) => {
    const label = lang === 'vi' ? item.labelVi : item.labelEn;
    if (isExternalHref(item.path) || item.openInNewTab) {
      return (
        <a
          href={isExternalHref(item.path) ? item.path : localePath(item.path)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={closeAll}
          onMouseEnter={onMouseEnter}
          tabIndex={tabIndex}
          className={className}
        >
          {label}
        </a>
      );
    }
    return (
      <Link
        to={localePath(item.path)}
        onClick={closeAll}
        onMouseEnter={() => {
          prefetchRoute(item.path);
          onMouseEnter?.();
        }}
        onFocus={() => prefetchRoute(item.path)}
        tabIndex={tabIndex}
        className={className}
      >
        {label}
      </Link>
    );
  };

  const renderSubLink = (sub: CmsSubMenuItem, extraClass = '') => {
    const label = lang === 'vi' ? sub.labelVi : sub.labelEn;
    const baseClass = sub.highlight
      ? `font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline ${extraClass}`
      : `hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors ${extraClass}`;
    if (isExternalHref(sub.path) || sub.openInNewTab) {
      return (
        <a
          href={isExternalHref(sub.path) ? sub.path : localePath(sub.path)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={closeAll}
          className={baseClass}
        >
          {label}
        </a>
      );
    }
    return (
      <Link to={localePath(sub.path)} onClick={closeAll} className={baseClass}>
        {label}
      </Link>
    );
  };

  const showCoffeeCatalogCard = activeMegaItem?.id === 'm-coffee';
  const showPartnersVisualCard = activeMegaItem?.id === 'm-partners';
  const desktopMegaGridCols = (() => {
    const totalCols = activeMegaGroups.length + (showCoffeeCatalogCard || showPartnersVisualCard ? 1 : 0);
    if (totalCols >= 4) return 'grid-cols-12';
    if (totalCols === 3) return 'grid-cols-3';
    if (totalCols === 2) return 'grid-cols-2';
    return 'grid-cols-1 max-w-md';
  })();

  return (
    <>
      <header
        onMouseLeave={() => setOpenMegaId(null)}
        className="sticky top-0 z-40 bg-[#F8F5EF]/95 dark:bg-[#0E1512]/95 backdrop-blur-md border-b border-[#202020]/10 dark:border-white/10 pt-safe transition-colors"
      >
        {/* Desktop Header */}
        <div className="hidden lg:flex max-w-[1280px] mx-auto px-6 h-[64px] items-center justify-between gap-6">
          <a
            href={localePath('/')}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              closeAll();
              void hardRefreshToHome(localePath('/'));
            }}
            aria-label="ROAR COFFEE®"
            title={t('Tải lại trang chủ ROAR COFFEE', 'Refresh ROAR COFFEE Home')}
            className="shrink-0 flex items-center cursor-pointer"
          >
            <AdaptiveLogo variant="horizontal" surface={theme === 'dark' ? 'dark' : 'light'} size="sm" />
          </a>

          <nav aria-label="Primary navigation" className="flex items-center gap-7 text-sm font-medium text-[#202020] dark:text-[#F1EFEA]">
            {headerMenus.map((item) => {
              const visibleChildren = (item.children || []).filter((c) => c.visible !== false);
              const hasChildren = visibleChildren.length > 0;
              const label = lang === 'vi' ? item.labelVi : item.labelEn;

              if (!hasChildren) {
                return (
                  <React.Fragment key={item.id}>
                    {renderNavLink(
                      item,
                      'whitespace-nowrap shrink-0 hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors py-2',
                      () => setOpenMegaId(null)
                    )}
                  </React.Fragment>
                );
              }

              const targetPath = resolveTopMenuPath(item);

              return (
                <div key={item.id} className="relative" onMouseEnter={() => setOpenMegaId(item.id)}>
                  {isExternalHref(targetPath) || item.openInNewTab ? (
                    <a
                      href={isExternalHref(targetPath) ? targetPath : localePath(targetPath)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={closeAll}
                      className="flex items-center gap-1 whitespace-nowrap shrink-0 hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors py-2"
                      aria-expanded={openMegaId === item.id}
                    >
                      <span>{label}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                    </a>
                  ) : (
                    <Link
                      to={localePath(targetPath)}
                      onClick={closeAll}
                      className="flex items-center gap-1 whitespace-nowrap shrink-0 hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors py-2"
                      aria-expanded={openMegaId === item.id}
                    >
                      <span>{label}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                    </Link>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t('Tìm kiếm toàn trang (Ctrl+K)', 'Global Search (Ctrl+K)')}
              title={t('Tìm kiếm nhanh (Ctrl+K)', 'Quick Search (Ctrl+K)')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667] hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors cursor-pointer text-xs"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden xl:inline text-[11px] opacity-70">{t('Tìm...', 'Search')}</span>
              <kbd className="hidden xl:inline text-[10px] font-mono opacity-55">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              aria-label={t('Quét mã bao bì EAN-13 / QR lô rang', 'Scan Packaging EAN-13 / Batch QR')}
              title={t('Quét mã bao bì đặt lại nhanh', 'Scan coffee bag barcode')}
              className="p-1.5 rounded-md border border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667] hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors cursor-pointer"
            >
              <ScanQrCode className="w-4 h-4" />
            </button>

            <div ref={desktopThemeMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setThemeMenuOpen((prev) => (prev === 'desktop' ? null : 'desktop'))}
                aria-expanded={themeMenuOpen === 'desktop'}
                aria-haspopup="menu"
                aria-label={t('Chọn chế độ giao diện (Tự động hệ thống / Sáng / Tối)', 'Select theme mode (System Auto / Light / Dark)')}
                title={
                  themeMode === 'system'
                    ? t('Tự động theo màu hệ thống', 'System Auto (Matches device)')
                    : themeMode === 'light'
                      ? t('Chế độ Sáng', 'Light Mode')
                      : t('Chế độ Tối', 'Dark Mode')
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#C6A667] hover:bg-[#202020]/5 dark:hover:bg-white/10 transition-colors cursor-pointer text-xs font-medium whitespace-nowrap"
              >
                {themeMode === 'system' ? (
                  <Monitor className="w-3.5 h-3.5" />
                ) : themeMode === 'dark' ? (
                  <Moon className="w-3.5 h-3.5" />
                ) : (
                  <Sun className="w-3.5 h-3.5" />
                )}
                <span>
                  {themeMode === 'system'
                    ? t('Hệ thống', 'Auto')
                    : themeMode === 'dark'
                      ? t('Tối', 'Dark')
                      : t('Sáng', 'Light')}
                </span>
                <ChevronDown className={`w-3 h-3 opacity-60 transition-transform ${themeMenuOpen === 'desktop' ? 'rotate-180' : ''}`} />
              </button>

              {themeMenuOpen === 'desktop' && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-52 rounded-xl border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#16221C] shadow-xl p-1.5 z-50"
                >
                  {([
                    {
                      mode: 'system' as const,
                      vi: 'Tự động (Hệ thống)',
                      en: 'Auto (System)',
                      subVi: theme === 'dark' ? 'Thiết bị đang Tối' : 'Thiết bị đang Sáng',
                      subEn: theme === 'dark' ? 'Device is Dark' : 'Device is Light',
                      Icon: Monitor,
                    },
                    { mode: 'light' as const, vi: 'Chế độ Sáng', en: 'Light Mode', subVi: '', subEn: '', Icon: Sun },
                    { mode: 'dark' as const, vi: 'Chế độ Tối', en: 'Dark Mode', subVi: '', subEn: '', Icon: Moon },
                  ]).map(({ mode, vi, en, subVi, subEn, Icon }) => {
                    const active = themeMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setThemeMode(mode);
                          setThemeMenuOpen(null);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111] font-semibold'
                            : 'text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="min-w-0">
                            <span className="block truncate">{t(vi, en)}</span>
                            {subVi && (
                              <span className={`block text-[10px] ${active ? 'opacity-85' : 'opacity-60'}`}>
                                {t(subVi, subEn)}
                              </span>
                            )}
                          </span>
                        </span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
              aria-label={lang === 'vi' ? 'Switch to English (EN)' : 'Chuyển sang Tiếng Việt (VI)'}
              title={lang === 'vi' ? 'Chuyển sang Tiếng Anh (EN)' : 'Switch to Vietnamese (VI)'}
              className="px-2.5 py-1.5 rounded-md border border-[#202020]/15 dark:border-white/15 bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111] hover:opacity-90 transition-opacity cursor-pointer text-xs font-bold tracking-wide"
            >
              {lang === 'vi' ? 'EN' : 'VI'}
            </button>

            {user && (
              <Link
                to={`${localePath('/account')}?tab=notifications`}
                aria-label={t('Thông báo thành viên', 'Member notifications')}
                className="relative p-2 text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {(user.unreadNotifications ?? 0) > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#C6A667] text-[#111111] text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {user.unreadNotifications}
                  </span>
                )}
              </Link>
            )}

            <Link
              to={localePath('/account')}
              aria-label={t('Tài khoản thành viên', 'Member account')}
              className="p-2 text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors flex items-center gap-1.5"
            >
              {user?.avatarUrl ? (
                <MemberAvatar name={user.fullName} avatarUrl={user.avatarUrl} size="xs" />
              ) : (
                <User className="w-4 h-4" />
              )}
              {user && <span className="text-xs font-medium max-w-[90px] truncate">{user.fullName.split(' ').slice(-1)[0]}</span>}
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={t('Mở giỏ hàng', 'Open shopping cart')}
              className="relative p-2 text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00552B] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Compact Header (320px–430px & tablet) — Left: Menu + QR Scanner + Search | Center: Vertical ROAR Logo | Right: Theme + Opposite Lang (EN/VI) + Cart */}
        <div className="lg:hidden relative flex items-center justify-between gap-1 h-[60px] px-2 sm:px-4">
          {/* Left Controls: Menu + QR Code Scanner + Search */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 z-10">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t('Mở menu điều hướng', 'Open navigation menu')}
              className="w-8 h-8 sm:w-9 sm:h-9 -ml-0.5 rounded-lg flex items-center justify-center text-[#202020] dark:text-[#F1EFEA] active:bg-black/5 dark:active:bg-white/10 cursor-pointer shrink-0 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              aria-label={t('Quét mã QR / bao bì', 'Scan QR / bag barcode')}
              title={t('Quét mã QR / bao bì', 'Scan QR / bag barcode')}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/10 dark:hover:bg-[#C6A667]/15 active:bg-black/5 dark:active:bg-white/10 cursor-pointer shrink-0 transition-colors"
            >
              <ScanQrCode className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t('Tìm kiếm toàn trang', 'Open global search')}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] active:bg-black/5 dark:active:bg-white/10 cursor-pointer shrink-0 transition-colors"
            >
              <Search className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
            </button>
          </div>

          {/* Center: Attached Vertical ROAR COFFEE® Logo */}
          <a
            href={localePath('/')}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              closeAll();
              void hardRefreshToHome(localePath('/'));
            }}
            aria-label="ROAR COFFEE®"
            title={t('Tải lại trang chủ ROAR COFFEE', 'Refresh ROAR COFFEE Home')}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex items-center justify-center py-0.5 cursor-pointer"
          >
            <AdaptiveLogo
              variant="vertical"
              surface={theme === 'dark' ? 'dark' : 'light'}
              darkTone="gold"
              size="mobile"
            />
          </a>

          {/* Right Controls: Theme + Opposite-Language Toggle (EN/VI) + Cart */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 z-10">
            {/* Mobile Direct Theme Selector (System Auto / Light / Dark) */}
            <div ref={mobileThemeMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setThemeMenuOpen((prev) => (prev === 'mobile' ? null : 'mobile'))}
                aria-expanded={themeMenuOpen === 'mobile'}
                aria-haspopup="menu"
                aria-label={t('Chọn màu giao diện (Hệ thống / Sáng / Tối)', 'Select theme (System / Light / Dark)')}
                title={
                  themeMode === 'system'
                    ? t('Tự động theo hệ thống', 'System Auto')
                    : themeMode === 'dark'
                      ? t('Chế độ Tối', 'Dark Mode')
                      : t('Chế độ Sáng', 'Light Mode')
                }
                className="w-8 h-8 sm:w-auto sm:h-9 sm:px-2 rounded-lg inline-flex items-center justify-center gap-1 text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] active:bg-black/5 dark:active:bg-white/10 cursor-pointer shrink-0 transition-colors text-[11px] font-semibold"
              >
                {themeMode === 'system' ? (
                  <Monitor className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px] shrink-0" />
                ) : themeMode === 'dark' ? (
                  <Moon className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px] shrink-0" />
                ) : (
                  <Sun className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px] shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {themeMode === 'system'
                    ? t('Hệ thống', 'Auto')
                    : themeMode === 'dark'
                      ? t('Tối', 'Dark')
                      : t('Sáng', 'Light')}
                </span>
              </button>

              {themeMenuOpen === 'mobile' && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#16221C] shadow-xl p-1.5 z-50"
                >
                  {([
                    {
                      mode: 'system' as const,
                      vi: 'Tự động (Hệ thống)',
                      en: 'Auto (System)',
                      subVi: theme === 'dark' ? 'Đang theo Tối' : 'Đang theo Sáng',
                      subEn: theme === 'dark' ? 'Following Dark' : 'Following Light',
                      Icon: Monitor,
                    },
                    { mode: 'light' as const, vi: 'Sáng', en: 'Light', subVi: '', subEn: '', Icon: Sun },
                    { mode: 'dark' as const, vi: 'Tối', en: 'Dark', subVi: '', subEn: '', Icon: Moon },
                  ]).map(({ mode, vi, en, subVi, subEn, Icon }) => {
                    const active = themeMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setThemeMode(mode);
                          setThemeMenuOpen(null);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111] font-semibold'
                            : 'text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="min-w-0">
                            <span className="block truncate">{t(vi, en)}</span>
                            {subVi && (
                              <span className={`block text-[10px] ${active ? 'opacity-85' : 'opacity-60'}`}>
                                {t(subVi, subEn)}
                              </span>
                            )}
                          </span>
                        </span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Mobile Opposite-Language Toggle (Shows EN when in VI, VI when in EN) */}
            <button
              type="button"
              onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
              aria-label={lang === 'vi' ? 'Switch to English (EN)' : 'Chuyển sang Tiếng Việt (VI)'}
              title={lang === 'vi' ? 'Chuyển sang Tiếng Anh (EN)' : 'Switch to Vietnamese (VI)'}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] active:bg-black/5 dark:active:bg-white/10 text-xs font-bold tracking-wide flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              {lang === 'vi' ? 'EN' : 'VI'}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={t('Giỏ hàng', 'Cart')}
              title={t('Mở giỏ hàng', 'Open shopping cart')}
              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] active:bg-black/5 dark:active:bg-white/10 cursor-pointer shrink-0 transition-colors"
            >
              <ShoppingBag className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Quick-Access Bar moved right below header so mobile stays 56px slim while scrolling */}

        {/* Instant Global Search Command Palette (Desktop Ctrl+K & Mobile) */}
        <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
        <BarcodeScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} />

        {/* Dynamic Desktop Level-2 Mega Menu Dropdown (Managed via Admin CMS) */}
        {activeMegaItem && activeMegaGroups.length > 0 && (() => {
          const isCompactLevel2Flyout =
            activeMegaItem.id === 'm-discover' ||
            (activeMegaGroups.length >= 3 && (activeMegaItem.children?.length || 0) >= 12);

          if (isCompactLevel2Flyout) {
            const expandedGroup =
              activeMegaGroups.find((g) => g.key === activeLevel2GroupKey) || activeMegaGroups[0] || null;
            const groupLabel = expandedGroup
              ? `${expandedGroup.groupVi} ${expandedGroup.groupEn}`
              : '';
            const isShopMega = activeMegaItem.id === 'm-coffee';
            const visualPool = isShopMega ? SHOP_VISUAL_MAP : DISCOVER_VISUAL_MAP;
            const visualSpotlight =
              visualPool.find((v) => v.match.test(groupLabel)) || visualPool[0];

            return (
              <div className="hidden lg:block border-t border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] shadow-xl">
                <div className="max-w-[1280px] mx-auto px-6 py-5">
                  <div className="flex items-stretch gap-6">
                    {/* Left: Compact Level-2 Category Column */}
                    <div className="w-[248px] shrink-0 space-y-1">
                      <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-[#202020]/55 dark:text-[#F1EFEA]/55">
                        {isShopMega
                          ? t('Danh mục cửa hàng', 'Shop Categories')
                          : t('Danh mục khám phá', 'Explore Categories')}
                      </p>
                      {activeMegaGroups.map((group) => {
                        const isSelected = expandedGroup?.key === group.key;
                        const groupTarget = resolveSubMenuGroupPath(group);
                        return (
                          <Link
                            key={group.key}
                            to={localePath(groupTarget)}
                            onMouseEnter={() => setActiveLevel2GroupKey(group.key)}
                            onFocus={() => setActiveLevel2GroupKey(group.key)}
                            onClick={closeAll}
                            aria-expanded={isSelected}
                            className={`w-full px-3 py-2.5 rounded-lg text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                              isSelected
                                ? 'bg-[#00552B] text-white'
                                : 'text-[#202020] dark:text-[#F1EFEA] hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                            }`}
                          >
                            <span className="truncate">{lang === 'vi' ? group.groupVi : group.groupEn}</span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              <span
                                className={`text-[10px] font-mono tabular-nums ${
                                  isSelected ? 'text-white/80' : 'text-[#202020]/45 dark:text-[#F1EFEA]/45'
                                }`}
                              >
                                {group.items.length}
                              </span>
                              <ChevronRight
                                className={`w-3.5 h-3.5 transition-transform ${
                                  isSelected ? 'translate-x-0.5 text-[#C6A667]' : 'opacity-60'
                                }`}
                              />
                            </span>
                          </Link>
                        );
                      })}
                    </div>

                    {/* Center: Sub-links for Active Category */}
                    <div className="flex-1 min-w-0 pl-5 border-l border-[#202020]/10 dark:border-white/10 py-1 flex flex-col justify-between">
                      {expandedGroup && (
                        <div>
                          <Link
                            to={localePath(resolveSubMenuGroupPath(expandedGroup))}
                            onClick={closeAll}
                            className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#00552B] dark:text-[#C6A667] hover:underline mb-3"
                          >
                            <span>{lang === 'vi' ? expandedGroup.groupVi : expandedGroup.groupEn}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                          <ul className="grid grid-cols-2 gap-x-5 gap-y-1.5 text-[13px] text-[#202020]/85 dark:text-[#F1EFEA]/85">
                            {expandedGroup.items.map((sub) => (
                              <li key={sub.id} className="py-0.5">
                                {renderSubLink(sub, 'block truncate')}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Slim Bottom Action Strip */}
                      <div className="mt-5 pt-4 border-t border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-4">
                        {isShopMega ? (
                          <>
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-[#C6A667]/40 bg-[#003D25]">
                                <MediaImage
                                  imageKey="/assets/vouchers/gift-voucher-500k.jpg"
                                  alt={t('Ưu đãi ROAR Shop', 'ROAR Shop Offer')}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                                  {t('Mã ROARWELCOME10 · Giảm 10% + Freeship từ 500K', 'Code ROARWELCOME10 · 10% OFF + Freeship 500K')}
                                </p>
                                <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 truncate">
                                  {t('Áp dụng cho Cà phê, Phin giấy, Tiêu Tây Nguyên & Quà tặng', 'Valid across Roasted, Drip Bag, Pepper & Gift Collections')}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleClaimMenuVoucher('ROARWELCOME10', '/shop')}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                              >
                                <Ticket className="w-3.5 h-3.5" />
                                <span>{t('Lưu mã', 'Save Code')}</span>
                              </button>
                              <Link
                                to={localePath('/shop')}
                                onClick={closeAll}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap transition-colors"
                              >
                                <span>{t('Tất cả sản phẩm', 'All Products')}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </Link>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-[#C6A667]/40 bg-[#003D25]">
                                <MediaImage
                                  imageKey="/assets/vouchers/promo-member.jpg"
                                  alt={t('Ưu đãi ROAR Voucher', 'ROAR Member Voucher')}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                                  {t('Săn Voucher 50K & Freeship tại 53 Mini-Game ROAR', 'Win 50K Vouchers & Freeship in 53 Mini-Games')}
                                </p>
                                <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 truncate">
                                  {t('Chơi miễn phí mỗi ngày · Lưu mã dùng ngay tại giỏ hàng', 'Free daily plays · Auto-saved to your checkout bag')}
                                </p>
                              </div>
                            </div>
                            <Link
                              to={localePath('/play')}
                              onClick={closeAll}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                            >
                              <Gamepad2 className="w-3.5 h-3.5 text-[#C6A667]" />
                              <span>{t('Chơi ngay', 'Play Now')}</span>
                            </Link>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Right: Dynamic Visual Editorial Spotlight Card */}
                    <div className="w-[300px] shrink-0">
                      <Link
                        to={localePath(visualSpotlight.ctaPath)}
                        onClick={closeAll}
                        className="group relative block h-full min-h-[250px] rounded-xl overflow-hidden bg-[#002D1B] border border-[#202020]/10 dark:border-white/10"
                      >
                        <MediaImage
                          imageKey={visualSpotlight.imageKey}
                          alt={lang === 'vi' ? visualSpotlight.titleVi : visualSpotlight.titleEn}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
                        <div className="absolute inset-x-0 bottom-0 p-4 text-white space-y-1.5">
                          <p className="text-[11px] font-semibold tracking-wide text-[#F3D79B]">
                            {lang === 'vi' ? visualSpotlight.kickerVi : visualSpotlight.kickerEn}
                          </p>
                          <h3 className="text-sm font-bold leading-snug text-white">
                            {lang === 'vi' ? visualSpotlight.titleVi : visualSpotlight.titleEn}
                          </h3>
                          <p className="text-[11px] text-white/80 leading-relaxed line-clamp-2">
                            {lang === 'vi' ? visualSpotlight.descVi : visualSpotlight.descEn}
                          </p>
                          <span className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[#F3D79B] group-hover:translate-x-0.5 transition-transform">
                            <span>{lang === 'vi' ? visualSpotlight.ctaVi : visualSpotlight.ctaEn}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div className="hidden lg:block border-t border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] shadow-xl">
              <div className="max-w-[1280px] mx-auto px-6 py-6 space-y-6">
                <div
                  className={
                    showCoffeeCatalogCard || showPartnersVisualCard
                      ? 'grid grid-cols-12 gap-6 items-start'
                      : `grid ${desktopMegaGridCols} gap-8`
                  }
                >
                  {/* Navigation Link Columns */}
                  <div
                    className={
                      showCoffeeCatalogCard || showPartnersVisualCard
                        ? activeMegaGroups.length >= 4
                          ? 'col-span-9 grid grid-cols-4 gap-5'
                          : `col-span-8 grid ${activeMegaGroups.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'} gap-6`
                        : 'contents'
                    }
                  >
                    {activeMegaGroups.map((group) => {
                      const useTwoColGrid = group.items.length >= 9 && activeMegaGroups.length >= 2 && !showCoffeeCatalogCard;
                      return (
                        <div key={group.key}>
                          {(group.groupVi || group.groupEn) && (
                            <Link
                              to={localePath(resolveSubMenuGroupPath(group))}
                              onClick={closeAll}
                              className="inline-flex items-center gap-1 text-xs font-bold tracking-wide text-[#00552B] dark:text-[#C6A667] hover:underline mb-3"
                            >
                              <span>{lang === 'vi' ? group.groupVi : group.groupEn}</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          )}
                          <ul
                            className={
                              useTwoColGrid
                                ? 'grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85'
                                : 'space-y-2 text-[13px] text-[#202020]/85 dark:text-[#F1EFEA]/85'
                            }
                          >
                            {group.items.map((sub) => (
                              <li
                                key={sub.id}
                                className={
                                  useTwoColGrid && sub.highlight
                                    ? 'col-span-2 pt-1.5 border-t border-[#202020]/10 dark:border-white/10'
                                    : ''
                                }
                              >
                                {renderSubLink(sub)}
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>

                  {/* Coffee Mega Visual Showcase + Interactive Voucher Banner */}
                  {showCoffeeCatalogCard && (
                    <div
                      className={`${
                        activeMegaGroups.length >= 4 ? 'col-span-3 pl-4' : 'col-span-4 pl-5'
                      } space-y-3 border-l border-[#202020]/10 dark:border-white/10`}
                    >
                      {/* 2-Up Visual Product Spotlights */}
                      <div className="grid grid-cols-2 gap-3">
                        <Link
                          to={localePath('/signature-reserve')}
                          onClick={closeAll}
                          className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#14201A] border border-[#202020]/10 dark:border-white/10"
                        >
                          <MediaImage
                            imageKey="product_signature_reserve"
                            alt="Signature Reserve"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                          <div className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                            <p className="text-[10px] font-semibold text-[#F3D79B]">{t('Bản Giới Hạn', 'Limited')}</p>
                            <p className="text-xs font-bold leading-tight truncate">Signature Reserve</p>
                          </div>
                        </Link>
                        <Link
                          to={localePath('/coffee/ca-phe-phin-giay')}
                          onClick={closeAll}
                          className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#14201A] border border-[#202020]/10 dark:border-white/10"
                        >
                          <MediaImage
                            imageKey="drip_dam_vi_box10"
                            alt={t('Cà phê phin giấy ROAR', 'ROAR Specialty Drip Bag')}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                          <div className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                            <p className="text-[10px] font-semibold text-[#F3D79B]">{t('Pha nhanh 60s', '60s Brew')}</p>
                            <p className="text-xs font-bold leading-tight truncate">{t('Phin Giấy 3 Gu', '3-Style Drip Bag')}</p>
                          </div>
                        </Link>
                      </div>

                      {/* Mega Interactive Voucher Banner */}
                      <div className="relative rounded-xl overflow-hidden bg-gradient-to-br from-[#003D25] via-[#004E2A] to-[#0E2419] text-[#F8F5EF] border border-[#C6A667]/40 p-4">
                        <div className="flex items-start gap-3">
                          <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 border border-[#C6A667]/45 bg-black/20">
                            <MediaImage
                              imageKey="/assets/vouchers/gift-voucher-500k.jpg"
                              alt="ROAR Voucher"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-[11px] font-semibold text-[#F3D79B] flex items-center gap-1.5">
                              <Ticket className="w-3.5 h-3.5 shrink-0" />
                              <span>{t('Ưu đãi đơn đầu · Giao định kỳ -10%', 'First Order Offer · Auto-Deliver -10%')}</span>
                            </p>
                            <p className="text-sm font-bold text-white leading-snug">
                              {t('Giảm 10% + Freeship đơn từ 500K', '10% OFF + Free Shipping from 500K')}
                            </p>
                            <p className="text-[11px] text-[#F8F5EF]/75 font-mono">
                              {t('Mã:', 'Code:')} <strong className="text-[#F3D79B]">ROARWELCOME10</strong>
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-3.5">
                          <button
                            type="button"
                            onClick={() => handleClaimMenuVoucher('ROARWELCOME10', '/shop')}
                            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <span>{t('Lưu mã & Mua', 'Save & Shop')}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            to={localePath('/promotions')}
                            onClick={closeAll}
                            className="inline-flex items-center justify-center px-3 py-2 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            {t('Kho Voucher', 'All Vouchers')}
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Partners B2B Visual Showcase + Wholesale Sample Banner */}
                  {showPartnersVisualCard && (
                    <div className="col-span-4 space-y-3 pl-5 border-l border-[#202020]/10 dark:border-white/10">
                      <Link
                        to={localePath('/coffee/green-beans')}
                        onClick={closeAll}
                        className="group relative block aspect-[16/9] rounded-xl overflow-hidden bg-[#14201A] border border-[#202020]/10 dark:border-white/10"
                      >
                        <MediaImage
                          imageKey="product_green_coffee_beans"
                          alt={t('Cà phê nhân xanh B2B 27 cấu hình', '27-SKU Green Coffee Matrix')}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                          <p className="text-[11px] font-semibold text-[#F3D79B]">
                            {t('27 Cấu hình Nhân xanh · S14 / S16 / S18', '27-SKU Green Matrix · S14 / S16 / S18')}
                          </p>
                          <p className="text-sm font-bold leading-snug">
                            {t('Cung ứng Xưởng rang, HORECA & Xuất khẩu', 'Supply for Roasteries, HORECA & Export')}
                          </p>
                        </div>
                      </Link>

                      <div className="rounded-xl bg-gradient-to-br from-[#003D25] to-[#0E2419] text-[#F8F5EF] border border-[#C6A667]/40 p-4 space-y-2.5">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-[#C6A667]/40">
                            <MediaImage
                              imageKey="/assets/vouchers/promo-reserve.jpg"
                              alt={t('Ưu đãi Doanh nghiệp ROAR', 'ROAR Corporate Voucher')}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#F3D79B]">
                              {t('Bộ Mẫu Thử B2B & Báo Giá PDF', 'B2B Sample Kit & PDF Quote')}
                            </p>
                            <p className="text-[11px] text-[#F8F5EF]/80 leading-snug">
                              {t('Chiết khấu 5 bậc kg · Hỗ trợ in nhãn OEM & quà doanh nghiệp.', '5-tier kg pricing · OEM private label & corporate gifting.')}
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Link
                            to={localePath('/du-toan-quan-cafe')}
                            onClick={closeAll}
                            className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-bold whitespace-nowrap"
                          >
                            {t('Dự Toán Quán', 'Cafe Calculator')}
                          </Link>
                          <Link
                            to={localePath('/dat-nhanh')}
                            onClick={closeAll}
                            className="inline-flex items-center justify-center px-3 py-2 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            {t('Đặt Nhanh Sỉ', 'Quick Order')}
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Visual Category Strip for Coffee Mega Menu */}
                {showCoffeeCatalogCard && (
                  <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 grid grid-cols-4 gap-3">
                    {[
                      {
                        path: '/coffee/roasted',
                        imageKey: 'product_robusta_house',
                        titleVi: 'Rang Xay 8 Linh Vật',
                        titleEn: '8-Mascot Roasted',
                        subVi: '100% rang mộc cao nguyên',
                        subEn: '100% pure highland roast',
                      },
                      {
                        path: '/coffee/roasted-beans',
                        imageKey: 'product_roasting_drum_clean',
                        titleVi: 'Hạt Rang S18 · Giá Kg',
                        titleEn: 'S18 Whole Beans (Kg)',
                        subVi: '5 bậc giá sỉ cho quán & văn phòng',
                        subEn: '5-tier wholesale & office rates',
                      },
                      {
                        path: '/coffee/instant',
                        imageKey: 'instant_gold_chill',
                        titleVi: 'Hòa Tan Silver & Gold',
                        titleEn: 'Instant Silver & Gold',
                        subVi: 'Cà phê Muối & 3in1 tiện lợi',
                        subEn: 'Salted & 3-in-1 specialty sticks',
                      },
                      {
                        path: '/coffee/gift-vouchers',
                        imageKey: '/assets/vouchers/gift-voucher-1m.jpg',
                        titleVi: 'Thẻ Quà Tặng Voucher',
                        titleEn: 'ROAR Gift Vouchers',
                        subVi: '50K – 1.000K · E-Voucher tức thì',
                        subEn: '50K – 1M VND · Instant E-Voucher',
                      },
                    ].map((card) => (
                      <Link
                        key={card.path}
                        to={localePath(card.path)}
                        onClick={closeAll}
                        className="group flex items-center gap-3 p-2 rounded-xl bg-[#F8F5EF]/80 dark:bg-[#0E1512] hover:bg-[#00552B]/8 dark:hover:bg-white/8 border border-[#202020]/8 dark:border-white/10 transition-colors"
                      >
                        <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-white dark:bg-[#16221C]">
                          <MediaImage
                            imageKey={card.imageKey}
                            alt={lang === 'vi' ? card.titleVi : card.titleEn}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] truncate">
                            {lang === 'vi' ? card.titleVi : card.titleEn}
                          </p>
                          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                            {lang === 'vi' ? card.subVi : card.subEn}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </header>

      {/* Product Category Quick-Access Strip — Fixed/Pinned across all pages on both Mobile & Desktop */}
      {quickBarMenus.length > 0 && (
        <div
          className="sticky top-[calc(60px+var(--roar-safe-top,0px))] lg:top-[calc(64px+var(--roar-safe-top,0px))] z-30 bg-[#003D25] text-[#F8F5EF] border-b border-white/10 shadow-xs"
          onMouseEnter={() => setQuickbarPaused(true)}
          onMouseLeave={() => {
            quickbarDragRef.current.active = false;
            setQuickbarPaused(false);
          }}
        >
          <nav
            aria-label={t('Danh mục sản phẩm nhanh', 'Quick product categories')}
            className="relative max-w-[1280px] mx-auto py-1.5 lg:py-1 text-[11.5px] flex items-center"
          >
            {/* Personal Pinned Tools Cluster (Fixed on Left of Ruler Bar) */}
            <div className="relative z-20 flex items-center gap-1 pl-2.5 sm:pl-4 pr-2 border-r border-white/15 shrink-0 bg-[#003D25]">
              <button
                type="button"
                onClick={() => setPinBarExpanded((v) => !v)}
                aria-expanded={pinBarExpanded}
                title={t('Tiện ích đã ghim lên thanh thước', 'Your pinned quickbar tools')}
                className={`px-2 py-1 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  pinBarExpanded
                    ? 'bg-[#C6A667] text-[#111111] font-bold'
                    : 'bg-white/10 text-[#E8D5A8] hover:bg-white/18 font-semibold'
                }`}
              >
                <Pin className="w-3 h-3" />
                <span className="hidden sm:inline">{t('Ghim', 'Pinned')}</span>
                <span className="font-mono text-[10px] tabular-nums opacity-85">({pinnedQuickbarItems.length})</span>
              </button>

              {currentPinnableTool && (
                <button
                  type="button"
                  onClick={handleToggleCurrentToolPin}
                  title={
                    isCurrentToolPinned
                      ? t('Bỏ ghim trang hiện tại', 'Unpin current tool')
                      : t('Ghim trang này lên thanh thước', 'Pin this tool to quickbar')
                  }
                  className={`px-2 py-1 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isCurrentToolPinned
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/35 hover:bg-emerald-500/35 font-semibold'
                      : 'bg-white/8 text-[#F8F5EF]/85 hover:bg-white/16 border border-white/15'
                  }`}
                >
                  {isCurrentToolPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                  <span className="hidden md:inline">
                    {isCurrentToolPinned ? t('Đã ghim', 'Pinned') : t('Ghim trang này', 'Pin page')}
                  </span>
                </button>
              )}

              {/* Desktop inline top-2 pinned shortcuts */}
              <div className="hidden xl:flex items-center gap-1 pl-0.5">
                {pinnedQuickbarItems.slice(0, 2).map((pin) => {
                  const activePin = cleanPath === pin.path;
                  return (
                    <Link
                      key={`qpin-${pin.id}`}
                      to={localePath(pin.path)}
                      className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 max-w-[148px] truncate transition-colors ${
                        activePin
                          ? 'bg-[#C6A667] text-[#111111] font-bold'
                          : 'text-[#E8D5A8] hover:text-white hover:bg-white/10 font-medium'
                      }`}
                    >
                      {lang === 'vi' ? pin.labelVi : pin.labelEn}
                    </Link>
                  );
                })}
              </div>

              {/* Popover manager for all pinned tools */}
              {pinBarExpanded && (
                <div className="absolute left-2.5 sm:left-4 top-full mt-1.5 w-[290px] sm:w-[330px] rounded-xl bg-[#0B2218] border border-[#C6A667]/35 shadow-xl p-3 space-y-2 z-50 text-[#F8F5EF]">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                    <span className="text-[11px] font-bold text-[#E8D5A8] inline-flex items-center gap-1.5">
                      <Pin className="w-3 h-3" />
                      {t(`Tiện ích ghim (${pinnedQuickbarItems.length}/${MAX_HUB_PINS})`, `Pinned Tools (${pinnedQuickbarItems.length}/${MAX_HUB_PINS})`)}
                    </span>
                    <Link
                      to={localePath('/tien-ich')}
                      onClick={() => setPinBarExpanded(false)}
                      className="text-[10.5px] text-[#C6A667] hover:underline font-semibold whitespace-nowrap"
                    >
                      {t('Tất cả công cụ →', 'All tools →')}
                    </Link>
                  </div>
                  {pinnedQuickbarItems.length === 0 ? (
                    <p className="text-[11px] text-[#F8F5EF]/65 py-2">
                      {t(
                        'Chưa có công cụ nào được ghim. Mở Trung tâm Tiện ích hoặc bấm "Ghim trang này" ở bất kỳ công cụ nào.',
                        'No pinned tools yet. Open Tools Hub or click "Pin page" on any utility.'
                      )}
                    </p>
                  ) : (
                    <div className="space-y-1 max-h-[260px] overflow-y-auto">
                      {pinnedQuickbarItems.map((pin) => (
                        <div
                          key={`pop-pin-${pin.id}`}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white/8 transition-colors"
                        >
                          <Link
                            to={localePath(pin.path)}
                            onClick={() => setPinBarExpanded(false)}
                            className="min-w-0 flex-1 flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-medium text-[#F8F5EF] truncate">
                              {lang === 'vi' ? pin.labelVi : pin.labelEn}
                            </span>
                            <span className="text-[10px] text-[#E8D5A8]/70 shrink-0">
                              {lang === 'vi' ? pin.tagVi : pin.tagEn}
                            </span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => toggleHubPinById(pin.id)}
                            aria-label={t('Bỏ ghim', 'Unpin')}
                            className="p-1 rounded text-[#F8F5EF]/55 hover:text-rose-300 hover:bg-white/10 cursor-pointer shrink-0"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="relative flex-1 min-w-0 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-6 sm:w-8 z-10 bg-gradient-to-r from-[#003D25] to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-7 sm:w-10 z-10 bg-gradient-to-l from-[#003D25] to-transparent"
              />
            <div
              ref={quickbarScrollRef}
              onMouseDown={(e) => {
                const el = quickbarScrollRef.current;
                if (!el) return;
                quickbarDragRef.current = {
                  active: true,
                  startX: e.clientX,
                  startScrollLeft: el.scrollLeft,
                  moved: false,
                };
                setQuickbarPaused(true);
              }}
              onMouseMove={(e) => {
                const el = quickbarScrollRef.current;
                const drag = quickbarDragRef.current;
                if (!el || !drag.active) return;
                const delta = e.clientX - drag.startX;
                if (Math.abs(delta) > 5) drag.moved = true;
                if (drag.moved) {
                  e.preventDefault();
                  let next = drag.startScrollLeft - delta;
                  const half = el.scrollWidth / 2;
                  if (half > 0) {
                    if (next < 0) next += half;
                    if (next >= half) next -= half;
                  }
                  el.scrollLeft = next;
                }
              }}
              onMouseUp={() => {
                quickbarDragRef.current.active = false;
              }}
              onClickCapture={(e) => {
                if (quickbarDragRef.current.moved) {
                  e.preventDefault();
                  e.stopPropagation();
                  quickbarDragRef.current.moved = false;
                }
              }}
              onWheel={(e) => {
                const el = quickbarScrollRef.current;
                if (!el) return;
                const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
                if (delta !== 0) {
                  e.preventDefault();
                  let next = el.scrollLeft + delta;
                  const half = el.scrollWidth / 2;
                  if (half > 0) {
                    if (next < 0) next += half;
                    if (next >= half) next -= half;
                  }
                  el.scrollLeft = next;
                  setQuickbarPaused(true);
                  if (quickbarResumeTimerRef.current !== null) {
                    window.clearTimeout(quickbarResumeTimerRef.current);
                  }
                  quickbarResumeTimerRef.current = window.setTimeout(() => setQuickbarPaused(false), 1800);
                }
              }}
              onTouchStart={() => {
                setQuickbarPaused(true);
                if (quickbarResumeTimerRef.current !== null) {
                  window.clearTimeout(quickbarResumeTimerRef.current);
                }
              }}
              onTouchEnd={() => {
                quickbarResumeTimerRef.current = window.setTimeout(() => setQuickbarPaused(false), 1800);
              }}
              onTouchCancel={() => setQuickbarPaused(false)}
              className="flex items-center overflow-x-auto no-scrollbar select-none cursor-grab active:cursor-grabbing px-3"
              style={{ scrollbarWidth: 'none' }}
            >
              {[0, 1].map((loopIdx) => (
                <div
                  key={loopIdx}
                  aria-hidden={loopIdx === 1 ? true : undefined}
                  className="flex items-center gap-1.5 sm:gap-2 pr-1.5 sm:pr-2 shrink-0"
                >
                  {quickBarMenus.map((cat) => {
                    const active =
                      cleanPath === cat.path ||
                      (cat.path === '/coffee/green-coffee' && cleanPath === '/shop' && search.includes('category=green_bean')) ||
                      (cat.path === '/coffee/ca-phe-phin-giay' && cleanPath === '/shop' && (search.includes('category=drip_bag') || search.includes('category=ca-phe-phin-giay'))) ||
                      (cat.path === '/shop' && cleanPath === '/shop' && !search.includes('category='));
                    const cls = `px-3 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#C6A667] text-[#111111] font-bold'
                        : 'text-[#F8F5EF]/85 hover:text-white hover:bg-white/10 font-medium'
                    }`;
                    return (
                      <React.Fragment key={`${loopIdx}-${cat.id}`}>
                        {renderNavLink(cat, cls, undefined, loopIdx === 1 ? -1 : undefined)}
                      </React.Fragment>
                    );
                  })}
                </div>
              ))}
            </div>
            </div>
          </nav>
        </div>
      )}

      {/* Mobile Slide-in Navigation Drawer (Synchronized with Admin CMS Level-1 & Level-2 Menus) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/55" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-[86%] max-w-[340px] bg-[#F8F5EF] dark:bg-[#0E1512] h-full flex flex-col shadow-2xl overflow-y-auto pb-safe">
            <div className="sticky top-0 z-10 pt-safe bg-[#F8F5EF]/95 dark:bg-[#0E1512]/95 backdrop-blur-md border-b border-[#202020]/10 dark:border-white/10 shrink-0">
              <div className="flex items-center justify-between px-4 h-[68px]">
                <a
                  href={localePath('/')}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    closeAll();
                    void hardRefreshToHome(localePath('/'));
                  }}
                  aria-label="ROAR COFFEE®"
                  className="inline-flex items-center cursor-pointer"
                >
                  <AdaptiveLogo variant="horizontal" surface={theme === 'dark' ? 'dark' : 'light'} darkTone="gold" size="xs" />
                </a>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="w-10 h-10 flex items-center justify-center text-[#202020] dark:text-[#F1EFEA] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSearchSubmit} className="p-4 border-b border-[#202020]/10 dark:border-white/10 flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('Tìm sản phẩm, SKU...', 'Search coffee, SKU...')}
                className="flex-1 bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
              />
              <button type="submit" aria-label={t('Tìm kiếm', 'Search')} className="px-3 py-2 bg-[#00552B] text-white rounded text-xs font-medium cursor-pointer">
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setScannerOpen(true);
                }}
                aria-label={t('Quét mã QR / bao bì', 'Scan QR / bag barcode')}
                title={t('Quét mã bao bì', 'Scan bag barcode')}
                className="px-2.5 py-2 border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#C6A667] rounded text-xs font-medium cursor-pointer"
              >
                <ScanBarcode className="w-4 h-4" />
              </button>
            </form>

            {/* Mobile Drawer Visual Voucher Mega Banner */}
            <div className="px-4 pt-3 pb-1">
              <div className="rounded-xl bg-gradient-to-r from-[#003D25] via-[#00552B] to-[#0E2419] text-[#F8F5EF] border border-[#C6A667]/40 p-3 flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-[#C6A667]/45">
                  <MediaImage
                    imageKey="/assets/vouchers/gift-voucher-500k.jpg"
                    alt="ROAR Voucher"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-[#F3D79B] truncate">
                    {t('Mã ROARWELCOME10 · Giảm 10%', 'Code ROARWELCOME10 · 10% OFF')}
                  </p>
                  <p className="text-[10px] text-white/80 truncate">
                    {t(`Freeship từ 500K · Quà ${TOTAL_GAMES_COUNT} Game`, `Free shipping 500K · ${TOTAL_GAMES_COUNT} Game Rewards`)}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <button
                      type="button"
                      onClick={() => handleClaimMenuVoucher('ROARWELCOME10', '/shop')}
                      className="px-2.5 py-1 rounded bg-[#C6A667] text-[#111111] text-[10px] font-bold cursor-pointer"
                    >
                      {t('Lưu & Mua', 'Save & Shop')}
                    </button>
                    <Link
                      to={localePath('/coffee/gift-vouchers')}
                      onClick={closeAll}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#F3D79B] hover:underline"
                    >
                      <Gift className="w-3 h-3" />
                      <span>{t('Gift Voucher', 'Gift Card')}</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            <nav className="flex-1 px-4 py-3 space-y-1 text-sm font-medium text-[#202020] dark:text-[#F1EFEA]">
              {headerMenus.map((item) => {
                const visibleChildren = (item.children || []).filter((c) => c.visible !== false);
                const label = lang === 'vi' ? item.labelVi : item.labelEn;

                if (visibleChildren.length === 0) {
                  return (
                    <React.Fragment key={item.id}>
                      {renderNavLink(item, 'block py-3 border-b border-[#202020]/8 dark:border-white/10')}
                    </React.Fragment>
                  );
                }

                const groups = groupSubMenuItems(visibleChildren);
                const expanded = drawerExpanded === item.id;

                return (
                  <div key={item.id} className="border-b border-[#202020]/8 dark:border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={localePath(resolveTopMenuPath(item))}
                        onClick={closeAll}
                        className="flex-1 py-3 hover:text-[#00552B] dark:hover:text-[#C6A667] transition-colors"
                      >
                        {label}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDrawerExpanded(expanded ? null : item.id)}
                        aria-label={t(`Mở danh mục con ${label}`, `Toggle ${label} submenu`)}
                        aria-expanded={expanded}
                        className="p-2.5 -mr-1.5 text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                      >
                        <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                    {expanded && (
                      <div className="pb-3 pl-2 space-y-2 text-[13px] font-normal text-[#202020]/80 dark:text-[#F1EFEA]/80">
                        {groups.map((grp) => {
                          const useNestedAccordion = item.id === 'm-discover' || (groups.length >= 3 && visibleChildren.length >= 12);
                          const subKey = `${item.id}:${grp.key}`;
                          const isSubOpen = !useNestedAccordion || drawerSubExpanded === subKey;
                          const grpTarget = resolveSubMenuGroupPath(grp);
                          return (
                            <div key={grp.key} className="space-y-1">
                              {groups.length > 1 && (grp.groupVi || grp.groupEn) && (
                                useNestedAccordion ? (
                                  <div className="w-full rounded-lg bg-white/70 dark:bg-white/[0.04] flex items-center justify-between gap-1 text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                                    <Link
                                      to={localePath(grpTarget)}
                                      onClick={closeAll}
                                      className="flex-1 py-2 pl-2.5 pr-1 hover:underline truncate"
                                    >
                                      {lang === 'vi' ? grp.groupVi : grp.groupEn}
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => setDrawerSubExpanded((prev) => (prev === subKey ? null : subKey))}
                                      aria-label={t(`Mở mục con ${grp.groupVi}`, `Toggle ${grp.groupEn}`)}
                                      className="py-2 pr-2.5 pl-2 inline-flex items-center gap-1 text-[10px] opacity-80 hover:opacity-100 cursor-pointer shrink-0"
                                    >
                                      <span className="font-mono">{grp.items.length}</span>
                                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isSubOpen ? 'rotate-180' : ''}`} />
                                    </button>
                                  </div>
                                ) : (
                                  <Link
                                    to={localePath(grpTarget)}
                                    onClick={closeAll}
                                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] hover:underline pt-1"
                                  >
                                    <span>{lang === 'vi' ? grp.groupVi : grp.groupEn}</span>
                                    <ArrowRight className="w-3 h-3" />
                                  </Link>
                                )
                              )}
                              {isSubOpen && (
                                <div className="space-y-1.5 pl-1.5 ml-1 border-l border-[#00552B]/20 dark:border-[#C6A667]/25 py-1">
                                  {grp.items.map((sub) => (
                                    <div key={sub.id} className="pl-2 py-0.5">
                                      {renderSubLink(sub, 'block')}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="p-4 border-t border-[#202020]/10 dark:border-white/10 space-y-3 bg-white dark:bg-[#16221C]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 shrink-0">{t('Giao diện', 'Theme')}</span>
                <div className="flex gap-1">
                  {([
                    { mode: 'system' as const, vi: 'Hệ thống', en: 'Auto', Icon: Monitor },
                    { mode: 'light' as const, vi: 'Sáng', en: 'Light', Icon: Sun },
                    { mode: 'dark' as const, vi: 'Tối', en: 'Dark', Icon: Moon },
                  ]).map(({ mode, vi, en, Icon }) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setThemeMode(mode)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded font-medium cursor-pointer transition-colors ${
                        themeMode === mode
                          ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/10 dark:border-white/10'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{t(vi, en)}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Ngôn ngữ', 'Language')}</span>
                <button
                  type="button"
                  onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
                  className="px-3 py-1 text-xs rounded font-semibold cursor-pointer bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]"
                >
                  {lang === 'vi' ? 'EN · English' : 'VI · Tiếng Việt'}
                </button>
              </div>

              <Link
                to={localePath('/account')}
                onClick={closeAll}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-[#00552B] text-white rounded text-sm font-medium"
              >
                <User className="w-4 h-4" />
                <span>{user ? user.fullName : t('Đăng nhập / Thành viên', 'Member Sign In')}</span>
              </Link>

              <PWAInstallButton variant="drawer" />

              {/* Mobile Social Media Channels */}
              {(() => {
                const safeUrl = (raw: string | undefined, fallback: string) => {
                  const v = String(raw || '').trim();
                  return /^https?:\/\//i.test(v) ? v : fallback;
                };
                const zaloDigits = String(settings.zalo_phone || settings.hotline || '0904313192').replace(/\D/g, '') || '0904313192';
                const mobileSocials = [
                  { key: 'facebook', label: 'FB', enabled: settings.social_facebook_enabled !== '0', href: safeUrl(settings.facebook_url, 'https://www.facebook.com/RoArCoffee.vn') },
                  { key: 'instagram', label: 'IG', enabled: settings.social_instagram_enabled !== '0', href: safeUrl(settings.instagram_url, 'https://www.instagram.com/roarcoffee.vn') },
                  { key: 'tiktok', label: 'TikTok', enabled: settings.social_tiktok_enabled !== '0', href: safeUrl(settings.tiktok_url, 'https://www.tiktok.com/@roarcoffee.vn') },
                  { key: 'youtube', label: 'YT', enabled: settings.social_youtube_enabled !== '0', href: safeUrl(settings.youtube_url, 'https://www.youtube.com/@RoArCoffeeShorts') },
                  { key: 'zalo', label: 'Zalo', enabled: settings.social_zalo_enabled !== '0', href: safeUrl(settings.zalo_url, `https://zalo.me/${zaloDigits}`) },
                ].filter((s) => s.enabled);
                if (mobileSocials.length === 0) return null;
                return (
                  <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 space-y-1.5">
                    <span className="block text-[11px] font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      {t('Kết nối mạng xã hội ROAR', 'Follow ROAR Social')}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {mobileSocials.map((s) => (
                        <a
                          key={s.key}
                          href={s.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg border border-[#202020]/12 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
                        >
                          {s.label}
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center justify-between text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 pt-1">
                <a
                  href={`mailto:${settings.contact_email || 'hello@roarcoffee.vn'}`}
                  className="flex items-center gap-1"
                >
                  <Mail className="w-3.5 h-3.5" /> {settings.contact_email || 'hello@roarcoffee.vn'}
                </a>
                <Link to={localePath('/contact')} onClick={closeAll} className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" /> {t('Hỗ trợ', 'Support')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

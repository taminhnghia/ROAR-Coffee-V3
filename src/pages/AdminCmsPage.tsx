import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { lazyNamedWithRetry } from '../lib/lazyWithRetry';
import { getProductCategoryLabel, productHasCategory, resolveProductCategories } from '../lib/productCategories';
import { parsePackaging3DConfig } from '../lib/packaging3dConfig';
import { downloadSitemapExcel, ROAR_SITEMAP_ROUTES } from '../lib/sitemapRoutesCatalog';
import type { PrintableOrder } from '../components/admin/AdminOrderReceiptModal';
import { AdminExecutiveMorningBrief } from '../components/admin/AdminExecutiveMorningBrief';
import { OperatingModeBadge } from '../components/OperatingModeBadge';
const UnifiedOperationsPanel = lazyNamedWithRetry(() => import('../components/UnifiedOperationsPanel'), 'UnifiedOperationsPanel');
import {
  publishErpRealtimeLocalEvent,
  subscribeErpRealtime,
} from '../nexo-erp/utils/erpRealtimeClient';
import {
  Archive,
  Bell,
  Boxes,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Coffee,
  Compass,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileEdit,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Gamepad2,
  Gift,
  Globe,
  HeartHandshake,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Package,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Store,
  Sun,
  Tag,
  Trash2,
  TrendingUp,
  Truck,
  Tv,
  Upload,
  Users,
  Webhook,
  X,
  XCircle,
} from 'lucide-react';
import { AdaptiveLogo } from '../components/AdaptiveLogo';
import { VndInput } from '../components/VndInput';
import { useI18n } from '../i18n/I18nContext';
import { useStore, type CmsPageData } from '../context/StoreContext';
import { normalizeMembershipTierName } from '../lib/membershipTiers';
import { resolveMediaUrl } from '../lib/media';
import {
  localizeB2BType,
  localizeCoffeeType,
  localizeOrderStatus,
  localizePaymentStatus,
  localizeVariantLabel,
} from '../lib/i18nHelpers';
import { getRolePreset, hasAdminPermission, type AdminPermission } from '../lib/rbac';
import { DEFAULT_SHIPPING_RULES, parseShippingRules, type ShippingRuleTier } from '../lib/pricing';
import type { MediaAssetRecord } from '../components/admin/MediaPickerModal';
import {
  AdminCatalogExportModal,
  triggerCatalogFileDownload,
} from '../components/admin/AdminCatalogExportModal';
import { normalizeCatalogSkuAndBarcodes } from '../lib/catalogSkuBarcode';
import type { JournalAdminArticle } from '../components/admin/JournalManagerSection';
import type { AdminTeamMember, NonAdminCandidate } from '../components/admin/TeamRbacSection';
import { TOTAL_GAMES_COUNT } from '../lib/gamesCatalog';
import type { ResetPasswordTarget } from '../components/admin/ResetPasswordModal';
import { AdminOverviewDashboard } from '../components/admin/AdminOverviewDashboard';
import { AdminDistributorsManager, isDistributorInquiry } from '../components/admin/AdminDistributorsManager';
import { loginWithBiometricPasskey } from '../lib/webauthn';
import {
  getFirebaseAuth,
  isFirebaseAdminUser,
  signInWithGoogleSmart,
  subscribeFirebaseAuth,
} from '../lib/firebaseClient';
import { syncAllOldCloudDataIntoLocalServer } from '../lib/productionVaultCloud';
import type { SocialFlowLaunchPreset } from '../components/admin/SocialFlowHubPanel';
import type { SocialFlowOverviewPayload } from '../lib/socialflowShared';

const AdminWalletPointsPanel = lazyNamedWithRetry(() => import('../components/AdminWalletPointsPanel'), 'AdminWalletPointsPanel');
const AdminProductionVaultPanel = lazyNamedWithRetry(() => import('../components/admin/AdminProductionVaultPanel'), 'AdminProductionVaultPanel');
const AdminProductionReadinessPanel = lazyNamedWithRetry(() => import('../components/admin/AdminProductionReadinessPanel'), 'AdminProductionReadinessPanel');
const AdminOrderReceiptModal = lazyNamedWithRetry(() => import('../components/admin/AdminOrderReceiptModal'), 'AdminOrderReceiptModal');
const AdminBulkOrderBar = lazyNamedWithRetry(() => import('../components/admin/AdminBulkOrderBar'), 'AdminBulkOrderBar');
const AdminPromoImpactSimulator = lazyNamedWithRetry(() => import('../components/admin/AdminPromoImpactSimulator'), 'AdminPromoImpactSimulator');
const AdminB2bQuoteBuilderPanel = lazyNamedWithRetry(() => import('../components/admin/AdminB2bQuoteBuilderPanel'), 'AdminB2bQuoteBuilderPanel');
const AdminCustomerRfmPanel = lazyNamedWithRetry(() => import('../components/admin/AdminCustomerRfmPanel'), 'AdminCustomerRfmPanel');
const AdminCatalogHealthAudit = lazyNamedWithRetry(() => import('../components/admin/AdminCatalogHealthAudit'), 'AdminCatalogHealthAudit');
const MediaLibrarySection = lazyNamedWithRetry(() => import('../components/admin/MediaLibrarySection'), 'MediaLibrarySection');
const MediaPickerModal = lazyNamedWithRetry(() => import('../components/admin/MediaPickerModal'), 'MediaPickerModal');
const ProductEditorModal = lazyNamedWithRetry(() => import('../components/admin/ProductEditorModal'), 'ProductEditorModal');
const JournalManagerSection = lazyNamedWithRetry(() => import('../components/admin/JournalManagerSection'), 'JournalManagerSection');
const PagesManagerSection = lazyNamedWithRetry(() => import('../components/admin/PagesManagerSection'), 'PagesManagerSection');
const TeamRbacSection = lazyNamedWithRetry(() => import('../components/admin/TeamRbacSection'), 'TeamRbacSection');
const AdminMenuCategoryManager = lazyNamedWithRetry(() => import('../components/admin/AdminMenuCategoryManager'), 'AdminMenuCategoryManager');
const AdminCustomerExportPanel = lazyNamedWithRetry(() => import('../components/admin/AdminCustomerExportPanel'), 'AdminCustomerExportPanel');
const AdminHeroBannerManager = lazyNamedWithRetry(() => import('../components/admin/AdminHeroBannerManager'), 'AdminHeroBannerManager');
const AdminGamesManager = lazyNamedWithRetry(() => import('../components/admin/AdminGamesManager'), 'AdminGamesManager');
const AdminCombosManager = lazyNamedWithRetry(() => import('../components/admin/AdminCombosManager'), 'AdminCombosManager');
const AdminSlashAuctionManager = lazyNamedWithRetry(() => import('../components/admin/AdminSlashAuctionManager'), 'AdminSlashAuctionManager');
const AdminNotificationsCenter = lazyNamedWithRetry(() => import('../components/admin/AdminNotificationsCenter'), 'AdminNotificationsCenter');
const AdminInventoryManager = lazyNamedWithRetry(() => import('../components/admin/AdminInventoryManager'), 'AdminInventoryManager');
const AdminCrmAutomationManager = lazyNamedWithRetry(() => import('../components/admin/AdminCrmAutomationManager'), 'AdminCrmAutomationManager');
const AdminGrowthToolsManager = lazyNamedWithRetry(() => import('../components/admin/AdminGrowthToolsManager'), 'AdminGrowthToolsManager');
const ResetPasswordModal = lazyNamedWithRetry(() => import('../components/admin/ResetPasswordModal'), 'ResetPasswordModal');
const AdminMemberVaultDrawer = lazyNamedWithRetry(() => import('../components/admin/AdminMemberVaultDrawer'), 'AdminMemberVaultDrawer');
const AdminGlobalMemberVaultPanel = lazyNamedWithRetry(() => import('../components/admin/AdminMemberVaultDrawer'), 'AdminGlobalMemberVaultPanel');
const AdminNpsDashboard = lazyNamedWithRetry(() => import('../components/admin/AdminNpsDashboard'), 'AdminNpsDashboard');
const AdminSuppliersPoManager = lazyNamedWithRetry(() => import('../components/admin/AdminSuppliersPoManager'), 'AdminSuppliersPoManager');
const AdminBatchLabelPrinter = lazyNamedWithRetry(() => import('../components/admin/AdminBatchLabelPrinter'), 'AdminBatchLabelPrinter');
const AdminRoasteryPnlForecast = lazyNamedWithRetry(() => import('../components/admin/AdminRoasteryPnlForecast'), 'AdminRoasteryPnlForecast');
const AdminAuditLogPanel = lazyNamedWithRetry(() => import('../components/admin/AdminAuditLogPanel'), 'AdminAuditLogPanel');
const AdminRmaBookingsManager = lazyNamedWithRetry(() => import('../components/admin/AdminRmaBookingsManager'), 'AdminRmaBookingsManager');
const DigitalCoaCenter = lazyNamedWithRetry(() => import('../components/DigitalCoaCenter'), 'DigitalCoaCenter');
const B2BCreditVatPortal = lazyNamedWithRetry(() => import('../components/B2BCreditVatPortal'), 'B2BCreditVatPortal');
const ScaCuppingRoastLab = lazyNamedWithRetry(() => import('../components/ScaCuppingRoastLab'), 'ScaCuppingRoastLab');
const AdminFefoWarehouseBoard = lazyNamedWithRetry(() => import('../components/admin/AdminFefoWarehouseBoard'), 'AdminFefoWarehouseBoard');
const B2BSampleKitHub = lazyNamedWithRetry(() => import('../components/B2BSampleKitHub'), 'B2BSampleKitHub');
const B2BSupplyContractHub = lazyNamedWithRetry(() => import('../components/B2BSupplyContractHub'), 'B2BSupplyContractHub');
const DeliveryPodDispatchHub = lazyNamedWithRetry(() => import('../components/DeliveryPodDispatchHub'), 'DeliveryPodDispatchHub');
const PartnerMediaKitVault = lazyNamedWithRetry(() => import('../components/PartnerMediaKitVault'), 'PartnerMediaKitVault');
const EsgImpactCertificateHub = lazyNamedWithRetry(() => import('../components/EsgImpactCertificateHub'), 'EsgImpactCertificateHub');
const ShortUrlTool = lazyNamedWithRetry(() => import('../components/ShortUrlTool'), 'ShortUrlTool');
const RoarCubeAdminPanel = lazyNamedWithRetry(() => import('../components/roarcube/RoarCubeAdminPanel'), 'RoarCubeAdminPanel');
const AdminCommandPaletteModal = lazyNamedWithRetry(() => import('../components/admin/SocialFlowCommandAndWarRoom'), 'AdminCommandPaletteModal');
const SocialFlowWarRoomTvModal = lazyNamedWithRetry(() => import('../components/admin/SocialFlowCommandAndWarRoom'), 'SocialFlowWarRoomTvModal');

const AdminMiniPosPanel = lazyNamedWithRetry(() => import('../components/admin/AdminMiniPosPanel'), 'AdminMiniPosPanel');
const AdminOpsAutomationPanel = lazyNamedWithRetry(() => import('../components/admin/AdminOpsAutomationPanel'), 'AdminOpsAutomationPanel');
const RealtimeOpsDashboard = lazyNamedWithRetry(() => import('../components/admin/RealtimeOpsDashboard'), 'RealtimeOpsDashboard');
const AdminRoarGiftCenter = lazyNamedWithRetry(() => import('../components/admin/AdminRoarGiftCenter'), 'AdminRoarGiftCenter');
const SocialFlowHubPanel = lazyNamedWithRetry(() => import('../components/admin/SocialFlowHubPanel'), 'SocialFlowHubPanel');
const AdminCardsFarmPanel = lazyNamedWithRetry(() => import('../components/admin/AdminCardsFarmPanel'), 'AdminCardsFarmPanel');
const AdminSeoTrackingPanel = lazyNamedWithRetry(() => import('../components/admin/AdminSeoTrackingPanel'), 'AdminSeoTrackingPanel');
const AdminRecoveryAutomationPanel = lazyNamedWithRetry(() => import('../components/admin/AdminRecoveryAutomationPanel'), 'AdminRecoveryAutomationPanel');
const AdminLogisticsZnsPanel = lazyNamedWithRetry(() => import('../components/admin/AdminLogisticsZnsPanel'), 'AdminLogisticsZnsPanel');
const AdminChainOpsPanel = lazyNamedWithRetry(() => import('../components/admin/AdminChainOpsPanel'), 'AdminChainOpsPanel');
const AdminLiveInboxPanel = React.lazy(() => import('../components/admin/AdminLiveInboxPanel'));

type CmsSection = AdminPermission | 'ops_center' | 'mini_pos' | 'ops_automation' | 'recovery_hub' | 'logistics_zns' | 'chain_ops' | 'distributors' | 'menus' | 'hero' | 'games' | 'roar_cube' | 'roar_gift' | 'socialflow' | 'combos' | 'notifications' | 'inventory' | 'crm' | 'live_inbox' | 'growth' | 'nps' | 'suppliers_po' | 'short_links' | 'batch_labels' | 'roastery_pnl' | 'audit_log' | 'rma_support' | 'b2b_credit' | 'coa_center' | 'roast_qc' | 'fefo_board' | 'sample_pipeline' | 'supply_contracts' | 'delivery_pod' | 'partner_kit' | 'esg_impact' | 'cards_farm' | 'seo_tracking';

const CATEGORY_LABELS_VI: Record<string, string> = {
  roasted: 'Cà phê Rang xay',
  roasted_beans: 'Cà phê Hạt rang',
  drip_bag: 'Cà phê phin giấy',
  instant: 'Cà phê Hòa tan',
  nuts_snacks_cacao: 'Hạt, Đồ ăn nhẹ & Cacao',
  pepper: 'Tiêu Tây Nguyên',
  green_bean: 'Nhân xanh B2B',
  gift_voucher: 'Gift Voucher & Quà tặng',
};

const PRODUCT_STATUS_VI: Record<string, string> = {
  active: 'Đang bán',
  configurable_on_request: 'Đặt theo cấu hình',
  out_of_stock: 'Tạm hết hàng',
  draft: 'Bản nháp / Lưu trữ',
};

const B2B_STATUS_VI: Record<string, string> = {
  new: 'Mới tiếp nhận',
  reviewing: 'Đang thẩm định',
  quoted: 'Đã gửi báo giá',
  closed: 'Đã hoàn tất',
};

const ORDER_STATUS_LIST = ['Pending', 'Confirmed', 'Processing', 'Shipping', 'Completed', 'Cancelled', 'Returned'];
const PAYMENT_STATUS_LIST = ['awaiting_payment', 'pending_verification', 'paid', 'refunded'];

export const AdminCmsPage: React.FC = () => {
  const { lang, setLang, t } = useI18n();
  const {
    user,
    setAuthSession,
    clearAuthSession,
    apiFetch,
    personalities,
    origins,
    refreshBootstrap,
    showToast,
    vcbRate,
    vcbRateInfo,
    refreshVcbRate,
    theme,
    setTheme,
  } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const requestedSectionParam = searchParams.get('section') as CmsSection | null;
  const requestedPageSlug = searchParams.get('page');
  const [section, setSection] = useState<CmsSection>(requestedSectionParam || 'overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('roar_admin_sidebar_hidden') !== '1';
    } catch {
      return true;
    }
  });
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [expandedGroupKey, setExpandedGroupKey] = useState<string | null>(null);
  const [expandAllGroups, setExpandAllGroups] = useState(false);

  // Core Admin Datasets
  const [overview, setOverview] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [articles, setArticles] = useState<JournalAdminArticle[]>([]);
  const [cmsPagesList, setCmsPagesList] = useState<CmsPageData[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAssetRecord[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState<'all' | 'with_orders' | 'members' | 'b2b'>('all');
  const [loyaltySettings, setLoyaltySettings] = useState<any>(null);
  const [promotions, setPromotions] = useState<any[]>([]);
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [newsletterSubscribers, setNewsletterSubscribers] = useState<any[]>([]);
  const [b2bSubTab, setB2bSubTab] = useState<'inquiries' | 'newsletter' | 'quote_builder'>('inquiries');
  const [siteSettings, setSiteSettings] = useState<Record<string, string>>({});
  const [shippingRules, setShippingRules] = useState<ShippingRuleTier[]>(DEFAULT_SHIPPING_RULES);
  const [teamAdmins, setTeamAdmins] = useState<AdminTeamMember[]>([]);
  const [teamNonAdmins, setTeamNonAdmins] = useState<NonAdminCandidate[]>([]);
  const [teamAuditLogs, setTeamAuditLogs] = useState<any[]>([]);

  // Products filters & modals
  const [prodCatFilter, setProdCatFilter] = useState<'all' | 'roasted' | 'roasted_beans' | 'drip_bag' | 'instant' | 'nuts_snacks_cacao' | 'pepper' | 'green_bean' | 'gift_voucher'>('all');
  const [prodSearch, setProdSearch] = useState('');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<number | null>(null);
  const [archiveOfferProdId, setArchiveOfferProdId] = useState<number | null>(null);
  const [selectedExportProductIds, setSelectedExportProductIds] = useState<Set<number>>(() => new Set());
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [quickExportingSelected, setQuickExportingSelected] = useState(false);

  // Orders UI states (Shopee Seller Center)
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState('all');
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<number>>(() => new Set());
  const [trackingDrafts, setTrackingDrafts] = useState<Record<number, string>>({});
  const [resolvingOrder, setResolvingOrder] = useState<any | null>(null);
  const [printingOrder, setPrintingOrder] = useState<PrintableOrder | null>(null);
  const [resStatus, setResStatus] = useState('Pending');
  const [resPayment, setResPayment] = useState('awaiting_payment');
  const [resCarrier, setResCarrier] = useState('Giao Hàng Nhanh (GHN)');
  const [resTracking, setResTracking] = useState('');
  const [resNote, setResNote] = useState('');
  const [savingOrderResolution, setSavingOrderResolution] = useState(false);

  // Customer Notification Modal states
  const [notifyModalTarget, setNotifyModalTarget] = useState<{ id: number | 'all'; name: string; email?: string } | null>(null);
  const [notifyTitleVi, setNotifyTitleVi] = useState('');
  const [notifyTitleEn, setNotifyTitleEn] = useState('');
  const [notifyMessageVi, setNotifyMessageVi] = useState('');
  const [notifyMessageEn, setNotifyMessageEn] = useState('');
  const [notifyCategory, setNotifyCategory] = useState<'promo' | 'loyalty' | 'order' | 'system'>('promo');
  const [cloudAdminConnected, setCloudAdminConnected] = useState<boolean>(() =>
    isFirebaseAdminUser(getFirebaseAuth().currentUser)
  );
  const [syncingCloudAuth, setSyncingCloudAuth] = useState(false);

  // SocialFlow Deep App-Wide States (War Room TV, Command Palette Ctrl+K, Quick-Promote Presets)
  const [warRoomOpen, setWarRoomOpen] = useState(false);
  const [unifiedOpsOpen, setUnifiedOpsOpen] = useState(false);
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const [opsAlertsOpen, setOpsAlertsOpen] = useState(false);
  const [socialFlowSnapshot, setSocialFlowSnapshot] = useState<SocialFlowOverviewPayload | null>(null);
  const [socialFlowLaunchPreset, setSocialFlowLaunchPreset] = useState<SocialFlowLaunchPreset | null>(null);

  const launchSocialFlow = (opts: Omit<SocialFlowLaunchPreset, 'nonce'>) => {
    setSocialFlowLaunchPreset({ ...opts, nonce: Date.now() });
    setSection('socialflow');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    return subscribeFirebaseAuth((fbUser) => {
      const ok = isFirebaseAdminUser(fbUser);
      setCloudAdminConnected(ok);
    });
  }, []);

  // Automatically restore & non-destructively merge existing production Cloud data
  // from roarcoffee.vn@gmail.com once per session when Admin is authenticated.
  useEffect(() => {
    if (!cloudAdminConnected || user?.role !== 'admin') return;
    const sessionKey = 'roar_prod_cloud_hydrated_v1';
    try {
      if (window.sessionStorage.getItem(sessionKey) === '1') return;
      window.sessionStorage.setItem(sessionKey, '1');
    } catch {
      // ignore storage access issues
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await syncAllOldCloudDataIntoLocalServer(apiFetch);
        if (cancelled || !res.ok) return;
        const s = res.stats;
        const totalMerged =
          s.usersInserted +
          s.ordersMerged +
          s.walletTransactionsMerged +
          s.walletTopupRequestsMerged +
          s.pointsEntriesMerged +
          s.gameProgressMerged +
          s.otherRecordsMerged;
        await loadAll();
        if (totalMerged > 0) {
          showToast(
            t(
              `Đã tự động gộp an toàn dữ liệu cũ từ Cloud (roarcoffee.vn@gmail.com): +${s.usersInserted} TV, +${s.ordersMerged} đơn, +${s.walletTransactionsMerged + s.walletTopupRequestsMerged} ví, +${s.gameProgressMerged} tiến độ game.`,
              `Auto-merged existing Cloud data (roarcoffee.vn@gmail.com): +${s.usersInserted} members, +${s.ordersMerged} orders, +${s.gameProgressMerged} game saves.`
            )
          );
        }
      } catch {
        // non-blocking best-effort background sync
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cloudAdminConnected, user?.role]);

  const handleConnectGoogleAdminCloud = async (alsoLoginCms = false) => {
    setSyncingCloudAuth(true);
    setLoginError('');
    try {
      const res = await signInWithGoogleSmart();
      if (res.redirected) return;
      if (!res.user) {
        if (res.error) showToast(res.error);
        return;
      }
      if (!isFirebaseAdminUser(res.user)) {
        const msg = t(
          `Tài khoản Google ${res.user.email || ''} chưa nằm trong danh sách Admin Cloud (roarcoffee.vn@gmail.com hoặc taminhnghia.com@gmail.com).`,
          `Google account ${res.user.email || ''} is not authorized as a Cloud Admin (roarcoffee.vn@gmail.com or taminhnghia.com@gmail.com).`
        );
        setLoginError(msg);
        showToast(msg);
        return;
      }
      setCloudAdminConnected(true);
      if (alsoLoginCms) {
        const firebaseIdToken = await res.user.getIdToken().catch(() => '');
        const loginRes = await apiFetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: res.user.email || 'roarcoffee.vn@gmail.com',
            googleVerified: true,
            firebaseIdToken,
            firebaseUid: res.user.uid,
            displayName: res.user.displayName || 'ROAR Cloud Admin',
          }),
        });
        if (loginRes.ok) {
          const data = await loginRes.json();
          if (data?.user && data?.token) {
            setAuthSession(data.user, data.token);
          }
        }
      }
      showToast(
        t(
          'Đã kết nối Google Cloud Admin — đang tự động gộp an toàn dữ liệu cũ từ Cloud (roarcoffee.vn@gmail.com)...',
          'Connected Google Cloud Admin — automatically merging existing Cloud data...'
        )
      );
      try {
        window.sessionStorage.setItem('roar_prod_cloud_hydrated_v1', '1');
      } catch {
        // ignore
      }
      const syncRes = await syncAllOldCloudDataIntoLocalServer(apiFetch);
      await loadAll();
      if (syncRes.ok) {
        const s = syncRes.stats;
        showToast(
          t(
            `Đồng bộ Cloud hoàn tất! Đã bảo toàn & gộp +${s.usersInserted} thành viên mới (${s.usersUpdated} cập nhật), +${s.ordersMerged} đơn hàng, +${s.walletTransactionsMerged + s.walletTopupRequestsMerged} giao dịch ví, +${s.gameProgressMerged} tiến độ game.`,
            `Cloud sync complete! Merged +${s.usersInserted} new members, +${s.ordersMerged} orders, +${s.gameProgressMerged} game saves.`
          )
        );
      }
    } finally {
      setSyncingCloudAuth(false);
    }
  };
  const [sendingNotify, setSendingNotify] = useState(false);
  const [resetPasswordTarget, setResetPasswordTarget] = useState<ResetPasswordTarget | null>(null);
  const [memberVaultTarget, setMemberVaultTarget] = useState<any | null>(null);
  const [memberSubView, setMemberSubView] = useState<'directory' | 'games' | 'recipes'>('directory');

  // Promotions Form
  const [promoCode, setPromoCode] = useState('');
  const [promoTitleVi, setPromoTitleVi] = useState('');
  const [promoTitleEn, setPromoTitleEn] = useState('');
  const [promoValue, setPromoValue] = useState(10);
  const [promoStart, setPromoStart] = useState('2026-01-01');
  const [promoEnd, setPromoEnd] = useState('2027-12-31');
  const [promoNotifyCustomers, setPromoNotifyCustomers] = useState(true);

  // Brand Personality Media Picker & Site Settings + Portable Snapshot
  const [mascotPickerId, setMascotPickerId] = useState<number | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [syncingSnapshot, setSyncingSnapshot] = useState(false);
  const [restoringSnapshot, setRestoringSnapshot] = useState(false);
  const [syncingVcbCatalog, setSyncingVcbCatalog] = useState(false);
  const [snapshotSummary, setSnapshotSummary] = useState<{ exportedAt?: string; counts?: Record<string, number> } | null>(
    null
  );

  const handleSyncCatalogVcbRates = async () => {
    setSyncingVcbCatalog(true);
    try {
      const res = await apiFetch('/api/admin/exchange-rate/vietcombank/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applyToAllProducts: true }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        await refreshVcbRate(false);
        await loadAll();
        showToast(
          t(
            `Đã cập nhật giá USD cho ${d.updatedProducts || products.length} sản phẩm theo tỉ giá Vietcombank (1 USD = ${(d.rate?.activeRate || vcbRate).toLocaleString('vi-VN')} ₫)`,
            `Updated USD pricing for ${d.updatedProducts || products.length} products via Vietcombank rate`
          )
        );
      } else {
        showToast(d.error || t('Không thể đồng bộ tỉ giá Vietcombank', 'VCB rate sync failed'));
      }
    } finally {
      setSyncingVcbCatalog(false);
    }
  };

  const isAdmin = user?.role === 'admin';
  const isActorSuperAdmin =
    isAdmin && (user?.adminRole === 'super_admin' || (!user?.adminRole && (!user?.adminPermissions || user.adminPermissions.length === 0)));
  const canMedia =
    isAdmin &&
    (['media', 'posts', 'products', 'pages', 'brand'] as AdminPermission[]).some((p) => hasAdminPermission(user, p));

  const loadMedia = async () => {
    if (!canMedia) return;
    const res = await apiFetch('/api/admin/media');
    if (res.ok) {
      const d = await res.json();
      setMediaAssets(d.assets || []);
    }
  };

  const loadAll = async () => {
    if (!isAdmin) return;
    try {
      const [ov, pg, pr, ar, md, or, cu, pm, b2, nl, st, tm] = await Promise.all([
        hasAdminPermission(user, 'overview') ? apiFetch('/api/admin/overview').then((r) => (r.ok ? r.json() : null)) : Promise.resolve(null),
        hasAdminPermission(user, 'pages') ? apiFetch('/api/admin/pages').then((r) => (r.ok ? r.json() : { pages: [] })) : Promise.resolve({ pages: [] }),
        hasAdminPermission(user, 'products') ? apiFetch('/api/admin/products').then((r) => (r.ok ? r.json() : { products: [] })) : Promise.resolve({ products: [] }),
        hasAdminPermission(user, 'posts') ? apiFetch('/api/admin/journal').then((r) => (r.ok ? r.json() : { articles: [] })) : Promise.resolve({ articles: [] }),
        canMedia ? apiFetch('/api/admin/media').then((r) => (r.ok ? r.json() : { assets: [] })) : Promise.resolve({ assets: [] }),
        hasAdminPermission(user, 'orders') ? apiFetch('/api/admin/orders').then((r) => (r.ok ? r.json() : { orders: [] })) : Promise.resolve({ orders: [] }),
        hasAdminPermission(user, 'customers') ? apiFetch('/api/admin/customers').then((r) => (r.ok ? r.json() : { customers: [] })) : Promise.resolve({ customers: [] }),
        hasAdminPermission(user, 'promotions') ? apiFetch('/api/admin/promotions').then((r) => (r.ok ? r.json() : { promotions: [] })) : Promise.resolve({ promotions: [] }),
        hasAdminPermission(user, 'b2b') ? apiFetch('/api/admin/b2b').then((r) => (r.ok ? r.json() : { inquiries: [] })) : Promise.resolve({ inquiries: [] }),
        hasAdminPermission(user, 'b2b') ? apiFetch('/api/admin/newsletter').then((r) => (r.ok ? r.json() : { subscribers: [] })) : Promise.resolve({ subscribers: [] }),
        hasAdminPermission(user, 'settings') ? apiFetch('/api/admin/settings').then((r) => (r.ok ? r.json() : { settings: {} })) : Promise.resolve({ settings: {} }),
        hasAdminPermission(user, 'team')
          ? apiFetch('/api/admin/team').then((r) => (r.ok ? r.json() : { admins: [], nonAdmins: [], auditLogs: [] }))
          : Promise.resolve({ admins: [], nonAdmins: [], auditLogs: [] }),
      ]);
      if (ov) setOverview(ov);
      setCmsPagesList(pg.pages || []);
      setProducts(pr.products || []);
      setArticles(ar.articles || []);
      setMediaAssets(md.assets || []);
      setOrders(or.orders || []);
      setCustomers(cu.customers || []);
      setLoyaltySettings(cu.loyaltySettings || null);
      setPromotions(pm.promotions || []);
      setInquiries(b2.inquiries || []);
      setNewsletterSubscribers(nl.subscribers || []);
      const loadedSettings = st.settings || {};
      setSiteSettings(loadedSettings);
      setShippingRules(parseShippingRules(loadedSettings.shipping_rules_json));
      setTeamAdmins(tm.admins || []);
      setTeamNonAdmins(tm.nonAdmins || []);
      setTeamAuditLogs(tm.auditLogs || []);
    } catch {
      showToast(t('Không thể tải dữ liệu quản trị.', 'Unable to load CMS data.'));
    }
  };

  useEffect(() => {
    loadAll();
  }, [isAdmin, user?.id, user?.adminRole, JSON.stringify(user?.adminPermissions || [])]);

  useEffect(() => {
    if (!isAdmin) return;
    const onRefreshSignal = () => {
      loadAll();
    };
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'roar_static_runtime_v1') {
        loadAll();
      }
    };
    window.addEventListener('focus', onRefreshSignal);
    window.addEventListener('roar:runtime-updated', onRefreshSignal);
    window.addEventListener('storage', onStorage);
    const unsubscribeRealtime = subscribeErpRealtime({
      onEvent: (ev) => {
        if (ev.type === 'order:erp_to_web' || ev.type === 'order:web_to_erp') {
          loadAll();
        }
      },
    });
    return () => {
      unsubscribeRealtime();
      window.removeEventListener('focus', onRefreshSignal);
      window.removeEventListener('roar:runtime-updated', onRefreshSignal);
      window.removeEventListener('storage', onStorage);
    };
  }, [isAdmin, user?.id, user?.adminRole, JSON.stringify(user?.adminPermissions || [])]);

  useEffect(() => {
    if (!isAdmin) return;
    if (section === 'customers' || section === 'orders' || section === 'overview') {
      loadAll();
    }
  }, [section]);

  useEffect(() => {
    if (
      requestedSectionParam &&
      (requestedSectionParam === 'menus' || requestedSectionParam === 'hero'
        ? hasAdminPermission(user, 'settings')
        : requestedSectionParam === 'distributors'
          ? hasAdminPermission(user, 'b2b')
          : requestedSectionParam === 'games' || requestedSectionParam === 'roar_cube' || requestedSectionParam === 'roar_gift' || requestedSectionParam === 'socialflow'
            ? hasAdminPermission(user, 'promotions')
            : requestedSectionParam === 'combos'
              ? hasAdminPermission(user, 'promotions') || hasAdminPermission(user, 'products')
                : requestedSectionParam === 'inventory' || requestedSectionParam === 'suppliers_po' || requestedSectionParam === 'batch_labels' || requestedSectionParam === 'coa_center' || requestedSectionParam === 'roast_qc' || requestedSectionParam === 'fefo_board'
                  ? hasAdminPermission(user, 'products')
                  : requestedSectionParam === 'notifications' || requestedSectionParam === 'crm' || requestedSectionParam === 'live_inbox' || requestedSectionParam === 'nps' || requestedSectionParam === 'rma_support'
                    ? hasAdminPermission(user, 'customers')
                    : requestedSectionParam === 'b2b_credit' || requestedSectionParam === 'sample_pipeline' || requestedSectionParam === 'supply_contracts' || requestedSectionParam === 'partner_kit' || requestedSectionParam === 'esg_impact'
                      ? hasAdminPermission(user, 'b2b')
                      : requestedSectionParam === 'delivery_pod' || requestedSectionParam === 'mini_pos' || requestedSectionParam === 'recovery_hub' || requestedSectionParam === 'logistics_zns' || requestedSectionParam === 'chain_ops'
                        ? hasAdminPermission(user, 'orders')
                        : requestedSectionParam === 'ops_automation'
                          ? hasAdminPermission(user, 'orders') || hasAdminPermission(user, 'settings')
                        : requestedSectionParam === 'roastery_pnl' || requestedSectionParam === 'audit_log' || requestedSectionParam === 'ops_center'
                          ? hasAdminPermission(user, 'overview')
                        : requestedSectionParam === 'short_links'
                          ? hasAdminPermission(user, 'promotions') || hasAdminPermission(user, 'settings')
                          : requestedSectionParam === 'growth'
                            ? hasAdminPermission(user, 'orders') || hasAdminPermission(user, 'products') || hasAdminPermission(user, 'customers')
                            : requestedSectionParam === 'cards_farm'
                              ? hasAdminPermission(user, 'customers') || hasAdminPermission(user, 'overview')
                              : requestedSectionParam === 'seo_tracking'
                                ? hasAdminPermission(user, 'settings')
                                : hasAdminPermission(user, requestedSectionParam))
    ) {
      setSection(requestedSectionParam);
    }
  }, [requestedSectionParam, user?.adminRole, JSON.stringify(user?.adminPermissions || [])]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.user) {
        setAuthSession(d.user, d.token);
        if (d.user.role !== 'admin') {
          const msg = t(
            'Tài khoản này không có quyền Quản trị viên CMS.',
            'This account lacks CMS administrator privileges.'
          );
          setLoginError(msg);
          showToast(msg);
        } else {
          showToast(t('Đăng nhập hệ thống quản trị thành công', 'Signed in to ROAR CMS'));
        }
      } else {
        const msg =
          d.error ||
          t(
            'Sai email hoặc mật khẩu quản trị. Nếu tài khoản vừa được nâng cấp từ khách hàng, hãy nhờ Super Admin đặt lại mật khẩu tại mục Phân quyền Thành viên.',
            'Invalid admin email or password. If promoted from an order/customer account, ask a Super Admin to reset its password in Team RBAC.'
          );
        setLoginError(msg);
        showToast(msg);
      }
    } catch {
      setLoginError(t('Lỗi kết nối máy chủ.', 'Network error connecting to server.'));
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    clearAuthSession();
  };

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (prodCatFilter !== 'all' && !productHasCategory(p, prodCatFilter)) return false;
      if (q) {
        const hitParent =
          (p.name_vi || '').toLowerCase().includes(q) ||
          (p.name_en || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.barcode || '').toLowerCase().includes(q) ||
          (p.sub_category || '').toLowerCase().includes(q) ||
          (p.grading_spec || '').toLowerCase().includes(q);
        if (hitParent) return true;
        const vars = Array.isArray(p.variants) ? p.variants : [];
        return vars.some(
          (v: any) =>
            String(v?.sku || '').toLowerCase().includes(q) ||
            String(v?.barcode || '').toLowerCase().includes(q) ||
            String(v?.label || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, prodCatFilter, prodSearch]);

  const normalizedSkuCountByProductId = useMemo(() => {
    const { normalizedProducts } = normalizeCatalogSkuAndBarcodes(products);
    const map = new Map<number, number>();
    for (const np of normalizedProducts) {
      map.set(np.id, np.variants.length);
    }
    return map;
  }, [products]);

  const selectedExportSkuCount = useMemo(() => {
    let total = 0;
    selectedExportProductIds.forEach((id) => {
      total += normalizedSkuCountByProductId.get(id) || 0;
    });
    return total;
  }, [selectedExportProductIds, normalizedSkuCountByProductId]);

  const allFilteredSelected =
    filteredProducts.length > 0 && filteredProducts.every((p) => selectedExportProductIds.has(p.id));
  const someFilteredSelected =
    !allFilteredSelected && filteredProducts.some((p) => selectedExportProductIds.has(p.id));

  const toggleProductExportSelect = (id: number) => {
    setSelectedExportProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFilteredProducts = () => {
    setSelectedExportProductIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const p of filteredProducts) next.delete(p.id);
      } else {
        for (const p of filteredProducts) next.add(p.id);
      }
      return next;
    });
  };

  const handleQuickExportSelectedExcel = async () => {
    if (selectedExportProductIds.size === 0) return;
    setQuickExportingSelected(true);
    try {
      const res = await triggerCatalogFileDownload(products, selectedExportProductIds, 'xlsx');
      showToast(
        t(
          `Đã xuất Excel ${res.totalProducts} SP (${res.totalSkus} SKU chuẩn GS1 893531280) → ${res.filename}`,
          `Exported ${res.totalProducts} products (${res.totalSkus} GS1 SKUs) → ${res.filename}`
        )
      );
    } catch {
      showToast(t('Lỗi xuất file Excel, vui lòng thử lại.', 'Excel export failed, please retry.'));
    } finally {
      setQuickExportingSelected(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '').replace(/^84/, '0');
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.order_status !== orderStatusFilter) return false;
      if (orderPaymentFilter !== 'all' && o.payment_status !== orderPaymentFilter) return false;
      if (q) {
        const phoneDigits = String(o.customer_phone || '').replace(/\D/g, '').replace(/^84/, '0');
        const hitPhone = qDigits.length >= 4 && phoneDigits.includes(qDigits);
        const hitOrder =
          (o.order_number || '').toLowerCase().includes(q) ||
          (o.customer_name || '').toLowerCase().includes(q) ||
          (o.customer_email || '').toLowerCase().includes(q) ||
          (o.customer_phone || '').toLowerCase().includes(q) ||
          hitPhone ||
          (o.tracking_code || '').toLowerCase().includes(q) ||
          (o.invoice_company_name || '').toLowerCase().includes(q) ||
          (o.invoice_tax_id || '').toLowerCase().includes(q);
        const hitItem = (o.items || []).some(
          (it: any) =>
            (it.sku || '').toLowerCase().includes(q) ||
            (it.product_name_vi || '').toLowerCase().includes(q) ||
            (it.product_name_en || '').toLowerCase().includes(q)
        );
        if (!hitOrder && !hitItem) return false;
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderPaymentFilter, orderSearch]);

  const updateProductField = async (id: number, patch: Record<string, any>) => {
    const res = await apiFetch(`/api/admin/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      showToast(t('Đã cập nhật sản phẩm', 'Updated product'));
      loadAll();
    }
  };

  const handleDeleteProduct = async (id: number, archive = false) => {
    const url = archive ? `/api/admin/products/${id}?archive=true` : `/api/admin/products/${id}`;
    const res = await apiFetch(url, { method: 'DELETE' });
    const d = await res.json().catch(() => ({}));
    if (res.status === 409 && d.canArchive) {
      setConfirmDeleteProdId(null);
      setArchiveOfferProdId(id);
      showToast(d.error);
      return;
    }
    if (res.ok) {
      setConfirmDeleteProdId(null);
      setArchiveOfferProdId(null);
      showToast(
        d.archived
          ? t('Đã lưu trữ sản phẩm (ẩn khỏi cửa hàng)', 'Product archived (moved to draft)')
          : t('Đã xóa sản phẩm', 'Deleted product')
      );
      loadAll();
    } else {
      showToast(d.error || t('Không thể xóa sản phẩm', 'Unable to delete product'));
    }
  };

  const updateOrderRecord = async (
    id: number,
    patch: { orderStatus?: string; paymentStatus?: string; trackingCode?: string; resolutionNote?: string }
  ) => {
    const res = await apiFetch(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      publishErpRealtimeLocalEvent({
        type: 'order:web_to_erp',
        source: 'web',
        orderId: id,
        status: patch.orderStatus,
        paymentStatus: patch.paymentStatus,
        summary: `Website Admin cập nhật đơn #${id} (${patch.orderStatus || ''})`,
      });
      showToast(t('Đã cập nhật đơn hàng & đồng bộ realtime về ERP', 'Order updated & synced realtime to ERP'));
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || t('Không thể cập nhật đơn hàng', 'Failed to update order'));
    }
    return res.ok;
  };

  const openResolutionModal = (o: any, preferredNextStatus?: string) => {
    setResolvingOrder(o);
    setResStatus(preferredNextStatus || o.order_status || 'Pending');
    setResPayment(o.payment_status || 'awaiting_payment');
    setResCarrier('Giao Hàng Nhanh (GHN)');
    setResTracking(o.tracking_code || '');
    setResNote('');
  };

  const handleSaveOrderResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingOrder) return;
    setSavingOrderResolution(true);
    try {
      const combinedTracking =
        resTracking.trim() && resStatus === 'Shipping' && !resTracking.includes('(')
          ? `${resCarrier.split('(')[1]?.replace(')', '') || resCarrier}: ${resTracking.trim()}`
          : resTracking.trim();
      const ok = await updateOrderRecord(resolvingOrder.id, {
        orderStatus: resStatus,
        paymentStatus: resPayment,
        trackingCode: combinedTracking || resTracking.trim(),
        resolutionNote: resNote.trim() || undefined,
      });
      if (ok) {
        setResolvingOrder(null);
      }
    } finally {
      setSavingOrderResolution(false);
    }
  };

  const handleSendCustomerNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyModalTarget || !notifyTitleVi.trim() || !notifyMessageVi.trim()) return;
    setSendingNotify(true);
    try {
      const res = await apiFetch(`/api/admin/customers/${notifyModalTarget.id}/notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: notifyCategory,
          titleVi: notifyTitleVi.trim(),
          titleEn: notifyTitleEn.trim() || notifyTitleVi.trim(),
          messageVi: notifyMessageVi.trim(),
          messageEn: notifyMessageEn.trim() || notifyMessageVi.trim(),
          linkUrl: notifyCategory === 'promo' ? '/promotions' : notifyCategory === 'order' ? '/account?tab=orders' : '/account',
        }),
      });
      if (res.ok) {
        const d = await res.json();
        showToast(
          t(
            `Đã gửi thông báo đến ${d.sentCount || 1} tài khoản thành viên`,
            `Notification delivered to ${d.sentCount || 1} account(s)`
          )
        );
        setNotifyModalTarget(null);
        setNotifyTitleVi('');
        setNotifyTitleEn('');
        setNotifyMessageVi('');
        setNotifyMessageEn('');
        loadAll();
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || t('Không thể gửi thông báo', 'Failed to send notification'));
      }
    } finally {
      setSendingNotify(false);
    }
  };

  const adjustCustomer = async (id: number, tier: string, pointsDelta = 0) => {
    const res = await apiFetch(`/api/admin/customers/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier, pointsDelta }),
    });
    if (res.ok) {
      showToast(t('Đã cập nhật hồ sơ thành viên', 'Customer record updated'));
      loadAll();
    }
  };

  const saveLoyaltyPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loyaltySettings) return;
    const res = await apiFetch('/api/admin/loyalty-settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pointsPer10kVnd: loyaltySettings.points_per_10k_vnd,
        vndPerPoint: loyaltySettings.vnd_per_point,
        expirationDays: loyaltySettings.expiration_days,
        maxRedeemPercent: loyaltySettings.max_redeem_percent,
      }),
    });
    if (res.ok) showToast(t('Đã lưu chính sách tích điểm', 'Loyalty policy updated'));
  };

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/promotions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: promoCode,
        title_vi: promoTitleVi,
        title_en: promoTitleEn || promoTitleVi,
        discount_type: 'percent',
        discount_value: promoValue,
        start_date: promoStart,
        end_date: promoEnd,
        notifyCustomers: promoNotifyCustomers,
      }),
    });
    if (res.ok) {
      setPromoCode('');
      setPromoTitleVi('');
      setPromoTitleEn('');
      showToast(
        promoNotifyCustomers
          ? t('Đã tạo mã khuyến mãi & gửi thông báo đến thành viên', 'Promotion created & members notified')
          : t('Đã tạo mã khuyến mãi mới', 'Promotion created')
      );
      loadAll();
    }
  };

  const updateB2b = async (id: number, status: string, quotedPrice: string) => {
    const res = await apiFetch(`/api/admin/b2b/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, quotedPrice }),
    });
    if (res.ok) {
      showToast(t('Đã cập nhật yêu cầu B2B', 'B2B inquiry updated'));
      loadAll();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(siteSettings),
      });
      if (res.ok) {
        await refreshBootstrap();
        showToast(t('Đã lưu cài đặt website', 'Saved site settings'));
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || t('Không thể lưu cài đặt website', 'Failed to save site settings'));
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSyncSnapshot = async () => {
    setSyncingSnapshot(true);
    try {
      const res = await apiFetch('/api/admin/snapshot/sync', { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setSnapshotSummary({ exportedAt: d.exportedAt, counts: d.counts });
        showToast(
          t(
            'Đã đồng bộ SQLite + Snapshot JSON vào source (sẵn sàng đẩy GitHub)',
            'Synced SQLite + JSON snapshots to workspace'
          )
        );
      } else {
        showToast(d.error || t('Không thể đồng bộ snapshot', 'Snapshot sync failed'));
      }
    } finally {
      setSyncingSnapshot(false);
    }
  };

  const handleDownloadSnapshot = async () => {
    const res = await apiFetch('/api/admin/snapshot/download');
    if (!res.ok) {
      showToast(t('Không thể tải bản sao lưu', 'Download failed'));
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roar-coffee-cms-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('Đã tải tệp sao lưu CMS (.json)', 'Downloaded CMS JSON backup'));
  };

  const handleUploadRestoreSnapshot = async (file: File | undefined) => {
    if (!file) return;
    setRestoringSnapshot(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed?.tables) {
        showToast(t('Tệp JSON không đúng định dạng snapshot ROAR.', 'Invalid ROAR snapshot JSON format.'));
        return;
      }
      const res = await apiFetch('/api/admin/snapshot/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshotData: parsed }),
      });
      if (res.ok) {
        await refreshBootstrap();
        await loadAll();
        showToast(t('Đã khôi phục 100% dữ liệu từ bản sao lưu!', 'Restored 100% data from backup snapshot!'));
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || t('Khôi phục thất bại', 'Restore failed'));
      }
    } catch {
      showToast(t('Không đọc được tệp JSON sao lưu.', 'Failed to parse backup JSON file.'));
    } finally {
      setRestoringSnapshot(false);
    }
  };

  // ---------- LOGIN SCREEN ----------
  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0D1B14] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#16271F] border border-white/10 rounded-2xl p-8 space-y-6">
          <div className="flex items-center justify-between">
            <AdaptiveLogo variant="horizontal" surface="dark" size="xs" />
            <Lock className="w-5 h-5 text-[#C6A667]" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold">{t('Hệ thống Quản trị ROAR COFFEE', 'ROAR COFFEE Admin CMS')}</h1>
            <p className="text-xs text-slate-300">
              {user && !isAdmin
                ? t(
                    'Tài khoản khách hàng không có quyền truy cập khu vực quản trị (403 Forbidden).',
                    'Customer accounts cannot access administrator CMS.'
                  )
                : t(
                    'Quản trị Bài viết, Thư viện Ảnh, Sản phẩm & Đơn hàng theo mô hình WordPress + WooCommerce.',
                    'Manage Posts, Media Library, Products & Orders in WordPress + WooCommerce workspace.'
                  )}
            </p>
          </div>

          {user && !isAdmin ? (
            <div className="p-4 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{t('Không có quyền truy cập', 'Access Denied')}</p>
                <p className="mt-1">
                  {t('Đang đăng nhập với tài khoản:', 'Signed in as')} {user.email}
                </p>
                <button type="button" onClick={handleLogout} className="mt-2 underline text-white cursor-pointer">
                  {t('Đăng xuất để chuyển tài khoản', 'Sign out to switch account')}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-4 text-sm">
              {loginError && (
                <div className="p-3 rounded-lg bg-red-950/70 border border-red-500/40 text-xs text-red-200 space-y-1.5 leading-relaxed">
                  <p>{loginError}</p>
                  <p className="text-[11px] text-amber-200/90">
                    {t(
                      'Mẹo xử lý: Tài khoản được tạo tự động khi đặt đơn hoặc nâng cấp quyền trên trình duyệt khác chưa đồng bộ mật khẩu. Đăng nhập Super Admin để dùng nút "Đặt lại mật khẩu" trong Phân quyền Thành viên hoặc Khách hàng.',
                      'Tip: Accounts created from orders or on another browser may need a password set via Super Admin → Team RBAC → Reset Password.'
                    )}
                  </p>
                </div>
              )}
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('Email Quản trị viên', 'Admin Email')}</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@roarcoffee.vn"
                  className="w-full bg-[#0D1B14] border border-white/15 rounded-lg px-3.5 py-2.5 text-white dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('Mật khẩu', 'Password')}</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-[#0D1B14] border border-white/15 rounded-lg px-3.5 py-2.5 text-white dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-2.5 bg-[#00552B] hover:bg-[#003D25] text-white font-semibold rounded-lg cursor-pointer disabled:opacity-60"
              >
                {loggingIn ? t('Đang đăng nhập...', 'Signing In...') : t('Đăng nhập Quản trị CMS', 'Sign In to CMS')}
              </button>
              <button
                type="button"
                disabled={loggingIn}
                onClick={async () => {
                  setLoggingIn(true);
                  setLoginError('');
                  try {
                    const res = await loginWithBiometricPasskey(apiFetch, email, lang);
                    if (!res.ok || !res.user || !res.token) {
                      setLoginError(res.error || t('Xác thực sinh trắc học thất bại', 'Biometric verification failed'));
                      return;
                    }
                    if (res.user.role !== 'admin') {
                      setLoginError(t('Tài khoản sinh trắc học này không có quyền Quản trị CMS.', 'This biometric passkey does not have Admin CMS privileges.'));
                      return;
                    }
                    setAuthSession(res.user, res.token);
                    showToast(t('Đăng nhập CMS bằng Vân tay / Khuôn mặt thành công!', 'Signed into CMS with Biometrics!'));
                  } finally {
                    setLoggingIn(false);
                  }
                }}
                className="w-full py-2.5 px-3 rounded-lg border border-[#C6A667]/45 bg-[#0D1B14] hover:bg-[#C6A667]/15 text-[#C6A667] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-55"
              >
                <Fingerprint className="w-4 h-4 shrink-0" />
                <span>{t('Đăng nhập nhanh bằng Vân tay / Khuôn mặt', 'Quick Sign-In with Fingerprint / Face ID')}</span>
              </button>
              <button
                type="button"
                disabled={loggingIn || syncingCloudAuth}
                onClick={() => handleConnectGoogleAdminCloud(true)}
                className="w-full py-2.5 px-3 rounded-lg border border-emerald-400/40 bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-55"
              >
                <Database className="w-4 h-4 shrink-0 text-[#C6A667]" />
                <span>
                  {syncingCloudAuth
                    ? t('Đang kết nối Google Cloud Admin...', 'Connecting Google Cloud Admin...')
                    : t('Đăng nhập Google Admin (Đồng bộ Cloud mọi trình duyệt)', 'Sign in with Google Admin (Cross-Browser Cloud Sync)')}
                </span>
              </button>
              <div className="flex flex-wrap justify-between items-center gap-2 text-xs text-slate-300">
                <Link to="/" className="hover:text-white">
                  ← {t('Về trang chủ', 'Back to Storefront')}
                </Link>
                <span className="text-[11px] text-slate-400">
                  {t('Chỉ tài khoản quản trị đã được cấp quyền mới truy cập được.', 'Authorized administrator accounts only.')}
                </span>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Sidebar Menu Definition — 7 logical, collapsible operational categories (RBAC filtered)
  const rawNavGroups: Array<{
    groupKey: string;
    groupLabel: string;
    items: Array<{ id: CmsSection; label: string; icon: React.ReactNode; count?: number }>;
  }> = [
    {
      groupKey: 'overview_ops',
      groupLabel: t('Tổng quan & Điều hành', 'Executive & Operations'),
      items: [
        { id: 'overview', label: t('Tổng quan hệ thống', 'Dashboard Overview'), icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'ops_center', label: t('Trung tâm Vận hành (/ops)', 'Real-Time Ops Center'), icon: <TrendingUp className="w-4 h-4" /> },
        { id: 'roastery_pnl', label: t('Lãi/Lỗ Rang & Dự báo Kho', 'Roastery P&L & Forecast'), icon: <TrendingUp className="w-4 h-4" /> },
      ],
    },
    {
      groupKey: 'sales_orders',
      groupLabel: t('Bán hàng & Đơn hàng', 'Sales & Orders'),
      items: [
        { id: 'orders', label: t('Đơn hàng', 'Orders'), icon: <ShoppingCart className="w-4 h-4" />, count: orders.length },
        { id: 'mini_pos', label: t('Mini POS Tại Quầy', 'Showroom Mini POS'), icon: <QrCode className="w-4 h-4" /> },
        { id: 'delivery_pod', label: t('Điều phối Giao & Ký nhận POD', 'Delivery Dispatch & POD'), icon: <Truck className="w-4 h-4" /> },
        { id: 'logistics_zns', label: t('Vận đơn GHN/GHTK & Zalo ZNS', 'GHN/GHTK Waybills & Zalo ZNS'), icon: <Truck className="w-4 h-4" /> },
        { id: 'chain_ops', label: t('Chuỗi Quán BOM, PO & Mẻ Rang', 'Café Chain BOM, POs & Roasts'), icon: <Package className="w-4 h-4" /> },
        { id: 'ops_automation', label: t('Đối soát VietQR & Cảnh báo', 'VietQR & Ops Alerts'), icon: <Webhook className="w-4 h-4" /> },
        { id: 'recovery_hub', label: t('Khôi phục Giỏ hàng & VietQR', 'Cart & VietQR Recovery'), icon: <RefreshCw className="w-4 h-4" /> },
        { id: 'nps', label: t('Khảo sát Hài lòng & NPS', 'NPS & Satisfaction'), icon: <HeartHandshake className="w-4 h-4" /> },
      ],
    },
    {
      groupKey: 'catalog_roastery',
      groupLabel: t('Sản phẩm, Kho & Xưởng Rang', 'Products, Stock & Roastery'),
      items: [
        { id: 'products', label: t('Sản phẩm', 'Products'), icon: <Package className="w-4 h-4" />, count: products.length },
        { id: 'combos', label: t('Combo & Bộ Quà tặng', 'Combos & Bundles'), icon: <PackageCheck className="w-4 h-4" /> },
        { id: 'inventory', label: t('Quản lý Tồn kho', 'Inventory Control'), icon: <Boxes className="w-4 h-4" /> },
        { id: 'fefo_board', label: t('Độ Tươi Kho & Xuất FEFO', 'Freshness & FEFO Board'), icon: <Clock className="w-4 h-4" /> },
        { id: 'suppliers_po', label: t('Nhà Cung Cấp & Nhập Kho', 'Suppliers & Purchase Orders'), icon: <PackageCheck className="w-4 h-4" /> },
        { id: 'batch_labels', label: t('In Tem Mẻ Rang & Mã QR', 'Batch Label & QR Printer'), icon: <Printer className="w-4 h-4" /> },
        { id: 'roast_qc', label: t('SCA Cupping & Đường Cong Rang', 'SCA Cupping & Roast QC'), icon: <TrendingUp className="w-4 h-4" /> },
        { id: 'coa_center', label: t('Chứng Thư Chất Lượng COA', 'Digital COA Certificates'), icon: <FileText className="w-4 h-4" /> },
      ],
    },
    {
      groupKey: 'members_loyalty',
      groupLabel: t('Thành viên, Ví & Loyalty', 'Members, Wallet & Loyalty'),
      items: [
        {
          id: 'customers',
          label: t('Quản lý Thành viên & Cấp MK', 'Member Management & Passwords'),
          icon: <Users className="w-4 h-4" />,
          count: customers.length,
        },
        {
          id: 'growth',
          label: t('Giới thiệu F1/F2 · Sổ Điểm · Định kỳ', 'F1/F2 Referral · Points · Subs'),
          icon: <RefreshCw className="w-4 h-4" />,
        },
        { id: 'live_inbox', label: t('Hộp Thư CSKH Live & Chốt Đơn', 'Live CSKH Inbox & Checkout'), icon: <HeartHandshake className="w-4 h-4" /> },
        { id: 'crm', label: t('CSKH Tự động (CRM)', 'CRM Automation'), icon: <HeartHandshake className="w-4 h-4" /> },
        { id: 'cards_farm', label: t('Thẻ ROAR, Trang Trại & Quà B2B', 'ROAR Cards, Farm & B2B Quotes'), icon: <Gift className="w-4 h-4" /> },
        { id: 'notifications', label: t('Thông báo & Đẩy tin', 'Broadcast & Push Alerts'), icon: <Megaphone className="w-4 h-4" /> },
        { id: 'rma_support', label: t('Hỗ trợ RMA & Lịch Cupping', 'RMA Tickets & Cupping'), icon: <HeartHandshake className="w-4 h-4" /> },
      ],
    },
    {
      groupKey: 'marketing_games',
      groupLabel: t('Marketing, Quà tặng & Game', 'Marketing, Gifts & Games'),
      items: [
        { id: 'promotions', label: t('Khuyến mãi & Voucher', 'Promotions & Vouchers'), icon: <Tag className="w-4 h-4" />, count: promotions.length },
        { id: 'socialflow', label: t('SocialFlow V1.1 Hub (AI & Đa kênh)', 'SocialFlow V1.1 Hub'), icon: <Megaphone className="w-4 h-4" /> },
        { id: 'games', label: t(`ROAR Play & Win (${TOTAL_GAMES_COUNT} Games)`, `ROAR Play & Win (${TOTAL_GAMES_COUNT} Games)`), icon: <Gamepad2 className="w-4 h-4" /> },
        { id: 'roar_gift', label: t('ROAR Gift V2 CMS', 'ROAR Gift V2 CMS'), icon: <Gift className="w-4 h-4" /> },
        { id: 'roar_cube', label: t('ROAR Cube 3D CMS', 'ROAR Cube 3D CMS'), icon: <Boxes className="w-4 h-4" /> },
        { id: 'short_links', label: t('Rút gọn Link (/s/)', 'Short URL Tool (/s/)'), icon: <Link2 className="w-4 h-4" /> },
      ],
    },
    {
      groupKey: 'b2b_partners',
      groupLabel: t('Đối tác B2B & Đại lý', 'B2B Partners & Wholesale'),
      items: [
        {
          id: 'distributors',
          label: t('Đại lý Phân phối', 'Distributors'),
          icon: <Store className="w-4 h-4" />,
          count: inquiries.filter(isDistributorInquiry).length,
        },
        {
          id: 'b2b',
          label: t('Yêu cầu B2B & Newsletter', 'B2B & Newsletter'),
          icon: <Briefcase className="w-4 h-4" />,
          count: inquiries.length + newsletterSubscribers.length,
        },
        { id: 'sample_pipeline', label: t('Bộ Mẫu Thử Quán (CRM)', 'B2B Sample Kit Pipeline'), icon: <Package className="w-4 h-4" /> },
        { id: 'supply_contracts', label: t('Hợp Đồng Khóa Giá Hạt', 'Supply Contracts & Price Lock'), icon: <Lock className="w-4 h-4" /> },
        { id: 'b2b_credit', label: t('Công Nợ & Hóa Đơn VAT B2B', 'B2B Credit & VAT Invoices'), icon: <Briefcase className="w-4 h-4" /> },
        { id: 'partner_kit', label: t('Kho Tài Liệu & Media Kit', 'Partner Media Kit Vault'), icon: <Archive className="w-4 h-4" /> },
        { id: 'esg_impact', label: t('Chứng Nhận Bền Vững ESG', 'ESG Impact Certificates'), icon: <Shield className="w-4 h-4" /> },
      ],
    },
    {
      groupKey: 'content_system',
      groupLabel: t('Nội dung & Hệ thống', 'Content & System'),
      items: [
        {
          id: 'pages',
          label: t('Trang con Website', 'Storefront Pages'),
          icon: <FileEdit className="w-4 h-4" />,
          count: cmsPagesList.length,
        },
        { id: 'posts', label: t('Bài viết Kiến thức', 'Journal Posts'), icon: <FileText className="w-4 h-4" />, count: articles.length },
        {
          id: 'media',
          label: t('Thư viện ảnh', 'Media Library'),
          icon: <ImageIcon className="w-4 h-4" />,
          count: mediaAssets.length,
        },
        { id: 'hero', label: t('Banner Danh mục & Hero', 'Category Banners & Hero'), icon: <ImageIcon className="w-4 h-4" /> },
        { id: 'menus', label: t('Menu & Danh mục', 'Menus & Categories'), icon: <Menu className="w-4 h-4" /> },
        { id: 'brand', label: t('Linh vật & Vùng trồng', 'Mascots & Origins'), icon: <Compass className="w-4 h-4" /> },
        { id: 'seo_tracking', label: t('SEO & Tracking Pixels', 'SEO & Tracking Pixels'), icon: <Globe className="w-4 h-4" /> },
        { id: 'settings', label: t('Cài đặt Website', 'Site Settings'), icon: <Settings className="w-4 h-4" /> },
        {
          id: 'team',
          label: t('Phân quyền Thành viên', 'Team & RBAC'),
          icon: <Shield className="w-4 h-4" />,
          count: teamAdmins.length || undefined,
        },
        { id: 'audit_log', label: t('Nhật Ký Kiểm Toán (Audit)', 'Admin Audit Log'), icon: <ShieldAlert className="w-4 h-4" /> },
      ],
    },
  ];

  const navGroups = rawNavGroups
    .map((grp) => ({
      ...grp,
      items: grp.items.filter((item) =>
        item.id === 'menus' || item.id === 'hero' || item.id === 'short_links' || item.id === 'seo_tracking'
          ? hasAdminPermission(user, 'settings')
          : item.id === 'distributors' || item.id === 'b2b_credit' || item.id === 'sample_pipeline' || item.id === 'supply_contracts' || item.id === 'partner_kit' || item.id === 'esg_impact'
            ? hasAdminPermission(user, 'b2b')
            : item.id === 'games' || item.id === 'roar_cube' || item.id === 'roar_gift' || item.id === 'socialflow'
              ? hasAdminPermission(user, 'promotions')
              : item.id === 'combos'
                ? hasAdminPermission(user, 'promotions') || hasAdminPermission(user, 'products')
                : item.id === 'inventory' || item.id === 'suppliers_po' || item.id === 'batch_labels' || item.id === 'coa_center' || item.id === 'roast_qc' || item.id === 'fefo_board'
                  ? hasAdminPermission(user, 'products')
                  : item.id === 'notifications' || item.id === 'crm' || item.id === 'live_inbox' || item.id === 'rma_support'
                    ? hasAdminPermission(user, 'customers')
                    : item.id === 'nps' || item.id === 'delivery_pod' || item.id === 'mini_pos' || item.id === 'recovery_hub' || item.id === 'logistics_zns' || item.id === 'chain_ops'
                      ? hasAdminPermission(user, 'orders')
                      : item.id === 'ops_automation'
                        ? hasAdminPermission(user, 'orders') || hasAdminPermission(user, 'settings')
                      : item.id === 'roastery_pnl' || item.id === 'audit_log' || item.id === 'ops_center'
                        ? hasAdminPermission(user, 'overview')
                        : item.id === 'growth'
                          ? hasAdminPermission(user, 'orders') || hasAdminPermission(user, 'products') || hasAdminPermission(user, 'customers')
                          : item.id === 'cards_farm'
                            ? hasAdminPermission(user, 'customers') || hasAdminPermission(user, 'overview')
                            : hasAdminPermission(user, item.id)
      ),
    }))
    .filter((grp) => grp.items.length > 0);

  const permittedSectionIds = navGroups.flatMap((g) => g.items.map((i) => i.id));
  const resolvedSection: CmsSection = permittedSectionIds.includes(section)
    ? section
    : permittedSectionIds[0] || 'overview';

  const activeNavItem = navGroups.flatMap((g) => g.items).find((i) => i.id === resolvedSection);
  const currentRolePreset = getRolePreset(user.adminRole);

  const opsAlerts: Array<{
    id: string;
    title: string;
    detail: string;
    count: number;
    tone: 'amber' | 'rose' | 'emerald' | 'sky';
    targetSection: CmsSection;
  }> = [];

  const pendingOrders = orders.filter((o) => {
    const st = String(o?.order_status || o?.status || 'pending').toLowerCase();
    return st === 'pending' || st === 'new' || st === 'unpaid';
  });
  if (pendingOrders.length > 0 && permittedSectionIds.includes('orders')) {
    opsAlerts.push({
      id: 'pending-orders',
      title: t('Đơn hàng chờ xác nhận', 'Orders Awaiting Confirmation'),
      detail: t(
        `${pendingOrders.length} đơn mới cần duyệt & đóng gói xuất xưởng`,
        `${pendingOrders.length} pending orders ready for fulfillment`
      ),
      count: pendingOrders.length,
      tone: 'amber',
      targetSection: 'orders',
    });
  }

  const newInquiries = inquiries.filter((q) => {
    const st = String(q?.status || 'new').toLowerCase();
    return st === 'new' || st === 'pending' || st === 'open';
  });
  if (newInquiries.length > 0 && permittedSectionIds.includes('b2b')) {
    opsAlerts.push({
      id: 'new-b2b',
      title: t('Yêu cầu B2B / Đại lý mới', 'New B2B / Distributor Leads'),
      detail: t(
        `${newInquiries.length} khách sỉ/đối tác đang chờ phản hồi báo giá`,
        `${newInquiries.length} wholesale inquiries awaiting response`
      ),
      count: newInquiries.length,
      tone: 'sky',
      targetSection: 'b2b',
    });
  }

  const lowStockProducts = products.filter((p) => {
    if (p?.status !== 'active') return false;
    const inv = Number(p?.inventory ?? 999);
    const threshold = Math.max(1, Number(p?.low_stock_threshold ?? 10));
    return inv <= threshold;
  });
  if (lowStockProducts.length > 0 && permittedSectionIds.includes('inventory')) {
    opsAlerts.push({
      id: 'low-stock',
      title: t('Sản phẩm sắp hết tồn kho', 'Low-Stock Active SKUs'),
      detail: t(
        `${lowStockProducts.length} SKU chạm ngưỡng cảnh báo tồn (≤ ngưỡng cài đặt)`,
        `${lowStockProducts.length} SKUs at or below low-stock threshold`
      ),
      count: lowStockProducts.length,
      tone: 'rose',
      targetSection: 'inventory',
    });
  }

  const pendingSocialPosts = Number(socialFlowSnapshot?.kpis?.pendingPosts || 0);
  if (pendingSocialPosts > 0 && permittedSectionIds.includes('socialflow')) {
    opsAlerts.push({
      id: 'socialflow-pending',
      title: t('Bài SocialFlow chờ duyệt đăng', 'SocialFlow Posts Pending Approval'),
      detail: t(
        `${pendingSocialPosts} bài đa kênh đang đợi duyệt trong Lịch đăng`,
        `${pendingSocialPosts} queued omnichannel posts awaiting sign-off`
      ),
      count: pendingSocialPosts,
      tone: 'emerald',
      targetSection: 'socialflow',
    });
  }

  const totalOpsAlerts = opsAlerts.reduce((sum, item) => sum + item.count, 0);

  const toggleDesktopSidebar = () => {
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('roar_admin_sidebar_hidden', next ? '0' : '1');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const activeGroupKey =
    navGroups.find((g) => g.items.some((i) => i.id === resolvedSection))?.groupKey ||
    navGroups[0]?.groupKey ||
    '';
  const effectiveExpandedGroupKey = expandedGroupKey === null ? activeGroupKey : expandedGroupKey;

  const isGroupExpanded = (groupKey: string) =>
    Boolean(normalizedSidebarQuery) || expandAllGroups || effectiveExpandedGroupKey === groupKey;

  const toggleGroupCollapse = (groupKey: string) => {
    if (expandAllGroups) {
      setExpandAllGroups(false);
      setExpandedGroupKey(groupKey);
      return;
    }
    setExpandedGroupKey((prev) => {
      const current = prev === null ? activeGroupKey : prev;
      return current === groupKey ? '' : groupKey;
    });
  };

  const allGroupsExpanded =
    expandAllGroups || (navGroups.length > 0 && navGroups.every((g) => effectiveExpandedGroupKey === g.groupKey));
  const toggleAllGroups = () => {
    if (expandAllGroups) {
      setExpandAllGroups(false);
      setExpandedGroupKey('');
    } else if (effectiveExpandedGroupKey === '') {
      setExpandAllGroups(true);
    } else {
      setExpandAllGroups(false);
      setExpandedGroupKey('');
    }
  };

  const selectSection = (nextSection: CmsSection) => {
    setSection(nextSection);
    setMobileMenuOpen(false);
    const parentGrp = navGroups.find((g) => g.items.some((i) => i.id === nextSection));
    if (parentGrp) {
      setExpandAllGroups(false);
      setExpandedGroupKey(parentGrp.groupKey);
    }
    setSearchParams((prev) => {
      const sp = new URLSearchParams(prev);
      sp.set('section', nextSection);
      if (nextSection !== 'pages') sp.delete('page');
      return sp;
    }, { replace: true });
  };

  const normalizedSidebarQuery = sidebarQuery.trim().toLowerCase();
  const filteredNavGroups = navGroups
    .map((grp) => ({
      ...grp,
      items: normalizedSidebarQuery
        ? grp.items.filter(
            (item) =>
              item.label.toLowerCase().includes(normalizedSidebarQuery) ||
              item.id.toLowerCase().includes(normalizedSidebarQuery) ||
              grp.groupLabel.toLowerCase().includes(normalizedSidebarQuery)
          )
        : grp.items,
    }))
    .filter((grp) => grp.items.length > 0);

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#1D2327] text-slate-200 select-none">
      <div className="h-12 px-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <AdaptiveLogo variant="horizontal" surface="dark" size="xs" />
        </div>
        <button
          type="button"
          onClick={toggleDesktopSidebar}
          title={t('Ẩn thanh menu', 'Hide sidebar')}
          aria-label={t('Ẩn thanh menu quản trị', 'Hide CMS sidebar')}
          className="hidden lg:flex w-7 h-7 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors shrink-0"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label={t('Đóng menu quản trị', 'Close CMS menu')}
          className="lg:hidden w-9 h-9 -mr-1 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Compact Quick Module Search + Accordion Expand/Collapse */}
      <div className="px-2.5 pt-2 pb-1 shrink-0 space-y-1">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={sidebarQuery}
            onChange={(e) => setSidebarQuery(e.target.value)}
            placeholder={t('Tìm nhanh mục quản trị...', 'Quick jump module...')}
            className="w-full pl-8 pr-6 py-1.5 rounded-md bg-white/8 border border-white/12 text-[11.5px] text-white placeholder:text-slate-400 focus:outline-none focus:border-[#C6A667]"
          />
          {sidebarQuery && (
            <button
              type="button"
              onClick={() => setSidebarQuery('')}
              aria-label={t('Xóa tìm kiếm', 'Clear search')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        {!normalizedSidebarQuery && (
          <div className="flex items-center justify-between px-0.5 text-[10px] text-slate-400 leading-tight">
            <span>{t(`${navGroups.length} nhóm · ${permittedSectionIds.length} phân hệ`, `${navGroups.length} groups · ${permittedSectionIds.length} modules`)}</span>
            <button
              type="button"
              onClick={toggleAllGroups}
              className="text-[#C6A667] hover:underline font-semibold cursor-pointer"
            >
              {allGroupsExpanded || effectiveExpandedGroupKey !== ''
                ? t('Thu gọn', 'Collapse')
                : t('Mở tất cả', 'Expand all')}
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll py-1.5 px-2 space-y-1">
        {filteredNavGroups.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-slate-400">
            {t('Không tìm thấy mục phù hợp.', 'No matching CMS modules.')}
          </p>
        ) : (
          filteredNavGroups.map((grp) => {
            const hasActiveItem = grp.items.some((i) => i.id === resolvedSection);
            const isCollapsed = !isGroupExpanded(grp.groupKey);
            return (
              <div
                key={grp.groupKey}
                className={`rounded-md border overflow-hidden transition-colors ${
                  hasActiveItem && isCollapsed
                    ? 'bg-[#00552B]/20 border-[#00552B]/50'
                    : 'bg-white/[0.025] border-white/[0.06]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleGroupCollapse(grp.groupKey)}
                  title={grp.groupLabel}
                  aria-expanded={!isCollapsed}
                  className="w-full px-2 py-1.5 flex items-center justify-between gap-1.5 text-left hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {isCollapsed ? (
                      <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3 h-3 text-[#C6A667] shrink-0" />
                    )}
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wide truncate ${
                        hasActiveItem ? 'text-[#E3C88B]' : 'text-slate-300'
                      }`}
                    >
                      {grp.groupLabel}
                    </span>
                  </span>
                  <span
                    className={`px-1.5 py-px rounded text-[9.5px] font-mono shrink-0 tabular-nums ${
                      hasActiveItem ? 'bg-[#00552B] text-white' : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {grp.items.length}
                  </span>
                </button>
                {!isCollapsed && (
                  <div className="px-1 pb-1 space-y-px">
                    {grp.items.map((item) => {
                      const active = resolvedSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          title={item.label}
                          onClick={() => {
                            setSidebarQuery('');
                            selectSection(item.id);
                          }}
                          className={`w-full min-h-[34px] lg:min-h-[26px] flex items-center justify-between gap-1.5 px-2 py-1 rounded text-[11.5px] font-medium leading-tight transition-colors cursor-pointer ${
                            active ? 'bg-[#00552B] text-white shadow-sm' : 'text-slate-200 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0 [&_svg]:w-3.5 [&_svg]:h-3.5 [&_svg]:shrink-0">
                            {item.icon}
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.count !== undefined && (
                            <span
                              className={`px-1.5 py-px rounded text-[9.5px] font-mono tabular-nums shrink-0 ${
                                active ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="px-2.5 py-2 border-t border-white/10 text-xs bg-[#161B1E] shrink-0 pb-safe space-y-1.5">
        {/* Mobile Quick Language Switcher inside Drawer */}
        <div className="sm:hidden flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
          <span className="text-[11px] text-slate-400">{t('Ngôn ngữ', 'Language')}</span>
          <div className="flex items-center border border-white/15 rounded-md overflow-hidden text-[10px]">
            <button
              type="button"
              onClick={() => setLang('vi')}
              className={`px-2 py-0.5 font-semibold cursor-pointer ${lang === 'vi' ? 'bg-[#00552B] text-white' : 'text-slate-300'}`}
            >
              VI
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-0.5 font-semibold cursor-pointer ${lang === 'en' ? 'bg-[#00552B] text-white' : 'text-slate-300'}`}
            >
              EN
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11.5px] font-semibold text-white truncate leading-tight">
              {user.fullName || 'Quản trị viên'}
            </p>
            <p
              title={user.email}
              className="text-[10px] text-[#C6A667] truncate leading-tight mt-0.5"
            >
              {lang === 'en' ? currentRolePreset.labelEn : currentRolePreset.labelVi}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title={t('Đăng xuất', 'Sign Out')}
            aria-label={t('Đăng xuất', 'Sign Out')}
            className="shrink-0 h-8 px-2.5 inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-white cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Thoát', 'Exit')}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="roar-admin-cms min-h-screen bg-[#F6F7F7] dark:bg-[#0D1411] text-[#1D2327] dark:text-slate-100 flex transition-colors duration-200">
      {/* Desktop WordPress Left Sidebar — Hideable/Showable */}
      <aside
        className={`${
          desktopSidebarOpen ? 'hidden lg:block w-60' : 'hidden'
        } shrink-0 sticky top-0 h-screen border-r border-transparent dark:border-[#24362E]`}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[82vw] max-w-[290px] h-full shadow-2xl bg-[#161B1E] pt-safe">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-black/60 backdrop-blur-[1px]" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top WordPress Admin Header — Airy & Uncluttered on Mobile */}
        <header className="pt-safe bg-white/96 dark:bg-[#141F1A]/96 backdrop-blur-md border-b border-slate-200 dark:border-[#2A3D34] sticky top-0 z-30">
          <div className="h-14 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-10 h-10 -ml-1 rounded-xl border border-slate-200 dark:border-[#32493F] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:bg-[#1F2F28] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              aria-label={t('Mở menu quản trị', 'Open CMS menu')}
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={toggleDesktopSidebar}
              title={desktopSidebarOpen ? t('Ẩn thanh menu', 'Hide sidebar') : t('Hiện thanh menu', 'Show sidebar')}
              aria-label={desktopSidebarOpen ? t('Ẩn thanh menu quản trị', 'Hide CMS sidebar') : t('Hiện thanh menu quản trị', 'Show CMS sidebar')}
              className="hidden lg:inline-flex w-9 h-9 -ml-1 rounded-lg border border-slate-200 dark:border-[#32493F] text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1F2F28] items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 truncate">{activeNavItem?.label}</h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {!cloudAdminConnected ? (
              <button
                type="button"
                disabled={syncingCloudAuth}
                onClick={() => handleConnectGoogleAdminCloud(false)}
                title={t(
                  'Kết nối Google Admin để tải toàn bộ Thành viên, Đơn hàng & Nạp ví đồng bộ từ Cloud giữa các trình duyệt',
                  'Connect Google Admin to sync all Members, Orders & Wallet top-ups across browsers'
                )}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-amber-500/45 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-[11px] sm:text-xs font-bold text-amber-900 dark:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">
                  {syncingCloudAuth ? t('Đang đồng bộ...', 'Syncing...') : t('Đồng bộ Cloud (Google)', 'Cloud Sync (Google)')}
                </span>
                <span className="md:hidden">Cloud</span>
              </button>
            ) : (
              <span
                title={t('Đã đồng bộ dữ liệu Cloud Firestore đa trình duyệt', 'Synced with Cloud Firestore across browsers')}
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/60 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Cloud Live</span>
              </span>
            )}
            {/* Realtime Operations Alert Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpsAlertsOpen((v) => !v)}
                aria-label={t('Trung tâm cảnh báo vận hành', 'Operations Alert Center')}
                title={t('Cảnh báo vận hành thời gian thực (Đơn mới, B2B, Tồn kho, SocialFlow)', 'Realtime Operations Alerts')}
                className="relative inline-flex items-center justify-center min-w-[36px] min-h-[36px] px-2 py-1.5 rounded-lg border border-slate-200 dark:border-[#354E43] bg-white dark:bg-[#1E2E27] hover:border-[#00552B] dark:hover:border-[#D9BA78] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                {totalOpsAlerts > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-mono font-bold leading-none tabular-nums">
                    {totalOpsAlerts > 99 ? '99+' : totalOpsAlerts}
                  </span>
                )}
              </button>

              {opsAlertsOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setOpsAlertsOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 dark:border-[#32493F] bg-white dark:bg-[#141F1A] shadow-2xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-[#24362E] flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-[#192821]">
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {t('Trung tâm Cảnh báo Vận hành', 'Operations Alert Center')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {totalOpsAlerts > 0
                            ? t(`${totalOpsAlerts} đầu việc cần xử lý ngay`, `${totalOpsAlerts} actionable items right now`)
                            : t('Hệ thống vận hành ổn định', 'All operations healthy')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOpsAlertsOpen(false)}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        {t('Đóng', 'Close')}
                      </button>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-[#24362E] max-h-80 overflow-y-auto">
                      {opsAlerts.length === 0 ? (
                        <div className="px-4 py-6 text-center space-y-1">
                          <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {t('Không có cảnh báo tồn đọng', 'Zero pending operational alerts')}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('Đơn hàng, B2B, kho hàng và SocialFlow đều đang trong tầm kiểm soát.', 'Orders, B2B, stock, and SocialFlow are all up to date.')}
                          </p>
                        </div>
                      ) : (
                        opsAlerts.map((alert) => (
                          <button
                            key={alert.id}
                            type="button"
                            onClick={() => {
                              setOpsAlertsOpen(false);
                              selectSection(alert.targetSection);
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-[#1C2C25] transition-colors flex items-start justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{alert.title}</p>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{alert.detail}</p>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold shrink-0 tabular-nums ${
                                alert.tone === 'rose'
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                                  : alert.tone === 'amber'
                                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                                    : alert.tone === 'sky'
                                      ? 'bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200'
                                      : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200'
                              }`}
                            >
                              {alert.count}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCmdPaletteOpen(true)}
              title={t('Tìm nhanh toàn hệ thống CMS & SocialFlow (Ctrl+K)', 'Quick Search CMS & SocialFlow (Ctrl+K)')}
              className="hidden md:inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#354E43] bg-white dark:bg-[#1E2E27] hover:border-[#00552B] dark:hover:border-[#D9BA78] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Tìm nhanh', 'Search')}</span>
              <kbd className="rounded bg-slate-100 dark:bg-[#0E1512] px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-300">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={() => downloadSitemapExcel()}
              title={t(
                `Xuất danh sách ${ROAR_SITEMAP_ROUTES.length} trang & đường dẫn hệ thống ra file Excel (Chỉ Admin)`,
                `Export all ${ROAR_SITEMAP_ROUTES.length} system pages & routes to Excel (Admin Only)`
              )}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#C6A667]/50 bg-[#C6A667]/15 hover:bg-[#C6A667]/25 text-xs font-bold text-[#141A16] dark:text-[#E6C57F] transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              <span className="hidden xl:inline">
                {t(`Excel ${ROAR_SITEMAP_ROUTES.length} trang`, `Excel (${ROAR_SITEMAP_ROUTES.length})`)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setUnifiedOpsOpen(true)}
              title={t('Mở Trung tâm Vận hành Hợp nhất (Alpha 4)', 'Open Unified Operations Center (Alpha 4)')}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#00552B]/40 bg-[#00552B]/10 hover:bg-[#00552B]/20 text-xs font-bold text-[#00552B] dark:text-[#C6A667] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{t('Vận hành hợp nhất', 'Unified Ops')}</span>
            </button>

            <button
              type="button"
              onClick={() => setWarRoomOpen(true)}
              title={t('Mở màn hình trực chiến War Room TV', 'Open War Room TV Executive Dashboard')}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#003D25] hover:bg-[#00552B] border border-[#C6A667]/40 text-xs font-bold text-[#C6A667] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Tv className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">War Room TV</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title={theme === 'dark' ? t('Chuyển sang chế độ Sáng', 'Switch to Light Mode') : t('Chuyển sang chế độ Tối', 'Switch to Dark Mode')}
              className="inline-flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#354E43] bg-white dark:bg-[#1E2E27] hover:border-[#00552B] dark:hover:border-[#D9BA78] text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-[#E5C98B] transition-colors cursor-pointer whitespace-nowrap"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 sm:w-3.5 sm:h-3.5" /> : <Moon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />}
              <span className="hidden sm:inline">{theme === 'dark' ? t('Chế độ sáng', 'Light') : t('Chế độ tối', 'Dark')}</span>
            </button>

            <div className="hidden sm:flex items-center border border-slate-200 dark:border-[#354E43] rounded-lg overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setLang('vi')}
                className={`px-2.5 py-1.5 font-semibold cursor-pointer transition-colors ${
                  lang === 'vi'
                    ? 'bg-[#00552B] dark:bg-[#0F7E47] text-white'
                    : 'bg-white dark:bg-[#1E2E27] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#273B32]'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1.5 font-semibold cursor-pointer transition-colors ${
                  lang === 'en'
                    ? 'bg-[#00552B] dark:bg-[#0F7E47] text-white'
                    : 'bg-white dark:bg-[#1E2E27] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#273B32]'
                }`}
              >
                EN
              </button>
            </div>

            <OperatingModeBadge className="hidden md:inline-flex" />

            <Link
              to="/erp"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-[11px] sm:text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t('ROAR ERP', 'ROAR ERP')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <Link
              to="/"
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#354E43] hover:border-[#00552B] dark:hover:border-[#D9BA78] text-[11px] sm:text-xs font-semibold text-[#00552B] dark:text-[#E5C98B] bg-white dark:bg-[#1E2E27] hover:bg-slate-50 dark:hover:bg-[#273B32] transition-colors whitespace-nowrap shrink-0"
            >
              <span className="hidden sm:inline">{t('Xem cửa hàng', 'Visit Store')}</span>
              <span className="sm:hidden">{t('Web', 'Site')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
          </div>
        </header>

        {/* Non-Sticky Mobile Quick Module Strip (Scrolls smoothly away so tables & forms get full screen height) */}
        <nav
          aria-label={t('Điều hướng nhanh CMS', 'Quick CMS navigation')}
          className="lg:hidden bg-white dark:bg-[#141F1A] border-b border-slate-200 dark:border-[#2A3D34] px-3.5 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x"
        >
          {navGroups.flatMap((g) => g.items).map((item) => {
            const active = resolvedSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`snap-start min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#00552B] dark:bg-[#0F7E47] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-[#1E2E27] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#283C33]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Section Body */}
        <main className="flex-1 p-3.5 sm:p-6 pb-10 max-w-[1440px] w-full mx-auto space-y-4 sm:space-y-6">
          <Suspense
            fallback={
              <div className="rounded-xl border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                {t('Đang tải phân hệ quản trị...', 'Loading admin module...')}
              </div>
            }
          >
          {/* 1. OVERVIEW DASHBOARD */}
          {resolvedSection === 'overview' && hasAdminPermission(user, 'overview') && (
            <div className="space-y-5">
              <AdminExecutiveMorningBrief
                orders={orders}
                products={products}
                inquiries={inquiries}
                customers={customers}
                promotions={promotions}
                onNavigate={selectSection}
                showToast={showToast}
              />
              <AdminProductionReadinessPanel onNavigate={selectSection} />
              <AdminOverviewDashboard
                overview={overview}
                user={user}
                onRefresh={loadAll}
                onSelectSection={selectSection}
                onCreateNewProduct={() => {
                  setEditingProduct(null);
                  selectSection('products');
                  setProductModalOpen(true);
                }}
              />
            </div>
          )}

          {/* 1B. STOREFRONT SUBPAGES EDITOR (TRANG CON WEBSITE) */}
          {resolvedSection === 'pages' && hasAdminPermission(user, 'pages') && (
            <PagesManagerSection
              pages={cmsPagesList}
              initialSlug={requestedPageSlug}
              mediaAssets={mediaAssets}
              onMediaUploaded={loadMedia}
              onSaved={loadAll}
            />
          )}

          {/* 2. WORDPRESS POSTS (BÀI VIẾT) */}
          {resolvedSection === 'posts' && hasAdminPermission(user, 'posts') && (
            <JournalManagerSection
              articles={articles}
              mediaAssets={mediaAssets}
              onRefresh={loadAll}
              onMediaUploaded={loadMedia}
              onOpenPagesManager={() => selectSection('pages')}
            />
          )}

          {/* 3. WORDPRESS MEDIA LIBRARY (THƯ VIỆN ẢNH) */}
          {resolvedSection === 'media' && hasAdminPermission(user, 'media') && (
            <MediaLibrarySection mediaAssets={mediaAssets} onRefresh={loadMedia} />
          )}

          {/* 4. WOOCOMMERCE PRODUCTS (SẢN PHẨM) */}
          {resolvedSection === 'products' && hasAdminPermission(user, 'products') && (
            <div className="space-y-3 sm:space-y-4">
              <AdminCatalogHealthAudit
                products={products}
                onEditProduct={(prod) => {
                  setEditingProduct(prod);
                  setProductModalOpen(true);
                }}
                showToast={showToast}
              />

              {/* Filter & Add Product Bar */}
              <div className="bg-white dark:bg-[#16221D] p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-[#2C4238] flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center gap-1.5 text-xs overflow-x-auto pb-0.5 sm:pb-0 no-scrollbar">
                  {[
                    { id: 'all', label: `${t('Tất cả', 'All')} (${products.length})` },
                    { id: 'roasted', label: `${t('Rang xay', 'Roasted')} (${products.filter((p) => productHasCategory(p, 'roasted')).length})` },
                    { id: 'roasted_beans', label: `${t('Hạt rang', 'Roasted Beans')} (${products.filter((p) => productHasCategory(p, 'roasted_beans')).length})` },
                    { id: 'drip_bag', label: `${t('Phin giấy', 'Drip Bag')} (${products.filter((p) => productHasCategory(p, 'drip_bag')).length})` },
                    { id: 'instant', label: `${t('Hòa tan', 'Instant')} (${products.filter((p) => productHasCategory(p, 'instant')).length})` },
                    { id: 'nuts_snacks_cacao', label: `${t('Hạt, Đồ ăn nhẹ & Cacao', 'Nuts & Cacao')} (${products.filter((p) => productHasCategory(p, 'nuts_snacks_cacao')).length})` },
                    { id: 'pepper', label: `${t('Tiêu Tây Nguyên', 'Pepper')} (${products.filter((p) => productHasCategory(p, 'pepper')).length})` },
                    { id: 'green_bean', label: `${t('Nhân xanh', 'Green')} (${products.filter((p) => productHasCategory(p, 'green_bean')).length})` },
                    { id: 'gift_voucher', label: `${t('Gift Voucher & Quà tặng', 'Gift Voucher & Merch')} (${products.filter((p) => productHasCategory(p, 'gift_voucher')).length})` },
                  ].map((tb) => (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => setProdCatFilter(tb.id as any)}
                      className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                        prodCatFilter === tb.id ? 'bg-[#00552B] text-white' : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                      }`}
                    >
                      {tb.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:flex-none">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={prodSearch}
                      onChange={(e) => setProdSearch(e.target.value)}
                      placeholder={t('Tìm tên SP, SKU, Barcode...', 'Search name, SKU, Barcode...')}
                      className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 dark:border-[#2C4238] rounded-lg w-full sm:w-56 dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(true)}
                    className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs font-bold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t('Xuất Excel / AI Studio', 'Export Excel / AI Studio')}</span>
                    {selectedExportProductIds.size > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#111111]/15 font-mono text-[10px]">
                        {selectedExportProductIds.size}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setProductModalOpen(true);
                    }}
                    className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t('Thêm SP', 'Add New')}
                  </button>
                </div>
              </div>

              {/* Quick Selected Products Export Bar */}
              {selectedExportProductIds.size > 0 && (
                <div className="bg-[#003D25] text-white border border-[#C6A667]/50 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs shadow-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileSpreadsheet className="w-4 h-4 text-[#F3D79B] shrink-0" />
                    <span className="font-semibold">
                      {t(
                        `Đang chọn ${selectedExportProductIds.size} sản phẩm · ${selectedExportSkuCount} mã SKU biến thể (giữ nguyên Barcode 893531280 gốc)`,
                        `Selected ${selectedExportProductIds.size} products · ${selectedExportSkuCount} variant SKUs (preserving canonical 893531280 barcodes)`
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={quickExportingSelected}
                      onClick={() => void handleQuickExportSelectedExcel()}
                      className="px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#b59454] disabled:opacity-50 text-[#111111] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {quickExportingSelected
                          ? t('Đang xuất...', 'Exporting...')
                          : t('Xuất Excel đã chọn ngay', 'Export Selected Excel Now')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('batch_labels')}
                      className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer"
                    >
                      {t('In tem GS1', 'Print GS1 Labels')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer"
                    >
                      {t('Chỉnh danh sách', 'Edit Selection')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedExportProductIds(new Set())}
                      className="px-2.5 py-1.5 rounded-lg border border-white/25 hover:bg-white/10 text-white/90 font-semibold cursor-pointer"
                    >
                      {t('Bỏ chọn', 'Clear')}
                    </button>
                  </div>
                </div>
              )}

              {/* Vietcombank Exchange Rate Sync Strip */}
              <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/60 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-bold text-[#003D25] dark:text-emerald-200">
                    {t('Tỉ giá Vietcombank (VCB):', 'Vietcombank Rate (VCB):')}
                  </span>{' '}
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#6EE7A8] tabular-nums">
                    1 USD = {vcbRate.toLocaleString('vi-VN')} ₫
                  </span>
                  {vcbRateInfo?.bankDateTime && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-2">({vcbRateInfo.bankDateTime})</span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={syncingVcbCatalog}
                  onClick={handleSyncCatalogVcbRates}
                  className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 text-[11px]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingVcbCatalog ? 'animate-spin' : ''}`} />
                  {syncingVcbCatalog
                    ? t('Đang quy đổi USD...', 'Syncing VCB...')
                    : t('Đồng bộ giá USD toàn bộ SP theo VCB', 'Sync All Products USD via VCB')}
                </button>
              </div>

              {/* Mobile Compact Product Cards */}
              <div className="md:hidden bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] divide-y divide-slate-100 dark:divide-[#263A31] text-xs">
                <div className="px-3 py-2 bg-slate-50 dark:bg-[#1D2D26] flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someFilteredSelected;
                      }}
                      onChange={toggleSelectAllFilteredProducts}
                      className="h-4 w-4 rounded border-slate-300 accent-[#00552B] cursor-pointer"
                    />
                    <span>
                      {t(`Chọn tất cả đang lọc (${filteredProducts.length})`, `Select all filtered (${filteredProducts.length})`)}
                    </span>
                  </label>
                  {selectedExportProductIds.size > 0 && (
                    <span className="font-mono text-[11px] font-bold text-[#00552B] dark:text-[#6EE7A8]">
                      {selectedExportProductIds.size} SP · {selectedExportSkuCount} SKU
                    </span>
                  )}
                </div>
                {filteredProducts.map((p) => (
                  <div
                    key={p.id}
                    className={`p-3 space-y-2.5 ${
                      selectedExportProductIds.has(p.id) ? 'bg-emerald-50/50 dark:bg-emerald-950/25' : ''
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedExportProductIds.has(p.id)}
                        onChange={() => toggleProductExportSelect(p.id)}
                        aria-label={`Select ${p.name_vi}`}
                        className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#00552B] cursor-pointer shrink-0"
                      />
                      <img
                        src={resolveMediaUrl(p.image_key)}
                        alt={p.name_vi}
                        className="w-11 aspect-[4/5] rounded-lg object-cover border border-slate-200 dark:border-[#2C4238] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(p);
                            setProductModalOpen(true);
                          }}
                          className="font-bold text-slate-900 dark:text-slate-50 text-left line-clamp-1 cursor-pointer"
                        >
                          {lang === 'en' ? p.name_en : p.name_vi}
                        </button>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {p.sku}
                          {p.sub_category ? ` (${p.sub_category})` : ''} ·{' '}
                          {resolveProductCategories(p)
                            .map((ck) => CATEGORY_LABELS_VI[ck] || getProductCategoryLabel(ck, lang, true))
                            .join(' + ')}
                        </p>
                        {p.barcode && (
                          <p className="text-[10px] font-mono text-[#00552B] dark:text-[#6EE7A8] truncate">
                            EAN-13: {p.barcode}
                          </p>
                        )}
                        {parsePackaging3DConfig(p.packaging_3d_json) && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#E8D5A8] text-[10px] font-mono font-semibold">
                            3D 360° · {parsePackaging3DConfig(p.packaging_3d_json)?.model === 'gift_box' ? t('Hộp quà', 'Gift Box') : t('Túi hạt', 'Pouch')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {hasAdminPermission(user, 'promotions') && (
                          <button
                            type="button"
                            onClick={() =>
                              launchSocialFlow({
                                tab: 'studio',
                                productId: String(p.id),
                                topic: `Giới thiệu ${p.name_vi} — Mẻ rang chuẩn vị ROAR COFFEE®`,
                              })
                            }
                            title={t('Tạo chiến dịch SocialFlow cho sản phẩm này', 'Promote in SocialFlow')}
                            className="p-1.5 rounded-md bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(p);
                            setProductModalOpen(true);
                          }}
                          className="px-2.5 py-1 border border-slate-200 dark:border-[#2C4238] rounded-md font-semibold text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer"
                        >
                          {t('Sửa', 'Edit')}
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 items-center">
                      <div>
                        <span className="block text-[10px] text-slate-400">{t('Giá (₫)', 'Price')}</span>
                        <VndInput
                          min={0}
                          defaultValue={p.price_vnd}
                          onBlurValue={(next) => {
                            if (next !== p.price_vnd) updateProductField(p.id, { price_vnd: next });
                          }}
                          className="w-full border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 font-mono font-semibold tabular-nums text-[11px]"
                        />
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400">{t('Kho', 'Stock')}</span>
                        <input
                          type="number"
                          defaultValue={p.inventory}
                          onBlur={(e) => {
                            const next = Number(e.target.value);
                            if (next !== p.inventory) updateProductField(p.id, { inventory: next });
                          }}
                          className="w-full border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 font-mono tabular-nums text-[11px]"
                        />
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400">{t('Trạng thái', 'Status')}</span>
                        <select
                          value={p.status}
                          onChange={(e) => updateProductField(p.id, { status: e.target.value })}
                          className="w-full border border-slate-200 dark:border-[#2C4238] rounded px-1.5 py-1 bg-white dark:bg-[#23362E] text-[11px] dark:text-slate-50"
                        >
                          {Object.entries(PRODUCT_STATUS_VI).map(([val, labelVi]) => (
                            <option key={val} value={val}>
                              {lang === 'en' ? val : labelVi}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop WooCommerce Products Table */}
              <div className="hidden md:block bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="p-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someFilteredSelected;
                          }}
                          onChange={toggleSelectAllFilteredProducts}
                          aria-label={t('Chọn tất cả sản phẩm đang lọc', 'Select all filtered products')}
                          className="h-4 w-4 rounded border-slate-300 accent-[#00552B] cursor-pointer"
                        />
                      </th>
                      <th className="p-3 text-left">{t('Sản phẩm & Mã SKU', 'Product & SKU')}</th>
                      <th className="p-3 text-left">{t('Danh mục & Loại hạt', 'Category')}</th>
                      <th className="p-3 text-right">{t('Giá bán (VND)', 'Price (VND)')}</th>
                      <th className="p-3 text-right">{t('Tồn kho', 'Inventory')}</th>
                      <th className="p-3 text-left">{t('Trạng thái', 'Status')}</th>
                      <th className="p-3 text-right">{t('Thao tác', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#263A31]">
                    {filteredProducts.map((p) => (
                      <tr
                        key={p.id}
                        className={`hover:bg-slate-50 dark:hover:bg-[#1E2E27] ${
                          selectedExportProductIds.has(p.id)
                            ? 'bg-emerald-50/55 dark:bg-emerald-950/30'
                            : 'dark:bg-[#1D2D26]/70'
                        }`}
                      >
                        <td className="p-3 text-center">
                          <input
                            type="checkbox"
                            checked={selectedExportProductIds.has(p.id)}
                            onChange={() => toggleProductExportSelect(p.id)}
                            aria-label={`Select ${p.name_vi}`}
                            className="h-4 w-4 rounded border-slate-300 accent-[#00552B] cursor-pointer"
                          />
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={resolveMediaUrl(p.image_key)}
                              alt={p.name_vi}
                              className="w-10 aspect-[4/5] rounded-lg object-cover border border-slate-200 dark:border-[#2C4238] shrink-0"
                            />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(p);
                                  setProductModalOpen(true);
                                }}
                                className="font-bold text-slate-900 dark:text-slate-50 hover:text-[#00552B] text-left cursor-pointer"
                              >
                                {lang === 'en' ? p.name_en : p.name_vi}
                              </button>
                              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                {p.sku}
                                {p.sub_category ? ` (${p.sub_category})` : ''}
                                {p.barcode ? ` · Barcode: ${p.barcode}` : ''}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {Array.isArray(p.pricing_tiers) && p.pricing_tiers.length > 0
                                  ? `${p.pricing_tiers.length} ${t('mức giá kg', 'kg tiers')}`
                                  : `${Array.isArray(p.variants) ? p.variants.length : 0} ${t('biến thể', 'variants')}`}{' '}
                                · {Array.isArray(p.gallery_images) ? p.gallery_images.length : 0} {t('ảnh phụ', 'gallery imgs')}
                                {parsePackaging3DConfig(p.packaging_3d_json)
                                  ? ` · 3D 360° (${parsePackaging3DConfig(p.packaging_3d_json)?.model === 'gift_box' ? t('Hộp quà', 'Gift Box') : t('Túi hạt', 'Pouch')})`
                                  : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap items-center gap-1">
                            {resolveProductCategories(p).map((ck, idx) => (
                              <span
                                key={ck}
                                className={
                                  idx === 0
                                    ? 'font-medium text-slate-800 dark:text-slate-100'
                                    : 'px-1.5 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] text-[10px] font-semibold'
                                }
                              >
                                {CATEGORY_LABELS_VI[ck] || getProductCategoryLabel(ck, lang)}
                              </span>
                            ))}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{localizeCoffeeType(p.coffee_type, lang)}</div>
                        </td>
                        <td className="p-3 text-right">
                          <VndInput
                            min={0}
                            defaultValue={p.price_vnd}
                            onBlurValue={(next) => {
                              if (next !== p.price_vnd) updateProductField(p.id, { price_vnd: next });
                            }}
                            className="w-32 text-right border border-slate-200 dark:border-[#2C4238] rounded-md px-2 py-1 font-mono font-semibold tabular-nums"
                          />
                          {Array.isArray(p.pricing_tiers) && p.pricing_tiers.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(p);
                                setProductModalOpen(true);
                              }}
                              className="block ml-auto mt-1 text-[10px] font-semibold text-[#00552B] dark:text-[#6EE7A8] hover:underline cursor-pointer"
                            >
                              {t('Sửa 5 mức giá kg', 'Edit 5 kg tiers')} →
                            </button>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <input
                            type="number"
                            defaultValue={p.inventory}
                            onBlur={(e) => {
                              const next = Number(e.target.value);
                              if (next !== p.inventory) updateProductField(p.id, { inventory: next });
                            }}
                            className="w-20 text-right border border-slate-200 dark:border-[#2C4238] rounded-md px-2 py-1 font-mono tabular-nums"
                          />
                        </td>
                        <td className="p-3">
                          <select
                            value={p.status}
                            onChange={(e) => updateProductField(p.id, { status: e.target.value })}
                            className="border border-slate-200 dark:border-[#2C4238] rounded-md px-2 py-1 bg-white dark:bg-[#23362E] dark:text-slate-50"
                          >
                            {Object.entries(PRODUCT_STATUS_VI).map(([val, labelVi]) => (
                              <option key={val} value={val}>
                                {lang === 'en' ? val : labelVi}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          {archiveOfferProdId === p.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p.id, true)}
                                className="px-2.5 py-1 bg-amber-600 text-white rounded font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Archive className="w-3 h-3" />
                                {t('Lưu trữ (ẩn)', 'Archive')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setArchiveOfferProdId(null)}
                                className="px-2 py-1 border border-slate-200 dark:border-[#2C4238] rounded bg-white dark:bg-[#16221D] cursor-pointer"
                              >
                                {t('Hủy', 'Cancel')}
                              </button>
                            </div>
                          ) : confirmDeleteProdId === p.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p.id, false)}
                                className="px-2.5 py-1 bg-red-600 text-white rounded font-semibold cursor-pointer"
                              >
                                {t('Xác nhận xóa', 'Delete')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProdId(null)}
                                className="px-2 py-1 border border-slate-200 dark:border-[#2C4238] rounded bg-white dark:bg-[#16221D] cursor-pointer"
                              >
                                {t('Hủy', 'Cancel')}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              {hasAdminPermission(user, 'promotions') && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    launchSocialFlow({
                                      tab: 'studio',
                                      productId: String(p.id),
                                      topic: `Giới thiệu ${p.name_vi} — Mẻ rang mới ROAR COFFEE®`,
                                    })
                                  }
                                  className="px-2 py-1.5 rounded-md bg-[#00552B]/10 hover:bg-[#00552B] text-[#00552B] hover:text-white dark:bg-[#C6A667]/20 dark:text-[#C6A667] dark:hover:bg-[#C6A667] dark:hover:text-[#111111] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                                  title={t('Đẩy nhanh sang SocialFlow AI Studio để tạo bài đăng', 'Promote in SocialFlow AI Studio')}
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>SocialFlow</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(p);
                                  setProductModalOpen(true);
                                }}
                                className="px-2.5 py-1.5 border border-slate-200 dark:border-[#2C4238] rounded-md hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                {t('Sửa', 'Edit')}
                              </button>
                              <Link
                                to={`/product/${p.slug}`}
                                className="p-1.5 border border-slate-200 dark:border-[#2C4238] rounded-md hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] text-slate-600 dark:text-slate-300 inline-flex items-center"
                                title={t('Xem trang sản phẩm', 'View Product')}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProdId(p.id)}
                                className="p-1.5 border border-slate-200 dark:border-[#2C4238] rounded-md hover:bg-red-50 dark:hover:bg-red-950/60 dark:bg-red-950/50 text-red-600 dark:text-red-400 cursor-pointer"
                                title={t('Xóa hoặc Lưu trữ sản phẩm', 'Delete or Archive')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. SHOPEE SELLER CENTER STYLE ORDERS (ĐƠN HÀNG & GIẢI QUYẾT ĐƠN) */}
          {resolvedSection === 'orders' && hasAdminPermission(user, 'orders') && (
            <div className="space-y-3 sm:space-y-4">
              {/* Shopee-style Segmented Status Tabs (Single-row scroll on mobile) */}
              <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-1.5 sm:p-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap text-xs">
                <button
                  type="button"
                  onClick={() => setOrderStatusFilter('all')}
                  className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    orderStatusFilter === 'all'
                      ? 'bg-[#00552B] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C]'
                  }`}
                >
                  {t('Tất cả', 'All')} ({orders.length})
                </button>
                {[
                  { id: 'Pending', vi: 'Chờ duyệt' },
                  { id: 'Confirmed', vi: 'Đã duyệt' },
                  { id: 'Processing', vi: 'Đóng gói' },
                  { id: 'Shipping', vi: 'Đang giao' },
                  { id: 'Completed', vi: 'Hoàn thành' },
                  { id: 'Cancelled', vi: 'Đã hủy' },
                  { id: 'Returned', vi: 'Hoàn trả' },
                ].map((tab) => {
                  const count = orders.filter((o) => o.order_status === tab.id).length;
                  const active = orderStatusFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOrderStatusFilter(tab.id)}
                      className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        active ? 'bg-[#00552B] text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C]'
                      }`}
                    >
                      <span>{lang === 'vi' ? tab.vi : localizeOrderStatus(tab.id, lang)}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums ${
                          active
                            ? 'bg-white/20 text-white'
                            : tab.id === 'Pending' && count > 0
                              ? 'bg-amber-100 dark:bg-amber-900/45 text-amber-800 dark:text-amber-300'
                              : 'bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search & Payment Filter Bar */}
              <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-3 sm:p-3.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 text-xs">
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder={t(
                      'Tìm mã đơn hàng, SĐT, email, tên khách, vận đơn hoặc SKU...',
                      'Search order #, phone, email, customer, tracking, or SKU...'
                    )}
                    className="w-full pl-9 pr-3 py-2 border border-slate-200 dark:border-[#2C4238] rounded-lg focus:outline-none focus:border-[#00552B]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">{t('Thanh toán:', 'Payment:')}</span>
                  <select
                    value={orderPaymentFilter}
                    onChange={(e) => setOrderPaymentFilter(e.target.value)}
                    className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 bg-white dark:bg-[#23362E] font-medium dark:text-slate-50"
                  >
                    <option value="all">{t('Tất cả trạng thái thanh toán', 'All Payment Statuses')}</option>
                    {PAYMENT_STATUS_LIST.map((pst) => (
                      <option key={pst} value={pst}>
                        {localizePaymentStatus(pst, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bulk Order Actions, Carrier CSV Export & Batch Packing Slips */}
              <Suspense fallback={null}>
                <AdminBulkOrderBar
                  filteredOrders={filteredOrders}
                  selectedIds={selectedOrderIds}
                  onChangeSelectedIds={setSelectedOrderIds}
                  onReload={loadAll}
                  apiFetch={apiFetch}
                  showToast={showToast}
                />
              </Suspense>

              {/* Order Cards Stream */}
              {filteredOrders.length === 0 ? (
                <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t('Không có đơn hàng nào khớp bộ lọc hiện tại.', 'No orders matched your current filters.')}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredOrders.map((o) => {
                    const trackingVal = trackingDrafts[o.id] ?? (o.tracking_code || '');
                    const isOrderSelected = selectedOrderIds.has(o.id);
                    const statusColor =
                      o.order_status === 'Completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : o.order_status === 'Pending'
                          ? 'bg-amber-100 text-amber-800'
                          : o.order_status === 'Confirmed'
                            ? 'bg-sky-100 text-sky-800'
                            : o.order_status === 'Processing'
                              ? 'bg-indigo-100 text-indigo-800'
                              : o.order_status === 'Shipping'
                                ? 'bg-blue-100 text-blue-800'
                                : o.order_status === 'Returned'
                                  ? 'bg-orange-100 text-orange-800'
                                  : 'bg-red-100 text-red-700';

                    const payColor =
                      o.payment_status === 'paid'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : o.payment_status === 'pending_verification'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : o.payment_status === 'refunded'
                            ? 'bg-slate-100 text-slate-600 border-slate-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200';

                    return (
                      <div
                        key={o.id}
                        className={`bg-white dark:bg-[#16221D] rounded-xl border overflow-hidden shadow-xs transition-colors ${
                          isOrderSelected
                            ? 'border-[#00552B] ring-1 ring-[#00552B]/30 dark:border-[#6EE7A8]'
                            : 'border-slate-200 dark:border-[#2C4238]'
                        }`}
                      >
                        {/* Shopee Card Header */}
                        <div className="bg-slate-50 dark:bg-[#1D2D26]/90 px-4 py-3 border-b border-slate-200 dark:border-[#2C4238] flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex flex-wrap items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isOrderSelected}
                              onChange={() => {
                                setSelectedOrderIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(o.id)) next.delete(o.id);
                                  else next.add(o.id);
                                  return next;
                                });
                              }}
                              aria-label={t(`Chọn đơn ${o.order_number}`, `Select order ${o.order_number}`)}
                              className="w-4 h-4 rounded border-slate-300 text-[#00552B] accent-[#00552B] cursor-pointer"
                            />
                            <span className="font-bold text-slate-900 dark:text-slate-50">{o.customer_name}</span>
                            <span className="text-slate-500 dark:text-slate-400">{o.customer_phone} · {o.customer_email}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-[#2A4036]/70 font-mono text-[10px] uppercase font-bold text-slate-700 dark:text-slate-200">
                              {o.payment_method}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#00552B] dark:text-[#6EE7A8]">{o.order_number}</span>
                            <span className="text-slate-400 tabular-nums">{String(o.created_at || '').slice(0, 16)}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${payColor}`}>
                              {localizePaymentStatus(o.payment_status, lang)}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusColor}`}>
                              {localizeOrderStatus(o.order_status, lang)}
                            </span>
                          </div>
                        </div>

                        {/* Card Body: Line Items + Delivery Summary */}
                        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center text-xs">
                          <div className="lg:col-span-6 space-y-2.5">
                            {(o.items || []).map((it: any) => (
                              <div key={it.id} className="flex items-center gap-3">
                                <img
                                  src={resolveMediaUrl(it.product_image_key || 'product_robusta_house')}
                                  alt={it.product_name_vi}
                                  className="w-11 aspect-[4/5] rounded-lg object-cover border border-slate-200 dark:border-[#2C4238] shrink-0"
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="font-semibold text-slate-900 dark:text-slate-50 truncate">
                                    {lang === 'en' ? it.product_name_en : it.product_name_vi}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {it.sku} · {localizeVariantLabel(it.variant_label, lang)} ·{' '}
                                    {it.unit === 'kg'
                                      ? `${it.quantity} kg (${Number(it.unit_price_vnd || 0).toLocaleString()} ₫/kg)`
                                      : `×${it.quantity}`}
                                  </p>
                                </div>
                                <span className="font-mono font-semibold text-slate-800 dark:text-slate-100 tabular-nums shrink-0">
                                  {it.line_total_vnd.toLocaleString()} ₫
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="lg:col-span-3 space-y-1 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-[#23352D] pt-3 lg:pt-0 lg:pl-4">
                            <p className="text-slate-500 dark:text-slate-400 font-semibold">{t('Giao nhận & Ghi chú', 'Shipping & Notes')}</p>
                            <p className="text-slate-700 dark:text-slate-200 line-clamp-2">{o.shipping_address}</p>
                            {o.tracking_code && (
                              <p className="font-mono text-[#00552B] dark:text-[#6EE7A8] font-semibold">
                                {t('Mã vận đơn:', 'Tracking:')} {o.tracking_code}
                              </p>
                            )}
                            {o.notes && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 bg-slate-50 dark:bg-[#1D2D26] p-1.5 rounded border border-slate-200 dark:border-[#2C4238]/60">
                                {o.notes}
                              </p>
                            )}
                            {Boolean(o.require_invoice) && (
                              <div className="text-[11px] bg-amber-50 dark:bg-amber-950/50/80 border border-amber-200 dark:border-amber-700/60/80 rounded p-2 space-y-0.5 text-slate-700 dark:text-slate-200">
                                <span className="inline-block px-1.5 py-0.5 rounded bg-amber-200/70 text-amber-900 font-bold text-[10px]">
                                  {t('Xuất Hóa Đơn VAT', 'VAT Invoice')}
                                </span>
                                <p className="font-semibold text-slate-900 dark:text-slate-50">{o.invoice_company_name}</p>
                                <p className="font-mono text-[10px]">MST: {o.invoice_tax_id}</p>
                                <p className="text-[10px] text-slate-600 dark:text-slate-300 line-clamp-2">{o.invoice_company_address}</p>
                                {o.invoice_email && <p className="text-[10px] text-slate-600 dark:text-slate-300">{o.invoice_email}</p>}
                              </div>
                            )}
                          </div>

                          <div className="lg:col-span-3 flex flex-col lg:items-end gap-1 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-[#23352D] pt-3 lg:pt-0 lg:pl-4">
                            <span className="text-slate-500 dark:text-slate-400">{t('Tổng thu đơn hàng', 'Order Total')}</span>
                            <span className="text-lg font-bold font-mono text-[#00552B] dark:text-[#6EE7A8] tabular-nums">
                              {o.total.toLocaleString()} ₫
                            </span>
                            {o.points_awarded > 0 && (
                              <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium tabular-nums">
                                +{o.points_awarded} {t('điểm thưởng', 'pts')}
                              </span>
                            )}
                            <div className="flex items-center gap-1.5 mt-1 w-full lg:w-auto">
                              <input
                                type="text"
                                value={trackingVal}
                                onChange={(e) => setTrackingDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))}
                                placeholder={t('Mã vận đơn GHN...', 'Tracking #...')}
                                className="flex-1 lg:w-32 border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-[11px] font-mono"
                              />
                              <button
                                type="button"
                                onClick={() => updateOrderRecord(o.id, { trackingCode: trackingVal })}
                                className="px-2 py-1 bg-slate-100 dark:bg-[#22342C] hover:bg-slate-200 dark:hover:bg-[#2D453A] rounded text-[11px] font-semibold cursor-pointer"
                              >
                                {t('Lưu', 'Save')}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Shopee Seller Center 1-Click Action Footer */}
                        {(() => {
                          const hasGiftDispatches = Array.isArray((o as any).gift_dispatches) && (o as any).gift_dispatches.length > 0;
                          const isVoucherItemOrder =
                            hasGiftDispatches ||
                            (Array.isArray(o.items) &&
                              o.items.some((it: any) =>
                                /voucher|evoucher|e-voucher|gift/i.test(`${it.sku || ''} ${it.product_name_vi || ''}`)
                              ));
                          const isVoucherPendingUnlock =
                            isVoucherItemOrder &&
                            o.order_status !== 'Cancelled' &&
                            o.order_status !== 'Returned' &&
                            (o.payment_status !== 'paid' && o.payment_status !== 'paid_wallet');

                          return (
                        <div className="px-4 py-3 bg-slate-50 dark:bg-[#1D2D26]/50 border-t border-slate-100 dark:border-[#23352D] flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            {isVoucherPendingUnlock && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderRecord(o.id, {
                                    orderStatus: 'Completed',
                                    paymentStatus: 'paid',
                                    resolutionNote: t(
                                      'Đã đối soát thanh toán & mở khóa cấp mã E-Voucher điện tử cho khách hàng.',
                                      'Payment reconciled & electronic E-Voucher code(s) unlocked for customer.'
                                    ),
                                  })
                                }
                                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {t('Duyệt thanh toán & Cấp mã E-Voucher', 'Approve Payment & Issue E-Voucher')}
                              </button>
                            )}
                            {o.order_status === 'Pending' && !isVoucherPendingUnlock && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderRecord(o.id, {
                                    orderStatus: 'Confirmed',
                                    resolutionNote: t('Quản trị viên đã duyệt đơn hàng.', 'Admin approved the order.'),
                                  })
                                }
                                className="px-3.5 py-1.5 bg-[#00552B] hover:bg-[#003D25] text-white font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {t('Duyệt đơn ngay', 'Approve Order')}
                              </button>
                            )}
                            {o.order_status === 'Confirmed' && !isVoucherPendingUnlock && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderRecord(o.id, {
                                    orderStatus: 'Processing',
                                    resolutionNote: t('Đơn hàng đang được rang xay & đóng gói.', 'Order moved to roasting & packing.'),
                                  })
                                }
                                className="px-3.5 py-1.5 bg-[#00552B] hover:bg-[#003D25] text-white font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <PackageCheck className="w-3.5 h-3.5" />
                                {t('Chuẩn bị & Đóng gói', 'Pack Order')}
                              </button>
                            )}
                            {o.order_status === 'Processing' && (
                              <button
                                type="button"
                                onClick={() => openResolutionModal(o, 'Shipping')}
                                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Truck className="w-3.5 h-3.5" />
                                {t('Bàn giao vận chuyển', 'Hand Over to Courier')}
                              </button>
                            )}
                            {o.order_status === 'Shipping' && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderRecord(o.id, {
                                    orderStatus: 'Completed',
                                    paymentStatus: 'paid',
                                    resolutionNote: t('Đã giao thành công & hoàn tất đơn hàng.', 'Delivered & completed.'),
                                  })
                                }
                                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {t('Xác nhận hoàn tất', 'Mark Completed')}
                              </button>
                            )}
                            {o.payment_status !== 'paid' &&
                              o.payment_status !== 'paid_wallet' &&
                              o.order_status !== 'Cancelled' &&
                              o.order_status !== 'Returned' &&
                              !isVoucherPendingUnlock && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateOrderRecord(o.id, {
                                      paymentStatus: 'paid',
                                      resolutionNote: t('Đã đối soát & xác nhận thanh toán thành công.', 'Payment verified & settled.'),
                                    })
                                  }
                                  className="px-3 py-1.5 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700/60 font-semibold rounded-lg cursor-pointer"
                                >
                                  {t('Xác nhận đã thu tiền', 'Confirm Payment')}
                                </button>
                              )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPrintingOrder(o)}
                              className="px-3 py-1.5 border border-slate-300 dark:border-[#3E5C4E] bg-white dark:bg-[#16221D] hover:border-[#00552B] text-slate-800 dark:text-slate-100 font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
                              {t('In 80mm / A5', 'Print 80mm / A5')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openResolutionModal(o)}
                              className="px-3.5 py-1.5 border border-slate-300 dark:border-[#3E5C4E] bg-white dark:bg-[#16221D] hover:border-[#00552B] text-slate-800 dark:text-slate-100 font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
                              {t('Xem & Giải quyết đơn', 'Inspect & Resolve')}
                            </button>
                          </div>
                        </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 6. CUSTOMERS & LOYALTY + DIRECT NOTIFICATIONS */}
          {resolvedSection === 'customers' && hasAdminPermission(user, 'customers') && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#16221D] p-4 rounded-xl border border-slate-200 dark:border-[#2C4238] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    {t('Thành viên, Điểm thưởng & Thông báo Khách hàng', 'Members, Loyalty Points & Customer Notifications')}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t(
                      'Điều chỉnh hạng thành viên, cộng điểm thủ công hoặc gửi thông báo khuyến mãi trực tiếp vào hộp thư tài khoản khách hàng.',
                      'Adjust member tiers, award points, or push promotions directly to customer notification inboxes.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNotifyCategory('promo');
                    setNotifyModalTarget({ id: 'all', name: t('Tất cả khách hàng thành viên', 'All Customer Accounts') });
                  }}
                  className="px-4 py-2 bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {t('Gửi thông báo tất cả khách hàng', 'Broadcast to All Customers')}
                </button>
              </div>

              <AdminCustomerRfmPanel
                customers={customers}
                orders={orders}
                showToast={showToast}
              />

              {loyaltySettings && (
                <form
                  onSubmit={saveLoyaltyPolicy}
                  className="bg-white dark:bg-[#16221D] p-5 rounded-xl border border-slate-200 dark:border-[#2C4238] grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs items-end"
                >
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">{t('Điểm / 10.000đ', 'Points / 10k VND')}</label>
                    <input
                      type="number"
                      value={loyaltySettings.points_per_10k_vnd}
                      onChange={(e) => setLoyaltySettings({ ...loyaltySettings, points_per_10k_vnd: Number(e.target.value) })}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 font-mono tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">{t('Giá trị 1 điểm (VND)', 'VND / Point')}</label>
                    <VndInput
                      min={0}
                      suffix="₫"
                      value={loyaltySettings.vnd_per_point}
                      onValueChange={(val) => setLoyaltySettings({ ...loyaltySettings, vnd_per_point: Math.max(0, Number(val || 0)) })}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 font-mono font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">{t('Hạn sử dụng (Ngày)', 'Expiry (Days)')}</label>
                    <input
                      type="number"
                      value={loyaltySettings.expiration_days}
                      onChange={(e) => setLoyaltySettings({ ...loyaltySettings, expiration_days: Number(e.target.value) })}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 font-mono tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">{t('Giảm tối đa (%)', 'Max Redeem %')}</label>
                    <input
                      type="number"
                      value={loyaltySettings.max_redeem_percent}
                      onChange={(e) => setLoyaltySettings({ ...loyaltySettings, max_redeem_percent: Number(e.target.value) })}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 font-mono tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <button type="submit" className="py-2 px-4 bg-[#00552B] text-white font-semibold rounded-lg cursor-pointer">
                    {t('Lưu chính sách điểm', 'Save Policy')}
                  </button>
                </form>
              )}

              <AdminWalletPointsPanel onGoProducts={() => { setProdCatFilter('gift_voucher'); selectSection('products'); }} />

              {/* Search, Filter & Refresh Customer List */}
              {(() => {
                const q = customerSearch.trim().toLowerCase();
                const filteredCustomers = customers.filter((c) => {
                  if (customerFilter === 'with_orders' && Number(c.orderCount || 0) <= 0) return false;
                  if (customerFilter === 'members' && c.role === 'admin') return false;
                  if (customerFilter === 'b2b' && c.role !== 'b2b_partner') return false;
                  if (!q) return true;
                  return (
                    String(c.full_name || '').toLowerCase().includes(q) ||
                    String(c.email || '').toLowerCase().includes(q) ||
                    String(c.phone || '').toLowerCase().includes(q) ||
                    String(c.member_code || '').toLowerCase().includes(q)
                  );
                });

                return (
                  <>
                    {/* Member Management Mode Switcher: Directory + Password Reset / Saved Games / Saved Recipes */}
                    <div className="bg-white dark:bg-[#16221D] p-3 rounded-xl border border-slate-200 dark:border-[#2C4238] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setMemberSubView('directory')}
                          className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            memberSubView === 'directory'
                              ? 'bg-[#00552B] text-white'
                              : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>{t('Thành viên & Cấp lại Mật khẩu', 'Members & Password Reset')}</span>
                          <span className="font-mono text-[11px] opacity-85">({customers.length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMemberSubView('games')}
                          className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            memberSubView === 'games'
                              ? 'bg-[#00552B] text-white'
                              : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                          }`}
                        >
                          <Gamepad2 className="w-3.5 h-3.5" />
                          <span>{t('Kho Games Thành viên (Chơi tiếp)', 'Member Games Archive')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMemberSubView('recipes')}
                          className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            memberSubView === 'recipes'
                              ? 'bg-[#00552B] text-white'
                              : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                          }`}
                        >
                          <Coffee className="w-3.5 h-3.5" />
                          <span>{t('Công thức Thi pha chế đã lưu', 'Saved Brew Recipes')}</span>
                        </button>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('Cấp lại mật khẩu, tra cứu công thức & mở lại game đã chơi', 'Reset passwords, search recipes & resume games')}
                      </span>
                    </div>

                    {memberSubView !== 'directory' ? (
                      <AdminGlobalMemberVaultPanel mode={memberSubView} />
                    ) : (
                    <>
                    <AdminCustomerExportPanel
                      customers={customers}
                      filteredCustomers={filteredCustomers}
                      siteSettings={siteSettings}
                      onSettingsUpdated={(next) => setSiteSettings(next)}
                    />

                    <div className="bg-white dark:bg-[#16221D] p-3.5 rounded-xl border border-slate-200 dark:border-[#2C4238] flex flex-wrap items-center justify-between gap-2.5">
                      <div className="relative flex-1 min-w-[220px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          value={customerSearch}
                          onChange={(e) => setCustomerSearch(e.target.value)}
                          placeholder={t('Tìm theo tên, email, SĐT, mã thành viên...', 'Search name, email, phone, member ID...')}
                          className="w-full pl-8 pr-3 py-1.5 border border-slate-200 dark:border-[#2C4238] rounded-lg text-xs focus:outline-none focus:border-[#00552B] dark:bg-[#23362E] dark:text-slate-50"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        {[
                          { key: 'all', vi: `Tất cả (${customers.length})`, en: `All (${customers.length})` },
                          {
                            key: 'members',
                            vi: `Khách hàng (${customers.filter((x) => x.role !== 'admin').length})`,
                            en: `Customers (${customers.filter((x) => x.role !== 'admin').length})`,
                          },
                          {
                            key: 'with_orders',
                            vi: `Đã mua hàng (${customers.filter((x) => Number(x.orderCount || 0) > 0).length})`,
                            en: `With Orders (${customers.filter((x) => Number(x.orderCount || 0) > 0).length})`,
                          },
                          {
                            key: 'b2b',
                            vi: `B2B (${customers.filter((x) => x.role === 'b2b_partner').length})`,
                            en: `B2B (${customers.filter((x) => x.role === 'b2b_partner').length})`,
                          },
                        ].map((tab) => (
                          <button
                            key={tab.key}
                            type="button"
                            onClick={() => setCustomerFilter(tab.key as any)}
                            className={`px-2.5 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                              customerFilter === tab.key
                                ? 'bg-[#00552B] text-white'
                                : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                            }`}
                          >
                            {t(tab.vi, tab.en)}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            loadAll();
                            showToast(t('Đã cập nhật danh sách khách hàng mới nhất', 'Customer list refreshed'));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26] font-medium cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{t('Làm mới', 'Refresh')}</span>
                        </button>
                      </div>
                    </div>

                    {/* Mobile Compact Customer Cards */}
                    <div className="md:hidden bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] divide-y divide-slate-100 dark:divide-[#263A31] text-xs">
                      {filteredCustomers.map((c) => (
                        <div key={c.id} className="p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-slate-50 truncate">{c.full_name}</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {c.member_code} · {c.email}
                              </p>
                              {c.phone && <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">{c.phone}</p>}
                            </div>
                            <div className="text-right shrink-0 font-mono tabular-nums">
                              <span className="font-bold text-[#00552B] dark:text-[#6EE7A8] block">{Number(c.wallet_balance_vnd || 0).toLocaleString('vi-VN')} ₫</span>
                              <span className="text-[11px] font-semibold text-amber-600 block">{c.points.available} pts</span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400">{c.orderCount || 0} {t('đơn', 'ord')}</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-1.5 pt-1">
                            <select
                              value={normalizeMembershipTierName(c.tier)}
                              onChange={(e) => adjustCustomer(c.id, e.target.value, 0)}
                              className="border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 bg-white dark:bg-[#23362E] text-[11px] dark:text-slate-50"
                            >
                              {[
                                { val: 'ROAR Member', labelVi: 'Thành viên ROAR' },
                                { val: 'ROAR Silver', labelVi: 'ROAR Bạc' },
                                { val: 'ROAR Gold', labelVi: 'ROAR Vàng' },
                                { val: 'ROAR Reserve', labelVi: 'ROAR Thượng Hạng' },
                              ].map((tr) => (
                                <option key={tr.val} value={tr.val}>
                                  {lang === 'en' ? tr.val : tr.labelVi}
                                </option>
                              ))}
                            </select>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => adjustCustomer(c.id, normalizeMembershipTierName(c.tier), 50)}
                                className="px-2 py-1 bg-slate-100 dark:bg-[#22342C] rounded font-mono text-[11px] cursor-pointer"
                              >
                                +50
                              </button>
                              <button
                                type="button"
                                onClick={() => setMemberVaultTarget(c)}
                                className="px-2 py-1 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300 rounded font-semibold inline-flex items-center gap-1 text-[11px] cursor-pointer"
                              >
                                <Gamepad2 className="w-3 h-3" />
                                {t('Game/CT', 'Vault')} ({Number(c.savedGamesCount || 0) + Number(c.savedRecipesCount || 0)})
                              </button>
                              <button
                                type="button"
                                disabled={c.role === 'admin' && (!hasAdminPermission(user, 'team') || (c.admin_role === 'super_admin' && !isActorSuperAdmin))}
                                onClick={() =>
                                  setResetPasswordTarget({
                                    id: c.id,
                                    email: c.email,
                                    fullName: c.full_name,
                                    role: c.role,
                                    adminRole: c.admin_role,
                                    memberCode: c.member_code,
                                  })
                                }
                                className="px-2 py-1 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 rounded font-semibold inline-flex items-center gap-1 text-[11px] cursor-pointer disabled:opacity-40"
                              >
                                <KeyRound className="w-3 h-3" />
                                {c.has_password === false ? t('Cấp MK', 'Set Pass') : t('Cấp lại MK', 'Reset Pass')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setNotifyCategory('promo');
                                  setNotifyModalTarget({ id: c.id, name: c.full_name, email: c.email });
                                }}
                                className="px-2.5 py-1 bg-[#00552B]/10 text-[#00552B] dark:text-[#6EE7A8] rounded font-semibold inline-flex items-center gap-1 text-[11px] cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                {t('Nhắn', 'Notify')}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                      {filteredCustomers.length === 0 && (
                        <div className="p-6 text-center text-slate-500 dark:text-slate-400">
                          {t('Chưa có khách hàng phù hợp với bộ lọc.', 'No customers match the current filter.')}
                        </div>
                      )}
                    </div>

                    <div className="hidden md:block bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300">
                          <tr>
                            <th className="p-3 text-left">{t('Mã TV', 'Member ID')}</th>
                            <th className="p-3 text-left">{t('Họ tên, SĐT & Email', 'Customer')}</th>
                            <th className="p-3 text-right">{t('Đơn hàng & Tổng chi', 'Orders & Spend')}</th>
                            <th className="p-3 text-left">{t('Hạng thành viên', 'Tier')}</th>
                            <th className="p-3 text-right">{t('Số dư Ví ROAR', 'ROAR Wallet')}</th>
                            <th className="p-3 text-right">{t('Điểm khả dụng', 'Available Pts')}</th>
                            <th className="p-3 text-right">{t('Thao tác & Thông báo', 'Actions & Notify')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#263A31]">
                          {filteredCustomers.map((c) => (
                            <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26]/70">
                              <td className="p-3">
                                <span className="font-mono font-semibold block">{c.member_code}</span>
                                {c.created_at && (
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    {String(c.created_at).slice(0, 10)}
                                  </span>
                                )}
                              </td>
                              <td className="p-3">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-900 dark:text-slate-50">{c.full_name}</span>
                                  {c.role === 'admin' && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-[#2A4036] text-slate-700 dark:text-slate-200 text-[10px] font-semibold">
                                      Admin
                                    </span>
                                  )}
                                  {c.role === 'b2b_partner' && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/45 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                                      B2B
                                    </span>
                                  )}
                                </div>
                                <div className="text-slate-500 dark:text-slate-400">
                                  {c.email}
                                  {c.phone ? ` · ${c.phone}` : ''}
                                </div>
                              </td>
                              <td className="p-3 text-right font-mono tabular-nums">
                                <div className="font-semibold text-slate-800 dark:text-slate-100">{c.orderCount || 0} {t('đơn', 'orders')}</div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">{(c.totalSpent || 0).toLocaleString()} ₫</div>
                              </td>
                              <td className="p-3">
                                <select
                                  value={normalizeMembershipTierName(c.tier)}
                                  onChange={(e) => adjustCustomer(c.id, e.target.value, 0)}
                                  className="border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 bg-white dark:bg-[#23362E] dark:text-slate-50"
                                >
                                  {[
                                    { val: 'ROAR Member', labelVi: 'Thành viên ROAR' },
                                    { val: 'ROAR Silver', labelVi: 'ROAR Bạc' },
                                    { val: 'ROAR Gold', labelVi: 'ROAR Vàng' },
                                    { val: 'ROAR Reserve', labelVi: 'ROAR Thượng Hạng' },
                                  ].map((tr) => (
                                    <option key={tr.val} value={tr.val}>
                                      {lang === 'en' ? tr.val : tr.labelVi}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="p-3 text-right font-mono font-bold text-[#00552B] dark:text-[#6EE7A8] tabular-nums whitespace-nowrap">
                                {Number(c.wallet_balance_vnd || 0).toLocaleString('vi-VN')} ₫
                              </td>
                              <td className="p-3 text-right font-mono font-bold tabular-nums">{c.points.available}</td>
                              <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                                <button
                                  type="button"
                                  onClick={() => adjustCustomer(c.id, normalizeMembershipTierName(c.tier), 50)}
                                  className="px-2.5 py-1 bg-slate-100 dark:bg-[#22342C] hover:bg-slate-200 dark:hover:bg-[#2D453A] rounded font-mono cursor-pointer"
                                >
                                  +50 {t('điểm', 'pts')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setMemberVaultTarget(c)}
                                  title={t('Xem công thức đã lưu & games đã chơi để mở chơi tiếp', 'Inspect saved recipes & played games')}
                                  className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300 rounded font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <Gamepad2 className="w-3 h-3" />
                                  <span>{t('Game & CT', 'Vault')}</span>
                                  {(Number(c.savedGamesCount || 0) + Number(c.savedRecipesCount || 0)) > 0 && (
                                    <span className="font-mono text-[10px]">
                                      ({Number(c.savedGamesCount || 0)}/{Number(c.savedRecipesCount || 0)})
                                    </span>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={c.role === 'admin' && (!hasAdminPermission(user, 'team') || (c.admin_role === 'super_admin' && !isActorSuperAdmin))}
                                  onClick={() =>
                                    setResetPasswordTarget({
                                      id: c.id,
                                      email: c.email,
                                      fullName: c.full_name,
                                      role: c.role,
                                      adminRole: c.admin_role,
                                      memberCode: c.member_code,
                                    })
                                  }
                                  title={t('Cấp lại mật khẩu đăng nhập cho thành viên', 'Manually reset member password')}
                                  className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 border border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 rounded font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <KeyRound className="w-3 h-3" />
                                  {c.has_password === false ? t('Cấp MK', 'Set Pass') : t('Cấp lại MK', 'Reset Pass')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNotifyCategory('promo');
                                    setNotifyModalTarget({ id: c.id, name: c.full_name, email: c.email });
                                  }}
                                  className="px-2.5 py-1 bg-[#00552B]/10 hover:bg-[#00552B] text-[#00552B] hover:text-white rounded font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <Send className="w-3 h-3" />
                                  {t('Gửi thông báo', 'Notify')}
                                  {c.unreadNotifications > 0 && (
                                    <span className="ml-0.5 px-1 rounded-full bg-amber-500 text-white text-[9px] font-mono">
                                      {c.unreadNotifications}
                                    </span>
                                  )}
                                </button>
                              </td>
                            </tr>
                          ))}
                          {filteredCustomers.length === 0 && (
                            <tr>
                              <td colSpan={7} className="p-6 text-center text-slate-500 dark:text-slate-400">
                                {t('Chưa có khách hàng phù hợp với bộ lọc.', 'No customers match the current filter.')}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    </>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* 7. PROMOTIONS, VOUCHERS, WALLET & POINTS */}
          {resolvedSection === 'promotions' && hasAdminPermission(user, 'promotions') && (
            <div className="space-y-3.5 sm:space-y-5">
              <AdminWalletPointsPanel onGoProducts={() => { setProdCatFilter('gift_voucher'); selectSection('products'); }} />
              <AdminPromoImpactSimulator products={products} />
              <form
                onSubmit={createPromo}
                className="bg-white dark:bg-[#16221D] p-3.5 sm:p-5 rounded-xl border border-slate-200 dark:border-[#2C4238] grid grid-cols-1 sm:grid-cols-6 gap-2.5 sm:gap-3 text-xs items-end"
              >
                <div>
                  <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">{t('Mã ưu đãi', 'Code')}</label>
                  <input
                    type="text"
                    required
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="ROAR15"
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 font-mono uppercase dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">{t('Tên chương trình (VI)', 'Title (VI)')}</label>
                  <input
                    type="text"
                    required
                    value={promoTitleVi}
                    onChange={(e) => setPromoTitleVi(e.target.value)}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">{t('Tên chương trình (EN)', 'Title (EN)')}</label>
                  <input
                    type="text"
                    value={promoTitleEn}
                    onChange={(e) => setPromoTitleEn(e.target.value)}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
                <div className="grid grid-cols-2 sm:contents gap-2">
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">{t('Mức giảm (%)', 'Discount %')}</label>
                    <input
                      type="number"
                      required
                      value={promoValue}
                      onChange={(e) => setPromoValue(Number(e.target.value))}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 font-mono tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-semibold mb-1">{t('Ngày kết thúc', 'End Date')}</label>
                    <input
                      type="date"
                      required
                      value={promoEnd}
                      onChange={(e) => setPromoEnd(e.target.value)}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                </div>
                <button type="submit" className="py-2 px-3 bg-[#00552B] text-white font-semibold rounded-lg cursor-pointer">
                  {t('+ Tạo mã ưu đãi', 'Create Promo')}
                </button>
                <label className="sm:col-span-6 inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={promoNotifyCustomers}
                    onChange={(e) => setPromoNotifyCustomers(e.target.checked)}
                    className="accent-[#00552B] dark:text-slate-50"
                  />
                  <span>
                    {t(
                      'Tự động gửi thông báo ưu đãi mới vào hộp thư tài khoản tất cả khách hàng thành viên',
                      'Automatically notify all customer member inboxes when launching this voucher'
                    )}
                  </span>
                </label>
              </form>

              {/* Mobile Compact Promotions Cards */}
              <div className="md:hidden bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] divide-y divide-slate-100 dark:divide-[#263A31] text-xs">
                {promotions.map((pm) => (
                  <div key={pm.id} className="p-3 flex items-center justify-between gap-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#00552B] dark:text-[#6EE7A8]">{pm.code}</span>
                        <span className="text-[10px] font-mono text-slate-400 tabular-nums">{pm.used_count}/{pm.usage_limit}</span>
                      </div>
                      <p className="font-semibold text-slate-900 dark:text-slate-50 truncate">{lang === 'en' ? pm.title_en : pm.title_vi}</p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">{pm.start_date} → {pm.end_date}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          launchSocialFlow({
                            tab: 'studio',
                            promoCode: String(pm.code),
                            topic: `Ưu đãi mã ${pm.code}: ${pm.title_vi || 'Chiến dịch khuyến mãi ROAR COFFEE®'}`,
                          })
                        }
                        title={t('Đăng chiến dịch SocialFlow với mã này', 'Promote code in SocialFlow')}
                        className="p-1.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/promotions/${pm.id}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ active: !pm.active }),
                          });
                          loadAll();
                        }}
                        className={`px-2.5 py-1 rounded font-semibold shrink-0 cursor-pointer ${
                          pm.active ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300' : 'bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {pm.active ? t('Bật', 'On') : t('Tắt', 'Off')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="p-3 text-left">{t('Mã ưu đãi', 'Code')}</th>
                      <th className="p-3 text-left">{t('Chương trình', 'Campaign')}</th>
                      <th className="p-3 text-left">{t('Thời gian áp dụng', 'Window')}</th>
                      <th className="p-3 text-right">{t('Đã dùng / Giới hạn', 'Used / Limit')}</th>
                      <th className="p-3 text-left">{t('Trạng thái & SocialFlow', 'Status & SocialFlow')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#263A31]">
                    {promotions.map((pm) => (
                      <tr key={pm.id}>
                        <td className="p-3 font-mono font-bold text-[#00552B] dark:text-[#6EE7A8]">{pm.code}</td>
                        <td className="p-3">{lang === 'en' ? pm.title_en : pm.title_vi}</td>
                        <td className="p-3 font-mono tabular-nums">{pm.start_date} → {pm.end_date}</td>
                        <td className="p-3 text-right font-mono tabular-nums">{pm.used_count} / {pm.usage_limit}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/promotions/${pm.id}`, {
                                  method: 'PATCH',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ active: !pm.active }),
                                });
                                loadAll();
                              }}
                              className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                                pm.active ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300' : 'bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {pm.active ? t('Đang kích hoạt', 'Enabled') : t('Tạm tắt', 'Disabled')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                launchSocialFlow({
                                  tab: 'studio',
                                  promoCode: String(pm.code),
                                  topic: `Ưu đãi mã ${pm.code}: ${pm.title_vi || 'Chiến dịch khuyến mãi ROAR COFFEE®'}`,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#00552B]/10 hover:bg-[#00552B] text-[#00552B] hover:text-white dark:bg-[#C6A667]/20 dark:text-[#C6A667] dark:hover:bg-[#C6A667] dark:hover:text-[#111111] font-semibold transition cursor-pointer"
                              title={t('Mở SocialFlow AI Studio & Brand Card với mã ưu đãi này', 'Promote in SocialFlow')}
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>SocialFlow</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 7A. STOREFRONT COMBO & BUNDLE MANAGER + GROUP SLASH / LIVE AUCTION CONFIG */}
          {resolvedSection === 'combos' && (hasAdminPermission(user, 'promotions') || hasAdminPermission(user, 'products')) && (
            <div className="space-y-6">
              <AdminCombosManager
                products={products}
                promotions={promotions}
                formatPrice={(v) => `${Number(v || 0).toLocaleString('vi-VN')}₫`}
              />
              <AdminSlashAuctionManager products={products} />
            </div>
          )}

          {/* 7B. MINI-GAMES, REWARDS & ATTACHED GIFTS (GAME & QUÀ TẶNG) */}
          {resolvedSection === 'games' && hasAdminPermission(user, 'promotions') && (
            <AdminGamesManager />
          )}

          {/* 7B2. ROAR CUBE 3D ENTERPRISE FIREBASE CMS */}
          {resolvedSection === 'roar_cube' && hasAdminPermission(user, 'promotions') && (
            <RoarCubeAdminPanel />
          )}

          {/* 7B3. ROAR GIFT ECOSYSTEM V2.0 ADMIN CENTER (G01-G23) */}
          {resolvedSection === 'roar_gift' && hasAdminPermission(user, 'promotions') && (
            <Suspense fallback={<div className="p-8 text-center text-xs opacity-60">{t('Đang tải ROAR Gift Admin Center...', 'Loading ROAR Gift Admin Center...')}</div>}>
              <AdminRoarGiftCenter />
            </Suspense>
          )}

          {/* 7B4. SOCIALFLOW V1.1 HUB (AI CONTENT STUDIO, SCHEDULER, INBOX, B2B KANBAN, LEAD HUNTER, CHANNELS & WEBHOOKS) */}
          {resolvedSection === 'socialflow' && hasAdminPermission(user, 'promotions') && (
            <Suspense fallback={<div className="p-8 text-center text-xs opacity-60">{t('Đang tải SocialFlow V1.1 Hub...', 'Loading SocialFlow V1.1 Hub...')}</div>}>
              <SocialFlowHubPanel
                products={products}
                promotions={promotions}
                articles={articles}
                orders={orders}
                inquiries={inquiries}
                customers={customers}
                apiFetch={apiFetch}
                showToast={showToast}
                onB2bConverted={loadAll}
                launchPreset={socialFlowLaunchPreset}
                onOpenWarRoom={() => setWarRoomOpen(true)}
                onDataSnapshot={setSocialFlowSnapshot}
              />
            </Suspense>
          )}

          {/* 7C. BROADCAST & SELECTIVE MEMBER NOTIFICATIONS + PUSH ALERTS */}
          {resolvedSection === 'notifications' && hasAdminPermission(user, 'customers') && (
            <AdminNotificationsCenter customers={customers} />
          )}

          {/* 7D-0. REAL-TIME INVENTORY & REVENUE OPS CENTER (/ops) */}
          {resolvedSection === 'ops_center' && hasAdminPermission(user, 'overview') && (
            <Suspense fallback={<div className="p-8 text-center text-xs opacity-60">{t('Đang tải Trung tâm Vận hành...', 'Loading Ops Center...')}</div>}>
              <RealtimeOpsDashboard onDataMutated={loadAll} />
            </Suspense>
          )}

          {/* 7D. INVENTORY MANAGEMENT & STOCK AUDIT LOGS */}
          {resolvedSection === 'inventory' && hasAdminPermission(user, 'products') && (
            <AdminInventoryManager onStockChanged={loadAll} />
          )}

          {/* 7E-0. LIVE CSKH INBOX & IN-CHAT CHECKOUT */}
          {resolvedSection === 'live_inbox' && hasAdminPermission(user, 'customers') && (
            <Suspense fallback={<div className="p-8 text-center text-xs opacity-60">{t('Đang tải Hộp Thư CSKH Live...', 'Loading Live CSKH Inbox...')}</div>}>
              <AdminLiveInboxPanel customers={customers} orders={orders} products={products} />
            </Suspense>
          )}

          {/* 7E. AUTOMATED CUSTOMER CARE (CRM WORKFLOWS) */}
          {resolvedSection === 'crm' && hasAdminPermission(user, 'customers') && (
            <AdminCrmAutomationManager />
          )}

          {/* 7F. GROWTH TOOLS: ROAST BATCHES, SUBSCRIPTIONS, REFERRALS & GIFT UNBOXINGS */}
          {resolvedSection === 'growth' &&
            (hasAdminPermission(user, 'orders') || hasAdminPermission(user, 'products') || hasAdminPermission(user, 'customers')) && (
              <div className="space-y-6">
                <AdminGrowthToolsManager products={products} />
                <AdminSlashAuctionManager products={products} />
              </div>
            )}

          {/* 7B. DISTRIBUTOR REGISTRATION & TRACKING MANAGER (ĐẠI LÝ PHÂN PHỐI) */}
          {resolvedSection === 'distributors' && hasAdminPermission(user, 'b2b') && (
            <AdminDistributorsManager inquiries={inquiries} onRefresh={loadAll} />
          )}

          {/* 8. B2B INQUIRIES & NEWSLETTER SUBSCRIBERS (YÊU CẦU & NEWSLETTER) */}
          {resolvedSection === 'b2b' && hasAdminPermission(user, 'b2b') && (
            <div className="space-y-4">
              {/* Sub-tabs */}
              <div className="bg-white dark:bg-[#16221D] p-2 rounded-xl border border-slate-200 dark:border-[#2C4238] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setB2bSubTab('inquiries')}
                    className={`px-3.5 py-2 rounded-lg font-semibold cursor-pointer ${
                      b2bSubTab === 'inquiries' ? 'bg-[#00552B] text-white' : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                    }`}
                  >
                    {t('Yêu cầu B2B & Liên hệ', 'B2B Inquiries')} ({inquiries.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setB2bSubTab('newsletter')}
                    className={`px-3.5 py-2 rounded-lg font-semibold cursor-pointer ${
                      b2bSubTab === 'newsletter' ? 'bg-[#00552B] text-white' : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                    }`}
                  >
                    {t('Đăng ký nhận tin (Newsletter)', 'Newsletter Subscribers')} ({newsletterSubscribers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setB2bSubTab('quote_builder')}
                    className={`px-3.5 py-2 rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                      b2bSubTab === 'quote_builder' ? 'bg-[#00552B] text-white' : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{t('Báo Giá A4 (PDF / Zalo)', 'A4 Quote Builder')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectSection('distributors')}
                    className="px-3.5 py-2 rounded-lg font-semibold cursor-pointer bg-[#C6A667]/20 text-[#00552B] dark:text-[#E5C98B] border border-[#C6A667]/40 hover:bg-[#C6A667]/30 inline-flex items-center gap-1.5"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>
                      {t('Mở Quản lý Đại lý Phân phối', 'Open Distributor Manager')} ({inquiries.filter(isDistributorInquiry).length})
                    </span>
                  </button>
                </div>

                {b2bSubTab === 'newsletter' && newsletterSubscribers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(newsletterSubscribers.map((n) => n.email).join(', '));
                      showToast(t(`Đã sao chép ${newsletterSubscribers.length} email Newsletter`, `Copied ${newsletterSubscribers.length} emails`));
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    {t('Sao chép tất cả Email', 'Copy All Emails')}
                  </button>
                )}
              </div>

              {b2bSubTab === 'quote_builder' ? (
                <AdminB2bQuoteBuilderPanel products={products} inquiries={inquiries} showToast={showToast} />
              ) : b2bSubTab === 'inquiries' ? (
                inquiries.length === 0 ? (
                  <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    {t('Chưa có yêu cầu B2B hoặc liên hệ hợp tác nào.', 'No B2B inquiries received yet.')}
                  </div>
                ) : (
                  <>
                    <div className="md:hidden bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] divide-y divide-slate-100 dark:divide-[#263A31] text-xs">
                      {inquiries.map((inq) => (
                        <div key={inq.id} className="p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-slate-50 truncate">{inq.company_name || inq.contact_name}</p>
                              <p className="text-[11px] text-[#00552B] dark:text-[#6EE7A8] font-medium">{localizeB2BType(inq.inquiry_type, lang)}</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{inq.email} · {inq.phone}</p>
                            </div>
                            <select
                              value={inq.status}
                              onChange={(e) => updateB2b(inq.id, e.target.value, inq.quoted_price || '')}
                              className="border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 bg-white dark:bg-[#23362E] text-[11px] shrink-0 dark:text-slate-50"
                            >
                              {Object.entries(B2B_STATUS_VI).map(([val, labelVi]) => (
                                <option key={val} value={val}>
                                  {lang === 'en' ? val : labelVi}
                                </option>
                              ))}
                            </select>
                          </div>
                          <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300">{inq.product_sku || '—'} · {inq.estimated_volume || '—'}</p>
                          {inq.message && <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{inq.message}</p>}
                        </div>
                      ))}
                    </div>

                    <div className="hidden md:block bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300">
                          <tr>
                            <th className="p-3 text-left">{t('Loại yêu cầu', 'Inquiry Type')}</th>
                            <th className="p-3 text-left">{t('Doanh nghiệp / Liên hệ', 'Company / Contact')}</th>
                            <th className="p-3 text-left">{t('Sản phẩm / Sản lượng', 'SKU / Volume')}</th>
                            <th className="p-3 text-left">{t('Nội dung yêu cầu', 'Message')}</th>
                            <th className="p-3 text-left">{t('Trạng thái xử lý', 'Status')}</th>
                            <th className="p-3 text-right">{t('Xóa', 'Delete')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#263A31]">
                          {inquiries.map((inq) => (
                            <tr key={inq.id}>
                              <td className="p-3 font-medium">{localizeB2BType(inq.inquiry_type, lang)}</td>
                              <td className="p-3">
                                <div className="font-semibold text-slate-900 dark:text-slate-50">{inq.company_name || inq.contact_name}</div>
                                <div className="text-slate-500 dark:text-slate-400">{inq.email} · {inq.phone}</div>
                              </td>
                              <td className="p-3 font-mono">{inq.product_sku || '—'} · {inq.estimated_volume || '—'}</td>
                              <td className="p-3 max-w-xs truncate">{inq.message}</td>
                              <td className="p-3">
                                <select
                                  value={inq.status}
                                  onChange={(e) => updateB2b(inq.id, e.target.value, inq.quoted_price || '')}
                                  className="border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 bg-white dark:bg-[#23362E] dark:text-slate-50"
                                >
                                  {Object.entries(B2B_STATUS_VI).map(([val, labelVi]) => (
                                    <option key={val} value={val}>
                                      {lang === 'en' ? val : labelVi}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="p-3 text-right">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await apiFetch(`/api/admin/b2b/${inq.id}`, { method: 'DELETE' });
                                    if (res.ok) {
                                      showToast(t('Đã xóa yêu cầu B2B', 'Deleted B2B inquiry'));
                                      loadAll();
                                    }
                                  }}
                                  className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 dark:bg-red-950/50 rounded cursor-pointer"
                                  title={t('Xóa yêu cầu', 'Delete inquiry')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )
              ) : newsletterSubscribers.length === 0 ? (
                <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t('Chưa có khách hàng nào đăng ký nhận bản tin (Newsletter).', 'No newsletter subscribers yet.')}
                </div>
              ) : (
                <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="p-3 text-left">Email</th>
                        <th className="p-3 text-left">{t('Ngôn ngữ', 'Language')}</th>
                        <th className="p-3 text-left">{t('Ngày đăng ký', 'Subscribed At')}</th>
                        <th className="p-3 text-right">{t('Xóa', 'Delete')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#263A31]">
                      {newsletterSubscribers.map((sub) => (
                        <tr key={sub.id}>
                          <td className="p-3 font-mono font-semibold text-slate-900 dark:text-slate-50">{sub.email}</td>
                          <td className="p-3 uppercase font-mono text-slate-600 dark:text-slate-300">{sub.lang || 'vi'}</td>
                          <td className="p-3 text-slate-500 dark:text-slate-400 tabular-nums">{String(sub.created_at || '').slice(0, 16)}</td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await apiFetch(`/api/admin/newsletter/${sub.id}`, { method: 'DELETE' });
                                if (res.ok) {
                                  showToast(t('Đã xóa email khỏi danh sách Newsletter', 'Removed newsletter subscriber'));
                                  loadAll();
                                }
                              }}
                              className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 dark:bg-red-950/50 rounded cursor-pointer"
                              title={t('Xóa email', 'Remove subscriber')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 9. BRAND PERSONALITIES & ORIGINS */}
          {resolvedSection === 'brand' && hasAdminPermission(user, 'brand') && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-[#16221D] p-6 rounded-xl border border-slate-200 dark:border-[#2C4238] space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    {t('Quản lý hình ảnh 8 Linh Vật Bản Sắc', 'Eight Personalities Artwork')}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('Chọn ảnh mới từ Thư viện hoặc dán đường dẫn ảnh tùy chỉnh cho từng linh vật.', 'Choose custom artwork from Media Library or paste image URL.')}
                  </p>
                </div>
                <div className="space-y-3 text-xs">
                  {personalities.map((m) => (
                    <div key={m.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238]/70 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-slate-50">{lang === 'en' ? m.animal_en : m.animal_vi}</p>
                        <p className="text-slate-500 dark:text-slate-400 truncate">
                          {m.is_future_collection ? t('Bộ sưu tập tương lai', 'Future Collection') : m.associated_product_slug}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMascotPickerId(m.id)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] hover:border-[#00552B] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
                        {m.custom_image_url ? t('Đổi ảnh', 'Change Art') : t('Chọn ảnh từ thư viện', 'Pick Artwork')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-[#16221D] p-6 rounded-xl border border-slate-200 dark:border-[#2C4238] space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    {t('Trạng thái các Vùng Nguyên liệu Việt Nam', 'Vietnam Coffee Origins Status')}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('Kiểm soát hiển thị vùng thu mua xác thực hay địa lý tham khảo trên bản đồ.', 'Toggle verified sourcing vs general coffee geography on origin map.')}
                  </p>
                </div>
                <div className="space-y-3 text-xs">
                  {origins.map((o) => (
                    <div key={o.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238]/70 flex items-center justify-between gap-3">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-slate-50">{lang === 'en' ? o.region_name_en : o.region_name_vi}</span>
                        <p className="text-slate-500 dark:text-slate-400">{o.elevation}</p>
                      </div>
                      <select
                        value={o.sourcing_status}
                        onChange={async (e) => {
                          await apiFetch(`/api/admin/origins/${o.id}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ sourcing_status: e.target.value }),
                          });
                          refreshBootstrap();
                          showToast(t('Đã cập nhật trạng thái vùng trồng', 'Updated origin status'));
                        }}
                        className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#16221D]"
                      >
                        <option value="confirmed_sourcing">{t('Thu mua xác thực ROAR', 'Confirmed Sourcing')}</option>
                        <option value="general_geography">{t('Vùng địa lý tham khảo', 'General Geography')}</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 9a. CATEGORY BANNERS, HERO BANNER & CAROUSEL MANAGER */}
          {resolvedSection === 'hero' && hasAdminPermission(user, 'settings') && (
            <AdminHeroBannerManager
              settings={siteSettings}
              onSaved={(next) => setSiteSettings(next)}
              mediaAssets={mediaAssets}
              onMediaUploaded={loadMedia}
            />
          )}

          {/* 9b. WORDPRESS-STYLE MENUS & CATEGORIES */}
          {resolvedSection === 'menus' && hasAdminPermission(user, 'settings') && (
            <AdminMenuCategoryManager
              settings={siteSettings}
              onSaved={(next) => setSiteSettings(next)}
            />
          )}

          {/* 9c. SEO & TRACKING PIXEL COMMAND CENTER */}
          {resolvedSection === 'seo_tracking' && hasAdminPermission(user, 'settings') && (
            <Suspense fallback={<div className="p-6 text-xs text-slate-500">{t('Đang tải trung tâm SEO...', 'Loading SEO Command Center...')}</div>}>
              <AdminSeoTrackingPanel
                settings={siteSettings}
                onSaved={(next) => setSiteSettings(next)}
                products={products}
              />
            </Suspense>
          )}

          {/* 10. SITE SETTINGS & GITHUB PORTABILITY SNAPSHOT */}
          {resolvedSection === 'settings' && hasAdminPermission(user, 'settings') && (
            <div className="space-y-4 sm:space-y-6 max-w-3xl text-xs">
              <form onSubmit={handleSaveSettings} className="bg-white dark:bg-[#16221D] p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-[#2C4238] space-y-4 sm:space-y-5">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">{t('Cài đặt chung Website', 'General Site Settings')}</h2>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('Thông tin thương hiệu, email liên hệ và khẩu hiệu hiển thị trên toàn trang.', 'Global brand details, contact emails, and taglines across storefront.')}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Email Chăm sóc khách hàng', 'Support Email')}</label>
                    <input
                      type="email"
                      value={siteSettings.contact_email || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, contact_email: e.target.value })}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Email Hợp tác B2B & Xuất khẩu', 'B2B / Export Email')}</label>
                    <input
                      type="email"
                      value={siteSettings.b2b_email || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, b2b_email: e.target.value })}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Số điện thoại Hotline (Nút Gọi ngay)', 'Hotline Phone (Call Button)')}</label>
                    <input
                      type="tel"
                      value={siteSettings.hotline || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, hotline: e.target.value })}
                      placeholder="0904313192"
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 font-mono dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Số điện thoại Zalo (Nút Chat Zalo)', 'Zalo Phone (Zalo Button)')}</label>
                    <input
                      type="tel"
                      value={siteSettings.zalo_phone || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, zalo_phone: e.target.value })}
                      placeholder="0904313192"
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 font-mono dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Khẩu hiệu thương hiệu (Tiếng Việt)', 'Brand Tagline (VI)')}</label>
                    <input
                      type="text"
                      value={siteSettings.tagline_vi || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, tagline_vi: e.target.value })}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Khẩu hiệu thương hiệu (Tiếng Anh)', 'Brand Tagline (EN)')}</label>
                    <input
                      type="text"
                      value={siteSettings.tagline_en || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, tagline_en: e.target.value })}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Địa chỉ văn phòng / Xưởng rang (Tiếng Việt)', 'Office Address (VI)')}</label>
                    <input
                      type="text"
                      value={siteSettings.office_address_vi || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, office_address_vi: e.target.value })}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Địa chỉ văn phòng (Tiếng Anh)', 'Office Address (EN)')}</label>
                    <input
                      type="text"
                      value={siteSettings.office_address_en || ''}
                      onChange={(e) => setSiteSettings({ ...siteSettings, office_address_en: e.target.value })}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                </div>

                {/* Footer Social Media Icons Configuration */}
                <div className="pt-4 border-t border-slate-200 dark:border-[#2C4238] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        {t('Cấu hình Biểu tượng Mạng xã hội (Footer Social Icons)', 'Footer Social Media Icons Configuration')}
                      </h3>
                      <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                        {t(
                          'Bật/tắt và nhập đường dẫn chính thức cho 5 biểu tượng mạng xã hội hiển thị ở chân trang website. Link phải bắt đầu bằng https://.',
                          'Enable/disable and set official URLs for the 5 social icons displayed in the storefront footer. Links must start with https://.'
                        )}
                      </p>
                    </div>
                  </div>

                  {(() => {
                    const zaloDigits = String(siteSettings.zalo_phone || siteSettings.hotline || '0904313192').replace(/\D/g, '') || '0904313192';
                    const socialRows = [
                      {
                        key: 'facebook',
                        label: 'Facebook',
                        urlKey: 'facebook_url',
                        enabledKey: 'social_facebook_enabled',
                        placeholder: 'https://www.facebook.com/RoArCoffee.vn',
                        icon: (
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                            <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2V10H7.6v3h2.7v8h3.2z" />
                          </svg>
                        ),
                      },
                      {
                        key: 'instagram',
                        label: 'Instagram',
                        urlKey: 'instagram_url',
                        enabledKey: 'social_instagram_enabled',
                        placeholder: 'https://www.instagram.com/roarcoffee.vn',
                        icon: (
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="3" width="18" height="18" rx="5" />
                            <circle cx="12" cy="12" r="4" />
                            <circle cx="17.5" cy="6.5" r="0.9" className="fill-current stroke-none" />
                          </svg>
                        ),
                      },
                      {
                        key: 'tiktok',
                        label: 'TikTok',
                        urlKey: 'tiktok_url',
                        enabledKey: 'social_tiktok_enabled',
                        placeholder: 'https://www.tiktok.com/@roarcoffee.vn',
                        icon: (
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                            <path d="M16.6 5.8A4.4 4.4 0 0 0 19.5 7v2.9a7.3 7.3 0 0 1-3-.7v5.5a5.3 5.3 0 1 1-4.6-5.2v2.9a2.4 2.4 0 1 0 1.7 2.3V3h3a4.4 4.4 0 0 0 0 2.8z" />
                          </svg>
                        ),
                      },
                      {
                        key: 'youtube',
                        label: 'YouTube',
                        urlKey: 'youtube_url',
                        enabledKey: 'social_youtube_enabled',
                        placeholder: 'https://www.youtube.com/@RoArCoffeeShorts',
                        icon: (
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                            <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.2 28.4 28.4 0 0 0 2 12a28.4 28.4 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28.4 28.4 0 0 0 22 12a28.4 28.4 0 0 0-.4-4.8zM10 15.1V8.9l5.2 3.1L10 15.1z" />
                          </svg>
                        ),
                      },
                      {
                        key: 'zalo',
                        label: 'Zalo OA / Hotline',
                        urlKey: 'zalo_url',
                        enabledKey: 'social_zalo_enabled',
                        placeholder: `https://zalo.me/${zaloDigits}`,
                        icon: <span className="text-[10px] font-bold tracking-tight leading-none">Zalo</span>,
                      },
                    ];

                    const activePreviewRows = socialRows.filter((r) => siteSettings[r.enabledKey] !== '0');

                    return (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-1 gap-2.5">
                          {socialRows.map((row) => {
                            const isEnabled = siteSettings[row.enabledKey] !== '0';
                            const val = siteSettings[row.urlKey] || '';
                            const hasInvalidPrefix = val.trim().length > 0 && !/^https?:\/\//i.test(val.trim());
                            return (
                              <div
                                key={row.key}
                                className={`p-3 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center gap-3 ${
                                  isEnabled ? 'bg-slate-50 dark:bg-[#1D2D26]/70 border-slate-200 dark:border-[#2C4238]' : 'bg-slate-100 dark:bg-[#22342C]/60 border-slate-200 dark:border-[#2C4238]/70 opacity-75'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 sm:w-44 shrink-0">
                                  <span className="w-8 h-8 rounded-full bg-[#003D25] text-[#C6A667] flex items-center justify-center shrink-0">
                                    {row.icon}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 dark:text-slate-50 truncate">{row.label}</p>
                                    <p className="text-[10px] font-mono text-slate-400">{row.urlKey}</p>
                                  </div>
                                </div>

                                <div className="flex-1 min-w-0">
                                  <input
                                    type="text"
                                    value={val}
                                    onChange={(e) => setSiteSettings({ ...siteSettings, [row.urlKey]: e.target.value })}
                                    placeholder={row.placeholder}
                                    className={`w-full border rounded-lg px-3 py-1.5 bg-white dark:bg-[#16221D] font-mono text-[11px] ${
                                      hasInvalidPrefix ? 'border-red-400 focus:outline-red-500' : 'border-slate-200 dark:border-[#2C4238]'
                                    }`}
                                  />
                                  {hasInvalidPrefix && (
                                    <p className="text-[10px] text-red-600 dark:text-red-400 mt-0.5">
                                      {t('URL phải bắt đầu bằng https:// hoặc http://', 'URL must start with https:// or http://')}
                                    </p>
                                  )}
                                  {row.key === 'zalo' && !val && (
                                    <p className="text-[10px] text-slate-400 mt-0.5">
                                      {t(`Để trống sẽ tự dùng SĐT Zalo: https://zalo.me/${zaloDigits}`, `Leave blank to use Zalo phone: https://zalo.me/${zaloDigits}`)}
                                    </p>
                                  )}
                                </div>

                                <div className="flex items-center justify-end shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSiteSettings({
                                        ...siteSettings,
                                        [row.enabledKey]: isEnabled ? '0' : '1',
                                      })
                                    }
                                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                                      isEnabled
                                        ? 'bg-emerald-50 dark:bg-emerald-950/55 border-emerald-200 dark:border-emerald-700/60 text-[#00552B] dark:text-[#6EE7A8] hover:bg-emerald-100'
                                        : 'bg-white dark:bg-[#16221D] border-slate-200 dark:border-[#2C4238] text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#1E2E27]'
                                    }`}
                                  >
                                    {isEnabled ? t('Đang bật', 'Visible') : t('Đang ẩn', 'Hidden')}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Live Footer Social Bar Preview */}
                        <div className="p-3.5 rounded-xl bg-[#003D25] text-[#F8F5EF] flex flex-wrap items-center justify-between gap-3">
                          <span className="text-[11px] font-medium text-[#C6A667]">
                            {t('Xem trước thanh icon mạng xã hội ở Footer:', 'Footer Social Icons Live Preview:')}
                          </span>
                          {activePreviewRows.length === 0 ? (
                            <span className="text-[11px] text-[#F8F5EF]/60 italic">
                              {t('Tất cả biểu tượng đang ẩn', 'All social icons hidden')}
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              {activePreviewRows.map((item) => {
                                const previewHref = /^https?:\/\//i.test((siteSettings[item.urlKey] || '').trim())
                                  ? siteSettings[item.urlKey].trim()
                                  : item.placeholder;
                                return (
                                  <a
                                    key={item.key}
                                    href={previewHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={`${item.label}: ${previewHref}`}
                                    className="w-8 h-8 rounded-full border border-white/20 bg-white/10 text-[#F8F5EF] hover:bg-[#C6A667] hover:text-[#111111] hover:border-[#C6A667] transition-colors flex items-center justify-center"
                                  >
                                    {item.icon}
                                  </a>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Dynamic Order-Total Shipping Rules Setup */}
                <div className="pt-4 border-t border-slate-200 dark:border-[#2C4238] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        {t('Cấu hình Phí vận chuyển theo Tổng tiền đơn hàng', 'Shipping Fee Rules by Order Total')}
                      </h3>
                      <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                        {t(
                          'Tùy biến phí giao hàng tự động áp dụng tại Giỏ hàng & Thanh toán theo giá trị đơn hàng (VND). Để trống "Đến mức" cho bậc cao nhất.',
                          'Customize shipping fees automatically applied at Cart & Checkout based on order subtotal (VND). Leave Max blank for top tier.'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = [
                          ...shippingRules,
                          { minSubtotal: 0, maxSubtotal: null, feeVnd: 0, labelVi: 'Bậc vận chuyển mới', labelEn: 'New shipping tier' },
                        ];
                        setShippingRules(next);
                        setSiteSettings({ ...siteSettings, shipping_rules_json: JSON.stringify(next) });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#22342C] hover:bg-slate-200 dark:hover:bg-[#2D453A] text-slate-800 dark:text-slate-100 font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t('Thêm bậc phí ship', 'Add Tier')}
                    </button>
                  </div>

                  <div className="border border-slate-200 dark:border-[#2C4238] rounded-xl overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="p-2 text-left">{t('Từ tổng tiền (₫)', 'Min Subtotal (₫)')}</th>
                          <th className="p-2 text-left">{t('Đến mức (₫)', 'Max Subtotal (₫)')}</th>
                          <th className="p-2 text-left">{t('Phí ship (₫)', 'Shipping Fee (₫)')}</th>
                          <th className="p-2 text-left">{t('Mô tả hiển thị', 'Label')}</th>
                          <th className="p-2 text-right">{t('Xóa', 'Del')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#263A31]">
                        {shippingRules.map((rule, idx) => (
                          <tr key={idx}>
                            <td className="p-2">
                              <VndInput
                                min={0}
                                value={rule.minSubtotal}
                                onValueChange={(val) => {
                                  const next = shippingRules.map((r, i) =>
                                    i === idx ? { ...r, minSubtotal: Math.max(0, Number(val || 0)) } : r
                                  );
                                  setShippingRules(next);
                                  setSiteSettings({ ...siteSettings, shipping_rules_json: JSON.stringify(next) });
                                }}
                                className="w-32 border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 font-mono font-semibold tabular-nums"
                              />
                            </td>
                            <td className="p-2">
                              <VndInput
                                min={0}
                                allowEmpty
                                value={rule.maxSubtotal ?? ''}
                                placeholder={t('Không giới hạn', 'No limit')}
                                onValueChange={(val) => {
                                  const next = shippingRules.map((r, i) =>
                                    i === idx ? { ...r, maxSubtotal: val === null ? null : Math.max(0, val) } : r
                                  );
                                  setShippingRules(next);
                                  setSiteSettings({ ...siteSettings, shipping_rules_json: JSON.stringify(next) });
                                }}
                                className="w-32 border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 font-mono font-semibold tabular-nums"
                              />
                            </td>
                            <td className="p-2">
                              <VndInput
                                min={0}
                                value={rule.feeVnd}
                                onValueChange={(val) => {
                                  const next = shippingRules.map((r, i) =>
                                    i === idx ? { ...r, feeVnd: Math.max(0, Number(val || 0)) } : r
                                  );
                                  setShippingRules(next);
                                  setSiteSettings({ ...siteSettings, shipping_rules_json: JSON.stringify(next) });
                                }}
                                className="w-28 border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 font-mono tabular-nums font-semibold text-[#00552B] dark:text-[#6EE7A8]"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="text"
                                value={rule.labelVi}
                                onChange={(e) => {
                                  const next = shippingRules.map((r, i) =>
                                    i === idx ? { ...r, labelVi: e.target.value, labelEn: e.target.value } : r
                                  );
                                  setShippingRules(next);
                                  setSiteSettings({ ...siteSettings, shipping_rules_json: JSON.stringify(next) });
                                }}
                                className="w-full min-w-[140px] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1"
                              />
                            </td>
                            <td className="p-2 text-right">
                              <button
                                type="button"
                                disabled={shippingRules.length <= 1}
                                onClick={() => {
                                  const next = shippingRules.filter((_, i) => i !== idx);
                                  setShippingRules(next);
                                  setSiteSettings({ ...siteSettings, shipping_rules_json: JSON.stringify(next) });
                                }}
                                className="p-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 dark:bg-red-950/50 rounded cursor-pointer disabled:opacity-30"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="w-full sm:w-auto px-5 py-2.5 bg-[#00552B] hover:bg-[#003D25] text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {savingSettings ? t('Đang lưu cài đặt...', 'Saving...') : t('Lưu thay đổi cài đặt', 'Save Settings')}
                  </button>
                </div>
              </form>

              {/* Production Data Vault (Cloud Firestore + Non-Destructive Additive Merge) */}
              <AdminProductionVaultPanel onMerged={loadAll} />

              {/* Portable GitHub Snapshot Backup & Sync Card */}
              <div className="bg-white dark:bg-[#16221D] p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-[#2C4238] space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#00552B]/10 text-[#00552B] dark:text-[#6EE7A8] flex items-center justify-center shrink-0">
                    <Database className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                      {t('Sao lưu & Đồng bộ Source GitHub (Snapshot JSON)', 'Portable Backup & GitHub Sync (JSON Snapshot)')}
                    </h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {t(
                        'CSDL chạy chế độ Single-File (không tách file WAL) và tự động đồng bộ toàn bộ sản phẩm, 10 vùng trồng, 12 trang con, bài viết & hình ảnh ra JSON để tải về hoặc đẩy lên GitHub mà không mất dữ liệu.',
                        'SQLite runs in single-file mode and auto-syncs all products, 10 origins, 12 subpages, posts & settings into portable JSON snapshots for GitHub clones and ZIP exports.'
                      )}
                    </p>
                  </div>
                </div>

                {snapshotSummary?.counts && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238] rounded-lg p-3 font-mono tabular-nums">
                    <div>
                      <span className="text-slate-400 block text-[10px]">PRODUCTS</span>
                      <span className="font-bold text-[#00552B] dark:text-[#6EE7A8]">{snapshotSummary.counts.products}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">ORIGINS</span>
                      <span className="font-bold text-[#00552B] dark:text-[#6EE7A8]">{snapshotSummary.counts.origins}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">SUBPAGES</span>
                      <span className="font-bold text-[#00552B] dark:text-[#6EE7A8]">{snapshotSummary.counts.cmsPages}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">POSTS / MEDIA</span>
                      <span className="font-bold text-[#00552B] dark:text-[#6EE7A8]">{snapshotSummary.counts.articles} / {snapshotSummary.counts.mediaAssets}</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={syncingSnapshot}
                    onClick={handleSyncSnapshot}
                    className="px-3.5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingSnapshot ? 'animate-spin' : ''}`} />
                    {syncingSnapshot ? t('Đang đồng bộ...', 'Syncing...') : t('Đồng bộ Snapshot ngay', 'Sync Snapshot Now')}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSnapshot}
                    className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#3E5C4E] hover:border-[#00552B] bg-white dark:bg-[#16221D] text-slate-800 dark:text-slate-100 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
                    {t('Tải file Backup (.json)', 'Download Backup (.json)')}
                  </button>
                  <label className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#3E5C4E] hover:border-[#00552B] bg-slate-50 dark:bg-[#1D2D26] text-slate-800 dark:text-slate-100 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
                    {restoringSnapshot ? t('Đang khôi phục...', 'Restoring...') : t('Khôi phục từ JSON', 'Restore from JSON')}
                    <input
                      type="file"
                      accept="application/json,.json"
                      disabled={restoringSnapshot}
                      onChange={(e) => {
                        handleUploadRestoreSnapshot(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 11. TEAM RBAC (PHÂN QUYỀN THÀNH VIÊN QUẢN TRỊ) */}
          {resolvedSection === 'team' && hasAdminPermission(user, 'team') && (
            <TeamRbacSection
              admins={teamAdmins}
              nonAdmins={teamNonAdmins}
              auditLogs={teamAuditLogs}
              onRefresh={loadAll}
            />
          )}

          {/* 12. POST-SALE NPS & SATISFACTION */}
          {resolvedSection === 'nps' && hasAdminPermission(user, 'orders') && (
            <AdminNpsDashboard />
          )}

          {/* 13. SUPPLIERS & PURCHASE ORDERS */}
          {resolvedSection === 'suppliers_po' && hasAdminPermission(user, 'products') && (
            <AdminSuppliersPoManager />
          )}

          {/* 14. BRANDED SHORT URL STUDIO */}
          {resolvedSection === 'short_links' && hasAdminPermission(user, 'settings') && (
            <ShortUrlTool />
          )}

          {/* 15. BATCH LABEL & BRANDED QR PRINTER */}
          {resolvedSection === 'batch_labels' && hasAdminPermission(user, 'products') && (
            <AdminBatchLabelPrinter preselectedProductIds={Array.from(selectedExportProductIds)} />
          )}

          {/* 16. ROASTERY P&L & INVENTORY FORECAST */}
          {resolvedSection === 'roastery_pnl' && hasAdminPermission(user, 'overview') && (
            <AdminRoasteryPnlForecast orders={orders} />
          )}

          {/* 17. DIGITAL COA CERTIFICATES */}
          {resolvedSection === 'coa_center' && hasAdminPermission(user, 'products') && (
            <DigitalCoaCenter />
          )}

          {/* 18. B2B CREDIT & VAT PORTAL */}
          {resolvedSection === 'b2b_credit' && hasAdminPermission(user, 'b2b') && (
            <B2BCreditVatPortal />
          )}

          {/* 19. RMA TICKETS & CUPPING BOOKINGS */}
          {resolvedSection === 'rma_support' && hasAdminPermission(user, 'customers') && (
            <AdminRmaBookingsManager />
          )}

          {/* 19B. ROAR MEMBER CARDS, HIGHLAND FARM RSVPS, DISPATCHES & CORPORATE QUOTES */}
          {resolvedSection === 'cards_farm' && hasAdminPermission(user, 'customers') && (
            <React.Suspense fallback={<div className="py-12 text-center text-xs opacity-60">{t('Đang tải dữ liệu Thẻ & Trang Trại...', 'Loading Cards & Farm CMS...')}</div>}>
              <AdminCardsFarmPanel />
            </React.Suspense>
          )}

          {/* 20. ADMIN AUDIT LOG */}
          {resolvedSection === 'audit_log' && hasAdminPermission(user, 'overview') && (
            <AdminAuditLogPanel />
          )}

          {/* 21. SCA CUPPING & ROAST CURVE QC */}
          {resolvedSection === 'roast_qc' && hasAdminPermission(user, 'products') && (
            <ScaCuppingRoastLab adminMode />
          )}

          {/* 22. ROAST FRESHNESS & FEFO WAREHOUSE BOARD */}
          {resolvedSection === 'fefo_board' && hasAdminPermission(user, 'products') && (
            <AdminFefoWarehouseBoard />
          )}

          {/* 23. B2B SAMPLE KIT CRM PIPELINE */}
          {resolvedSection === 'sample_pipeline' && hasAdminPermission(user, 'b2b') && (
            <B2BSampleKitHub adminMode />
          )}

          {/* 24. B2B SUPPLY CONTRACTS & PRICE LOCK */}
          {resolvedSection === 'supply_contracts' && hasAdminPermission(user, 'b2b') && (
            <B2BSupplyContractHub adminMode />
          )}

          {/* 25. DELIVERY DISPATCH & DIGITAL POD */}
          {resolvedSection === 'delivery_pod' && hasAdminPermission(user, 'orders') && (
            <DeliveryPodDispatchHub adminMode />
          )}

          {/* 26. PARTNER MEDIA KIT VAULT */}
          {resolvedSection === 'partner_kit' && hasAdminPermission(user, 'b2b') && (
            <PartnerMediaKitVault adminMode />
          )}

          {/* 27. ESG SUSTAINABILITY & CARBON IMPACT */}
          {resolvedSection === 'esg_impact' && hasAdminPermission(user, 'b2b') && (
            <EsgImpactCertificateHub adminMode />
          )}

          {/* 28. SHOWROOM COUNTER MINI POS */}
          {resolvedSection === 'mini_pos' && hasAdminPermission(user, 'orders') && (
            <Suspense
              fallback={
                <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-8 text-center text-xs text-slate-500">
                  {t('Đang tải Mini POS Tại Quầy...', 'Loading Showroom Mini POS...')}
                </div>
              }
            >
              <AdminMiniPosPanel products={products} onOrderCompleted={loadAll} />
            </Suspense>
          )}

          {/* 29. VIETQR AUTO-RECONCILE & OPS ALERTS */}
          {resolvedSection === 'ops_automation' && (hasAdminPermission(user, 'orders') || hasAdminPermission(user, 'settings')) && (
            <Suspense
              fallback={
                <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-8 text-center text-xs text-slate-500">
                  {t('Đang tải Trung tâm Đối Soát VietQR & Cảnh Báo...', 'Loading VietQR Auto-Reconcile & Alerts...')}
                </div>
              }
            >
              <AdminOpsAutomationPanel
                onOpenCloudVault={() => selectSection('settings')}
                onDataUpdated={loadAll}
              />
            </Suspense>
          )}

          {/* 30. ABANDONED CART & UNPAID VIETQR RECOVERY ENGINE */}
          {resolvedSection === 'recovery_hub' && hasAdminPermission(user, 'orders') && (
            <Suspense
              fallback={
                <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-8 text-center text-xs text-slate-500">
                  {t('Đang tải Trung tâm Khôi phục Giỏ hàng & VietQR...', 'Loading Cart & VietQR Recovery Engine...')}
                </div>
              }
            >
              <AdminRecoveryAutomationPanel />
            </Suspense>
          )}

          {/* 31. CARRIER SHIPPING (GHN/GHTK/VTP) & ZALO ZNS AUTOMATION HUB */}
          {resolvedSection === 'logistics_zns' && hasAdminPermission(user, 'orders') && (
            <Suspense
              fallback={
                <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-8 text-center text-xs text-slate-500">
                  {t('Đang tải Trung tâm Vận đơn GHN/GHTK & Zalo ZNS...', 'Loading Carrier Shipping & Zalo ZNS Hub...')}
                </div>
              }
            >
              <AdminLogisticsZnsPanel />
            </Suspense>
          )}

          {/* 32. ROAR CAFÉ CHAIN BOM/HQ SUPPLY ORDERS, B2B BRANCH POS, ROAST PRE-ORDERS & BATCH WAITLIST */}
          {resolvedSection === 'chain_ops' && hasAdminPermission(user, 'orders') && (
            <Suspense
              fallback={
                <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-8 text-center text-xs text-slate-500">
                  {t('Đang tải Trung tâm Chuỗi Quán BOM & Cung Ứng...', 'Loading Café Chain BOM & Supply Hub...')}
                </div>
              }
            >
              <AdminChainOpsPanel />
            </Suspense>
          )}
          </Suspense>
        </main>
      </div>

      {/* Lazy Admin Modals wrapped in Suspense */}
      <Suspense fallback={null}>
      {/* WooCommerce Product Editor Modal */}
      {productModalOpen && (
        <ProductEditorModal
          open={productModalOpen}
          product={editingProduct}
          mediaAssets={mediaAssets}
          onMediaUploaded={loadMedia}
          onClose={() => {
            setProductModalOpen(false);
            setEditingProduct(null);
          }}
          onSaved={loadAll}
        />
      )}

      {/* GS1 SKU & Barcode Selective Excel / CSV Export Modal */}
      <AdminCatalogExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        products={products}
        tableFilteredProducts={filteredProducts}
        selectedIds={selectedExportProductIds}
        onChangeSelectedIds={setSelectedExportProductIds}
        onNotify={(msg) => showToast(msg)}
      />

      {/* Media Picker for Brand Personalities */}
      {mascotPickerId !== null && (
        <MediaPickerModal
          open={mascotPickerId !== null}
          onClose={() => setMascotPickerId(null)}
          mediaAssets={mediaAssets}
          onMediaUploaded={loadMedia}
          title={t('Chọn hình ảnh linh vật từ thư viện', 'Select Mascot Artwork')}
          onSelect={async (val) => {
            if (mascotPickerId === null) return;
            await apiFetch(`/api/admin/personalities/${mascotPickerId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ customImageUrl: val }),
            });
            await refreshBootstrap();
            showToast(t('Đã cập nhật hình ảnh linh vật', 'Updated mascot artwork'));
            setMascotPickerId(null);
          }}
        />
      )}
      </Suspense>

      {/* Shopee-Style Order Detail & Resolution Modal */}
      {resolvingOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setResolvingOrder(null)}
        >
          <div
            className="bg-white dark:bg-[#16221D] rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-[#2C4238] text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-[#2C4238] flex items-center justify-between gap-4 sticky top-0 bg-white dark:bg-[#16221D] z-10">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#00552B] dark:text-[#6EE7A8]">
                  {t('Quản lý & Giải quyết Đơn hàng', 'Order Fulfillment & Resolution Center')}
                </p>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 font-mono">
                  {resolvingOrder.order_number} · {resolvingOrder.customer_name}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPrintingOrder(resolvingOrder)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#3E5C4E] hover:border-[#00552B] bg-white dark:bg-[#22342C] text-slate-800 dark:text-slate-100 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
                  {t('In 80mm / A5', 'Print 80mm / A5')}
                </button>
                <button
                  type="button"
                  onClick={() => setResolvingOrder(null)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* 5-Stage Shopee Order Stepper */}
              {resStatus === 'Cancelled' || resStatus === 'Returned' ? (
                <div
                  className={`p-3.5 rounded-xl border flex items-center gap-3 ${
                    resStatus === 'Cancelled'
                      ? 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-300'
                      : 'bg-orange-50 border-orange-200 text-orange-800'
                  }`}
                >
                  {resStatus === 'Cancelled' ? <XCircle className="w-5 h-5 shrink-0" /> : <RotateCcw className="w-5 h-5 shrink-0" />}
                  <div>
                    <p className="font-bold">
                      {resStatus === 'Cancelled'
                        ? t('Đơn hàng ở trạng thái ĐÃ HỦY', 'Order Status: CANCELLED')
                        : t('Đơn hàng đang xử lý TRẢ HÀNG / HOÀN TIỀN', 'Order Status: RETURN / REFUND')}
                    </p>
                    <p className="text-[11px] opacity-85 mt-0.5">
                      {t(
                        'Khi lưu trạng thái Hủy hoặc Trả hàng, hệ thống tự động hoàn trả tồn kho sản phẩm và gửi thông báo giải quyết đến khách hàng.',
                        'Saving Cancelled or Returned automatically restores product inventory and notifies the customer.'
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238] rounded-xl p-4">
                  <div className="grid grid-cols-5 gap-2">
                    {[
                      { id: 'Pending', vi: 'Chờ duyệt', en: 'Pending', icon: Clock },
                      { id: 'Confirmed', vi: 'Đã duyệt', en: 'Approved', icon: CheckCircle2 },
                      { id: 'Processing', vi: 'Đóng gói', en: 'Packing', icon: PackageCheck },
                      { id: 'Shipping', vi: 'Đang giao', en: 'Shipping', icon: Truck },
                      { id: 'Completed', vi: 'Hoàn thành', en: 'Completed', icon: CheckCircle2 },
                    ].map((st, idx) => {
                      const orderFlow = ['Pending', 'Confirmed', 'Processing', 'Shipping', 'Completed'];
                      const activeIdx = orderFlow.indexOf(resStatus);
                      const reached = idx <= activeIdx;
                      const IconComp = st.icon;
                      return (
                        <div key={st.id} className="flex flex-col items-center text-center gap-1.5">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center border ${
                              reached
                                ? 'bg-[#00552B] text-white border-[#00552B]'
                                : 'bg-white dark:bg-[#16221D] text-slate-400 border-slate-200 dark:border-[#2C4238]'
                            }`}
                          >
                            <IconComp className="w-4 h-4" />
                          </div>
                          <span className={`text-[11px] font-semibold ${reached ? 'text-[#00552B] dark:text-[#6EE7A8]' : 'text-slate-400'}`}>
                            {t(st.vi, st.en)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Order Line Items (4:5 thumbnails) + Pricing Summary */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-7 space-y-2.5">
                  <p className="font-bold text-slate-900 dark:text-slate-50">{t('Chi tiết sản phẩm', 'Order Items')}</p>
                  <div className="border border-slate-200 dark:border-[#2C4238] rounded-xl divide-y divide-slate-100 dark:divide-[#263A31]">
                    {(resolvingOrder.items || []).map((it: any) => (
                      <div key={it.id} className="p-3 flex items-center gap-3">
                        <img
                          src={resolveMediaUrl(it.product_image_key || 'product_robusta_house')}
                          alt={it.product_name_vi}
                          className="w-11 aspect-[4/5] rounded-lg object-cover border border-slate-200 dark:border-[#2C4238] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-slate-50 truncate">
                            {lang === 'en' ? it.product_name_en : it.product_name_vi}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {it.sku} · {localizeVariantLabel(it.variant_label, lang)} ·{' '}
                            {it.unit === 'kg'
                              ? `${it.quantity} kg (${Number(it.unit_price_vnd || 0).toLocaleString()} ₫/kg)`
                              : `×${it.quantity}`}
                          </p>
                        </div>
                        <span className="font-mono font-bold tabular-nums">{it.line_total_vnd.toLocaleString()} ₫</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-5 bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238] rounded-xl p-4 space-y-2">
                  <p className="font-bold text-slate-900 dark:text-slate-50">{t('Thông tin khách & Thanh toán', 'Customer & Billing')}</p>
                  <p className="text-slate-600 dark:text-slate-300">{resolvingOrder.customer_name} · {resolvingOrder.customer_phone}</p>
                  <p className="text-slate-600 dark:text-slate-300">{resolvingOrder.customer_email}</p>
                  <p className="text-slate-700 dark:text-slate-200 pt-1 border-t border-slate-200 dark:border-[#2C4238]/70">
                    <strong>{t('Địa chỉ:', 'Ship to:')}</strong> {resolvingOrder.shipping_address}
                  </p>
                  <div className="pt-2 border-t border-slate-200 dark:border-[#2C4238]/70 space-y-1 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">{t('Tạm tính:', 'Subtotal:')}</span>
                      <span className="font-mono">{(resolvingOrder.subtotal || 0).toLocaleString()} ₫</span>
                    </div>
                    {resolvingOrder.discount_amount > 0 && (
                      <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                        <span>{t('Giảm giá / Voucher:', 'Discount:')}</span>
                        <span className="font-mono">-{resolvingOrder.discount_amount.toLocaleString()} ₫</span>
                      </div>
                    )}
                    {resolvingOrder.points_discount > 0 && (
                      <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                        <span>{t('Quy đổi điểm:', 'Points Redeemed:')}</span>
                        <span className="font-mono">-{resolvingOrder.points_discount.toLocaleString()} ₫</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">{t('Phí vận chuyển:', 'Shipping:')}</span>
                      <span className="font-mono">{(resolvingOrder.shipping_fee || 0).toLocaleString()} ₫</span>
                    </div>
                    <div className="flex justify-between font-bold text-sm text-[#00552B] dark:text-[#6EE7A8] pt-1 border-t border-slate-200 dark:border-[#2C4238]">
                      <span>{t('Tổng đơn hàng:', 'Total:')}</span>
                      <span className="font-mono">{(resolvingOrder.total || 0).toLocaleString()} ₫</span>
                    </div>
                  </div>
                </div>
              </div>

              {resolvingOrder.notes && (
                <div className="bg-amber-50 dark:bg-amber-950/50/70 border border-amber-200 dark:border-amber-700/60/80 rounded-xl p-3.5 space-y-1">
                  <p className="font-bold text-amber-900">{t('Lịch sử ghi chú & giải quyết trước đó', 'Previous Notes & Resolution Log')}</p>
                  <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line">{resolvingOrder.notes}</p>
                </div>
              )}

              {/* Resolution Action Form */}
              <form onSubmit={handleSaveOrderResolution} className="space-y-4 border-t border-slate-200 dark:border-[#2C4238] pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Trạng thái xử lý đơn', 'Order Status')}</label>
                    <select
                      value={resStatus}
                      onChange={(e) => setResStatus(e.target.value)}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#23362E] font-semibold dark:text-slate-50"
                    >
                      {ORDER_STATUS_LIST.map((st) => (
                        <option key={st} value={st}>
                          {localizeOrderStatus(st, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Trạng thái thanh toán', 'Payment Status')}</label>
                    <select
                      value={resPayment}
                      onChange={(e) => setResPayment(e.target.value)}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#23362E] font-semibold dark:text-slate-50"
                    >
                      {PAYMENT_STATUS_LIST.map((pst) => (
                        <option key={pst} value={pst}>
                          {localizePaymentStatus(pst, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Đơn vị vận chuyển', 'Shipping Carrier')}</label>
                    <select
                      value={resCarrier}
                      onChange={(e) => setResCarrier(e.target.value)}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#23362E] dark:text-slate-50"
                    >
                      <option value="Giao Hàng Nhanh (GHN)">Giao Hàng Nhanh (GHN)</option>
                      <option value="Giao Hàng Tiết Kiệm (GHTK)">Giao Hàng Tiết Kiệm (GHTK)</option>
                      <option value="Viettel Post (VTP)">Viettel Post (VTP)</option>
                      <option value="Ahamove Express">Ahamove Express</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Mã vận đơn (Tracking Code)', 'Tracking Code')}</label>
                    <input
                      type="text"
                      value={resTracking}
                      onChange={(e) => setResTracking(e.target.value)}
                      placeholder="GHN-8826109..."
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 font-mono dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="font-semibold text-slate-700 dark:text-slate-200">
                      {t('Ghi chú giải quyết / Phản hồi gửi khách hàng', 'Resolution Note (Notifies Customer Account)')}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        t('Đã duyệt đơn & chuyển xưởng rang', 'Approved & routed to roastery'),
                        t('Đã đối soát thanh toán QR thành công', 'Verified QR payment transfer'),
                        t('Hoàn tất giải quyết đổi trả / hoàn tiền', 'Return/refund resolved'),
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setResNote(chip)}
                          className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#22342C] hover:bg-slate-200 dark:hover:bg-[#2D453A] text-[11px] text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={resNote}
                    onChange={(e) => setResNote(e.target.value)}
                    placeholder={t('Nhập hướng xử lý, lý do hoàn tiền hoặc thông báo giao hàng cho khách...', 'Enter resolution note, courier note, or refund decision...')}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setResolvingOrder(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                  >
                    {t('Đóng', 'Close')}
                  </button>
                  <button
                    type="submit"
                    disabled={savingOrderResolution}
                    className="px-5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {savingOrderResolution
                      ? t('Đang lưu & gửi thông báo...', 'Saving & Notifying...')
                      : t('Cập nhật & Giải quyết đơn hàng', 'Save & Resolve Order')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Admin -> Customer Notification Composer Modal */}
      {notifyModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setNotifyModalTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#16221D] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-[#2C4238] text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#2C4238] pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#00552B] dark:text-[#6EE7A8]">
                  {t('Gửi thông báo trực tiếp đến Khách hàng', 'Send Customer Notification')}
                </p>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  {notifyModalTarget.name}
                  {notifyModalTarget.email ? ` (${notifyModalTarget.email})` : ''}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setNotifyModalTarget(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <span className="text-slate-500 dark:text-slate-400 py-1">{t('Mẫu nhanh:', 'Templates:')}</span>
              <button
                type="button"
                onClick={() => {
                  setNotifyCategory('promo');
                  setNotifyTitleVi('Ưu đãi Thành viên: Giảm 15% mã THANHVIEN15');
                  setNotifyTitleEn('Member Exclusive: 15% Off Code THANHVIEN15');
                  setNotifyMessageVi('Sử dụng mã THANHVIEN15 tại bước thanh toán để nhận ưu đãi 15% cho mọi dòng cà phê rang xay ROAR COFFEE.');
                  setNotifyMessageEn('Apply THANHVIEN15 at checkout for 15% off all ROAR COFFEE roasted selections.');
                }}
                className="px-2.5 py-1 rounded bg-slate-100 dark:bg-[#22342C] hover:bg-slate-200 dark:hover:bg-[#2D453A] font-medium cursor-pointer"
              >
                + {t('Khuyến mãi 15%', '15% Promo')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNotifyCategory('loyalty');
                  setNotifyTitleVi('Thông báo Điểm thưởng & Đặc quyền Hạng');
                  setNotifyTitleEn('ROAR Points & Tier Privilege Notice');
                  setNotifyMessageVi('Tài khoản của bạn vừa được cập nhật quyền lợi thành viên ROAR COFFEE. Kiểm tra mục Điểm thưởng để quy đổi cho đơn hàng tiếp theo.');
                  setNotifyMessageEn('Your ROAR COFFEE membership benefits have been updated. Visit your Rewards ledger to redeem points.');
                }}
                className="px-2.5 py-1 rounded bg-slate-100 dark:bg-[#22342C] hover:bg-slate-200 dark:hover:bg-[#2D453A] font-medium cursor-pointer"
              >
                + {t('Tri ân điểm thưởng', 'Loyalty Update')}
              </button>
            </div>

            <form onSubmit={handleSendCustomerNotification} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Phân loại thông báo', 'Category')}</label>
                <select
                  value={notifyCategory}
                  onChange={(e) => setNotifyCategory(e.target.value as any)}
                  className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#23362E] dark:text-slate-50"
                >
                  <option value="promo">{t('Khuyến mãi & Voucher', 'Promotion & Voucher')}</option>
                  <option value="loyalty">{t('Điểm thưởng & Hạng thành viên', 'Loyalty & Membership')}</option>
                  <option value="order">{t('Cập nhật Đơn hàng', 'Order Update')}</option>
                  <option value="system">{t('Thông báo Hệ thống', 'System Notice')}</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Tiêu đề (VI) *', 'Title (VI) *')}</label>
                  <input
                    type="text"
                    required
                    value={notifyTitleVi}
                    onChange={(e) => setNotifyTitleVi(e.target.value)}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Tiêu đề (EN)', 'Title (EN)')}</label>
                  <input
                    type="text"
                    value={notifyTitleEn}
                    onChange={(e) => setNotifyTitleEn(e.target.value)}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Nội dung thông báo (VI) *', 'Message (VI) *')}</label>
                <textarea
                  rows={3}
                  required
                  value={notifyMessageVi}
                  onChange={(e) => setNotifyMessageVi(e.target.value)}
                  className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Nội dung (EN)', 'Message (EN)')}</label>
                <textarea
                  rows={2}
                  value={notifyMessageEn}
                  onChange={(e) => setNotifyMessageEn(e.target.value)}
                  className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNotifyModalTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                >
                  {t('Hủy', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={sendingNotify}
                  className="px-5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingNotify ? t('Đang gửi...', 'Sending...') : t('Gửi thông báo ngay', 'Send Notification')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {printingOrder && (
          <AdminOrderReceiptModal
            order={printingOrder}
            onClose={() => setPrintingOrder(null)}
          />
        )}

        {resetPasswordTarget && (
          <ResetPasswordModal
            target={resetPasswordTarget}
            onClose={() => setResetPasswordTarget(null)}
            onSuccess={loadAll}
          />
        )}

        {memberVaultTarget && (
          <AdminMemberVaultDrawer
            member={memberVaultTarget}
            onClose={() => setMemberVaultTarget(null)}
            canResetPassword={
              !(
                memberVaultTarget.role === 'admin' &&
                (!hasAdminPermission(user, 'team') ||
                  (memberVaultTarget.admin_role === 'super_admin' && !isActorSuperAdmin))
              )
            }
            onOpenResetPassword={(target) => {
              setResetPasswordTarget(target);
            }}
          />
        )}

        {warRoomOpen && (
          <SocialFlowWarRoomTvModal
            open={warRoomOpen}
            onClose={() => setWarRoomOpen(false)}
            orders={orders}
            inquiries={inquiries}
            customers={customers}
            socialData={socialFlowSnapshot}
          />
        )}

        {unifiedOpsOpen && (
          <UnifiedOperationsPanel
            open={unifiedOpsOpen}
            onClose={() => setUnifiedOpsOpen(false)}
          />
        )}

        {cmdPaletteOpen && (
          <AdminCommandPaletteModal
            open={cmdPaletteOpen}
            onClose={() => setCmdPaletteOpen(false)}
            products={products}
            promotions={promotions}
            inquiries={inquiries}
            onJumpSection={(sec) => setSection(sec as CmsSection)}
            onLaunchSocialFlow={(opts) => launchSocialFlow(opts)}
            onOpenWarRoom={() => setWarRoomOpen(true)}
          />
        )}
      </Suspense>
    </div>
  );
};

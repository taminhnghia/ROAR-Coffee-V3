import React, { Suspense, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Breadcrumb } from './components/Breadcrumb';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { MemberPushListener } from './components/MemberPushListener';
import { MobileBottomNav } from './components/MobileBottomNav';
import { SmartReminderDaemon } from './components/SmartReminderDaemon';
import { OfflineIndicator, PWAInstallBanner, PWAUpdateBanner } from './components/PWAInstallPrompt';
import { InvisibleOnboardingDaemon } from './components/InvisibleOnboardingDaemon';
import { TrackingPixelsManager } from './components/TrackingPixelsManager';
import { StoreProvider, useStore } from './context/StoreContext';
import { I18nProvider, stripLocalePrefix, useI18n } from './i18n/I18nContext';
import { NotFoundPage } from './pages/NotFoundPage';
import { captureReferralFromUrl } from './lib/roarCubeEngine';
import { captureSocialFlowUtmFromUrl } from './lib/utmTracker';
import { prefetchPrimaryRoutesIdle } from './lib/routePrefetch';
import { trackRouteForDailyQuest } from './lib/dailyQuestEngine';
import { installGlobalLoudspeakerUnlock } from './lib/mobileLoudspeakerAudio';
import {
  isDynamicImportError,
  lazyNamedWithRetry,
  triggerGuardedChunkReload,
} from './lib/lazyWithRetry';

const HomePage = lazyNamedWithRetry(() => import('./pages/HomePage'), 'HomePage');
const CafeChillPlayer = lazyNamedWithRetry(() => import('./components/CafeChillPlayer'), 'CafeChillPlayer');
const CartRecoveryBar = lazyNamedWithRetry(() => import('./components/CartRecoveryBar'), 'CartRecoveryBar');
const CoffeeCompareDock = lazyNamedWithRetry(() => import('./components/CoffeeCompareBar'), 'CoffeeCompareDock');
const FloatingAssistDock = lazyNamedWithRetry(() => import('./components/FloatingAssistDock'), 'FloatingAssistDock');
const LiveActivityToast = lazyNamedWithRetry(() => import('./components/LiveActivityToast'), 'LiveActivityToast');
const MorningFocusLoungeModal = lazyNamedWithRetry(
  () => import('./components/MorningFocusLoungeModal'),
  'MorningFocusLoungeModal'
);
const UnfinishedOrderReminder = lazyNamedWithRetry(
  () => import('./components/UnfinishedOrderReminder'),
  'UnfinishedOrderReminder'
);

const AccountPage = lazyNamedWithRetry(() => import('./pages/AccountPage'), 'AccountPage');
const AdminCmsPage = lazyNamedWithRetry(() => import('./pages/AdminCmsPage'), 'AdminCmsPage');
const RoarErpPage = lazyNamedWithRetry(() => import('./pages/RoarErpPage'), 'RoarErpPage');
const ContactPage = lazyNamedWithRetry(() => import('./pages/B2BPages'), 'ContactPage');
const LegalPage = lazyNamedWithRetry(() => import('./pages/B2BPages'), 'LegalPage');
const OemExportPage = lazyNamedWithRetry(() => import('./pages/B2BPages'), 'OemExportPage');
const PartnersPage = lazyNamedWithRetry(() => import('./pages/B2BPages'), 'PartnersPage');
const BrewingHandbookPage = lazyNamedWithRetry(() => import('./pages/BrewingHandbookPage'), 'BrewingHandbookPage');
const CartPage = lazyNamedWithRetry(() => import('./pages/CartCheckoutPage'), 'CartPage');
const CheckoutPage = lazyNamedWithRetry(() => import('./pages/CartCheckoutPage'), 'CheckoutPage');
const OrderTrackPage = lazyNamedWithRetry(() => import('./pages/CartCheckoutPage'), 'OrderTrackPage');
const CoffeeLabPage = lazyNamedWithRetry(() => import('./pages/CoffeeLabPage'), 'CoffeeLabPage');
const CommunityViralPage = lazyNamedWithRetry(() => import('./pages/CommunityViralPage'), 'CommunityViralPage');
const GiftUnboxingPage = lazyNamedWithRetry(() => import('./pages/GiftUnboxingPage'), 'GiftUnboxingPage');
const RoarGiftHubPage = lazyNamedWithRetry(() => import('./pages/RoarGiftHubPage'), 'RoarGiftHubPage');
const GreenCoffeePage = lazyNamedWithRetry(() => import('./pages/GreenCoffeePage'), 'GreenCoffeePage');
const JournalArticlePage = lazyNamedWithRetry(() => import('./pages/JournalPromotionsPages'), 'JournalArticlePage');
const JournalPage = lazyNamedWithRetry(() => import('./pages/JournalPromotionsPages'), 'JournalPage');
const MarketBulletinPage = lazyNamedWithRetry(() => import('./pages/MarketBulletinPage'), 'MarketBulletinPage');
const MarketBulletinDetailPage = lazyNamedWithRetry(() => import('./pages/MarketBulletinPage'), 'MarketBulletinDetailPage');
const PromotionsPage = lazyNamedWithRetry(() => import('./pages/JournalPromotionsPages'), 'PromotionsPage');
const MarketPricesPage = lazyNamedWithRetry(() => import('./pages/MarketPricesPage'), 'MarketPricesPage');
const PersonalitiesPage = lazyNamedWithRetry(() => import('./pages/PersonalitiesPage'), 'PersonalitiesPage');
const PlayGamesPage = lazyNamedWithRetry(() => import('./pages/PlayGamesPage'), 'PlayGamesPage');
const ProductDetailPage = lazyNamedWithRetry(() => import('./pages/ProductDetailPage'), 'ProductDetailPage');
const RoastBatchTrackerPage = lazyNamedWithRetry(() => import('./pages/RoastBatchTrackerPage'), 'RoastBatchTrackerPage');
const ShopPage = lazyNamedWithRetry(() => import('./pages/ShopPage'), 'ShopPage');
const SubscriptionPage = lazyNamedWithRetry(() => import('./pages/SubscriptionPage'), 'SubscriptionPage');
const RoarCubePage = lazyNamedWithRetry(() => import('./pages/RoarCubePage'), 'RoarCubePage');
const AboutPage = lazyNamedWithRetry(() => import('./pages/StoryPages'), 'AboutPage');
const BrewingGuidePage = lazyNamedWithRetry(() => import('./pages/StoryPages'), 'BrewingGuidePage');
const FarmMembershipPage = lazyNamedWithRetry(() => import('./pages/FarmMembershipPage'), 'FarmMembershipPage');
const FarmToCupPage = lazyNamedWithRetry(() => import('./pages/StoryPages'), 'FarmToCupPage');
const OriginsPage = lazyNamedWithRetry(() => import('./pages/StoryPages'), 'OriginsPage');
const SignatureReservePage = lazyNamedWithRetry(() => import('./pages/StoryPages'), 'SignatureReservePage');
const AffiliateMiniShopPage = lazyNamedWithRetry(() => import('./pages/AffiliateMiniShopPage'), 'AffiliateMiniShopPage');
const QuickOrderPage = lazyNamedWithRetry(() => import('./pages/QuickOrderPage'), 'QuickOrderPage');
const CafeCalculatorPage = lazyNamedWithRetry(() => import('./pages/CafeCalculatorPage'), 'CafeCalculatorPage');
const DistributorPage = lazyNamedWithRetry(() => import('./pages/DistributorPage'), 'DistributorPage');
const DistributorPortalPage = lazyNamedWithRetry(() => import('./pages/DistributorPortalPage'), 'DistributorPortalPage');
const ShortUrlPage = lazyNamedWithRetry(() => import('./pages/ShortLinkRedirectPage'), 'ShortUrlPage');
const ShortLinkRedirectPage = lazyNamedWithRetry(() => import('./pages/ShortLinkRedirectPage'), 'ShortLinkRedirectPage');
const ProposalSignPage = lazyNamedWithRetry(() => import('./pages/ProposalSignPage'), 'ProposalSignPage');
const B2bQuoteAcceptPage = lazyNamedWithRetry(() => import('./pages/B2bQuoteAcceptPage'), 'B2bQuoteAcceptPage');
const OemStudioPage = lazyNamedWithRetry(() => import('./pages/ProSuitePages'), 'OemStudioPage');
const DigitalCoaPage = lazyNamedWithRetry(() => import('./pages/ProSuitePages'), 'DigitalCoaPage');
const B2BCreditPortalPage = lazyNamedWithRetry(() => import('./pages/ProSuitePages'), 'B2BCreditPortalPage');
const CuppingTourPage = lazyNamedWithRetry(() => import('./pages/ProSuitePages'), 'CuppingTourPage');
const RmaSupportPage = lazyNamedWithRetry(() => import('./pages/ProSuitePages'), 'RmaSupportPage');
const BaristaSopPage = lazyNamedWithRetry(() => import('./pages/ProSuitePages'), 'BaristaSopPage');
const ScaCuppingLabPage = lazyNamedWithRetry(() => import('./pages/SpecialtySuitePages'), 'ScaCuppingLabPage');
const BrewWaterLabPage = lazyNamedWithRetry(() => import('./pages/SpecialtySuitePages'), 'BrewWaterLabPage');
const B2BSampleKitPage = lazyNamedWithRetry(() => import('./pages/SpecialtySuitePages'), 'B2BSampleKitPage');
const SupplyContractsPage = lazyNamedWithRetry(() => import('./pages/SpecialtySuitePages'), 'SupplyContractsPage');
const DeliveryPodPage = lazyNamedWithRetry(() => import('./pages/SpecialtySuitePages'), 'DeliveryPodPage');
const EquipmentCarePage = lazyNamedWithRetry(() => import('./pages/SpecialtySuitePages'), 'EquipmentCarePage');
const CafeMenuQrPage = lazyNamedWithRetry(() => import('./pages/SpecialtySuitePages'), 'CafeMenuQrPage');
const PartnerMediaKitPage = lazyNamedWithRetry(() => import('./pages/SpecialtySuitePages'), 'PartnerMediaKitPage');
const EsgImpactPage = lazyNamedWithRetry(() => import('./pages/SpecialtySuitePages'), 'EsgImpactPage');
const ToolsHubPage = lazyNamedWithRetry(() => import('./pages/ToolsHubPage'), 'ToolsHubPage');
const OpsCenterPage = lazyNamedWithRetry(() => import('./pages/OpsCenterPage'), 'OpsCenterPage');
const ComboBuilderPage = lazyNamedWithRetry(() => import('./pages/ComboBuilderPage'), 'ComboBuilderPage');
const NutritionPlannerPage = lazyNamedWithRetry(() => import('./pages/NutritionPlannerPage'), 'NutritionPlannerPage');
const CafeArenaPage = lazyNamedWithRetry(() => import('./pages/CafeArenaPage'), 'CafeArenaPage');
const FnbSuiteHubPage = lazyNamedWithRetry(
  () => import('./components/fnb/FnbSuiteHubPage'),
  'FnbSuiteHubPage'
);
const UserCoffeeUtilitiesPage = lazyNamedWithRetry(
  () => import('./components/UserCoffeeUtilitiesSuite'),
  'UserCoffeeUtilitiesPage'
);
const VisualQrOnboardingPage = lazyNamedWithRetry(() => import('./pages/VisualQrOnboardingPage'), 'VisualQrOnboardingPage');
const StoreLocatorPage = lazyNamedWithRetry(() => import('./pages/StoreLocatorPage'), 'StoreLocatorPage');
const CorporateGiftingPage = lazyNamedWithRetry(() => import('./pages/CorporateGiftingPage'), 'CorporateGiftingPage');
const CafeSampleKitPage = lazyNamedWithRetry(() => import('./pages/CafeSampleKitPage'), 'CafeSampleKitPage');
const BaristaLensPage = lazyNamedWithRetry(() => import('./pages/BaristaLensPage'), 'BaristaLensPage');
const PackagingStudio3DPage = lazyNamedWithRetry(() => import('./pages/PackagingStudio3DPage'), 'PackagingStudio3DPage');
const MultiBranchCafePage = lazyNamedWithRetry(() => import('./pages/MultiBranchCafePage'), 'MultiBranchCafePage');
const CoffeeComparePage = lazyNamedWithRetry(() => import('./pages/CoffeeComparePage'), 'CoffeeComparePage');
const RoarCafeChainPage = lazyNamedWithRetry(() => import('./pages/RoarCafeChainPage'), 'RoarCafeChainPage');
const RoastSchedulePage = lazyNamedWithRetry(() => import('./pages/RoastSchedulePage'), 'RoastSchedulePage');
const ExportFobCalculatorPage = lazyNamedWithRetry(() => import('./pages/ExportFobCalculatorPage'), 'ExportFobCalculatorPage');
const DigitalGiftCardPage = lazyNamedWithRetry(() => import('./pages/DigitalGiftCardPage'), 'DigitalGiftCardPage');
const RoarCafeQrOrderPage = lazyNamedWithRetry(() => import('./pages/RoarCafeQrOrderPage'), 'RoarCafeQrOrderPage');
const FranchisePortalPage = lazyNamedWithRetry(() => import('./pages/FranchisePortalPage'), 'FranchisePortalPage');
const OfficeCateringPage = lazyNamedWithRetry(() => import('./pages/OfficeCateringPage'), 'OfficeCateringPage');
const GuidedBrewTimerPage = lazyNamedWithRetry(() => import('./pages/GuidedBrewTimerPage'), 'GuidedBrewTimerPage');
const EquipmentQrServicePage = lazyNamedWithRetry(() => import('./pages/EquipmentQrServicePage'), 'EquipmentQrServicePage');
const PointsFlashStorePage = lazyNamedWithRetry(() => import('./pages/PointsFlashStorePage'), 'PointsFlashStorePage');
const BrewJournalPage = lazyNamedWithRetry(() => import('./pages/BrewJournalPage'), 'BrewJournalPage');
const CoffeeConverterPage = lazyNamedWithRetry(() => import('./pages/CoffeeConverterPage'), 'CoffeeConverterPage');
const BeanStorageAdvisorPage = lazyNamedWithRetry(() => import('./pages/BeanStorageAdvisorPage'), 'BeanStorageAdvisorPage');
const SeasonalRdLabPage = lazyNamedWithRetry(() => import('./pages/SeasonalRdLabPage'), 'SeasonalRdLabPage');
const CoffeeCalorieMacroPage = lazyNamedWithRetry(() => import('./pages/ConsumerCoffeeToolsPage'), 'CoffeeCalorieMacroPage');
const CleanCoffeeLabelCheckerPage = lazyNamedWithRetry(() => import('./pages/ConsumerCoffeeToolsPage'), 'CleanCoffeeLabelCheckerPage');
const TravelCoffeeKitPage = lazyNamedWithRetry(() => import('./pages/ConsumerCoffeeToolsPage'), 'TravelCoffeeKitPage');
const BluetoothScalePage = lazyNamedWithRetry(() => import('./pages/BluetoothScalePage'), 'BluetoothScalePage');
const GreenBeanDefectCounterPage = lazyNamedWithRetry(() => import('./pages/B2bExpertToolsPage'), 'GreenBeanDefectCounterPage');
const EudrComplianceCheckerPage = lazyNamedWithRetry(() => import('./pages/B2bExpertToolsPage'), 'EudrComplianceCheckerPage');
const CafeLocationScorecardPage = lazyNamedWithRetry(() => import('./pages/B2bExpertToolsPage'), 'CafeLocationScorecardPage');
const EcommerceFeeCalculatorPage = lazyNamedWithRetry(() => import('./pages/EcommerceLabelToolsPage'), 'EcommerceFeeCalculatorPage');
const CoffeeLabelStudioPage = lazyNamedWithRetry(() => import('./pages/EcommerceLabelToolsPage'), 'CoffeeLabelStudioPage');
const RoastRorAnalyzerPage = lazyNamedWithRetry(() => import('./pages/RoasteryEquipmentToolsPage'), 'RoastRorAnalyzerPage');
const CoffeeMachineAdvisorPage = lazyNamedWithRetry(() => import('./pages/RoasteryEquipmentToolsPage'), 'CoffeeMachineAdvisorPage');
const SalesLandingPage = lazyNamedWithRetry(() => import('./pages/SalesLandingPage'), 'SalesLandingPage');
const RoastedCollectionLandingPage = lazyNamedWithRetry(
  () => import('./pages/RoastedCollectionLandingPage'),
  'RoastedCollectionLandingPage'
);
const ProgrammaticSeoLandingPage = lazyNamedWithRetry(
  () => import('./pages/ProgrammaticSeoLandingPage'),
  'ProgrammaticSeoLandingPage'
);
const CoffeeSavingsViralPage = lazyNamedWithRetry(
  () => import('./pages/CoffeeSavingsViralPage'),
  'CoffeeSavingsViralPage'
);
const GroupGiftUnlockPage = lazyNamedWithRetry(
  () => import('./pages/GroupGiftUnlockPage'),
  'GroupGiftUnlockPage'
);
const TrialPack99kPage = lazyNamedWithRetry(
  () => import('./pages/TrialPack99kPage'),
  'TrialPack99kPage'
);
const GrindDialInTroubleshooterPage = lazyNamedWithRetry(
  () => import('./pages/UtilityToolsSuitePage'),
  'GrindDialInTroubleshooterPage'
);
const PartnerWifiStandeePage = lazyNamedWithRetry(
  () => import('./pages/UtilityToolsSuitePage'),
  'PartnerWifiStandeePage'
);
const MilkSteamingLabPage = lazyNamedWithRetry(
  () => import('./pages/SpecialtyUtilitiesWave2Page'),
  'MilkSteamingLabPage'
);
const BlindTastingPartyPage = lazyNamedWithRetry(
  () => import('./pages/SpecialtyUtilitiesWave2Page'),
  'BlindTastingPartyPage'
);
const LivePvpArenaPage = React.lazy(() => import('./pages/LivePvpArenaPage'));
const RoarAcademyPage = React.lazy(() => import('./pages/RoarAcademyPage'));
const VerifyCertificatePage = React.lazy(() => import('./pages/VerifyCertificatePage'));
const AcousticCoffeeLabPage = React.lazy(() => import('./pages/AcousticCoffeeLabPage'));
const EquipmentExchangePage = React.lazy(() => import('./pages/EquipmentExchangePage'));
const SmartNavigatorPage = React.lazy(() => import('./pages/SmartNavigatorPage'));
const SupportChatPage = React.lazy(() => import('./pages/SupportChatPage'));
const RoastColorGrindLabPage = React.lazy(() => import('./pages/RoastColorGrindLabPage'));
const CafeExplorerPage = React.lazy(() => import('./pages/CafeExplorerPage'));
const RecipeCardStudioPage = React.lazy(() => import('./pages/RecipeCardStudioPage'));
const WeatherBrewAdvisorPage = React.lazy(() => import('./pages/WeatherBrewAdvisorPage'));
const VoiceGiftStudioPage = React.lazy(() => import('./pages/VoiceGiftStudioPage'));

function RouteLoadingFallback() {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6 animate-pulse">
      <div className="space-y-3 max-w-xl">
        <div className="h-3 w-28 rounded bg-[#00552B]/15 dark:bg-[#C6A667]/20" />
        <div className="h-8 w-3/4 rounded-lg bg-[#202020]/10 dark:bg-white/10" />
        <div className="h-4 w-full rounded bg-[#202020]/8 dark:bg-white/8" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((k) => (
          <div
            key={k}
            className="rounded-xl border border-[#202020]/8 dark:border-white/10 bg-white/70 dark:bg-[#16221C]/70 overflow-hidden"
          >
            <div className="aspect-[4/5] bg-[#202020]/8 dark:bg-white/8" />
            <div className="p-3.5 space-y-2">
              <div className="h-3 w-1/2 rounded bg-[#202020]/10 dark:bg-white/10" />
              <div className="h-4 w-4/5 rounded bg-[#202020]/12 dark:bg-white/12" />
              <div className="h-8 w-full rounded-lg bg-[#00552B]/15 dark:bg-[#C6A667]/15" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode; resetKey?: string },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode; resetKey?: string }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prevProps: { children: React.ReactNode; resetKey?: string }) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error) {
    if (isDynamicImportError(error)) {
      triggerGuardedChunkReload();
    }
  }

  render() {
    if (this.state.error) {
      const isChunkErr = isDynamicImportError(this.state.error);
      return (
        <div className="min-h-screen bg-[#F8F5EF] text-[#202020] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white rounded-xl border border-[#202020]/15 p-6 space-y-3 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#00552B]">ROAR COFFEE®</p>
            <h1 className="text-xl font-bold">
              {isChunkErr ? 'Đang cập nhật phiên bản mới' : 'Không thể hiển thị nội dung'}
            </h1>
            <p className="text-xs text-[#202020]/75 leading-relaxed">
              {isChunkErr
                ? 'Kết nối mạng tạm gián đoạn hoặc hệ thống vừa cập nhật bản dựng mới. Nhấn tải lại để tiếp tục ngay.'
                : this.state.error.message}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Tải lại trang
              </button>
              <button
                type="button"
                onClick={() => this.setState({ error: null })}
                className="px-4 py-2 border border-[#202020]/20 text-[#202020] text-xs font-medium rounded-lg hover:bg-black/5 cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const shopScrollMemory = new Map<string, number>();

function ScrollToTop() {
  const { pathname } = useLocation();
  const prevRouteRef = useRef(stripLocalePrefix(pathname));

  useEffect(() => {
    const nextRoute = stripLocalePrefix(pathname);
    const prevRoute = prevRouteRef.current;

    if (prevRoute !== nextRoute) {
      // Save catalog scroll position when entering a product page
      if (
        (prevRoute === '/shop' || prevRoute.startsWith('/coffee/') || prevRoute.startsWith('/category/')) &&
        nextRoute.startsWith('/product/')
      ) {
        shopScrollMemory.set(prevRoute, window.scrollY);
      }

      const isSwitchingGame =
        (prevRoute.startsWith('/play') || prevRoute.startsWith('/games') || prevRoute.startsWith('/roar-play')) &&
        (nextRoute.startsWith('/play') || nextRoute.startsWith('/games') || nextRoute.startsWith('/roar-play'));
      prevRouteRef.current = nextRoute;

      if (!isSwitchingGame) {
        const savedY =
          prevRoute.startsWith('/product/') && shopScrollMemory.has(nextRoute)
            ? shopScrollMemory.get(nextRoute)
            : undefined;
        if (typeof savedY === 'number' && savedY > 0) {
          shopScrollMemory.delete(nextRoute);
          window.requestAnimationFrame(() => {
            window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
          });
        } else {
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }
      }
    }
  }, [pathname]);

  return null;
}

function GlobalReferralCapture() {
  const { search } = useLocation();
  useEffect(() => {
    captureReferralFromUrl();
    captureSocialFlowUtmFromUrl();
  }, [search]);
  return null;
}

function GlobalSharedCartHydrator() {
  const { pathname, search } = useLocation();
  const { addToCart, setCartOpen, showToast } = useStore();
  const { t } = useI18n();
  const handledRef = useRef<string>('');

  useEffect(() => {
    const cleanRoute = stripLocalePrefix(pathname);
    // CartPage already handles ?share_cart= directly
    if (cleanRoute === '/cart') return;
    const params = new URLSearchParams(search);
    const token = params.get('share_cart');
    if (!token || handledRef.current === token) return;
    handledRef.current = token;

    let cancelled = false;
    Promise.all([
      import('./lib/memberPreferences'),
      import('./lib/staticFallback'),
      import('./lib/pricing'),
    ])
      .then(async ([prefs, fallback, pricing]) => {
        if (cancelled) return;
        const entries = prefs.decodeSharedCart(token);
        if (entries.length === 0) return;
        const allProducts = await fallback.fetchProductsWithFallback(new URLSearchParams());
        if (cancelled) return;
        const bySlug = new Map((allProducts || []).map((p) => [p.slug, p]));
        let addedCount = 0;
        for (const entry of entries) {
          const p = bySlug.get(entry.s);
          if (!p) continue;
          const isBulkKg = p.category === 'roasted_beans' || p.category === 'green_bean';
          const matchedVar = entry.v
            ? (p.variants || []).find((v) => v.label === entry.v) || p.variants?.[0]
            : p.variants?.[0];
          const tier =
            isBulkKg && p.pricing_tiers?.length ? pricing.resolveVolumeTier(p.pricing_tiers, entry.q) : null;
          addToCart({
            productId: p.id,
            slug: p.slug,
            sku: matchedVar?.sku || p.sku,
            nameVi: p.name_vi,
            nameEn: p.name_en,
            variantLabel: entry.v || matchedVar?.label || (isBulkKg ? `${entry.q} kg` : '250g'),
            unitPriceVnd: tier ? tier.priceVnd : matchedVar?.priceVnd || p.price_vnd,
            unitPriceUsd: tier ? tier.priceUsd : matchedVar?.priceUsd || p.price_usd,
            quantity: entry.q,
            imageKey: matchedVar?.imageKey || p.image_key,
            unit: isBulkKg ? 'kg' : 'unit',
            pricingTiers: isBulkKg ? p.pricing_tiers : undefined,
          });
          addedCount += 1;
        }
        if (addedCount > 0) {
          setCartOpen(true);
          showToast(
            t(
              `Đã nạp ${addedCount} sản phẩm từ liên kết giỏ hàng được chia sẻ!`,
              `Loaded ${addedCount} products from shared cart link!`
            )
          );
        }
        try {
          params.delete('share_cart');
          const nextSearch = params.toString();
          const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
          window.history.replaceState(window.history.state, '', nextUrl);
        } catch {
          // ignore history replace errors
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [pathname, search, addToCart, setCartOpen, showToast, t]);

  return null;
}

function CartAriaLiveAnnouncer() {
  const { cartCount, cartSubtotalVnd, formatPrice } = useStore();
  const { t } = useI18n();
  const prevCountRef = useRef<number>(cartCount);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (prevCountRef.current === cartCount) return;
    prevCountRef.current = cartCount;
    setAnnouncement(
      cartCount === 0
        ? t('Giỏ hàng hiện đang trống.', 'Your shopping cart is now empty.')
        : t(
            `Giỏ hàng đã cập nhật: ${cartCount} sản phẩm, tạm tính ${formatPrice(cartSubtotalVnd)}.`,
            `Shopping cart updated: ${cartCount} items, subtotal ${formatPrice(cartSubtotalVnd)}.`
          )
    );
  }, [cartCount, cartSubtotalVnd, formatPrice, t]);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {announcement}
    </div>
  );
}

function RouteProgressBar() {
  const { pathname } = useLocation();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    prefetchPrimaryRoutesIdle();
  }, []);

  useEffect(() => {
    trackRouteForDailyQuest(stripLocalePrefix(pathname));
    setVisible(true);
    setProgress(35);
    const t1 = window.setTimeout(() => setProgress(82), 90);
    const t2 = window.setTimeout(() => setProgress(100), 220);
    const t3 = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 420);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2.5px] z-[120] pointer-events-none bg-transparent"
    >
      <div
        className="h-full bg-gradient-to-r from-[#00552B] via-[#C6A667] to-[#E6C98B] transition-all duration-200 ease-out shadow-[0_0_8px_rgba(198,166,103,0.7)]"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

function renderPublicRoutes() {
  return (
    <>
    <Route index element={<HomePage />} />
    <Route path="mua-ngay" element={<SalesLandingPage />} />
    <Route path="dung-thu-99k" element={<TrialPack99kPage />} />
    <Route path="combo-dung-thu" element={<TrialPack99kPage />} />
    <Route path="landing" element={<SalesLandingPage />} />
    <Route path="offer" element={<SalesLandingPage />} />
    <Route path="bo-suu-tap-rang-moc" element={<SalesLandingPage />} />
    <Route path="uu-dai-ca-phe-rang" element={<RoastedCollectionLandingPage />} />
    <Route path="bo-suu-tap-rang-xay-hat-s18" element={<RoastedCollectionLandingPage />} />
    <Route path="roast-collection-35" element={<RoastedCollectionLandingPage />} />
    <Route path="giai-phap" element={<ProgrammaticSeoLandingPage />} />
    <Route path="giai-phap/:slug" element={<ProgrammaticSeoLandingPage />} />
    <Route path="ca-phe-rang-moc-pha-phin" element={<ProgrammaticSeoLandingPage forcedSlug="ca-phe-rang-moc-pha-phin" />} />
    <Route path="ca-phe-pha-may-espresso-cho-quan" element={<ProgrammaticSeoLandingPage forcedSlug="ca-phe-pha-may-espresso-cho-quan" />} />
    <Route path="ca-phe-robusta-honey-tay-nguyen" element={<ProgrammaticSeoLandingPage forcedSlug="ca-phe-robusta-honey-tay-nguyen" />} />
    <Route path="ca-phe-arabica-cau-dat" element={<ProgrammaticSeoLandingPage forcedSlug="ca-phe-arabica-cau-dat" />} />
    <Route path="ca-phe-giam-can-eat-clean" element={<ProgrammaticSeoLandingPage forcedSlug="ca-phe-giam-can-eat-clean" />} />
    <Route path="ca-phe-van-phong-tiet-kiem" element={<ProgrammaticSeoLandingPage forcedSlug="ca-phe-van-phong-tiet-kiem" />} />
    <Route path="mua-ca-phe-sach-tphcm" element={<ProgrammaticSeoLandingPage forcedSlug="mua-ca-phe-sach-tphcm" />} />
    <Route path="mua-ca-phe-sach-ha-noi" element={<ProgrammaticSeoLandingPage forcedSlug="mua-ca-phe-sach-ha-noi" />} />
    <Route path="ca-phe-phin-giay-du-lich" element={<ProgrammaticSeoLandingPage forcedSlug="ca-phe-phin-giay-du-lich" />} />
    <Route path="so-sanh-chi-phi-1-ly" element={<CoffeeSavingsViralPage />} />
    <Route path="mo-khoa-qua-nhom" element={<GroupGiftUnlockPage />} />
    <Route path="shop" element={<ShopPage />} />
    <Route path="coffee/roasted" element={<ShopPage defaultCategory="roasted" />} />
    <Route path="coffee/roasted-beans" element={<ShopPage defaultCategory="roasted_beans" />} />
    <Route path="coffee/ca-phe-phin-giay" element={<ShopPage defaultCategory="drip_bag" />} />
    <Route path="coffee/drip-bag" element={<ShopPage defaultCategory="drip_bag" />} />
    <Route path="coffee/green-coffee" element={<ShopPage defaultCategory="green_bean" />} />
    <Route path="coffee/instant" element={<ShopPage defaultCategory="instant" />} />
    <Route path="coffee/hat-do-an-nhe-cacao" element={<ShopPage defaultCategory="nuts_snacks_cacao" />} />
    <Route path="coffee/nuts-snacks-cacao" element={<ShopPage defaultCategory="nuts_snacks_cacao" />} />
    <Route path="coffee/pepper" element={<ShopPage defaultCategory="pepper" />} />
    <Route path="coffee/gift-vouchers" element={<ShopPage defaultCategory="gift_voucher" />} />
    <Route path="coffee/green-beans" element={<GreenCoffeePage />} />
    <Route path="green-coffee" element={<GreenCoffeePage />} />
    <Route path="category/roasted-coffee" element={<ShopPage defaultCategory="roasted" />} />
    <Route path="category/roasted-beans" element={<ShopPage defaultCategory="roasted_beans" />} />
    <Route path="category/ca-phe-phin-giay" element={<ShopPage defaultCategory="drip_bag" />} />
    <Route path="category/drip-bag" element={<ShopPage defaultCategory="drip_bag" />} />
    <Route path="category/instant" element={<ShopPage defaultCategory="instant" />} />
    <Route path="category/hat-do-an-nhe-cacao" element={<ShopPage defaultCategory="nuts_snacks_cacao" />} />
    <Route path="category/pepper" element={<ShopPage defaultCategory="pepper" />} />
    <Route path="pepper" element={<ShopPage defaultCategory="pepper" />} />
    <Route path="category/gift-vouchers" element={<ShopPage defaultCategory="gift_voucher" />} />
    <Route path="category/green-coffee" element={<ShopPage defaultCategory="green_bean" />} />
    <Route path="ops" element={<OpsCenterPage />} />
    <Route path="ops/pos" element={<OpsCenterPage initialTab="pos" />} />
    <Route path="ops/cards" element={<OpsCenterPage initialTab="cards" />} />
    <Route path="stores" element={<StoreLocatorPage />} />
    <Route path="diem-ban" element={<StoreLocatorPage />} />
    <Route path="he-thong-cua-hang" element={<StoreLocatorPage />} />
    <Route path="corporate-gifts" element={<CorporateGiftingPage />} />
    <Route path="qua-tang-doanh-nghiep" element={<CorporateGiftingPage />} />
    <Route path="cafe-arena" element={<CafeArenaPage />} />
    <Route path="cafe-arena/:code" element={<CafeArenaPage />} />
    <Route path="phong-dau-quan" element={<CafeArenaPage />} />
    <Route path="phong-dau-quan/:code" element={<CafeArenaPage />} />
    <Route path="b2b" element={<PartnersPage />} />
    <Route path="combo-tiet-kiem" element={<ComboBuilderPage />} />
    <Route path="mix-match" element={<ComboBuilderPage />} />
    <Route path="mix-combo" element={<ComboBuilderPage />} />
    <Route path="tu-chon-combo" element={<ComboBuilderPage />} />
    <Route path="combo-builder" element={<ComboBuilderPage />} />
    <Route path="dinh-duong-7-ngay" element={<NutritionPlannerPage />} />
    <Route path="nutrition-planner" element={<NutritionPlannerPage />} />
    <Route path="dat-nhanh" element={<QuickOrderPage />} />
    <Route path="quick-order" element={<QuickOrderPage />} />
    <Route path="du-toan-quan-cafe" element={<CafeCalculatorPage />} />
    <Route path="tinh-loi-nhuan-quan" element={<CafeCalculatorPage />} />
    <Route path="bao-gia-si" element={<CafeCalculatorPage />} />
    <Route path="bang-gia-si" element={<CafeCalculatorPage />} />
    <Route path="cafe-calculator" element={<CafeCalculatorPage />} />
    <Route path="track-order" element={<OrderTrackPage />} />
    <Route path="order-track" element={<OrderTrackPage />} />
    <Route path="order-tracking" element={<OrderTrackPage />} />
    <Route path="tra-cuu-don-hang" element={<OrderTrackPage />} />
    <Route path="dai-su" element={<AffiliateMiniShopPage />} />
    <Route path="dai-su/:code" element={<AffiliateMiniShopPage />} />
    <Route path="tuyen-koc-ctv" element={<AffiliateMiniShopPage />} />
    <Route path="ctv" element={<AffiliateMiniShopPage />} />
    <Route path="ambassador" element={<AffiliateMiniShopPage />} />
    <Route path="ambassador/:code" element={<AffiliateMiniShopPage />} />
    <Route path="product/:slug" element={<ProductDetailPage />} />
    <Route path="personalities" element={<PersonalitiesPage />} />
    <Route path="personalities/:slug" element={<PersonalitiesPage />} />
    <Route path="origins" element={<OriginsPage />} />
    <Route path="regions" element={<OriginsPage />} />
    <Route path="farm-to-cup" element={<FarmToCupPage />} />
    <Route path="quality" element={<FarmToCupPage />} />
    <Route path="brewing" element={<BrewingGuidePage />} />
    <Route path="brewing-handbook" element={<BrewingHandbookPage />} />
    <Route path="brewing-handbook/:slug" element={<BrewingHandbookPage />} />
    <Route path="cam-nang-pha-che" element={<BrewingHandbookPage />} />
    <Route path="cam-nang-pha-che/:slug" element={<BrewingHandbookPage />} />
    <Route path="about" element={<AboutPage />} />
    <Route path="ve-roar" element={<AboutPage />} />
    <Route path="signature-reserve" element={<SignatureReservePage />} />
    <Route path="farm-membership" element={<FarmMembershipPage />} />
    <Route path="the-thanh-vien" element={<FarmMembershipPage initialTab="cards" initialCardType="roar_club" />} />
    <Route path="the-hang-xom" element={<FarmMembershipPage initialTab="cards" initialCardType="roar_neighbor" />} />
    <Route path="trang-trai-roar" element={<FarmMembershipPage initialTab="farm" />} />
    <Route path="promotions" element={<PromotionsPage />} />
    <Route path="khuyen-mai" element={<PromotionsPage />} />
    <Route path="uu-dai" element={<PromotionsPage />} />
    <Route path="voucher" element={<PromotionsPage />} />
    <Route path="san-voucher" element={<PromotionsPage />} />
    <Route path="play" element={<PlayGamesPage />} />
    <Route path="play/:gameSlug" element={<PlayGamesPage />} />
    <Route path="games" element={<PlayGamesPage />} />
    <Route path="games/:gameSlug" element={<PlayGamesPage />} />
    <Route path="tro-choi" element={<PlayGamesPage />} />
    <Route path="tro-choi/:gameSlug" element={<PlayGamesPage />} />
    <Route path="roar-play" element={<PlayGamesPage />} />
    <Route path="roar-play/:gameSlug" element={<PlayGamesPage />} />
    <Route path="partners" element={<PartnersPage />} />
    <Route path="b2b-wholesale" element={<PartnersPage />} />
    <Route path="cua-hang" element={<ShopPage />} />
    <Route path="san-pham" element={<ShopPage />} />
    <Route path="media-kit" element={<PartnerMediaKitPage />} />
    <Route path="kho-tai-lieu" element={<PartnerMediaKitPage />} />
    <Route path="subscription" element={<SubscriptionPage />} />
    <Route path="tai-khoan" element={<AccountPage />} />
    <Route path="lien-he" element={<ContactPage />} />
    <Route path="dai-ly" element={<DistributorPage />} />
    <Route path="distributor" element={<DistributorPage />} />
    <Route path="cong-dai-ly" element={<DistributorPortalPage />} />
    <Route path="distributor-portal" element={<DistributorPortalPage />} />
    <Route path="oem-export" element={<OemExportPage />} />
    <Route path="oem-private-label" element={<OemExportPage />} />
    <Route path="gia-thi-truong" element={<MarketPricesPage />} />
    <Route path="market-prices" element={<MarketPricesPage />} />
    <Route path="journal" element={<JournalPage />} />
    <Route path="journal/:slug" element={<JournalArticlePage />} />
    <Route path="ban-tin-thi-truong" element={<MarketBulletinPage />} />
    <Route path="ban-tin-thi-truong/:slug" element={<MarketBulletinDetailPage />} />
    <Route path="cart" element={<CartPage />} />
    <Route path="checkout" element={<CheckoutPage />} />
    <Route path="orders/track" element={<OrderTrackPage />} />
    <Route path="subscriptions" element={<SubscriptionPage />} />
    <Route path="giao-dinh-ky" element={<SubscriptionPage />} />
    <Route path="dat-dinh-ky" element={<SubscriptionPage />} />
    <Route path="trace" element={<RoastBatchTrackerPage />} />
    <Route path="trace/:code" element={<RoastBatchTrackerPage />} />
    <Route path="lo-rang" element={<RoastBatchTrackerPage />} />
    <Route path="lo-rang/:code" element={<RoastBatchTrackerPage />} />
    <Route path="roast-tracker" element={<RoastBatchTrackerPage />} />
    <Route path="truy-xuat-me-rang" element={<RoastBatchTrackerPage />} />
    <Route path="gift" element={<RoarGiftHubPage section="home" />} />
    <Route path="gift/studio" element={<RoarGiftHubPage section="studio" />} />
    <Route path="gift/quick" element={<RoarGiftHubPage section="studio" />} />
    <Route path="gift/templates" element={<RoarGiftHubPage section="templates" />} />
    <Route path="gift/card" element={<RoarGiftHubPage section="card" />} />
    <Route path="gift/cards" element={<RoarGiftHubPage section="card" />} />
    <Route path="gift/shop" element={<RoarGiftHubPage section="shop" />} />
    <Route path="gift/box" element={<RoarGiftHubPage section="box" />} />
    <Route path="gift/personality" element={<RoarGiftHubPage section="personality" />} />
    <Route path="gift/calendar" element={<RoarGiftHubPage section="calendar" />} />
    <Route path="gift/business" element={<RoarGiftHubPage section="business" />} />
    <Route path="gift/:token" element={<GiftUnboxingPage />} />
    <Route path="account/gifts" element={<RoarGiftHubPage section="my_gifts" />} />
    <Route path="community" element={<CommunityViralPage defaultTab="feed" />} />
    <Route path="cong-dong" element={<CommunityViralPage defaultTab="feed" />} />
    <Route path="hop-gu-ca-phe" element={<CommunityViralPage defaultTab="match" />} />
    <Route path="coffee-match" element={<CommunityViralPage defaultTab="match" />} />
    <Route path="dai-chien-bo-lac" element={<CommunityViralPage defaultTab="clan" />} />
    <Route path="clan-war" element={<CommunityViralPage defaultTab="clan" />} />
    <Route path="giai-dau-tuan" element={<CommunityViralPage defaultTab="tournament" />} />
    <Route path="weekly-tournament" element={<CommunityViralPage defaultTab="tournament" />} />
    <Route path="bo-suu-tap-linh-vat" element={<CommunityViralPage defaultTab="blindbox" />} />
    <Route path="blind-box" element={<CommunityViralPage defaultTab="blindbox" />} />
    <Route path="to-doi-diem-danh" element={<CommunityViralPage defaultTab="squad" />} />
    <Route path="squad-streak" element={<CommunityViralPage defaultTab="squad" />} />
    <Route path="chem-gia-tap-the" element={<CommunityViralPage defaultTab="slash" />} />
    <Route path="group-slash" element={<CommunityViralPage defaultTab="slash" />} />
    <Route path="san-me-rang-moi" element={<CommunityViralPage defaultTab="roastdrop" />} />
    <Route path="live-roast-drop" element={<CommunityViralPage defaultTab="roastdrop" />} />
    <Route path="dau-gia" element={<CommunityViralPage defaultTab="auction" />} />
    <Route path="live-auction" element={<CommunityViralPage defaultTab="auction" />} />
    <Route path="ca-phe-treo" element={<CommunityViralPage defaultTab="suspended" />} />
    <Route path="suspended-coffee" element={<CommunityViralPage defaultTab="suspended" />} />
    <Route path="thu-thach-7-ngay" element={<CommunityViralPage defaultTab="habit7" />} />
    <Route path="7-day-challenge" element={<CommunityViralPage defaultTab="habit7" />} />
    <Route path="phong-thu-nem" element={<CommunityViralPage defaultTab="cupping" />} />
    <Route path="cupping-room" element={<CommunityViralPage defaultTab="cupping" />} />
    <Route path="binh-chon-gu" element={<CommunityViralPage defaultTab="poll" />} />
    <Route path="daily-poll" element={<CommunityViralPage defaultTab="poll" />} />
    <Route path="the-gu-story" element={<CommunityViralPage defaultTab="story" />} />
    <Route path="story-card" element={<CommunityViralPage defaultTab="story" />} />
    <Route path="roar-wrapped" element={<CommunityViralPage defaultTab="wrapped" />} />
    <Route path="tong-ket-gu-ca-phe" element={<CommunityViralPage defaultTab="wrapped" />} />
    <Route path="moi-ban" element={<VisualQrOnboardingPage />} />
    <Route path="invite" element={<VisualQrOnboardingPage />} />
    <Route path="invite/:code" element={<VisualQrOnboardingPage />} />
    <Route path="ref/:code" element={<VisualQrOnboardingPage />} />
    <Route path="join" element={<VisualQrOnboardingPage />} />
    <Route path="join/:code" element={<VisualQrOnboardingPage />} />
    <Route path="qr" element={<VisualQrOnboardingPage />} />
    <Route path="qr/:code" element={<VisualQrOnboardingPage />} />
    <Route path="thanh-vien-nhanh" element={<VisualQrOnboardingPage />} />
    <Route path="referral" element={<CommunityViralPage defaultTab="referral" />} />
    <Route path="tarot" element={<CommunityViralPage defaultTab="tarot" />} />
    <Route path="rut-que-ca-phe" element={<CommunityViralPage defaultTab="tarot" />} />
    <Route path="passport" element={<CommunityViralPage defaultTab="passport" />} />
    <Route path="ho-chieu-ca-phe" element={<CommunityViralPage defaultTab="passport" />} />
    <Route path="restock" element={<CommunityViralPage defaultTab="restock" />} />
    <Route path="nhac-het-hat" element={<CommunityViralPage defaultTab="restock" />} />
    <Route path="group-order" element={<CommunityViralPage defaultTab="group" />} />
    <Route path="mua-chung" element={<CommunityViralPage defaultTab="group" />} />
    <Route path="lucky-envelope" element={<CommunityViralPage defaultTab="lucky" />} />
    <Route path="lucky-envelope/:code" element={<CommunityViralPage defaultTab="lucky" />} />
    <Route path="chia-loc" element={<CommunityViralPage defaultTab="lucky" />} />
    <Route path="recipes" element={<CommunityViralPage defaultTab="recipes" />} />
    <Route path="cong-thuc" element={<CommunityViralPage defaultTab="recipes" />} />
    <Route path="vietnam-map" element={<CommunityViralPage defaultTab="map" />} />
    <Route path="ban-do-roar" element={<CommunityViralPage defaultTab="map" />} />
    <Route path="badges" element={<CommunityViralPage defaultTab="badges" />} />
    <Route path="huy-hieu" element={<CommunityViralPage defaultTab="badges" />} />
    <Route path="hoi-dap-roaster" element={<CommunityViralPage defaultTab="qa" />} />
    <Route path="ask-roaster" element={<CommunityViralPage defaultTab="qa" />} />
    <Route path="su-kien-roar" element={<CommunityViralPage defaultTab="events" />} />
    <Route path="events" element={<CommunityViralPage defaultTab="events" />} />
    <Route path="anh-danh-gia" element={<CommunityViralPage defaultTab="reviews" />} />
    <Route path="photo-reviews" element={<CommunityViralPage defaultTab="reviews" />} />
    <Route path="bang-xep-hang-thanh-vien" element={<CommunityViralPage defaultTab="members" />} />
    <Route path="members" element={<CommunityViralPage defaultTab="members" />} />
    <Route path="coffee-lab" element={<CoffeeLabPage defaultTab="quiz" />} />
    <Route path="chan-doan-anh-pha-che" element={<CoffeeLabPage defaultTab="vision_ai" />} />
    <Route path="barista-vision" element={<CoffeeLabPage defaultTab="vision_ai" />} />
    <Route path="menu-tv-quan" element={<CoffeeLabPage defaultTab="tv_menu" />} />
    <Route path="cafe-tv-menu" element={<CoffeeLabPage defaultTab="tv_menu" />} />
    <Route path="chia-bill-van-phong" element={<CoffeeLabPage defaultTab="office_pool" />} />
    <Route path="office-coffee-pool" element={<CoffeeLabPage defaultTab="office_pool" />} />
    <Route path="thu-thach-khoa-hoc-7-ngay" element={<CoffeeLabPage defaultTab="habit_7day" />} />
    <Route path="7-day-coffee-challenge" element={<CoffeeLabPage defaultTab="habit_7day" />} />
    <Route path="dinh-gia-oem" element={<CoffeeLabPage defaultTab="oem_cost" />} />
    <Route path="oem-cost-estimator" element={<CoffeeLabPage defaultTab="oem_cost" />} />
    <Route path="radio-sang-roar" element={<CoffeeLabPage defaultTab="radio" />} />
    <Route path="morning-radio" element={<CoffeeLabPage defaultTab="radio" />} />
    <Route path="ban-do-mua-vu-ca-phe" element={<CoffeeLabPage defaultTab="harvest_map" />} />
    <Route path="harvest-calendar" element={<CoffeeLabPage defaultTab="harvest_map" />} />
    <Route path="xac-thuc-gs1" element={<CoffeeLabPage defaultTab="gs1" />} />
    <Route path="verify-gs1" element={<CoffeeLabPage defaultTab="gs1" />} />
    <Route path="thuoc-co-xay-ty-le-pha" element={<CoffeeLabPage defaultTab="grind_ratio" />} />
    <Route path="grind-ratio-studio" element={<CoffeeLabPage defaultTab="grind_ratio" />} />
    <Route path="lich-nhac-giong-noi" element={<CoffeeLabPage defaultTab="reminders" />} />
    <Route path="voice-reminders" element={<CoffeeLabPage defaultTab="reminders" />} />
    <Route path="phong-rang-ao" element={<CoffeeLabPage defaultTab="roast" />} />
    <Route path="roast-lab" element={<CoffeeLabPage defaultTab="roast" />} />
    <Route path="hom-nay-uong-gi" element={<CoffeeLabPage defaultTab="mood" />} />
    <Route path="mood-picker" element={<CoffeeLabPage defaultTab="mood" />} />
    <Route path="ghep-cap-ca-phe-hat" element={<CoffeeLabPage defaultTab="pairing" />} />
    <Route path="coffee-pairing" element={<CoffeeLabPage defaultTab="pairing" />} />
    <Route path="tim-gu-ca-phe" element={<CoffeeLabPage defaultTab="quiz" />} />
    <Route path="tu-phoi-tron" element={<CoffeeLabPage defaultTab="blend" />} />
    <Route path="custom-blend" element={<CoffeeLabPage defaultTab="blend" />} />
    <Route path="bac-si-pha-che" element={<CoffeeLabPage defaultTab="troubleshoot" />} />
    <Route path="barista-doctor" element={<CoffeeLabPage defaultTab="troubleshoot" />} />
    <Route path="chuan-hoa-chiet-xuat" element={<GrindDialInTroubleshooterPage />} />
    <Route path="dial-in-troubleshooter" element={<GrindDialInTroubleshooterPage />} />
    <Route path="tao-standee-wifi-quan" element={<PartnerWifiStandeePage />} />
    <Route path="partner-wifi-standee" element={<PartnerWifiStandeePage />} />
    <Route path="lich-caffeine" element={<CoffeeLabPage defaultTab="caffeine" />} />
    <Route path="caffeine-planner" element={<CoffeeLabPage defaultTab="caffeine" />} />
    <Route path="banh-xe-huong-vi" element={<CoffeeLabPage defaultTab="wheel" />} />
    <Route path="hop-qua-tang" element={<CoffeeLabPage defaultTab="giftbox" />} />
    <Route path="dong-ho-pha-che" element={<GuidedBrewTimerPage />} />
    <Route path="brew-timer" element={<GuidedBrewTimerPage />} />
    <Route path="doi-diem-flash" element={<PointsFlashStorePage />} />
    <Route path="points-flash-store" element={<PointsFlashStorePage />} />
    <Route path="nhat-ky-pha-che" element={<BrewJournalPage />} />
    <Route path="brew-journal" element={<BrewJournalPage />} />
    <Route path="quy-doi-pha-che" element={<CoffeeConverterPage />} />
    <Route path="coffee-converter" element={<CoffeeConverterPage />} />
    <Route path="bao-quan-ca-phe" element={<BeanStorageAdvisorPage />} />
    <Route path="bean-storage" element={<BeanStorageAdvisorPage />} />
    <Route path="rd-cong-thuc-mua" element={<SeasonalRdLabPage />} />
    <Route path="seasonal-rd-lab" element={<SeasonalRdLabPage />} />
    <Route path="tinh-calo-ly-ca-phe" element={<CoffeeCalorieMacroPage />} />
    <Route path="coffee-calories" element={<CoffeeCalorieMacroPage />} />
    <Route path="soi-nhan-ca-phe-sach" element={<CleanCoffeeLabelCheckerPage />} />
    <Route path="clean-coffee-check" element={<CleanCoffeeLabelCheckerPage />} />
    <Route path="ca-phe-du-lich" element={<TravelCoffeeKitPage />} />
    <Route path="travel-coffee-kit" element={<TravelCoffeeKitPage />} />
    <Route path="can-pha-che-bluetooth" element={<BluetoothScalePage />} />
    <Route path="bluetooth-scale" element={<BluetoothScalePage />} />
    <Route path="kiem-dinh-nhan-xanh" element={<GreenBeanDefectCounterPage />} />
    <Route path="green-bean-grading" element={<GreenBeanDefectCounterPage />} />
    <Route path="eudr-xuat-khau" element={<EudrComplianceCheckerPage />} />
    <Route path="eudr-compliance" element={<EudrComplianceCheckerPage />} />
    <Route path="cham-diem-mat-bang-quan" element={<CafeLocationScorecardPage />} />
    <Route path="cafe-location-scorecard" element={<CafeLocationScorecardPage />} />
    <Route path="tinh-gia-san-tmdt" element={<EcommerceFeeCalculatorPage />} />
    <Route path="ecommerce-fee-calculator" element={<EcommerceFeeCalculatorPage />} />
    <Route path="thiet-ke-tem-nhan-ca-phe" element={<CoffeeLabelStudioPage />} />
    <Route path="coffee-label-studio" element={<CoffeeLabelStudioPage />} />
    <Route path="phan-tich-me-rang-ror" element={<RoastRorAnalyzerPage />} />
    <Route path="roast-ror-analyzer" element={<RoastRorAnalyzerPage />} />
    <Route path="chon-may-pha-ca-phe" element={<CoffeeMachineAdvisorPage />} />
    <Route path="equipment-advisor" element={<CoffeeMachineAdvisorPage />} />
    <Route path="rut-gon-link" element={<ShortUrlPage />} />
    <Route path="shorten" element={<ShortUrlPage />} />
    <Route path="s/:slug" element={<ShortLinkRedirectPage />} />
    <Route path="bao-gia-dien-tu" element={<ProposalSignPage />} />
    <Route path="de-xuat/:code" element={<ProposalSignPage />} />
    <Route path="proposal/:code" element={<ProposalSignPage />} />
    <Route path="bao-gia/:token" element={<B2bQuoteAcceptPage />} />
    <Route path="quote/:token" element={<B2bQuoteAcceptPage />} />
    <Route path="oem-studio" element={<OemStudioPage />} />
    <Route path="thiet-ke-bao-bi" element={<OemStudioPage />} />
    <Route path="chung-thu-coa" element={<DigitalCoaPage />} />
    <Route path="coa" element={<DigitalCoaPage />} />
    <Route path="coa/:code" element={<DigitalCoaPage />} />
    <Route path="cong-no-b2b" element={<B2BCreditPortalPage />} />
    <Route path="b2b-credit" element={<B2BCreditPortalPage />} />
    <Route path="cupping-lab" element={<ScaCuppingLabPage />} />
    <Route path="ho-so-rang" element={<ScaCuppingLabPage />} />
    <Route path="nuoc-pha-che" element={<BrewWaterLabPage />} />
    <Route path="water-chemistry" element={<BrewWaterLabPage />} />
    <Route path="mau-thu-b2b" element={<B2BSampleKitPage />} />
    <Route path="mau-thu-quan-cafe" element={<CafeSampleKitPage />} />
    <Route path="sample-kit" element={<CafeSampleKitPage />} />
    <Route path="ai-barista-lens" element={<BaristaLensPage />} />
    <Route path="soi-hat-ca-phe" element={<BaristaLensPage />} />
    <Route path="barista-lens" element={<BaristaLensPage />} />
    <Route path="3d-studio" element={<PackagingStudio3DPage />} />
    <Route path="xem-3d" element={<PackagingStudio3DPage />} />
    <Route path="chuoi-quan-chi-nhanh" element={<MultiBranchCafePage />} />
    <Route path="multi-branch-cafe" element={<MultiBranchCafePage />} />
    <Route path="roar-cafe-chain" element={<RoarCafeChainPage />} />
    <Route path="quan-ly-chuoi-roar-cafe" element={<RoarCafeChainPage />} />
    <Route path="chuoi-roar-cafe-bom" element={<RoarCafeChainPage />} />
    <Route path="so-sanh-ca-phe" element={<CoffeeComparePage />} />
    <Route path="compare-coffee" element={<CoffeeComparePage />} />
    <Route path="lich-rang-tuan" element={<RoastSchedulePage />} />
    <Route path="roast-schedule" element={<RoastSchedulePage />} />
    <Route path="xuat-khau-fob-cif" element={<ExportFobCalculatorPage />} />
    <Route path="export-fob-cif" element={<ExportFobCalculatorPage />} />
    <Route path="the-qua-tang" element={<DigitalGiftCardPage />} />
    <Route path="e-gift-card" element={<DigitalGiftCardPage />} />
    <Route path="dat-mon/:storeCode" element={<RoarCafeQrOrderPage />} />
    <Route path="qr-order/:storeCode" element={<RoarCafeQrOrderPage />} />
    <Route path="nhuong-quyen-roar-cafe" element={<FranchisePortalPage />} />
    <Route path="franchise" element={<FranchisePortalPage />} />
    <Route path="ca-phe-van-phong-su-kien" element={<OfficeCateringPage />} />
    <Route path="office-catering" element={<OfficeCateringPage />} />
    <Route path="bao-tri-thiet-bi" element={<EquipmentQrServicePage />} />
    <Route path="bao-tri-thiet-bi/:unitCode" element={<EquipmentQrServicePage />} />
    <Route path="equipment-qr" element={<EquipmentQrServicePage />} />
    <Route path="equipment-qr/:unitCode" element={<EquipmentQrServicePage />} />
    <Route path="hop-dong-khoa-gia" element={<SupplyContractsPage />} />
    <Route path="supply-contracts" element={<SupplyContractsPage />} />
    <Route path="giao-nhan-pod" element={<DeliveryPodPage />} />
    <Route path="pod/:code" element={<DeliveryPodPage />} />
    <Route path="bao-tri-may-pha" element={<EquipmentCarePage />} />
    <Route path="equipment-care" element={<EquipmentCarePage />} />
    <Route path="tao-menu-quan" element={<CafeMenuQrPage />} />
    <Route path="menu-qr-builder" element={<CafeMenuQrPage />} />
    <Route path="tai-lieu-doi-tac" element={<PartnerMediaKitPage />} />
    <Route path="partner-kit" element={<PartnerMediaKitPage />} />
    <Route path="chung-nhan-esg" element={<EsgImpactPage />} />
    <Route path="esg-impact" element={<EsgImpactPage />} />
    <Route path="dat-lich-thu-nem" element={<CuppingTourPage />} />
    <Route path="cupping-tour" element={<CuppingTourPage />} />
    <Route path="ho-tro-don-hang" element={<RmaSupportPage />} />
    <Route path="rma" element={<RmaSupportPage />} />
    <Route path="sop-barista" element={<BaristaSopPage />} />
    <Route path="barista-sop" element={<BaristaSopPage />} />
    <Route path="cong-cu-quan-fnb" element={<FnbSuiteHubPage />} />
    <Route path="fnb-toolkit" element={<FnbSuiteHubPage />} />
    <Route path="du-bao-nguyen-lieu" element={<FnbSuiteHubPage initialTool="par_reorder" />} />
    <Route path="checklist-giao-ca" element={<FnbSuiteHubPage initialTool="shift_checklist" />} />
    <Route path="lich-ca-tinh-luong" element={<FnbSuiteHubPage initialTool="staff_payroll" />} />
    <Route path="tinh-gia-app-giao-hang" element={<FnbSuiteHubPage initialTool="app_pricing" />} />
    <Route path="tao-the-tich-diem" element={<FnbSuiteHubPage initialTool="stamp_voucher" />} />
    <Route path="tao-bien-qr-wifi-vietqr" element={<FnbSuiteHubPage initialTool="wifi_vietqr" />} />
    <Route path="so-dial-in-espresso" element={<FnbSuiteHubPage initialTool="espresso_dialin" />} />
    <Route path="du-toan-mo-quan-capex" element={<FnbSuiteHubPage initialTool="capex_payback" />} />
    <Route path="ma-tran-menu" element={<FnbSuiteHubPage initialTool="menu_engineering" />} />
    <Route path="tem-han-dung-quay-bar" element={<FnbSuiteHubPage initialTool="fifo_labels" />} />
    <Route path="mo-phong-khuyen-mai" element={<FnbSuiteHubPage initialTool="promo_simulator" />} />
    <Route path="nhat-ky-huy-hang" element={<FnbSuiteHubPage initialTool="waste_log" />} />
    <Route path="tao-bien-danh-gia-qr" element={<FnbSuiteHubPage initialTool="review_standee" />} />
    <Route path="bao-cao-lai-lo-quan" element={<FnbSuiteHubPage initialTool="mini_pnl" />} />
    <Route path="mini-pos-quay-bar" element={<FnbSuiteHubPage initialTool="mini_pos" />} />
    <Route path="kiem-dem-ket-tien" element={<FnbSuiteHubPage initialTool="cash_drawer" />} />
    <Route path="quy-doi-cong-thuc-me" element={<FnbSuiteHubPage initialTool="batch_scaler" />} />
    <Route path="cham-cong-pin-quay-bar" element={<FnbSuiteHubPage initialTool="pin_clock" />} />
    <Route path="man-hinh-bar-kds" element={<FnbSuiteHubPage initialTool="kds_bar" />} />
    <Route path="so-cong-no-nha-cung-cap" element={<FnbSuiteHubPage initialTool="supplier_payables" />} />
    <Route path="kiem-tra-thu-viec-barista" element={<FnbSuiteHubPage initialTool="barista_quiz" />} />
    <Route path="uoc-tinh-dien-nuoc-thiet-bi" element={<FnbSuiteHubPage initialTool="utility_cost" />} />
    <Route path="tien-ich-ca-phe" element={<UserCoffeeUtilitiesPage initialTool="bill_splitter" />} />
    <Route path="chia-tien-ca-phe-nhom" element={<UserCoffeeUtilitiesPage initialTool="bill_splitter" />} />
    <Route path="tu-hat-ca-phe-tai-nha" element={<UserCoffeeUtilitiesPage initialTool="bean_vault" />} />
    <Route path="the-gu-ca-phe-ca-nhan" element={<UserCoffeeUtilitiesPage initialTool="brew_card" />} />
    <Route path="theo-doi-caffeine-ngan-sach" element={<UserCoffeeUtilitiesPage initialTool="caffeine_budget" />} />
    <Route path="roar-focus-cafe" element={<UserCoffeeUtilitiesPage initialTool="focus_cafe" />} />
    <Route path="quay-mon-hom-nay" element={<UserCoffeeUtilitiesPage initialTool="mood_picker" />} />
    <Route path="chuan-hoa-sua-danh-bot" element={<MilkSteamingLabPage />} />
    <Route path="milk-steaming-lab" element={<MilkSteamingLabPage />} />
    <Route path="thu-nem-mu-ca-phe" element={<BlindTastingPartyPage />} />
    <Route path="blind-tasting-kit" element={<BlindTastingPartyPage />} />
    <Route path="tools" element={<ToolsHubPage initialRole="all" />} />
    <Route path="tien-ich" element={<ToolsHubPage initialRole="all" />} />
    <Route path="cho-user" element={<ToolsHubPage initialRole="drinker" />} />
    <Route path="cho-nguoi-dung" element={<ToolsHubPage initialRole="drinker" />} />
    <Route path="cho-barista" element={<ToolsHubPage initialRole="barista" />} />
    <Route path="cho-quan" element={<ToolsHubPage initialRole="cafe_owner" />} />
    <Route path="cho-chu-quan" element={<ToolsHubPage initialRole="cafe_owner" />} />
    <Route path="cho-b2b" element={<ToolsHubPage initialRole="b2b_partner" />} />
    <Route path="cho-dai-ly" element={<ToolsHubPage initialRole="b2b_partner" />} />
    <Route path="cho-quan-tri" element={<ToolsHubPage initialRole="admin" />} />
    <Route path="pvp" element={<LivePvpArenaPage />} />
    <Route path="pvp/:roomCode" element={<LivePvpArenaPage />} />
    <Route path="dau-truc-tiep" element={<LivePvpArenaPage />} />
    <Route path="dau-truc-tiep/:roomCode" element={<LivePvpArenaPage />} />
    <Route path="academy" element={<RoarAcademyPage />} />
    <Route path="hoc-vien" element={<RoarAcademyPage />} />
    <Route path="verify-cert" element={<VerifyCertificatePage />} />
    <Route path="verify-cert/:code" element={<VerifyCertificatePage />} />
    <Route path="xac-thuc-chung-chi" element={<VerifyCertificatePage />} />
    <Route path="xac-thuc-chung-chi/:code" element={<VerifyCertificatePage />} />
    <Route path="acoustic-lab" element={<AcousticCoffeeLabPage />} />
    <Route path="phan-tich-am-thanh" element={<AcousticCoffeeLabPage />} />
    <Route path="equipment-exchange" element={<EquipmentExchangePage />} />
    <Route path="cho-thiet-bi-cu" element={<EquipmentExchangePage />} />
    <Route path="tim-nhanh" element={<SmartNavigatorPage />} />
    <Route path="navigator" element={<SmartNavigatorPage />} />
    <Route path="support-chat" element={<SupportChatPage />} />
    <Route path="ho-tro-truc-tuyen" element={<SupportChatPage />} />
    <Route path="do-mau-hat-rang" element={<RoastColorGrindLabPage />} />
    <Route path="roast-color-grind-lab" element={<RoastColorGrindLabPage />} />
    <Route path="ban-do-quan-roar" element={<CafeExplorerPage />} />
    <Route path="cafe-explorer" element={<CafeExplorerPage />} />
    <Route path="tao-the-cong-thuc" element={<RecipeCardStudioPage />} />
    <Route path="recipe-card-studio" element={<RecipeCardStudioPage />} />
    <Route path="ca-phe-theo-thoi-tiet" element={<WeatherBrewAdvisorPage />} />
    <Route path="weather-brew" element={<WeatherBrewAdvisorPage />} />
    <Route path="qua-ca-nhan-hoa" element={<VoiceGiftStudioPage />} />
    <Route path="voice-gift" element={<VoiceGiftStudioPage />} />
    <Route path="voice-gift/:code" element={<VoiceGiftStudioPage />} />
    <Route path="account" element={<AccountPage />} />
    <Route path="contact" element={<ContactPage />} />
    <Route path="privacy" element={<LegalPage doc="privacy" />} />
    <Route path="terms" element={<LegalPage doc="terms" />} />
    <Route path="shipping" element={<LegalPage doc="shipping" />} />
    <Route path="*" element={<NotFoundPage />} />
    </>
  );
}

function DeferredOverlayCoordinator({ cleanRoute }: { cleanRoute: string }) {
  const { cartOpen } = useStore();
  const [idleReady, setIdleReady] = useState(false);

  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => setIdleReady(true), { timeout: 900 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setIdleReady(true), 450);
    return () => window.clearTimeout(timer);
  }, []);

  // Focused checkout, conversion, game & TV kiosk routes suppress non-essential promotional popups
  const isFocusedSurface =
    cartOpen ||
    cleanRoute.startsWith('/cart') ||
    cleanRoute.startsWith('/checkout') ||
    cleanRoute.startsWith('/mua-ngay') ||
    cleanRoute.startsWith('/dung-thu-99k') ||
    cleanRoute.startsWith('/menu-tv-quan') ||
    cleanRoute.startsWith('/cafe-tv-menu') ||
    cleanRoute.startsWith('/play');

  return (
    <>
      <SmartReminderDaemon />
      <MemberPushListener />
      <OfflineIndicator />
      <PWAUpdateBanner />
      <InvisibleOnboardingDaemon />
      {idleReady && (
        <Suspense fallback={null}>
          <CafeChillPlayer />
          <MorningFocusLoungeModal />
          <FloatingAssistDock />
          <CoffeeCompareDock />
          {!isFocusedSurface && (
            <>
              <LiveActivityToast />
              <PWAInstallBanner />
              <UnfinishedOrderReminder />
              <CartRecoveryBar />
            </>
          )}
        </Suspense>
      )}
    </>
  );
}

function AppLayout() {
  const { pathname } = useLocation();
  const cleanRoute = stripLocalePrefix(pathname);
  const isAdminRoute = pathname.startsWith('/admin');
  const isErpRoute =
    pathname === '/erp' ||
    pathname.startsWith('/erp/') ||
    cleanRoute === '/erp' ||
    cleanRoute.startsWith('/erp/');
  const isFullscreenGameRoute =
    cleanRoute === '/game' ||
    cleanRoute.startsWith('/game/') ||
    cleanRoute === '/roar-cube' ||
    cleanRoute.startsWith('/roar-cube/');

  if (isAdminRoute) {
    return (
      <AppErrorBoundary resetKey={pathname}>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/admin" element={<AdminCmsPage />} />
            <Route path="/admin/*" element={<AdminCmsPage />} />
          </Routes>
        </Suspense>
        <OfflineIndicator />
        <PWAUpdateBanner />
      </AppErrorBoundary>
    );
  }

  if (isErpRoute) {
    return (
      <AppErrorBoundary resetKey={pathname}>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/erp" element={<RoarErpPage />} />
            <Route path="/erp/*" element={<RoarErpPage />} />
            <Route path="/vi/erp" element={<RoarErpPage />} />
            <Route path="/vi/erp/*" element={<RoarErpPage />} />
            <Route path="/en/erp" element={<RoarErpPage />} />
            <Route path="/en/erp/*" element={<RoarErpPage />} />
          </Routes>
        </Suspense>
        <OfflineIndicator />
        <PWAUpdateBanner />
      </AppErrorBoundary>
    );
  }

  if (isFullscreenGameRoute) {
    return (
      <AppErrorBoundary resetKey={pathname}>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/game" element={<RoarCubePage />} />
            <Route path="/game/*" element={<RoarCubePage />} />
            <Route path="/roar-cube" element={<RoarCubePage />} />
            <Route path="/roar-cube/*" element={<RoarCubePage />} />
            <Route path="/vi/game" element={<RoarCubePage />} />
            <Route path="/vi/roar-cube" element={<RoarCubePage />} />
            <Route path="/en/game" element={<RoarCubePage />} />
            <Route path="/en/roar-cube" element={<RoarCubePage />} />
          </Routes>
        </Suspense>
        <OfflineIndicator />
        <PWAUpdateBanner />
      </AppErrorBoundary>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5EF] text-[#202020] dark:bg-[#0E1512] dark:text-[#F1EFEA] transition-colors duration-200">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#00552B] focus:text-white focus:text-xs focus:font-bold focus:shadow-xl focus:outline-none focus:ring-2 focus:ring-[#C6A667]"
      >
        Bỏ qua đến nội dung chính / Skip to main content
      </a>
      <RouteProgressBar />
      <Header />
      <Breadcrumb />
      <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 w-full focus:outline-none">
        <AppErrorBoundary resetKey={pathname}>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/">{renderPublicRoutes()}</Route>
              <Route path="/vi">{renderPublicRoutes()}</Route>
              <Route path="/en">{renderPublicRoutes()}</Route>
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </AppErrorBoundary>
      </main>
      <Footer />
      <MobileBottomNav />
      <DeferredOverlayCoordinator cleanRoute={cleanRoute} />
      <CartDrawer />
      <CartAriaLiveAnnouncer />
    </div>
  );
}

export default function App() {
  useEffect(() => {
    installGlobalLoudspeakerUnlock();
  }, []);

  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <GlobalReferralCapture />
        <I18nProvider>
          <StoreProvider>
            <GlobalSharedCartHydrator />
            <TrackingPixelsManager />
            <AppLayout />
          </StoreProvider>
        </I18nProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}

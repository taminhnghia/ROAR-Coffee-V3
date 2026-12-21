import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from '../lib/spreadsheetService';
import {
  ArrowRight,
  Award,
  Bell,
  BellOff,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Coffee,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Gift,
  KeyRound,
  LayoutGrid,
  Lock,
  Package,
  Plus,
  RotateCcw,
  Share2,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { AdaptiveLogo } from '../components/AdaptiveLogo';
import { CorporateGiftBoxesShowcase } from '../components/CorporateGiftBoxesShowcase';
import { GiftBoxBuilder } from '../components/GiftBoxBuilder';
import { MediaImage } from '../components/MediaImage';
import { compressImageFileToDataUrl } from '../components/MemberAvatar';
import { RoarWaxSealStudio } from '../components/gift/RoarWaxSealStudio';
import { WaxSealBadge } from '../components/gift/WaxSealBadge';
import { MorningCoffeeCardStudio } from '../components/MorningCoffeeCardStudio';
import {
  BuyCoffeeGiftModal,
  CalendarPhase4AutoPilotBar,
  CoffeeRecipientAddressClaimCard,
  DigitalGiftCardStudioPanel,
  GroupGiftBoardPanel,
} from '../components/gift/RoarGiftPhase34Panels';
import {
  BudgetChoiceGiftStudioPanel,
  BudgetGiftRecipientClaimCard,
  CorporateB2BOrderQuotePanel,
  MemberBirthdayAutoGiftCard,
  SubscriptionGiftStudioPanel,
} from '../components/gift/RoarGiftPhase5Panels';
import { useStore, type Product } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import {
  DEFAULT_GIFT_FEATURE_FLAGS,
  DEFAULT_GIFT_OCCASIONS,
  DEFAULT_GIFT_TEMPLATES,
  DEFAULT_WAX_SEALS,
  GIFT_ACHIEVEMENTS,
  ROAR_8_PERSONALITIES,
  ROAR_PERSONALITY_QUIZ,
  getOccasionByCode,
  getPersonalityById,
  getTemplateByCode,
  scorePersonalityQuiz,
  type GiftFeatureFlags,
  type GiftOccasionItem,
  type GiftTemplateItem,
  type RoarPersonalityGiftProfile,
  type WaxSealItem,
} from '../lib/roarGiftCatalog';

export type RoarGiftHubSection =
  | 'home'
  | 'studio'
  | 'templates'
  | 'personality'
  | 'card'
  | 'shop'
  | 'box'
  | 'calendar'
  | 'business'
  | 'my_gifts';

interface RoarGiftHubPageProps {
  section: RoarGiftHubSection;
}

interface GiftCalendarRow {
  id: number;
  recipient_name: string;
  occasion_code: string;
  event_title: string;
  event_date: string;
  remind_days_before: number;
  channel: string;
  notes?: string;
  linked_gift_id?: string;
  reminders_enabled: number;
}

interface MyGiftRow {
  giftId: string;
  senderName: string;
  recipientName: string;
  occasionCode: string;
  templateCode: string;
  personalityId: string | null;
  sealCode: string;
  sealFinish: string;
  cardTitle: string;
  messagePreview: string;
  giftMode: string;
  voucherCode: string;
  hasPin: boolean;
  openAt: string | null;
  status: string;
  openedCount: number;
  sealBrokenCount: number;
  scratchCompletedCount: number;
  claimedAt: string | null;
  createdAt: string;
}

interface CorporateBatchRow {
  rowNum: number;
  recipientName: string;
  recipientEmail: string;
  occasion: string;
  personalMessage: string;
  valid: boolean;
  issue?: string;
}

const GIFT_FAQ_ITEMS = [
  {
    qVi: 'Tạo và gửi thiệp niêm phong sáp vàng ROAR có cần đăng nhập không?',
    qEn: 'Do I need an account to create and share a ROAR Wax-Seal card?',
    aVi: 'Không bắt buộc. Bạn có thể chọn dịp, chọn mẫu thiệp, dùng ROAR Greeting AI và tạo link/QR tặng ngay mà không cần đăng nhập. Khi đăng nhập thành viên, bạn mở khóa thêm trang Quà Đã Gửi (/account/gifts), Lịch Tặng Quà và thu hồi/đổi PIN bất cứ lúc nào.',
    aEn: 'No sign-in required. You can pick an occasion, design your wax-sealed card, use ROAR Greeting AI, and share the link/QR immediately. Signing in unlocks My Gifts (/account/gifts), Gift Calendar reminders, and link revocation/PIN updates.',
  },
  {
    qVi: 'Link thiệp riêng tư có bị Google lập chỉ mục (index) không?',
    qEn: 'Are private gift card links indexed by search engines?',
    aVi: 'Tuyệt đối không. Mọi link thiệp cá nhân (/gift/:giftId) đều dùng mã bảo mật ngẫu nhiên dài 128-bit, gắn thẻ noindex/nofollow, loại trừ khỏi sitemap.xml và bạn có thể khóa thêm mã PIN 4–8 số hoặc hẹn giờ mở thiệp.',
    aEn: 'Never. Every personal gift card (/gift/:giftId) uses a 128-bit unguessable token, sets noindex/nofollow headers, is excluded from sitemap.xml, and supports optional 4–8 digit PIN locks and scheduled unseal dates.',
  },
  {
    qVi: 'Thẻ Quà Tặng Trả Trước (Digital Gift Card) khác gì với mã giảm giá (Voucher)?',
    qEn: 'How is a Digital Gift Card different from a promotional coupon?',
    aVi: 'Thẻ Quà Tặng Trả Trước là sản phẩm chính thức có mệnh giá cụ thể từ danh mục ROAR CMS dùng để thanh toán đơn hàng. Mã ưu đãi (Voucher) là mã khuyến mãi theo chiến dịch CMS có điều kiện áp dụng riêng — hệ thống luôn xác thực trực tiếp với CMS và không bao giờ hiển thị mã ảo.',
    aEn: 'Digital Gift Cards are prepaid store-value products from the live ROAR CMS catalog. Promotional coupons are campaign discounts validated in real time against live CMS rules—we never generate fake vouchers.',
  },
  {
    qVi: '8 Cá Tính Cà Phê ROAR (gồm Rồng Việt Nam mới) có ý nghĩa gì khi tặng quà?',
    qEn: 'How do the 8 ROAR Coffee Personalities (including Vietnamese Dragon) work?',
    aVi: 'Mỗi cá tính đại diện cho một phong cách thưởng thức và tinh thần tặng quà — từ Hổ tiên phong, Cú sâu sắc đến Rồng Việt Nam "Vượt giới hạn. Kiến tạo di sản." Bạn có thể làm bài trắc nghiệm 8 câu để chọn mẫu thiệp, dấu sáp linh vật và gợi ý cà phê chuẩn gu người nhận.',
    aEn: 'Each personality represents a distinct coffee spirit—from Pioneering Tiger and Wise Owl to the new Vietnamese Imperial Dragon ("Beyond Limits. Create Your Legacy."). Take the 8-question quiz to match the card template, mascot wax seal, and coffee pairings.',
  },
];

export const RoarGiftHubPage: React.FC<RoarGiftHubPageProps> = ({ section }) => {
  const { lang, t, localePath } = useI18n();
  const { user, addToCart, formatPrice, showToast, apiFetch } = useStore();

  const [products, setProducts] = useState<Product[]>([]);
  const [occasions, setOccasions] = useState<GiftOccasionItem[]>(DEFAULT_GIFT_OCCASIONS);
  const [templates, setTemplates] = useState<GiftTemplateItem[]>(DEFAULT_GIFT_TEMPLATES);
  const [waxSeals, setWaxSeals] = useState<WaxSealItem[]>(DEFAULT_WAX_SEALS);
  const [featureFlags, setFeatureFlags] = useState<GiftFeatureFlags>(DEFAULT_GIFT_FEATURE_FLAGS);
  const [loadingConfig, setLoadingConfig] = useState(true);

  const [templateFilter, setTemplateFilter] = useState<'all' | 'classic' | 'luxury' | 'seasonal' | 'personality'>('all');
  const [shopCategory, setShopCategory] = useState<string>('all');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Personality Quiz state (answers map questionId -> optionIndex)
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<ReturnType<typeof scorePersonalityQuiz> | null>(null);

  // Calendar state
  const [calendarEvents, setCalendarEvents] = useState<GiftCalendarRow[]>([]);
  const [loadingCalendar, setLoadingCalendar] = useState(false);
  const [calRecipient, setCalRecipient] = useState('');
  const [calOccasion, setCalOccasion] = useState('birthday');
  const [calTitle, setCalTitle] = useState('');
  const [calDate, setCalDate] = useState('');
  const [calRemindDays, setCalRemindDays] = useState<number>(7);
  const [calChannel, setCalChannel] = useState<'in_app' | 'email' | 'web_push'>('in_app');
  const [calNotes, setCalNotes] = useState('');
  const [savingCal, setSavingCal] = useState(false);

  // My Gifts + Basic Gift Referral state
  const [myGifts, setMyGifts] = useState<MyGiftRow[]>([]);
  const [unlockedSeals, setUnlockedSeals] = useState<string[]>([]);
  const [unlockedPersonalities, setUnlockedPersonalities] = useState<string[]>([]);
  const [loadingMyGifts, setLoadingMyGifts] = useState(false);
  const [pinEditGiftId, setPinEditGiftId] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [referralSummary, setReferralSummary] = useState<{
    referralCode: string;
    totalReferred: number;
    totalPoints: number;
    recentReferrals: Array<{
      id: number;
      referred_gift_id: string;
      reward_points: number;
      recipient_name?: string;
      occasion_code?: string;
      opened_count?: number;
      created_at: string;
    }>;
  } | null>(null);

  // Corporate Batch CSV/Excel state + Phase 3 Buy Coffee Modal
  const [corpCompanyName, setCorpCompanyName] = useState('');
  const [corpLogoDataUrl, setCorpLogoDataUrl] = useState('');
  const [corpBatchRows, setCorpBatchRows] = useState<CorporateBatchRow[]>([]);
  const [corpFileName, setCorpFileName] = useState('');
  const [corpVoucherCode, setCorpVoucherCode] = useState('');
  const [issuingBatch, setIssuingBatch] = useState(false);
  const [issuedBatchLinks, setIssuedBatchLinks] = useState<Array<{ recipientName: string; recipientEmail: string; giftId: string; sharePath: string }>>([]);
  const [buyCoffeeModalProduct, setBuyCoffeeModalProduct] = useState<{ slug: string; name: string; variantLabel: string; priceVnd: number } | null>(null);
  const corpFileInputRef = useRef<HTMLInputElement | null>(null);
  const corpLogoInputRef = useRef<HTMLInputElement | null>(null);

  const initialBoardCode = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('board') || '';
  }, []);

  const handleIssueCorporateBatch = async () => {
    const validRows = corpBatchRows.filter((r) => r.valid);
    if (validRows.length === 0) {
      showToast(t('Chưa có dòng hợp lệ nào để phát hành.', 'No valid rows to issue.'));
      return;
    }
    setIssuingBatch(true);
    try {
      const res = await apiFetch('/api/gift/corporate/batch-issue', {
        method: 'POST',
        body: JSON.stringify({
          companyName: corpCompanyName.trim() || 'ROAR Corporate Partner',
          voucherCode: corpVoucherCode.trim().toUpperCase(),
          rows: validRows.slice(0, 50),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Batch issue failed');
      setIssuedBatchLinks(Array.isArray(data.issued) ? data.issued : []);
      showToast(t(`Đã phát hành hàng loạt ${data.count} Thiệp Sáp Vàng (${data.batchId})!`, `Issued ${data.count} corporate Wax-Seal cards (${data.batchId})!`));
    } catch (err: any) {
      showToast(err?.message || t('Không thể phát hành hàng loạt.', 'Batch issuance failed.'));
    } finally {
      setIssuingBatch(false);
    }
  };

  const handleDownloadBatchLinksCsv = () => {
    if (issuedBatchLinks.length === 0) return;
    const header = 'recipient_name,recipient_email,gift_id,gift_url';
    const lines = issuedBatchLinks.map((r) => {
      const fullUrl = `${window.location.origin}${r.sharePath}`;
      return `"${r.recipientName.replace(/"/g, '""')}","${r.recipientEmail.replace(/"/g, '""')}","${r.giftId}","${fullUrl}"`;
    });
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'roar-corporate-gift-links.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    let active = true;
    setLoadingConfig(true);
    Promise.all([
      apiFetch('/api/gift/config').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetchProductsWithFallback().catch(() => [] as Product[]),
    ])
      .then(([cfg, prods]) => {
        if (!active) return;
        if (cfg) {
          if (Array.isArray(cfg.occasions) && cfg.occasions.length > 0) setOccasions(cfg.occasions);
          if (Array.isArray(cfg.templates) && cfg.templates.length > 0) setTemplates(cfg.templates);
          if (Array.isArray(cfg.waxSeals) && cfg.waxSeals.length > 0) setWaxSeals(cfg.waxSeals);
          if (cfg.featureFlags) setFeatureFlags({ ...DEFAULT_GIFT_FEATURE_FLAGS, ...cfg.featureFlags });
        }
        if (Array.isArray(prods)) setProducts(prods);
      })
      .finally(() => {
        if (active) setLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, [apiFetch]);

  useEffect(() => {
    if (section !== 'calendar' || !user) return;
    let active = true;
    setLoadingCalendar(true);
    apiFetch('/api/gift/calendar')
      .then((r) => (r.ok ? r.json() : { events: [] }))
      .then((data) => {
        if (active) setCalendarEvents(Array.isArray(data?.events) ? data.events : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCalendar(false);
      });
    return () => {
      active = false;
    };
  }, [section, user, apiFetch]);

  useEffect(() => {
    if (section !== 'my_gifts' || !user) return;
    let active = true;
    setLoadingMyGifts(true);
    Promise.all([
      apiFetch('/api/gift/mine').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      apiFetch('/api/gift/referral/me').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ])
      .then(([data, refData]) => {
        if (!active) return;
        if (data) {
          setMyGifts(Array.isArray(data.cards) ? data.cards : []);
          setUnlockedSeals(Array.isArray(data.unlockedSeals) ? data.unlockedSeals : []);
          setUnlockedPersonalities(Array.isArray(data.unlockedPersonalities) ? data.unlockedPersonalities : []);
        }
        if (refData?.referralCode) {
          setReferralSummary({
            referralCode: String(refData.referralCode),
            totalReferred: Number(refData.totalReferred || 0),
            totalPoints: Number(refData.totalPointsEarned ?? refData.totalPoints ?? 0),
            recentReferrals: Array.isArray(refData.recentReferrals)
              ? refData.recentReferrals
              : Array.isArray(refData.referrals)
                ? refData.referrals
                : [],
          });
        }
      })
      .finally(() => {
        if (active) setLoadingMyGifts(false);
      });
    return () => {
      active = false;
    };
  }, [section, user, apiFetch]);

  const giftVoucherProducts = useMemo(
    () => products.filter((p) => p.category === 'gift_voucher'),
    [products]
  );

  const retailGiftProducts = useMemo(() => {
    const base = products.filter((p) => p.category !== 'green_bean');
    if (shopCategory === 'all') return base;
    return base.filter((p) => p.category === shopCategory);
  }, [products, shopCategory]);

  const filteredTemplates = useMemo(() => {
    if (templateFilter === 'all') return templates;
    return templates.filter((tpl) => tpl.category === templateFilter);
  }, [templates, templateFilter]);

  const navItems: Array<{ id: RoarGiftHubSection; to: string; labelVi: string; labelEn: string; icon: React.ReactNode }> = [
    { id: 'home', to: '/gift', labelVi: 'Tổng quan', labelEn: 'Gift Home', icon: <Gift className="w-3.5 h-3.5" /> },
    { id: 'studio', to: '/gift/studio', labelVi: 'Wax-Seal Studio', labelEn: 'Wax-Seal Studio', icon: <Wand2 className="w-3.5 h-3.5" /> },
    { id: 'templates', to: '/gift/templates', labelVi: 'Bộ sưu tập Thiệp', labelEn: 'Templates', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'personality', to: '/gift/personality', labelVi: '8 Cá tính & Quiz', labelEn: '8 Personalities', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'card', to: '/gift/card', labelVi: 'Thẻ Quà Tặng', labelEn: 'Gift Card', icon: <CreditCard className="w-3.5 h-3.5" /> },
    { id: 'shop', to: '/gift/shop', labelVi: 'Cửa hàng Quà', labelEn: 'Gift Shop', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
    { id: 'box', to: '/gift/box', labelVi: 'Hộp Quà ROAR', labelEn: 'Gift Box', icon: <Package className="w-3.5 h-3.5" /> },
    { id: 'calendar', to: '/gift/calendar', labelVi: 'Lịch Tặng Quà', labelEn: 'Gift Calendar', icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: 'business', to: '/gift/business', labelVi: 'Doanh nghiệp B2B', labelEn: 'Corporate', icon: <Briefcase className="w-3.5 h-3.5" /> },
    { id: 'my_gifts', to: '/account/gifts', labelVi: 'Quà Của Tôi', labelEn: 'My Gifts', icon: <UserCheck className="w-3.5 h-3.5" /> },
  ];

  const handleQuickAddProduct = (prod: Product) => {
    const firstVar = prod.variants?.[0];
    if (!firstVar) return;
    addToCart({
      productId: prod.id,
      slug: prod.slug,
      sku: prod.sku || `ROAR-${prod.id}`,
      nameVi: prod.name_vi,
      nameEn: prod.name_en,
      variantLabel: firstVar.label,
      unitPriceVnd: firstVar.priceVnd,
      unitPriceUsd: firstVar.priceUsd,
      quantity: 1,
      imageKey: prod.image_key,
    });
    showToast(t(`Đã thêm "${prod.name_vi}" vào giỏ hàng!`, `Added "${prod.name_en}" to cart!`));
  };

  const handleSelectQuizOption = (questionId: string, optionIdx: number) => {
    const nextAnswers = { ...quizAnswers, [questionId]: optionIdx };
    setQuizAnswers(nextAnswers);
    if (quizStep < ROAR_PERSONALITY_QUIZ.length - 1) {
      setQuizStep(quizStep + 1);
    } else {
      const scored = scorePersonalityQuiz(nextAnswers);
      setQuizResult(scored);
      apiFetch('/api/gift/quiz-complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          primaryPersonalityId: scored.primary.id,
          secondaryPersonalityId: scored.secondary.id,
        }),
      }).catch(() => {});
    }
  };

  const handleResetQuiz = () => {
    setQuizAnswers({});
    setQuizStep(0);
    setQuizResult(null);
    setQuizStarted(true);
  };

  const handleShareQuizResult = () => {
    if (!quizResult) return;
    const p = quizResult.primary;
    const text =
      lang === 'vi'
        ? `Cá tính cà phê ROAR của tôi là ${p.name_vi} (${p.id}) — "${p.spirit_vi}"! Khám phá 8 Cá tính ROAR tại: ${window.location.origin}/gift/personality`
        : `My ROAR Coffee Personality is ${p.name_en} (${p.id}) — "${p.spirit_en}"! Discover all 8 ROAR Personalities at: ${window.location.origin}/gift/personality`;
    navigator.clipboard?.writeText(text).then(
      () => showToast(t('Đã sao chép kết quả cá tính ROAR!', 'Copied your ROAR Personality result!')),
      () => showToast(t('Không thể sao chép tự động.', 'Could not copy automatically.'))
    );
  };

  const handleCreateCalendarEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calRecipient.trim() || !calTitle.trim() || !calDate) {
      showToast(t('Vui lòng nhập đầy đủ người nhận, tiêu đề và ngày sự kiện.', 'Please fill recipient, title, and event date.'));
      return;
    }
    setSavingCal(true);
    try {
      const res = await apiFetch('/api/gift/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientName: calRecipient.trim(),
          occasionCode: calOccasion,
          eventTitle: calTitle.trim(),
          eventDate: calDate,
          remindDaysBefore: calRemindDays,
          channel: calChannel,
          notes: calNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error');
      if (data.event) setCalendarEvents((prev) => [...prev, data.event].sort((a, b) => a.event_date.localeCompare(b.event_date)));
      setCalRecipient('');
      setCalTitle('');
      setCalDate('');
      setCalNotes('');
      showToast(t('Đã lưu lịch nhắc tặng quà!', 'Gift reminder saved!'));
    } catch (err: any) {
      showToast(err?.message || t('Không thể lưu sự kiện.', 'Could not save event.'));
    } finally {
      setSavingCal(false);
    }
  };

  const handleToggleCalendarReminder = async (ev: GiftCalendarRow) => {
    const next = ev.reminders_enabled ? 0 : 1;
    try {
      const res = await apiFetch(`/api/gift/calendar/${ev.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ remindersEnabled: next === 1 }),
      });
      if (res.ok) {
        setCalendarEvents((prev) => prev.map((r) => (r.id === ev.id ? { ...r, reminders_enabled: next } : r)));
      }
    } catch {
      showToast(t('Lỗi cập nhật nhắc lịch.', 'Failed to update reminder.'));
    }
  };

  const handleDeleteCalendarEvent = async (id: number) => {
    try {
      const res = await apiFetch(`/api/gift/calendar/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setCalendarEvents((prev) => prev.filter((r) => r.id !== id));
        showToast(t('Đã xóa sự kiện khỏi Lịch Tặng Quà.', 'Removed event from Gift Calendar.'));
      }
    } catch {
      showToast(t('Không thể xóa sự kiện.', 'Could not remove event.'));
    }
  };

  const handleToggleGiftStatus = async (card: MyGiftRow) => {
    const nextStatus = card.status === 'active' ? 'revoked' : 'active';
    try {
      const res = await apiFetch(`/api/gift/cards/${encodeURIComponent(card.giftId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setMyGifts((prev) => prev.map((c) => (c.giftId === card.giftId ? { ...c, status: nextStatus } : c)));
        showToast(
          nextStatus === 'revoked'
            ? t('Đã tạm thu hồi link thiệp này.', 'Gift card link revoked.')
            : t('Đã kích hoạt lại link thiệp.', 'Gift card link restored.')
        );
      }
    } catch {
      showToast(t('Không thể cập nhật trạng thái thiệp.', 'Could not update gift status.'));
    }
  };

  const handleSaveGiftPin = async (giftId: string, clearPin = false) => {
    try {
      const res = await apiFetch(`/api/gift/cards/${encodeURIComponent(giftId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clearPin ? { clearPin: true } : { pin: pinDraft.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || t('Mã PIN cần từ 4 đến 8 chữ số.', 'PIN must be 4 to 8 digits.'));
        return;
      }
      setMyGifts((prev) => prev.map((c) => (c.giftId === giftId ? { ...c, hasPin: Boolean(data.hasPin) } : c)));
      setPinEditGiftId(null);
      setPinDraft('');
      showToast(clearPin ? t('Đã gỡ mã PIN khỏi thiệp.', 'PIN removed from card.') : t('Đã cập nhật mã PIN bảo vệ thiệp.', 'Card PIN updated.'));
    } catch {
      showToast(t('Lỗi cập nhật PIN.', 'Failed to update PIN.'));
    }
  };

  const handleDeleteMyGift = async (giftId: string) => {
    try {
      const res = await apiFetch(`/api/gift/cards/${encodeURIComponent(giftId)}`, { method: 'DELETE' });
      if (res.ok) {
        setMyGifts((prev) => prev.map((c) => (c.giftId === giftId ? { ...c, status: 'archived' } : c)));
        showToast(t('Đã lưu trữ & vô hiệu hóa thiệp.', 'Gift card archived and deactivated.'));
      }
    } catch {
      showToast(t('Không thể xóa thiệp.', 'Could not delete card.'));
    }
  };

  const handleDownloadSampleCsv = () => {
    const csvContent =
      'recipient_name,recipient_email,occasion,personal_message\n' +
      'Nguyễn Minh Anh,minhanh@partner.vn,thank_you,"Trân trọng cảm ơn sự đồng hành của Anh/Chị cùng ROAR COFFEE."\n' +
      'Trần Quốc Bảo,quocbao@enterprise.vn,tet,"Kính chúc Quý Đối Tác năm mới An Khang Thịnh Vượng và Bứt Phá."\n';
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'roar-corporate-gift-recipients-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCorporateFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCorpFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = await XLSX.parseSpreadsheetBuffer(buffer);
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet, { defval: '' });
      const parsed: CorporateBatchRow[] = rawRows.slice(0, 500).map((row, idx) => {
        const recipientName = String(
          row.recipient_name || row.name || row['Họ tên'] || row['Tên người nhận'] || ''
        ).trim();
        const recipientEmail = String(row.recipient_email || row.email || row['Email'] || '').trim();
        const occasion = String(row.occasion || row['Dịp'] || 'corporate_partner').trim();
        const personalMessage = String(row.personal_message || row.message || row['Lời chúc'] || '').trim();
        let valid = true;
        let issue = '';
        if (!recipientName) {
          valid = false;
          issue = t('Thiếu tên người nhận', 'Missing recipient name');
        } else if (recipientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
          valid = false;
          issue = t('Email không hợp lệ', 'Invalid email format');
        }
        return { rowNum: idx + 2, recipientName, recipientEmail, occasion, personalMessage, valid, issue };
      });
      setCorpBatchRows(parsed);
      showToast(
        t(
          `Đã phân tích ${parsed.length} dòng từ "${file.name}" (${parsed.filter((r) => r.valid).length} hợp lệ).`,
          `Parsed ${parsed.length} rows from "${file.name}" (${parsed.filter((r) => r.valid).length} valid).`
        )
      );
    } catch {
      showToast(t('Không thể đọc tệp Excel/CSV. Vui lòng dùng file mẫu.', 'Could not read Excel/CSV file. Please use the sample template.'));
    } finally {
      if (corpFileInputRef.current) corpFileInputRef.current.value = '';
    }
  };

  const handleCorpLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxSide: 360, squareCrop: false, quality: 0.85 });
      setCorpLogoDataUrl(dataUrl);
      showToast(t('Đã tải logo doanh nghiệp lên bản xem trước!', 'Corporate logo uploaded to preview!'));
    } catch {
      showToast(t('Tệp ảnh không hợp lệ.', 'Invalid image file.'));
    } finally {
      if (corpLogoInputRef.current) corpLogoInputRef.current.value = '';
    }
  };

  const giftStats = useMemo(() => {
    const activeSent = myGifts.filter((c) => c.status !== 'archived').length;
    const openedTotal = myGifts.reduce((acc, c) => acc + (c.openedCount || 0), 0);
    const hasCoffeeSuggestion = myGifts.some((c) => c.giftMode === 'coffee_suggestion');
    return { activeSent, openedTotal, hasCoffeeSuggestion };
  }, [myGifts]);

  const getRecommendedProductsForPersonality = (pid: RoarPersonalityGiftProfile['id']): Product[] => {
    const spec = getPersonalityById(pid);
    if (!spec || products.length === 0) return products.slice(0, 3);
    const keywords = spec.recommended_keywords.map((k) => k.toLowerCase());
    const matched = products.filter((p) => {
      const hay = `${p.name_vi} ${p.name_en} ${p.subtitle_vi || ''} ${p.category || ''}`.toLowerCase();
      return keywords.some((kw) => hay.includes(kw));
    });
    return (matched.length >= 2 ? matched : products).slice(0, 3);
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA]">
      {/* Sticky ROAR Gift Ecosystem Sub-Navigation */}
      <div className="sticky top-0 z-30 border-b border-[#C6A667]/25 bg-[#F8F5EF]/95 dark:bg-[#0E1512]/95 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-5">
          <div className="flex items-center justify-between gap-2.5 py-1.5">
            <div className="flex items-center gap-2 shrink-0">
              <Link to={localePath('/gift')} className="flex items-center gap-1.5">
                <AdaptiveLogo variant="horizontal" size="2xs" />
                <span className="hidden md:inline-block text-[10px] font-bold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] border-l border-[#C6A667]/40 pl-2">
                  GIFT V2
                </span>
              </Link>
            </div>
            <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5" aria-label="ROAR Gift Ecosystem">
              {navItems.map((item) => {
                const active = section === item.id;
                return (
                  <Link
                    key={item.id}
                    to={localePath(item.to)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#00552B] text-[#F8F5EF] shadow-sm'
                        : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:bg-[#00552B]/10 dark:hover:bg-[#C6A667]/15'
                    }`}
                  >
                    {item.icon}
                    <span>{lang === 'vi' ? item.labelVi : item.labelEn}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </div>

      {/* SECTION 1: /gift — GIFT HOME LANDING */}
      {section === 'home' && (
        <div className="space-y-9 pb-12">
          <section className="relative overflow-hidden bg-[#0B2318] text-[#F8F5EF] border-b border-[#C6A667]/30">
            <div
              className="absolute inset-0 opacity-30 pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at 20% 20%, rgba(198,166,103,0.42), transparent 52%), radial-gradient(circle at 82% 75%, rgba(0,85,43,0.65), transparent 55%)',
              }}
            />
            <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 py-7 sm:py-10 grid lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#C6A667]">
                  CREATE · SEAL · SHARE · SURPRISE
                </p>
                <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.1] tracking-tight">
                  {t('Trao hương vị.', 'Give Coffee.')}{' '}
                  <span className="text-[#E6C987]">{t('Gửi tâm ý.', 'Share Meaning.')}</span>
                </h1>
                <p className="text-xs sm:text-sm text-[#F8F5EF]/80 max-w-xl leading-relaxed">
                  {t(
                    'Thiết kế thiệp niêm phong dấu sáp vàng, chọn 1 trong 8 Cá Tính ROAR (gồm Rồng Việt Nam mới), viết lời chúc cùng ROAR Greeting AI và ghép đôi Thẻ Quà Tặng hoặc Hộp Quà thực thể.',
                    'Craft wax-sealed luxury cards, match 8 Coffee Personalities (now featuring Vietnamese Dragon), compose with ROAR AI, and pair with Gift Cards or Gift Boxes.'
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <Link
                    to={localePath('/gift/studio?mode=quick')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-bold text-xs shadow-md"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('Gửi Thiệp Nhanh (Đơn Giản)', 'Quick Simple Card')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to={localePath('/gift/studio?mode=full')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#C6A667]/60 hover:bg-[#C6A667]/15 text-[#F8F5EF] font-semibold text-xs transition-colors"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>{t('Studio Sáp Vàng (Đầy Đủ)', 'Full Wax-Seal Studio')}</span>
                  </Link>
                  <Link
                    to={localePath('/gift/roar-reserve-gift-demo')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-[#F8F5EF] font-semibold text-xs transition-colors"
                  >
                    <span>{t('Mở Thiệp Mẫu', 'Try Demo Card')}</span>
                  </Link>
                </div>
                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/10 max-w-md">
                  <div>
                    <p className="text-lg sm:text-xl font-serif font-bold text-[#E6C987]">{templates.length}</p>
                    <p className="text-[10px] text-[#F8F5EF]/70">{t('Mẫu thiệp Luxury', 'Luxury Templates')}</p>
                  </div>
                  <div>
                    <p className="text-lg sm:text-xl font-serif font-bold text-[#E6C987]">{occasions.length}</p>
                    <p className="text-[10px] text-[#F8F5EF]/70">{t('Dịp tặng quanh năm', 'Occasions')}</p>
                  </div>
                  <div>
                    <p className="text-lg sm:text-xl font-serif font-bold text-[#E6C987]">8</p>
                    <p className="text-[10px] text-[#F8F5EF]/70">{t('Cá Tính (+ Rồng)', 'Personalities')}</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 flex justify-center lg:justify-end">
                <div className="relative w-full max-w-[330px] rounded-xl border border-[#C6A667]/45 bg-gradient-to-br from-[#122D21] via-[#0B1E16] to-[#1A1610] p-4 shadow-xl">
                  <div className="flex items-center justify-between mb-3">
                    <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
                    <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#C6A667]">
                      {t('NIÊM PHONG SÁP VÀNG', 'GOLD WAX SEAL')}
                    </span>
                  </div>
                  <div className="rounded-lg border border-[#C6A667]/35 bg-[#F8F5EF] text-[#202020] p-4 text-center space-y-2 shadow-inner">
                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#00552B]">
                      {t('GỬI NGƯỜI TRÂN QUÝ', 'FOR SOMEONE SPECIAL')}
                    </p>
                    <h2 className="font-serif text-base font-bold text-[#141414]">
                      {t('Khơi bản lĩnh. Đậm chất riêng.', 'Igniting Courage. Defining Character.')}
                    </h2>
                    <div className="pt-1 flex justify-center">
                      <WaxSealBadge sealCode="mascot_dragon" finish="gold" size="md" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[10px] text-[#F8F5EF]/70">
                    <span>{t('Riêng tư · Không index · Tùy chọn PIN', 'Private · No-index · PIN')}</span>
                    <Link
                      to={localePath('/gift/studio?personality=P08')}
                      className="text-[#E6C987] font-semibold hover:underline inline-flex items-center gap-0.5"
                    >
                      {t('Thử Rồng P08', 'Try Dragon')} <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3-Step Experience Guide */}
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
                  {t('QUY TRÌNH 3 BƯỚC TINH GỌN', '3-STEP GIFTING RITUAL')}
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
                  {t('Thiết kế trong 60 giây · Ghi dấu ấn dài lâu', 'Craft in 60 seconds · Remembered for years')}
                </h2>
              </div>
              <Link
                to={localePath('/gift/studio')}
                className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                {t('Mở Studio', 'Open Studio')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid md:grid-cols-3 gap-3.5">
              {[
                {
                  step: '01',
                  titleVi: 'Chọn Dịp, Mẫu & Dấu Sáp',
                  titleEn: 'Pick Occasion, Template & Seal',
                  descVi: '23 dịp tặng, 20 mẫu thiệp cao cấp & 8 Cá Tính ROAR cùng 7 sắc sáp ánh kim.',
                  descEn: '23 occasions, 20 luxury & personality templates, and 7 metallic wax finishes.',
                },
                {
                  step: '02',
                  titleVi: 'ROAR AI & Đính Quà Thực',
                  titleEn: 'ROAR AI & Pair Live Coffee',
                  descVi: 'Gợi ý 3 lời chúc tinh tế bằng AI, thêm lời nhắn bí mật, PIN hoặc gợi ý cà phê chuẩn gu.',
                  descEn: 'Generate 3 AI greetings, add a secret note, optional PIN, or live CMS coffee pairings.',
                },
                {
                  step: '03',
                  titleVi: 'Niêm Phong & Chia Sẻ',
                  titleEn: 'Seal & Share Anywhere',
                  descVi: 'Nhận link riêng tư 128-bit, mã QR in hộp quà và tải ảnh thiệp PNG/JPG sắc nét.',
                  descEn: 'Get a private 128-bit link, printable QR code, and crisp PNG/JPG card exports.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-4 space-y-1.5 shadow-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-base font-bold text-[#C6A667]">{item.step}</span>
                    <h3 className="font-serif text-sm font-bold">{lang === 'vi' ? item.titleVi : item.titleEn}</h3>
                  </div>
                  <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                    {lang === 'vi' ? item.descVi : item.descEn}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Occasions Quick Strip */}
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-serif text-lg sm:text-xl font-bold">
                {t('Chọn nhanh dịp tặng quà', 'Quick-Pick an Occasion')}
              </h2>
              <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                {occasions.length} {t('dịp', 'occasions')}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {occasions.slice(0, 12).map((occ) => (
                <Link
                  key={occ.code}
                  to={localePath(`/gift/studio?occasion=${encodeURIComponent(occ.code)}`)}
                  className="group rounded-lg border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] hover:border-[#C6A667] px-3 py-2 transition-all flex items-center justify-between gap-1.5"
                >
                  <span className="text-xs font-semibold truncate">
                    {lang === 'vi' ? occ.name_vi : occ.name_en}
                  </span>
                  <ArrowRight className="w-3 h-3 shrink-0 text-[#C6A667] opacity-60 group-hover:opacity-100" />
                </Link>
              ))}
            </div>
          </section>

          {/* ROAR 8 Personalities Spotlight */}
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
                  {t('HỆ THỐNG 8 CÁ TÍNH ROAR COFFEE®', 'ROAR 8 COFFEE PERSONALITIES')}
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
                  {t('Mỗi người nhận — Một bản lĩnh linh vật riêng', 'Match the Card to Their Coffee Spirit')}
                </h2>
              </div>
              <Link
                to={localePath('/gift/personality')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold hover:bg-[#003D25]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#E6C987]" />
                {t('Trắc Nghiệm 8 Câu', '8-Question Quiz')}
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {ROAR_8_PERSONALITIES.map((p) => {
                const isDragon = p.id === 'P08';
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition-all ${
                      isDragon
                        ? 'border-[#C6A667] bg-gradient-to-b from-[#16281F] to-[#0D1A14] text-[#F8F5EF] shadow-md'
                        : 'border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${isDragon ? 'text-[#E6C987]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                          {p.id} · {p.title_en}
                        </span>
                        {isDragon && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#C6A667] text-[#141414]">
                            {t('MỚI', 'NEW')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="w-11 h-11 rounded-lg overflow-hidden border border-[#C6A667]/35 shrink-0 bg-black/10">
                          <MediaImage imageKey={p.image_key} alt={lang === 'vi' ? p.name_vi : p.name_en} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-serif text-sm font-bold truncate">
                            {lang === 'vi' ? p.name_vi : p.name_en}
                          </h3>
                          <p className={`text-[11px] italic line-clamp-1 ${isDragon ? 'text-[#E6C987]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                            “{lang === 'vi' ? p.spirit_vi : p.spirit_en}”
                          </p>
                        </div>
                      </div>
                      <p className={`text-[11px] leading-relaxed line-clamp-2 ${isDragon ? 'text-[#F8F5EF]/80' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'}`}>
                        {lang === 'vi' ? p.traits_vi : p.traits_en}
                      </p>
                    </div>
                    <Link
                      to={localePath(`/gift/studio?personality=${p.id}&template=${p.template_code}`)}
                      className={`inline-flex items-center justify-center gap-1 w-full py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                        isDragon
                          ? 'bg-[#C6A667] hover:bg-[#d6b778] text-[#141414]'
                          : 'bg-[#00552B]/10 hover:bg-[#00552B] text-[#00552B] hover:text-white dark:bg-[#C6A667]/15 dark:text-[#E6C987]'
                      }`}
                    >
                      <span>{t('Tạo thiệp', 'Create card')}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Ecosystem Pillars */}
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                to: '/gift/card',
                icon: <CreditCard className="w-4 h-4 text-[#C6A667]" />,
                titleVi: 'Thẻ Quà Tặng Trả Trước',
                titleEn: 'ROAR Digital Gift Card',
                descVi: 'Mệnh giá chính thức từ ROAR CMS để người nhận tự chọn hương vị.',
                descEn: 'Prepaid store-value cards from live CMS so recipients pick freely.',
                ctaVi: 'Xem Thẻ Quà Tặng',
                ctaEn: 'Explore Gift Cards',
              },
              {
                to: '/gift/box',
                icon: <Package className="w-4 h-4 text-[#C6A667]" />,
                titleVi: 'Tự Phối Hộp Quà Thực Thể',
                titleEn: 'Custom ROAR Gift Box',
                descVi: 'Chọn hộp Xanh Rừng, sơn mài hoặc hộp gỗ kèm phin inox 304.',
                descEn: 'Build a forest-green, lacquer, or pine-wood phin gift box.',
                ctaVi: 'Tạo Hộp Quà',
                ctaEn: 'Build Gift Box',
              },
              {
                to: '/gift/business',
                icon: <Briefcase className="w-4 h-4 text-[#C6A667]" />,
                titleVi: 'Quà Tặng Doanh Nghiệp B2B',
                titleEn: 'ROAR Corporate Gifting',
                descVi: 'Đồng thương hiệu logo, kiểm tra danh sách Excel/CSV & xuất VAT.',
                descEn: 'Co-brand logo, validate Excel/CSV lists, and request VAT quotes.',
                ctaVi: 'Giải Pháp B2B',
                ctaEn: 'Corporate Suite',
              },
              {
                to: '/gift/calendar',
                icon: <Calendar className="w-4 h-4 text-[#C6A667]" />,
                titleVi: 'Lịch Nhắc Tặng Quà',
                titleEn: 'ROAR Gift Calendar',
                descVi: 'Lưu sinh nhật, ngày kỷ niệm & nhận nhắc trước 1–30 ngày.',
                descEn: 'Save birthdays & milestones with 1–30 day reminders.',
                ctaVi: 'Mở Lịch Tặng Quà',
                ctaEn: 'Open Calendar',
              },
            ].map((pillar) => (
              <Link
                key={pillar.to}
                to={localePath(pillar.to)}
                className="group rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] hover:border-[#C6A667] p-4 flex flex-col justify-between gap-2.5 shadow-sm transition-all"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 flex items-center justify-center shrink-0">
                      {pillar.icon}
                    </div>
                    <h3 className="font-serif text-sm font-bold leading-snug">{lang === 'vi' ? pillar.titleVi : pillar.titleEn}</h3>
                  </div>
                  <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                    {lang === 'vi' ? pillar.descVi : pillar.descEn}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00552B] dark:text-[#C6A667]">
                  {lang === 'vi' ? pillar.ctaVi : pillar.ctaEn} <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            ))}
          </section>

          {/* Featured Templates Preview */}
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
                  {t('BỘ SƯU TẬP MẪU THIỆP NỔI BẬT', 'FEATURED CARD COLLECTION')}
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
                  {t('Nghệ thuật giấy mỹ thuật & nhũ vàng', 'Fine Paper & Gold Foil Aesthetics')}
                </h2>
              </div>
              <Link
                to={localePath('/gift/templates')}
                className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                {t(`Xem cả ${templates.length} mẫu`, `All ${templates.length}`)} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {templates.slice(0, 4).map((tpl) => (
                <div
                  key={tpl.code}
                  className="rounded-xl overflow-hidden border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] shadow-sm flex flex-col"
                >
                  <div
                    className="p-4 min-h-[126px] flex flex-col items-center justify-center text-center relative"
                    style={{
                      background: tpl.bg_css,
                      color: tpl.text_color,
                    }}
                  >
                    <WaxSealBadge sealCode={tpl.default_seal_code} finish={tpl.default_seal_finish} size="sm" />
                    <p className="font-serif font-bold text-sm mt-2">{lang === 'vi' ? tpl.name_vi : tpl.name_en}</p>
                  </div>
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                      {tpl.category}
                    </span>
                    <Link
                      to={localePath(`/gift/studio?template=${encodeURIComponent(tpl.code)}`)}
                      className="text-[11px] font-bold text-[#00552B] dark:text-[#E6C987] hover:underline inline-flex items-center gap-1"
                    >
                      {t('Dùng mẫu', 'Use')} <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 0-Cost Viral Morning Coffee 9:16 E-Card Studio */}
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
            <MorningCoffeeCardStudio />
          </div>

          {/* FAQ Accordion */}
          <section className="max-w-[920px] mx-auto px-4 sm:px-6 space-y-3">
            <h2 className="font-serif text-lg sm:text-xl font-bold text-center">
              {t('Câu hỏi thường gặp về ROAR Gift', 'Frequently Asked Questions')}
            </h2>
            <div className="space-y-2">
              {GIFT_FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left font-semibold text-xs sm:text-sm cursor-pointer"
                    >
                      <span>{lang === 'vi' ? item.qVi : item.qEn}</span>
                      <ChevronDown className={`w-4 h-4 shrink-0 text-[#C6A667] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-3 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed border-t border-[#202020]/5 dark:border-white/5 pt-2.5">
                        {lang === 'vi' ? item.aVi : item.aEn}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 2: /gift/studio */}
      {section === 'studio' && (
        <div className="max-w-[1280px] mx-auto px-3 sm:px-5 py-4 sm:py-5">
          <RoarWaxSealStudio />
        </div>
      )}

      {/* SECTION 3: /gift/templates */}
      {section === 'templates' && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
                {t('BỘ SƯU TẬP THIỆP ROAR GIFT V2.0', 'ROAR GIFT CARD COLLECTION')}
              </p>
              <h1 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
                {t(`${templates.length} Mẫu Thiệp Nghệ Thuật & Linh Vật`, `${templates.length} Curated Card Templates`)}
              </h1>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', vi: 'Tất cả', en: 'All' },
                  { id: 'classic', vi: 'Kinh điển', en: 'Classic' },
                  { id: 'luxury', vi: 'Luxury', en: 'Luxury' },
                  { id: 'seasonal', vi: 'Mùa lễ hội', en: 'Seasonal' },
                  { id: 'personality', vi: '8 Cá tính ROAR', en: '8 Personalities' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTemplateFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    templateFilter === tab.id
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 hover:border-[#C6A667]'
                  }`}
                >
                  {lang === 'vi' ? tab.vi : tab.en}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredTemplates.map((tpl) => {
              const linkedP = tpl.personality_id ? getPersonalityById(tpl.personality_id) : null;
              return (
                <div
                  key={tpl.code}
                  className="rounded-xl overflow-hidden border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] shadow-sm hover:shadow-md transition-all flex flex-col"
                >
                  <div
                    className="p-4 min-h-[140px] flex flex-col items-center justify-center text-center relative"
                    style={{
                      background: tpl.bg_css,
                      color: tpl.text_color,
                      borderBottom: `2px solid ${tpl.border_color}`,
                    }}
                  >
                    {tpl.is_special && (
                      <span className="absolute top-2 right-2 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#C6A667] text-[#141414]">
                        {t('ĐẶC BIỆT', 'SPECIAL')}
                      </span>
                    )}
                    <WaxSealBadge sealCode={tpl.default_seal_code} finish={tpl.default_seal_finish} size="sm" />
                    <h3 className="font-serif text-sm font-bold mt-2">{lang === 'vi' ? tpl.name_vi : tpl.name_en}</h3>
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between text-[10px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      <span className="uppercase font-bold tracking-wider">{tpl.category}</span>
                      {linkedP && <span>{lang === 'vi' ? linkedP.name_vi : linkedP.name_en}</span>}
                    </div>
                    <Link
                      to={localePath(
                        `/gift/studio?template=${encodeURIComponent(tpl.code)}${
                          tpl.personality_id ? `&personality=${encodeURIComponent(tpl.personality_id)}` : ''
                        }`
                      )}
                      className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold transition-colors"
                    >
                      <Wand2 className="w-3 h-3 text-[#E6C987]" />
                      <span>{t('Dùng mẫu này', 'Use Template')}</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 4: /gift/personality */}
      {section === 'personality' && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
          <section className="rounded-2xl border border-[#C6A667]/40 bg-gradient-to-br from-[#0F261B] via-[#0B1C14] to-[#16130E] text-[#F8F5EF] p-5 sm:p-6 shadow-lg">
            {!quizStarted && !quizResult && (
              <div className="grid lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-9 space-y-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#E6C987]">
                    {t('TRẮC NGHIỆM CÁ TÍNH CÀ PHÊ ROAR (8 CÂU HỎI)', 'ROAR COFFEE PERSONALITY QUIZ (8 QUESTIONS)')}
                  </p>
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold leading-tight">
                    {t('Tìm Cá Tính ROAR Của Người Nhận — Hoặc Của Chính Bạn', 'Discover Their ROAR Coffee Personality')}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#F8F5EF]/80 leading-relaxed max-w-2xl">
                    {t(
                      'Trả lời 8 câu hỏi ngắn để tìm Cá Tính Chính & Phụ trong 8 Linh Vật ROAR (gồm Rồng Việt Nam mới), kèm gợi ý cà phê thực từ ROAR CMS.',
                      'Answer 8 quick questions to reveal Primary & Secondary ROAR Personalities across all 8 spirits (including Vietnamese Dragon) with live coffee pairings.'
                    )}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setQuizStarted(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-bold text-xs cursor-pointer shadow-md"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('Bắt Đầu Trắc Nghiệm', 'Start 8-Question Quiz')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] text-[#F8F5EF]/60">
                      {t('~45 giây · Hoàn toàn miễn phí', '~45 seconds · Free')}
                    </span>
                  </div>
                </div>
                <div className="lg:col-span-3 flex justify-center">
                  <WaxSealBadge sealCode="mascot_dragon" finish="gold" size="lg" />
                </div>
              </div>
            )}

            {quizStarted && !quizResult && (
              <div className="max-w-2xl mx-auto space-y-6">
                <div className="flex items-center justify-between text-xs text-[#E6C987]">
                  <span className="font-bold uppercase tracking-widest">
                    {t(`Câu hỏi ${quizStep + 1} / ${ROAR_PERSONALITY_QUIZ.length}`, `Question ${quizStep + 1} of ${ROAR_PERSONALITY_QUIZ.length}`)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizStarted(false);
                      setQuizStep(0);
                      setQuizAnswers({});
                    }}
                    className="text-[#F8F5EF]/60 hover:text-white cursor-pointer"
                  >
                    {t('Thoát', 'Exit')}
                  </button>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#C6A667] transition-all duration-300"
                    style={{ width: `${((quizStep + 1) / ROAR_PERSONALITY_QUIZ.length) * 100}%` }}
                  />
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold">
                  {lang === 'vi'
                    ? ROAR_PERSONALITY_QUIZ[quizStep].question_vi
                    : ROAR_PERSONALITY_QUIZ[quizStep].question_en}
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {ROAR_PERSONALITY_QUIZ[quizStep].options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectQuizOption(ROAR_PERSONALITY_QUIZ[quizStep].id, idx)}
                      className="text-left p-4 rounded-xl border border-white/15 bg-white/5 hover:bg-[#C6A667]/20 hover:border-[#C6A667] transition-all cursor-pointer text-sm font-medium"
                    >
                      {lang === 'vi' ? opt.label_vi : opt.label_en}
                    </button>
                  ))}
                </div>
                {quizStep > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuizStep(quizStep - 1)}
                    className="text-xs text-[#F8F5EF]/70 hover:text-white cursor-pointer"
                  >
                    ← {t('Quay lại câu trước', 'Previous question')}
                  </button>
                )}
              </div>
            )}

            {quizResult && (
              <div className="space-y-6">
                <div className="grid lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-4 flex flex-col items-center text-center gap-4">
                    <div className="w-40 h-40 rounded-2xl overflow-hidden border-2 border-[#C6A667] shadow-2xl">
                      <MediaImage
                        imageKey={quizResult.primary.image_key}
                        alt={lang === 'vi' ? quizResult.primary.name_vi : quizResult.primary.name_en}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <WaxSealBadge sealCode={quizResult.primary.seal_code} finish={quizResult.primary.default_finish} size="md" />
                  </div>
                  <div className="lg:col-span-8 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-widest px-2.5 py-1 rounded bg-[#C6A667] text-[#141414]">
                        {t('CÁ TÍNH CHÍNH', 'PRIMARY PERSONALITY')} · {quizResult.primary.id}
                      </span>
                      <span className="text-xs px-2.5 py-1 rounded bg-white/10 text-[#E6C987]">
                        {t('Cá tính phụ:', 'Secondary:')} {lang === 'vi' ? quizResult.secondary.name_vi : quizResult.secondary.name_en}
                      </span>
                    </div>
                    <h2 className="font-serif text-3xl sm:text-4xl font-bold">
                      {lang === 'vi' ? quizResult.primary.name_vi : quizResult.primary.name_en}
                    </h2>
                    <p className="font-serif italic text-lg text-[#E6C987]">
                      “{lang === 'vi' ? quizResult.primary.spirit_vi : quizResult.primary.spirit_en}”
                    </p>
                    <p className="text-sm text-[#F8F5EF]/85 leading-relaxed">
                      {lang === 'vi' ? quizResult.primary.traits_vi : quizResult.primary.traits_en}
                    </p>
                    <p className="text-xs text-[#E6C987]/90">
                      <Coffee className="w-3.5 h-3.5 inline mr-1.5" />
                      {t('Gợi ý hương vị:', 'Flavor profile:')} {lang === 'vi' ? quizResult.primary.flavor_profile_vi : quizResult.primary.flavor_profile_en}
                    </p>
                    {/* Top 3 Personality Match Breakdown */}
                    <div className="grid sm:grid-cols-3 gap-2 pt-1">
                      {Object.entries(quizResult.scores)
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 3)
                        .map(([pid, score], idx, arr) => {
                          const totalTop = arr.reduce((sum, item) => sum + Math.max(1, item[1]), 0);
                          const pct = Math.max(12, Math.round((Math.max(1, score) / totalTop) * 100));
                          const spec = getPersonalityById(pid);
                          if (!spec) return null;
                          return (
                            <div key={pid} className="rounded-lg bg-white/8 border border-white/10 p-2.5 space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold truncate">{lang === 'vi' ? spec.name_vi : spec.name_en}</span>
                                <span className="font-mono font-bold text-[#E6C987] tabular-nums">{pct}%</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                                <div className="h-full bg-[#C6A667]" style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          );
                        })}
                    </div>
                    <div className="flex flex-wrap gap-2.5 pt-2">
                      <Link
                        to={localePath(`/gift/studio?personality=${quizResult.primary.id}&template=${quizResult.primary.template_code}`)}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-bold text-xs"
                      >
                        <Wand2 className="w-4 h-4" />
                        <span>{t('Tạo Thiệp Theo Cá Tính Này', 'Create Card for This Personality')}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={handleShareQuizResult}
                        className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-white/25 hover:bg-white/10 text-xs font-semibold cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{t('Chia Sẻ Kết Quả', 'Share Result')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleResetQuiz}
                        className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t('Làm Lại', 'Retake Quiz')}</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-[#F8F5EF]/55 pt-1">
                      {t(
                        '* Lưu ý: Kết quả trắc nghiệm mang tính trải nghiệm thưởng thức cà phê & gợi ý quà tặng giải trí.',
                        '* Note: This personality quiz is designed for coffee discovery and gifting inspiration.'
                      )}
                    </p>
                  </div>
                </div>

                {products.length > 0 && (
                  <div className="pt-6 border-t border-white/10 space-y-3">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#E6C987]">
                      {t('GỢI Ý CÀ PHÊ ROAR CHUẨN GU (TỪ CMS THỰC)', 'MATCHING ROAR COFFEES (LIVE CATALOG)')}
                    </p>
                    <div className="grid sm:grid-cols-3 gap-3">
                      {getRecommendedProductsForPersonality(quizResult.primary.id).map((prod) => {
                        const firstVar = prod.variants?.[0];
                        return (
                          <div key={prod.id} className="rounded-xl bg-white/5 border border-white/10 p-3.5 flex items-center gap-3">
                            <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-black/20">
                              <MediaImage imageKey={prod.image_key} alt={prod.name_vi} className="w-full h-full object-cover" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <Link to={localePath(`/product/${prod.slug}`)} className="text-xs font-bold hover:text-[#E6C987] line-clamp-1">
                                {lang === 'vi' ? prod.name_vi : prod.name_en}
                              </Link>
                              {firstVar && (
                                <p className="text-[11px] text-[#E6C987] font-semibold mt-0.5">
                                  {formatPrice(firstVar.priceVnd, firstVar.priceUsd)}
                                </p>
                              )}
                              <button
                                type="button"
                                onClick={() => handleQuickAddProduct(prod)}
                                className="mt-1.5 text-[11px] font-bold text-[#F8F5EF] bg-[#00552B] hover:bg-[#006b36] px-2.5 py-1 rounded cursor-pointer"
                              >
                                + {t('Thêm giỏ', 'Add to cart')}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="space-y-5">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold">
              {t('Trọn Bộ 8 Linh Vật Cá Tính ROAR COFFEE®', 'All 8 ROAR Coffee Personalities')}
            </h2>
            <div className="grid md:grid-cols-2 gap-5">
              {ROAR_8_PERSONALITIES.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-5 flex flex-col sm:flex-row gap-5 items-start ${
                    p.id === 'P08'
                      ? 'border-[#C6A667] bg-gradient-to-r from-[#16281F] to-[#101D17] text-[#F8F5EF]'
                      : 'border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C]'
                  }`}
                >
                  <div className="w-24 h-24 rounded-2xl overflow-hidden border border-[#C6A667]/40 shrink-0">
                    <MediaImage imageKey={p.image_key} alt={lang === 'vi' ? p.name_vi : p.name_en} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-[#C6A667]">
                        {p.id} · {p.title_en}
                      </span>
                      <WaxSealBadge sealCode={p.seal_code} finish={p.default_finish} size="sm" />
                    </div>
                    <h3 className="font-serif text-xl font-bold">{lang === 'vi' ? p.name_vi : p.name_en}</h3>
                    <p className="text-xs italic text-[#C6A667]">“{lang === 'vi' ? p.spirit_vi : p.spirit_en}”</p>
                    <p className={`text-xs leading-relaxed ${p.id === 'P08' ? 'text-[#F8F5EF]/80' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'}`}>
                      {lang === 'vi' ? p.traits_vi : p.traits_en}
                    </p>
                    <p className="text-[11px] opacity-75">
                      <strong>{t('Hương vị:', 'Profile:')}</strong> {lang === 'vi' ? p.flavor_profile_vi : p.flavor_profile_en}
                    </p>
                    <div className="pt-1 flex flex-wrap gap-2">
                      <Link
                        to={localePath(`/gift/studio?personality=${p.id}&template=${p.template_code}`)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold"
                      >
                        <Wand2 className="w-3.5 h-3.5 text-[#E6C987]" />
                        {t('Tạo thiệp linh vật này', 'Create card')}
                      </Link>
                      <Link
                        to={localePath(`/personalities/${p.slug}`)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#C6A667]/40 text-xs font-semibold hover:bg-[#C6A667]/10"
                      >
                        {t('Câu chuyện linh vật', 'Story')}
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 5: /gift/card */}
      {section === 'card' && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
          <div className="rounded-2xl bg-[#0B2318] text-[#F8F5EF] p-5 sm:p-7 border border-[#C6A667]/35 grid lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#E6C987]">
                {t('THẺ QUÀ TẶNG TRẢ TRƯỚC ROAR COFFEE®', 'ROAR PREPAID DIGITAL GIFT CARD')}
              </p>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold">
                {t('Để Người Nhận Tự Do Chọn Hương Vị Yêu Thích', 'Let Them Choose Their Exact Roast & Brew')}
              </h1>
              <p className="text-xs sm:text-sm text-[#F8F5EF]/80 leading-relaxed">
                {t(
                  'Khác với mã giảm giá khuyến mãi, Thẻ Quà Tặng Trả Trước ROAR có giá trị thanh toán thực từ danh mục sản phẩm ROAR CMS.',
                  'Unlike promotional coupons, ROAR Prepaid Digital Gift Cards carry real store value from the live CMS catalog.'
                )}
              </p>
              <div className="flex flex-wrap gap-2 pt-0.5">
                <Link
                  to={localePath('/coffee/gift-vouchers')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-bold text-xs"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  {t('Xem Phiếu Quà Tặng', 'Browse Gift Vouchers')}
                </Link>
                <Link
                  to={localePath('/gift/studio')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#C6A667]/50 hover:bg-[#C6A667]/15 text-xs font-bold"
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#E6C987]" />
                  {t('Tạo Thiệp Đính Kèm', 'Companion Card')}
                </Link>
              </div>
            </div>
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-[#C6A667]/50 bg-gradient-to-br from-[#193A2B] via-[#0F241A] to-[#1A1610] p-4 space-y-3 shadow-xl">
                <div className="flex items-center justify-between">
                  <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
                  <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">PREPAID CARD</span>
                </div>
                <div className="py-2.5 border-y border-white/10">
                  <p className="text-[11px] text-[#F8F5EF]/65">{t('Giá trị linh hoạt theo ROAR CMS', 'Live CMS Denominations')}</p>
                  <p className="font-serif text-lg font-bold text-[#E6C987] mt-0.5">
                    {t('Khơi bản lĩnh. Đậm chất riêng.', 'Igniting Courage. Defining Character.')}
                  </p>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#F8F5EF]/70">
                  <span>roarcoffee.vn</span>
                  <span>{t('Xác thực trực tiếp trên CMS', 'Verified Live via CMS')}</span>
                </div>
              </div>
            </div>
          </div>

          {featureFlags.phase3_digital_gift_card ? (
            <DigitalGiftCardStudioPanel />
          ) : (
            <div className="rounded-xl border border-[#C6A667]/40 bg-[#C6A667]/10 p-4 text-xs">
              {t(
                'Tính năng phát hành ví Thẻ Quà Tặng tự động đang được tạm tắt qua Feature Flags. Bạn vẫn có thể đặt mua các Phiếu Quà Tặng chính thức từ ROAR CMS bên dưới.',
                'Automated Digital Gift Card ledger issuance is currently paused via Feature Flags. You can order official ROAR CMS Gift Vouchers directly below.'
              )}
            </div>
          )}

          <SubscriptionGiftStudioPanel />

          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-bold">
              {t('Phiếu & Thẻ Quà Tặng Chính Thức Từ ROAR CMS', 'Official ROAR CMS Gift Vouchers')}
            </h2>
            {loadingConfig ? (
              <p className="text-xs opacity-60">{t('Đang tải danh mục sản phẩm thực...', 'Loading live catalog...')}</p>
            ) : giftVoucherProducts.length === 0 ? (
              <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-6 text-sm space-y-3">
                <p>
                  {t(
                    'Hiện chưa có sản phẩm thuộc danh mục gift_voucher đang mở bán. Vui lòng xem bộ sưu tập cà phê tặng kèm hoặc liên hệ B2B để phát hành thẻ quà tặng theo yêu cầu.',
                    'No gift_voucher SKUs are currently active in CMS. Explore our Gift Shop or Corporate Gifting for custom prepaid cards.'
                  )}
                </p>
                <Link to={localePath('/gift/shop')} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                  {t('Đi tới Cửa Hàng Quà', 'Visit Gift Shop')} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {giftVoucherProducts.map((prod) => {
                  const firstVar = prod.variants?.[0];
                  return (
                    <div
                      key={prod.id}
                      className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] overflow-hidden shadow-sm flex flex-col"
                    >
                      <div className="aspect-[16/10] bg-black/5 overflow-hidden">
                        <MediaImage imageKey={prod.image_key} alt={prod.name_vi} className="w-full h-full object-cover" />
                      </div>
                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-1.5">
                          <Link to={localePath(`/product/${prod.slug}`)} className="font-serif text-lg font-bold hover:text-[#00552B]">
                            {lang === 'vi' ? prod.name_vi : prod.name_en}
                          </Link>
                          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-2">
                            {lang === 'vi' ? prod.subtitle_vi : prod.subtitle_en}
                          </p>
                          {firstVar && (
                            <p className="text-base font-bold text-[#00552B] dark:text-[#E6C987] pt-1">
                              {formatPrice(firstVar.priceVnd, firstVar.priceUsd)}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleQuickAddProduct(prod)}
                            className="flex-1 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
                          >
                            {t('Thêm vào giỏ', 'Add to Cart')}
                          </button>
                          <Link
                            to={localePath(`/product/${prod.slug}`)}
                            className="px-3.5 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:bg-black/5"
                          >
                            {t('Chi tiết', 'Details')}
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 6: /gift/shop */}
      {section === 'shop' && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
                {t('CỬA HÀNG QUÀ TẶNG ROAR (LIVE CMS)', 'ROAR GIFT SHOP (LIVE CMS)')}
              </p>
              <h1 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
                {t('Chọn Cà Phê Thượng Hạng & Tặng Kèm Thiệp Sáp Vàng', 'Select Coffee & Pair with a Wax-Seal Card')}
              </h1>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', vi: 'Tất cả', en: 'All' },
                { id: 'roasted', vi: 'Rang Xay', en: 'Ground' },
                { id: 'roasted_beans', vi: 'Hạt Nguyên', en: 'Whole Bean' },
                { id: 'drip_bag', vi: 'Phin Giấy', en: 'Drip Bag' },
                { id: 'instant', vi: 'Sấy Thăng Hoa', en: 'Freeze-Dried' },
                { id: 'nuts_snacks_cacao', vi: 'Hạt & Cacao', en: 'Nuts & Cacao' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setShopCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    shopCategory === cat.id
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10'
                  }`}
                >
                  {lang === 'vi' ? cat.vi : cat.en}
                </button>
              ))}
            </div>
          </div>

          {featureFlags.phase3_buy_coffee_gift && <CoffeeRecipientAddressClaimCard />}
          <BudgetChoiceGiftStudioPanel />
          <BudgetGiftRecipientClaimCard />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {retailGiftProducts.map((prod) => {
              const firstVar = prod.variants?.[0];
              return (
                <div
                  key={prod.id}
                  className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] overflow-hidden shadow-sm flex flex-col"
                >
                  <Link to={localePath(`/product/${prod.slug}`)} className="aspect-[4/3] bg-black/5 overflow-hidden block">
                    <MediaImage imageKey={prod.image_key} alt={prod.name_vi} className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                  </Link>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <Link to={localePath(`/product/${prod.slug}`)} className="font-serif text-base font-bold hover:text-[#00552B] line-clamp-2">
                        {lang === 'vi' ? prod.name_vi : prod.name_en}
                      </Link>
                      {firstVar && (
                        <p className="text-sm font-bold text-[#00552B] dark:text-[#E6C987] mt-1">
                          {formatPrice(firstVar.priceVnd, firstVar.priceUsd)}
                          <span className="text-[11px] font-normal text-[#202020]/55 dark:text-[#F1EFEA]/55 ml-1.5">
                            · {firstVar.label}
                          </span>
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickAddProduct(prod)}
                        className="w-full py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
                      >
                        {t('Thêm vào giỏ hàng', 'Add to Cart')}
                      </button>
                      {featureFlags.phase3_buy_coffee_gift && (
                        <button
                          type="button"
                          onClick={() =>
                            setBuyCoffeeModalProduct({
                              slug: prod.slug,
                              name: lang === 'vi' ? prod.name_vi : prod.name_en,
                              variantLabel: firstVar?.label || '250g',
                              priceVnd: Number(firstVar?.priceVnd || prod.price_vnd || 0),
                            })
                          }
                          className="w-full inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/30 text-[#141414] dark:text-[#E6C987] text-xs font-bold cursor-pointer"
                        >
                          <Coffee className="w-3.5 h-3.5" />
                          {t('Mua Tặng (Người nhận nhập ĐC)', 'Buy as Gift (Recipient Address)')}
                        </button>
                      )}
                      <Link
                        to={localePath(`/gift/studio?product=${encodeURIComponent(prod.slug)}`)}
                        className="w-full inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-[#C6A667]/50 text-[#00552B] dark:text-[#E6C987] hover:bg-[#C6A667]/15 text-xs font-bold"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        {t('Gợi ý kèm Thiệp Sáp Vàng', 'Pair with Wax-Seal Card')}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <BuyCoffeeGiftModal
            product={buyCoffeeModalProduct}
            onClose={() => setBuyCoffeeModalProduct(null)}
          />
        </div>
      )}

      {/* SECTION 7: /gift/box */}
      {section === 'box' && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
                {t('TỰ PHỐI HỘP QUÀ THỰC THỂ ROAR', 'BESPOKE ROAR PHYSICAL GIFT BOX')}
              </p>
              <h1 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
                {t('Thiết Kế Hộp Quà Cà Phê Theo Gu Người Nhận', 'Curate Your Luxury Coffee Gift Box')}
              </h1>
            </div>
            <Link
              to={localePath('/gift/studio')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-bold"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#E6C987]" />
              {t('Tạo Thiệp QR Đính Kèm', 'Create QR Card')}
            </Link>
          </div>
          <GiftBoxBuilder />
        </div>
      )}

      {/* SECTION 8: /gift/calendar */}
      {section === 'calendar' && (
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
              {t('LỊCH NHẮC TẶNG QUÀ THÔNG MINH', 'ROAR GIFT CALENDAR')}
            </p>
            <h1 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
              {t('Không Bao Giờ Quên Dịp Quan Trọng', 'Never Miss a Meaningful Occasion')}
            </h1>
          </div>

          {user && <MemberBirthdayAutoGiftCard compact />}

          {user && (
            <CalendarPhase4AutoPilotBar
              events={calendarEvents}
              onSelectPreset={(preset, nextDateIso) => {
                setCalOccasion(preset.occasion_code);
                setCalTitle(lang === 'vi' ? preset.title_vi : preset.title_en);
                setCalDate(nextDateIso);
                setCalNotes(lang === 'vi' ? preset.note_vi : preset.note_en);
                if (!calRecipient) setCalRecipient(t('Người thân / Đối tác', 'Loved Ones / Partners'));
                showToast(t(`Đã điền mẫu dịp "${preset.title_vi}" — nhấn Lưu để kích hoạt nhắc!`, `Pre-filled "${preset.title_en}" — click Save to enable reminder!`));
              }}
            />
          )}

          {!user ? (
            <div className="rounded-2xl border border-[#C6A667]/40 bg-white dark:bg-[#16221C] p-8 text-center space-y-4">
              <Calendar className="w-10 h-10 text-[#C6A667] mx-auto" />
              <h2 className="font-serif text-xl font-bold">
                {t('Đăng nhập để lưu Lịch Tặng Quà cá nhân', 'Sign in to manage your personal Gift Calendar')}
              </h2>
              <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 max-w-md mx-auto">
                {t(
                  'Dữ liệu lịch nhắc và danh sách người nhận được bảo vệ riêng tư theo tài khoản thành viên ROAR của bạn.',
                  'Your recipient reminders and special dates are securely saved to your personal ROAR member account.'
                )}
              </p>
              <Link
                to={localePath('/account')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-bold"
              >
                {t('Đăng nhập / Đăng ký Thành viên', 'Sign In / Join ROAR')} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleCreateCalendarEvent}
                className="lg:col-span-5 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-6 space-y-4 h-fit"
              >
                <h2 className="font-serif text-lg font-bold flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#C6A667]" />
                  {t('Thêm Dịp Nhắc Tặng Quà', 'Add Gift Reminder')}
                </h2>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">{t('Tên người nhận *', 'Recipient Name *')}</label>
                    <input
                      type="text"
                      value={calRecipient}
                      onChange={(e) => setCalRecipient(e.target.value)}
                      placeholder={t('VD: Anh Minh, Mẹ, Đối tác A...', 'e.g. Alex, Mom, Partner...')}
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Dịp tặng', 'Occasion')}</label>
                      <select
                        value={calOccasion}
                        onChange={(e) => setCalOccasion(e.target.value)}
                        className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-3 py-2 text-xs"
                      >
                        {occasions.map((o) => (
                          <option key={o.code} value={o.code}>
                            {lang === 'vi' ? o.name_vi : o.name_en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Ngày sự kiện *', 'Event Date *')}</label>
                      <input
                        type="date"
                        value={calDate}
                        onChange={(e) => setCalDate(e.target.value)}
                        className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{t('Tiêu đề nhắc nhở *', 'Event Title *')}</label>
                    <input
                      type="text"
                      value={calTitle}
                      onChange={(e) => setCalTitle(e.target.value)}
                      placeholder={t('VD: Sinh nhật lần thứ 30', 'e.g. 30th Birthday')}
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Nhắc trước', 'Remind Before')}</label>
                      <select
                        value={calRemindDays}
                        onChange={(e) => setCalRemindDays(Number(e.target.value))}
                        className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-3 py-2 text-xs"
                      >
                        {[1, 3, 7, 14, 30].map((d) => (
                          <option key={d} value={d}>
                            {t(`Trước ${d} ngày`, `${d} days before`)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Kênh nhắc', 'Channel')}</label>
                      <select
                        value={calChannel}
                        onChange={(e) => setCalChannel(e.target.value as any)}
                        className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-3 py-2 text-xs"
                      >
                        <option value="in_app">{t('Trong ứng dụng ROAR', 'In-App')}</option>
                        <option value="email">Email</option>
                        <option value="web_push">Web Push</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{t('Ghi chú gu cà phê', 'Coffee Preference Notes')}</label>
                    <textarea
                      value={calNotes}
                      onChange={(e) => setCalNotes(e.target.value)}
                      rows={2}
                      placeholder={t('VD: Thích Arabica Cầu Đất, ít đường...', 'e.g. Loves Cau Dat Arabica, pour-over...')}
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingCal}
                  className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingCal ? t('Đang lưu...', 'Saving...') : t('Lưu vào Lịch Tặng Quà', 'Save to Gift Calendar')}
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                <h2 className="font-serif text-lg font-bold">
                  {t(`Danh Sách Sự Kiện (${calendarEvents.length})`, `Upcoming Occasions (${calendarEvents.length})`)}
                </h2>
                {loadingCalendar ? (
                  <p className="text-xs opacity-60">{t('Đang tải lịch nhắc...', 'Loading reminders...')}</p>
                ) : calendarEvents.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#202020]/20 dark:border-white/20 p-8 text-center text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {t('Chưa có dịp nhắc nào. Hãy thêm sinh nhật hoặc ngày kỷ niệm đầu tiên bên trái!', 'No saved dates yet. Add your first birthday or anniversary on the left!')}
                  </div>
                ) : (
                  calendarEvents.map((ev) => {
                    const occ = getOccasionByCode(ev.occasion_code, occasions);
                    return (
                      <div
                        key={ev.id}
                        className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#00552B]/10 text-[#00552B] dark:bg-[#C6A667]/20 dark:text-[#E6C987]">
                              {ev.event_date}
                            </span>
                            <span className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                              {lang === 'vi' ? occ.name_vi : occ.name_en}
                            </span>
                            <span className="text-[11px] opacity-60">
                              · {t(`Nhắc trước ${ev.remind_days_before} ngày`, `${ev.remind_days_before}d prior`)}
                            </span>
                          </div>
                          <h3 className="font-bold text-sm">
                            {ev.event_title} — <span className="text-[#00552B] dark:text-[#E6C987]">{ev.recipient_name}</span>
                          </h3>
                          {ev.notes && <p className="text-xs opacity-70">{ev.notes}</p>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            to={localePath(
                              `/gift/studio?occasion=${encodeURIComponent(ev.occasion_code)}&recipient=${encodeURIComponent(ev.recipient_name)}`
                            )}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold"
                          >
                            <Wand2 className="w-3 h-3 text-[#E6C987]" />
                            {t('Tạo thiệp', 'Create card')}
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleToggleCalendarReminder(ev)}
                            title={ev.reminders_enabled ? t('Tắt nhắc', 'Mute') : t('Bật nhắc', 'Enable')}
                            className="p-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:bg-black/5 cursor-pointer"
                          >
                            {ev.reminders_enabled ? <Bell className="w-3.5 h-3.5 text-[#00552B]" /> : <BellOff className="w-3.5 h-3.5 opacity-45" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCalendarEvent(ev.id)}
                            title={t('Xóa', 'Delete')}
                            className="p-2 rounded-lg border border-red-500/20 text-red-600 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 9: /gift/business */}
      {section === 'business' && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
          <div className="rounded-2xl bg-[#0B2318] text-[#F8F5EF] p-5 sm:p-7 border border-[#C6A667]/35 space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#E6C987]">
              {t('GIẢI PHÁP QUÀ TẶNG DOANH NGHIỆP B2B', 'ROAR CORPORATE GIFTING SUITE')}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold max-w-3xl">
              {t('Tri Ân Đối Tác & Nhân Sự Bằng Hộp Quà & Thiệp Sáp Vàng Đồng Thương Hiệu', 'Co-Branded ROAR Corporate Boxes & Wax-Seal Cards')}
            </h1>
            <p className="text-xs sm:text-sm text-[#F8F5EF]/80 max-w-2xl leading-relaxed">
              {t(
                'Hỗ trợ đồng thương hiệu logo công ty, xuất VAT, giao đa địa chỉ và kiểm tra danh sách Excel/CSV hàng loạt.',
                'Co-branded company logos, VAT invoicing, multi-address delivery, and Excel/CSV batch validation.'
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to={localePath('/partners')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-bold text-xs"
              >
                <Briefcase className="w-3.5 h-3.5" />
                {t('Gửi Yêu Cầu Báo Giá B2B', 'Request B2B Quote')}
              </Link>
              <Link
                to={localePath('/gift/studio?template=corporate_prestige&occasion=corporate_partner')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#C6A667]/50 hover:bg-[#C6A667]/15 text-xs font-bold"
              >
                <Wand2 className="w-3.5 h-3.5 text-[#E6C987]" />
                {t('Thử Mẫu Thiệp Doanh Nghiệp', 'Preview Corporate Card')}
              </Link>
            </div>
          </div>

          <section className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-6 sm:p-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-bold">
                  {t('Công Cụ Đồng Thương Hiệu & Kiểm Tra Danh Sách Excel/CSV', 'Co-Branding Preview & Excel/CSV Batch Validator')}
                </h2>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-1">
                  {t(
                    'Tải tệp .xlsx hoặc .csv danh sách người nhận để kiểm tra hợp lệ trước khi phát hành thiệp hàng loạt cùng đội ngũ ROAR B2B.',
                    'Upload a .xlsx or .csv recipient list to validate rows before launching a batch corporate card campaign with ROAR B2B.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#00552B] text-[#00552B] dark:border-[#C6A667] dark:text-[#E6C987] text-xs font-bold cursor-pointer hover:bg-[#00552B]/5 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                {t('Tải file mẫu CSV', 'Download Sample CSV')}
              </button>
            </div>

            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">{t('Tên Doanh Nghiệp Đồng Thương Hiệu', 'Company Name for Co-Branding')}</label>
                  <input
                    type="text"
                    value={corpCompanyName}
                    onChange={(e) => setCorpCompanyName(e.target.value)}
                    placeholder={t('VD: Tập đoàn ABC Holdings', 'e.g. Acme Vietnam JSC')}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={corpLogoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCorpLogoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => corpLogoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer hover:bg-black/5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {t('Tải Logo Doanh Nghiệp', 'Upload Company Logo')}
                  </button>

                  <input
                    ref={corpFileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleCorporateFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => corpFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#E6C987]" />
                    {t('Tải Danh Sách Excel / CSV', 'Upload Excel / CSV List')}
                  </button>
                </div>

                <div className="rounded-xl border border-[#C6A667]/50 bg-gradient-to-br from-[#0F241A] to-[#1A1610] text-[#F8F5EF] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
                    <span className="text-[#C6A667] text-xs font-bold">×</span>
                    {corpLogoDataUrl ? (
                      <img src={corpLogoDataUrl} alt="Company Logo" className="h-7 max-w-[110px] object-contain bg-white/95 rounded px-1.5 py-0.5" />
                    ) : (
                      <span className="text-xs font-bold text-[#E6C987] truncate">
                        {corpCompanyName || t('LOGO ĐỐI TÁC', 'PARTNER LOGO')}
                      </span>
                    )}
                  </div>
                  <p className="font-serif text-sm text-center pt-2">
                    {t('Trân trọng tri ân sự đồng hành quý báu của Quý Đối Tác', 'With deep appreciation for your valued partnership')}
                  </p>
                  <div className="flex justify-center pt-1">
                    <WaxSealBadge sealCode="corporate_seal" finish="gold" size="sm" />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">
                    {corpFileName
                      ? t(`Kết quả kiểm tra: ${corpFileName}`, `Validation Result: ${corpFileName}`)
                      : t('Xem trước danh sách người nhận', 'Recipient List Preview')}
                  </span>
                  {corpBatchRows.length > 0 && (
                    <span className="text-[#00552B] dark:text-[#E6C987] font-bold">
                      {corpBatchRows.filter((r) => r.valid).length} / {corpBatchRows.length} {t('hợp lệ', 'valid')}
                    </span>
                  )}
                </div>
                {corpBatchRows.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#202020]/20 dark:border-white/20 p-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    {t(
                      'Tải tệp Excel (.xlsx/.xls) hoặc CSV có cột: recipient_name, recipient_email, occasion, personal_message để kiểm tra ngay tại đây.',
                      'Upload an Excel (.xlsx/.xls) or CSV file with columns: recipient_name, recipient_email, occasion, personal_message.'
                    )}
                  </div>
                ) : (
                  <div className="max-h-[280px] overflow-auto rounded-xl border border-[#202020]/10 dark:border-white/10">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-black/5 dark:bg-white/5 sticky top-0">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">{t('Người nhận', 'Recipient')}</th>
                          <th className="px-3 py-2">Email</th>
                          <th className="px-3 py-2">{t('Trạng thái', 'Status')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#202020]/5 dark:divide-white/5">
                        {corpBatchRows.slice(0, 50).map((row) => (
                          <tr key={row.rowNum}>
                            <td className="px-3 py-2 opacity-60">{row.rowNum}</td>
                            <td className="px-3 py-2 font-semibold">{row.recipientName || '—'}</td>
                            <td className="px-3 py-2 opacity-75">{row.recipientEmail || '—'}</td>
                            <td className="px-3 py-2">
                              {row.valid ? (
                                <span className="text-[#00552B] dark:text-[#7CE0A6] font-bold inline-flex items-center gap-1">
                                  <Check className="w-3 h-3" /> {t('Hợp lệ', 'Valid')}
                                </span>
                              ) : (
                                <span className="text-red-600 font-semibold">{row.issue}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {corpBatchRows.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <input
                      type="text"
                      value={corpVoucherCode}
                      onChange={(e) => setCorpVoucherCode(e.target.value.toUpperCase())}
                      placeholder={t('Mã voucher kèm theo (tuỳ chọn)', 'Optional Voucher Code')}
                      className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs font-mono uppercase w-52"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={issuingBatch || corpBatchRows.filter((r) => r.valid).length === 0}
                        onClick={handleIssueCorporateBatch}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#E6C987]" />
                        {issuingBatch
                          ? t('Đang phát hành...', 'Issuing...')
                          : t(`Phát Hành Hàng Loạt (${corpBatchRows.filter((r) => r.valid).length} thiệp)`, `Batch Issue (${corpBatchRows.filter((r) => r.valid).length} Cards)`)}
                      </button>
                      {issuedBatchLinks.length > 0 && (
                        <button
                          type="button"
                          onClick={handleDownloadBatchLinksCsv}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C6A667] text-[#141414] text-xs font-bold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {t(`Tải CSV ${issuedBatchLinks.length} Link Thiệp`, `Download ${issuedBatchLinks.length} Links CSV`)}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {issuedBatchLinks.length > 0 && (
                  <div className="rounded-xl border border-[#00552B]/30 bg-[#00552B]/10 p-3 space-y-2 text-xs">
                    <p className="font-bold text-[#00552B] dark:text-[#7CE0A8]">
                      {t(`Đã phát hành thành công ${issuedBatchLinks.length} link Thiệp Sáp Vàng cá nhân hóa:`, `Generated ${issuedBatchLinks.length} personalized Wax-Seal gift links:`)}
                    </p>
                    <div className="max-h-36 overflow-auto space-y-1">
                      {issuedBatchLinks.slice(0, 10).map((item) => (
                        <div key={item.giftId} className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold">{item.recipientName}</span>
                          <Link to={item.sharePath} className="text-[#00552B] dark:text-[#E6C987] font-mono hover:underline shrink-0">
                            {item.sharePath}
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {featureFlags.phase5_corporate_gifting && <CorporateB2BOrderQuotePanel />}

          <GroupGiftBoardPanel initialBoardCode={initialBoardCode} />

          <div className="space-y-4">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold">
              {t('Bộ Sưu Tập Hộp Quà Doanh Nghiệp ROAR', 'ROAR Executive Gift Box Collection')}
            </h2>
            <CorporateGiftBoxesShowcase />
          </div>
        </div>
      )}

      {/* SECTION 10: /account/gifts */}
      {section === 'my_gifts' && (
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
                {t('TÀI KHOẢN QUÀ TẶNG CÁ NHÂN', 'MY ROAR GIFTS')}
              </p>
              <h1 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
                {t('Thiệp Đã Gửi, Dấu Sáp & Thành Tựu', 'Sent Cards, Unlocked Seals & Achievements')}
              </h1>
            </div>
            <Link
              to={localePath('/gift/studio')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#E6C987]" />
              {t('Tạo Thiệp Mới', 'Create New Card')}
            </Link>
          </div>

          {!user ? (
            <div className="rounded-2xl border border-[#C6A667]/40 bg-white dark:bg-[#16221C] p-8 text-center space-y-4">
              <Lock className="w-10 h-10 text-[#C6A667] mx-auto" />
              <h2 className="font-serif text-xl font-bold">
                {t('Đăng nhập để quản lý các thiệp bạn đã gửi', 'Sign in to manage your sent gift cards')}
              </h2>
              <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 max-w-md mx-auto">
                {t(
                  'Theo dõi lượt mở thiệp, bóc sáp, thu hồi link, cài/gỡ mã PIN và sưu tập dấu sáp linh vật ROAR.',
                  'Track opens and unseals, revoke links, update PIN locks, and unlock ROAR Wax Seal achievements.'
                )}
              </p>
              <Link
                to={localePath('/account')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#00552B] text-white text-sm font-bold"
              >
                {t('Đi tới Đăng nhập', 'Go to Sign In')} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="space-y-8">
              <MemberBirthdayAutoGiftCard />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: t('Thiệp đã tạo', 'Cards Sent'), value: giftStats.activeSent },
                  { label: t('Tổng lượt mở', 'Total Opens'), value: giftStats.openedTotal },
                  { label: t('Dấu sáp đã dùng', 'Seals Unlocked'), value: `${unlockedSeals.length}/${waxSeals.length}` },
                  { label: t('Cá tính đã tặng', 'Spirits Gifted'), value: `${unlockedPersonalities.length}/8` },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-4"
                  >
                    <p className="text-xs opacity-65">{stat.label}</p>
                    <p className="font-serif text-2xl font-bold text-[#00552B] dark:text-[#E6C987] mt-1">{stat.value}</p>
                  </div>
                ))}
              </div>

              {/* Phase 2: Basic Gift Referral Program Card */}
              <div className="rounded-2xl border border-[#C6A667]/45 bg-gradient-to-br from-[#0F241A] to-[#162C21] text-[#F8F5EF] p-5 sm:p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-[#E6C987]">
                      {t('Chương Trình Giới Thiệu Bạn Bè Tặng Thiệp · ROAR Referral', 'ROAR Gift Referral Program')}
                    </p>
                    <h2 className="font-serif text-xl font-bold">
                      {t('Mời bạn tạo thiệp — Nhận ngay +20 điểm ROAR / lượt', 'Invite friends to seal a card — Earn +20 ROAR points each')}
                    </h2>
                    <p className="text-xs text-[#F8F5EF]/75">
                      {t(
                        'Chia sẻ link tạo thiệp cá nhân của bạn. Mỗi khi bạn bè tạo thiệp qua link hoặc nhập mã giới thiệu, điểm thưởng được cộng thẳng vào Ví ROAR.',
                        'Share your personal studio referral link. Each time a friend seals a card with your code, points credit directly to your ROAR wallet.'
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="px-3 py-2 rounded-lg bg-black/35 border border-[#C6A667]/45 font-mono text-xs font-bold text-[#E6C987]">
                      {referralSummary?.referralCode || `ROAR-GIFT-${user.id}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const code = referralSummary?.referralCode || `ROAR-GIFT-${user.id}`;
                        const refUrl = `${window.location.origin}${localePath(`/gift/studio?ref=${encodeURIComponent(code)}`)}`;
                        navigator.clipboard?.writeText(refUrl).catch(() => {});
                        showToast(t('Đã sao chép link giới thiệu tặng thiệp!', 'Copied your Gift Referral link!'));
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{t('Chép Link Giới Thiệu', 'Copy Referral Link')}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/10">
                  <div>
                    <p className="text-[11px] text-[#F8F5EF]/65">{t('Lượt giới thiệu thành công', 'Successful Referrals')}</p>
                    <p className="font-mono text-lg font-bold text-[#E6C987] tabular-nums">
                      {referralSummary?.totalReferred ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#F8F5EF]/65">{t('Điểm ROAR đã nhận', 'ROAR Points Earned')}</p>
                    <p className="font-mono text-lg font-bold text-[#7CE0A8] tabular-nums">
                      +{referralSummary?.totalPoints ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#F8F5EF]/65">{t('Thưởng mỗi lượt', 'Reward / Referral')}</p>
                    <p className="font-mono text-lg font-bold text-white tabular-nums">+20 pts</p>
                  </div>
                </div>

                {referralSummary && referralSummary.recentReferrals.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#E6C987]">
                      {t('Lịch sử giới thiệu gần đây', 'Recent Referral Credits')}
                    </p>
                    <div className="space-y-1">
                      {referralSummary.recentReferrals.slice(0, 5).map((r) => (
                        <div key={r.id} className="flex items-center justify-between gap-2 text-xs text-[#F8F5EF]/80">
                          <span className="truncate">
                            {t('Thiệp gửi', 'Card to')} <strong>{r.recipient_name || r.referred_gift_id.slice(0, 10)}</strong> · {r.occasion_code || 'gift'}
                          </span>
                          <span className="font-mono text-[#7CE0A8] font-semibold tabular-nums shrink-0">
                            +{r.reward_points} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h2 className="font-serif text-xl font-bold">{t('Danh Sách Thiệp Đã Gửi', 'Your Sent Gift Cards')}</h2>
                {loadingMyGifts ? (
                  <p className="text-xs opacity-60">{t('Đang tải danh sách thiệp...', 'Loading your cards...')}</p>
                ) : myGifts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#202020]/20 dark:border-white/20 p-8 text-center space-y-3">
                    <p className="text-sm opacity-75">
                      {t('Bạn chưa tạo thiệp nào khi đang đăng nhập.', 'You have not created any cards while signed in yet.')}
                    </p>
                    <Link to={localePath('/gift/studio')} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#E6C987]">
                      {t('Bắt đầu tạo thiệp đầu tiên →', 'Create your first card →')}
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myGifts.map((card) => {
                      const shareUrl = `${window.location.origin}/gift/${card.giftId}`;
                      const occ = getOccasionByCode(card.occasionCode, occasions);
                      const tpl = getTemplateByCode(card.templateCode, templates);
                      return (
                        <div
                          key={card.giftId}
                          className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="flex items-start gap-3.5 min-w-0">
                            <WaxSealBadge sealCode={card.sealCode} finish={card.sealFinish} size="sm" />
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-sm">
                                  {t('Gửi:', 'To:')} {card.recipientName}
                                </span>
                                <span
                                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                                    card.status === 'active'
                                      ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0A6]'
                                      : card.status === 'revoked'
                                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                        : 'bg-black/10 opacity-60'
                                  }`}
                                >
                                  {card.status}
                                </span>
                                {card.hasPin && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C6A667]">
                                    <Lock className="w-3 h-3" /> PIN
                                  </span>
                                )}
                              </div>
                              <p className="text-xs opacity-75 line-clamp-1">
                                {card.cardTitle || (lang === 'vi' ? tpl.name_vi : tpl.name_en)} ·{' '}
                                {lang === 'vi' ? occ.name_vi : occ.name_en}
                              </p>
                              <div className="flex flex-wrap items-center gap-3 text-[11px] opacity-65">
                                <span>{t('Mở:', 'Opens:')} {card.openedCount}</span>
                                <span>{t('Bóc sáp:', 'Unsealed:')} {card.sealBrokenCount}</span>
                                <span>{t('Cào nhũ:', 'Scratched:')} {card.scratchCompletedCount}</span>
                                {card.claimedAt && <span className="text-[#00552B] dark:text-[#7CE0A6] font-semibold">✓ {t('Đã nhận quà', 'Claimed')}</span>}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {card.status !== 'archived' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(shareUrl);
                                    showToast(t('Đã sao chép link thiệp!', 'Copied gift link!'));
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:bg-black/5 cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" /> {t('Chép link', 'Copy')}
                                </button>
                                <Link
                                  to={`/gift/${card.giftId}`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00552B]/10 text-[#00552B] dark:text-[#E6C987] text-xs font-bold hover:bg-[#00552B]/20"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" /> {t('Mở', 'Open')}
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPinEditGiftId(pinEditGiftId === card.giftId ? null : card.giftId);
                                    setPinDraft('');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                                >
                                  <KeyRound className="w-3.5 h-3.5" /> PIN
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleGiftStatus(card)}
                                  className="px-2.5 py-1.5 rounded-lg border border-amber-500/35 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
                                >
                                  {card.status === 'active' ? t('Thu hồi', 'Revoke') : t('Khôi phục', 'Restore')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMyGift(card.giftId)}
                                  className="p-1.5 rounded-lg border border-red-500/25 text-red-600 hover:bg-red-500/10 cursor-pointer"
                                  title={t('Xóa & vô hiệu hóa', 'Archive & deactivate')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>

                          {pinEditGiftId === card.giftId && (
                            <div className="w-full md:basis-full pt-3 mt-1 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center gap-2">
                              <input
                                type="password"
                                inputMode="numeric"
                                maxLength={8}
                                value={pinDraft}
                                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ''))}
                                placeholder={t('Nhập PIN mới (4-8 số)', 'New 4-8 digit PIN')}
                                className="rounded-lg border border-[#202020]/20 dark:border-white/20 bg-transparent px-3 py-1.5 text-xs w-44"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveGiftPin(card.giftId, false)}
                                className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer"
                              >
                                {t('Lưu PIN', 'Save PIN')}
                              </button>
                              {card.hasPin && (
                                <button
                                  type="button"
                                  onClick={() => handleSaveGiftPin(card.giftId, true)}
                                  className="px-3 py-1.5 rounded-lg border border-red-500/30 text-red-600 text-xs font-semibold cursor-pointer"
                                >
                                  {t('Gỡ PIN', 'Clear PIN')}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h2 className="font-serif text-xl font-bold flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#C6A667]" />
                  {t('Thành Tựu Sưu Tập Dấu Sáp ROAR', 'ROAR Wax-Seal Achievements')}
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {GIFT_ACHIEVEMENTS.map((ach) => {
                    const unlocked =
                      (ach.key === 'first_gift' && giftStats.activeSent >= ach.threshold) ||
                      (ach.key === 'warm_heart' && giftStats.activeSent >= ach.threshold) ||
                      (ach.key === 'coffee_friend' && giftStats.hasCoffeeSuggestion) ||
                      (ach.key === 'personality_explorer' && unlockedPersonalities.length >= 1) ||
                      (ach.key === 'collector_8' && unlockedPersonalities.length >= ach.threshold);
                    return (
                      <div
                        key={ach.key}
                        className={`rounded-2xl border p-4 space-y-2 ${
                          unlocked
                            ? 'border-[#C6A667] bg-[#C6A667]/10'
                            : 'border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#E6C987]">
                            {unlocked ? t('ĐÃ MỞ KHÓA', 'UNLOCKED') : t('CHƯA ĐẠT', 'LOCKED')}
                          </span>
                          {unlocked && <CheckCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#7CE0A6]" />}
                        </div>
                        <h3 className="font-bold text-xs">{lang === 'vi' ? ach.name_vi : ach.name_en}</h3>
                        <p className="text-[11px] opacity-75">{lang === 'vi' ? ach.desc_vi : ach.desc_en}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Coffee,
  Copy,
  Download,
  Eye,
  EyeOff,
  Gift,
  Image as ImageIcon,
  Lock,
  Mic,
  MicOff,
  Monitor,
  Printer,
  QrCode,
  RefreshCw,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
  Wand2,
  Zap,
} from 'lucide-react';
import { AdaptiveLogo } from '../AdaptiveLogo';
import { MediaImage } from '../MediaImage';
import { compressImageFileToDataUrl } from '../MemberAvatar';
import { useStore, type Product } from '../../context/StoreContext';
import { useI18n } from '../../i18n/I18nContext';
import { fetchProductsWithFallback } from '../../lib/staticFallback';
import { encodeGiftQueryPayload } from '../../lib/growthCloudService';
import {
  DEFAULT_GIFT_FEATURE_FLAGS,
  DEFAULT_GIFT_OCCASIONS,
  DEFAULT_GIFT_TEMPLATES,
  DEFAULT_WAX_SEALS,
  GIFT_RELATIONSHIP_OPTIONS,
  GIFT_STYLE_OPTIONS,
  ROAR_8_PERSONALITIES,
  WAX_SEAL_FINISHES,
  getOccasionByCode,
  getPersonalityById,
  getTemplateByCode,
  type GiftFeatureFlags,
  type GiftMode,
  type GiftOccasionItem,
  type GiftTemplateItem,
  type GreetingRelationship,
  type GreetingStyle,
  type SenderIdentityMode,
  type WaxSealFinishKey,
  type WaxSealItem,
} from '../../lib/roarGiftCatalog';
import { WaxSealBadge } from './WaxSealBadge';
import {
  downloadSvgString,
  generateGiftQrDataUrl,
  generateGiftQrSvg,
  playGiftUnsealChime,
  renderGiftCardImage,
  triggerFileDownload,
  type ShareAspectRatio,
} from './giftExportUtils';

interface ActiveVoucherItem {
  code: string;
  titleVi: string;
  titleEn: string;
  discountType: string;
  discountValue: number;
  minOrderValue: number;
  validUntil?: string | null;
}

interface AiOption {
  title: string;
  message: string;
  signature: string;
  toneTag: string;
}

export const RoarWaxSealStudio: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { apiFetch, user, showToast, formatPrice } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Remote CMS config + Live Product CMS
  const [occasions, setOccasions] = useState<GiftOccasionItem[]>(DEFAULT_GIFT_OCCASIONS);
  const [templates, setTemplates] = useState<GiftTemplateItem[]>(DEFAULT_GIFT_TEMPLATES);
  const [waxSeals, setWaxSeals] = useState<WaxSealItem[]>(DEFAULT_WAX_SEALS);
  const [activeVouchers, setActiveVouchers] = useState<ActiveVoucherItem[]>([]);
  const [featureFlags, setFeatureFlags] = useState<GiftFeatureFlags>(DEFAULT_GIFT_FEATURE_FLAGS);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);

  // Parallel Composer Mode: 'quick' (1-screen simple card) vs 'full' (6-step luxury studio)
  const [studioMode, setStudioMode] = useState<'quick' | 'full'>(() => {
    const modeParam = (searchParams.get('mode') || '').toLowerCase();
    if (modeParam === 'quick' || modeParam === 'simple') return 'quick';
    if (typeof window !== 'undefined' && window.location.pathname.endsWith('/gift/quick')) return 'quick';
    return 'full';
  });
  const [showPinInput, setShowPinInput] = useState(false);

  // 6-Step Navigation
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [previewSide, setPreviewSide] = useState<'envelope' | 'card'>('card');

  // Step 1: Occasion
  const [occasionCode, setOccasionCode] = useState<string>(searchParams.get('occasion') || 'birthday');
  const [customOccasion, setCustomOccasion] = useState('');
  const [occasionFilter, setOccasionFilter] = useState<string>('all');

  // Step 2: Template, Personality & Wax Seal
  const [templateCode, setTemplateCode] = useState<string>(searchParams.get('template') || 'black_gold');
  const [templateCategory, setTemplateCategory] = useState<'all' | 'classic' | 'luxury' | 'seasonal' | 'personality'>('all');
  const [personalityId, setPersonalityId] = useState<string>(searchParams.get('personality') || '');
  const [sealCode, setSealCode] = useState<string>('roar_logo');
  const [sealFinish, setSealFinish] = useState<WaxSealFinishKey>('gold');
  const [sealMonogram, setSealMonogram] = useState<string>('');
  const [sealEffect3d, setSealEffect3d] = useState<boolean>(true);

  // Step 3: Personalize Message & Optional Privacy/Media
  const [senderName, setSenderName] = useState<string>(user?.fullName || '');
  const [recipientName, setRecipientName] = useState<string>(searchParams.get('recipient') || '');
  const [cardTitle, setCardTitle] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [signature, setSignature] = useState<string>('');
  const [language, setLanguage] = useState<'vi' | 'en' | 'bilingual'>(lang === 'en' ? 'en' : 'vi');
  const [showAdvancedStep3, setShowAdvancedStep3] = useState(true);
  const [secretMessage, setSecretMessage] = useState('');
  const [senderIdentityMode, setSenderIdentityMode] = useState<SenderIdentityMode>('visible');
  const [senderHint, setSenderHint] = useState('');
  const [openAt, setOpenAt] = useState('');
  const [timezone, setTimezone] = useState(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh';
    } catch {
      return 'Asia/Ho_Chi_Minh';
    }
  });
  const [pin, setPin] = useState('');
  const [pinHint, setPinHint] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [maxViews, setMaxViews] = useState<string>('');
  const [attachmentImageUrl, setAttachmentImageUrl] = useState('');
  const [attachmentAudioUrl, setAttachmentAudioUrl] = useState('');
  const [attachmentVideoUrl, setAttachmentVideoUrl] = useState('');
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Step 4: ROAR Greeting AI
  const [aiRelationship, setAiRelationship] = useState<GreetingRelationship>('friend');
  const [aiStyle, setAiStyle] = useState<GreetingStyle>('roar_brand');
  const [aiLength, setAiLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSource, setAiSource] = useState<string>('');
  const [aiNotice, setAiNotice] = useState<string>('');
  const [aiOptions, setAiOptions] = useState<AiOption[]>([]);

  // Step 5: Coffee & Gift Mode + Live Voucher Engine Validator
  const [giftMode, setGiftMode] = useState<GiftMode>('coffee_suggestion');
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [selectedVoucherCode, setSelectedVoucherCode] = useState<string>('');
  const [customVoucherInput, setCustomVoucherInput] = useState<string>('');
  const [validatingVoucher, setValidatingVoucher] = useState(false);
  const [customVoucherFeedback, setCustomVoucherFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [productQuery, setProductQuery] = useState('');
  const [productMethodFilter, setProductMethodFilter] = useState<'all' | 'phin' | 'espresso' | 'drip' | 'instant' | 'nuts'>('all');

  // Step 6: Created Card + Share / QR / Export + Basic Referral
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [createdGiftId, setCreatedGiftId] = useState('');
  const [createdSharePath, setCreatedSharePath] = useState('');
  const [createdShareUrl, setCreatedShareUrl] = useState('');
  const [qrPngUrl, setQrPngUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedLinkWithPin, setCopiedLinkWithPin] = useState(false);
  const [exportRatio, setExportRatio] = useState<ShareAspectRatio>('1:1');
  const [exportingImg, setExportingImg] = useState(false);
  const [referralCodeInput, setReferralCodeInput] = useState<string>(() => (searchParams.get('ref') || '').trim().toUpperCase());

  const parentGiftId = searchParams.get('thankYouFor') || '';
  const campaignId = searchParams.get('campaign') || '';

  // Load CMS Gift Config & Live Products
  useEffect(() => {
    let active = true;
    apiFetch('/api/gift/config')
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.occasions) && data.occasions.length) setOccasions(data.occasions);
        if (Array.isArray(data.templates) && data.templates.length) setTemplates(data.templates);
        if (Array.isArray(data.waxSeals) && data.waxSeals.length) setWaxSeals(data.waxSeals);
        if (Array.isArray(data.activeVouchers)) setActiveVouchers(data.activeVouchers);
        if (data.featureFlags) setFeatureFlags({ ...DEFAULT_GIFT_FEATURE_FLAGS, ...data.featureFlags });
        setAiConfigured(Boolean(data.aiConfigured));
      })
      .catch(() => {});

    fetchProductsWithFallback()
      .then((list) => {
        if (!active) return;
        const retail = list.filter((p) => p.status !== 'draft' && p.category !== 'green_bean' && !p.slug.startsWith('gift-voucher-'));
        setProducts(retail);
      })
      .catch(() => {});

    apiFetch('/api/gift/cards/studio/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName: 'gift_studio_viewed' }),
    }).catch(() => {});

    return () => {
      active = false;
    };
  }, [apiFetch]);

  useEffect(() => {
    if (user?.fullName && !senderName) setSenderName(user.fullName);
  }, [user?.fullName, senderName]);

  // Apply URL prefill (e.g. Thank-you card or Personality selection)
  useEffect(() => {
    if (parentGiftId) {
      setOccasionCode('thank_you');
      setTemplateCode('forest_green');
      setSealCode('coffee_bean');
      if (!cardTitle) setCardTitle(t('Một tách cà phê thay lời cảm ơn', 'A Cup of Gratitude'));
    }
    const pParam = searchParams.get('personality');
    if (pParam) {
      const p = getPersonalityById(pParam);
      if (p) {
        setPersonalityId(p.id);
        setTemplateCode(p.template_code);
        setSealCode(p.seal_code);
        setSealFinish(p.default_finish);
      }
    }
  }, [parentGiftId, searchParams]);

  const activeTemplate = useMemo(() => getTemplateByCode(templateCode, templates), [templateCode, templates]);
  const activePersonality = useMemo(() => getPersonalityById(personalityId), [personalityId]);
  const activeOccasion = useMemo(() => getOccasionByCode(occasionCode, occasions), [occasionCode, occasions]);

  const filteredOccasions = useMemo(
    () => (occasionFilter === 'all' ? occasions : occasions.filter((o) => o.group === occasionFilter)),
    [occasions, occasionFilter]
  );

  const filteredTemplates = useMemo(
    () => (templateCategory === 'all' ? templates : templates.filter((tpl) => tpl.category === templateCategory)),
    [templates, templateCategory]
  );

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        if (productMethodFilter === 'phin') return p.category === 'roasted' || p.slug.includes('phin') || p.slug.includes('lion');
        if (productMethodFilter === 'espresso') return p.category === 'roasted_beans' || p.slug.includes('espresso') || p.slug.includes('arabica');
        if (productMethodFilter === 'drip') return p.category === 'drip_bag';
        if (productMethodFilter === 'instant') return p.category === 'instant';
        if (productMethodFilter === 'nuts') return p.category === 'nuts_snacks_cacao';
        return true;
      })
      .filter((p) => {
        if (!productQuery.trim()) return true;
        const q = productQuery.toLowerCase();
        return (
          p.name_vi.toLowerCase().includes(q) ||
          p.name_en.toLowerCase().includes(q) ||
          (p.subtitle_vi || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [products, productMethodFilter, productQuery]);

  const handleSelectOccasion = (occ: GiftOccasionItem) => {
    setOccasionCode(occ.code);
    if (!personalityId) {
      setTemplateCode(occ.default_template_code);
      setSealCode(occ.default_seal_code);
    }
  };

  const handleSelectPersonality = (pid: string) => {
    if (personalityId === pid) {
      setPersonalityId('');
      return;
    }
    const p = getPersonalityById(pid);
    if (!p) return;
    setPersonalityId(p.id);
    setTemplateCode(p.template_code);
    setSealCode(p.seal_code);
    setSealFinish(p.default_finish);
    if (!message.trim()) {
      setMessage(lang === 'en' ? p.sample_greeting_en : p.sample_greeting_vi);
    }
    // Auto-suggest matching live CMS products based on personality flavor keywords
    if (products.length > 0 && selectedSlugs.length === 0) {
      const matched = products.filter((prod) =>
        p.recommended_keywords.some((kw) => prod.slug.toLowerCase().includes(kw) || prod.name_vi.toLowerCase().includes(kw))
      );
      if (matched.length > 0) setSelectedSlugs(matched.slice(0, 2).map((m) => m.slug));
    }
  };

  const handlePhotoUpload = async (file: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxSide: 960, maxDataUrlChars: 650_000 });
      setAttachmentImageUrl(dataUrl);
      showToast(t('Đã đính kèm ảnh vào thiệp!', 'Photo attached to your card!'));
    } catch (err: any) {
      showToast(err?.message || t('Không thể tải ảnh này, hãy chọn ảnh JPG/PNG/WebP nhỏ hơn.', 'Could not process image.'));
    }
  };

  const handleToggleVoiceRecord = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      showToast(t('Trình duyệt không hỗ trợ ghi âm trực tiếp.', 'Voice recording is not supported in this browser.'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: BlobPart[] = [];
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string' && reader.result.length <= 2_200_000) {
            setAttachmentAudioUrl(reader.result);
            showToast(t('Đã lưu lời chúc ghi âm!', 'Voice greeting attached!'));
          } else {
            showToast(t('Đoạn ghi âm hơi dài, vui lòng ghi ngắn dưới 25 giây.', 'Recording too long — keep it under 25 seconds.'));
          }
        };
        reader.readAsDataURL(blob);
      };
      mr.start();
      setRecording(true);
      window.setTimeout(() => {
        if (mr.state === 'recording') {
          mr.stop();
          setRecording(false);
        }
      }, 22000);
    } catch {
      showToast(t('Không thể truy cập micro. Hãy cấp quyền micro nếu muốn ghi âm.', 'Microphone permission denied.'));
    }
  };

  const handleGenerateAi = async (
    action:
      | 'generate'
      | 'rewrite'
      | 'shorter'
      | 'emotional'
      | 'formal'
      | 'humorous'
      | 'translate_en'
      | 'bilingual'
      | 'personality' = 'generate'
  ) => {
    setAiLoading(true);
    setAiNotice('');
    try {
      const res = await apiFetch('/api/gift/ai-greetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          occasionCode,
          occasionLabel:
            occasionCode === 'custom' && customOccasion.trim()
              ? customOccasion.trim()
              : lang === 'en'
                ? activeOccasion.name_en
                : activeOccasion.name_vi,
          relationship: aiRelationship,
          style: aiStyle,
          length: aiLength,
          language,
          personalityId: personalityId || undefined,
          recipientName: recipientName.trim().split(' ')[0] || '',
          senderName: senderName.trim().split(' ')[0] || '',
          existingDraft: message.trim(),
          action,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiNotice(data?.error || t('Không thể tạo gợi ý lúc này.', 'Unable to generate greetings right now.'));
        return;
      }
      setAiOptions(Array.isArray(data.options) ? data.options : []);
      setAiSource(String(data.source || ''));
      if (data.noticeVi || data.noticeEn) {
        setAiNotice(lang === 'en' ? data.noticeEn : data.noticeVi);
      }
    } catch {
      setAiNotice(t('Kết nối tạm gián đoạn. Vui lòng thử lại.', 'Connection interrupted. Please try again.'));
    } finally {
      setAiLoading(false);
    }
  };

  const toggleProductSlug = (slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 2) return [prev[1], slug];
      return [...prev, slug];
    });
  };

  const formatLocalDateTimeInput = (date: Date): string => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  const applySchedulePreset = (preset: '1h' | 'tomorrow8' | 'weekend' | 'clear') => {
    if (preset === 'clear') {
      setOpenAt('');
      return;
    }
    const now = new Date();
    if (preset === '1h') {
      now.setHours(now.getHours() + 1, now.getMinutes(), 0, 0);
    } else if (preset === 'tomorrow8') {
      now.setDate(now.getDate() + 1);
      now.setHours(8, 0, 0, 0);
    } else if (preset === 'weekend') {
      const daysUntilSat = (6 - now.getDay() + 7) % 7 || 7;
      now.setDate(now.getDate() + daysUntilSat);
      now.setHours(9, 0, 0, 0);
    }
    setOpenAt(formatLocalDateTimeInput(now));
  };

  const handleValidateCustomVoucher = async () => {
    const code = customVoucherInput.trim().toUpperCase();
    if (!code) return;
    setValidatingVoucher(true);
    setCustomVoucherFeedback(null);
    try {
      const res = await apiFetch('/api/gift/vouchers/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data?.voucher) {
        setSelectedVoucherCode(data.voucher.code);
        setCustomVoucherFeedback({
          ok: true,
          msg: t(
            `Hợp lệ! Đã gắn mã ${data.voucher.code} (${data.voucher.titleVi}).`,
            `Verified! Attached ${data.voucher.code} (${data.voucher.titleEn}).`
          ),
        });
      } else {
        setCustomVoucherFeedback({
          ok: false,
          msg: data?.error || t('Mã ưu đãi không hợp lệ hoặc đã hết hạn.', 'Voucher is invalid or expired.'),
        });
      }
    } catch {
      setCustomVoucherFeedback({
        ok: false,
        msg: t('Không thể kiểm tra mã lúc này.', 'Unable to validate code right now.'),
      });
    } finally {
      setValidatingVoucher(false);
    }
  };

  const handleSealAndCreate = async () => {
    setSubmitError('');
    const cleanRecipient = recipientName.trim();
    const cleanMessage = message.trim();
    if (!cleanRecipient) {
      setSubmitError(
        studioMode === 'quick'
          ? t('Vui lòng nhập tên người nhận trước khi gửi thiệp.', 'Please enter the recipient name before sealing.')
          : t('Vui lòng nhập tên người nhận ở Bước 3 trước khi đóng dấu sáp.', 'Please enter the recipient name in Step 3 before sealing.')
      );
      if (studioMode === 'full') setStep(3);
      return;
    }
    if (cleanMessage.length < 4) {
      setSubmitError(t('Vui lòng nhập lời chúc (tối thiểu 4 ký tự).', 'Please write a greeting message (at least 4 characters).'));
      if (studioMode === 'full') setStep(3);
      return;
    }
    if (pin.trim() && !/^[0-9]{4,8}$/.test(pin.trim())) {
      setSubmitError(t('Mã PIN cần từ 4 đến 8 chữ số (chỉ nhập số 0–9).', 'PIN must be 4 to 8 numeric digits.'));
      if (studioMode === 'full') setStep(3);
      return;
    }

    setSubmitting(true);
    try {
      const parsedMaxViews = maxViews ? Number(maxViews) : null;
      const payload = {
        senderName: senderName.trim() || user?.fullName || t('Người bạn từ ROAR COFFEE', 'Your ROAR COFFEE Friend'),
        senderIdentityMode,
        senderHint: senderIdentityMode !== 'visible' ? senderHint.trim() : '',
        recipientName: cleanRecipient,
        occasionCode,
        customOccasion: customOccasion.trim(),
        templateCode,
        personalityId: personalityId || null,
        sealCode,
        sealFinish,
        sealMonogram: sealMonogram.trim(),
        sealEffect3d,
        cardTitle: cardTitle.trim() || (lang === 'en' ? activeOccasion.name_en : activeOccasion.name_vi),
        message: cleanMessage,
        signature: signature.trim() || t('Thân mến,', 'Warmly,'),
        secretMessage: secretMessage.trim(),
        language,
        openAt: openAt ? new Date(openAt).toISOString() : null,
        timezone,
        pin: pin.trim(),
        pinHint: pin.trim() ? pinHint.trim() : '',
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        maxViews: parsedMaxViews && parsedMaxViews > 0 ? parsedMaxViews : null,
        referralCode: referralCodeInput.trim().toUpperCase() || null,
        attachmentImageUrl,
        attachmentAudioUrl,
        attachmentVideoUrl: attachmentVideoUrl.trim(),
        audioMood: activeTemplate.audio_mood,
        giftMode,
        voucherCode: giftMode === 'promo_voucher' ? selectedVoucherCode : '',
        productSlugs: giftMode === 'coffee_suggestion' || giftMode === 'promo_voucher' ? selectedSlugs : [],
        parentGiftId: parentGiftId || null,
        campaignId: campaignId || null,
      };

      const res = await apiFetch('/api/gift/cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data?.giftId) {
        setSubmitError(data?.error || t('Không thể tạo thiệp lúc này, vui lòng kiểm tra lại thông tin.', 'Could not seal card right now.'));
        return;
      }

      playGiftUnsealChime(activeTemplate.audio_mood);
      const id = String(data.giftId);
      setCreatedGiftId(id);

      // Attach compact ?g= fallback ONLY when card has no privacy locks (no PIN, no schedule, no expiry, no maxViews, visible sender)
      let sharePath = `/gift/${encodeURIComponent(id)}`;
      if (!pin.trim() && !openAt && !expiresAt && !parsedMaxViews && senderIdentityMode === 'visible') {
        const compact = encodeGiftQueryPayload({
          giftToken: id,
          senderName: payload.senderName,
          recipientName: payload.recipientName,
          message: payload.message,
          cardTheme: activeTemplate.legacy_theme,
          voucherCode: payload.voucherCode,
          giftSummaryVi: payload.cardTitle,
          giftSummaryEn: payload.cardTitle,
          productSlugs: payload.productSlugs,
          audioMood: payload.audioMood,
          openedCount: 0,
        });
        if (compact) sharePath = `/gift/${encodeURIComponent(id)}?g=${encodeURIComponent(compact)}`;
      }
      const fullUrl = `${window.location.origin}${localePath(sharePath)}`;
      setCreatedSharePath(sharePath);
      setCreatedShareUrl(fullUrl);
      generateGiftQrDataUrl(fullUrl, 320).then(setQrPngUrl).catch(() => {});
      showToast(t('Đã đóng dấu sáp vàng thành công! Link & mã QR đã sẵn sàng.', 'Wax seal stamped! Your share link & QR code are ready.'));
    } catch {
      setSubmitError(t('Lỗi kết nối khi đóng dấu sáp. Vui lòng thử lại.', 'Connection error while sealing card.'));
    } finally {
      setSubmitting(false);
    }
  };

  const trackShareClick = (channel: string) => {
    if (!createdGiftId) return;
    apiFetch(`/api/gift/cards/${encodeURIComponent(createdGiftId)}/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName: 'gift_share_clicked', channel }),
    }).catch(() => {});
  };

  const handleCopyShareLink = () => {
    if (!createdShareUrl) return;
    navigator.clipboard?.writeText(createdShareUrl).catch(() => {});
    setCopiedLink(true);
    trackShareClick('copy_link');
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleCopyShareLinkWithPin = () => {
    if (!createdShareUrl) return;
    const cleanPin = pin.trim();
    const text = cleanPin
      ? t(
          `Mình vừa gửi bạn một tấm thiệp riêng tư từ ROAR COFFEE:\n${createdShareUrl}\nMã PIN mở thiệp: ${cleanPin}${pinHint.trim() ? ` (Gợi ý: ${pinHint.trim()})` : ''}`,
          `I sent you a private ROAR COFFEE card:\n${createdShareUrl}\nUnlock PIN: ${cleanPin}${pinHint.trim() ? ` (Hint: ${pinHint.trim()})` : ''}`
        )
      : createdShareUrl;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedLinkWithPin(true);
    trackShareClick('copy_link_pin');
    showToast(t('Đã sao chép Link thiệp kèm Mã PIN!', 'Copied gift link with PIN!'));
    setTimeout(() => setCopiedLinkWithPin(false), 2000);
  };

  const handleNativeShare = async () => {
    if (!createdShareUrl) return;
    trackShareClick('web_share');
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('Bạn nhận được thiệp sáp vàng ROAR COFFEE', 'A Wax-Sealed Note from ROAR COFFEE'),
          text: t(
            `${senderName || 'Bạn của bạn'} vừa gửi tặng bạn một tấm thiệp sáp vàng ROAR COFFEE. Chạm để mở thiệp!`,
            `${senderName || 'Your friend'} sent you a wax-sealed ROAR COFFEE card. Tap to unseal!`
          ),
          url: createdShareUrl,
        });
        return;
      } catch {
        // fallback copy
      }
    }
    handleCopyShareLink();
  };

  const handleDownloadCard = async (mode: 'og_safe' | 'keepsake', format: 'png' | 'jpeg') => {
    setExportingImg(true);
    try {
      const dataUrl = await renderGiftCardImage({
        mode,
        ratio: exportRatio,
        format,
        template: activeTemplate,
        occasionCode,
        personalityId,
        sealFinish,
        senderName: senderIdentityMode === 'anonymous' ? t('Người gửi ẩn danh', 'Secret Admirer') : senderName || 'ROAR COFFEE',
        recipientName: recipientName || t('Người bạn trân quý', 'Dear Friend'),
        cardTitle: cardTitle || (lang === 'en' ? activeOccasion.name_en : activeOccasion.name_vi),
        message: message || t('Trao hương vị. Gửi tâm ý.', 'Give Coffee. Share Meaning.'),
        signature,
        shareUrl: createdShareUrl || undefined,
        lang,
      });
      if (dataUrl) {
        triggerFileDownload(dataUrl, `roar-gift-${mode}-${exportRatio.replace(':', 'x')}.${format}`);
      }
    } finally {
      setExportingImg(false);
    }
  };

  const handleDownloadQr = async (type: 'png' | 'svg') => {
    if (!createdShareUrl) return;
    apiFetch(`/api/gift/cards/${encodeURIComponent(createdGiftId)}/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName: 'gift_qr_downloaded', meta: { type } }),
    }).catch(() => {});
    if (type === 'svg') {
      const svg = await generateGiftQrSvg(createdShareUrl);
      downloadSvgString(svg, `roar-gift-qr-${createdGiftId}.svg`);
    } else {
      const png = qrPngUrl || (await generateGiftQrDataUrl(createdShareUrl, 512));
      triggerFileDownload(png, `roar-gift-qr-${createdGiftId}.png`);
    }
  };

  const handlePrintCard = () => {
    window.print();
  };

  const stepLabels = [
    { num: 1 as const, vi: '1. Dịp gửi', en: '1. Occasion' },
    { num: 2 as const, vi: '2. Thiết kế & Sáp', en: '2. Design & Seal' },
    { num: 3 as const, vi: '3. Lời chúc', en: '3. Message' },
    { num: 4 as const, vi: '4. ROAR AI', en: '4. Greeting AI' },
    { num: 5 as const, vi: '5. Cà phê & Quà', en: '5. Coffee & Gift' },
    { num: 6 as const, vi: '6. Đóng dấu & Gửi', en: '6. Seal & Share' },
  ];

  const encodedShareText = encodeURIComponent(
    t(
      `Mình vừa gửi tặng bạn một tấm thiệp sáp vàng ROAR COFFEE. Chạm để mở nhé!`,
      `I just sealed a ROAR COFFEE greeting card for you. Tap to unseal!`
    )
  );
  const encodedShareUrl = encodeURIComponent(createdShareUrl);

  const QUICK_MESSAGE_PRESETS = [
    {
      label: t('🎂 Sinh nhật', '🎂 Birthday'),
      occasion: 'birthday',
      title: t('Chúc Mừng Sinh Nhật!', 'Happy Birthday!'),
      text: t(
        'Chúc bạn tuổi mới thật nhiều sức khỏe, niềm vui và những buổi sáng tràn đầy năng lượng cùng hương cà phê thơm ngon!',
        'Wishing you a joyful year ahead filled with warm mornings, good health, and great coffee!'
      ),
    },
    {
      label: t('🙏 Cảm ơn', '🙏 Thank You'),
      occasion: 'thank_you',
      title: t('Gửi Lời Cảm Ơn Chân Thành', 'A Heartfelt Thank You'),
      text: t(
        'Cảm ơn bạn đã luôn đồng hành và hỗ trợ mình thời gian qua. Chúc bạn mỗi ngày đều nhẹ nhàng và nhiều niềm vui!',
        'Thank you so much for your kindness and support. Wishing you bright days ahead!'
      ),
    },
    {
      label: t('☕ Ngày mới', '☕ Good Morning'),
      occasion: 'just_because',
      title: t('Chúc Ngày Mới Đầy Cảm Hứng', 'Have an Inspiring Day'),
      text: t(
        'Gửi bạn một chút năng lượng tích cực cho ngày hôm nay. Dù bận rộn đến đâu cũng nhớ dành vài phút thư thả bên tách cà phê nhé!',
        'Sending warm energy your way today. Take a quiet moment to breathe and enjoy a great cup of coffee!'
      ),
    },
    {
      label: t('💛 Người thương', '💛 Love & Warmth'),
      occasion: 'love',
      title: t('Gửi Người Đặc Biệt', 'For Someone Special'),
      text: t(
        'Cảm ơn vì đã luôn ở bên cạnh và làm những ngày bình thường trở nên thật đáng nhớ. Mong mọi điều dịu dàng nhất luôn đến với bạn!',
        'Thank you for making ordinary days extraordinary. Wishing you all the warmth and joy today!'
      ),
    },
    {
      label: t('🤝 Đối tác', '🤝 Partner'),
      occasion: 'corporate_partner',
      title: t('Trân Trọng Tri Ân', 'With Sincere Appreciation'),
      text: t(
        'Trân trọng cảm ơn Quý đối tác đã tin tưởng và đồng hành. Kính chúc Quý vị sức khỏe, thịnh vượng và hợp tác bền vững!',
        'Thank you for your valued partnership. Wishing you continued success and prosperity!'
      ),
    },
  ];

  const QUICK_THEMES = [
    { code: 'black_gold', label: t('Đen Vàng Luxury', 'Black & Gold'), swatch: 'from-[#181612] to-[#2C2415] border-[#C6A667]' },
    { code: 'forest_green', label: t('Xanh Rừng ROAR', 'ROAR Forest'), swatch: 'from-[#063A22] to-[#0E5634] border-[#C6A667]' },
    { code: 'natural_cream', label: t('Kem Tinh Tế', 'Warm Cream'), swatch: 'from-[#FAF6EE] to-[#EFE6D4] border-[#B69454]' },
    { code: 'tet_crimson', label: t('Đỏ Lễ Hội', 'Festive Crimson'), swatch: 'from-[#6B1218] to-[#911C24] border-[#E6C987]' },
  ];

  return (
    <div className="space-y-4">
      {/* Mode Switcher + Studio Stepper Bar */}
      <div className="bg-white dark:bg-[#121C17] border border-[#202020]/10 dark:border-white/10 rounded-xl p-2.5 sm:p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
            <span className="font-bold text-[#00552B] dark:text-[#C6A667]">ROAR WAX-SEAL STUDIO</span>
            <span aria-hidden="true">·</span>
            <span>
              {studioMode === 'quick'
                ? t('Phiên bản Gửi Nhanh 15 giây · Đơn giản & tinh tế', '15-second Quick Card · Simple & instant')
                : t('Phiên bản Đầy Đủ 6 bước · AI, Đa phương tiện & Quà tặng', 'Full 6-Step Studio · AI, Media & Gifting')}
            </span>
          </div>
          <div className="inline-flex rounded-lg bg-[#F4F0E8] dark:bg-[#0B120F] p-1 border border-[#202020]/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setStudioMode('quick')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                studioMode === 'quick'
                  ? 'bg-[#00552B] text-white shadow-xs'
                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-[#E6C987]" />
              <span>{t('Gửi Nhanh (Đơn Giản)', 'Quick Simple')}</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('full')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                studioMode === 'full'
                  ? 'bg-[#00552B] text-white shadow-xs'
                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5 text-[#E6C987]" />
              <span>{t('Studio Đầy Đủ (6 Bước)', 'Full Studio (6 Steps)')}</span>
            </button>
          </div>
        </div>

        {parentGiftId && (
          <p className="text-[11px] font-medium text-[#00552B] dark:text-[#C6A667]">
            {t('Đang viết thiệp cảm ơn tiếp nối', 'Composing a Thank-You reply card')}
          </p>
        )}

        {studioMode === 'full' && (
          <div className="grid grid-cols-3 lg:grid-cols-6 gap-1.5 pt-2 border-t border-[#202020]/8 dark:border-white/8">
            {stepLabels.map((s) => {
              const active = step === s.num;
              const completed = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setStep(s.num)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-left transition-colors cursor-pointer whitespace-nowrap truncate ${
                    active
                      ? 'bg-[#00552B] text-white'
                      : completed
                        ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#E5C67E]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#202020] dark:hover:text-white'
                  }`}
                >
                  {t(s.vi, s.en)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main 2-Column Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT: Quick Simple Composer OR Full 6-Step Controls (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-[#121C17] border border-[#202020]/10 dark:border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
          {studioMode === 'quick' ? (
            <div className="space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#C6A667]" />
                  {t('Gửi Thiệp Sáp Vàng Nhanh (1 Bước Đơn Giản)', 'Quick Wax-Seal Card (1 Simple Step)')}
                </h2>
                <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                  {t(
                    'Nhập tên & lời nhắn để tạo ngay phong thư sáp vàng gửi qua Zalo, Messenger hoặc mã QR — không cần qua nhiều bước cấu hình.',
                    'Enter names and your message to create a wax-sealed greeting link & QR in seconds.'
                  )}
                </p>
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
                  {submitError}
                </div>
              )}

              {!createdGiftId ? (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">
                        {t('Gửi đến (Tên người nhận) *', 'Recipient Name *')}
                      </span>
                      <input
                        type="text"
                        maxLength={80}
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder={t('VD: Minh Anh, Chị Lan...', 'e.g. Alex, Linh...')}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">{t('Từ (Tên người gửi)', 'From (Your Name)')}</span>
                      <input
                        type="text"
                        maxLength={80}
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder={user?.fullName || t('Tên của bạn...', 'Your name...')}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
                      />
                    </label>
                  </div>

                  {/* 1-tap quick greeting chips */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold opacity-70">
                      {t('Chọn nhanh mẫu lời chúc 1 chạm:', '1-Tap Quick Messages:')}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_MESSAGE_PRESETS.map((preset) => (
                        <button
                          key={preset.occasion}
                          type="button"
                          onClick={() => {
                            setOccasionCode(preset.occasion);
                            setCardTitle(preset.title);
                            setMessage(preset.text);
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 hover:border-[#00552B] dark:hover:border-[#C6A667] cursor-pointer transition-colors"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{t('Thông điệp / Lời chúc *', 'Your Message *')}</span>
                      <span className="text-[11px] opacity-55">{message.length}/1200</span>
                    </div>
                    <textarea
                      rows={4}
                      maxLength={1200}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={t(
                        'Viết vài dòng ngắn gọn gửi đến người nhận...',
                        'Write a short, heartfelt message...'
                      )}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm leading-relaxed"
                    />
                  </label>

                  {/* 4 Quick Card Styles */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold block">{t('Phong cách thiệp', 'Card Style')}</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {QUICK_THEMES.map((qt) => {
                        const active = templateCode === qt.code;
                        return (
                          <button
                            key={qt.code}
                            type="button"
                            onClick={() => setTemplateCode(qt.code)}
                            className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                              active
                                ? 'border-[#00552B] dark:border-[#C6A667] ring-2 ring-[#00552B]/20 dark:ring-[#C6A667]/25 bg-[#00552B]/5 dark:bg-[#C6A667]/10'
                                : 'border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]/40'
                            }`}
                          >
                            <div className={`h-6 w-full rounded-md bg-gradient-to-r border mb-1.5 ${qt.swatch}`} />
                            <p className="text-[11px] font-bold truncate">{qt.label}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional PIN Lock in Quick Mode */}
                  <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 space-y-2">
                    <p className="text-xs font-semibold flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      <span>{t('Đặt mã PIN riêng tư (Tùy chọn)', 'Optional Private PIN Lock')}</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="relative">
                        <input
                          type={showPinInput ? 'text' : 'password'}
                          inputMode="numeric"
                          maxLength={8}
                          value={pin}
                          onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
                          placeholder={t('Nhập 4–8 số (để trống = không khóa)', '4–8 digits (blank = open link)')}
                          className="w-full pl-3 pr-9 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPinInput((v) => !v)}
                          aria-label={showPinInput ? t('Ẩn PIN', 'Hide PIN') : t('Hiện PIN', 'Show PIN')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 p-1 cursor-pointer"
                        >
                          {showPinInput ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <input
                        type="text"
                        maxLength={100}
                        disabled={!pin}
                        value={pinHint}
                        onChange={(e) => setPinHint(e.target.value)}
                        placeholder={t('Gợi ý PIN (VD: Ngày sinh DDMM)', 'PIN Hint (e.g. Birthday DDMM)')}
                        className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs disabled:opacity-45"
                      />
                    </div>
                    {pin.length > 0 && pin.length < 4 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                        {t(`Mã PIN cần đủ 4–8 chữ số (hiện tại ${pin.length}/4 số).`, `PIN needs 4–8 digits (${pin.length}/4).`)}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSealAndCreate}
                      className="flex-1 min-w-[220px] py-3.5 px-5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      <Gift className="w-4 h-4 text-[#E6C987]" />
                      <span>
                        {submitting
                          ? t('Đang niêm phong dấu sáp...', 'Sealing Envelope...')
                          : t('Niêm Phong & Tạo Link Gửi Ngay', 'Seal & Create Share Link Now')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStudioMode('full');
                        setStep(2);
                      }}
                      className="px-3.5 py-3.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:border-[#00552B] dark:hover:border-[#C6A667] cursor-pointer"
                    >
                      {t('Tùy biến nâng cao →', 'Advanced Options →')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#00552B]/10 dark:bg-[#00552B]/25 border border-[#00552B]/30 dark:border-[#C6A667]/40 space-y-3">
                    <p className="text-sm font-bold text-[#00552B] dark:text-[#E5C67E]">
                      {t('Đã niêm phong thiệp nhanh! Sẵn sàng gửi ngay.', 'Quick card sealed! Ready to share.')}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4 items-center">
                      {qrPngUrl && (
                        <div className="bg-[#FBF8F1] p-2 rounded-xl border border-[#C6A667]/40 shrink-0">
                          <img src={qrPngUrl} alt="ROAR Gift QR Code" className="w-28 h-28" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0 space-y-2.5 w-full">
                        <p className="text-[11px] font-mono break-all bg-white dark:bg-[#0E1512] p-2.5 rounded-lg border border-[#202020]/10 dark:border-white/10">
                          {createdShareUrl}
                        </p>
                        {pin.trim() && (
                          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#C6A667]/15 border border-[#C6A667]/45 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Lock className="w-3.5 h-3.5 text-[#00552B] dark:text-[#E6C987]" />
                              {t('Mã PIN mở thiệp:', 'Card PIN:')}{' '}
                              <strong className="font-mono tracking-widest">
                                {showPinInput ? pin.trim() : '•'.repeat(pin.trim().length)}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowPinInput((v) => !v)}
                              className="text-[11px] underline opacity-80 hover:opacity-100 cursor-pointer"
                            >
                              {showPinInput ? t('Ẩn', 'Hide') : t('Hiện PIN', 'Show PIN')}
                            </button>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleCopyShareLink}
                            className="px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedLink ? t('Đã sao chép', 'Copied') : t('Sao chép link', 'Copy Link')}</span>
                          </button>
                          {pin.trim() && (
                            <button
                              type="button"
                              onClick={handleCopyShareLinkWithPin}
                              className="px-3.5 py-2 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {copiedLinkWithPin ? <Check className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                              <span>{copiedLinkWithPin ? t('Đã chép Link + PIN', 'Copied!') : t('Chép Link + Mã PIN', 'Copy Link + PIN')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => navigate(localePath(createdSharePath || `/gift/${encodeURIComponent(createdGiftId)}`))}
                            className="px-3.5 py-2 rounded-lg border border-[#202020]/20 dark:border-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t('Mở phong thư xem thử →', 'Preview Envelope →')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCreatedGiftId('');
                      setCreatedSharePath('');
                      setCreatedShareUrl('');
                      setQrPngUrl('');
                    }}
                    className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                  >
                    + {t('Tạo nhanh tấm thiệp khác', 'Create another quick card')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* STEP 1: OCCASION */}
              {step === 1 && (
            <div className="space-y-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Bước 1: Chọn dịp gửi thiệp', 'Step 1: Choose an Occasion')}
                </h2>
                <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                  {t('23 dịp lễ, cột mốc & lời nhắn thường nhật đồng bộ trực tiếp từ ROAR CMS.', '23 curated occasions managed live from ROAR CMS.')}
                </p>
              </div>

              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['all', 'Tất cả (23)', 'All (23)'],
                    ['celebration', 'Kỷ niệm', 'Celebration'],
                    ['holiday', 'Ngày lễ', 'Holidays'],
                    ['milestone', 'Cột mốc', 'Milestones'],
                    ['emotion', 'Cảm xúc', 'Heartfelt'],
                    ['business', 'Doanh nghiệp', 'Business'],
                    ['everyday', 'Thường nhật', 'Everyday'],
                  ] as const
                ).map(([g, vi, en]) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setOccasionFilter(g)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                      occasionFilter === g
                        ? 'bg-[#00552B] text-white'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:bg-[#00552B]/10'
                    }`}
                  >
                    {t(vi, en)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {filteredOccasions.map((occ) => {
                  const selected = occasionCode === occ.code;
                  return (
                    <button
                      key={occ.code}
                      type="button"
                      onClick={() => handleSelectOccasion(occ)}
                      className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/8 dark:bg-[#C6A667]/12 text-[#00552B] dark:text-[#E6CC93]'
                          : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40 text-[#202020] dark:text-[#F1EFEA]'
                      }`}
                    >
                      <p className="text-xs font-semibold leading-tight truncate">{lang === 'en' ? occ.name_en : occ.name_vi}</p>
                      <p className="text-[10px] opacity-60 mt-0.5 truncate">{lang === 'en' ? occ.name_vi : occ.name_en}</p>
                    </button>
                  );
                })}
              </div>

              {occasionCode === 'custom' && (
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Nhập tên dịp tùy chỉnh của bạn', 'Enter your custom occasion')}
                  </span>
                  <input
                    type="text"
                    value={customOccasion}
                    onChange={(e) => setCustomOccasion(e.target.value)}
                    placeholder={t('VD: Kỷ niệm 5 năm thành lập nhóm...', 'e.g. 5th Team Anniversary...')}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                  />
                </label>
              )}
            </div>
          )}

          {/* STEP 2: DESIGN, 8 PERSONALITIES & WAX SEAL */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Bước 2: Chọn thiết kế thiệp, 8 Cá tính & Dấu sáp', 'Step 2: Card Design, 8 Personalities & Wax Seal')}
                </h2>
                <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                  {t('Chọn linh vật ROAR hoặc mẫu thiệp cao cấp theo dịp tặng.', 'Choose Their ROAR Personality or select a signature luxury template.')}
                </p>
              </div>

              {/* ROAR 8 Personalities Selector (Includes P08 THE DRAGON) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                    {t('ROAR 8 Cá Tính (P01–P08 · Bao gồm Rồng Việt Nam)', 'ROAR 8 Personalities (P01–P08 · Including THE DRAGON)')}
                  </span>
                  {personalityId && (
                    <button
                      type="button"
                      onClick={() => setPersonalityId('')}
                      className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 hover:underline cursor-pointer"
                    >
                      {t('Bỏ chọn cá tính', 'Clear personality')}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ROAR_8_PERSONALITIES.map((p) => {
                    const active = personalityId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPersonality(p.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                          active
                            ? 'border-[#C6A667] bg-[#0E1512] text-[#FBF7EE]'
                            : 'border-[#202020]/10 dark:border-white/10 hover:border-[#C6A667]/60 bg-[#F8F5EF] dark:bg-[#0E1512]/70'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-black/30">
                          <MediaImage imageKey={p.image_key} alt={p.title_en} className="w-full h-full object-cover scale-110" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{lang === 'en' ? p.name_en : p.name_vi}</p>
                          <p className="text-[10px] opacity-65 truncate">{p.id} · {p.title_en}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Card Templates */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Mẫu thiết kế thiệp', 'Card Templates')}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        ['all', 'Tất cả', 'All'],
                        ['classic', 'Kinh điển', 'Classic'],
                        ['luxury', 'Cao cấp', 'Luxury'],
                        ['seasonal', 'Lễ hội', 'Seasonal'],
                        ['personality', '8 Cá tính', '8 Personalities'],
                      ] as const
                    ).map(([cat, vi, en]) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTemplateCategory(cat)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                          templateCategory === cat
                            ? 'bg-[#00552B] text-white'
                            : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70'
                        }`}
                      >
                        {t(vi, en)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                  {filteredTemplates.map((tpl) => {
                    const active = templateCode === tpl.code;
                    return (
                      <button
                        key={tpl.code}
                        type="button"
                        onClick={() => {
                          setTemplateCode(tpl.code);
                          setSealCode(tpl.default_seal_code);
                          setSealFinish(tpl.default_seal_finish);
                          if (tpl.personality_id) setPersonalityId(tpl.personality_id);
                        }}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                          active ? 'border-[#C6A667] ring-1 ring-[#C6A667]' : 'border-[#202020]/10 dark:border-white/10 hover:border-[#C6A667]/50'
                        }`}
                      >
                        <div
                          className="h-12 rounded-lg mb-2 border flex items-center justify-between px-2.5"
                          style={{ background: tpl.bg_css, borderColor: tpl.border_color, color: tpl.accent_color }}
                        >
                          <span className="text-[10px] font-serif font-semibold truncate">{tpl.name_en}</span>
                          {tpl.is_special && <span className="text-[10px]">★</span>}
                        </div>
                        <p className="text-xs font-semibold truncate text-[#202020] dark:text-[#F1EFEA]">
                          {lang === 'en' ? tpl.name_en : tpl.name_vi}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wax Seal Motif + 7 Metallic Finishes */}
              <div className="space-y-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Thư viện Dấu Sáp & 7 Chất liệu', 'ROAR Wax-Seal Collection & 7 Finishes')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSealEffect3d((v) => !v)}
                    className="text-xs font-medium text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                  >
                    {sealEffect3d ? t('Hiệu ứng: 3D Nổi nhẹ', 'Effect: Soft 3D Relief') : t('Hiệu ứng: 2D Phẳng', 'Effect: Flat 2D')}
                  </button>
                </div>

                {/* 7 Finishes */}
                <div className="flex flex-wrap gap-2">
                  {WAX_SEAL_FINISHES.map((fin) => (
                    <button
                      key={fin.key}
                      type="button"
                      onClick={() => setSealFinish(fin.key)}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                        sealFinish === fin.key
                          ? 'border-[#C6A667] bg-[#00552B]/10 dark:bg-[#C6A667]/15 font-semibold'
                          : 'border-[#202020]/10 dark:border-white/10'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full shrink-0 border border-black/20" style={{ background: fin.gradient }} />
                      <span>{lang === 'en' ? fin.name_en : fin.name_vi}</span>
                    </button>
                  ))}
                </div>

                {/* Seal Motifs */}
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-48 overflow-y-auto pr-1">
                  {waxSeals.map((seal) => {
                    const active = sealCode === seal.code;
                    return (
                      <button
                        key={seal.code}
                        type="button"
                        onClick={() => setSealCode(seal.code)}
                        className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'border-[#C6A667] bg-[#00552B]/10 dark:bg-[#C6A667]/15'
                            : 'border-[#202020]/10 dark:border-white/10 hover:border-[#C6A667]/40'
                        }`}
                      >
                        <WaxSealBadge sealCode={seal.code} finish={sealFinish} monogram={sealMonogram} effect3d={sealEffect3d} size="sm" />
                        <span className="text-[10px] text-center leading-tight line-clamp-2">
                          {lang === 'en' ? seal.name_en : seal.name_vi}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {(sealCode === 'monogram' || sealCode === 'custom_name' || sealCode === 'corporate_crest') && (
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75">
                      {sealCode === 'monogram'
                        ? t('Chữ cái khắc trên dấu sáp (1–2 ký tự, VD: A, M&T)', 'Monogram letters (1–2 chars)')
                        : t('Tên / Thương hiệu khắc dấu sáp (tối đa 10 ký tự)', 'Name / Brand on wax seal (max 10 chars)')}
                    </span>
                    <input
                      type="text"
                      maxLength={sealCode === 'monogram' ? 2 : 10}
                      value={sealMonogram}
                      onChange={(e) => setSealMonogram(e.target.value)}
                      placeholder={sealCode === 'monogram' ? 'R' : 'ROAR'}
                      className="w-full max-w-xs px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm uppercase"
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: PERSONALIZE MESSAGE */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Bước 3: Cá nhân hóa thông điệp', 'Step 3: Personalize Your Message')}
                  </h2>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                    {t('Điền tên và lời chúc hoặc chuyển sang Bước 4 để ROAR AI viết gợi ý giúp bạn.', 'Fill in your note or jump to Step 4 to draft with ROAR Greeting AI.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#E5C67E] text-xs font-semibold cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{t('Nhờ ROAR AI gợi ý', 'Use ROAR AI')}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">{t('Tên người gửi', 'From')}</span>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder={t('VD: Minh Nghĩa', 'e.g. Minh Nghia')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">{t('Tên người nhận *', 'Recipient Name *')}</span>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder={t('VD: Anh Tuấn / Chị Lan / Team Marketing', 'e.g. Sarah / Marketing Team')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">{t('Tiêu đề thiệp', 'Card Title')}</span>
                  <input
                    type="text"
                    value={cardTitle}
                    onChange={(e) => setCardTitle(e.target.value)}
                    placeholder={lang === 'en' ? activeOccasion.name_en : activeOccasion.name_vi}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">{t('Chữ ký cuối thiệp', 'Closing Signature')}</span>
                  <input
                    type="text"
                    value={signature}
                    onChange={(e) => setSignature(e.target.value)}
                    placeholder={t('VD: Thân mến, / Trân trọng,', 'e.g. Warmly, / With gratitude,')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">{t('Lời chúc chính *', 'Main Greeting Message *')}</span>
                  <span className="text-[11px] opacity-55 tabular-nums">{message.length}/1200</span>
                </div>
                <textarea
                  rows={4}
                  maxLength={1200}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t(
                    'Viết những lời chúc chân thành gửi đến người bạn trân quý...',
                    'Write a heartfelt message steeped in warmth...'
                  )}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm leading-relaxed"
                />
              </label>

              {/* Phase 2: Secret Sender, Secret Message, Schedule, Private Card & Multimedia */}
              {featureFlags.phase2_multimedia_and_pin && (
                <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedStep3((v) => !v)}
                    className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                  >
                    {showAdvancedStep3
                      ? t('− Thu gọn tính năng Phase 2 (Đa phương tiện · Hẹn giờ · Secret · Riêng tư)', '− Hide Phase 2 controls (Media · Schedule · Secret · Privacy)')
                      : t('+ Mở tính năng Phase 2 (Đa phương tiện · Hẹn giờ · Secret · Riêng tư)', '+ Expand Phase 2 controls (Media · Schedule · Secret · Privacy)')}
                  </button>

                  {showAdvancedStep3 && (
                    <div className="mt-4 space-y-5">
                      {/* 1. Secret Sender */}
                      <div className="space-y-2">
                        <span className="text-xs font-semibold block">
                          {t('Secret Sender · Danh tính người gửi', 'Secret Sender · Identity Mode')}
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {(
                            [
                              ['visible', 'Hiển thị tên ngay', 'Show sender name'],
                              ['reveal_after_open', 'Tiết lộ sau khi mở', 'Reveal after unseal'],
                              ['anonymous', 'Gửi ẩn danh hoàn toàn', 'Stay anonymous'],
                            ] as const
                          ).map(([mode, vi, en]) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setSenderIdentityMode(mode)}
                              className={`px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                                senderIdentityMode === mode
                                  ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#E6CC93]'
                                  : 'border-[#202020]/10 dark:border-white/10'
                              }`}
                            >
                              {t(vi, en)}
                            </button>
                          ))}
                        </div>
                        {senderIdentityMode !== 'visible' && (
                          <input
                            type="text"
                            maxLength={140}
                            value={senderHint}
                            onChange={(e) => setSenderHint(e.target.value)}
                            placeholder={t(
                              'Gợi ý nhỏ về người gửi (VD: Người hay pha phin buổi sáng cùng bạn...)',
                              'Optional sender clue (e.g. Your Monday morning espresso buddy...)'
                            )}
                            className="w-full px-3.5 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                          />
                        )}
                      </div>

                      {/* 2. Secret Message */}
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold">
                          {t('Secret Message · Thông điệp bí mật (chạm mở riêng sau khi bóc sáp)', 'Secret Message (tapped separately after unsealing)')}
                        </span>
                        <input
                          type="text"
                          maxLength={500}
                          value={secretMessage}
                          onChange={(e) => setSecretMessage(e.target.value)}
                          placeholder={t('VD: Cuối tuần này mình mời bạn đi uống cà phê nhé!', 'e.g. Coffee is on me this Saturday!')}
                          className="w-full px-3.5 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                        />
                      </label>

                      {/* 3. Scheduled Open Time + Quick Presets */}
                      <div className="space-y-2 pt-2 border-t border-[#202020]/8 dark:border-white/8">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                            <span>{t('Thiệp hẹn giờ mở (Time-Lock)', 'Scheduled Time-Lock')}</span>
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {(
                              [
                                ['1h', '+1 giờ', '+1 hr'],
                                ['tomorrow8', '8:00 ngày mai', 'Tomorrow 8AM'],
                                ['weekend', 'Cuối tuần', 'Weekend'],
                                ['clear', 'Mở ngay', 'Instant'],
                              ] as const
                            ).map(([k, vi, en]) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => applySchedulePreset(k)}
                                className="px-2 py-0.5 rounded-md border border-[#202020]/12 dark:border-white/15 text-[11px] hover:border-[#00552B] dark:hover:border-[#C6A667] cursor-pointer"
                              >
                                {t(vi, en)}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block space-y-1">
                            <span className="text-[11px] opacity-70">{t('Chỉ cho mở thiệp sau thời điểm', 'Unlock after date/time')}</span>
                            <input
                              type="datetime-local"
                              value={openAt}
                              onChange={(e) => setOpenAt(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                            />
                            <span className="text-[10px] opacity-55 block">{t('Múi giờ:', 'Timezone:')} {timezone}</span>
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] opacity-70">{t('Ngày tự động hết hạn thiệp (tùy chọn)', 'Auto-expire card after (optional)')}</span>
                            <input
                              type="datetime-local"
                              value={expiresAt}
                              onChange={(e) => setExpiresAt(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                            />
                          </label>
                        </div>
                      </div>

                      {/* 4. Private Card: PIN Lock + PIN Hint + Max Views */}
                      <div className="space-y-2 pt-2 border-t border-[#202020]/8 dark:border-white/8">
                        <span className="text-xs font-semibold flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                          <span>{t('Thiệp riêng tư · Mã PIN & Giới hạn lượt mở', 'Private Card · PIN Lock & View Limit')}</span>
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <label className="block space-y-1">
                            <span className="text-[11px] opacity-70">{t('Mã PIN (4–8 số)', 'PIN (4–8 digits)')}</span>
                            <div className="relative">
                              <input
                                type={showPinInput ? 'text' : 'password'}
                                inputMode="numeric"
                                maxLength={8}
                                value={pin}
                                onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
                                placeholder={t('Để trống = không khóa', 'Optional')}
                                className="w-full pl-3 pr-8 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-mono"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPinInput((v) => !v)}
                                aria-label={showPinInput ? t('Ẩn mã PIN', 'Hide PIN') : t('Hiện mã PIN', 'Show PIN')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 p-1 cursor-pointer"
                              >
                                {showPinInput ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                            {pin.length > 0 && pin.length < 4 && (
                              <span className="text-[10px] text-amber-700 dark:text-amber-300 font-medium block">
                                {t(`Cần đủ 4–8 số (${pin.length}/4)`, `Need 4–8 digits (${pin.length}/4)`)}
                              </span>
                            )}
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] opacity-70">{t('Gợi ý mã PIN', 'PIN Hint')}</span>
                            <input
                              type="text"
                              maxLength={100}
                              disabled={!pin}
                              value={pinHint}
                              onChange={(e) => setPinHint(e.target.value)}
                              placeholder={t('VD: Ngày sinh DDMM', 'e.g. Your birthday DDMM')}
                              className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs disabled:opacity-45"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] opacity-70">{t('Giới hạn lượt mở', 'Max Views')}</span>
                            <select
                              value={maxViews}
                              onChange={(e) => setMaxViews(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                            >
                              <option value="">{t('Không giới hạn', 'Unlimited')}</option>
                              <option value="1">{t('1 lần (xem xong tự khóa)', '1 view (burn after read)')}</option>
                              <option value="3">{t('Tối đa 3 lượt mở', 'Up to 3 views')}</option>
                              <option value="5">{t('Tối đa 5 lượt mở', 'Up to 5 views')}</option>
                              <option value="10">{t('Tối đa 10 lượt mở', 'Up to 10 views')}</option>
                            </select>
                          </label>
                        </div>
                      </div>

                      {/* 5. Multimedia: Photo + Voice Note + Embeddable Video URL */}
                      <div className="space-y-3 pt-2 border-t border-[#202020]/8 dark:border-white/8">
                        <span className="text-xs font-semibold block">
                          {t('Thiệp đa phương tiện · Ảnh kỷ niệm, Ghi âm & Video', 'Multimedia Card · Photo, Voice Note & Video')}
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <span className="text-[11px] opacity-70 block">{t('Ảnh kỷ niệm đính kèm', 'Attach Memory Photo')}</span>
                            <input
                              ref={photoInputRef}
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => handlePhotoUpload(e.target.files?.[0] || null)}
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => photoInputRef.current?.click()}
                                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:border-[#00552B]"
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                                <span>{attachmentImageUrl ? t('Đổi ảnh', 'Replace Photo') : t('Tải ảnh lên', 'Upload Photo')}</span>
                              </button>
                              {attachmentImageUrl && (
                                <button
                                  type="button"
                                  onClick={() => setAttachmentImageUrl('')}
                                  className="p-2 rounded-lg text-red-600 hover:bg-red-500/10 cursor-pointer"
                                  aria-label="Remove photo"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-[11px] opacity-70 block">{t('Lời chúc ghi âm (tối đa 22 giây)', 'Voice Greeting (up to 22s)')}</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={handleToggleVoiceRecord}
                                className={`px-3 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                                  recording
                                    ? 'border-red-500 bg-red-500/15 text-red-600'
                                    : 'border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                                }`}
                              >
                                {recording ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                                <span>{recording ? t('Dừng ghi âm', 'Stop Recording') : t('Ghi âm lời chúc', 'Record Voice')}</span>
                              </button>
                              {attachmentAudioUrl && (
                                <button
                                  type="button"
                                  onClick={() => setAttachmentAudioUrl('')}
                                  className="p-2 rounded-lg text-red-600 hover:bg-red-500/10 cursor-pointer"
                                  aria-label="Remove audio"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            {attachmentAudioUrl && <audio controls src={attachmentAudioUrl} className="w-full h-8 mt-1" />}
                          </div>
                        </div>

                        <label className="block space-y-1">
                          <span className="text-[11px] opacity-70">
                            {t('Link video nhúng trực tiếp (YouTube / Vimeo HTTPS — phát ngay trong thiệp)', 'Embedded Video Link (YouTube / Vimeo HTTPS — plays inside card)')}
                          </span>
                          <input
                            type="url"
                            value={attachmentVideoUrl}
                            onChange={(e) => setAttachmentVideoUrl(e.target.value)}
                            placeholder="https://youtu.be/... hoặc https://vimeo.com/..."
                            className="w-full px-3.5 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STEP 4: ROAR GREETING AI */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Bước 4: ROAR Greeting AI', 'Step 4: ROAR Greeting AI')}
                  </h2>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                    {aiConfigured
                      ? t('Tạo 3 phương án lời chúc tinh tế bằng AI phía máy chủ — không gửi dữ liệu nhạy cảm.', 'Generates 3 bespoke greetings server-side with automatic privacy filtering.')
                      : t('Đang kết nối Thư viện Lời Chúc ROAR CMS — chọn nhanh 3 gợi ý chuẩn thương hiệu.', 'Connected to curated ROAR CMS Greeting Library.')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">{t('Mối quan hệ', 'Relationship')}</span>
                  <select
                    value={aiRelationship}
                    onChange={(e) => setAiRelationship(e.target.value as GreetingRelationship)}
                    className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                  >
                    {GIFT_RELATIONSHIP_OPTIONS.map((r) => (
                      <option key={r.key} value={r.key}>{lang === 'en' ? r.en : r.vi}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">{t('Phong cách', 'Tone / Style')}</span>
                  <select
                    value={aiStyle}
                    onChange={(e) => setAiStyle(e.target.value as GreetingStyle)}
                    className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                  >
                    {GIFT_STYLE_OPTIONS.map((s) => (
                      <option key={s.key} value={s.key}>{lang === 'en' ? s.en : s.vi}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">{t('Độ dài & Ngôn ngữ', 'Length & Language')}</span>
                  <div className="flex gap-1.5">
                    <select
                      value={aiLength}
                      onChange={(e) => setAiLength(e.target.value as 'short' | 'medium' | 'long')}
                      className="flex-1 px-2 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                    >
                      <option value="short">{t('Ngắn', 'Short')}</option>
                      <option value="medium">{t('Vừa', 'Medium')}</option>
                      <option value="long">{t('Dài', 'Long')}</option>
                    </select>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as 'vi' | 'en' | 'bilingual')}
                      className="flex-1 px-2 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                    >
                      <option value="vi">VI</option>
                      <option value="en">EN</option>
                      <option value="bilingual">VI–EN</option>
                    </select>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => handleGenerateAi('generate')}
                  className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {aiLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />}
                  <span>{aiLoading ? t('Đang sáng tạo 3 lời chúc...', 'Crafting 3 options...') : t('Tạo 3 phương án lời chúc', 'Generate 3 Greeting Options')}</span>
                </button>
              </div>

              {/* 8 Quick Refine Actions */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(
                  [
                    ['rewrite', 'Viết lại', 'Rewrite'],
                    ['shorter', 'Rút gọn', 'Shorter'],
                    ['emotional', 'Cảm xúc hơn', 'More Emotional'],
                    ['formal', 'Trang trọng hơn', 'More Formal'],
                    ['humorous', 'Hài hước hơn', 'More Humorous'],
                    ['translate_en', 'Dịch Tiếng Anh', 'Translate EN'],
                    ['bilingual', 'Song ngữ VI–EN', 'Bilingual'],
                    ['personality', 'Theo cá tính ROAR', 'ROAR Personality'],
                  ] as const
                ).map(([act, vi, en]) => (
                  <button
                    key={act}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => handleGenerateAi(act)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#202020]/12 dark:border-white/12 text-[11px] font-medium hover:border-[#00552B] dark:hover:border-[#C6A667] cursor-pointer disabled:opacity-50"
                  >
                    {t(vi, en)}
                  </button>
                ))}
              </div>

              {aiNotice && (
                <p className="text-xs text-[#00552B] dark:text-[#C6A667] bg-[#00552B]/8 dark:bg-[#C6A667]/12 px-3 py-2 rounded-lg">
                  {aiNotice}
                </p>
              )}

              {aiOptions.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  {aiOptions.map((opt, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0E1512] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                          {t(`Phương án ${idx + 1}`, `Option ${idx + 1}`)} · {opt.toneTag || aiSource}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCardTitle(opt.title);
                            setMessage(opt.message);
                            setSignature(opt.signature);
                            showToast(t('Đã áp dụng lời chúc vào thiệp!', 'Applied greeting to your card!'));
                          }}
                          className="px-3 py-1 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                        >
                          {t('Chọn lời chúc này', 'Use This')}
                        </button>
                      </div>
                      {opt.title && <p className="text-sm font-serif font-semibold">{opt.title}</p>}
                      <p className="text-xs leading-relaxed whitespace-pre-line opacity-85">{opt.message}</p>
                      {opt.signature && <p className="text-xs italic opacity-70">{opt.signature}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 5: COFFEE & GIFT MODE */}
          {step === 5 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Bước 5: Chọn hình thức cà phê & quà tặng', 'Step 5: Choose Coffee & Gift Option')}
                </h2>
                <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                  {t(
                    'Phân biệt minh bạch giữa thiệp tinh thần, gợi ý cà phê, mã ưu đãi từ CMS và quà tặng có thanh toán.',
                    'Clearly separates free greeting cards, coffee recommendations, verified CMS vouchers, and paid gifts.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    ['card_only', 'A. Chỉ gửi thiệp chúc mừng miễn phí', 'A. Free greeting card only', 'Tâm ý thuần khiết, không kèm mã khuyến mãi.', 'Pure heartfelt message, no coupon.'],
                    ['coffee_suggestion', 'B. Thiệp kèm gợi ý cà phê ROAR', 'B. Card + ROAR coffee suggestions', 'Gợi ý tối đa 2 dòng cà phê (chưa thanh toán).', 'Recommend up to 2 live CMS coffees (unpaid suggestion).'],
                    ['promo_voucher', 'C. Thiệp kèm mã ưu đãi đang hoạt động', 'C. Card + active CMS promo voucher', 'Lấy từ chương trình ưu đãi đang mở trên hệ thống.', 'Verified active campaign voucher from CMS.'],
                    ['gift_card', 'D. Mua thẻ quà tặng trả trước', 'D. Prepaid Digital Gift Card', 'Chuyển tới luồng mua E-Voucher trả trước.', 'Proceed to prepaid Digital Gift Card checkout.'],
                    ['gift_box', 'E. Thiết kế Hộp Quà ROAR Gift Box', 'E. Build a ROAR Gift Box', 'Tự chọn hộp quà từ danh mục sản phẩm thực tế.', 'Assemble a bespoke box from live inventory.'],
                    ['subscription', 'F. Gói cà phê giao định kỳ', 'F. Coffee Subscription Gift', 'Khám phá gói giao hạt rang mới định kỳ.', 'Explore recurring freshly roasted delivery.'],
                  ] as const
                ).map(([m, titleVi, titleEn, descVi, descEn]) => {
                  const active = giftMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setGiftMode(m as GiftMode)}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        active
                          ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/8 dark:bg-[#C6A667]/12'
                          : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                      }`}
                    >
                      <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">{t(titleVi, titleEn)}</p>
                      <p className="text-[11px] opacity-65 mt-0.5">{t(descVi, descEn)}</p>
                    </button>
                  );
                })}
              </div>

              {/* Option C: Verified Active Vouchers from CMS + Live Voucher Engine Validator */}
              {giftMode === 'promo_voucher' && (
                <div className="space-y-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                  <span className="text-xs font-semibold block">
                    {t('Chọn mã ưu đãi đang hoạt động hoặc xác thực mã ROAR CMS', 'Select an Active Voucher or Verify a Custom CMS Code')}
                  </span>

                  {/* Live Voucher Engine Validator */}
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      maxLength={32}
                      value={customVoucherInput}
                      onChange={(e) => setCustomVoucherInput(e.target.value.toUpperCase())}
                      placeholder={t('Nhập mã Voucher CMS (VD: ROAR15)...', 'Enter CMS Voucher Code...')}
                      className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-mono uppercase"
                    />
                    <button
                      type="button"
                      disabled={validatingVoucher || !customVoucherInput.trim()}
                      onClick={handleValidateCustomVoucher}
                      className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {validatingVoucher ? t('Đang kiểm tra...', 'Checking...') : t('Xác thực & Gắn mã', 'Verify & Attach')}
                    </button>
                  </div>
                  {customVoucherFeedback && (
                    <p
                      className={`text-xs ${
                        customVoucherFeedback.ok
                          ? 'text-[#00552B] dark:text-[#7CE0A6]'
                          : 'text-red-600 dark:text-red-300'
                      }`}
                    >
                      {customVoucherFeedback.msg}
                    </p>
                  )}

                  {activeVouchers.length === 0 ? (
                    <p className="text-xs opacity-65">
                      {t('Hiện chưa có mã ưu đãi công khai nào đang kích hoạt trong CMS. Bạn vẫn có thể gửi thiệp miễn phí hoặc gợi ý cà phê.', 'No public campaign vouchers are currently active in CMS.')}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeVouchers.map((v) => {
                        const selected = selectedVoucherCode === v.code;
                        return (
                          <button
                            key={v.code}
                            type="button"
                            onClick={() => setSelectedVoucherCode(selected ? '' : v.code)}
                            className={`p-3 rounded-xl border text-left cursor-pointer ${
                              selected
                                ? 'border-[#C6A667] bg-[#C6A667]/15'
                                : 'border-[#202020]/10 dark:border-white/10'
                            }`}
                          >
                            <p className="font-mono text-xs font-bold text-[#00552B] dark:text-[#E5C67E]">{v.code}</p>
                            <p className="text-xs font-medium mt-0.5">{lang === 'en' ? v.titleEn : v.titleVi}</p>
                            {v.minOrderValue > 0 && (
                              <p className="text-[10px] opacity-60 mt-0.5 tabular-nums">
                                {t('Đơn tối thiểu:', 'Min order:')} {v.minOrderValue.toLocaleString('vi-VN')}₫
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Option B/C: Live Product CMS Coffee Recommendations */}
              {(giftMode === 'coffee_suggestion' || giftMode === 'promo_voucher') && (
                <div className="space-y-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      {t('Gợi ý tối đa 2 sản phẩm từ Product CMS (hiển thị rõ là gợi ý)', 'Recommend up to 2 Live CMS Products (labeled as suggestions)')}
                    </span>
                    <span className="text-[11px] font-mono opacity-65 tabular-nums">{selectedSlugs.length}/2</span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="search"
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                      placeholder={t('Tìm theo tên cà phê, hạt dinh dưỡng...', 'Search coffees, nuts...')}
                      className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                    />
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          ['all', 'Tất cả', 'All'],
                          ['phin', 'Phin', 'Phin'],
                          ['espresso', 'Espresso', 'Espresso'],
                          ['drip', 'Phin giấy', 'Drip'],
                          ['instant', 'Hòa tan', 'Instant'],
                          ['nuts', 'Hạt & Cacao', 'Nuts'],
                        ] as const
                      ).map(([k, vi, en]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setProductMethodFilter(k)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                            productMethodFilter === k
                              ? 'bg-[#00552B] text-white'
                              : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70'
                          }`}
                        >
                          {t(vi, en)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                    {filteredProducts.map((p) => {
                      const checked = selectedSlugs.includes(p.slug);
                      const firstStock = p.variants?.[0]?.stock;
                      const outOfStock = p.status === 'out_of_stock' || (typeof firstStock === 'number' && firstStock <= 0);
                      return (
                        <button
                          key={p.slug}
                          type="button"
                          disabled={outOfStock}
                          onClick={() => toggleProductSlug(p.slug)}
                          className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-45 ${
                            checked
                              ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/8 dark:bg-[#C6A667]/12'
                              : 'border-[#202020]/10 dark:border-white/10'
                          }`}
                        >
                          <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-black/10">
                            <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold truncate">{lang === 'en' ? p.name_en : p.name_vi}</p>
                            <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                              {formatPrice(p.price_vnd, p.price_usd)} {outOfStock ? `· ${t('Hết hàng', 'Out of stock')}` : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Redirect helpers for Paid Commerce Modules (No fake checkout!) */}
              {giftMode === 'gift_card' && (
                <div className="p-4 rounded-xl border border-[#C6A667]/40 bg-[#C6A667]/8 space-y-2 text-xs">
                  <p className="font-semibold">{t('Thẻ Quà Tặng Trả Trước ROAR Digital Gift Card', 'ROAR Prepaid Digital Gift Card')}</p>
                  <p className="opacity-75">
                    {t('Thẻ quà tặng chỉ được phát hành sau khi thanh toán xác nhận phía máy chủ. Bạn có thể đóng dấu thiệp ngay hoặc đi tới chọn mệnh giá thẻ quà tặng.', 'Digital Gift Cards are issued only after server-verified payment.')}
                  </p>
                  <Link
                    to={localePath('/gift/card')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white font-semibold"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{t('Đi tới mua Digital Gift Card →', 'Open Digital Gift Card →')}</span>
                  </Link>
                </div>
              )}

              {giftMode === 'gift_box' && (
                <div className="p-4 rounded-xl border border-[#C6A667]/40 bg-[#C6A667]/8 space-y-2 text-xs">
                  <p className="font-semibold">{t('ROAR Gift Box Builder', 'ROAR Gift Box Builder')}</p>
                  <p className="opacity-75">
                    {t('Cấu hình hộp quà với kiểm tra tồn kho và tính giá tự động từ danh mục sản phẩm hiện hành.', 'Configure a real gift box with live inventory and automatic pricing.')}
                  </p>
                  <Link
                    to={localePath('/gift/box')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white font-semibold"
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    <span>{t('Mở trình tạo ROAR Gift Box →', 'Open ROAR Gift Box Builder →')}</span>
                  </Link>
                </div>
              )}

              {giftMode === 'subscription' && (
                <div className="p-4 rounded-xl border border-[#C6A667]/40 bg-[#C6A667]/8 space-y-2 text-xs">
                  <p className="font-semibold">{t('Tặng Gói Cà Phê Rang Mới Định Kỳ', 'Gift a Fresh Roast Subscription')}</p>
                  <Link
                    to={localePath('/subscriptions')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white font-semibold"
                  >
                    <span>{t('Xem gói cà phê định kỳ →', 'Explore Coffee Subscriptions →')}</span>
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* STEP 6: REVIEW, SEAL, QR & SHARE */}
          {step === 6 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Bước 6: Xem trước, Đóng dấu sáp & Chia sẻ', 'Step 6: Preview, Seal & Share')}
                </h2>
                <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                  {t('Kiểm tra kỹ lời chúc, dấu sáp và tạo đường dẫn duy nhất kèm mã QR.', 'Review your greeting, stamp the wax seal, and share via link or QR code.')}
                </p>
              </div>

              {submitError && (
                <div className="p-3 rounded-xl border border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300 text-xs font-medium">
                  {submitError}
                </div>
              )}

              {!createdShareUrl ? (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-4 space-y-2 text-xs border border-[#202020]/8 dark:border-white/8">
                    <div className="flex justify-between gap-3">
                      <span className="opacity-65">{t('Dịp gửi:', 'Occasion:')}</span>
                      <span className="font-semibold">{occasionCode === 'custom' && customOccasion ? customOccasion : lang === 'en' ? activeOccasion.name_en : activeOccasion.name_vi}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="opacity-65">{t('Thiết kế / Cá tính:', 'Template / Personality:')}</span>
                      <span className="font-semibold">
                        {lang === 'en' ? activeTemplate.name_en : activeTemplate.name_vi}
                        {activePersonality ? ` · ${activePersonality.title_en}` : ''}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="opacity-65">{t('Người gửi → Người nhận:', 'From → To:')}</span>
                      <span className="font-semibold">
                        {senderIdentityMode === 'anonymous' ? t('Ẩn danh', 'Anonymous') : senderName || user?.fullName || 'ROAR Friend'} → {recipientName || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="opacity-65">{t('Bảo mật & Hẹn giờ:', 'Privacy & Schedule:')}</span>
                      <span className="font-semibold text-right">
                        {pin ? t('Có khóa PIN', 'PIN Protected') : t('Mở theo link', 'Link Access')}
                        {openAt ? ` · ${t('Mở sau', 'Opens')} ${new Date(openAt).toLocaleString()}` : ''}
                        {expiresAt ? ` · ${t('Hết hạn', 'Expires')} ${new Date(expiresAt).toLocaleDateString()}` : ''}
                        {maxViews ? ` · ${t(`Tối đa ${maxViews} lượt`, `Max ${maxViews} views`)}` : ''}
                      </span>
                    </div>
                    {(attachmentImageUrl || attachmentAudioUrl || attachmentVideoUrl || secretMessage) && (
                      <div className="flex justify-between gap-3">
                        <span className="opacity-65">{t('Đa phương tiện & Bí mật:', 'Multimedia & Secret:')}</span>
                        <span className="font-semibold text-right">
                          {[
                            attachmentImageUrl ? t('Ảnh', 'Photo') : '',
                            attachmentAudioUrl ? t('Ghi âm', 'Voice') : '',
                            attachmentVideoUrl ? t('Video', 'Video') : '',
                            secretMessage ? t('Secret Message', 'Secret Note') : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    )}
                    {selectedVoucherCode && giftMode === 'promo_voucher' && (
                      <div className="flex justify-between gap-3">
                        <span className="opacity-65">{t('Mã ưu đãi kèm thiệp:', 'Attached Voucher:')}</span>
                        <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{selectedVoucherCode}</span>
                      </div>
                    )}
                  </div>

                  {/* Basic Gift Referral Attribution Field */}
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold opacity-75">
                      {t('Mã giới thiệu bạn bè (tùy chọn — người giới thiệu nhận +20 điểm ROAR)', 'Friend Referral Code (optional — referrer earns +20 ROAR pts)')}
                    </span>
                    <input
                      type="text"
                      maxLength={32}
                      value={referralCodeInput}
                      onChange={(e) => setReferralCodeInput(e.target.value.toUpperCase())}
                      placeholder="VD: ROAR-GIFT-12"
                      className="w-full max-w-xs px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-mono uppercase"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSealAndCreate}
                    className="w-full py-3.5 px-6 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <Gift className="w-4 h-4 text-[#C6A667]" />
                    <span>
                      {submitting
                        ? t('Đang đóng dấu sáp vàng...', 'Sealing Your Message...')
                        : t('Đóng Dấu Sáp & Tạo Link Thiệp Ngay', 'Seal Your Message & Create Link')}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#00552B]/10 dark:bg-[#00552B]/25 border border-[#00552B]/30 dark:border-[#C6A667]/40 space-y-3">
                    <p className="text-sm font-bold text-[#00552B] dark:text-[#E5C67E]">
                      {t('Dấu sáp đã được niêm phong! Sẵn sàng gửi yêu thương.', 'Wax Seal Stamped! Ready to Share the Warmth.')}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4 items-center">
                      {qrPngUrl && (
                        <div className="bg-[#FBF8F1] p-2 rounded-xl border border-[#C6A667]/40 shrink-0">
                          <img src={qrPngUrl} alt="ROAR Gift QR Code" className="w-28 h-28" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0 space-y-2 w-full">
                        <p className="text-[11px] font-mono break-all bg-white dark:bg-[#0E1512] p-2.5 rounded-lg border border-[#202020]/10 dark:border-white/10">
                          {createdShareUrl}
                        </p>
                        {pin.trim() && (
                          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#C6A667]/15 border border-[#C6A667]/45 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Lock className="w-3.5 h-3.5 text-[#00552B] dark:text-[#E6C987]" />
                              {t('Mã PIN mở thiệp:', 'Card PIN:')}{' '}
                              <strong className="font-mono tracking-widest">
                                {showPinInput ? pin.trim() : '•'.repeat(pin.trim().length)}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowPinInput((v) => !v)}
                              className="text-[11px] underline opacity-80 hover:opacity-100 cursor-pointer"
                            >
                              {showPinInput ? t('Ẩn', 'Hide') : t('Hiện PIN', 'Show PIN')}
                            </button>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleCopyShareLink}
                            className="px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedLink ? t('Đã sao chép', 'Copied') : t('Sao chép link', 'Copy Link')}</span>
                          </button>
                          {pin.trim() && (
                            <button
                              type="button"
                              onClick={handleCopyShareLinkWithPin}
                              className="px-3.5 py-2 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {copiedLinkWithPin ? <Check className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                              <span>{copiedLinkWithPin ? t('Đã chép Link + PIN', 'Copied!') : t('Chép Link + Mã PIN', 'Copy Link + PIN')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleNativeShare}
                            className="px-3.5 py-2 rounded-lg bg-[#C6A667]/85 text-[#111111] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>{t('Gửi yêu thương', 'Share Now')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(localePath(createdSharePath || `/gift/${encodeURIComponent(createdGiftId)}`))}
                            className="px-3.5 py-2 rounded-lg border border-[#202020]/20 dark:border-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t('Mở trải nghiệm nhận thiệp →', 'Open Recipient View →')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Social Share Mechanisms (real supported platform URLs + Zalo copy fallback) */}
                  <div className="space-y-2">
                    <span className="text-xs font-semibold block">{t('Chia sẻ nhanh qua mạng xã hội & tin nhắn', 'Share Across Platforms')}</span>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <a
                        href={`https://www.facebook.com/sharer/sharer.php?u=${encodedShareUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackShareClick('facebook')}
                        className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium"
                      >
                        Facebook
                      </a>
                      <a
                        href={`https://wa.me/?text=${encodedShareText}%20${encodedShareUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackShareClick('whatsapp')}
                        className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium"
                      >
                        WhatsApp
                      </a>
                      <a
                        href={`https://t.me/share/url?url=${encodedShareUrl}&text=${encodedShareText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackShareClick('telegram')}
                        className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium"
                      >
                        Telegram
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          handleCopyShareLink();
                          trackShareClick('zalo_messenger_copy');
                          showToast(t('Đã sao chép link! Dán trực tiếp vào Zalo hoặc Messenger để gửi bạn bè.', 'Link copied! Paste directly into Zalo or Messenger.'));
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium cursor-pointer"
                      >
                        Zalo / Messenger
                      </button>
                      <a
                        href={`mailto:?subject=${encodeURIComponent(t('Bạn nhận được tấm thiệp sáp vàng ROAR COFFEE', 'You received a ROAR COFFEE Wax-Seal Card'))}&body=${encodedShareText}%0A%0A${encodedShareUrl}`}
                        onClick={() => trackShareClick('email')}
                        className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium"
                      >
                        Email
                      </a>
                    </div>
                  </div>

                  {/* Export Card Image, OG Ratios, QR PNG/SVG & Print */}
                  <div className="space-y-2.5 pt-3 border-t border-[#202020]/10 dark:border-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{t('Tải ảnh thiệp, ảnh chia sẻ & Mã QR', 'Download Card, Social Cover & QR Code')}</span>
                      <div className="flex items-center gap-1">
                        {(['1:1', '4:5', '9:16', '1.91:1'] as ShareAspectRatio[]).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setExportRatio(r)}
                            className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer ${
                              exportRatio === r ? 'bg-[#00552B] text-white' : 'bg-[#F8F5EF] dark:bg-[#0E1512]'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        disabled={exportingImg}
                        onClick={() => handleDownloadCard('keepsake', 'png')}
                        className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('Tải thiệp PNG', 'Card PNG')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={exportingImg}
                        onClick={() => handleDownloadCard('keepsake', 'jpeg')}
                        className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('Tải thiệp JPG', 'Card JPG')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={exportingImg}
                        onClick={() => handleDownloadCard('og_safe', 'png')}
                        className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>{t('Ảnh mời mở thiệp (Bảo mật)', 'Privacy-Safe Cover')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadQr('png')}
                        className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>QR PNG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadQr('svg')}
                        className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>QR SVG</span>
                      </button>
                      <button
                        type="button"
                        onClick={handlePrintCard}
                        className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{t('Bản in thiệp', 'Print Card')}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setCreatedGiftId('');
                        setCreatedShareUrl('');
                        setQrPngUrl('');
                        setStep(1);
                      }}
                      className="text-xs font-medium text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer pt-1"
                    >
                      + {t('Tạo thêm tấm thiệp mới khác', 'Create another wax-seal card')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step Footer Controls */}
          <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1) as any)}
              className="px-4 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('Quay lại', 'Back')}</span>
            </button>

            {step < 6 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(6, s + 1) as any)}
                className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{t('Bước tiếp theo', 'Continue')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : !createdShareUrl ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSealAndCreate}
                className="px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{t('Đóng dấu sáp ngay', 'Seal Now')}</span>
              </button>
            ) : null}
          </div>
            </>
          )}
        </div>

        {/* RIGHT: Live Real-Time Recipient Preview (5 cols, sticky) */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">
              {t('Xem trước trực tiếp', 'Real-Time Preview')}
            </span>
            <div className="flex items-center gap-1.5">
              <div className="flex items-center bg-[#F8F5EF] dark:bg-[#121C17] border border-[#202020]/10 dark:border-white/10 rounded-lg p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPreviewSide('envelope')}
                  className={`px-2 py-1 rounded-md cursor-pointer font-medium ${
                    previewSide === 'envelope' ? 'bg-[#00552B] text-white' : ''
                  }`}
                >
                  {t('Phong thư', 'Envelope')}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSide('card')}
                  className={`px-2 py-1 rounded-md cursor-pointer font-medium ${
                    previewSide === 'card' ? 'bg-[#00552B] text-white' : ''
                  }`}
                >
                  {t('Nội dung thiệp', 'Inside Card')}
                </button>
              </div>
              <div className="hidden sm:flex items-center bg-[#F8F5EF] dark:bg-[#121C17] border border-[#202020]/10 dark:border-white/10 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`p-1 rounded-md cursor-pointer ${previewDevice === 'mobile' ? 'bg-[#00552B] text-white' : ''}`}
                  aria-label="Mobile preview"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`p-1 rounded-md cursor-pointer ${previewDevice === 'desktop' ? 'bg-[#00552B] text-white' : ''}`}
                  aria-label="Desktop preview"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className={`mx-auto transition-all duration-200 ${previewDevice === 'mobile' ? 'max-w-[340px]' : 'w-full'}`}>
            {previewSide === 'envelope' ? (
              <div
                className="relative rounded-2xl border p-5 sm:p-6 text-center shadow-xl overflow-hidden min-h-[330px] flex flex-col items-center justify-between"
                style={{
                  background: activeTemplate.envelope_bg_css,
                  borderColor: activeTemplate.border_color,
                  color: activeTemplate.text_color,
                }}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 600 320"
                  className="absolute inset-0 w-full h-full pointer-events-none opacity-30"
                  preserveAspectRatio="none"
                >
                  <path d="M0,0 L300,170 L600,0" fill="none" stroke={activeTemplate.accent_color} strokeWidth="1.2" />
                  <path d="M0,320 L220,165 M600,320 L380,165" fill="none" stroke={activeTemplate.accent_color} strokeWidth="0.9" strokeOpacity="0.6" />
                </svg>

                <div className="relative z-10 space-y-1.5">
                  <div className="flex justify-center">
                    <AdaptiveLogo
                      variant="horizontal"
                      surface={activeTemplate.legacy_theme === 'cream' ? 'light' : 'dark'}
                      darkTone="gold"
                      size="2xs"
                    />
                  </div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em]" style={{ color: activeTemplate.accent_color }}>
                    {occasionCode === 'custom' && customOccasion
                      ? customOccasion
                      : lang === 'en'
                        ? activeOccasion.name_en
                        : activeOccasion.name_vi}
                  </p>
                  <p className="text-base font-serif font-semibold pt-0.5">
                    {senderIdentityMode === 'anonymous'
                      ? t('Từ một người gửi bí mật', 'From a Secret Admirer')
                      : `${t('Từ', 'From')} ${senderName || user?.fullName || 'ROAR Friend'}`}
                  </p>
                  <p className="text-xs" style={{ color: activeTemplate.subtext_color }}>
                    {t('Gửi đến', 'For')} <strong>{recipientName || t('Người bạn trân quý', 'Someone Special')}</strong>
                  </p>
                </div>

                <div className="relative z-10 py-3">
                  <WaxSealBadge
                    sealCode={sealCode}
                    finish={sealFinish}
                    monogram={sealMonogram}
                    effect3d={sealEffect3d}
                    size="md"
                    label={t('Chạm mở', 'Unseal')}
                  />
                </div>

                <p className="relative z-10 text-[11px]" style={{ color: activeTemplate.subtext_color }}>
                  {pin ? t('🔒 Thiệp riêng tư bảo vệ bằng mã PIN', '🔒 Private PIN-protected card') : t('Trao hương vị. Gửi tâm ý.', 'Give Coffee. Share Meaning.')}
                </p>
              </div>
            ) : (
              <div
                className={`rounded-2xl border p-4 sm:p-5 shadow-xl space-y-3 ${activeTemplate.font_class}`}
                style={{
                  background: activeTemplate.bg_css,
                  borderColor: activeTemplate.border_color,
                  color: activeTemplate.text_color,
                }}
              >
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-current/15">
                  <AdaptiveLogo
                    variant="horizontal"
                    surface={activeTemplate.legacy_theme === 'cream' ? 'light' : 'dark'}
                    darkTone="gold"
                    size="2xs"
                  />
                  <WaxSealBadge sealCode={sealCode} finish={sealFinish} monogram={sealMonogram} effect3d={sealEffect3d} size="sm" />
                </div>

                {activePersonality && (
                  <div className="flex items-center gap-2.5 p-2 rounded-xl bg-black/20 border border-current/15">
                    <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                      <MediaImage imageKey={activePersonality.image_key} alt={activePersonality.title_en} className="w-full h-full object-cover scale-110" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-mono uppercase tracking-wider" style={{ color: activeTemplate.accent_color }}>
                        {activePersonality.id} · {activePersonality.title_en}
                      </p>
                      <p className="text-[11px] opacity-85 truncate">
                        {lang === 'en' ? activePersonality.spirit_en : activePersonality.spirit_vi}
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-[11px] font-mono uppercase tracking-wider" style={{ color: activeTemplate.subtext_color }}>
                    {t('Thân gửi', 'Dear')} {recipientName || t('Người bạn trân quý', 'Someone Special')},
                  </p>
                  {(cardTitle || activeOccasion) && (
                    <h3 className="text-base font-bold leading-snug" style={{ color: activeTemplate.accent_color }}>
                      {cardTitle || (lang === 'en' ? activeOccasion.name_en : activeOccasion.name_vi)}
                    </h3>
                  )}
                  <p className="text-sm leading-relaxed whitespace-pre-line">
                    “{message || t('Chúc bạn mỗi buổi sáng đều tràn đầy năng lượng, bản lĩnh và bình an bên tách cà phê Việt Nam đậm chất riêng.', 'Wishing you bold mornings, warmth, and meaning with every cup of Vietnamese coffee.')}”
                  </p>

                  {attachmentImageUrl && (
                    <div className="rounded-xl overflow-hidden border border-current/15 max-h-40">
                      <img src={attachmentImageUrl} alt="Attached memory" className="w-full h-full object-cover" />
                    </div>
                  )}

                  <p className="text-xs font-medium pt-1" style={{ color: activeTemplate.accent_color }}>
                    {signature ? `${signature} ` : '— '}
                    {senderIdentityMode === 'anonymous'
                      ? t('Người gửi ẩn danh', 'Secret Admirer')
                      : senderName || user?.fullName || 'ROAR COFFEE'}
                  </p>
                </div>

                {(selectedVoucherCode && giftMode === 'promo_voucher') && (
                  <div className="pt-2.5 border-t border-current/15 text-xs flex items-center justify-between">
                    <span style={{ color: activeTemplate.subtext_color }}>{t('Lớp cào nhũ vàng:', 'Gold-foil scratch reward:')}</span>
                    <span className="font-mono font-bold" style={{ color: activeTemplate.accent_color }}>{selectedVoucherCode}</span>
                  </div>
                )}

                {selectedSlugs.length > 0 && (giftMode === 'coffee_suggestion' || giftMode === 'promo_voucher') && (
                  <div className="pt-2.5 border-t border-current/15 text-[11px]" style={{ color: activeTemplate.subtext_color }}>
                    {t(`Đính kèm ${selectedSlugs.length} gợi ý cà phê ROAR`, `Includes ${selectedSlugs.length} ROAR coffee recommendation(s)`)}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

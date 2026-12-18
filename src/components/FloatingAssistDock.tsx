import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  BellRing,
  Bot,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  Headphones,
  LayoutGrid,
  Lock,
  MailOpen,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  PackageSearch,
  PhoneCall,
  Pin,
  RotateCcw,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { resolveMediaUrl } from '../lib/media';
import { getTierPriceRange, type VolumePriceTier } from '../lib/pricing';
import {
  claimDailyQuestReward,
  DAILY_QUEST_REWARD_CODE,
  DAILY_QUEST_STEPS,
  DAILY_QUEST_TARGET,
  getDailyQuestState,
  subscribeDailyQuest,
  type DailyQuestState,
} from '../lib/dailyQuestEngine';
import { prefetchRoute } from '../lib/routePrefetch';
import { TOTAL_GAMES_COUNT } from '../lib/gamesCatalog';
import { encodeGiftQueryPayload } from '../lib/growthCloudService';
import {
  DEFAULT_HUB_PINS,
  loadHubPinnedIds,
  MAX_HUB_PINS,
  moveHubPin,
  PIN_PRESET_PACKS,
  PINNABLE_UTILITIES_CATALOG,
  type PinnableCategory,
  saveHubPinnedIds,
  subscribeHubPins,
  toggleHubPinById,
} from '../lib/pinnedUtilities';
import LiveSupportChatPanel from './LiveSupportChatPanel';
import SmartEcosystemNavigatorModal from './SmartEcosystemNavigatorModal';

interface RecommendedProductCard {
  id: number;
  slug: string;
  sku: string;
  sub_category?: string;
  category: string;
  name_vi: string;
  name_en: string;
  price_vnd: number;
  price_usd: number;
  image_key: string;
  tasting_notes_vi?: string;
  tasting_notes_en?: string;
  pricing_tiers?: VolumePriceTier[];
  variants?: Array<{ label: string; priceVnd: number; priceUsd: number }>;
  to: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  recommendedProducts?: RecommendedProductCard[];
  quickLinks?: Array<{ label: string; to: string }>;
  followUpPrompts?: string[];
}

const RecommendedProductStrip: React.FC<{
  products: RecommendedProductCard[];
  lang: 'vi' | 'en';
  t: (vi: string, en: string) => string;
  localePath: (p: string) => string;
  formatPrice: (vnd: number, usd?: number) => string;
  onAdd: (p: RecommendedProductCard) => void;
  onNavigate: () => void;
}> = ({ products, lang, t, localePath, formatPrice, onAdd, onNavigate }) => {
  const stripRef = useRef<HTMLDivElement | null>(null);

  const scrollByAmount = (delta: number) => {
    stripRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="w-full space-y-1">
      {products.length > 1 && (
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[10px] font-semibold text-[#202020]/55 dark:text-[#F1EFEA]/55">
            {t(`Gợi ý (${products.length} sản phẩm)`, `Suggested (${products.length})`)}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollByAmount(-220)}
              aria-label={t('Sản phẩm trước', 'Previous product')}
              className="w-5 h-5 rounded-full bg-white dark:bg-[#16221C] border border-[#00552B]/25 dark:border-[#C6A667]/30 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount(220)}
              aria-label={t('Sản phẩm tiếp theo', 'Next product')}
              className="w-5 h-5 rounded-full bg-white dark:bg-[#16221C] border border-[#00552B]/25 dark:border-[#C6A667]/30 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
      <div
        ref={stripRef}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && stripRef.current) {
            stripRef.current.scrollLeft += e.deltaY;
          }
        }}
        className="w-full flex items-stretch gap-1.5 overflow-x-auto pb-1 scroll-smooth select-none"
      >
        {products.map((p) => {
          const range = getTierPriceRange(p.pricing_tiers);
          return (
            <div
              key={p.slug}
              className="w-[215px] shrink-0 bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/25 rounded-lg p-1.5 flex items-center gap-2 shadow-2xs"
            >
              <Link to={localePath(p.to)} onClick={onNavigate} className="shrink-0">
                <img
                  src={resolveMediaUrl(p.image_key)}
                  alt={lang === 'en' ? p.name_en : p.name_vi}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-lg object-cover border border-[#202020]/10 dark:border-white/15 bg-[#F4F1EA]"
                />
              </Link>
              <div className="flex-1 min-w-0">
                <Link
                  to={localePath(p.to)}
                  onClick={onNavigate}
                  className="block text-[11px] font-bold leading-tight text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] truncate"
                  title={lang === 'en' ? p.name_en : p.name_vi}
                >
                  {lang === 'en' ? p.name_en : p.name_vi}
                </Link>
                <p className="text-[10px] font-mono text-[#00552B] dark:text-[#C6A667] font-semibold tabular-nums truncate mt-0.5">
                  {range
                    ? `${t('Từ', 'From')} ${formatPrice(range.minVnd, range.minUsd)}/kg`
                    : formatPrice(p.price_vnd, p.price_usd)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAdd(p)}
                title={t('Thêm vào giỏ hàng', 'Add to cart')}
                className="px-2 py-1.5 rounded-md bg-[#00552B] hover:bg-[#003D25] text-white font-semibold text-[10px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-3 h-3" />
                <span>{t('Mua', 'Add')}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const FloatingAssistDock: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { apiFetch, settings, formatPrice, addToCart, showToast, setPendingVoucherCode, user } = useStore();
  const { pathname } = useLocation();

  const [showScrollTop, setShowScrollTop] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [hubTab, setHubTab] = useState<'tools' | 'gift' | 'calendar' | 'quest'>('tools');
  const [scrollingDown, setScrollingDown] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMode, setChatMode] = useState<'ai' | 'live_cskh'>('ai');
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [quest, setQuest] = useState<DailyQuestState>(() => getDailyQuestState());

  // Pinned favorite utilities inside ROAR Hub (max 6 quick-launch shortcuts, synced globally)
  const [pinnedHubIds, setPinnedHubIds] = useState<string[]>(() => loadHubPinnedIds());
  const [editingPins, setEditingPins] = useState(false);
  const [pinCatFilter, setPinCatFilter] = useState<'all' | PinnableCategory>('all');
  const [pinSearch, setPinSearch] = useState('');

  useEffect(() => subscribeHubPins(setPinnedHubIds), []);

  const togglePinHubTool = (toolId: string) => {
    const res = toggleHubPinById(toolId);
    if (res.limitReached) {
      showToast(
        t(
          `Tối đa ${MAX_HUB_PINS} tiện ích ghim nhanh — hãy bỏ ghim 1 mục trước.`,
          `Max ${MAX_HUB_PINS} pinned shortcuts — unpin one first.`
        )
      );
      return;
    }
    setPinnedHubIds(res.next);
  };

  const handleMoveHubPin = (toolId: string, dir: -1 | 1) => {
    setPinnedHubIds(moveHubPin(toolId, dir));
  };

  const handleApplyPinPreset = (ids: string[], label: string) => {
    setPinnedHubIds(saveHubPinnedIds(ids));
    showToast(t(`Đã áp dụng bộ ghim "${label}"!`, `Applied "${label}" pin preset!`));
  };

  const isManager = user?.role === 'admin' || user?.role === 'b2b_partner';

  const filteredPinnableTools = PINNABLE_UTILITIES_CATALOG.filter((item) => {
    if (item.managerOnly && !isManager) return false;
    if (pinCatFilter !== 'all' && item.category !== pinCatFilter) return false;
    const q = pinSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.labelVi.toLowerCase().includes(q) ||
      item.labelEn.toLowerCase().includes(q) ||
      item.tagVi.toLowerCase().includes(q)
    );
  });

  // Quick Wax-Seal Gift Card Creator inside ROAR Hub
  const HUB_GIFT_THEMES = [
    { code: 'black_gold', legacy: 'gold' as const, labelVi: 'Đen Vàng', labelEn: 'Black Gold', bg: '#141210', accent: '#C6A667', audioMood: 'roastery_lounge' },
    { code: 'forest_green', legacy: 'emerald' as const, labelVi: 'Xanh ROAR', labelEn: 'ROAR Green', bg: '#004225', accent: '#E6C987', audioMood: 'morning_jazz' },
    { code: 'warm_ivory', legacy: 'cream' as const, labelVi: 'Kem Cổ Điển', labelEn: 'Warm Ivory', bg: '#F3ECE0', accent: '#8B6B38', audioMood: 'gentle_acoustic' },
    { code: 'lunar_new_year', legacy: 'gold' as const, labelVi: 'Đỏ Phúc Lộc', labelEn: 'Crimson', bg: '#6D171B', accent: '#E5BE67', audioMood: 'festive_chime' },
  ];
  const [giftRecipient, setGiftRecipient] = useState('');
  const [giftSender, setGiftSender] = useState('');
  const [giftMessage, setGiftMessage] = useState('');
  const [giftTheme, setGiftTheme] = useState('black_gold');
  const [giftPin, setGiftPin] = useState('');
  const [giftPinHint, setGiftPinHint] = useState('');
  const [giftShowPin, setGiftShowPin] = useState(false);
  const [giftSubmitting, setGiftSubmitting] = useState(false);
  const [giftError, setGiftError] = useState('');
  const [giftCopied, setGiftCopied] = useState<'link' | 'pin' | null>(null);
  const [giftCreated, setGiftCreated] = useState<{
    giftId: string;
    sharePath: string;
    shareUrl: string;
    recipientName: string;
    pin: string;
    pinHint: string;
  } | null>(null);

  useEffect(() => {
    if (user?.fullName && !giftSender) {
      setGiftSender(user.fullName);
    }
  }, [user?.fullName]);

  const handleCreateHubGift = async (e: React.FormEvent) => {
    e.preventDefault();
    setGiftError('');
    const cleanRecipient = giftRecipient.trim();
    const cleanMessage = giftMessage.trim();
    const cleanPin = giftPin.trim();
    if (!cleanRecipient) {
      setGiftError(t('Vui lòng nhập tên người nhận thiệp.', 'Please enter the recipient name.'));
      return;
    }
    if (!cleanMessage) {
      setGiftError(t('Vui lòng nhập lời chúc gửi tặng.', 'Please enter a greeting message.'));
      return;
    }
    if (cleanPin && !/^[0-9]{4,8}$/.test(cleanPin)) {
      setGiftError(t('Mã PIN cần từ 4 đến 8 chữ số (chỉ số 0–9).', 'PIN must be 4 to 8 numeric digits.'));
      return;
    }

    const themeObj = HUB_GIFT_THEMES.find((th) => th.code === giftTheme) || HUB_GIFT_THEMES[0];
    const resolvedSender = giftSender.trim() || user?.fullName || t('Người bạn từ ROAR COFFEE', 'Your ROAR COFFEE Friend');
    const resolvedTitle = t('Thiệp Sáp Vàng ROAR COFFEE', 'ROAR COFFEE Wax-Seal Card');

    setGiftSubmitting(true);
    try {
      const payload = {
        senderName: resolvedSender,
        senderIdentityMode: 'visible',
        senderHint: '',
        recipientName: cleanRecipient,
        occasionCode: 'just_because',
        customOccasion: '',
        templateCode: themeObj.code,
        personalityId: null,
        sealCode: 'roar_crest',
        sealFinish: 'antique_gold',
        sealMonogram: '',
        sealEffect3d: true,
        cardTitle: resolvedTitle,
        message: cleanMessage,
        signature: t('Thân mến,', 'Warmly,'),
        secretMessage: '',
        language: lang,
        openAt: null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh',
        pin: cleanPin,
        pinHint: cleanPin ? giftPinHint.trim() : '',
        expiresAt: null,
        maxViews: null,
        referralCode: null,
        attachmentImageUrl: '',
        attachmentAudioUrl: '',
        attachmentVideoUrl: '',
        audioMood: themeObj.audioMood,
        giftMode: 'greeting_only',
        voucherCode: '',
        productSlugs: [],
      };

      const res = await apiFetch('/api/gift/cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.giftId) {
        setGiftError(data?.error || t('Không thể đóng dấu sáp lúc này. Vui lòng thử lại.', 'Could not seal card right now.'));
        return;
      }

      const id = String(data.giftId);
      let sharePath = `/gift/${encodeURIComponent(id)}`;
      if (!cleanPin) {
        const compact = encodeGiftQueryPayload({
          giftToken: id,
          senderName: resolvedSender,
          recipientName: cleanRecipient,
          message: cleanMessage,
          cardTheme: themeObj.legacy,
          voucherCode: '',
          giftSummaryVi: resolvedTitle,
          giftSummaryEn: resolvedTitle,
          productSlugs: [],
          audioMood: themeObj.audioMood,
          openedCount: 0,
        });
        if (compact) sharePath = `/gift/${encodeURIComponent(id)}?g=${encodeURIComponent(compact)}`;
      }
      const shareUrl = `${window.location.origin}${localePath(sharePath)}`;
      setGiftCreated({
        giftId: id,
        sharePath,
        shareUrl,
        recipientName: cleanRecipient,
        pin: cleanPin,
        pinHint: cleanPin ? giftPinHint.trim() : '',
      });
      showToast(t('Đã đóng dấu sáp vàng! Link thiệp đã sẵn sàng chia sẻ.', 'Wax seal stamped! Your card link is ready.'));
    } catch {
      setGiftError(t('Lỗi kết nối khi tạo thiệp. Vui lòng thử lại.', 'Connection error while creating card.'));
    } finally {
      setGiftSubmitting(false);
    }
  };

  const handleCopyHubGift = (withPin: boolean) => {
    if (!giftCreated) return;
    const text = withPin && giftCreated.pin
      ? t(
          `Gửi ${giftCreated.recipientName} một tấm thiệp sáp vàng từ ROAR COFFEE:\n${giftCreated.shareUrl}\nMã PIN mở thiệp: ${giftCreated.pin}${giftCreated.pinHint ? ` (Gợi ý: ${giftCreated.pinHint})` : ''}`,
          `A ROAR COFFEE wax-seal card for ${giftCreated.recipientName}:\n${giftCreated.shareUrl}\nUnlock PIN: ${giftCreated.pin}${giftCreated.pinHint ? ` (Hint: ${giftCreated.pinHint})` : ''}`
        )
      : giftCreated.shareUrl;
    navigator.clipboard?.writeText(text).catch(() => {});
    setGiftCopied(withPin ? 'pin' : 'link');
    showToast(withPin ? t('Đã copy Link kèm mã PIN!', 'Copied Link + PIN!') : t('Đã copy đường link thiệp!', 'Copied card link!'));
    window.setTimeout(() => setGiftCopied(null), 1800);
  };

  // Quick Calendar / Schedule Creator inside ROAR Hub
  interface HubScheduleItem {
    id: string;
    title: string;
    date: string;
    time: string;
    note: string;
  }
  const HUB_CAL_KEY = 'roar_hub_quick_calendar_v1';
  const [calTitle, setCalTitle] = useState('');
  const [calDate, setCalDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [calTime, setCalTime] = useState('09:00');
  const [calNote, setCalNote] = useState('');
  const [calItems, setCalItems] = useState<HubScheduleItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(HUB_CAL_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const persistCalItems = (next: HubScheduleItem[]) => {
    setCalItems(next);
    try {
      window.localStorage.setItem(HUB_CAL_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  };

  const handleAddHubEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = calTitle.trim();
    if (!cleanTitle || !calDate) {
      showToast(t('Vui lòng nhập tiêu đề và chọn ngày hẹn.', 'Please enter an event title and date.'));
      return;
    }
    const item: HubScheduleItem = {
      id: `cal-${Date.now()}`,
      title: cleanTitle,
      date: calDate,
      time: calTime || '09:00',
      note: calNote.trim(),
    };
    persistCalItems([item, ...calItems].slice(0, 30));
    setCalTitle('');
    setCalNote('');
    showToast(t('Đã tạo lịch hẹn vào ROAR Hub!', 'Saved schedule to ROAR Hub!'));
  };

  const formatIcsStamp = (dateStr: string, timeStr: string, addHours = 0) => {
    const [y, m, d] = dateStr.split('-').map((n) => Number(n) || 1);
    const [hh, mm] = (timeStr || '09:00').split(':').map((n) => Number(n) || 0);
    const dt = new Date(y, m - 1, d, hh + addHours, mm, 0);
    const pad = (v: number) => String(v).padStart(2, '0');
    return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
  };

  const handleDownloadIcs = (ev: HubScheduleItem) => {
    const start = formatIcsStamp(ev.date, ev.time, 0);
    const end = formatIcsStamp(ev.date, ev.time, 1);
    const esc = (s: string) => s.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//ROAR COFFEE//ROAR Hub Scheduler//VI',
      'BEGIN:VEVENT',
      `UID:${ev.id}@roarcoffee.vn`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${esc(ev.title)}`,
      `DESCRIPTION:${esc(ev.note || 'Tạo từ ROAR Hub · roarcoffee.vn')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roar-lich-${ev.date}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(t('Đã tải file lịch .ICS (mở được trên iPhone/Android/Outlook)!', 'Downloaded .ICS calendar file!'));
  };

  const buildGoogleCalUrl = (ev: HubScheduleItem) => {
    const start = formatIcsStamp(ev.date, ev.time, 0);
    const end = formatIcsStamp(ev.date, ev.time, 1);
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: ev.title,
      dates: `${start}/${end}`,
      details: ev.note || 'Tạo từ ROAR Hub · roarcoffee.vn',
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  };
  const makeWelcomeMessage = (curLang: 'vi' | 'en'): ChatMessage => ({
    id: `welcome-${Date.now()}`,
    role: 'assistant',
    text:
      curLang === 'en'
        ? "Hi! I'm ROAR AI 👋 Ask me anything — coffee taste advice, brewing recipes, caffeine tips, wholesale quotes, promotions, or anything on ROAR COFFEE®."
        : 'Chào bạn! Mình là ROAR AI 👋 Bạn cứ hỏi bất cứ điều gì nhé — từ chọn gu cà phê, cách pha ngon, giải đáp caffeine/sức khỏe đến báo giá sỉ, ưu đãi hay mọi thông tin trên ROAR COFFEE®.',
  });

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listeningVoice, setListeningVoice] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [makeWelcomeMessage(lang)]);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const speechRecRef = useRef<any>(null);

  const stopVoiceInput = () => {
    try {
      speechRecRef.current?.stop?.();
    } catch {
      // ignore stop errors
    }
    speechRecRef.current = null;
    setListeningVoice(false);
  };

  const toggleVoiceInput = () => {
    if (listeningVoice) {
      stopVoiceInput();
      return;
    }
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast(
        t(
          'Trình duyệt hiện tại chưa hỗ trợ nhập giọng nói (hãy dùng Chrome/Safari/Edge).',
          'Voice input is not supported on this browser (try Chrome/Safari/Edge).'
        )
      );
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = lang === 'en' ? 'en-US' : 'vi-VN';
      rec.continuous = false;
      rec.interimResults = true;
      rec.onstart = () => setListeningVoice(true);
      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i]?.[0]?.transcript || '';
        }
        if (transcript.trim()) {
          setInput(transcript.trim());
        }
      };
      rec.onerror = () => {
        setListeningVoice(false);
        speechRecRef.current = null;
      };
      rec.onend = () => {
        setListeningVoice(false);
        speechRecRef.current = null;
        window.setTimeout(() => chatInputRef.current?.focus(), 40);
      };
      speechRecRef.current = rec;
      rec.start();
    } catch {
      setListeningVoice(false);
    }
  };

  useEffect(() => {
    if (!chatOpen && listeningVoice) {
      stopVoiceInput();
    }
  }, [chatOpen, listeningVoice]);

  useEffect(() => () => stopVoiceInput(), []);

  const renderChatText = (raw: string) => {
    const lines = String(raw || '').split('\n');
    const renderInline = (line: string, keyPrefix: string) => {
      const parts = line.split(/(\*\*[^*]+\*\*)/g);
      return parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={`${keyPrefix}-b-${i}`} className="font-bold">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={`${keyPrefix}-t-${i}`}>{part}</React.Fragment>;
      });
    };

    return (
      <div className="space-y-1.5">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={`sp-${idx}`} className="h-1" />;
          const headingMatch = trimmed.match(/^#{1,3}\s+(.*)$/);
          if (headingMatch) {
            return (
              <p key={`h-${idx}`} className="font-bold text-[#00552B] dark:text-[#C6A667] pt-0.5">
                {renderInline(headingMatch[1], `h-${idx}`)}
              </p>
            );
          }
          const bulletMatch = trimmed.match(/^([•\-\*]|\d+\.)\s+(.*)$/);
          if (bulletMatch) {
            return (
              <div key={`li-${idx}`} className="flex items-start gap-1.5 pl-0.5">
                <span className="text-[#00552B] dark:text-[#C6A667] font-bold shrink-0">
                  {bulletMatch[1] === '-' || bulletMatch[1] === '*' ? '•' : bulletMatch[1]}
                </span>
                <span className="min-w-0 flex-1">{renderInline(bulletMatch[2], `li-${idx}`)}</span>
              </div>
            );
          }
          return (
            <p key={`p-${idx}`} className="leading-relaxed">
              {renderInline(trimmed, `p-${idx}`)}
            </p>
          );
        })}
      </div>
    );
  };

  const resetChat = () => {
    if (sending) return;
    setMessages([makeWelcomeMessage(lang)]);
    setInput('');
    window.setTimeout(() => chatInputRef.current?.focus(), 60);
  };

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    const unsub = subscribeDailyQuest((st) => setQuest(st));
    return unsub;
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setShowScrollTop(y > 260);
      if (y > lastScrollYRef.current + 18 && y > 120) {
        setScrollingDown(true);
        setHubOpen(false);
      } else if (y < lastScrollYRef.current - 12 || y <= 80) {
        setScrollingDown(false);
      }
      lastScrollYRef.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (chatOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, chatOpen]);

  // Hide floating dock inside Admin CMS
  if (pathname.includes('/admin')) return null;

  const hotlineRaw = (settings.hotline || settings.contact_phone || '0904313192').replace(/\s+/g, '');
  const zaloPhone = (settings.zalo_phone || hotlineRaw).replace(/\D/g, '') || '0904313192';

  const quickPrompts =
    lang === 'en'
      ? [
          'Sleepy morning — what wakes me up without caffeine jitters?',
          'Recommend a bold Vietnamese Phin coffee',
          'Quote 25kg Roasted Coffee Beans S18',
          'How to brew smooth Phin without sourness?',
        ]
      : [
          'Sáng buồn ngủ, uống gì tỉnh táo mà không say cafein?',
          'Tư vấn gu cà phê pha Phin đậm thơm',
          'Báo giá 25kg Hạt rang S18 cho quán',
          'Cách pha Phin ngon không bị chua hay đắng gắt',
        ];

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setInput('');

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setSending(true);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 50000);
    try {
      const res = await apiFetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: text,
          lang,
          currentPath: pathname,
          history: nextHistory
            .filter((m) => !m.id.startsWith('welcome'))
            .slice(-10)
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      window.clearTimeout(timer);
      const d = await res.json().catch(() => ({}));
      const reply =
        d.reply ||
        t(
          'Xin lỗi, hệ thống AI đang bận. Bạn có thể liên hệ trực tiếp qua Zalo hoặc Hotline nhé!',
          'Sorry, ROAR AI is briefly busy. Feel free to reach us via Zalo or Hotline!'
        );
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply,
          recommendedProducts: Array.isArray(d.recommendedProducts) ? d.recommendedProducts : [],
          quickLinks: Array.isArray(d.quickLinks) ? d.quickLinks : [],
          followUpPrompts: Array.isArray(d.followUpPrompts) ? d.followUpPrompts : [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: t('Không thể kết nối AI lúc này. Vui lòng thử lại sau giây lát.', 'Unable to reach AI right now. Please try again.'),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* AI Chat Panel */}
      {chatOpen && (
        <div className="fixed bottom-[calc(124px+var(--roar-unfinished-bar-h,0px)+env(safe-area-inset-bottom,0px))] lg:bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[395px] max-h-[76vh] bg-white dark:bg-[#131F19] border border-[#00552B]/25 dark:border-[#C6A667]/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-[#003D25] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#C6A667] text-[#111111] flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{t('ROAR AI · Trợ lý Toàn diện', 'ROAR AI · Smart Assistant')}</p>
                <p className="text-[10px] text-[#C6A667] truncate">
                  {t('Hỏi đáp & tư vấn tự nhiên 24/7', 'Natural Q&A & 24/7 Coffee Advisor')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {chatMode === 'ai' && messages.length > 1 && (
                <button
                  type="button"
                  onClick={resetChat}
                  title={t('Cuộc trò chuyện mới', 'New conversation')}
                  className="p-1.5 rounded-lg hover:bg-white/15 text-white/85 hover:text-white cursor-pointer"
                  aria-label={t('Bắt đầu cuộc trò chuyện mới', 'Start new chat')}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                aria-label={t('Đóng khung chat AI', 'Close AI chat')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mode Switcher: AI Assistant vs Real-Time Live CSKH */}
          <div className="grid grid-cols-2 border-b border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0E1512] p-1 gap-1">
            <button
              type="button"
              onClick={() => setChatMode('ai')}
              className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                chatMode === 'ai'
                  ? 'bg-[#00552B] text-white'
                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:bg-white/70 dark:hover:bg-white/5'
              }`}
            >
              {t('ROAR AI Toàn diện', 'ROAR AI Assistant')}
            </button>
            <button
              type="button"
              onClick={() => setChatMode('live_cskh')}
              className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                chatMode === 'live_cskh'
                  ? 'bg-[#00552B] text-white'
                  : 'text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:bg-white/70 dark:hover:bg-white/5'
              }`}
            >
              {t('Chat CSKH Trực Tiếp', 'Live Support Chat')}
            </button>
          </div>

          {chatMode === 'live_cskh' ? (
            <div className="p-2 bg-[#F8F5EF]/60 dark:bg-[#0E1512]">
              <LiveSupportChatPanel compact onActionTriggered={() => setChatOpen(false)} />
            </div>
          ) : (
            <>
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs bg-[#F8F5EF]/60 dark:bg-[#0E1512]">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} gap-2`}>
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#00552B] text-white rounded-br-sm whitespace-pre-line'
                      : 'bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/10 dark:border-white/10 rounded-bl-sm'
                  }`}
                >
                  {m.role === 'assistant' ? renderChatText(m.text) : m.text}
                </div>

                {/* Compact Horizontal Product Recommendation Strip */}
                {m.role === 'assistant' && m.recommendedProducts && m.recommendedProducts.length > 0 && (
                  <RecommendedProductStrip
                    products={m.recommendedProducts}
                    lang={lang}
                    t={t}
                    localePath={localePath}
                    formatPrice={formatPrice}
                    onNavigate={() => setChatOpen(false)}
                    onAdd={(p) => {
                      const isKg = (p.pricing_tiers?.length || 0) > 0;
                      const firstVar = p.variants?.[0];
                      addToCart({
                        productId: p.id,
                        slug: p.slug,
                        sku: p.sku,
                        nameVi: p.name_vi,
                        nameEn: p.name_en,
                        variantLabel: isKg ? '1 kg' : firstVar?.label || 'Standard',
                        unitPriceVnd: isKg ? p.pricing_tiers?.[0]?.priceVnd || p.price_vnd : firstVar?.priceVnd || p.price_vnd,
                        unitPriceUsd: isKg ? p.pricing_tiers?.[0]?.priceUsd || p.price_usd : firstVar?.priceUsd || p.price_usd,
                        quantity: 1,
                        imageKey: p.image_key,
                        unit: isKg ? 'kg' : 'unit',
                        pricingTiers: isKg ? p.pricing_tiers : undefined,
                      });
                      showToast(t(`Đã thêm ${p.name_vi} vào giỏ`, `Added ${p.name_en} to cart`));
                    }}
                  />
                )}

                {/* Quick Navigation Links */}
                {m.role === 'assistant' && m.quickLinks && m.quickLinks.length > 0 && (
                  <div className="flex flex-wrap gap-1 max-w-[94%]">
                    {m.quickLinks.map((ql) => (
                      <Link
                        key={ql.to}
                        to={localePath(ql.to)}
                        onClick={() => setChatOpen(false)}
                        className="px-2 py-0.5 rounded-md bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] font-semibold text-[10px] inline-flex items-center gap-1 hover:underline"
                      >
                        <span>{ql.label}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </Link>
                    ))}
                  </div>
                )}

                {/* Contextual Follow-Up Question Suggestions */}
                {m.role === 'assistant' && m.followUpPrompts && m.followUpPrompts.length > 0 && (
                  <div className="flex flex-wrap gap-1 max-w-[96%]">
                    {m.followUpPrompts.slice(0, 3).map((fp) => (
                      <button
                        key={fp}
                        type="button"
                        disabled={sending}
                        onClick={() => sendMessage(fp)}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-[#16221C] hover:bg-[#00552B]/8 dark:hover:bg-white/10 text-[#202020]/80 dark:text-[#F1EFEA]/85 border border-[#202020]/12 dark:border-white/15 text-[10px] font-medium text-left transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {fp}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 rounded-2xl rounded-bl-sm px-3.5 py-2 text-[#202020]/60 dark:text-[#F1EFEA]/60 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#C6A667] animate-spin" />
                  <span>{t('ROAR AI đang trả lời...', 'ROAR AI is typing...')}</span>
                </div>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Starter Prompts — shown cleanly before first question */}
          {messages.length <= 1 && (
            <div className="px-3 py-2 bg-white dark:bg-[#131F19] border-t border-[#202020]/10 dark:border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  disabled={sending}
                  onClick={() => sendMessage(qp)}
                  className="px-2.5 py-1 rounded-full bg-[#F8F5EF] dark:bg-white/10 hover:bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667] border border-[#00552B]/15 dark:border-[#C6A667]/25 text-[10px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {qp}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (listeningVoice) stopVoiceInput();
              sendMessage();
            }}
            className="p-2.5 bg-white dark:bg-[#131F19] border-t border-[#202020]/10 dark:border-white/10 flex items-center gap-1.5"
          >
            <input
              ref={chatInputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                listeningVoice
                  ? t('Đang nghe bạn nói...', 'Listening...')
                  : t('Nhập hoặc bấm micro để hỏi ROAR AI...', 'Type or tap mic to ask ROAR AI...')
              }
              className="flex-1 min-w-0 bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-xl px-3 py-2 text-xs text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
            />
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={sending}
              title={
                listeningVoice
                  ? t('Dừng ghi âm giọng nói', 'Stop voice input')
                  : t('Hỏi bằng giọng nói (Tiếng Việt / English)', 'Ask by voice')
              }
              aria-label={listeningVoice ? t('Dừng ghi âm', 'Stop listening') : t('Hỏi bằng giọng nói', 'Voice input')}
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40 ${
                listeningVoice
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#00552B] dark:text-[#C6A667] border border-[#202020]/15 dark:border-white/15 hover:bg-[#00552B]/10'
              }`}
            >
              {listeningVoice ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="w-9 h-9 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
              aria-label={t('Gửi tin nhắn', 'Send message')}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
            </>
          )}
        </div>
      )}

      {/* Unified ROAR Utility Dock (Desktop + Mobile — Zero Clutter) */}
      {!(pathname.includes('/play') || pathname.includes('/games') || pathname.includes('/roar-play')) && (() => {
        const completedCount = quest.completed.length;
        const cappedCount = Math.min(DAILY_QUEST_TARGET, completedCount);
        const readyToClaim = completedCount >= DAILY_QUEST_TARGET && !quest.claimed;
        const pct = Math.min(100, Math.round((cappedCount / DAILY_QUEST_TARGET) * 100));

        const handleClaimQuest = () => {
          const updated = claimDailyQuestReward();
          setQuest(updated);
          setPendingVoucherCode(DAILY_QUEST_REWARD_CODE);
          navigator.clipboard?.writeText(DAILY_QUEST_REWARD_CODE).catch(() => {});
          showToast(
            t(
              `🎉 Đã mở khóa & áp sẵn mã ${DAILY_QUEST_REWARD_CODE} (-10%) vào Giỏ hàng!`,
              `🎉 Unlocked & pre-applied ${DAILY_QUEST_REWARD_CODE} (-10%) in your Cart!`
            )
          );
        };

        return (
          <div
            data-floating-dock="true"
            className={`print:hidden fixed ${
              pathname.includes('/product/')
                ? 'bottom-[calc(134px+var(--roar-unfinished-bar-h,0px)+env(safe-area-inset-bottom,0px))]'
                : 'bottom-[calc(74px+var(--roar-unfinished-bar-h,0px)+env(safe-area-inset-bottom,0px))]'
            } lg:bottom-6 right-3.5 lg:right-5 z-40 flex flex-col items-end gap-2 transition-all duration-200 ${
              scrollingDown && !hubOpen && !chatOpen ? 'opacity-70 lg:opacity-90' : 'opacity-100'
            }`}
          >
            {/* Unified Command Hub Popover */}
            {hubOpen && (
              <div
                role="dialog"
                aria-label={t('Trung tâm Tiện ích & Nhiệm vụ ROAR', 'ROAR Utility & Daily Quest Hub')}
                className="mb-1.5 w-[min(calc(100vw-1.5rem),356px)] max-h-[min(74dvh,560px)] overflow-y-auto rounded-2xl bg-white/98 dark:bg-[#131F19]/98 backdrop-blur-md border border-[#202020]/12 dark:border-[#C6A667]/35 shadow-2xl text-xs"
              >
                {/* Segmented Header Tabs */}
                <div className="sticky top-0 z-10 p-1.5 bg-[#003D25] text-white grid grid-cols-4 gap-1">
                  <button
                    type="button"
                    onClick={() => setHubTab('tools')}
                    className={`min-h-[42px] py-1 px-1 rounded-lg text-[10px] font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors whitespace-nowrap ${
                      hubTab === 'tools'
                        ? 'bg-[#C6A667] text-[#111111]'
                        : 'text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('Tiện ích', 'Tools')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHubTab('gift')}
                    className={`min-h-[42px] py-1 px-1 rounded-lg text-[10px] font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors whitespace-nowrap ${
                      hubTab === 'gift'
                        ? 'bg-[#C6A667] text-[#111111]'
                        : 'text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('Tạo thiệp', 'Card')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHubTab('calendar')}
                    className={`min-h-[42px] py-1 px-1 rounded-lg text-[10px] font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors whitespace-nowrap ${
                      hubTab === 'calendar'
                        ? 'bg-[#C6A667] text-[#111111]'
                        : 'text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('Tạo lịch', 'Schedule')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHubTab('quest')}
                    className={`relative min-h-[42px] py-1 px-1 rounded-lg text-[10px] font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors whitespace-nowrap ${
                      hubTab === 'quest'
                        ? 'bg-[#C6A667] text-[#111111]'
                        : 'text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono tabular-nums">
                      {cappedCount}/{DAILY_QUEST_TARGET}
                    </span>
                    {readyToClaim && (
                      <span className="absolute top-1 right-1.5 w-2 h-2 rounded-full bg-red-500 shrink-0" />
                    )}
                  </button>
                </div>

                {hubTab === 'tools' ? (
                  <div className="p-2.5 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setHubOpen(false);
                        setChatMode('ai');
                        setChatOpen(true);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <MessageCircle className="w-4 h-4 text-[#C6A667] shrink-0" />
                        <span>{t('ROAR AI Toàn diện 24/7', 'ROAR AI Assistant 24/7')}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#C6A667] text-[#111111] text-[9px] font-extrabold">
                        AI
                      </span>
                    </button>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setHubOpen(false);
                          setChatMode('live_cskh');
                          setChatOpen(true);
                        }}
                        className="px-2.5 py-2 rounded-xl border border-[#00552B]/25 dark:border-[#C6A667]/30 bg-white dark:bg-[#16221C] hover:border-[#00552B] text-[#00552B] dark:text-[#E6C987] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Headphones className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t('CSKH Live', 'Live CSKH')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHubOpen(false);
                          setNavigatorOpen(true);
                        }}
                        className="px-2.5 py-2 rounded-xl border border-[#00552B]/25 dark:border-[#C6A667]/30 bg-white dark:bg-[#16221C] hover:border-[#00552B] text-[#00552B] dark:text-[#E6C987] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t('Tìm Nhanh', 'Navigator')}</span>
                      </button>
                    </div>

                    {/* Pinned Favorite Tools (1-Tap Launch & Full Customizer inside ROAR Hub) */}
                    <div className="rounded-xl bg-[#F8F5EF] dark:bg-white/5 border border-[#202020]/10 dark:border-white/10 p-2 space-y-2">
                      <div className="flex items-center justify-between gap-2 px-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                          <Pin className="w-3 h-3" />
                          {t(
                            `Tiện ích đã ghim (${pinnedHubIds.length}/${MAX_HUB_PINS})`,
                            `Pinned Tools (${pinnedHubIds.length}/${MAX_HUB_PINS})`
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingPins((v) => !v)}
                          className="text-[10px] font-semibold text-[#00552B] dark:text-[#E6C987] hover:underline cursor-pointer"
                        >
                          {editingPins ? t('Xong', 'Done') : t('Thay đổi ghim', 'Customize')}
                        </button>
                      </div>

                      {!editingPins ? (
                        pinnedHubIds.length > 0 ? (
                          <div className="grid grid-cols-2 gap-1.5">
                            {pinnedHubIds.map((pid) => {
                              const item = PINNABLE_UTILITIES_CATALOG.find((x) => x.id === pid);
                              if (!item || (item.managerOnly && !isManager)) return null;
                              return (
                                <Link
                                  key={item.id}
                                  to={localePath(item.path)}
                                  onClick={() => setHubOpen(false)}
                                  className="px-2 py-1.5 rounded-lg bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] dark:hover:border-[#C6A667] text-[11px] font-semibold text-[#202020] dark:text-[#F1EFEA] truncate flex items-center justify-between gap-1 transition-colors"
                                >
                                  <span className="truncate">{t(item.labelVi, item.labelEn)}</span>
                                  <ArrowRight className="w-3 h-3 shrink-0 opacity-45" />
                                </Link>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 px-1">
                            {t(
                              `Nhấn "Thay đổi ghim" để chọn tối đa ${MAX_HUB_PINS} tiện ích (Cá nhân, Cộng đồng, Quán, B2B).`,
                              `Tap "Customize" to pin up to ${MAX_HUB_PINS} daily or community tools.`
                            )}
                          </p>
                        )
                      ) : (
                        <div className="space-y-2">
                          {/* Current pinned list with reorder ↑/↓ and remove × */}
                          {pinnedHubIds.length > 0 && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between px-1">
                                <span className="text-[9.5px] font-bold uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55">
                                  {t('Thứ tự đang ghim', 'Pinned order')}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleApplyPinPreset(DEFAULT_HUB_PINS, t('Mặc định', 'Default'))}
                                  className="text-[9.5px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                                >
                                  {t('Mặc định', 'Reset')}
                                </button>
                              </div>
                              {pinnedHubIds.map((pid, idx) => {
                                const item = PINNABLE_UTILITIES_CATALOG.find((x) => x.id === pid);
                                if (!item || (item.managerOnly && !isManager)) return null;
                                return (
                                  <div
                                    key={`ord-${pid}`}
                                    className="px-2 py-1 rounded-lg bg-[#00552B]/10 dark:bg-[#00552B]/30 border border-[#00552B]/20 flex items-center justify-between gap-1 text-[10.5px]"
                                  >
                                    <span className="font-semibold truncate text-[#003D1F] dark:text-[#E6CB8A]">
                                      {idx + 1}. {t(item.labelVi, item.labelEn)}
                                    </span>
                                    <span className="inline-flex items-center gap-0.5 shrink-0">
                                      <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => handleMoveHubPin(pid, -1)}
                                        className="px-1 py-0.5 rounded bg-white/80 dark:bg-black/30 disabled:opacity-30 cursor-pointer text-[9.5px] font-bold"
                                        title={t('Đưa lên', 'Move up')}
                                      >
                                        ↑
                                      </button>
                                      <button
                                        type="button"
                                        disabled={idx === pinnedHubIds.length - 1}
                                        onClick={() => handleMoveHubPin(pid, 1)}
                                        className="px-1 py-0.5 rounded bg-white/80 dark:bg-black/30 disabled:opacity-30 cursor-pointer text-[9.5px] font-bold"
                                        title={t('Đưa xuống', 'Move down')}
                                      >
                                        ↓
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => togglePinHubTool(pid)}
                                        className="px-1 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-400 cursor-pointer text-[9.5px] font-bold"
                                        title={t('Bỏ ghim', 'Remove')}
                                      >
                                        ×
                                      </button>
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* 1-tap Preset Packs */}
                          <div className="flex flex-wrap gap-1">
                            {PIN_PRESET_PACKS.map((pack) => (
                              <button
                                key={pack.id}
                                type="button"
                                onClick={() => handleApplyPinPreset(pack.ids, t(pack.labelVi, pack.labelEn))}
                                className="px-2 py-0.5 rounded-md bg-[#C6A667]/20 hover:bg-[#C6A667]/35 text-[#003D1F] dark:text-[#E6CB8A] text-[9.5px] font-bold cursor-pointer"
                              >
                                ⚡ {t(pack.labelVi, pack.labelEn)}
                              </button>
                            ))}
                          </div>

                          {/* Search + Category Filter */}
                          <input
                            type="text"
                            value={pinSearch}
                            onChange={(e) => setPinSearch(e.target.value)}
                            placeholder={t('Tìm tiện ích để ghim...', 'Search tool to pin...')}
                            className="w-full px-2 py-1 rounded-lg bg-white dark:bg-[#131F19] border border-[#202020]/15 dark:border-white/15 text-[11px] focus:outline-none focus:border-[#00552B]"
                          />
                          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                            {([
                              { id: 'all', vi: 'Tất cả', en: 'All' },
                              { id: 'user', vi: 'Cá nhân', en: 'User' },
                              { id: 'community', vi: 'Cộng đồng', en: 'Community' },
                              { id: 'cafe', vi: 'Chủ quán', en: 'Café' },
                              { id: 'b2b', vi: 'B2B', en: 'B2B' },
                            ] as Array<{ id: 'all' | PinnableCategory; vi: string; en: string }>).map((cat) => (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => setPinCatFilter(cat.id)}
                                className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                                  pinCatFilter === cat.id
                                    ? 'bg-[#00552B] text-white'
                                    : 'bg-white dark:bg-[#131F19] text-[#202020]/70 dark:text-[#F1EFEA]/70'
                                }`}
                              >
                                {t(cat.vi, cat.en)}
                              </button>
                            ))}
                          </div>

                          {/* Catalog List */}
                          <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                            {filteredPinnableTools.map((item) => {
                              const isPinned = pinnedHubIds.includes(item.id);
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => togglePinHubTool(item.id)}
                                  className={`w-full px-2 py-1 rounded-lg text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                    isPinned
                                      ? 'bg-[#00552B] text-white font-semibold'
                                      : 'bg-white dark:bg-[#131F19] text-[#202020] dark:text-[#F1EFEA] hover:bg-[#00552B]/10'
                                  }`}
                                >
                                  <span className="truncate">
                                    {t(item.labelVi, item.labelEn)}{' '}
                                    <span className={`text-[9px] ${isPinned ? 'text-[#E6C987]' : 'opacity-55'}`}>
                                      · {t(item.tagVi, item.tagEn)}
                                    </span>
                                  </span>
                                  <span className="text-[10px] shrink-0">{isPinned ? '✓' : '+'}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setHubTab('gift')}
                      className="w-full px-3 py-2 rounded-xl bg-[#C6A667]/12 hover:bg-[#C6A667]/22 text-[#003D25] dark:text-[#E6C987] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Gift className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        <span>{t('Tạo Thiệp Sáp Vàng Nhanh', 'Quick Wax-Seal Gift Card')}</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setHubOpen(false);
                        window.dispatchEvent(new CustomEvent('roar-open-search'));
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-[#F8F5EF] dark:hover:bg-white/10 text-[#202020] dark:text-[#F1EFEA] font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Search className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        <span>{t('Tìm kiếm thông minh', 'Smart Instant Search')}</span>
                      </span>
                      <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-[#202020]/15 dark:border-white/15 opacity-60">
                        Ctrl+K
                      </kbd>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setHubOpen(false);
                        window.dispatchEvent(new CustomEvent('roar-open-chill-player'));
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-[#F8F5EF] dark:hover:bg-white/10 text-[#202020] dark:text-[#F1EFEA] font-medium flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Headphones className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                      <span>{t('Nhạc Quán ROAR Chill (14 bản)', 'ROAR Chill Audio (14 tracks)')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setHubOpen(false);
                        window.dispatchEvent(new CustomEvent('roar-open-focus-lounge'));
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-[#F8F5EF] dark:hover:bg-white/10 text-[#202020] dark:text-[#F1EFEA] font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Maximize2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        <span>{t('Phòng Tập Trung Sáng ROAR', 'ROAR Morning Focus Lounge')}</span>
                      </span>
                      <span className="text-[9px] font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667]">
                        25/50m
                      </span>
                    </button>

                    <Link
                      to={localePath('/lich-nhac-giong-noi')}
                      onMouseEnter={() => prefetchRoute('/lich-nhac-giong-noi')}
                      onClick={() => setHubOpen(false)}
                      className="w-full px-3 py-2 rounded-xl hover:bg-[#F8F5EF] dark:hover:bg-white/10 text-[#202020] dark:text-[#F1EFEA] font-medium flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <BellRing className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        <span>{t('Lịch Nhắc & Giọng Nói ROAR', 'Smart Voice Reminders')}</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-45" />
                    </Link>

                    <Link
                      to={localePath('/play')}
                      onMouseEnter={() => prefetchRoute('/play')}
                      onClick={() => setHubOpen(false)}
                      className="w-full px-3 py-2 rounded-xl hover:bg-[#F8F5EF] dark:hover:bg-white/10 text-[#202020] dark:text-[#F1EFEA] font-medium flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Gamepad2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        <span>{t(`Sảnh ${TOTAL_GAMES_COUNT} Game Săn Quà`, `${TOTAL_GAMES_COUNT} Games Arena`)}</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-45" />
                    </Link>

                    <Link
                      to={localePath('/tra-cuu-don-hang')}
                      onMouseEnter={() => prefetchRoute('/tra-cuu-don-hang')}
                      onClick={() => setHubOpen(false)}
                      className="w-full px-3 py-2 rounded-xl hover:bg-[#F8F5EF] dark:hover:bg-white/10 text-[#202020] dark:text-[#F1EFEA] font-medium flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <PackageSearch className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        <span>{t('Tra cứu đơn hàng nhanh', 'Track Your Order')}</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-45" />
                    </Link>

                    <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#202020]/8 dark:border-white/10">
                      <a
                        href={`https://zalo.me/${zaloPhone}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setHubOpen(false)}
                        className="px-2.5 py-2 rounded-xl bg-[#0068FF]/10 hover:bg-[#0068FF]/18 text-[#0068FF] dark:text-[#66A8FF] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span>Chat Zalo</span>
                      </a>
                      <a
                        href={`tel:${hotlineRaw}`}
                        onClick={() => setHubOpen(false)}
                        className="px-2.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/18 text-red-600 dark:text-red-400 font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>{t('Gọi ngay', 'Hotline')}</span>
                      </a>
                    </div>
                  </div>
                ) : hubTab === 'gift' ? (
                  <div className="p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5" />
                        <span>{t('Tạo Thiệp Sáp Vàng Nhanh', 'Quick Wax-Seal Card')}</span>
                      </p>
                      <Link
                        to={localePath('/gift/studio')}
                        onMouseEnter={() => prefetchRoute('/gift/studio')}
                        onClick={() => setHubOpen(false)}
                        className="text-[10px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
                      >
                        {t('Studio đầy đủ →', 'Full Studio →')}
                      </Link>
                    </div>

                    {giftCreated ? (
                      <div className="space-y-2.5">
                        <div className="p-2.5 rounded-xl bg-[#00552B]/10 dark:bg-[#00552B]/30 border border-[#00552B]/25 dark:border-[#C6A667]/35 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#003D25] dark:text-[#E6C987]">
                            <CheckCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8] shrink-0" />
                            <span>{t('Đã niêm phong thiệp thành công!', 'Card sealed & ready to share!')}</span>
                          </div>
                          <p className="text-[11px] text-[#202020]/80 dark:text-[#F1EFEA]/80">
                            {t('Gửi tới:', 'To:')} <strong>{giftCreated.recipientName}</strong>
                            {giftCreated.pin && (
                              <span className="ml-1.5 font-mono text-[10px] text-[#00552B] dark:text-[#C6A667]">
                                · PIN: {giftCreated.pin}
                              </span>
                            )}
                          </p>
                          <div className="px-2 py-1.5 rounded-lg bg-white dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 font-mono text-[10px] truncate select-all text-[#202020]/80 dark:text-[#F1EFEA]/80">
                            {giftCreated.shareUrl}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyHubGift(false)}
                            className="py-2 px-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {giftCopied === 'link' ? <Check className="w-3.5 h-3.5 text-[#E6C987]" /> : <Copy className="w-3.5 h-3.5 text-[#E6C987]" />}
                            <span>{giftCopied === 'link' ? t('Đã copy', 'Copied') : t('Copy Link', 'Copy Link')}</span>
                          </button>
                          {giftCreated.pin ? (
                            <button
                              type="button"
                              onClick={() => handleCopyHubGift(true)}
                              className="py-2 px-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d4b67a] text-[#111111] font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              {giftCopied === 'pin' ? <Check className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                              <span>{giftCopied === 'pin' ? t('Đã copy', 'Copied') : t('Copy + PIN', 'Copy + PIN')}</span>
                            </button>
                          ) : (
                            <Link
                              to={localePath(giftCreated.sharePath)}
                              onClick={() => setHubOpen(false)}
                              className="py-2 px-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d4b67a] text-[#111111] font-bold text-[11px] inline-flex items-center justify-center gap-1.5"
                            >
                              <MailOpen className="w-3.5 h-3.5" />
                              <span>{t('Mở xem thử', 'Preview')}</span>
                            </Link>
                          )}
                        </div>

                        {giftCreated.pin && (
                          <Link
                            to={localePath(giftCreated.sharePath)}
                            onClick={() => setHubOpen(false)}
                            className="w-full py-2 px-2.5 rounded-xl border border-[#00552B]/25 dark:border-[#C6A667]/35 text-[#00552B] dark:text-[#E6C987] font-semibold text-[11px] inline-flex items-center justify-center gap-1.5 hover:bg-[#00552B]/5"
                          >
                            <MailOpen className="w-3.5 h-3.5" />
                            <span>{t('Mở xem thử bao thư', 'Preview Wax-Seal Envelope')}</span>
                          </Link>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setGiftCreated(null);
                            setGiftRecipient('');
                            setGiftMessage('');
                            setGiftPin('');
                            setGiftPinHint('');
                            setGiftError('');
                          }}
                          className="w-full py-1.5 rounded-lg text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                        >
                          {t('+ Tạo thêm tấm thiệp mới', '+ Create another card')}
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleCreateHubGift} className="space-y-2">
                        {/* Compact Theme Selector */}
                        <div className="grid grid-cols-4 gap-1">
                          {HUB_GIFT_THEMES.map((th) => {
                            const active = giftTheme === th.code;
                            return (
                              <button
                                key={th.code}
                                type="button"
                                onClick={() => setGiftTheme(th.code)}
                                className={`py-1.5 px-1 rounded-lg border text-[10px] font-semibold flex flex-col items-center gap-1 cursor-pointer transition-all ${
                                  active
                                    ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/8 dark:bg-[#C6A667]/15 text-[#003D25] dark:text-[#E6C987]'
                                    : 'border-[#202020]/12 dark:border-white/12 text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:border-[#00552B]/50'
                                }`}
                              >
                                <span
                                  className="w-4 h-4 rounded-full border border-black/15"
                                  style={{ background: `linear-gradient(135deg, ${th.bg} 55%, ${th.accent} 55%)` }}
                                />
                                <span className="truncate w-full text-center">{lang === 'en' ? th.labelEn : th.labelVi}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* 1-tap Greeting Presets */}
                        <div className="flex flex-wrap gap-1">
                          {[
                            {
                              label: t('Sinh nhật', 'Birthday'),
                              msg: t(
                                'Chúc mừng sinh nhật rực rỡ! Gửi bạn chút hương cà phê nguyên bản để ngày mới luôn ngập tràn năng lượng.',
                                'Happy Birthday! Sending you warm ROAR coffee energy for a bright year ahead.'
                              ),
                            },
                            {
                              label: t('Cảm ơn', 'Thank you'),
                              msg: t(
                                'Cảm ơn bạn đã luôn đồng hành cùng mình. Chúc bạn mỗi buổi sáng đều thật thư thái bên tách cà phê thơm.',
                                'Thank you for always being there. Wishing you calm mornings and great coffee.'
                              ),
                            },
                            {
                              label: t('Gửi năng lượng', 'Good vibes'),
                              msg: t(
                                'Gửi chút năng lượng đậm đà từ ROAR COFFEE — chúc bạn một ngày làm việc thật hứng khởi và suôn sẻ!',
                                'Sending bold ROAR COFFEE energy — wishing you an inspired and smooth day!'
                              ),
                            },
                            {
                              label: t('Chúc mừng', 'Congrats'),
                              msg: t(
                                'Chúc mừng cột mốc tuyệt vời của bạn! Mong mọi dự định sắp tới đều thăng hoa rực rỡ.',
                                'Congratulations on your milestone! Wishing you continued success ahead.'
                              ),
                            },
                          ].map((p) => (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => setGiftMessage(p.msg)}
                              className="px-2 py-1 rounded-md bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 text-[10px] font-semibold hover:border-[#00552B] dark:hover:border-[#C6A667] cursor-pointer"
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={giftRecipient}
                            onChange={(e) => setGiftRecipient(e.target.value)}
                            placeholder={t('Người nhận *', 'Recipient *')}
                            maxLength={60}
                            className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px] focus:outline-none focus:border-[#00552B]"
                          />
                          <input
                            type="text"
                            value={giftSender}
                            onChange={(e) => setGiftSender(e.target.value)}
                            placeholder={t('Người gửi', 'From (optional)')}
                            maxLength={60}
                            className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px] focus:outline-none focus:border-[#00552B]"
                          />
                        </div>

                        <textarea
                          rows={3}
                          value={giftMessage}
                          onChange={(e) => setGiftMessage(e.target.value)}
                          placeholder={t('Viết lời chúc của bạn (hoặc chạm mẫu nhanh ở trên)...', 'Write your message (or tap a quick preset above)...')}
                          maxLength={600}
                          className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px] leading-relaxed resize-none focus:outline-none focus:border-[#00552B]"
                        />

                        {/* Optional PIN Lock */}
                        <div className="space-y-1.5">
                          <div className="relative flex items-center">
                            <Lock className="w-3.5 h-3.5 text-[#00552B]/65 dark:text-[#C6A667]/75 absolute left-2.5 pointer-events-none" />
                            <input
                              type={giftShowPin ? 'text' : 'password'}
                              inputMode="numeric"
                              value={giftPin}
                              onChange={(e) => setGiftPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                              placeholder={t('Khóa PIN 4–8 số (tùy chọn)', 'Optional 4–8 digit PIN')}
                              maxLength={8}
                              className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px] font-mono tracking-wider focus:outline-none focus:border-[#00552B]"
                            />
                            {giftPin.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setGiftShowPin((s) => !s)}
                                aria-label={giftShowPin ? t('Ẩn mã PIN', 'Hide PIN') : t('Hiện mã PIN', 'Show PIN')}
                                className="absolute right-2 p-1 text-[#202020]/55 dark:text-[#F1EFEA]/55 hover:text-[#00552B] cursor-pointer"
                              >
                                {giftShowPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            )}
                          </div>
                          {giftPin.length > 0 && (
                            <input
                              type="text"
                              value={giftPinHint}
                              onChange={(e) => setGiftPinHint(e.target.value)}
                              placeholder={t('Gợi ý mã PIN (vd: ngày sinh của bạn)', 'PIN hint (e.g. your birthday)')}
                              maxLength={80}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px] focus:outline-none focus:border-[#00552B]"
                            />
                          )}
                        </div>

                        {giftError && (
                          <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                            {giftError}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={giftSubmitting}
                          className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Gift className="w-3.5 h-3.5 text-[#E6C987]" />
                          <span>
                            {giftSubmitting
                              ? t('Đang đóng dấu sáp...', 'Sealing card...')
                              : t('Đóng Dấu Sáp & Lấy Link', 'Seal Card & Get Link')}
                          </span>
                        </button>
                      </form>
                    )}
                  </div>
                ) : hubTab === 'calendar' ? (
                  <div className="p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-1.5">
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>{t('Tạo Lịch Hẹn & Nhắc Việc Nhanh', 'Quick Event & Reminder')}</span>
                      </p>
                      <Link
                        to={localePath('/gift/calendar')}
                        onClick={() => setHubOpen(false)}
                        className="text-[10px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                      >
                        {t('Lịch quà →', 'Gift Cal →')}
                      </Link>
                    </div>

                    {/* Quick 1-tap presets */}
                    <div className="flex flex-wrap gap-1">
                      {[
                        { label: t('☕ Hẹn cà phê', '☕ Coffee Meet'), title: t('Hẹn cà phê cùng bạn', 'Coffee catch-up') },
                        { label: t('🎁 Gửi thiệp', '🎁 Send Card'), title: t('Gửi thiệp sáp vàng ROAR', 'Send ROAR Wax-Seal Card') },
                        { label: t('📦 Nhập hạt', '📦 Restock'), title: t('Đặt hạt rang mộc ROAR cho quán', 'Restock ROAR coffee beans') },
                        { label: t('🤝 Họp B2B', '🤝 B2B Call'), title: t('Trao đổi hợp tác đối tác ROAR', 'ROAR B2B Partner Meeting') },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setCalTitle(p.title)}
                          className="px-2 py-1 rounded-md bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 text-[10px] font-semibold hover:border-[#00552B] dark:hover:border-[#C6A667] cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleAddHubEvent} className="space-y-2">
                      <input
                        type="text"
                        value={calTitle}
                        onChange={(e) => setCalTitle(e.target.value)}
                        placeholder={t('Tên lịch hẹn / lời nhắc...', 'Event or reminder title...')}
                        className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="date"
                          value={calDate}
                          onChange={(e) => setCalDate(e.target.value)}
                          className="px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px] font-mono"
                        />
                        <input
                          type="time"
                          value={calTime}
                          onChange={(e) => setCalTime(e.target.value)}
                          className="px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px] font-mono"
                        />
                      </div>
                      <input
                        type="text"
                        value={calNote}
                        onChange={(e) => setCalNote(e.target.value)}
                        placeholder={t('Ghi chú / địa điểm (tùy chọn)', 'Notes or location (optional)')}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px]"
                      />
                      <button
                        type="submit"
                        className="w-full py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5 text-[#E6C987]" />
                        <span>{t('Lưu vào Lịch ROAR Hub', 'Save to ROAR Hub')}</span>
                      </button>
                    </form>

                    {/* Saved schedules */}
                    <div className="space-y-1.5 pt-1 border-t border-[#202020]/10 dark:border-white/10">
                      <p className="text-[10px] font-semibold opacity-65">
                        {t(`Lịch đã tạo (${calItems.length})`, `Saved Schedules (${calItems.length})`)}
                      </p>
                      {calItems.length === 0 ? (
                        <p className="text-[11px] opacity-55 py-2 text-center">
                          {t('Chưa có lịch hẹn nào. Nhập phía trên để tạo nhanh!', 'No events yet. Add one above!')}
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                          {calItems.map((ev) => (
                            <div
                              key={ev.id}
                              className="p-2 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-1.5">
                                <div className="min-w-0">
                                  <p className="text-[11px] font-bold truncate">{ev.title}</p>
                                  <p className="text-[10px] font-mono opacity-70">
                                    {ev.date} · {ev.time}
                                  </p>
                                  {ev.note && <p className="text-[10px] opacity-65 truncate">{ev.note}</p>}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => persistCalItems(calItems.filter((x) => x.id !== ev.id))}
                                  aria-label={t('Xóa lịch', 'Delete event')}
                                  className="p-1 opacity-45 hover:opacity-100 hover:text-red-500 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDownloadIcs(ev)}
                                  className="flex-1 py-1 px-2 rounded-md bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 text-[10px] font-semibold inline-flex items-center justify-center gap-1 hover:border-[#00552B] cursor-pointer"
                                >
                                  <Download className="w-2.5 h-2.5" /> .ICS
                                </button>
                                <a
                                  href={buildGoogleCalUrl(ev)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex-1 py-1 px-2 rounded-md bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#E6C987] text-[10px] font-semibold inline-flex items-center justify-center gap-1 hover:underline"
                                >
                                  <span>Google Cal</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 space-y-2.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-[#003D25] dark:text-[#C6A667]">
                          {t('Hoàn thành 3 bước nhận Voucher -10%', 'Complete 3 steps for 10% Voucher')}
                        </span>
                        <span className="font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                          {cappedCount}/{DAILY_QUEST_TARGET}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {DAILY_QUEST_STEPS.map((st) => {
                        const done = quest.completed.includes(st.id);
                        return (
                          <Link
                            key={st.id}
                            to={localePath(st.path)}
                            onMouseEnter={() => prefetchRoute(st.path)}
                            onClick={() => setHubOpen(false)}
                            className={`flex items-start gap-2 p-2 rounded-xl border transition-colors ${
                              done
                                ? 'bg-[#00552B]/8 dark:bg-[#00552B]/25 border-[#00552B]/25 dark:border-[#C6A667]/35'
                                : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]'
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8] shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-[#202020]/30 dark:text-white/30 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p
                                className={`font-semibold leading-tight ${
                                  done
                                    ? 'text-[#003D25] dark:text-[#C6A667] line-through opacity-80'
                                    : 'text-[#202020] dark:text-[#F1EFEA]'
                                }`}
                              >
                                {lang === 'vi' ? st.titleVi : st.titleEn}
                              </p>
                              <p className="text-[10px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5 leading-snug">
                                {lang === 'vi' ? st.hintVi : st.hintEn}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>

                    {readyToClaim ? (
                      <button
                        type="button"
                        onClick={handleClaimQuest}
                        className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#00552B] to-[#003D25] hover:opacity-95 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                      >
                        <Gift className="w-4 h-4 text-[#C6A667]" />
                        <span>{t('Nhận mã giảm 10% ngay!', 'Claim 10% Voucher Now!')}</span>
                      </button>
                    ) : quest.claimed ? (
                      <div className="px-3 py-2 rounded-xl bg-[#C6A667]/15 border border-[#C6A667]/40 text-center font-semibold text-[#003D25] dark:text-[#F3D79B]">
                        ✓ {t(`Đã nhận mã ${DAILY_QUEST_REWARD_CODE} (Áp sẵn trong Giỏ)`, `Claimed ${DAILY_QUEST_REWARD_CODE} (Ready in Cart)`)}
                      </div>
                    ) : (
                      <p className="text-[10px] text-center text-[#202020]/55 dark:text-[#F1EFEA]/55">
                        {t(
                          `Còn ${DAILY_QUEST_TARGET - cappedCount} bước nữa để mở khóa mã giảm 10% hôm nay.`,
                          `${DAILY_QUEST_TARGET - cappedCount} more step(s) to unlock today's 10% reward.`
                        )}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Minimal Bottom-Right Action Row: Subtle ScrollTop + Single ROAR Hub Pill */}
            <div className="flex items-center gap-2">
              {showScrollTop && !hubOpen && !chatOpen && (
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  aria-label={t('Lên đầu trang', 'Scroll back to top')}
                  title={t('Lên đầu trang', 'Scroll to top')}
                  className="w-10 h-10 rounded-full bg-white/92 dark:bg-[#16221C]/92 backdrop-blur-sm text-[#00552B] dark:text-[#C6A667] border border-[#00552B]/25 dark:border-[#C6A667]/35 shadow-md hover:bg-[#00552B] hover:text-white transition-all flex items-center justify-center cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (chatOpen) {
                    setChatOpen(false);
                  } else {
                    setHubOpen((o) => !o);
                  }
                }}
                aria-expanded={hubOpen}
                aria-label={t('Mở Trung tâm Tiện ích & Nhiệm vụ ROAR', 'Open ROAR Utility & Quest Hub')}
                className="relative h-10 sm:h-11 px-3 sm:px-3.5 rounded-full bg-[#003D25] hover:bg-[#00552B] text-[#F8F5EF] border border-[#C6A667]/70 shadow-xl inline-flex items-center gap-2 cursor-pointer transition-all active:scale-95"
              >
                {hubOpen || chatOpen ? (
                  <X className="w-4 h-4 text-[#C6A667]" />
                ) : (
                  <LayoutGrid className="w-4 h-4 text-[#C6A667]" />
                )}
                <span className="hidden sm:inline text-xs font-bold tracking-tight whitespace-nowrap">
                  {hubOpen || chatOpen
                    ? t('Đóng', 'Close')
                    : readyToClaim
                    ? t('Nhận Quà Quest!', 'Claim Quest!')
                    : t('ROAR Hub', 'ROAR Hub')}
                </span>
                {!hubOpen && !chatOpen && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold leading-none tabular-nums ${
                      readyToClaim
                        ? 'bg-red-500 text-white'
                        : 'bg-[#C6A667] text-[#111111]'
                    }`}
                  >
                    {readyToClaim ? '🎁' : `${cappedCount}/${DAILY_QUEST_TARGET}`}
                  </span>
                )}
              </button>
            </div>
          </div>
        );
      })()}
      <SmartEcosystemNavigatorModal open={navigatorOpen} onClose={() => setNavigatorOpen(false)} />
    </>
  );
};

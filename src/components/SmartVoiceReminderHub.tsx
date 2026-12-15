import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarPlus,
  Clock,
  Cloud,
  Coffee,
  Droplets,
  Flame,
  Mic,
  Moon,
  Package,
  Play,
  Plus,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { completeQuestStep } from '../lib/dailyQuestEngine';
import { useUserToolCloudSync } from '../lib/userToolCloudSync';
import {
  ALL_DAYS,
  downloadRemindersIcs,
  getNextUpcomingReminder,
  loadSmartReminderStore,
  playReminderChime,
  REMINDER_STUDIO_VOICES,
  ROUTINE_PACKS,
  saveSmartReminderStore,
  speakReminderText,
  stopSpeakingReminder,
  subscribeSmartReminders,
  TRIGGER_TEST_EVENT,
  type ReminderActionType,
  type ReminderCategory,
  type SmartReminder,
  type SmartReminderStore,
  type VoiceTonePreset,
} from '../lib/smartReminderEngine';
import type { SpeechLangMode } from '../lib/speechLanguage';

const DAY_LABELS: Array<{ day: number; vi: string; en: string }> = [
  { day: 1, vi: 'T2', en: 'Mo' },
  { day: 2, vi: 'T3', en: 'Tu' },
  { day: 3, vi: 'T4', en: 'We' },
  { day: 4, vi: 'T5', en: 'Th' },
  { day: 5, vi: 'T6', en: 'Fr' },
  { day: 6, vi: 'T7', en: 'Sa' },
  { day: 0, vi: 'CN', en: 'Su' },
];

const CATEGORY_META: Record<
  ReminderCategory,
  { vi: string; en: string; icon: React.ComponentType<{ className?: string }> }
> = {
  morning_brew: { vi: 'Pha cà phê sáng', en: 'Morning Brew', icon: Coffee },
  water: { vi: 'Uống nước bù khoáng', en: 'Hydration', icon: Droplets },
  afternoon_focus: { vi: 'Tập trung chiều', en: 'Afternoon Focus', icon: Flame },
  curfew: { vi: 'Cắt caffeine ngủ ngon', en: 'Caffeine Curfew', icon: Moon },
  restock: { vi: 'Kiểm tra & đặt hạt mới', en: 'Bean Restock', icon: Package },
  custom: { vi: 'Lịch nhắc cá nhân', en: 'Custom Reminder', icon: Bell },
};

const QUICK_SCRIPT_TEMPLATES: Array<{
  labelVi: string;
  labelEn: string;
  titleVi: string;
  titleEn: string;
  scriptVi: string;
  scriptEn: string;
  category: ReminderCategory;
  action: ReminderActionType;
}> = [
  {
    labelVi: 'Pha Phin Sáng',
    labelEn: 'Morning Phin',
    titleVi: 'Pha 1 Phin ROAR Đậm Bản Lĩnh',
    titleEn: 'Brew a Bold ROAR Morning Phin',
    scriptVi: 'Đến giờ pha cà phê rồi! Cho 25 gram hạt ROAR vào phin, ủ nước 92 độ trong 30 giây để thưởng thức vị đậm sánh tuyệt hảo nhé.',
    scriptEn: 'Brew time! Dose 25 grams of ROAR coffee and bloom at 92 degrees for 30 seconds.',
    category: 'morning_brew',
    action: 'brew_timer',
  },
  {
    labelVi: 'Nghỉ Mắt & Uống Nước',
    labelEn: 'Hydrate & Rest',
    titleVi: 'Đứng dậy vươn vai & Uống nước lọc',
    titleEn: 'Stretch & Drink a Glass of Water',
    scriptVi: 'Đã làm việc liên tục rồi! Hãy rời mắt khỏi màn hình 2 phút và uống một ly nước lọc mát để giữ tinh thần sảng khoái nhé.',
    scriptEn: 'Time for a 2-minute screen break and a refreshing glass of water to keep your mind sharp.',
    category: 'water',
    action: 'none',
  },
  {
    labelVi: 'Vào Focus Lounge',
    labelEn: 'Start Deep Focus',
    titleVi: 'Bật Phòng Tập Trung Sáng 25 Phút',
    titleEn: 'Launch 25-Min Focus Lounge Sprint',
    scriptVi: 'Bắt đầu phiên tập trung 25 phút cùng tiếng mưa Đà Lạt và nhạc quán ROAR. Gạt bỏ xao nhãng và hoàn thành mục tiêu ngay thôi!',
    scriptEn: 'Starting your 25-minute deep focus sprint with Da Lat rain and ROAR café jazz.',
    category: 'afternoon_focus',
    action: 'focus_lounge',
  },
];

function formatCountdown(mins: number, isVi: boolean): string {
  if (mins <= 1) return isVi ? 'chưa tới 1 phút' : 'less than 1 min';
  const days = Math.floor(mins / 1440);
  const hrs = Math.floor((mins % 1440) / 60);
  const rem = mins % 60;
  if (days > 0) {
    return isVi ? `${days} ngày ${hrs}g ${rem}p` : `${days}d ${hrs}h ${rem}m`;
  }
  if (hrs > 0) {
    return isVi ? `${hrs} giờ ${rem} phút` : `${hrs}h ${rem}m`;
  }
  return isVi ? `${rem} phút` : `${rem} mins`;
}

export const SmartVoiceReminderHub: React.FC = () => {
  const { lang, t } = useI18n();
  const { showToast } = useStore();
  const isVi = lang === 'vi';

  const [store, setStore] = useState<SmartReminderStore>(() => loadSmartReminderStore());
  const [now, setNow] = useState<Date>(() => new Date());
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingVoiceId, setLoadingVoiceId] = useState<string | null>(null);
  const [demoCountdown, setDemoCountdown] = useState<number | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  // Create form state
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('09:00');
  const [newCategory, setNewCategory] = useState<ReminderCategory>('morning_brew');
  const [newAction, setNewAction] = useState<ReminderActionType>('brew_timer');
  const [newDays, setNewDays] = useState<number[]>(ALL_DAYS);
  const [newScript, setNewScript] = useState('');

  const cloudSync = useUserToolCloudSync<SmartReminderStore>('voiceReminders', store, (cloud) => {
    if (!cloud || !Array.isArray(cloud.reminders)) return;
    const cloudVoice = (cloud as any).voice || (cloud as any).settings || {};
    const merged: SmartReminderStore = {
      voice: { ...store.voice, ...cloudVoice },
      reminders: cloud.reminders.length > 0 ? cloud.reminders : store.reminders,
    };
    saveSmartReminderStore(merged);
    setStore(merged);
  });

  useEffect(() => {
    const unsub = subscribeSmartReminders((next) => setStore(next));
    return unsub;
  }, []);

  useEffect(() => {
    const clock = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(clock);
  }, []);

  // 5-second live alarm countdown tester
  useEffect(() => {
    if (demoCountdown === null) return;
    if (demoCountdown <= 0) {
      setDemoCountdown(null);
      window.dispatchEvent(new CustomEvent(TRIGGER_TEST_EVENT));
      return;
    }
    const id = window.setTimeout(() => {
      setDemoCountdown((c) => (c !== null ? c - 1 : null));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [demoCountdown]);

  const sortedReminders = useMemo(
    () => [...store.reminders].sort((a, b) => a.time.localeCompare(b.time)),
    [store.reminders]
  );

  const nextUpcoming = useMemo(
    () => getNextUpcomingReminder(store.reminders, now),
    [store.reminders, now]
  );

  const activeCount = useMemo(
    () => store.reminders.filter((r) => r.enabled).length,
    [store.reminders]
  );

  const updateStore = (next: SmartReminderStore) => {
    setStore(next);
    saveSmartReminderStore(next);
  };

  const handleToggleReminder = (id: string) => {
    const nextReminders = store.reminders.map((r) =>
      r.id === id ? { ...r, enabled: !r.enabled } : r
    );
    updateStore({ ...store, reminders: nextReminders });
  };

  const handleToggleItemVoice = (id: string) => {
    const nextReminders = store.reminders.map((r) =>
      r.id === id ? { ...r, voiceEnabled: !r.voiceEnabled } : r
    );
    updateStore({ ...store, reminders: nextReminders });
  };

  const handleDeleteReminder = (id: string) => {
    const nextReminders = store.reminders.filter((r) => r.id !== id);
    updateStore({ ...store, reminders: nextReminders });
    showToast(t('Đã xóa lịch nhắc khỏi danh sách.', 'Removed reminder from schedule.'));
  };

  const handlePreviewVoice = (id: string, text: string) => {
    if (speakingId === id || loadingVoiceId === id) {
      stopSpeakingReminder();
      setSpeakingId(null);
      setLoadingVoiceId(null);
      return;
    }
    completeQuestStep('brew_or_read');
    const ok = speakReminderText(text, lang, store.voice, {
      onLoading: () => {
        setLoadingVoiceId(id);
        setSpeakingId(null);
      },
      onStart: () => {
        setLoadingVoiceId(null);
        setSpeakingId(id);
      },
      onEnd: () => {
        setLoadingVoiceId(null);
        setSpeakingId(null);
      },
      onError: (reason) => {
        setLoadingVoiceId(null);
        setSpeakingId(null);
        if (reason === 'autoplay') {
          showToast(
            t(
              'Trình duyệt đang chặn phát âm thanh tự động — bấm lại nút Đọc thử để nghe giọng AI ROAR.',
              'Browser blocked audio playback — tap Speak again to hear ROAR Studio AI voice.'
            )
          );
        }
      },
    });
    if (!ok) {
      playReminderChime(store.voice.tone);
      showToast(
        t(
          'Không thể phát giọng đọc lúc này — đã phát chuông ROAR thay thế.',
          'Unable to play speech right now — played ROAR chime instead.'
        )
      );
    }
  };

  const handleApplyPack = (packId: string) => {
    const pack = ROUTINE_PACKS.find((p) => p.id === packId);
    if (!pack) return;
    const generated: SmartReminder[] = pack.reminders.map((item, idx) => ({
      ...item,
      id: `${pack.id}-${idx}-${Date.now()}`,
    }));
    updateStore({ ...store, reminders: generated });
    completeQuestStep('brew_or_read');
    showToast(
      t(
        `Đã áp dụng bộ lịch "${pack.nameVi}" (${generated.length} mốc nhắc giọng nói)!`,
        `Applied "${pack.nameEn}" routine (${generated.length} voice reminders)!`
      )
    );
  };

  const handleCreateReminder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) return;
    const fallbackScriptVi = `Nhắc nhở từ ROAR Coffee: Đến giờ ${cleanTitle} rồi bạn nhé!`;
    const fallbackScriptEn = `ROAR Coffee reminder: It is time for ${cleanTitle}!`;
    const script = newScript.trim();

    const item: SmartReminder = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      titleVi: cleanTitle,
      titleEn: cleanTitle,
      voiceScriptVi: script || fallbackScriptVi,
      voiceScriptEn: script || fallbackScriptEn,
      time: newTime || '09:00',
      days: newDays.length > 0 ? newDays : ALL_DAYS,
      category: newCategory,
      enabled: true,
      voiceEnabled: true,
      chimeEnabled: true,
      action: newAction,
    };

    updateStore({ ...store, reminders: [...store.reminders, item] });
    completeQuestStep('brew_or_read');
    setNewTitle('');
    setNewScript('');
    showToast(
      t(
        `Đã thêm lịch nhắc giọng nói lúc ${item.time}: "${cleanTitle}"!`,
        `Scheduled voice reminder at ${item.time}: "${cleanTitle}"!`
      )
    );
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast(t('Trình duyệt không hỗ trợ thông báo đẩy.', 'Browser does not support Web Notifications.'));
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        showToast(t('Đã bật Thông báo đẩy kèm Giọng nói ROAR!', 'ROAR Push & Voice Notifications enabled!'));
      } else {
        showToast(t('Bạn chưa cấp quyền thông báo trình duyệt.', 'Browser notification permission not granted.'));
      }
    } catch {
      showToast(t('Không thể yêu cầu quyền thông báo trong cửa sổ này.', 'Cannot request permission in this view.'));
    }
  };

  const clockStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  return (
    <section className="space-y-6">
      {/* Top Status & Quick Controls Bar */}
      <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/30 p-5 sm:p-7 space-y-5 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#C6A667] inline-flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5" />
              <span>{t('LỊCH NHẮC THÔNG MINH & TRỢ LÝ GIỌNG NÓI ROAR', 'ROAR SMART SCHEDULE & VOICE ASSISTANT')}</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
              {t(
                'Nhắc Pha Cà Phê, Uống Nước & Cắt Caffeine Bằng Giọng Nói Tự Động',
                'Automated Voice Reminders for Brewing, Hydration & Sleep-Safe Curfews'
              )}
            </h2>
            <p className="text-xs sm:text-sm text-[#F8F5EF]/78 leading-relaxed">
              {t(
                'Cài lịch theo nhịp sinh học và tùy chỉnh câu nhắc giọng nói tiếng Việt. Khi tới giờ, hệ thống tự vang chuông đồng ROAR, đọc to lời nhắc và mở nhanh Đồng hồ pha chế hoặc Phòng Tập Trung.',
                'Schedule smart coffee habits with natural spoken reminders. When the clock hits, ROAR chimes softly, speaks your custom prompt, and offers 1-tap launch into Brew Timer or Focus Lounge.'
              )}
            </p>
          </div>

          {/* Live Digital Clock + Next Reminder */}
          <div className="rounded-xl bg-black/25 border border-white/12 px-4 py-3 min-w-[215px] space-y-1">
            <div className="flex items-center justify-between gap-3 text-[11px] text-[#C6A667] font-mono">
              <span>{t('GIỜ HIỆN TẠI', 'LOCAL TIME')}</span>
              <span>{activeCount} {t('lịch bật', 'active')}</span>
            </div>
            <p className="font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-white">
              {clockStr}
            </p>
            <p className="text-[11px] text-[#F8F5EF]/75 truncate">
              {nextUpcoming
                ? `${t('Tiếp theo', 'Next')}: ${nextUpcoming.reminder.time} (${formatCountdown(nextUpcoming.minutesUntil, isVi)})`
                : t('Chưa có lịch nào đang bật', 'No active reminders')}
            </p>
            <p className="text-[10px] text-[#E7C983]/85 inline-flex items-center gap-1 pt-0.5">
              <Cloud className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {cloudSync.signedIn
                  ? cloudSync.status === 'syncing'
                    ? t('Đang đồng bộ lịch...', 'Syncing...')
                    : t('Đã đồng bộ đám mây', 'Cloud synced')
                  : t('Lưu máy · Đăng nhập để đồng bộ', 'Local · Sign in to sync')}
              </span>
            </p>
          </div>
        </div>

        {/* Utility Action Strip */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/12">
          <button
            type="button"
            onClick={() => {
              const sample =
                sortedReminders.find((r) => r.enabled) || sortedReminders[0];
              const text = sample
                ? isVi
                  ? sample.voiceScriptVi
                  : sample.voiceScriptEn
                : t(
                    'Chào bạn từ ROAR Coffee! Lịch nhắc thông minh bằng giọng nói đã sẵn sàng đồng hành cùng bạn.',
                    'Hello from ROAR Coffee! Your smart voice reminders are ready.'
                  );
              handlePreviewVoice('hero-sample', text);
            }}
            className="px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d5b77b] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            {speakingId === 'hero-sample' || loadingVoiceId === 'hero-sample' ? (
              <Square className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            <span>
              {loadingVoiceId === 'hero-sample'
                ? t('Đang tạo giọng AI...', 'Generating AI voice...')
                : speakingId === 'hero-sample'
                  ? t('Dừng đọc thử', 'Stop Voice')
                  : t('Nghe thử giọng AI ROAR', 'Test ROAR AI Voice')}
            </span>
          </button>

          <button
            type="button"
            disabled={demoCountdown !== null}
            onClick={() => {
              setDemoCountdown(5);
              showToast(
                t(
                  'Đang đếm ngược 5 giây — chờ nghe chuông & giọng nhắc trực tiếp nhé!',
                  '5-second countdown started — get ready for live chime & voice alert!'
                )
              );
            }}
            className="px-3.5 py-2 rounded-lg bg-white/12 hover:bg-white/20 border border-white/18 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-70 transition-colors"
          >
            <BellRing className="w-3.5 h-3.5 text-[#C6A667]" />
            <span className="tabular-nums">
              {demoCountdown !== null
                ? t(`Sắp nhắc sau ${demoCountdown}s...`, `Firing in ${demoCountdown}s...`)
                : t('Thử báo thức sau 5 giây', 'Test Live Alert in 5s')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              downloadRemindersIcs(store.reminders, lang);
              showToast(
                t(
                  'Đã tải file lịch .ICS — mở để thêm vào Google / Apple Calendar!',
                  'Downloaded .ICS file — import straight into Google or Apple Calendar!'
                )
              );
            }}
            className="px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-[#C6A667]" />
            <span>{t('Xuất lịch .ICS', 'Export .ICS Calendar')}</span>
          </button>

          {notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={handleRequestNotifications}
              className="px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Bell className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>
                {notifPermission === 'granted'
                  ? t('Thông báo nền: Đã bật ✓', 'Browser Push: On ✓')
                  : t('Bật Thông báo trình duyệt', 'Enable Browser Push')}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: 1-Click Routine Packs + Active Reminder Timeline */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1-Click Routine Packs */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Bộ Lịch Nhắc Thông Minh 1 Chạm', '1-Tap Smart Routine Packs')}</span>
              </h3>
              <span className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                {t('Chọn nhanh theo lịch sinh hoạt', 'Apply preset schedule')}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {ROUTINE_PACKS.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => handleApplyPack(pack.id)}
                  className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] hover:border-[#00552B] dark:hover:border-[#C6A667] border border-[#202020]/10 dark:border-white/10 text-left space-y-1 cursor-pointer transition-colors"
                >
                  <p className="text-xs font-bold text-[#003D25] dark:text-[#C6A667]">
                    {isVi ? pack.nameVi : pack.nameEn}
                  </p>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-snug">
                    {isVi ? pack.descVi : pack.descEn}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Active Reminder List */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden">
            <div className="px-5 py-4 border-b border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>
                  {t(`Lịch nhắc của bạn (${sortedReminders.length} mốc)`, `Your Schedule (${sortedReminders.length} items)`)}
                </span>
              </h3>
              <span className="text-xs font-mono text-[#00552B] dark:text-[#C6A667] font-semibold">
                {activeCount}/{sortedReminders.length} {t('đang hoạt động', 'active')}
              </span>
            </div>

            {sortedReminders.length === 0 ? (
              <div className="p-8 text-center space-y-2 text-sm text-[#202020]/60 dark:text-[#F1EFEA]/60">
                <p>{t('Chưa có lịch nhắc nào. Chọn 1 Bộ Lịch ở trên hoặc tự tạo mốc mới ở cột bên phải.', 'No reminders yet. Pick a routine pack above or create your own on the right.')}</p>
              </div>
            ) : (
              <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
                {sortedReminders.map((r) => {
                  const cat = CATEGORY_META[r.category] || CATEGORY_META.custom;
                  const CatIcon = cat.icon;
                  const title = isVi ? r.titleVi : r.titleEn;
                  const script = isVi ? r.voiceScriptVi : r.voiceScriptEn;
                  const isSpeaking = speakingId === r.id;

                  return (
                    <div
                      key={r.id}
                      className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start gap-3.5 transition-opacity ${
                        r.enabled ? 'opacity-100' : 'opacity-55'
                      }`}
                    >
                      {/* Time & Category Column */}
                      <div className="flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 sm:w-24 shrink-0">
                        <span className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums leading-none">
                          {r.time}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#202020]/65 dark:text-[#F1EFEA]/65">
                          <CatIcon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[110px]">{isVi ? cat.vi : cat.en}</span>
                        </span>
                      </div>

                      {/* Content Column */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
                            {title}
                          </h4>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={r.enabled}
                            onClick={() => handleToggleReminder(r.id)}
                            className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
                              r.enabled ? 'bg-[#00552B]' : 'bg-[#202020]/20 dark:bg-white/20'
                            }`}
                          >
                            <span
                              className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
                                r.enabled ? 'translate-x-5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                        </div>

                        <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed italic">
                          “{script}”
                        </p>

                        {/* Days & Per-Item Controls */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono">
                            {DAY_LABELS.map((dl) => {
                              const on = r.days.includes(dl.day);
                              return (
                                <span
                                  key={dl.day}
                                  className={`px-1.5 py-0.5 rounded ${
                                    on
                                      ? 'bg-[#00552B]/12 dark:bg-[#C6A667]/20 text-[#003D25] dark:text-[#F3D79B] font-bold'
                                      : 'text-[#202020]/30 dark:text-white/25'
                                  }`}
                                >
                                  {isVi ? dl.vi : dl.en}
                                </span>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handlePreviewVoice(r.id, script)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                                isSpeaking || loadingVoiceId === r.id
                                  ? 'bg-[#C6A667] text-[#111111]'
                                  : 'bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-[#00552B] hover:text-white text-[#202020] dark:text-[#F1EFEA]'
                              }`}
                            >
                              {isSpeaking || loadingVoiceId === r.id ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                              <span>
                                {loadingVoiceId === r.id
                                  ? t('Đang tải...', 'Loading...')
                                  : isSpeaking
                                    ? t('Dừng', 'Stop')
                                    : t('Đọc thử', 'Speak')}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleItemVoice(r.id)}
                              title={r.voiceEnabled ? t('Đang bật đọc giọng nói', 'Voice enabled') : t('Chỉ chuông, tắt giọng nói', 'Voice muted')}
                              className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                                r.voiceEnabled
                                  ? 'border-[#00552B]/30 text-[#00552B] dark:border-[#C6A667]/40 dark:text-[#C6A667]'
                                  : 'border-[#202020]/15 dark:border-white/15 text-[#202020]/40 dark:text-white/35'
                              }`}
                            >
                              {r.voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteReminder(r.id)}
                              aria-label={t('Xóa lịch nhắc', 'Delete reminder')}
                              className="p-1.5 rounded-lg border border-[#202020]/12 dark:border-white/12 text-[#202020]/50 hover:text-red-600 hover:border-red-300 dark:text-white/50 dark:hover:text-red-400 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Create New Reminder + Voice Studio Controls */}
        <div className="lg:col-span-5 space-y-5">
          {/* Create Custom Reminder Form */}
          <form
            onSubmit={handleCreateReminder}
            className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Tạo Lịch Nhắc Giọng Nói Mới', 'Create Voice Reminder')}</span>
              </h3>
            </div>

            {/* Quick Fill Chips */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SCRIPT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.labelEn}
                  type="button"
                  onClick={() => {
                    setNewTitle(isVi ? tpl.titleVi : tpl.titleEn);
                    setNewScript(isVi ? tpl.scriptVi : tpl.scriptEn);
                    setNewCategory(tpl.category);
                    setNewAction(tpl.action);
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-[#00552B] hover:text-white border border-[#202020]/10 dark:border-white/10 text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  + {isVi ? tpl.labelVi : tpl.labelEn}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">
                  {t('Tiêu đề lịch nhắc', 'Reminder Title')}
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={t('VD: Pha ly Espresso chiều', 'e.g. Afternoon Espresso break')}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('Giờ nhắc', 'Time')}</label>
                <input
                  type="time"
                  required
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm font-mono font-bold tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{t('Phân loại', 'Category')}</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ReminderCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-medium"
                >
                  {(Object.keys(CATEGORY_META) as ReminderCategory[]).map((k) => (
                    <option key={k} value={k}>
                      {isVi ? CATEGORY_META[k].vi : CATEGORY_META[k].en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {t('Mở nhanh khi nhắc', 'Quick Action')}
                </label>
                <select
                  value={newAction}
                  onChange={(e) => setNewAction(e.target.value as ReminderActionType)}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-medium"
                >
                  <option value="brew_timer">{t('Đồng Hồ Pha Chế', 'Brew Timer')}</option>
                  <option value="focus_lounge">{t('Phòng Tập Trung ROAR', 'Focus Lounge')}</option>
                  <option value="mood_picker">{t('Hôm Nay Uống Gì?', 'Mood Picker')}</option>
                  <option value="shop">{t('Cửa Hàng Đặt Hạt', 'Coffee Shop')}</option>
                  <option value="none">{t('Chỉ phát lời nhắc', 'Voice Alert Only')}</option>
                </select>
              </div>
            </div>

            {/* Repeat Days Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold">{t('Lặp lại các ngày', 'Repeat Days')}</label>
              <div className="grid grid-cols-7 gap-1">
                {DAY_LABELS.map((dl) => {
                  const selected = newDays.includes(dl.day);
                  return (
                    <button
                      key={dl.day}
                      type="button"
                      onClick={() =>
                        setNewDays((prev) =>
                          prev.includes(dl.day)
                            ? prev.filter((d) => d !== dl.day)
                            : [...prev, dl.day]
                        )
                      }
                      className={`py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#00552B] text-white'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/60 dark:text-[#F1EFEA]/60 border border-[#202020]/10 dark:border-white/10'
                      }`}
                    >
                      {isVi ? dl.vi : dl.en}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Voice Script */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold">
                  {t('Câu nhắc sẽ đọc thành tiếng', 'Spoken Voice Script')}
                </label>
                {newScript.trim() && (
                  <button
                    type="button"
                    onClick={() => handlePreviewVoice('draft-preview', newScript.trim())}
                    className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>{t('Nghe thử câu này', 'Preview')}</span>
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={newScript}
                onChange={(e) => setNewScript(e.target.value)}
                placeholder={t(
                  'VD: Chào Minh, đã 9 giờ rồi — làm 1 ly ROAR Phin thơm đậm để bắt đầu buổi sáng bùng nổ nhé!',
                  'e.g. Hey Alex, it is 9 AM — time for a bold ROAR coffee to power your morning!'
                )}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs leading-relaxed"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Lưu Lịch Nhắc Giọng Nói', 'Save Voice Reminder')}</span>
            </button>
          </form>

          {/* Voice Studio Controls */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Tinh Chỉnh Giọng Đọc ROAR', 'ROAR Voice Studio Settings')}</span>
              </h3>
              <button
                type="button"
                role="switch"
                aria-checked={store.voice.masterEnabled}
                onClick={() =>
                  updateStore({
                    ...store,
                    voice: { ...store.voice, masterEnabled: !store.voice.masterEnabled },
                  })
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  store.voice.masterEnabled
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#202020]/12 dark:bg-white/15 text-[#202020]/65 dark:text-[#F1EFEA]/65'
                }`}
              >
                {store.voice.masterEnabled ? t('Giọng đọc: BẬT', 'Voice: ON') : t('Giọng đọc: TẮT', 'Voice: OFF')}
              </button>
            </div>

            {/* Tone Persona Presets */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'warm_barista', vi: 'Barista Ấm', en: 'Warm Barista' },
                  { id: 'bright_morning', vi: 'Sáng Năng Lượng', en: 'Bright Morning' },
                  { id: 'calm_chill', vi: 'Chill Tĩnh Tại', en: 'Calm Chill' },
                ] as Array<{ id: VoiceTonePreset; vi: string; en: string }>
              ).map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() =>
                    updateStore({
                      ...store,
                      voice: { ...store.voice, tone: tone.id },
                    })
                  }
                  className={`py-2 px-2 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    store.voice.tone === tone.id
                      ? 'bg-[#C6A667] text-[#111111]'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75 border border-[#202020]/10 dark:border-white/10'
                  }`}
                >
                  {isVi ? tone.vi : tone.en}
                </button>
              ))}
            </div>

            {/* ROAR Studio AI Voice Selector + Auto Language Detection Mode */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold">
                    {t('Giọng đọc Studio AI ROAR', 'ROAR Studio AI Voice')}
                  </label>
                  <span className="text-[10px] font-mono text-[#00552B] dark:text-[#C6A667]">
                    {t('Gemini Neural TTS', 'Gemini Neural TTS')}
                  </span>
                </div>
                <select
                  value={store.voice.studioVoiceId || ''}
                  onChange={(e) =>
                    updateStore({
                      ...store,
                      voice: { ...store.voice, studioVoiceId: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                >
                  <option value="">
                    {t(
                      'Tự động chọn giọng AI theo phong cách trên',
                      'Auto-match AI voice to tone preset above'
                    )}
                  </option>
                  {REMINDER_STUDIO_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {isVi ? `${v.nameVi} — ${v.descVi}` : `${v.nameEn} — ${v.descEn}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold">
                    {t('Ngôn ngữ phát âm', 'Spoken Language')}
                  </label>
                  <span className="text-[10px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    {t('Tự phân biệt Tiếng Việt & English', 'Auto-detects VI & EN')}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'auto', vi: 'Tự động VI/EN', en: 'Auto VI/EN' },
                      { id: 'vi', vi: 'Tiếng Việt', en: 'Vietnamese' },
                      { id: 'en', vi: 'Tiếng Anh', en: 'English' },
                    ] as Array<{ id: SpeechLangMode; vi: string; en: string }>
                  ).map((opt) => {
                    const active = (store.voice.langMode || 'auto') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          updateStore({
                            ...store,
                            voice: { ...store.voice, langMode: opt.id },
                          })
                        }
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#00552B] text-white'
                            : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75 border border-[#202020]/10 dark:border-white/10'
                        }`}
                      >
                        {isVi ? opt.vi : opt.en}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Speed / Pitch / Volume Sliders */}
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="flex justify-between font-medium">
                  <span>{t('Tốc độ đọc', 'Speech Speed')}</span>
                  <span className="font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                    {store.voice.rate.toFixed(2)}x
                  </span>
                </span>
                <input
                  type="range"
                  min={0.75}
                  max={1.25}
                  step={0.05}
                  value={store.voice.rate}
                  onChange={(e) =>
                    updateStore({
                      ...store,
                      voice: { ...store.voice, rate: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-[#00552B] dark:accent-[#C6A667] h-1.5 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <span className="flex justify-between font-medium">
                  <span>{t('Âm lượng giọng nhắc', 'Voice Volume')}</span>
                  <span className="font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                    {Math.round(store.voice.volume * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={store.voice.volume}
                  onChange={(e) =>
                    updateStore({
                      ...store,
                      voice: { ...store.voice, volume: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-[#00552B] dark:accent-[#C6A667] h-1.5 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between pt-1 cursor-pointer">
                <span className="font-medium">
                  {t('Phát chuông đồng ROAR trước khi đọc', 'Play ROAR brass chime before speaking')}
                </span>
                <input
                  type="checkbox"
                  checked={store.voice.chimeBeforeSpeech}
                  onChange={(e) =>
                    updateStore({
                      ...store,
                      voice: { ...store.voice, chimeBeforeSpeech: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-[#00552B] cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

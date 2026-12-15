import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlarmClock, ArrowRight, BellRing, Check, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  loadSmartReminderStore,
  playReminderChime,
  saveSmartReminderStore,
  speakReminderText,
  stopSpeakingReminder,
  subscribeSmartReminders,
  TRIGGER_TEST_EVENT,
  type SmartReminder,
  type SmartReminderStore,
} from '../lib/smartReminderEngine';

function getTodayDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const SmartReminderDaemon: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [store, setStore] = useState<SmartReminderStore>(() => loadSmartReminderStore());
  const [activeAlert, setActiveAlert] = useState<SmartReminder | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [loadingVoice, setLoadingVoice] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const storeRef = useRef(store);
  storeRef.current = store;
  const langRef = useRef(lang);
  langRef.current = lang;

  useEffect(() => {
    const unsub = subscribeSmartReminders((next) => setStore(next));
    return unsub;
  }, []);

  const fireReminder = (reminder: SmartReminder, isTest = false) => {
    const currentStore = storeRef.current;
    const isVi = langRef.current === 'vi';
    const title = isVi ? reminder.titleVi : reminder.titleEn;
    const script = isVi ? reminder.voiceScriptVi : reminder.voiceScriptEn;

    setActiveAlert(reminder);
    setAutoplayBlocked(false);

    if (reminder.voiceEnabled && currentStore.voice.masterEnabled) {
      speakReminderText(
        script,
        langRef.current,
        {
          ...currentStore.voice,
          chimeBeforeSpeech: reminder.chimeEnabled && currentStore.voice.chimeBeforeSpeech,
        },
        {
          onLoading: () => {
            setLoadingVoice(true);
            setSpeaking(false);
          },
          onStart: () => {
            setLoadingVoice(false);
            setAutoplayBlocked(false);
            setSpeaking(true);
          },
          onEnd: () => {
            setLoadingVoice(false);
            setSpeaking(false);
          },
          onError: (reason) => {
            setLoadingVoice(false);
            setSpeaking(false);
            if (reason === 'autoplay') setAutoplayBlocked(true);
          },
        }
      );
    } else if (reminder.chimeEnabled) {
      playReminderChime(currentStore.voice.tone);
    }

    // Optional OS Web Notification when permission granted
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(`ROAR COFFEE® · ${title}`, {
          body: script,
          icon: '/pwa-192x192.png',
          tag: isTest ? `roar-voice-test-${Date.now()}` : `roar-voice-${reminder.id}`,
        });
      } catch {
        // Ignore browser notification restrictions inside iframes
      }
    }
  };

  // Listen for manual 5s demo or instant test trigger from Studio UI
  useEffect(() => {
    const onTestTrigger = (ev: Event) => {
      const detail = (ev as CustomEvent<{ reminder?: SmartReminder }>).detail;
      const target =
        detail?.reminder ||
        storeRef.current.reminders.find((r) => r.enabled) ||
        storeRef.current.reminders[0];
      if (target) {
        fireReminder(target, true);
      }
    };
    window.addEventListener(TRIGGER_TEST_EVENT, onTestTrigger);
    return () => window.removeEventListener(TRIGGER_TEST_EVENT, onTestTrigger);
  }, []);

  // Background clock checker (runs every 5 seconds)
  useEffect(() => {
    const checkClock = () => {
      if (pathname.includes('/admin')) return;
      const current = storeRef.current;
      if (!current.voice.masterEnabled && current.reminders.every((r) => !r.enabled)) return;

      const now = new Date();
      const nowMs = now.getTime();
      const nowDay = now.getDay();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const triggerKey = `${getTodayDateKey(now)} ${currentHHMM}`;

      let changed = false;
      let firedItem: SmartReminder | null = null;

      const nextReminders = current.reminders.map((r) => {
        if (!r.enabled) return r;

        // 1. Check snooze timer
        if (r.snoozeUntilMs && nowMs >= r.snoozeUntilMs) {
          changed = true;
          firedItem = r;
          return { ...r, snoozeUntilMs: undefined, lastTriggeredKey: triggerKey };
        }

        // 2. Check scheduled HH:MM + active weekday
        if (
          r.time === currentHHMM &&
          r.days.includes(nowDay) &&
          r.lastTriggeredKey !== triggerKey
        ) {
          changed = true;
          firedItem = r;
          return { ...r, lastTriggeredKey: triggerKey };
        }

        return r;
      });

      if (changed) {
        saveSmartReminderStore({ ...current, reminders: nextReminders });
      }
      if (firedItem) {
        fireReminder(firedItem, false);
      }
    };

    const timer = window.setInterval(checkClock, 5000);
    return () => window.clearInterval(timer);
  }, [pathname]);

  if (!activeAlert || pathname.includes('/admin')) return null;

  const isVi = lang === 'vi';
  const title = isVi ? activeAlert.titleVi : activeAlert.titleEn;
  const script = isVi ? activeAlert.voiceScriptVi : activeAlert.voiceScriptEn;

  const handleDismiss = () => {
    stopSpeakingReminder();
    setLoadingVoice(false);
    setSpeaking(false);
    setAutoplayBlocked(false);
    setActiveAlert(null);
  };

  const handleReplay = () => {
    setAutoplayBlocked(false);
    speakReminderText(script, lang, store.voice, {
      onLoading: () => {
        setLoadingVoice(true);
        setSpeaking(false);
      },
      onStart: () => {
        setLoadingVoice(false);
        setSpeaking(true);
      },
      onEnd: () => {
        setLoadingVoice(false);
        setSpeaking(false);
      },
      onError: (reason) => {
        setLoadingVoice(false);
        setSpeaking(false);
        if (reason === 'autoplay') setAutoplayBlocked(true);
      },
    });
  };

  const handleSnooze10m = () => {
    stopSpeakingReminder();
    setSpeaking(false);
    const current = loadSmartReminderStore();
    const snoozeUntilMs = Date.now() + 10 * 60 * 1000;
    const nextReminders = current.reminders.map((r) =>
      r.id === activeAlert.id ? { ...r, snoozeUntilMs } : r
    );
    saveSmartReminderStore({ ...current, reminders: nextReminders });
    setActiveAlert(null);
  };

  const handleLinkedAction = () => {
    const action = activeAlert.action;
    handleDismiss();
    if (action === 'brew_timer') {
      navigate(localePath('/dong-ho-pha-che'));
    } else if (action === 'mood_picker') {
      navigate(localePath('/hom-nay-uong-gi'));
    } else if (action === 'shop') {
      navigate(localePath('/shop'));
    } else if (action === 'focus_lounge') {
      window.dispatchEvent(new CustomEvent('roar-open-focus-lounge'));
    }
  };

  const actionLabel =
    activeAlert.action === 'brew_timer'
      ? t('Mở Đồng Hồ Pha Chế', 'Open Brew Timer')
      : activeAlert.action === 'focus_lounge'
        ? t('Mở Phòng Tập Trung', 'Open Focus Lounge')
        : activeAlert.action === 'mood_picker'
          ? t('Mở Chọn Món Theo Gu', 'Open Mood Picker')
          : activeAlert.action === 'shop'
            ? t('Đặt Hạt Rang Mới', 'Order Fresh Beans')
            : null;

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label={title}
      className="fixed top-20 right-3 sm:right-5 z-[110] w-[calc(100vw-24px)] max-w-[390px] rounded-2xl bg-[#091C13] text-[#F8F5EF] border border-[#C6A667]/55 shadow-2xl overflow-hidden"
    >
      {/* Top Bar */}
      <div className="px-4 py-3 bg-[#003D25] flex items-center justify-between gap-2 border-b border-[#C6A667]/25">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#C6A667] text-[#111111] flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C6A667] truncate">
              {speaking
                ? t('ĐANG PHÁT LỜI NHẮC GIỌNG NÓI...', 'SPEAKING VOICE REMINDER...')
                : t('LỊCH NHẮC THÔNG MINH ROAR', 'ROAR SMART VOICE REMINDER')}
            </p>
            <p className="text-xs font-mono font-bold text-white tabular-nums">{activeAlert.time}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t('Đóng nhắc nhở', 'Dismiss reminder')}
          className="p-1.5 rounded-lg hover:bg-white/15 text-white/75 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3.5">
        <div className="space-y-1.5">
          <h4 className="text-sm font-bold text-white leading-snug">{title}</h4>
          <p className="text-xs text-[#F8F5EF]/82 leading-relaxed italic">“{script}”</p>
        </div>

        {/* Voice Playback Row */}
        <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-white/6 border border-white/10">
          <div className="flex items-center gap-2 text-[11px] text-[#C6A667] font-medium">
            {loadingVoice ? (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>{t('Đang tạo giọng AI ROAR...', 'Generating ROAR AI voice...')}</span>
              </>
            ) : speaking ? (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>{t('Giọng AI ROAR đang đọc...', 'ROAR AI voice speaking...')}</span>
              </>
            ) : autoplayBlocked ? (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>{t('Bấm Nghe lại để phát giọng AI', 'Tap Replay to hear AI voice')}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>{t('Sẵn sàng phát lại giọng AI ROAR', 'Ready to replay ROAR AI voice')}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {speaking || loadingVoice ? (
              <button
                type="button"
                onClick={() => {
                  stopSpeakingReminder();
                  setLoadingVoice(false);
                  setSpeaking(false);
                }}
                className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <VolumeX className="w-3 h-3" />
                <span>{t('Tắt tiếng', 'Mute')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReplay}
                className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3 text-[#C6A667]" />
                <span>{t('Nghe lại', 'Replay')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {actionLabel && (
            <button
              type="button"
              onClick={handleLinkedAction}
              className="flex-1 py-2 px-3 rounded-lg bg-[#C6A667] hover:bg-[#d5b678] text-[#111111] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>{actionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleSnooze10m}
            className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/18 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <AlarmClock className="w-3.5 h-3.5 text-[#C6A667]" />
            <span>{t('Nhắc sau 10p', 'Snooze 10m')}</span>
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="px-3 py-2 rounded-lg bg-[#00552B] hover:bg-[#006936] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{t('Đã xong', 'Done')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

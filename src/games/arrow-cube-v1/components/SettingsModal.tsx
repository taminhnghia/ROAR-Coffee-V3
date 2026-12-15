import React, { useRef, useState } from 'react';
import {
  X,
  LogIn,
  LogOut,
  Cloud,
  Download,
  Upload,
  Volume2,
  VolumeX,
  Music,
  Headphones,
  Smartphone,
  Sun,
  Moon,
  RefreshCw,
  ShieldCheck,
  Layers,
  BellRing,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import { CubeOpacityMode, HapticIntensity, Language, PlayerState, ThemeMode } from '../types/game';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SettingsModalProps {
  t: Translations;
  player: PlayerState;
  isSignedIn: boolean;
  isAdmin?: boolean;
  isOnline: boolean;
  syncing: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onOpenAdmin?: () => void;
  onUpdateDisplayName: (name: string) => void;
  onChangeLanguage: (lang: Language) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeCubeOpacity: (opacity: CubeOpacityMode) => void;
  onToggleReminders: () => Promise<boolean>;
  onSendTestNotification: () => Promise<boolean>;
  onToggleSound: () => void;
  onCycleMusicStyle: () => void;
  onToggleHaptics: () => void;
  onChangeHapticIntensity: (intensity: HapticIntensity) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImportJson: (text: string) => boolean;
  onClose: () => void;
}

const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  t,
  player,
  isSignedIn,
  isAdmin = false,
  isOnline,
  syncing,
  onSignIn,
  onSignOut,
  onSyncNow,
  onOpenAdmin,
  onUpdateDisplayName,
  onChangeLanguage,
  onChangeTheme,
  onChangeCubeOpacity,
  onToggleReminders,
  onSendTestNotification,
  onToggleSound,
  onCycleMusicStyle,
  onToggleHaptics,
  onChangeHapticIntensity,
  onExportJson,
  onExportCsv,
  onImportJson,
  onClose,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [nameInput, setNameInput] = useState(player.displayName);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned) return;
    onUpdateDisplayName(cleaned);
    setStatusMsg('✓');
    window.setTimeout(() => setStatusMsg(null), 1500);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result || ''));
      setStatusMsg(ok ? t.importSuccess : t.importError);
      window.setTimeout(() => setStatusMsg(null), 2600);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4">
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            {t.settings}
          </h2>
          <button
            onClick={onClose}
            aria-label={t.close}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* 1. Social Account & Cloud Sync */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.settingsAccount}
            </h3>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Cloud
                    className={`h-5 w-5 shrink-0 ${
                      isSignedIn && isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {player.displayName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isSignedIn
                        ? `Tài khoản Thành viên ROAR · ${player.lastActivePlatform || 'Đã đồng bộ'}`
                        : 'Chưa đăng nhập — Đăng nhập Tài khoản Thành viên ROAR để lưu tiến độ & nhận thưởng'}
                    </p>
                  </div>
                </div>
                {isSignedIn ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={onSyncNow}
                      disabled={!isOnline || syncing}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      <span>{t.syncNow}</span>
                    </button>
                    <button
                      onClick={onSignOut}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t.signOut}</span>
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={onSignIn}
                    className="flex items-center gap-1.5 rounded-lg bg-[#00552B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#006B37] cursor-pointer whitespace-nowrap"
                  >
                    <LogIn className="h-3.5 w-3.5 text-[#C6A667]" />
                    <span>{t.signInGoogle}</span>
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveName} className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  maxLength={40}
                  placeholder={t.displayNameLabel}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t.saveName}
                </button>
              </form>

              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="flex w-full items-center justify-between gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>Mở Admin CMS &amp; Quản lý người dùng</span>
                  </span>
                  <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-extrabold">
                    ADMIN
                  </span>
                </button>
              )}
            </div>
          </section>

          {/* 2. Language Selector */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.settingsLanguage}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => onChangeLanguage(lang.code)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    player.language === lang.code
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </section>

          {/* 3. Studio Theme */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.settingsTheme}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onChangeTheme('light')}
                className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  player.theme === 'light'
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Sun className="h-4 w-4" />
                <span>{t.themeLight}</span>
              </button>
              <button
                onClick={() => onChangeTheme('dark')}
                className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  player.theme === 'dark'
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Moon className="h-4 w-4" />
                <span>{t.themeDark}</span>
              </button>
            </div>
          </section>

          {/* 3B. 3D Cube Transparency Comfort Mode */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Layers className="h-3.5 w-3.5" />
              <span>Độ trong suốt khối 3D</span>
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'frosted' as const, label: 'Mờ nhẹ (Chuẩn)' },
                  { id: 'solid' as const, label: 'Đục 100%' },
                  { id: 'crystal' as const, label: 'Pha lê trong' },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeCubeOpacity(opt.id)}
                  className={`rounded-lg border py-2 px-2 text-xs font-semibold transition-colors cursor-pointer ${
                    player.cubeOpacityMode === opt.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* 3C. Game Reminder Notifications */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <BellRing className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Thông báo nhắc chơi &amp; Điểm danh
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Nhắc lúc {String(player.reminderHour ?? 19).padStart(2, '0')}:00 hằng ngày &amp; khi đầy Tim
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {player.remindersEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      void onSendTestNotification().then((ok) => {
                        setStatusMsg(ok ? 'Đã gửi thông báo thử!' : 'Hãy cấp quyền thông báo cho trình duyệt.');
                        window.setTimeout(() => setStatusMsg(null), 2600);
                      });
                    }}
                    className="rounded-lg border border-blue-200 dark:border-blue-800 px-2 py-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 cursor-pointer"
                  >
                    Thử
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void onToggleReminders();
                  }}
                  role="switch"
                  aria-checked={player.remindersEnabled}
                  className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                    player.remindersEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
                      player.remindersEnabled ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* 4. Audio, Upbeat Music & Haptics */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.settingsAudio}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                onClick={onToggleSound}
                className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 px-2 text-xs font-semibold transition-colors cursor-pointer ${
                  player.soundEnabled
                    ? 'border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                {player.soundEnabled ? <Volume2 className="h-4 w-4 shrink-0" /> : <VolumeX className="h-4 w-4 shrink-0" />}
                <span className="truncate">{t.soundEffects}</span>
              </button>
              <button
                onClick={onCycleMusicStyle}
                className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 px-2 text-xs font-semibold transition-colors cursor-pointer ${
                  player.musicStyle === 'upbeat'
                    ? 'border-fuchsia-500/60 bg-fuchsia-50/70 dark:bg-fuchsia-950/30 text-fuchsia-700 dark:text-fuchsia-300'
                    : player.musicStyle === 'chill'
                    ? 'border-cyan-500/60 bg-cyan-50/70 dark:bg-cyan-950/30 text-cyan-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                {player.musicStyle === 'chill' ? (
                  <Headphones className="h-4 w-4 shrink-0" />
                ) : (
                  <Music className="h-4 w-4 shrink-0" />
                )}
                <span className="truncate">
                  {player.musicStyle === 'upbeat'
                    ? t.musicUpbeat
                    : player.musicStyle === 'chill'
                    ? t.musicChill
                    : t.musicOff}
                </span>
              </button>
              <button
                onClick={onToggleHaptics}
                className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 px-2 text-xs font-semibold transition-colors cursor-pointer ${
                  player.hapticsEnabled
                    ? 'border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                <Smartphone className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.vibration}</span>
              </button>
            </div>

            {/* Haptic Feedback Intensity Slider (Weak / Medium / Strong) */}
            {(() => {
              const levels: { id: HapticIntensity; label: string; value: number }[] = [
                { id: 'weak', label: t.hapticWeak, value: 0 },
                { id: 'medium', label: t.hapticMedium, value: 1 },
                { id: 'strong', label: t.hapticStrong, value: 2 },
              ];
              const currentIntensity: HapticIntensity = player.hapticIntensity || 'medium';
              const currentIdx = levels.find((l) => l.id === currentIntensity)?.value ?? 1;
              const activeLabel = levels[currentIdx]?.label ?? t.hapticMedium;
              const pct = currentIdx * 50;

              return (
                <div
                  className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-3 space-y-2.5 transition-opacity ${
                    player.hapticsEnabled ? 'opacity-100' : 'opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <Smartphone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{t.hapticIntensityLabel}</span>
                    </span>
                    <span className="rounded-md bg-emerald-600/15 dark:bg-emerald-500/20 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      {activeLabel}
                    </span>
                  </div>

                  <div className="relative flex items-center py-1">
                    <div className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500 transition-all duration-150"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={1}
                      aria-label={t.hapticIntensityLabel}
                      value={currentIdx}
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        const target = levels[idx]?.id ?? 'medium';
                        onChangeHapticIntensity(target);
                      }}
                      className="relative z-10 w-full h-4 cursor-pointer appearance-none bg-transparent accent-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {levels.map((lvl) => {
                      const active = currentIntensity === lvl.id && player.hapticsEnabled;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => onChangeHapticIntensity(lvl.id)}
                          className={`rounded-md py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </section>

          {/* 5. Backup & Data Export */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.settingsBackup}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={onExportJson}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.exportJson}</span>
              </button>
              <button
                onClick={onExportCsv}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.exportCsv}</span>
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t.importJson}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            {statusMsg && (
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">{statusMsg}</p>
            )}
          </section>

          {/* 6. PWA Offline Install */}
          {!isInstalled && (isInstallable || isIOS) && (
            <section className="border-t border-slate-200 dark:border-slate-800 pt-4">
              {isInstallable ? (
                <button
                  onClick={install}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-white py-2.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>{t.installApp}</span>
                </button>
              ) : (
                <div>
                  <button
                    onClick={() => setShowIOSGuide((v) => !v)}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <span>{t.installIOS}</span>
                  </button>
                  {showIOSGuide && (
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                      {t.installIOSDesc}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

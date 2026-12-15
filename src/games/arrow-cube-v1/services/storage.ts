import {
  CubeOpacityMode,
  CubeSkinId,
  DailyMission,
  HapticIntensity,
  MechanicTutorialId,
  PlayerState,
  RedeemedVoucher,
} from '../types/game';
import { getCurrentWeekKey } from '../game/rewardsConfig';

const STORAGE_KEY = 'arrow_puzzle_3d_player_v2';

export function generateReferralCode(seedText?: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  if (seedText && seedText !== 'local-player') {
    let h = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      h ^= seedText.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    for (let i = 0; i < 5; i++) {
      h = Math.imul(h ^ (h >>> 13), 16777619);
      out += alphabet[Math.abs(h) % alphabet.length];
    }
  } else {
    for (let i = 0; i < 5; i++) {
      out += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `ROAR-${out}`;
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDailyMissions(): DailyMission[] {
  return [
    {
      id: 'm_blocks',
      type: 'clear_blocks',
      target: 35,
      progress: 0,
      rewardCoins: 120,
      rewardHints: 1,
      claimed: false,
    },
    {
      id: 'm_levels',
      type: 'complete_levels',
      target: 2,
      progress: 0,
      rewardCoins: 180,
      rewardHints: 1,
      claimed: false,
    },
    {
      id: 'm_combo',
      type: 'combo_streak',
      target: 6,
      progress: 0,
      rewardCoins: 150,
      rewardHints: 1,
      claimed: false,
    },
    {
      id: 'm_timed',
      type: 'timed_or_pvp',
      target: 1,
      progress: 0,
      rewardCoins: 220,
      rewardHints: 2,
      claimed: false,
    },
  ];
}

export function createDefaultPlayerState(): PlayerState {
  const now = Date.now();
  return {
    uid: 'local-player',
    displayName: 'Player',
    currentLevel: 1,
    highestLevel: 1,
    coins: 250,
    hearts: 5,
    maxHearts: 5,
    regenLevel: 0,
    lastHeartRegenAt: now,
    hints: 3,
    bombs: 2,
    scans: 2,
    wands: 3,
    activeSkin: 'neon',
    unlockedSkins: ['neon'],
    dailyCubeCompletedDate: '',
    dailyCubeBestTimeSec: 0,
    seenMechanics: [],
    winStreak: 0,
    bestWinStreak: 0,
    totalStars: 0,
    levelStars: {},
    loginStreakDay: 0,
    lastLoginClaimDate: '',
    claimedPassTiers: [],
    claimedCmsPostIds: [],
    totalCheckInDays: 0,
    totalCheckInCoins: 0,
    dailyIncomeDate: getTodayDateKey(),
    dailyLevelsClearedToday: 0,
    claimedIncomeMilestones: [],
    lastLuckySpinDate: '',
    totalScore: 0,
    bestTimedScore: 0,
    pvpWins: 0,
    blocksClearedTotal: 0,
    language: 'vi',
    theme: 'dark',
    cubeOpacityMode: 'frosted',
    soundEnabled: true,
    musicEnabled: true,
    musicStyle: 'upbeat',
    hapticsEnabled: true,
    hapticIntensity: 'medium',
    remindersEnabled: false,
    reminderHour: 19,
    heartFullNotify: true,
    lastActivePlatform: detectCurrentPlatform(),
    lastSyncedAtMs: 0,
    friendIds: [],
    unlockedLevels: [1],
    completedLevels: [],
    dailyMissionDate: getTodayDateKey(),
    dailyMissions: createDailyMissions(),
    activePuzzle: null,
    redeemedVouchers: [],
    referralCode: generateReferralCode(),
    claimedReferralCode: '',
    weeklyScore: 0,
    weeklyKey: getCurrentWeekKey(),
    localUpdatedAt: now,
  };
}

export function detectCurrentPlatform(): string {
  if (typeof navigator === 'undefined') return 'Web';
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true);
  const ua = navigator.userAgent || '';
  if (/iphone|ipad|ipod/i.test(ua)) return isStandalone ? 'iOS App' : 'iOS Safari';
  if (/android/i.test(ua)) return isStandalone ? 'Android App' : 'Android Web';
  if (/macintosh|mac os/i.test(ua)) return isStandalone ? 'macOS App' : 'macOS Web';
  if (/windows/i.test(ua)) return isStandalone ? 'Windows App' : 'Windows Web';
  return isStandalone ? 'PWA App' : 'Desktop Web';
}

/** Milliseconds required to regenerate 1 heart based on regenLevel (3 min base, -20% per level) */
export function getHeartRegenIntervalMs(regenLevel: number): number {
  const baseMs = 180_000; // 3 minutes
  const factor = Math.pow(0.8, Math.max(0, Math.min(5, regenLevel)));
  return Math.max(45_000, Math.round(baseMs * factor));
}

/** Applies elapsed passive heart regeneration */
export function applyHeartRegeneration(state: PlayerState, now = Date.now()): PlayerState {
  if (state.hearts >= state.maxHearts) {
    return { ...state, lastHeartRegenAt: now };
  }
  const interval = getHeartRegenIntervalMs(state.regenLevel);
  const elapsed = Math.max(0, now - state.lastHeartRegenAt);
  const gained = Math.floor(elapsed / interval);
  if (gained <= 0) return state;

  const newHearts = Math.min(state.maxHearts, state.hearts + gained);
  const newLastRegen =
    newHearts >= state.maxHearts ? now : state.lastHeartRegenAt + gained * interval;
  return {
    ...state,
    hearts: newHearts,
    lastHeartRegenAt: newLastRegen,
  };
}

/** Refreshes daily missions, daily income milestones, and weekly tournament score on new day/week */
export function ensureFreshDailyMissions(state: PlayerState): PlayerState {
  const today = getTodayDateKey();
  const weekKey = getCurrentWeekKey();
  const missionsFresh =
    state.dailyMissionDate === today && Array.isArray(state.dailyMissions) && state.dailyMissions.length > 0;
  const incomeFresh = state.dailyIncomeDate === today;
  const weekFresh = state.weeklyKey === weekKey;
  const hasRefCode = typeof state.referralCode === 'string' && state.referralCode.length >= 6;
  if (missionsFresh && incomeFresh && weekFresh && hasRefCode) {
    return state;
  }
  return {
    ...state,
    dailyMissionDate: today,
    dailyMissions: missionsFresh ? state.dailyMissions : createDailyMissions(),
    dailyIncomeDate: today,
    dailyLevelsClearedToday: incomeFresh ? state.dailyLevelsClearedToday : 0,
    claimedIncomeMilestones: incomeFresh ? state.claimedIncomeMilestones : [],
    weeklyKey: weekKey,
    weeklyScore: weekFresh ? state.weeklyScore || 0 : 0,
    referralCode: hasRefCode ? state.referralCode : generateReferralCode(state.uid),
    redeemedVouchers: Array.isArray(state.redeemedVouchers) ? state.redeemedVouchers : [],
    claimedReferralCode: typeof state.claimedReferralCode === 'string' ? state.claimedReferralCode : '',
  };
}

export function loadLocalPlayerState(): PlayerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultPlayerState();
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    const merged: PlayerState = {
      ...createDefaultPlayerState(),
      ...parsed,
    };
    return ensureFreshDailyMissions(applyHeartRegeneration(merged));
  } catch {
    return createDefaultPlayerState();
  }
}

export function saveLocalPlayerState(state: PlayerState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, localUpdatedAt: Date.now() }));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/** Export player save as downloadable JSON file */
export function exportBackupJSON(state: PlayerState): void {
  const payload = {
    app: 'Arrow Puzzle 3D',
    exportedAt: new Date().toISOString(),
    version: 1,
    data: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `arrow-puzzle-3d-backup-${getTodayDateKey()}.json`);
}

/** Export player stats & mission summary as downloadable CSV file */
export function exportStatsCSV(state: PlayerState): void {
  const rows = [
    ['Metric', 'Value'],
    ['Display Name', state.displayName],
    ['Current Level', String(state.currentLevel)],
    ['Highest Level', String(state.highestLevel)],
    ['Total Score', String(state.totalScore)],
    ['Best Timed Score', String(state.bestTimedScore)],
    ['PvP Wins', String(state.pvpWins)],
    ['Blocks Cleared Total', String(state.blocksClearedTotal)],
    ['Coins', String(state.coins)],
    ['Hearts', `${state.hearts}/${state.maxHearts}`],
    ['Regen Level', String(state.regenLevel)],
    ['Hints', String(state.hints)],
    ['Bombs', String(state.bombs)],
    ['Scans', String(state.scans)],
    ['Magic Wands', String(state.wands)],
    ['Active Cube Skin', state.activeSkin],
    ['Daily Cube Best Time (s)', String(state.dailyCubeBestTimeSec)],
    ['Win Streak', String(state.winStreak)],
    ['Best Win Streak', String(state.bestWinStreak)],
    ['Total Stars', String(state.totalStars)],
    ['Login Streak Day', String(state.loginStreakDay)],
    ['Exported At', new Date().toISOString()],
  ];
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `arrow-puzzle-3d-stats-${getTodayDateKey()}.csv`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Parse and validate an imported JSON backup file */
export function parseBackupJSON(jsonText: string, currentUid: string): PlayerState | null {
  try {
    const parsed = JSON.parse(jsonText);
    const data = parsed?.data ?? parsed;
    if (!data || typeof data.currentLevel !== 'number' || typeof data.coins !== 'number') {
      return null;
    }
    const base = createDefaultPlayerState();
    const validSkins: CubeSkinId[] = ['neon', 'ink', 'arctic', 'luxury', 'legendary'];
    const validMechanics: MechanicTutorialId[] = [
      'dual',
      'triple',
      'redirect',
      'stop',
      'edgeRail',
      'frozen',
      'keyLock',
    ];
    const parsedUnlockedSkins: CubeSkinId[] = Array.isArray(data.unlockedSkins)
      ? Array.from(
          new Set<CubeSkinId>([
            'neon',
            ...data.unlockedSkins.filter((s: unknown): s is CubeSkinId =>
              validSkins.includes(s as CubeSkinId)
            ),
          ])
        )
      : ['neon'];
    const parsedActiveSkin: CubeSkinId =
      validSkins.includes(data.activeSkin) && parsedUnlockedSkins.includes(data.activeSkin)
        ? data.activeSkin
        : 'neon';
    const parsedSeenMechanics: MechanicTutorialId[] = Array.isArray(data.seenMechanics)
      ? Array.from(
          new Set<MechanicTutorialId>(
            data.seenMechanics.filter((m: unknown): m is MechanicTutorialId =>
              validMechanics.includes(m as MechanicTutorialId)
            )
          )
        )
      : [];

    return ensureFreshDailyMissions(
      applyHeartRegeneration({
        ...base,
        ...data,
        uid: currentUid,
        currentLevel: Math.max(1, Math.floor(data.currentLevel)),
        highestLevel: Math.max(1, Math.floor(data.highestLevel ?? data.currentLevel)),
        coins: Math.max(0, Math.floor(data.coins)),
        hearts: Math.max(0, Math.min(10, Math.floor(data.hearts ?? 5))),
        maxHearts: Math.max(3, Math.min(10, Math.floor(data.maxHearts ?? 5))),
        regenLevel: Math.max(0, Math.min(5, Math.floor(data.regenLevel ?? 0))),
        wands: Math.max(0, Math.min(10000, Math.floor(data.wands ?? 3))),
        activeSkin: parsedActiveSkin,
        unlockedSkins: parsedUnlockedSkins,
        dailyCubeCompletedDate:
          typeof data.dailyCubeCompletedDate === 'string'
            ? data.dailyCubeCompletedDate.slice(0, 16)
            : '',
        dailyCubeBestTimeSec: Math.max(
          0,
          Math.min(86400, Math.floor(data.dailyCubeBestTimeSec ?? 0))
        ),
        seenMechanics: parsedSeenMechanics,
        winStreak: Math.max(0, Math.min(10000, Math.floor(data.winStreak ?? 0))),
        bestWinStreak: Math.max(0, Math.min(10000, Math.floor(data.bestWinStreak ?? 0))),
        totalStars: Math.max(0, Math.min(1000000, Math.floor(data.totalStars ?? 0))),
        levelStars:
          data.levelStars && typeof data.levelStars === 'object' && !Array.isArray(data.levelStars)
            ? Object.fromEntries(
                Object.entries(data.levelStars as Record<string, unknown>)
                  .filter(([k, v]) => /^\d{1,6}$/.test(k) && typeof v === 'number')
                  .map(([k, v]) => [k, Math.max(1, Math.min(3, Math.floor(v as number)))])
              )
            : {},
        loginStreakDay: Math.max(0, Math.min(7, Math.floor(data.loginStreakDay ?? 0))),
        lastLoginClaimDate:
          typeof data.lastLoginClaimDate === 'string'
            ? data.lastLoginClaimDate.slice(0, 16)
            : '',
        claimedPassTiers: Array.isArray(data.claimedPassTiers)
          ? Array.from(
              new Set<number>(
                data.claimedPassTiers
                  .filter((n: unknown): n is number => typeof n === 'number' && Number.isFinite(n))
                  .map((n: number) => Math.max(1, Math.min(20, Math.floor(n))))
              )
            ).slice(0, 20)
          : [],
        claimedCmsPostIds: Array.isArray(data.claimedCmsPostIds)
          ? Array.from(
              new Set<string>(
                data.claimedCmsPostIds.filter(
                  (id: unknown): id is string =>
                    typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id)
                )
              )
            ).slice(0, 100)
          : [],
        totalCheckInDays: Math.max(0, Math.min(100000, Math.floor(data.totalCheckInDays ?? 0))),
        totalCheckInCoins: Math.max(0, Math.min(100000000, Math.floor(data.totalCheckInCoins ?? 0))),
        dailyIncomeDate:
          typeof data.dailyIncomeDate === 'string' ? data.dailyIncomeDate.slice(0, 16) : getTodayDateKey(),
        dailyLevelsClearedToday: Math.max(0, Math.min(1000, Math.floor(data.dailyLevelsClearedToday ?? 0))),
        claimedIncomeMilestones: Array.isArray(data.claimedIncomeMilestones)
          ? data.claimedIncomeMilestones
              .filter((n: unknown): n is number => typeof n === 'number' && Number.isFinite(n))
              .map((n: number) => Math.max(1, Math.min(50, Math.floor(n))))
              .slice(0, 10)
          : [],
        lastLuckySpinDate:
          typeof data.lastLuckySpinDate === 'string' ? data.lastLuckySpinDate.slice(0, 16) : '',
        cubeOpacityMode: (['frosted', 'solid', 'crystal'].includes(data.cubeOpacityMode)
          ? data.cubeOpacityMode
          : 'frosted') as CubeOpacityMode,
        hapticIntensity: (['weak', 'medium', 'strong'].includes(data.hapticIntensity)
          ? data.hapticIntensity
          : 'medium') as HapticIntensity,
        reminderHour: Math.max(0, Math.min(23, Math.floor(data.reminderHour ?? 19))),
        heartFullNotify: typeof data.heartFullNotify === 'boolean' ? data.heartFullNotify : true,
        redeemedVouchers: Array.isArray(data.redeemedVouchers)
          ? (data.redeemedVouchers as RedeemedVoucher[])
              .filter((v) => v && typeof v.code === 'string' && typeof v.title === 'string')
              .slice(0, 50)
          : [],
        referralCode:
          typeof data.referralCode === 'string' && data.referralCode.length >= 6
            ? data.referralCode.slice(0, 20)
            : generateReferralCode(currentUid),
        claimedReferralCode:
          typeof data.claimedReferralCode === 'string' ? data.claimedReferralCode.slice(0, 20) : '',
        weeklyScore: Math.max(0, Math.min(100000000, Math.floor(data.weeklyScore ?? 0))),
        weeklyKey:
          typeof data.weeklyKey === 'string' && data.weeklyKey.length <= 16
            ? data.weeklyKey
            : getCurrentWeekKey(),
      })
    );
  } catch {
    return null;
  }
}

/** Request browser notification permission for daily mission reminders */
export async function enableDailyMissionReminder(title: string, body: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  try {
    const perm =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

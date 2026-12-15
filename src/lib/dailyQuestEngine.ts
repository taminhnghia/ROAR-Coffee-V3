// Cross-ecosystem Daily ROAR Quest progress engine

export type DailyQuestStepId = 'explore' | 'brew_or_read' | 'play_game' | 'compare_or_community';

export interface DailyQuestStepMeta {
  id: DailyQuestStepId;
  titleVi: string;
  titleEn: string;
  hintVi: string;
  hintEn: string;
  path: string;
}

export const DAILY_QUEST_STEPS: DailyQuestStepMeta[] = [
  {
    id: 'explore',
    titleVi: 'Khám phá gu cà phê ROAR',
    titleEn: 'Explore ROAR Coffees',
    hintVi: 'Ghé Cửa hàng, xem chi tiết 1 sản phẩm hoặc Tìm Gu 30s',
    hintEn: 'Visit Shop, open a product or try the 30s Taste Quiz',
    path: '/shop',
  },
  {
    id: 'brew_or_read',
    titleVi: 'Thử công thức pha hoặc đọc Tạp chí',
    titleEn: 'Try Brew Timer or Read Journal',
    hintVi: 'Bấm giờ pha chế chuẩn quán hoặc đọc 1 bài Cẩm nang',
    hintEn: 'Start the Live Brew Timer or read a Journal guide',
    path: '/dong-ho-pha-che',
  },
  {
    id: 'play_game',
    titleVi: 'Chơi 1 ván Mini-Game ROAR',
    titleEn: 'Play a ROAR Mini-Game',
    hintVi: 'Ghé sảnh 64 mini-game giải trí săn quà miễn phí',
    hintEn: 'Visit the 64-game arena to spin or play for rewards',
    path: '/play',
  },
  {
    id: 'compare_or_community',
    titleVi: 'So sánh gu hoặc ghé Cộng đồng',
    titleEn: 'Compare Coffees or Visit Community',
    hintVi: 'So sánh 2 sản phẩm bằng Radar hoặc ghé Cộng đồng / Ưu đãi',
    hintEn: 'Compare coffees on Radar chart or check Community / Promos',
    path: '/community',
  },
];

export const DAILY_QUEST_TARGET = 3;
export const DAILY_QUEST_REWARD_CODE = 'ROARWELCOME10';

export interface DailyQuestState {
  dateKey: string;
  completed: DailyQuestStepId[];
  claimed: boolean;
}

const STORAGE_KEY = 'roar_daily_quest_v1';
const EVENT_NAME = 'roar-daily-quest-sync';

function getVietnamDateKey(): string {
  try {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const vn = new Date(utcMs + 7 * 3600000);
    const y = vn.getFullYear();
    const m = String(vn.getMonth() + 1).padStart(2, '0');
    const d = String(vn.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getDailyQuestState(): DailyQuestState {
  const today = getVietnamDateKey();
  if (typeof window === 'undefined') {
    return { dateKey: today, completed: [], claimed: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { dateKey: today, completed: [], claimed: false };
    const parsed = JSON.parse(raw) as Partial<DailyQuestState>;
    if (parsed.dateKey !== today) {
      return { dateKey: today, completed: [], claimed: false };
    }
    const validIds = new Set<DailyQuestStepId>(DAILY_QUEST_STEPS.map((s) => s.id));
    const completed = Array.isArray(parsed.completed)
      ? parsed.completed.filter((id): id is DailyQuestStepId => validIds.has(id as DailyQuestStepId))
      : [];
    return { dateKey: today, completed, claimed: Boolean(parsed.claimed) };
  } catch {
    return { dateKey: today, completed: [], claimed: false };
  }
}

function saveDailyQuestState(next: DailyQuestState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }));
}

export function completeQuestStep(stepId: DailyQuestStepId): { newlyCompleted: boolean; state: DailyQuestState } {
  const current = getDailyQuestState();
  if (current.completed.includes(stepId)) {
    return { newlyCompleted: false, state: current };
  }
  const next: DailyQuestState = {
    ...current,
    completed: [...current.completed, stepId],
  };
  saveDailyQuestState(next);
  return { newlyCompleted: true, state: next };
}

export function claimDailyQuestReward(): DailyQuestState {
  const current = getDailyQuestState();
  if (current.completed.length < DAILY_QUEST_TARGET || current.claimed) {
    return current;
  }
  const next: DailyQuestState = { ...current, claimed: true };
  saveDailyQuestState(next);
  return next;
}

export function subscribeDailyQuest(listener: (state: DailyQuestState) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener(getDailyQuestState());
  window.addEventListener(EVENT_NAME, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(EVENT_NAME, handler);
    window.removeEventListener('storage', handler);
  };
}

export function trackRouteForDailyQuest(cleanPath: string): void {
  const p = String(cleanPath || '/');
  if (
    p === '/shop' ||
    p.startsWith('/product/') ||
    p.startsWith('/coffee/') ||
    p.startsWith('/coffee-lab') ||
    p.startsWith('/tim-gu-ca-phe')
  ) {
    completeQuestStep('explore');
  }
  if (
    p.startsWith('/journal') ||
    p.startsWith('/brewing') ||
    p.startsWith('/cam-nang-pha-che') ||
    p.startsWith('/dong-ho-pha-che')
  ) {
    completeQuestStep('brew_or_read');
  }
  if (p.startsWith('/play') || p.startsWith('/games') || p.startsWith('/roar-play') || p.startsWith('/game')) {
    completeQuestStep('play_game');
  }
  if (
    p.startsWith('/community') ||
    p.startsWith('/cong-dong') ||
    p.startsWith('/promotions') ||
    p.startsWith('/voucher') ||
    p.startsWith('/san-voucher')
  ) {
    completeQuestStep('compare_or_community');
  }
}

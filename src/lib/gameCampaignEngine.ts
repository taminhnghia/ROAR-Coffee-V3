import type { GameKey } from './gamesCatalog';

export type CampaignDifficultyId = 'rookie' | 'pro' | 'master' | 'legend';

export interface CampaignDifficultyMeta {
  id: CampaignDifficultyId;
  labelVi: string;
  labelEn: string;
  shortVi: string;
  shortEn: string;
  multiplier: number;
  bpmBoost: number;
  accent: string;
  badgeBg: string;
  badgeText: string;
}

export const CAMPAIGN_DIFFICULTIES: CampaignDifficultyMeta[] = [
  {
    id: 'rookie',
    labelVi: 'Tân Binh',
    labelEn: 'Rookie',
    shortVi: 'Tân Binh ×1.0',
    shortEn: 'Rookie ×1.0',
    multiplier: 1.0,
    bpmBoost: 0,
    accent: '#34D399',
    badgeBg: 'bg-emerald-500/15 border-emerald-400/40',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'pro',
    labelVi: 'Chuyên Nghiệp',
    labelEn: 'Pro',
    shortVi: 'Chuyên Nghiệp ×1.25',
    shortEn: 'Pro ×1.25',
    multiplier: 1.25,
    bpmBoost: 0.03,
    accent: '#38BDF8',
    badgeBg: 'bg-sky-500/15 border-sky-400/40',
    badgeText: 'text-sky-700 dark:text-sky-300',
  },
  {
    id: 'master',
    labelVi: 'Cao Thủ',
    labelEn: 'Master',
    shortVi: 'Cao Thủ ×1.6',
    shortEn: 'Master ×1.6',
    multiplier: 1.6,
    bpmBoost: 0.06,
    accent: '#F59E0B',
    badgeBg: 'bg-amber-500/15 border-amber-400/45',
    badgeText: 'text-amber-700 dark:text-amber-300',
  },
  {
    id: 'legend',
    labelVi: 'Huyền Thoại',
    labelEn: 'Legend',
    shortVi: 'Huyền Thoại ×2.0',
    shortEn: 'Legend ×2.0',
    multiplier: 2.0,
    bpmBoost: 0.1,
    accent: '#F43F5E',
    badgeBg: 'bg-rose-500/15 border-rose-400/45',
    badgeText: 'text-rose-700 dark:text-rose-300',
  },
];

export interface CampaignStageMeta {
  stage: number; // 1..10
  titleVi: string;
  titleEn: string;
  isBoss: boolean;
  bossKind?: 'mini' | 'final';
  targetFactor: number;
  baseCoinReward: number;
}

export const CAMPAIGN_STAGES: CampaignStageMeta[] = [
  { stage: 1, titleVi: 'Vòng 1 · Khởi Động', titleEn: 'Stage 1 · Warm-Up', isBoss: false, targetFactor: 0.65, baseCoinReward: 15 },
  { stage: 2, titleVi: 'Vòng 2 · Nhịp Điệu', titleEn: 'Stage 2 · Rhythm', isBoss: false, targetFactor: 0.85, baseCoinReward: 20 },
  { stage: 3, titleVi: 'Vòng 3 · Tăng Tốc', titleEn: 'Stage 3 · Acceleration', isBoss: false, targetFactor: 1.05, baseCoinReward: 25 },
  { stage: 4, titleVi: 'Vòng 4 · Cao Nguyên', titleEn: 'Stage 4 · Highland Run', isBoss: false, targetFactor: 1.25, baseCoinReward: 30 },
  { stage: 5, titleVi: 'Vòng 5 · MINI-BOSS', titleEn: 'Stage 5 · MINI-BOSS', isBoss: true, bossKind: 'mini', targetFactor: 1.55, baseCoinReward: 65 },
  { stage: 6, titleVi: 'Vòng 6 · Bứt Phá', titleEn: 'Stage 6 · Breakthrough', isBoss: false, targetFactor: 1.75, baseCoinReward: 40 },
  { stage: 7, titleVi: 'Vòng 7 · Thử Lửa', titleEn: 'Stage 7 · Fire Trial', isBoss: false, targetFactor: 2.0, baseCoinReward: 45 },
  { stage: 8, titleVi: 'Vòng 8 · Bão Espresso', titleEn: 'Stage 8 · Espresso Storm', isBoss: false, targetFactor: 2.3, baseCoinReward: 55 },
  { stage: 9, titleVi: 'Vòng 9 · Tiền Tuyến', titleEn: 'Stage 9 · Frontline', isBoss: false, targetFactor: 2.65, baseCoinReward: 65 },
  { stage: 10, titleVi: 'Vòng 10 · ĐẠI BOSS', titleEn: 'Stage 10 · FINAL BOSS', isBoss: true, bossKind: 'final', targetFactor: 3.1, baseCoinReward: 140 },
];

export interface DifficultyCampaignProgress {
  unlockedStage: number; // 1..10
  selectedStage: number; // 1..10
  stars: Record<number, number>; // stage -> 1..3
  bestScores: Record<number, number>;
}

export interface GameCampaignRecord {
  selectedDifficulty: CampaignDifficultyId;
  tiers: Record<CampaignDifficultyId, DifficultyCampaignProgress>;
  updatedAt: number;
}

export interface CampaignEvaluationResult {
  gameKey: GameKey;
  difficulty: CampaignDifficultyId;
  stage: number;
  stageMeta: CampaignStageMeta;
  difficultyMeta: CampaignDifficultyMeta;
  rawScore: number;
  effectiveScore: number;
  targetScore: number;
  cleared: boolean;
  starsEarned: number; // 0..3
  previousStars: number;
  isFirstClear: boolean;
  bonusCoins: number;
  unlockedNextStage: number | null; // 2..10 if newly unlocked
  totalStarsInTier: number; // 0..30
}

const STORAGE_KEY = 'roar_game_campaign_v1';

function createEmptyTier(): DifficultyCampaignProgress {
  return {
    unlockedStage: 1,
    selectedStage: 1,
    stars: {},
    bestScores: {},
  };
}

function createEmptyGameRecord(): GameCampaignRecord {
  return {
    selectedDifficulty: 'rookie',
    tiers: {
      rookie: createEmptyTier(),
      pro: createEmptyTier(),
      master: createEmptyTier(),
      legend: createEmptyTier(),
    },
    updatedAt: Date.now(),
  };
}

function readAllRecords(): Partial<Record<GameKey, GameCampaignRecord>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllRecords(records: Partial<Record<GameKey, GameCampaignRecord>>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

export function getDifficultyMeta(id: CampaignDifficultyId): CampaignDifficultyMeta {
  return CAMPAIGN_DIFFICULTIES.find((d) => d.id === id) || CAMPAIGN_DIFFICULTIES[0];
}

export function getStageMeta(stage: number): CampaignStageMeta {
  const clamped = Math.max(1, Math.min(10, Math.round(stage)));
  return CAMPAIGN_STAGES[clamped - 1] || CAMPAIGN_STAGES[0];
}

export function loadGameCampaign(gameKey: GameKey): GameCampaignRecord {
  const all = readAllRecords();
  const existing = all[gameKey];
  if (!existing || !existing.tiers) {
    return createEmptyGameRecord();
  }
  const base = createEmptyGameRecord();
  const tiers: Record<CampaignDifficultyId, DifficultyCampaignProgress> = {
    rookie: { ...base.tiers.rookie, ...(existing.tiers.rookie || {}) },
    pro: { ...base.tiers.pro, ...(existing.tiers.pro || {}) },
    master: { ...base.tiers.master, ...(existing.tiers.master || {}) },
    legend: { ...base.tiers.legend, ...(existing.tiers.legend || {}) },
  };
  return {
    selectedDifficulty: existing.selectedDifficulty || 'rookie',
    tiers,
    updatedAt: existing.updatedAt || Date.now(),
  };
}

export function saveGameCampaignSelection(
  gameKey: GameKey,
  difficulty: CampaignDifficultyId,
  stage?: number
): GameCampaignRecord {
  const all = readAllRecords();
  const rec = loadGameCampaign(gameKey);
  rec.selectedDifficulty = difficulty;
  const tier = rec.tiers[difficulty];
  if (typeof stage === 'number') {
    tier.selectedStage = Math.max(1, Math.min(tier.unlockedStage, Math.round(stage)));
  } else {
    tier.selectedStage = Math.max(1, Math.min(tier.unlockedStage, tier.selectedStage || 1));
  }
  rec.updatedAt = Date.now();
  all[gameKey] = rec;
  writeAllRecords(all);
  return rec;
}

export function getTierTotalStars(tier: DifficultyCampaignProgress): number {
  let total = 0;
  for (let s = 1; s <= 10; s++) {
    total += Math.max(0, Math.min(3, Number(tier.stars[s] || 0)));
  }
  return total;
}

export function getCampaignTargetScore(difficulty: CampaignDifficultyId, stage: number): number {
  const diff = getDifficultyMeta(difficulty);
  const st = getStageMeta(stage);
  // Accessible base score scale so all 74 games (from 10-pt casual to 2000-pt arcade) feel rewarding
  return Math.max(10, Math.round(40 * st.targetFactor * diff.multiplier));
}

export function evaluateCampaignRun(params: {
  gameKey: GameKey;
  difficulty: CampaignDifficultyId;
  stage: number;
  rawScore: number;
  won?: boolean;
}): { record: GameCampaignRecord; result: CampaignEvaluationResult } {
  const { gameKey, difficulty, stage } = params;
  const diffMeta = getDifficultyMeta(difficulty);
  const stageMeta = getStageMeta(stage);
  const clampedStage = stageMeta.stage;

  const rawScore = Math.max(0, Math.round(Number(params.rawScore || 0)));
  const effectiveScore = Math.round(rawScore * diffMeta.multiplier);
  const targetScore = getCampaignTargetScore(difficulty, clampedStage);

  // Determine clear & stars: explicit win OR hitting target score (or solid progress)
  const ratio = targetScore > 0 ? effectiveScore / targetScore : 1;
  const cleared = Boolean(params.won) || ratio >= 1 || (rawScore >= 1 && clampedStage === 1 && ratio >= 0.45);

  let starsEarned = 0;
  if (cleared) {
    if (ratio >= 1.65 || (params.won && ratio >= 1.25)) {
      starsEarned = 3;
    } else if (ratio >= 1.22 || (params.won && ratio >= 0.85)) {
      starsEarned = 2;
    } else {
      starsEarned = 1;
    }
  }

  const all = readAllRecords();
  const rec = loadGameCampaign(gameKey);
  rec.selectedDifficulty = difficulty;
  const tier = rec.tiers[difficulty];

  const previousStars = Number(tier.stars[clampedStage] || 0);
  const isFirstClear = cleared && previousStars === 0;
  if (starsEarned > previousStars) {
    tier.stars[clampedStage] = starsEarned;
  }
  if (effectiveScore > Number(tier.bestScores[clampedStage] || 0)) {
    tier.bestScores[clampedStage] = effectiveScore;
  }

  let unlockedNextStage: number | null = null;
  if (cleared && clampedStage < 10 && tier.unlockedStage <= clampedStage) {
    tier.unlockedStage = clampedStage + 1;
    unlockedNextStage = clampedStage + 1;
  }

  const starDelta = Math.max(0, starsEarned - previousStars);
  let bonusCoins = 0;
  if (cleared) {
    const base = Math.round(stageMeta.baseCoinReward * diffMeta.multiplier);
    if (isFirstClear) {
      bonusCoins = base + starsEarned * Math.round(10 * diffMeta.multiplier);
    } else if (starDelta > 0) {
      bonusCoins = Math.round(base * 0.45) + starDelta * Math.round(12 * diffMeta.multiplier);
    } else {
      bonusCoins = Math.max(8, Math.round(base * 0.25));
    }
  }

  rec.updatedAt = Date.now();
  all[gameKey] = rec;
  writeAllRecords(all);

  return {
    record: rec,
    result: {
      gameKey,
      difficulty,
      stage: clampedStage,
      stageMeta,
      difficultyMeta: diffMeta,
      rawScore,
      effectiveScore,
      targetScore,
      cleared,
      starsEarned,
      previousStars,
      isFirstClear,
      bonusCoins,
      unlockedNextStage,
      totalStarsInTier: getTierTotalStars(tier),
    },
  };
}

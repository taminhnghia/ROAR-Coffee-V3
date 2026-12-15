export type MasteryMedal = 'none' | 'bronze' | 'silver' | 'gold' | 'diamond';

export interface DailyArcadeMission {
  id: 'play_distinct_3' | 'score_500_any' | 'complete_5_matches';
  titleVi: string;
  titleEn: string;
  target: number;
  progress: number;
  xpReward: number;
  claimed: boolean;
}

export interface ArcadeMasteryState {
  xp: number;
  totalMatches: number;
  totalHighRanks: number;
  currentStreak: number;
  bestStreak: number;
  gameBestScores: Record<string, number>;
  gameMedals: Record<string, MasteryMedal>;
  dailyDateKey: string;
  dailyDistinctGames: string[];
  dailyMatches: number;
  dailyHighScoreHit: number;
  dailyClaimedMissions: Record<string, boolean>;
}

const STORAGE_KEY = 'roar_arcade_mastery_v1';

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getDefaultArcadeMasteryState(): ArcadeMasteryState {
  return {
    xp: 0,
    totalMatches: 0,
    totalHighRanks: 0,
    currentStreak: 0,
    bestStreak: 0,
    gameBestScores: {},
    gameMedals: {},
    dailyDateKey: todayKey(),
    dailyDistinctGames: [],
    dailyMatches: 0,
    dailyHighScoreHit: 0,
    dailyClaimedMissions: {},
  };
}

export function loadArcadeMasteryState(): ArcadeMasteryState {
  const base = getDefaultArcadeMasteryState();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<ArcadeMasteryState>;
    const curDay = todayKey();
    const sameDay = parsed.dailyDateKey === curDay;
    return {
      xp: Math.max(0, Number(parsed.xp || 0)),
      totalMatches: Math.max(0, Number(parsed.totalMatches || 0)),
      totalHighRanks: Math.max(0, Number(parsed.totalHighRanks || 0)),
      currentStreak: Math.max(0, Number(parsed.currentStreak || 0)),
      bestStreak: Math.max(0, Number(parsed.bestStreak || 0)),
      gameBestScores: parsed.gameBestScores && typeof parsed.gameBestScores === 'object' ? parsed.gameBestScores : {},
      gameMedals: parsed.gameMedals && typeof parsed.gameMedals === 'object' ? parsed.gameMedals : {},
      dailyDateKey: curDay,
      dailyDistinctGames: sameDay && Array.isArray(parsed.dailyDistinctGames) ? parsed.dailyDistinctGames : [],
      dailyMatches: sameDay ? Math.max(0, Number(parsed.dailyMatches || 0)) : 0,
      dailyHighScoreHit: sameDay ? Math.max(0, Number(parsed.dailyHighScoreHit || 0)) : 0,
      dailyClaimedMissions:
        sameDay && parsed.dailyClaimedMissions && typeof parsed.dailyClaimedMissions === 'object'
          ? parsed.dailyClaimedMissions
          : {},
    };
  } catch {
    return base;
  }
}

export function saveArcadeMasteryState(state: ArcadeMasteryState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function computeMedalForScore(score: number): MasteryMedal {
  if (score >= 1200) return 'diamond';
  if (score >= 700) return 'gold';
  if (score >= 420) return 'silver';
  if (score >= 180) return 'bronze';
  return 'none';
}

const MEDAL_ORDER: Record<MasteryMedal, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
  diamond: 4,
};

export interface ArcadeRankInfo {
  level: number;
  xpInLevel: number;
  xpForNextLevel: number;
  progressPct: number;
  titleVi: string;
  titleEn: string;
  tierAccent: string;
}

export function computeArcadeRank(xp: number): ArcadeRankInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  // Smooth RPG curve: Lv1=200xp, Lv2=260xp, ... capped at Lv50
  let level = 1;
  let remaining = safeXp;
  while (level < 50) {
    const needed = 180 + level * 60;
    if (remaining < needed) {
      return {
        level,
        xpInLevel: remaining,
        xpForNextLevel: needed,
        progressPct: Math.min(100, Math.round((remaining / needed) * 100)),
        ...getRankTierMeta(level),
      };
    }
    remaining -= needed;
    level += 1;
  }
  return {
    level: 50,
    xpInLevel: 3000,
    xpForNextLevel: 3000,
    progressPct: 100,
    ...getRankTierMeta(50),
  };
}

function getRankTierMeta(level: number): { titleVi: string; titleEn: string; tierAccent: string } {
  if (level >= 35) return { titleVi: 'Huyền Thoại ROAR', titleEn: 'ROAR Legend', tierAccent: '#F59E0B' };
  if (level >= 24) return { titleVi: 'Thống Lĩnh Cao Nguyên', titleEn: 'Highland Warlord', tierAccent: '#E879F9' };
  if (level >= 15) return { titleVi: 'Đại Sư Đấu Trường', titleEn: 'Arena Grandmaster', tierAccent: '#38BDF8' };
  if (level >= 8) return { titleVi: 'Nghệ Nhân Rang Xay', titleEn: 'Master Roaster', tierAccent: '#34D399' };
  if (level >= 3) return { titleVi: 'Barista Tập Sự', titleEn: 'Rising Barista', tierAccent: '#C6A667' };
  return { titleVi: 'Tân Binh ROAR', titleEn: 'Arcade Rookie', tierAccent: '#A3B8AE' };
}

export function buildDailyArcadeMissions(state: ArcadeMasteryState): DailyArcadeMission[] {
  return [
    {
      id: 'play_distinct_3',
      titleVi: 'Chơi 3 tựa game khác nhau hôm nay',
      titleEn: 'Play 3 distinct games today',
      target: 3,
      progress: Math.min(3, state.dailyDistinctGames.length),
      xpReward: 160,
      claimed: Boolean(state.dailyClaimedMissions.play_distinct_3),
    },
    {
      id: 'score_500_any',
      titleVi: 'Đạt mốc 500+ điểm ở bất kỳ trận nào',
      titleEn: 'Score 500+ points in any match',
      target: 500,
      progress: Math.min(500, state.dailyHighScoreHit),
      xpReward: 200,
      claimed: Boolean(state.dailyClaimedMissions.score_500_any),
    },
    {
      id: 'complete_5_matches',
      titleVi: 'Hoàn thành 5 trận đấu trong ngày',
      titleEn: 'Complete 5 arcade matches today',
      target: 5,
      progress: Math.min(5, state.dailyMatches),
      xpReward: 240,
      claimed: Boolean(state.dailyClaimedMissions.complete_5_matches),
    },
  ];
}

export function recordArcadeMatchResult(
  prev: ArcadeMasteryState,
  gameKey: string,
  score: number
): { nextState: ArcadeMasteryState; xpGained: number; leveledUp: boolean; newMedal: MasteryMedal | null } {
  const curDay = todayKey();
  const sameDay = prev.dailyDateKey === curDay;
  const cleanScore = Math.max(0, Math.round(score || 0));

  const prevRank = computeArcadeRank(prev.xp);
  const scoreXp = Math.min(180, Math.round(cleanScore / 6));
  const streakBonus = Math.min(60, prev.currentStreak * 10);
  const xpGained = 35 + scoreXp + streakBonus;

  const isWinRank = cleanScore >= 420;
  const nextStreak = isWinRank ? prev.currentStreak + 1 : 0;
  const prevBest = prev.gameBestScores[gameKey] || 0;
  const nextBest = Math.max(prevBest, cleanScore);

  const earnedMedal = computeMedalForScore(nextBest);
  const prevMedal = prev.gameMedals[gameKey] || 'none';
  const upgradedMedal = MEDAL_ORDER[earnedMedal] > MEDAL_ORDER[prevMedal] ? earnedMedal : null;

  const distinct = sameDay ? [...prev.dailyDistinctGames] : [];
  if (!distinct.includes(gameKey)) distinct.push(gameKey);

  const nextState: ArcadeMasteryState = {
    xp: prev.xp + xpGained,
    totalMatches: prev.totalMatches + 1,
    totalHighRanks: prev.totalHighRanks + (isWinRank ? 1 : 0),
    currentStreak: nextStreak,
    bestStreak: Math.max(prev.bestStreak, nextStreak),
    gameBestScores: { ...prev.gameBestScores, [gameKey]: nextBest },
    gameMedals: {
      ...prev.gameMedals,
      [gameKey]: upgradedMedal || prevMedal,
    },
    dailyDateKey: curDay,
    dailyDistinctGames: distinct,
    dailyMatches: (sameDay ? prev.dailyMatches : 0) + 1,
    dailyHighScoreHit: Math.max(sameDay ? prev.dailyHighScoreHit : 0, cleanScore),
    dailyClaimedMissions: sameDay ? { ...prev.dailyClaimedMissions } : {},
  };

  saveArcadeMasteryState(nextState);
  const nextRank = computeArcadeRank(nextState.xp);

  return {
    nextState,
    xpGained,
    leveledUp: nextRank.level > prevRank.level,
    newMedal: upgradedMedal,
  };
}

export function claimDailyArcadeMission(
  prev: ArcadeMasteryState,
  missionId: DailyArcadeMission['id']
): { nextState: ArcadeMasteryState; xpGained: number } | null {
  const missions = buildDailyArcadeMissions(prev);
  const target = missions.find((m) => m.id === missionId);
  if (!target || target.claimed || target.progress < target.target) return null;

  const nextState: ArcadeMasteryState = {
    ...prev,
    xp: prev.xp + target.xpReward,
    dailyClaimedMissions: {
      ...prev.dailyClaimedMissions,
      [missionId]: true,
    },
  };
  saveArcadeMasteryState(nextState);
  return { nextState, xpGained: target.xpReward };
}

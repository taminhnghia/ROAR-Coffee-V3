import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Gift, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarLudoGameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; incrementPlay?: boolean }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

type HouseId = 0 | 1 | 2 | 3;

interface HouseMeta {
  id: HouseId;
  nameVi: string;
  nameEn: string;
  emoji: string;
  color: string;
  softBg: string;
  border: string;
  startIndex: number; // Entry square on 40-tile main perimeter
}

// 4 ROAR Royal Mascot Houses around an 11x11 championship cross board (40 perimeter steps + 4-step Home Ladder)
const HOUSES: HouseMeta[] = [
  {
    id: 0,
    nameVi: 'Rồng Thăng Long',
    nameEn: 'Imperial Dragon',
    emoji: '🐉',
    color: '#EAB308',
    softBg: 'rgba(234,179,8,0.22)',
    border: '#FDE047',
    startIndex: 0,
  },
  {
    id: 1,
    nameVi: 'Hổ Đậm Vị',
    nameEn: 'Bold Tiger',
    emoji: '🐯',
    color: '#EF4444',
    softBg: 'rgba(239,68,68,0.22)',
    border: '#FCA5A5',
    startIndex: 10,
  },
  {
    id: 2,
    nameVi: 'Sư Tử Phin',
    nameEn: 'Phin Lion',
    emoji: '🦁',
    color: '#10B981',
    softBg: 'rgba(16,185,129,0.22)',
    border: '#6EE7B7',
    startIndex: 20,
  },
  {
    id: 3,
    nameVi: 'Báo Đen Reserve',
    nameEn: 'Black Panther',
    emoji: '🐆',
    color: '#3B82F6',
    softBg: 'rgba(59,130,246,0.22)',
    border: '#93C5FD',
    startIndex: 30,
  },
];

// 40-square clockwise main perimeter on an 11x11 grid [row, col]
const MAIN_TRACK: Array<[number, number]> = [
  // House 0 (Bottom-Left arm going up -> top-left)
  [6, 0], [6, 1], [6, 2], [6, 3], [6, 4],
  [5, 4], [4, 4], [3, 4], [2, 4], [1, 4], // Wait - let's map a clean classic cross perimeter!
];

// Exact 40-cell symmetric cross perimeter on an 11x11 grid (rows 0..10, cols 0..10)
const TRACK_COORDS: Array<[number, number]> = [
  // Quadrant 0: starts bottom-left of left arm [6,0] -> right along row 6? Let's trace clockwise cleanly!
  // Start [4,0] (Left-top) -> right to [4,4], up to [0,4], across [0,5],[0,6], down to [4,6], right to [4,10],
  // down [5,10],[6,10], left to [6,6], down to [10,6], across [10,5],[10,4], up to [6,4], left to [6,0], up [5,0]
  [4, 0], [4, 1], [4, 2], [4, 3], [4, 4],
  [3, 4], [2, 4], [1, 4], [0, 4], [0, 5],
  [0, 6], [1, 6], [2, 6], [3, 6], [4, 6],
  [4, 7], [4, 8], [4, 9], [4, 10], [5, 10],
  [6, 10], [6, 9], [6, 8], [6, 7], [6, 6],
  [7, 6], [8, 6], [9, 6], [10, 6], [10, 5],
  [10, 4], [9, 4], [8, 4], [7, 4], [6, 4],
  [6, 3], [6, 2], [6, 1], [6, 0], [5, 0],
];

// Home ladder coordinates (4 steps from outer edge toward center [5,5]) for each house
const HOME_LADDERS: Record<HouseId, Array<[number, number]>> = {
  0: [[5, 1], [5, 2], [5, 3], [5, 4]], // Dragon enters from [5,0] -> right into center
  1: [[1, 5], [2, 5], [3, 5], [4, 5]], // Tiger enters from [0,5] -> down into center
  2: [[5, 9], [5, 8], [5, 7], [5, 6]], // Lion enters from [5,10] -> left into center
  3: [[9, 5], [8, 5], [7, 5], [6, 5]], // Panther enters from [10,5] -> up into center
};

const BARN_COORDS: Record<HouseId, Array<[number, number]>> = {
  0: [[1, 1], [1, 2], [2, 1], [2, 2]],
  1: [[1, 8], [1, 9], [2, 8], [2, 9]],
  2: [[8, 8], [8, 9], [9, 8], [9, 9]],
  3: [[8, 1], [8, 2], [9, 1], [9, 2]],
};

const SAFE_TRACK_INDICES = new Set([0, 5, 10, 15, 20, 25, 30, 35]);

interface TokenState {
  house: HouseId;
  slot: number; // 0..3
  progress: number; // -1 = in barn, 0..39 = steps moved along main track, 40..43 = home ladder 1..4 (43 = finished peak)
}

function getTokenTrackIndex(t: TokenState): number | null {
  if (t.progress < 0 || t.progress > 39) return null;
  return (HOUSES[t.house].startIndex + t.progress) % 40;
}

function getTokenGridCoord(t: TokenState): [number, number] {
  if (t.progress === -1) return BARN_COORDS[t.house][t.slot];
  if (t.progress <= 39) {
    const idx = (HOUSES[t.house].startIndex + t.progress) % 40;
    return TRACK_COORDS[idx];
  }
  const ladderIdx = Math.min(3, t.progress - 40);
  return HOME_LADDERS[t.house][ladderIdx];
}

function createInitialTokens(): TokenState[] {
  const list: TokenState[] = [];
  for (let h = 0 as HouseId; h < 4; h = (h + 1) as HouseId) {
    for (let s = 0; s < 4; s++) {
      // Deploy token 0 immediately at start gate so Turn 1 has immediate action!
      list.push({ house: h, slot: s, progress: s === 0 ? 0 : -1 });
    }
  }
  return list;
}

function canTokenMove(token: TokenState, dice: number, allTokens: TokenState[]): boolean {
  if (token.progress === -1) {
    // Vietnamese Cờ Cá Ngựa rule: roll 1 or 6 to deploy from barn!
    if (dice !== 6 && dice !== 1) return false;
    const startIdx = HOUSES[token.house].startIndex;
    const blockedByOwn = allTokens.some(
      (o) => o.house === token.house && o.slot !== token.slot && getTokenTrackIndex(o) === startIdx
    );
    return !blockedByOwn;
  }

  const target = token.progress + dice;
  if (target > 43) return false;

  // Prevent landing on own token inside home ladder
  if (target >= 40) {
    const occupiedLadder = allTokens.some(
      (o) => o.house === token.house && o.slot !== token.slot && o.progress === target
    );
    return !occupiedLadder;
  }

  return true;
}

export const RoarLudoGame: React.FC<RoarLudoGameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  userPoints,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isVi = lang !== 'en';
  const minScoreToWin = Number(config?.min_score_to_win || 280);
  const extraCost = Number(config?.extra_play_cost_points || 20);
  // Keep reference to MAIN_TRACK unused guard cleaned
  void MAIN_TRACK;

  const [playerHouse, setPlayerHouse] = useState<HouseId>(0);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [tokens, setTokens] = useState<TokenState[]>(() => createInitialTokens());
  const [currentHouse, setCurrentHouse] = useState<HouseId>(0);
  const [dice, setDice] = useState<number>(6);
  const [rolling, setRolling] = useState(false);
  const [awaitingMove, setAwaitingMove] = useState(false);
  const [kicks, setKicks] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [winnerHouse, setWinnerHouse] = useState<HouseId | null>(null);
  const [logMsg, setLogMsg] = useState('');
  const [showFx, setShowFx] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');

  const timerRef = useRef<number | null>(null);
  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);
  useEffect(() => () => clearTimer(), [clearTimer]);

  const finishMatch = useCallback(
    (winHouse: HouseId, currentScore: number, currentKicks: number, finalTokens: TokenState[]) => {
      const playerFinishedCount = finalTokens.filter((t) => t.house === playerHouse && t.progress >= 40).length;
      const won = winHouse === playerHouse;
      const total = currentScore + (won ? 260 : 60) + playerFinishedCount * 45 + currentKicks * 40;
      setScore(total);
      setWinnerHouse(winHouse);
      setPhase('ended');
      setAwaitingMove(false);
      setRolling(false);

      if (won) {
        setShowFx(true);
        gameSound.victoryFanfare();
        gameSound.emitVfx('victory', 1.45, HOUSES[playerHouse].color, isVi ? 'VÔ ĐỊCH CỜ CÁ NGỰA!' : 'ROYAL LUDO CHAMPION!');
      } else {
        gameSound.playFail();
      }

      const nextBest = Math.max(bestScore, total);
      setBestScore(nextBest);
      onSaveProgress?.({
        currentLevel: won ? 2 : 1,
        maxLevel: won ? 2 : 1,
        bestScore: nextBest,
        incrementPlay: true,
      });
    },
    [bestScore, isVi, onSaveProgress, playerHouse]
  );

  const advanceTurn = useCallback((fromHouse: HouseId) => {
    setCurrentHouse(((fromHouse + 1) % 4) as HouseId);
    setAwaitingMove(false);
  }, []);

  const applyTokenMove = useCallback(
    (house: HouseId, slot: number, rolledValue: number, curTokens: TokenState[], curScore: number, curKicks: number) => {
      const nextTokens = curTokens.map((t) => ({ ...t }));
      const idx = nextTokens.findIndex((t) => t.house === house && t.slot === slot);
      if (idx === -1) return;

      const moving = nextTokens[idx];
      const wasInBarn = moving.progress === -1;
      moving.progress = wasInBarn ? 0 : moving.progress + rolledValue;

      let kickedEnemy = false;
      const landedTrack = getTokenTrackIndex(moving);
      if (landedTrack !== null && !SAFE_TRACK_INDICES.has(landedTrack)) {
        for (const other of nextTokens) {
          if (other.house !== house && getTokenTrackIndex(other) === landedTrack) {
            other.progress = -1;
            kickedEnemy = true;
          }
        }
      }

      let nextScore = curScore;
      let nextKicks = curKicks;
      if (house === playerHouse) {
        nextScore += wasInBarn ? 25 : rolledValue * 4;
        if (moving.progress >= 40) nextScore += 65;
        if (kickedEnemy) {
          nextScore += 80;
          nextKicks += 1;
        }
      }

      if (kickedEnemy) {
        gameSound.comboStreakChime(4);
        gameSound.emitVfx('explosion', 1.2, HOUSES[house].color, isVi ? 'ĐÁ QUÂN VỀ CHUỒNG!' : 'KICKED TO BARN!');
        setLogMsg(
          isVi
            ? `${HOUSES[house].emoji} ${HOUSES[house].nameVi} đá quân đối thủ về chuồng! (+1 lượt)`
            : `${HOUSES[house].emoji} ${HOUSES[house].nameEn} kicked a rival back! (+1 roll)`
        );
      } else if (moving.progress >= 40) {
        gameSound.comboStreakChime(3);
        setLogMsg(
          isVi
            ? `${HOUSES[house].emoji} ${HOUSES[house].nameVi} leo chuồng bậc ${moving.progress - 39}/4!`
            : `${HOUSES[house].emoji} ${HOUSES[house].nameEn} climbed Home ${moving.progress - 39}/4!`
        );
      } else {
        gameSound.coinClink();
        setLogMsg(
          isVi
            ? `${HOUSES[house].emoji} ${HOUSES[house].nameVi} ${wasInBarn ? 'xuất chuồng!' : `tiến ${rolledValue} bước`}`
            : `${HOUSES[house].emoji} ${HOUSES[house].nameEn} ${wasInBarn ? 'deployed!' : `moved ${rolledValue}`}`
        );
      }

      setTokens(nextTokens);
      setScore(nextScore);
      setKicks(nextKicks);

      // Check victory: all 4 tokens inside home ladder (progress >= 40)
      const finishedCount = nextTokens.filter((t) => t.house === house && t.progress >= 40).length;
      if (finishedCount === 4) {
        finishMatch(house, nextScore, nextKicks, nextTokens);
        return;
      }

      const bonusTurn = rolledValue === 6 || kickedEnemy;
      setAwaitingMove(false);
      if (!bonusTurn) {
        advanceTurn(house);
      } else {
        // Trigger re-roll if AI got bonus turn
        setCurrentHouse(house);
      }
    },
    [advanceTurn, finishMatch, isVi, playerHouse]
  );

  const performRoll = useCallback(
    (house: HouseId, curTokens: TokenState[], curScore: number, curKicks: number) => {
      ensureLoudspeakerAudioSession(true);
      setRolling(true);
      gameSound.tick();

      const rollVal = 1 + Math.floor(Math.random() * 6);
      timerRef.current = window.setTimeout(() => {
        setDice(rollVal);
        setRolling(false);
        const movable = curTokens.filter((t) => t.house === house && canTokenMove(t, rollVal, curTokens));

        if (movable.length === 0) {
          setLogMsg(
            isVi
              ? `${HOUSES[house].emoji} Tung được ${rollVal} — chưa có quân đi được.`
              : `${HOUSES[house].emoji} Rolled ${rollVal} — no valid move.`
          );
          timerRef.current = window.setTimeout(() => advanceTurn(house), 520);
          return;
        }

        if (house === playerHouse) {
          if (movable.length === 1) {
            // Auto-move single valid piece smoothly for snappy 1-hand mobile flow!
            setLogMsg(
              isVi
                ? `${HOUSES[house].emoji} Tung được ${rollVal}! Tự động di chuyển quân...`
                : `${HOUSES[house].emoji} Rolled ${rollVal}! Moving piece...`
            );
            timerRef.current = window.setTimeout(() => {
              applyTokenMove(house, movable[0].slot, rollVal, curTokens, curScore, curKicks);
            }, 340);
          } else {
            setAwaitingMove(true);
            setLogMsg(
              isVi
                ? `${HOUSES[house].emoji} Tung được ${rollVal}! Chạm vào quân phát sáng để đi.`
                : `${HOUSES[house].emoji} Rolled ${rollVal}! Tap any glowing piece to move.`
            );
          }
        } else {
          // Smart AI priority: Kick enemy > Climb home > Deploy > Advance furthest token
          const scored = movable.map((t) => {
            const nextProg = t.progress === -1 ? 0 : t.progress + rollVal;
            let val = nextProg;
            if (t.progress === -1) val += 24;
            if (nextProg >= 40) val += 55;
            if (nextProg <= 39) {
              const targetTrack = (HOUSES[house].startIndex + nextProg) % 40;
              if (
                !SAFE_TRACK_INDICES.has(targetTrack) &&
                curTokens.some((o) => o.house !== house && getTokenTrackIndex(o) === targetTrack)
              ) {
                val += 80;
              }
            }
            return { t, val };
          });
          scored.sort((a, b) => b.val - a.val);
          timerRef.current = window.setTimeout(() => {
            applyTokenMove(house, scored[0].t.slot, rollVal, curTokens, curScore, curKicks);
          }, 420);
        }
      }, 360);
    },
    [advanceTurn, applyTokenMove, isVi, playerHouse]
  );

  // Automatic AI turn trigger
  useEffect(() => {
    if (phase !== 'playing' || rolling || awaitingMove) return;
    if (currentHouse !== playerHouse) {
      timerRef.current = window.setTimeout(() => {
        performRoll(currentHouse, tokens, score, kicks);
      }, 420);
    }
    return () => clearTimer();
  }, [phase, currentHouse, playerHouse, rolling, awaitingMove, tokens, score, kicks, performRoll, clearTimer]);

  const startNewGame = useCallback(
    (chosenHouse?: HouseId) => {
      ensureLoudspeakerAudioSession(true);
      clearTimer();
      const h = chosenHouse ?? playerHouse;
      setPlayerHouse(h);
      setTokens(createInitialTokens());
      setCurrentHouse(h);
      setDice(6);
      setRolling(false);
      setAwaitingMove(false);
      setKicks(0);
      setScore(0);
      setWinnerHouse(null);
      setShowFx(false);
      setClaimed(false);
      setClaimError('');
      setLogMsg(isVi ? 'Chạm nút Tung Xúc Xắc để bắt đầu cuộc đua!' : 'Tap Roll Dice to start the royal race!');
      setPhase('playing');
      gameSound.dojoGong();
    },
    [clearTimer, isVi, playerHouse]
  );

  const movableSlots = useMemo(() => {
    if (!awaitingMove || currentHouse !== playerHouse) return new Set<number>();
    return new Set(
      tokens
        .filter((t) => t.house === playerHouse && canTokenMove(t, dice, tokens))
        .map((t) => t.slot)
    );
  }, [awaitingMove, currentHouse, dice, playerHouse, tokens]);

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      await onPlayReal(useExtra, score);
      setClaimed(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này' : 'Failed to claim reward'));
    } finally {
      setClaiming(false);
    }
  };

  // Precompute grid cell metadata for 11x11 board
  const trackIndexByKey = useMemo(() => {
    const map = new Map<string, number>();
    TRACK_COORDS.forEach(([r, c], idx) => map.set(`${r},${c}`, idx));
    return map;
  }, []);

  const ladderByKey = useMemo(() => {
    const map = new Map<string, HouseId>();
    (Object.keys(HOME_LADDERS) as unknown as HouseId[]).forEach((h) => {
      HOME_LADDERS[h].forEach(([r, c]) => map.set(`${r},${c}`, Number(h) as HouseId));
    });
    return map;
  }, []);

  const tokensByCell = useMemo(() => {
    const map = new Map<string, TokenState[]>();
    tokens.forEach((t) => {
      const [r, c] = getTokenGridCoord(t);
      const key = `${r},${c}`;
      const arr = map.get(key) || [];
      arr.push(t);
      map.set(key, arr);
    });
    return map;
  }, [tokens]);

  const qualified = score >= minScoreToWin;

  return (
    <div className="w-full max-w-[560px] mx-auto flex flex-col gap-3 select-none">
      {/* Top 4-Mascot Tally Bar */}
      <div className="grid grid-cols-4 gap-1.5">
        {HOUSES.map((h) => {
          const homeCount = tokens.filter((t) => t.house === h.id && t.progress >= 40).length;
          const active = phase === 'playing' && currentHouse === h.id;
          return (
            <div
              key={h.id}
              className={`rounded-xl px-2 py-1.5 border text-center transition-all ${
                active
                  ? 'border-[#FDE047] bg-[#0B2A1B] shadow-[0_0_12px_rgba(253,224,71,0.3)]'
                  : 'border-white/10 bg-[#0B1913]'
              }`}
            >
              <div className="text-sm leading-none">
                {h.emoji} <span className="text-[10px] font-bold text-white">{h.id === playerHouse ? (isVi ? 'BẠN' : 'YOU') : 'AI'}</span>
              </div>
              <div className="mt-1 font-mono text-[11px] font-black tabular-nums" style={{ color: h.color }}>
                {homeCount}/4
              </div>
            </div>
          );
        })}
      </div>

      {/* 11x11 Royal Ludo Board */}
      <div className="relative rounded-2xl border border-[#C6A667]/35 bg-[#091811] p-2 sm:p-3 shadow-2xl overflow-hidden">
        <FireworksOverlay active={showFx} />

        <div className="grid grid-cols-11 gap-[2px] aspect-square w-full bg-[#040D09] p-1 rounded-xl border border-white/10">
          {Array.from({ length: 121 }).map((_, cellIdx) => {
            const r = Math.floor(cellIdx / 11);
            const c = cellIdx % 11;
            const key = `${r},${c}`;
            const trackIdx = trackIndexByKey.get(key);
            const ladderHouse = ladderByKey.get(key);
            const isCenter = r === 5 && c === 5;
            const cellTokens = tokensByCell.get(key) || [];

            // Barn quadrants
            let barnHouse: HouseId | null = null;
            if (r <= 3 && c <= 3) barnHouse = 0;
            else if (r <= 3 && c >= 7) barnHouse = 1;
            else if (r >= 7 && c >= 7) barnHouse = 2;
            else if (r >= 7 && c <= 3) barnHouse = 3;

            let bgStyle: React.CSSProperties = { backgroundColor: '#13261C' };
            if (isCenter) {
              bgStyle = { background: 'radial-gradient(circle, #FDE68A, #C6A667 60%, #713F12)' };
            } else if (ladderHouse !== undefined) {
              bgStyle = { backgroundColor: HOUSES[ladderHouse].softBg, borderColor: HOUSES[ladderHouse].border };
            } else if (barnHouse !== null) {
              bgStyle = { backgroundColor: HOUSES[barnHouse].softBg };
            } else if (trackIdx !== undefined) {
              const startOwner = HOUSES.find((h) => h.startIndex === trackIdx);
              if (startOwner) {
                bgStyle = { backgroundColor: startOwner.softBg };
              } else {
                bgStyle = { backgroundColor: '#1C3528' };
              }
            }

            const isSafe = trackIdx !== undefined && SAFE_TRACK_INDICES.has(trackIdx);

            return (
              <div
                key={key}
                style={bgStyle}
                className="relative rounded-[4px] border border-white/8 flex items-center justify-center overflow-visible"
              >
                {isCenter && <span className="text-[11px] sm:text-sm font-black text-[#1A0D02]">★</span>}
                {!isCenter && isSafe && cellTokens.length === 0 && (
                  <span className="text-[9px] text-[#FDE68A]/70">★</span>
                )}

                {cellTokens.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-[1px] z-10">
                    {cellTokens.map((tk) => {
                      const canPick = tk.house === playerHouse && movableSlots.has(tk.slot);
                      return (
                        <button
                          key={`${tk.house}-${tk.slot}`}
                          type="button"
                          disabled={!canPick}
                          onClick={() => {
                            if (!canPick) return;
                            applyTokenMove(playerHouse, tk.slot, dice, tokens, score, kicks);
                          }}
                          className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] sm:text-xs shadow-md transition-transform ${
                            canPick
                              ? 'ring-2 ring-[#FDE047] scale-115 animate-bounce cursor-pointer z-20'
                              : 'cursor-default'
                          }`}
                          style={{
                            backgroundColor: HOUSES[tk.house].color,
                            border: '1.5px solid #ffffff',
                          }}
                          title={HOUSES[tk.house][isVi ? 'nameVi' : 'nameEn']}
                        >
                          {HOUSES[tk.house].emoji}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Ready Overlay */}
        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <h4 className="text-xl sm:text-2xl font-black text-[#FDE68A]">
              {isVi ? 'ROAR Cờ Cá Ngựa Hoàng Gia' : 'ROAR Royal Mascot Ludo'}
            </h4>
            <p className="mt-1.5 text-xs text-white/75 max-w-sm leading-relaxed">
              {isVi
                ? 'Chọn 1 trong 4 Linh Vật ROAR, tung xúc xắc ra 1 hoặc 6 để xuất chuồng, đá quân đối thủ & đưa cả 4 quân về đích!'
                : 'Choose your ROAR Mascot, roll 1 or 6 to deploy, kick rivals back to barn & race all 4 tokens home!'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 w-full max-w-sm">
              {HOUSES.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setPlayerHouse(h.id)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                    playerHouse === h.id
                      ? 'border-[#FDE047] bg-[#00552B] text-white shadow-lg'
                      : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
                  }`}
                >
                  <span className="text-base">{h.emoji}</span>
                  <span className="truncate">{isVi ? h.nameVi : h.nameEn}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => startNewGame(playerHouse)}
              className="mt-5 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer active:scale-95"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Bắt đầu đua ngựa' : 'Start Royal Race'}
            </button>
          </div>
        )}

        {/* End Overlay */}
        {phase === 'ended' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className="w-11 h-11 text-[#FDE047] mb-2" />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {winnerHouse === playerHouse
                ? isVi ? 'VÔ ĐỊCH CỜ CÁ NGỰA!' : 'ROYAL LUDO WINNER!'
                : isVi
                  ? `${winnerHouse !== null ? HOUSES[winnerHouse].nameVi : 'AI'} VỀ ĐÍCH TRƯỚC!`
                  : `${winnerHouse !== null ? HOUSES[winnerHouse].nameEn : 'AI'} FINISHED FIRST!`}
            </h4>
            <div className="mt-1 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {isVi ? `Số lần đá quân đối thủ: ${kicks} · Kỷ lục: ${bestScore}` : `Rival kicks: ${kicks} · Best: ${bestScore}`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => startNewGame(playerHouse)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isVi ? 'Chơi ván mới' : 'Play Again'}
              </button>
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  {claiming
                    ? isVi ? 'Đang mở quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi ${extraCost} điểm` : `Use ${extraCost} pts`}
                </button>
              )}
              {qualified && !isSignedIn && (
                <button
                  type="button"
                  onClick={() => rewards.length && onDemoResult(rewards[0])}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  {isVi ? 'Mở thử quà' : 'Demo Prize'}
                </button>
              )}
            </div>
            {userPoints > 0 && (
              <p className="mt-2 text-[11px] text-white/55">
                {isVi ? `Điểm ROAR hiện có: ${userPoints.toLocaleString()}` : `ROAR Balance: ${userPoints.toLocaleString()} pts`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom 1-Hand Dice Bar */}
      <div className="rounded-xl bg-[#0B1E15] border border-[#C6A667]/25 px-3 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold text-[#FDE68A] truncate">
            {logMsg || (isVi ? 'Sẵn sàng tung xúc xắc' : 'Ready to roll')}
          </div>
          <div className="text-[11px] text-white/60 tabular-nums">
            {isVi ? `Điểm: ${score} · Đá quân: ${kicks}` : `Score: ${score} · Kicks: ${kicks}`}
          </div>
        </div>

        <button
          type="button"
          disabled={phase !== 'playing' || currentHouse !== playerHouse || rolling || awaitingMove}
          onClick={() => performRoll(playerHouse, tokens, score, kicks)}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] disabled:opacity-45 text-[#081A10] font-black text-xs sm:text-sm inline-flex items-center gap-2 shadow-lg cursor-pointer active:scale-95 shrink-0"
        >
          <Dices className={`w-4 h-4 ${rolling ? 'animate-spin' : ''}`} />
          <span className="font-mono text-base leading-none">{rolling ? '...' : dice}</span>
          <span>{isVi ? 'Tung' : 'Roll'}</span>
        </button>

        <button
          type="button"
          onClick={() => startNewGame(playerHouse)}
          aria-label={isVi ? 'Chơi lại' : 'Restart'}
          className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white cursor-pointer shrink-0"
        >
          <RotateCcw className="w-4 h-4 text-[#C6A667]" />
        </button>
      </div>
    </div>
  );
};

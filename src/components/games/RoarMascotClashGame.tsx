import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Play, RotateCcw, Swords, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

interface GameProps {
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

type ElementType = 'roast' | 'bloom' | 'crema';

interface MascotCard {
  id: string;
  nameVi: string;
  nameEn: string;
  emoji: string;
  element: ElementType;
  power: number;
}

const ELEMENT_META: Record<ElementType, { labelVi: string; labelEn: string; icon: string; color: string }> = {
  roast: { labelVi: 'Lửa Rang', labelEn: 'Roast', icon: '🔥', color: 'text-orange-300 border-orange-500/50 bg-orange-950/60' },
  bloom: { labelVi: 'Hương Hoa', labelEn: 'Bloom', icon: '🌿', color: 'text-emerald-300 border-emerald-500/50 bg-emerald-950/60' },
  crema: { labelVi: 'Dòng Crema', labelEn: 'Crema', icon: '💧', color: 'text-sky-300 border-sky-500/50 bg-sky-950/60' },
};

const MASCOT_DECK: MascotCard[] = [
  { id: 'dragon', nameVi: 'Rồng Thăng Long', nameEn: 'Imperial Dragon', emoji: '🐉', element: 'roast', power: 9 },
  { id: 'tiger', nameVi: 'Hổ Đại Ngàn', nameEn: 'Highland Tiger', emoji: '🐯', element: 'roast', power: 8 },
  { id: 'lion', nameVi: 'Sư Tử Hoàng Kim', nameEn: 'Golden Lion', emoji: '🦁', element: 'roast', power: 7 },
  { id: 'wolf', nameVi: 'Sói Bạc Cầu Đất', nameEn: 'Silver Wolf', emoji: '🐺', element: 'bloom', power: 9 },
  { id: 'fox', nameVi: 'Cáo Đỏ Cao Nguyên', nameEn: 'Red Fox', emoji: '🦊', element: 'bloom', power: 7 },
  { id: 'bear', nameVi: 'Gấu Nâu Mộc', nameEn: 'Timber Bear', emoji: '🐻', element: 'bloom', power: 8 },
  { id: 'eagle', nameVi: 'Đại Bàng Săn Mây', nameEn: 'Cloud Eagle', emoji: '🦅', element: 'crema', power: 9 },
  { id: 'panther', nameVi: 'Báo Đen Espresso', nameEn: 'Espresso Panther', emoji: '🐆', element: 'crema', power: 8 },
  { id: 'owl', nameVi: 'Cú Đêm Trí Tuệ', nameEn: 'Night Owl', emoji: '🦉', element: 'crema', power: 7 },
];

const RIVALS = [
  { nameVi: 'Học Giả Rang Xay', nameEn: 'Roast Apprentice', bonus: 0, noteVi: 'Lửa Rang > Hương Hoa > Crema > Lửa Rang (+3 sức mạnh khắc hệ)', noteEn: 'Roast > Bloom > Crema > Roast (+3 element advantage)' },
  { nameVi: 'Nghệ Nhân Phin Đồng', nameEn: 'Copper Phin Artisan', bonus: 1, noteVi: 'Đấu 5 lượt bài · Thắng từ 3 lượt để hạ đối thủ!', noteEn: '5-round clash · Win 3+ rounds to claim victory!' },
  { nameVi: 'Đội Trưởng Cầu Đất', nameEn: 'Cau Dat Captain', bonus: 1, noteVi: 'Đọc hệ bài đối thủ sắp ra để tung đòn khắc chế!', noteEn: 'Read the rival element clue to counter smartly!' },
  { nameVi: 'Bậc Thầy Q-Grader', nameEn: 'Master Q-Grader', bonus: 2, noteVi: 'Đối thủ có +2 sức mạnh · Dùng khắc hệ (+3) để lật kèo', noteEn: 'Rival gains +2 power · Counter element (+3) to overturn!' },
  { nameVi: 'Long Vương Tây Nguyên', nameEn: 'Highland Dragon Lord', bonus: 2, noteVi: 'Trận chung kết Linh Vật · Giành cúp vô địch ROAR!', noteEn: 'Grand Mascot Championship · Claim the ROAR Crown!' },
];

function beats(a: ElementType, b: ElementType): boolean {
  return (a === 'roast' && b === 'bloom') || (a === 'bloom' && b === 'crema') || (a === 'crema' && b === 'roast');
}

function drawHand(count: number): MascotCard[] {
  const shuffled = [...MASCOT_DECK].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

export const RoarMascotClashGame: React.FC<GameProps> = ({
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
  const isVi = lang === 'vi';
  const timerRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<'idle' | 'playing' | 'stageClear' | 'ended'>('idle');
  const [stage, setStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.current_level || 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.max_level || 1)));
  const [playerHand, setPlayerHand] = useState<MascotCard[]>(() => drawHand(5));
  const [rivalQueue, setRivalQueue] = useState<MascotCard[]>(() => drawHand(5));
  const [roundIdx, setRoundIdx] = useState(0);
  const [playerWins, setPlayerWins] = useState(0);
  const [rivalWins, setRivalWins] = useState(0);
  const [resolving, setResolving] = useState(false);
  const [battleLog, setBattleLog] = useState<{
    pCard: MascotCard;
    rCard: MascotCard;
    pTotal: number;
    rTotal: number;
    outcome: 'win' | 'lose' | 'draw';
  } | null>(null);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const extraCost = config?.extra_play_cost_points || 15;
  const spec = RIVALS[Math.min(RIVALS.length - 1, Math.max(0, stage - 1))];

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const clamped = Math.max(1, Math.min(RIVALS.length, targetStage));
    setStage(clamped);
    setPlayerHand(drawHand(5));
    setRivalQueue(drawHand(5));
    setRoundIdx(0);
    setPlayerWins(0);
    setRivalWins(0);
    setResolving(false);
    setBattleLog(null);
    if (resetScore) setScore(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  const playCard = (cardIdx: number) => {
    if (phase !== 'playing' || resolving) return;
    const pCard = playerHand[cardIdx];
    const rCard = rivalQueue[roundIdx];
    if (!pCard || !rCard) return;

    setResolving(true);
    const nextHand = playerHand.filter((_, i) => i !== cardIdx);
    setPlayerHand(nextHand);
    gameSound.tick();

    const pBonus = beats(pCard.element, rCard.element) ? 3 : 0;
    const rBonus = (beats(rCard.element, pCard.element) ? 3 : 0) + spec.bonus;
    const pTotal = pCard.power + pBonus;
    const rTotal = rCard.power + rBonus;
    const outcome: 'win' | 'lose' | 'draw' = pTotal > rTotal ? 'win' : pTotal < rTotal ? 'lose' : 'draw';

    timerRef.current = window.setTimeout(() => {
      setBattleLog({ pCard, rCard, pTotal, rTotal, outcome });
      const nextPW = playerWins + (outcome === 'win' ? 1 : 0);
      const nextRW = rivalWins + (outcome === 'lose' ? 1 : 0);
      const gained = outcome === 'win' ? 110 + (pBonus > 0 ? 40 : 0) : outcome === 'draw' ? 40 : 15;
      const nextScore = score + gained;
      setPlayerWins(nextPW);
      setRivalWins(nextRW);
      setScore(nextScore);

      if (outcome === 'win') gameSound.coin();
      else if (outcome === 'lose') gameSound.catchBad();
      else gameSound.tick();

      const nextRound = roundIdx + 1;
      setRoundIdx(nextRound);

      if (nextRound >= 5) {
        timerRef.current = window.setTimeout(() => {
          setResolving(false);
          if (nextPW >= nextRW) {
            const stageBonus = nextPW * 50 + stage * 90;
            const grand = nextScore + stageBonus;
            setScore(grand);
            const nextMax = Math.max(maxStage, Math.min(RIVALS.length, stage + 1));
            setMaxStage(nextMax);
            const newBest = Math.max(bestScore, grand);
            setBestScore(newBest);
            onSaveProgress?.({
              currentLevel: Math.min(RIVALS.length, stage + 1),
              maxLevel: nextMax,
              bestScore: newBest,
              incrementPlay: true,
            });
            gameSound.stageClearFanfare(stage);
            setPhase(stage >= RIVALS.length ? 'ended' : 'stageClear');
          } else {
            const newBest = Math.max(bestScore, nextScore);
            setBestScore(newBest);
            onSaveProgress?.({ currentLevel: stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
            setPhase('ended');
          }
        }, 650);
      } else {
        setResolving(false);
      }
    }, 360);
  };

  const handleClaim = async (usePoints: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(usePoints, score);
      if (res?.reward) {
        setWonReward(res.reward);
        gameSound.win();
      }
    } finally {
      setClaiming(false);
    }
  };

  const handleDemo = () => {
    if (rewards.length === 0) return;
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((score / 1800) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  const incomingRival = rivalQueue[roundIdx];

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#0b1f17] to-[#06110c] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={roundIdx}
        progressTarget={5}
        unitLabel={isVi ? 'lượt' : 'rds'}
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-mono font-bold text-amber-300">
            {isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}
          </span>
          <span className="font-bold text-emerald-300">
            {isVi ? 'Bạn' : 'You'} {playerWins} – {rivalWins} {isVi ? 'Đối thủ' : 'Rival'}
          </span>
        </div>
        <span className="text-white/60">
          {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
        </span>
      </div>

      <div className="relative mx-auto max-w-[500px] rounded-2xl border border-white/10 bg-[#082218] p-4 space-y-4 overflow-hidden">
        {/* Opponent Hint Zone */}
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5">
          <div>
            <p className="text-[11px] font-semibold text-white/60">
              {isVi ? spec.nameVi : spec.nameEn}
              {spec.bonus > 0 ? ` (+${spec.bonus} PWR)` : ''}
            </p>
            <p className="text-xs font-bold text-amber-200 mt-0.5">
              {incomingRival
                ? isVi
                  ? `Tín hiệu hệ đối thủ: ${ELEMENT_META[incomingRival.element].icon} ${ELEMENT_META[incomingRival.element].labelVi}`
                  : `Rival element cue: ${ELEMENT_META[incomingRival.element].icon} ${ELEMENT_META[incomingRival.element].labelEn}`
                : isVi
                  ? 'Đã hoàn tất 5 lượt!'
                  : 'All 5 rounds played!'}
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-white/70">
            {isVi ? `Lượt ${Math.min(5, roundIdx + 1)}/5` : `Round ${Math.min(5, roundIdx + 1)}/5`}
          </span>
        </div>

        {/* Center Battle Zone */}
        <div className="min-h-[118px] rounded-xl border border-amber-500/20 bg-black/25 p-3 flex items-center justify-center">
          {battleLog ? (
            <div className="w-full flex items-center justify-around gap-3 text-center">
              <div className="space-y-1">
                <div className="text-3xl">{battleLog.pCard.emoji}</div>
                <p className="text-[11px] font-bold">{isVi ? battleLog.pCard.nameVi : battleLog.pCard.nameEn}</p>
                <p className="text-sm font-mono font-black text-amber-300">{battleLog.pTotal} PWR</p>
              </div>
              <div className="space-y-1">
                <span
                  className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black ${
                    battleLog.outcome === 'win'
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : battleLog.outcome === 'lose'
                        ? 'bg-rose-500/25 text-rose-300'
                        : 'bg-white/15 text-white'
                  }`}
                >
                  {battleLog.outcome === 'win'
                    ? isVi ? 'THẮNG!' : 'WIN!'
                    : battleLog.outcome === 'lose'
                      ? isVi ? 'THUA' : 'LOSE'
                      : isVi ? 'HÒA' : 'DRAW'}
                </span>
                <p className="text-[10px] text-white/50">VS</p>
              </div>
              <div className="space-y-1">
                <div className="text-3xl">{battleLog.rCard.emoji}</div>
                <p className="text-[11px] font-bold">{isVi ? battleLog.rCard.nameVi : battleLog.rCard.nameEn}</p>
                <p className="text-sm font-mono font-black text-rose-300">{battleLog.rTotal} PWR</p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-white/55 text-center">
              {isVi
                ? 'Chọn 1 lá bài Linh Vật bên dưới để xuất trận · 🔥 > 🌿 > 💧 > 🔥 (+3 PWR)'
                : 'Pick a Mascot card below to battle · 🔥 > 🌿 > 💧 > 🔥 (+3 PWR)'}
            </p>
          )}
        </div>

        {/* Player Hand */}
        <div>
          <p className="text-[11px] font-semibold text-white/60 mb-2">
            {isVi ? 'Bài trên tay của bạn (Chạm để ra bài):' : 'Your Mascot Hand (Tap to play):'}
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {playerHand.map((card, idx) => {
              const el = ELEMENT_META[card.element];
              const hasCounter = incomingRival && beats(card.element, incomingRival.element);
              return (
                <button
                  key={`${card.id}-${idx}`}
                  type="button"
                  disabled={phase !== 'playing' || resolving}
                  onClick={() => playCard(idx)}
                  className={`rounded-xl border p-2.5 flex flex-col items-center text-center transition-all hover:-translate-y-1 active:scale-95 cursor-pointer disabled:opacity-45 ${el.color} ${
                    hasCounter ? 'ring-1 ring-amber-300/80' : ''
                  }`}
                >
                  <span className="text-2xl leading-none">{card.emoji}</span>
                  <span className="mt-1.5 text-[10px] font-bold text-white leading-tight line-clamp-2">
                    {isVi ? card.nameVi : card.nameEn}
                  </span>
                  <span className="mt-1 text-[11px] font-mono font-black text-amber-300">
                    {el.icon} {card.power}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/78 p-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-rose-500 text-[#180a05] shadow-lg">
              <Swords className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-black">{isVi ? 'ROAR Đại Chiến Linh Vật' : 'ROAR Mascot Card Clash'}</h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Đấu bài chiến thuật 5 lượt với 5 cao thủ xưởng rang! Dùng tương khắc hệ 🔥 Lửa Rang > 🌿 Hương Hoa > 💧 Crema (+3 sức mạnh) để thắng áp đảo.'
                : '5-round tactical Mascot card duels against 5 Rival Roasters! Exploit 🔥 Roast > 🌿 Bloom > 💧 Crema (+3 PWR) to dominate.'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Khiêu Chiến Trận ${stage}` : `Start Duel ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={playerWins >= 4 ? 3 : playerWins >= 3 ? 2 : 1}
            bonusText={`+${playerWins * 50 + stage * 90} pts`}
            nextPreview={isVi ? RIVALS[stage]?.nameVi : RIVALS[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/84 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {playerWins >= rivalWins && stage >= RIVALS.length
                ? isVi ? 'Vô Địch Đại Chiến Linh Vật!' : 'Grand Mascot Champion!'
                : isVi ? 'Trận Đấu Kết Thúc!' : 'Duel Concluded!'}
            </h3>
            <p className="mt-1 font-mono text-base font-bold text-amber-300">{score.toLocaleString()} pts</p>

            {wonReward ? (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-200">
                {isVi ? wonReward.label_vi : wonReward.label_en}
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {remainingFreeToday > 0 ? (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-[#1a1304] cursor-pointer"
                  >
                    <Gift className="h-4 w-4" />
                    {isVi ? `Nhận thưởng (${remainingFreeToday})` : `Claim Free (${remainingFreeToday})`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={claiming || userPoints < extraCost}
                    onClick={() => handleClaim(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-[#081a12] disabled:opacity-40 cursor-pointer"
                  >
                    <Zap className="h-4 w-4" />
                    {isVi ? `Đổi ${extraCost} điểm` : `Claim (${extraCost} pts)`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemo}
                  className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  {isVi ? 'Thử quà Demo' : 'Demo'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => startStage(1, true)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isVi ? 'Đấu lại Trận 1' : 'Replay Duel 1'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default RoarMascotClashGame;

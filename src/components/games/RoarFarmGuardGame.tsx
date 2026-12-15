import React, { useEffect, useRef, useState } from 'react';
import { Bug, Flame, Gift, Play, RotateCcw, ShieldAlert, Sparkles, Sprout, Trophy } from 'lucide-react';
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

type CritterKind = 'borer' | 'golden' | 'bee' | 'boss';
interface SlotState {
  kind: CritterKind;
  expiresAt: number;
}

interface FarmStageSpec {
  nameVi: string;
  nameEn: string;
  durationSec: number;
  targetHits: number;
  spawnMs: number;
  maxActive: number;
  lifeMs: number;
  noteVi: string;
  noteEn: string;
}

const FARM_STAGES: FarmStageSpec[] = [
  {
    nameVi: 'Nương Cà Phê Bình Minh',
    nameEn: 'Sunrise Coffee Plots',
    durationSec: 25,
    targetHits: 12,
    spawnMs: 420,
    maxActive: 2,
    lifeMs: 1400,
    noteVi: 'Xử lý 12 sâu hại · Tránh Ong thụ phấn',
    noteEn: 'Clear 12 pests · Spare friendly honeybees',
  },
  {
    nameVi: 'Đồi Bazan Nắng Gió',
    nameEn: 'Basalt Ridge Patrol',
    durationSec: 25,
    targetHits: 16,
    spawnMs: 360,
    maxActive: 3,
    lifeMs: 1220,
    noteVi: 'Tăng tốc độ · Săn Bọ Vàng +150đ',
    noteEn: 'Faster pops · Catch Golden Beetles +150',
  },
  {
    nameVi: 'Mùa Thu Hoạch Rực Đỏ',
    nameEn: 'Red Cherry Harvest',
    durationSec: 25,
    targetHits: 20,
    spawnMs: 320,
    maxActive: 3,
    lifeMs: 1080,
    noteVi: 'Đạt 6 Combo kích hoạt FEVER x2!',
    noteEn: 'Hit 6 Combo to activate FEVER x2!',
  },
  {
    nameVi: 'Cơn Bão Sâu Đục Quả',
    nameEn: 'Borer Swarm Storm',
    durationSec: 25,
    targetHits: 24,
    spawnMs: 280,
    maxActive: 4,
    lifeMs: 960,
    noteVi: '4 luống đồng thời · Xuất hiện Bọ Chúa +220đ',
    noteEn: '4 simultaneous holes · Boss Beetle +220!',
  },
  {
    nameVi: 'Đỉnh Cầu Đất 1.500m',
    nameEn: 'Cau Dat 1,500m Summit',
    durationSec: 28,
    targetHits: 30,
    spawnMs: 250,
    maxActive: 4,
    lifeMs: 880,
    noteVi: 'Vòng cuối huyền thoại · Tốc độ tối đa!',
    noteEn: 'Final summit wave · Maximum reflex speed!',
  },
];

export const RoarFarmGuardGame: React.FC<GameProps> = ({
  lang,
  rewards,
  remainingFreeToday,
  isSignedIn,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isEn = lang === 'en';
  const [phase, setPhase] = useState<'TITLE_MENU' | 'PLAYING' | 'STAGE_CLEAR' | 'GAME_OVER'>('TITLE_MENU');
  const [stage, setStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.current_level || 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.max_level || 1)));
  const [timeLeft, setTimeLeft] = useState(FARM_STAGES[0].durationSec);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [feverLeft, setFeverLeft] = useState(0);
  const [stageHits, setStageHits] = useState(0);
  const [totalHits, setTotalHits] = useState(0);
  const [slots, setSlots] = useState<Array<SlotState | null>>(() => Array(9).fill(null));
  const [poppingIdx, setPoppingIdx] = useState<number | null>(null);
  const [feedback, setFeedback] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const scoreRef = useRef(0);
  const timeLeftRef = useRef(FARM_STAGES[0].durationSec);
  const stageRef = useRef(stage);
  const feverRef = useRef(0);
  const stageHitsRef = useRef(0);

  const spec = FARM_STAGES[Math.min(FARM_STAGES.length - 1, Math.max(0, stage - 1))];

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const st = FARM_STAGES[Math.min(FARM_STAGES.length - 1, Math.max(0, stageRef.current - 1))];

    const countdown = window.setInterval(() => {
      timeLeftRef.current -= 1;
      setTimeLeft(timeLeftRef.current);
      if (feverRef.current > 0) {
        feverRef.current -= 1;
        setFeverLeft(feverRef.current);
      }
      if (timeLeftRef.current <= 0) {
        window.clearInterval(countdown);
        setSlots(Array(9).fill(null));
        gameSound.catchBad();
        setPhase('GAME_OVER');
        onSaveProgress?.({
          currentLevel: stageRef.current,
          maxLevel: Math.max(savedProgress?.max_level || 1, maxStage),
          bestScore: Math.max(savedProgress?.best_score || 0, scoreRef.current),
          incrementPlay: true,
        });
      }
    }, 1000);

    const spawner = window.setInterval(() => {
      const now = Date.now();
      setSlots((prev) => {
        const next = prev.map((s) => (s && s.expiresAt <= now ? null : s));
        const activeCount = next.filter(Boolean).length;
        if (activeCount < st.maxActive) {
          const emptyIdxs = next.map((v, idx) => (v ? -1 : idx)).filter((i) => i >= 0);
          if (emptyIdxs.length > 0) {
            const pickIdx = emptyIdxs[Math.floor(Math.random() * emptyIdxs.length)];
            const roll = Math.random();
            const kind: CritterKind =
              stageRef.current >= 4 && roll < 0.1
                ? 'boss'
                : roll < 0.24
                  ? 'golden'
                  : roll < 0.4
                    ? 'bee'
                    : 'borer';
            const lifeMs = kind === 'boss' ? 860 : kind === 'golden' ? 920 : st.lifeMs;
            next[pickIdx] = { kind, expiresAt: now + lifeMs };
          }
        }
        return next;
      });
    }, st.spawnMs);

    return () => {
      window.clearInterval(countdown);
      window.clearInterval(spawner);
    };
  }, [phase, maxStage, onSaveProgress, savedProgress?.best_score, savedProgress?.max_level]);

  const startStage = (targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(FARM_STAGES.length, targetStage));
    const st = FARM_STAGES[clamped - 1];
    stageRef.current = clamped;
    timeLeftRef.current = st.durationSec;
    stageHitsRef.current = 0;
    feverRef.current = 0;
    if (resetScore) {
      scoreRef.current = 0;
      setScore(0);
      setTotalHits(0);
    }
    setStage(clamped);
    setCombo(0);
    setFeverLeft(0);
    setStageHits(0);
    setTimeLeft(st.durationSec);
    setSlots(Array(9).fill(null));
    setFeedback('');
    setShowFireworks(false);
    setPhase('PLAYING');
    gameSound.tick();
  };

  const handleWhack = (idx: number) => {
    if (phase !== 'PLAYING') return;
    const item = slots[idx];
    if (!item) return;

    setSlots((prev) => prev.map((s, i) => (i === idx ? null : s)));
    setPoppingIdx(idx);
    window.setTimeout(() => setPoppingIdx((cur) => (cur === idx ? null : cur)), 160);

    if (item.kind === 'bee') {
      scoreRef.current = Math.max(0, scoreRef.current - 80);
      setScore(scoreRef.current);
      setCombo(0);
      feverRef.current = 0;
      setFeverLeft(0);
      gameSound.catchBad();
      setFeedback(isEn ? 'Oops! Protect the pollinating bees (-80)' : 'Ôi! Đừng đập Ong thụ phấn hoa cà phê (-80đ)');
      return;
    }

    const nextCombo = combo + 1;
    setCombo(nextCombo);
    stageHitsRef.current += 1;
    setStageHits(stageHitsRef.current);
    setTotalHits((h) => h + 1);

    if (nextCombo > 0 && nextCombo % 6 === 0 && feverRef.current === 0) {
      feverRef.current = 7;
      setFeverLeft(7);
      gameSound.feverActivate();
    } else if (item.kind === 'golden' || item.kind === 'boss') {
      gameSound.perfectTimingHit(nextCombo);
    } else {
      gameSound.catchGood();
    }

    const feverMul = feverRef.current > 0 ? 2 : 1;
    const base = item.kind === 'boss' ? 220 : item.kind === 'golden' ? 150 : 55;
    const bonus = Math.min(5, Math.floor(nextCombo / 3)) * 20;
    const gained = (base + bonus) * feverMul;
    scoreRef.current += gained;
    setScore(scoreRef.current);
    setFeedback(
      item.kind === 'boss'
        ? isEn
          ? `Boss Beetle defeated! +${gained} pts`
          : `Hạ gục Bọ Chúa! +${gained}đ`
        : item.kind === 'golden'
          ? isEn
            ? `Golden Beetle caught! +${gained} pts`
            : `Bắt Bọ Vàng Quý Hiếm! +${gained}đ`
          : isEn
            ? `Berry Borer cleared! +${gained} pts`
            : `Bảo vệ chùm quả chín! +${gained}đ`
    );

    if (stageHitsRef.current >= spec.targetHits) {
      const clearBonus = timeLeftRef.current * 15 + stageRef.current * 80;
      scoreRef.current += clearBonus;
      setScore(scoreRef.current);
      setSlots(Array(9).fill(null));
      const nextMax = Math.max(maxStage, Math.min(FARM_STAGES.length, stageRef.current + 1));
      setMaxStage(nextMax);
      onSaveProgress?.({
        currentLevel: Math.min(FARM_STAGES.length, stageRef.current + 1),
        maxLevel: nextMax,
        bestScore: Math.max(savedProgress?.best_score || 0, scoreRef.current),
        incrementPlay: true,
      });
      gameSound.stageClearFanfare(stageRef.current);
      if (stageRef.current >= FARM_STAGES.length) {
        setShowFireworks(true);
        setPhase('GAME_OVER');
      } else {
        setPhase('STAGE_CLEAR');
      }
    }
  };

  const handleClaim = async () => {
    if (claiming) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, score);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl bg-[#FAF8F3] dark:bg-[#111A16] text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/12 dark:border-white/12 overflow-hidden shadow-lg">
      <FireworksOverlay active={showFireworks} />

      <div className="px-4 sm:px-6 py-3 bg-[#003D25] text-[#F8F5EF] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <span className="font-bold text-[#C6A667] inline-flex items-center gap-1.5">
          <Sprout className="w-4 h-4" /> {isEn ? `Stage ${stage}/5 · ${timeLeft}s` : `Màn ${stage}/5 · ${timeLeft}s`}
        </span>
        <span>{isEn ? `Score: ${score.toLocaleString()}` : `Điểm: ${score.toLocaleString()}`}</span>
        <span className="text-amber-300 font-bold">
          {feverLeft > 0 ? `⚡ FEVER x2 (${feverLeft}s)` : combo >= 2 ? `${combo}× Combo` : `${stageHits}/${spec.targetHits}`}
        </span>
      </div>

      <div className="p-4 sm:p-6 min-h-[450px] flex flex-col items-center justify-center relative">
        <div className="w-full max-w-md">
          <StageProgressBar
            stage={stage}
            maxStage={maxStage}
            progressCurrent={stageHits}
            progressTarget={spec.targetHits}
            unitLabel={isEn ? 'pests' : 'sâu'}
            challengeNote={isEn ? spec.noteEn : spec.noteVi}
            combo={combo}
            feverActive={feverLeft > 0}
            isVi={!isEn}
            onSelectStage={phase !== 'PLAYING' ? (s) => startStage(s, true) : undefined}
            disabledSwitch={phase === 'PLAYING'}
          />
        </div>

        {phase === 'TITLE_MENU' ? (
          <div className="max-w-md text-center space-y-4 py-4">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#00552B] dark:text-[#C6A667] font-bold">
              ROAR HIGHLAND FARM · 5-STAGE REFLEX ARCADE
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold">
              {isEn ? 'Highland Farm Guard' : 'Bảo Vệ Vườn Cà Phê Cầu Đất'}
            </h3>
            <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
              {isEn
                ? 'Clear 5 escalating highland waves: swat Berry Borers (+55), Golden Beetles (+150) & Boss Beetles (+220). Hit 6 Combo for FEVER x2 and spare honeybees!'
                : 'Chinh phục 5 màn vườn Cầu Đất tăng tốc: đập Sâu Đục Quả (+55đ), Bọ Vàng (+150đ) & Bọ Chúa (+220đ). Đạt 6 Combo kích hoạt FEVER x2, tránh Ong thụ phấn!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 text-[#C6A667]" />
              <span>{isEn ? `Start Stage ${stage}` : `Bắt Đầu Màn ${stage}`}</span>
            </button>
          </div>
        ) : phase === 'GAME_OVER' ? (
          <div className="max-w-md text-center space-y-4 py-4">
            <Trophy className="w-10 h-10 mx-auto text-[#C6A667]" />
            <h3 className="font-serif text-2xl font-bold">
              {stage >= FARM_STAGES.length && stageHits >= spec.targetHits
                ? isEn
                  ? 'All 5 Highland Waves Cleared!'
                  : 'Chinh Phục Trọn 5 Màn Bảo Vệ Vườn!'
                : isEn
                  ? 'Harvest Patrol Complete!'
                  : 'Hoàn Thành Ca Bảo Vệ Vườn!'}
            </h3>
            <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
              {score.toLocaleString('vi-VN')} pts
            </p>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {isEn
                ? `Cleared ${totalHits} pests through Stage ${stage}/5.`
                : `Đã xử lý ${totalHits} sâu hại qua Màn ${stage}/5 bảo vệ hạt chín đỏ.`}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                className="px-5 py-2.5 rounded-xl bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4 text-[#C6A667]" />
                <span>{claiming ? (isEn ? 'Claiming...' : 'Đang nhận...') : isEn ? 'Claim Reward' : 'Nhận Thưởng ROAR'}</span>
              </button>
              <button
                type="button"
                onClick={() => rewards[0] && onDemoResult(rewards[0])}
                className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                <span>{isEn ? 'Demo Prize' : 'Quay thử quà'}</span>
              </button>
              <button
                type="button"
                onClick={() => startStage(1, true)}
                className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isEn ? 'Play Again' : 'Chơi lại Màn 1'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-sm space-y-3">
            <p className="text-center text-xs font-semibold min-h-[20px] text-[#00552B] dark:text-[#C6A667]">
              {feedback || (isEn ? 'Tap pests fast — spare the honeybees!' : 'Đập nhanh Sâu & Bọ Vàng — tránh Ong mật!')}
            </p>
            <div className="grid grid-cols-3 gap-3">
              {slots.map((slot, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleWhack(idx)}
                  className={`h-24 sm:h-28 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 cursor-pointer select-none transition-all duration-150 active:scale-90 ${
                    poppingIdx === idx ? 'ring-2 ring-amber-400 scale-105' : ''
                  } ${
                    !slot
                      ? 'bg-[#EAE3D5] dark:bg-[#19251F] border-[#C6A667]/25'
                      : slot.kind === 'boss'
                        ? 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400 border-yellow-200 text-white shadow-lg animate-pulse'
                        : slot.kind === 'golden'
                          ? 'bg-gradient-to-br from-[#F3D79B] to-[#C6A667] border-[#FFF3D1] text-[#1A1308] shadow-lg'
                          : slot.kind === 'bee'
                            ? 'bg-amber-100 dark:bg-amber-900/40 border-amber-400 text-amber-900 dark:text-amber-200'
                            : 'bg-[#003D25] border-[#C6A667] text-white shadow-md'
                  }`}
                >
                  {!slot ? (
                    <Sprout className="w-5 h-5 text-[#00552B]/35 dark:text-[#C6A667]/30" />
                  ) : slot.kind === 'boss' ? (
                    <>
                      <Flame className="w-7 h-7" />
                      <span className="text-[11px] font-black">{isEn ? 'Boss +220' : 'Bọ Chúa +220'}</span>
                    </>
                  ) : slot.kind === 'golden' ? (
                    <>
                      <Flame className="w-7 h-7" />
                      <span className="text-[11px] font-bold">{isEn ? 'Golden +150' : 'Bọ Vàng +150'}</span>
                    </>
                  ) : slot.kind === 'bee' ? (
                    <>
                      <ShieldAlert className="w-7 h-7" />
                      <span className="text-[11px] font-bold">{isEn ? 'Bee! Skip' : 'Ong Mật! Tránh'}</span>
                    </>
                  ) : (
                    <>
                      <Bug className="w-7 h-7 text-[#E6C987]" />
                      <span className="text-[11px] font-bold">{isEn ? 'Borer +55' : 'Sâu Hại +55'}</span>
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === 'STAGE_CLEAR' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={timeLeft >= 10 ? 3 : timeLeft >= 5 ? 2 : 1}
            bonusText={`+${timeLeft * 15 + stage * 80} pts`}
            nextPreview={isEn ? FARM_STAGES[stage]?.nameEn : FARM_STAGES[stage]?.nameVi}
            isVi={!isEn}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Music, Play, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound, type DjTrackId } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';
import {
  applyJuiceShake,
  createJuiceState,
  drawChillAtmosphere,
  drawJuiceOverlay,
  stepJuice,
  triggerBombExplosion,
  triggerLightning,
  triggerPraise,
} from './roarGameJuice';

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

interface BeatNote {
  id: number;
  lane: number; // 0..3
  y: number;
  golden: boolean;
  hit: boolean;
  missed: boolean;
}

const W = 520;
const H = 370;
const HIT_Y = 304;
const LANE_KEYS = ['d', 'f', 'j', 'k'];
const LANE_LABELS = ['D', 'F', 'J', 'K'];
const LANE_COLORS = ['#F59E0B', '#34D399', '#38BDF8', '#F472B6'];

interface StageSpec {
  nameVi: string;
  nameEn: string;
  targetHits: number;
  speed: number;
  spawnMs: number;
  djTrack: DjTrackId;
  noteVi: string;
  noteEn: string;
}

const STAGES: StageSpec[] = [
  {
    nameVi: 'Sàn Nhảy Bình Minh',
    nameEn: 'Sunrise Groove',
    targetHits: 22,
    speed: 3.1,
    spawnMs: 560,
    djTrack: 'tokyo_funk_disco',
    noteVi: '128 BPM Funk Disco · Khởi động nhịp chuẩn',
    noteEn: '128 BPM Funk Disco · Warm-up groove',
  },
  {
    nameVi: 'Lễ Hội Samba Cao Nguyên',
    nameEn: 'Highland Samba',
    targetHits: 28,
    speed: 3.7,
    spawnMs: 470,
    djTrack: 'samba_carnival_rush',
    noteVi: '138 BPM Samba · Xuất hiện nốt Vàng x2',
    noteEn: '138 BPM Samba · Golden x2 notes arrive',
  },
  {
    nameVi: 'Sóng Future Bass 140',
    nameEn: 'Future Bass Drop',
    targetHits: 34,
    speed: 4.3,
    spawnMs: 410,
    djTrack: 'hyper_future_bass',
    noteVi: '140 BPM Future Bass · Nốt đôi rực lửa',
    noteEn: '140 BPM Future Bass · Double-chord drops',
  },
  {
    nameVi: 'Neon Đêm Sài Gòn',
    nameEn: 'Saigon Neon Club',
    targetHits: 40,
    speed: 4.9,
    spawnMs: 360,
    djTrack: 'neon_edm',
    noteVi: '144 BPM Cyber Arcade · Phản xạ siêu tốc',
    noteEn: '144 BPM Cyber Arcade · Hyper-speed beats',
  },
  {
    nameVi: 'Đấu Trường Dragon Trance',
    nameEn: 'Dragon Trance Finale',
    targetHits: 48,
    speed: 5.5,
    spawnMs: 315,
    djTrack: 'dragon_cyber_trance',
    noteVi: '150 BPM Dragon Trance · Đỉnh cao DJ ROAR!',
    noteEn: '150 BPM Dragon Trance · Ultimate DJ Finale!',
  },
];

export const RoarRoastRhythmGame: React.FC<GameProps> = ({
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<'idle' | 'playing' | 'stageClear' | 'ended'>('idle');
  const [stage, setStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.current_level || 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.max_level || 1)));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [hits, setHits] = useState(0);
  const [hp, setHp] = useState(5);
  const [combo, setCombo] = useState(0);
  const [feverTicks, setFeverTicks] = useState(0);
  const [perfectCount, setPerfectCount] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const stateRef = useRef({
    notes: [] as BeatNote[],
    nextId: 1,
    score: 0,
    hits: 0,
    hp: 5,
    combo: 0,
    perfects: 0,
    feverTicks: 0,
    laneFlash: [0, 0, 0, 0],
    lastSpawnAt: 0,
    stage: 1,
    active: false,
    tick: 0,
    juice: createJuiceState(W, H),
  });

  const extraCost = config?.extra_play_cost_points || 45;
  const spec = STAGES[Math.min(STAGES.length - 1, Math.max(0, stage - 1))];

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(STAGES.length, targetStage));
    const stSpec = STAGES[clamped - 1];
    const s = stateRef.current;
    s.notes = [];
    s.hits = 0;
    s.hp = 5;
    s.combo = 0;
    s.perfects = 0;
    s.feverTicks = 0;
    s.laneFlash = [0, 0, 0, 0];
    s.lastSpawnAt = performance.now();
    s.stage = clamped;
    s.active = true;
    s.tick = 0;
    if (resetScore) {
      s.score = 0;
      setScore(0);
    }
    setStage(clamped);
    setHits(0);
    setHp(5);
    setCombo(0);
    setPerfectCount(0);
    setFeverTicks(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.startDjTrack(stSpec.djTrack);
    gameSound.tick();
  }, []);

  const triggerLane = useCallback((lane: number) => {
    const s = stateRef.current;
    if (!s.active) return;
    s.laneFlash[lane] = 1;

    // Find closest unhit note in this lane near HIT_Y
    let bestNote: BeatNote | null = null;
    let bestDist = 999;
    for (const n of s.notes) {
      if (n.lane !== lane || n.hit || n.missed) continue;
      const d = Math.abs(n.y - HIT_Y);
      if (d < bestDist) {
        bestDist = d;
        bestNote = n;
      }
    }

    const laneX = 80 + lane * 120;

    if (bestNote && bestDist <= 50) {
      bestNote.hit = true;
      const isPerfect = bestDist <= 22;
      s.combo += 1;
      s.hits += 1;
      if (isPerfect) s.perfects += 1;

      const feverMul = s.feverTicks > 0 ? 2 : 1;
      const basePts = (isPerfect ? 35 : 20) * (bestNote.golden ? 2 : 1) * feverMul + Math.min(40, s.combo * 2);
      s.score += basePts;

      if (s.combo > 0 && s.combo % 12 === 0 && s.feverTicks === 0) {
        s.feverTicks = 300;
        gameSound.feverActivate();
        triggerLightning(s.juice, W * 0.5, 0, W * 0.5, H, '#FDE047');
        triggerPraise(s.juice, 'FEVER x2!', W * 0.5, 110, 'gold');
      } else if (isPerfect) {
        gameSound.perfectTimingHit(s.combo);
        triggerPraise(s.juice, bestNote.golden ? `GOLD +${basePts}` : `PERFECT +${basePts}`, laneX, HIT_Y - 24, 'lightning');
      } else {
        gameSound.tick();
        triggerPraise(s.juice, `GOOD +${basePts}`, laneX, HIT_Y - 18, 'emerald');
      }

      if (bestNote.golden) {
        triggerBombExplosion(s.juice, laneX, HIT_Y, 'medium', '#FDE047');
      }

      setScore(s.score);
      setHits(s.hits);
      setCombo(s.combo);
      setPerfectCount(s.perfects);
      setFeverTicks(s.feverTicks);

      const stSpec = STAGES[s.stage - 1];
      if (s.hits >= stSpec.targetHits) {
        s.active = false;
        s.score += s.hp * 40 + s.stage * 80;
        setScore(s.score);
        const nextMax = Math.max(maxStage, Math.min(STAGES.length, s.stage + 1));
        setMaxStage(nextMax);
        const newBest = Math.max(bestScore, s.score);
        setBestScore(newBest);
        onSaveProgress?.({
          currentLevel: Math.min(STAGES.length, s.stage + 1),
          maxLevel: nextMax,
          bestScore: newBest,
          incrementPlay: true,
        });
        gameSound.stageClearFanfare(s.stage);
        if (s.stage >= STAGES.length) {
          setPhase('ended');
        } else {
          setPhase('stageClear');
        }
      }
    } else {
      // Ghost tap penalty
      s.combo = 0;
      setCombo(0);
      gameSound.catchBad();
      triggerPraise(s.juice, 'MISS', laneX, HIT_Y - 16, 'fire');
    }
  }, [bestScore, maxStage, onSaveProgress]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current.active) return;
      const idx = LANE_KEYS.indexOf(e.key.toLowerCase());
      if (idx >= 0) {
        e.preventDefault();
        triggerLane(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerLane]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loop = (now: number) => {
      const s = stateRef.current;
      if (!s.active) return;
      s.tick += 1;
      const stSpec = STAGES[s.stage - 1];

      if (s.feverTicks > 0) {
        s.feverTicks -= 1;
        if (s.tick % 10 === 0) setFeverTicks(s.feverTicks);
      }

      // Spawn notes
      if (now - s.lastSpawnAt >= stSpec.spawnMs) {
        s.lastSpawnAt = now;
        const lane = Math.floor(Math.random() * 4);
        const golden = s.stage >= 2 && Math.random() < 0.22;
        s.notes.push({ id: s.nextId++, lane, y: -24, golden, hit: false, missed: false });
        // Occasional chord on stage 3+
        if (s.stage >= 3 && Math.random() < 0.25) {
          const lane2 = (lane + 1 + Math.floor(Math.random() * 2)) % 4;
          s.notes.push({ id: s.nextId++, lane: lane2, y: -24, golden: false, hit: false, missed: false });
        }
      }

      // Move notes & detect misses
      for (const n of s.notes) {
        if (n.hit || n.missed) continue;
        n.y += stSpec.speed;
        if (n.y > HIT_Y + 48) {
          n.missed = true;
          s.combo = 0;
          s.hp -= 1;
          setCombo(0);
          setHp(s.hp);
          gameSound.catchBad();
          if (s.hp <= 0) {
            s.active = false;
            const newBest = Math.max(bestScore, s.score);
            setBestScore(newBest);
            onSaveProgress?.({ currentLevel: s.stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
            setPhase('ended');
            return;
          }
        }
      }
      s.notes = s.notes.filter((n) => !n.hit && !n.missed && n.y < H + 40);
      for (let i = 0; i < 4; i++) {
        s.laneFlash[i] *= 0.85;
      }

      stepJuice(s.juice, W, H);

      // Render
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);
      drawChillAtmosphere(ctx, s.juice, W, H);

      // 4 DJ Highway lanes
      for (let i = 0; i < 4; i++) {
        const lx = 20 + i * 120;
        ctx.fillStyle = `rgba(255,255,255,${0.03 + s.laneFlash[i] * 0.16})`;
        ctx.fillRect(lx, 0, 114, H);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.strokeRect(lx, 0, 114, H);

        // Beat target ring
        const cx = lx + 57;
        ctx.beginPath();
        ctx.arc(cx, HIT_Y, 24 + s.laneFlash[i] * 6, 0, Math.PI * 2);
        ctx.fillStyle = s.laneFlash[i] > 0.2 ? `${LANE_COLORS[i]}44` : 'rgba(15,23,42,0.75)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = LANE_COLORS[i];
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 15px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(LANE_LABELS[i], cx, HIT_Y);
      }

      // Hit line glow
      ctx.strokeStyle = s.feverTicks > 0 ? '#FDE047' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = s.feverTicks > 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(16, HIT_Y);
      ctx.lineTo(W - 16, HIT_Y);
      ctx.stroke();

      // Notes
      for (const n of s.notes) {
        const cx = 20 + n.lane * 120 + 57;
        const col = n.golden ? '#FDE047' : LANE_COLORS[n.lane];
        ctx.save();
        ctx.shadowColor = col;
        ctx.shadowBlur = n.golden ? 18 : 12;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(cx - 34, n.y - 12, 68, 24, 12);
        ctx.fill();
        ctx.fillStyle = '#0B1310';
        ctx.font = '900 11px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.golden ? '★ x2' : '♪', cx, n.y + 1);
        ctx.restore();
      }

      // Fever banner
      if (s.feverTicks > 0) {
        ctx.fillStyle = 'rgba(253,224,71,0.18)';
        ctx.fillRect(0, 0, W, 30);
        ctx.fillStyle = '#FDE047';
        ctx.font = '900 13px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(`⚡ FEVER x2 ACTIVE · COMBO ${s.combo} ⚡`, W / 2, 18);
      }

      drawJuiceOverlay(ctx, s.juice, W, H);
      ctx.restore();

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, bestScore, maxStage, onSaveProgress]);

  useEffect(() => {
    return () => {
      gameSound.stopDjTrack();
    };
  }, []);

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
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((score / 1200) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#0b1c15] to-[#06100c] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={hits}
        progressTarget={spec.targetHits}
        unitLabel={isVi ? 'nốt' : 'beats'}
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-mono font-bold text-amber-300">
            {isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}
          </span>
          <span className="text-emerald-300 font-semibold">
            Combo x{combo}
          </span>
          {feverTicks > 0 && (
            <span className="inline-flex items-center gap-1 font-black text-yellow-300 animate-pulse">
              <Flame className="h-3.5 w-3.5" /> FEVER x2
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-rose-300 font-semibold">{'❤'.repeat(Math.max(0, hp))}</span>
          <span className="text-white/60">
            {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
          </span>
        </div>
      </div>

      <div className="relative mx-auto overflow-hidden rounded-xl border border-white/10 bg-[#050d0a]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="block w-full h-auto touch-none select-none"
          onPointerDown={(e) => {
            if (phase !== 'playing') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * W;
            const lane = Math.max(0, Math.min(3, Math.floor((relX - 20) / 120)));
            triggerLane(lane);
          }}
        />

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 p-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-pink-500 text-[#0c110f] shadow-lg">
              <Music className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-black tracking-tight">
              {isVi ? 'DJ Nhịp Điệu Xưởng Rang' : 'ROAR DJ Beat Rush'}
            </h3>
            <p className="mt-1.5 max-w-sm text-xs text-white/75">
              {isVi
                ? 'Chạm 4 làn hoặc bấm phím D · F · J · K đúng nhịp nhạc DJ 5 vòng sôi động. Đạt 12 Combo kích hoạt FEVER x2!'
                : 'Tap the 4 lanes or press D · F · J · K on the beat across 5 DJ stages. Hit 12 Combo to trigger FEVER x2!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg transition hover:brightness-105"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Lên Nhạc · Màn ${stage}` : `Drop the Beat · Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={hp >= 4 ? 3 : hp >= 2 ? 2 : 1}
            bonusText={`+${hp * 40 + stage * 80} pts`}
            nextPreview={isVi ? STAGES[stage]?.nameVi : STAGES[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {hp > 0 ? (isVi ? 'Chinh Phục 5 Sàn DJ!' : 'All 5 DJ Stages Cleared!') : (isVi ? 'Hết Nhịp Rồi!' : 'Track Finished!')}
            </h3>
            <p className="mt-1 text-sm text-amber-200 font-mono font-bold">
              {score.toLocaleString()} pts · {perfectCount} Perfect
            </p>

            {wonReward ? (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-xs">
                <Sparkles className="mx-auto mb-1 h-4 w-4 text-amber-300" />
                <div className="font-bold text-amber-200">{isVi ? wonReward.label_vi : wonReward.label_en}</div>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {remainingFreeToday > 0 ? (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-[#1a1304]"
                  >
                    <Gift className="h-4 w-4" />
                    {isVi ? `Nhận thưởng miễn phí (${remainingFreeToday})` : `Claim Free Reward (${remainingFreeToday})`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={claiming || userPoints < extraCost}
                    onClick={() => handleClaim(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-[#081a12] disabled:opacity-40"
                  >
                    <Zap className="h-4 w-4" />
                    {isVi ? `Đổi ${extraCost} điểm nhận quà` : `Claim (${extraCost} pts)`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemo}
                  className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white"
                >
                  {isVi ? 'Thử quà Demo' : 'Demo Reward'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => startStage(1, true)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isVi ? 'Chơi lại từ Màn 1' : 'Play Again from Stage 1'}
            </button>
          </div>
        )}
      </div>

      {/* Tactile 4-Lane Pad for Mobile & Desktop */}
      <div className="mt-3 grid grid-cols-4 gap-2">
        {LANE_LABELS.map((keyLabel, idx) => (
          <button
            key={keyLabel}
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerLane(idx);
            }}
            className="flex h-12 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-sm font-black tracking-wider text-white transition active:scale-95 active:bg-white/20"
            style={{ borderBottomWidth: '4px', borderBottomColor: LANE_COLORS[idx] }}
          >
            {keyLabel}
          </button>
        ))}
      </div>
    </div>
  );
};

export default RoarRoastRhythmGame;

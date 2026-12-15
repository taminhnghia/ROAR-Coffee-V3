import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, Gift, Play, RotateCcw, Shield, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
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

interface RoadObject {
  id: number;
  lane: number; // 0, 1, 2
  y: number;
  kind: 'cup' | 'gold' | 'nitro' | 'shield' | 'cone' | 'truck';
}

const W = 520;
const H = 370;
const LANE_X = [130, 260, 390];
const PLAYER_Y = 304;

interface DistrictSpec {
  nameVi: string;
  nameEn: string;
  targetDist: number;
  speed: number;
  spawnEvery: number;
  accent: string;
  noteVi: string;
  noteEn: string;
}

const DISTRICTS: DistrictSpec[] = [
  {
    nameVi: 'Đồi Thông Đà Lạt',
    nameEn: 'Da Lat Pine Hills',
    targetDist: 450,
    speed: 4.5,
    spawnEvery: 34,
    accent: '#34D399',
    noteVi: 'Giao nóng 450m · Né cọc tiêu, gom ly Espresso',
    noteEn: '450m rush · Dodge cones, collect Espresso cups',
  },
  {
    nameVi: 'Đèo Bảo Lộc Sương Mù',
    nameEn: 'Bao Loc Mountain Pass',
    targetDist: 650,
    speed: 5.4,
    spawnEvery: 28,
    accent: '#38BDF8',
    noteVi: '650m tốc độ cao · Ăn Khiên Bảo Vệ & Nitro',
    noteEn: '650m fast pass · Grab Shields & Nitro Boost',
  },
  {
    nameVi: 'Đại Lộ Sài Gòn Q1',
    nameEn: 'Saigon District 1',
    targetDist: 850,
    speed: 6.3,
    spawnEvery: 24,
    accent: '#F59E0B',
    noteVi: '850m giờ cao điểm · Xe tải giao hàng xuất hiện',
    noteEn: '850m rush hour · Heavy delivery trucks ahead',
  },
  {
    nameVi: 'Phố Đêm Nguyễn Huệ',
    nameEn: 'Midnight Neon Strip',
    targetDist: 1050,
    speed: 7.2,
    spawnEvery: 20,
    accent: '#F472B6',
    noteVi: '1050m Neon · Kích hoạt Nitro xuyên vật cản!',
    noteEn: '1050m Neon · Nitro smashes through obstacles!',
  },
  {
    nameVi: 'Siêu Cao Tốc ROAR Express',
    nameEn: 'ROAR Hyper Expressway',
    targetDist: 1300,
    speed: 8.2,
    spawnEvery: 17,
    accent: '#EF4444',
    noteVi: '1300m chặng cuối · Tốc độ tối đa!',
    noteEn: '1300m finale · Maximum courier velocity!',
  },
];

export const RoarBaristaSprintGame: React.FC<GameProps> = ({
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
  const touchStartX = useRef<number | null>(null);

  const [phase, setPhase] = useState<'idle' | 'playing' | 'stageClear' | 'ended'>('idle');
  const [stage, setStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.current_level || 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.max_level || 1)));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [distance, setDistance] = useState(0);
  const [hp, setHp] = useState(3);
  const [hasShield, setHasShield] = useState(false);
  const [nitroTicks, setNitroTicks] = useState(0);
  const [combo, setCombo] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const stateRef = useRef({
    lane: 1,
    visualX: LANE_X[1],
    objects: [] as RoadObject[],
    nextId: 1,
    score: 0,
    distance: 0,
    hp: 3,
    shield: false,
    nitroTicks: 0,
    invulnTicks: 0,
    combo: 0,
    stage: 1,
    active: false,
    tick: 0,
    roadOffset: 0,
    juice: createJuiceState(W, H),
  });

  const extraCost = config?.extra_play_cost_points || 45;
  const spec = DISTRICTS[Math.min(DISTRICTS.length - 1, Math.max(0, stage - 1))];

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(DISTRICTS.length, targetStage));
    const s = stateRef.current;
    s.lane = 1;
    s.visualX = LANE_X[1];
    s.objects = [];
    s.distance = 0;
    s.hp = 3;
    s.shield = false;
    s.nitroTicks = 0;
    s.invulnTicks = 0;
    s.combo = 0;
    s.stage = clamped;
    s.active = true;
    s.tick = 0;
    if (resetScore) {
      s.score = 0;
      setScore(0);
    }
    setStage(clamped);
    setDistance(0);
    setHp(3);
    setHasShield(false);
    setNitroTicks(0);
    setCombo(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  const shiftLane = useCallback((delta: number) => {
    const s = stateRef.current;
    if (!s.active) return;
    const next = Math.max(0, Math.min(2, s.lane + delta));
    if (next !== s.lane) {
      s.lane = next;
      gameSound.tick();
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current.active) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        shiftLane(-1);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        shiftLane(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shiftLane]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loop = () => {
      const s = stateRef.current;
      if (!s.active) return;
      s.tick += 1;

      const dSpec = DISTRICTS[s.stage - 1];
      const speedMul = s.nitroTicks > 0 ? 1.65 : 1;
      const curSpeed = dSpec.speed * speedMul;

      s.roadOffset = (s.roadOffset + curSpeed * 1.4) % 44;
      s.distance += curSpeed * 0.25;
      s.visualX += (LANE_X[s.lane] - s.visualX) * 0.28;

      if (s.nitroTicks > 0) s.nitroTicks -= 1;
      if (s.invulnTicks > 0) s.invulnTicks -= 1;

      if (s.tick % 6 === 0) {
        setDistance(Math.floor(s.distance));
        setNitroTicks(s.nitroTicks);
      }

      // Spawn objects
      if (s.tick % dSpec.spawnEvery === 0) {
        const lane = Math.floor(Math.random() * 3);
        const r = Math.random();
        let kind: RoadObject['kind'] = 'cup';
        if (r < 0.32) kind = 'cup';
        else if (r < 0.44) kind = 'gold';
        else if (r < 0.51) kind = 'nitro';
        else if (r < 0.57) kind = 'shield';
        else if (r < 0.80) kind = 'cone';
        else kind = 'truck';
        s.objects.push({ id: s.nextId++, lane, y: -36, kind });
      }

      // Update objects & check collisions
      for (let i = s.objects.length - 1; i >= 0; i--) {
        const obj = s.objects[i];
        obj.y += curSpeed;
        const ox = LANE_X[obj.lane];

        if (Math.abs(obj.y - PLAYER_Y) < 34 && Math.abs(ox - s.visualX) < 42) {
          if (obj.kind === 'cup' || obj.kind === 'gold') {
            s.combo += 1;
            const pts = (obj.kind === 'gold' ? 60 : 25) * (s.nitroTicks > 0 ? 2 : 1);
            s.score += pts;
            setScore(s.score);
            setCombo(s.combo);
            gameSound.coin();
            triggerPraise(s.juice, obj.kind === 'gold' ? `GOLD +${pts}` : `+${pts}`, ox, PLAYER_Y - 26, 'gold');
          } else if (obj.kind === 'nitro') {
            s.nitroTicks = 210;
            s.score += 80;
            setScore(s.score);
            setNitroTicks(s.nitroTicks);
            gameSound.feverActivate();
            triggerLightning(s.juice, ox, 0, ox, H, '#38BDF8');
            triggerPraise(s.juice, 'NITRO x2!', ox, PLAYER_Y - 30, 'lightning');
          } else if (obj.kind === 'shield') {
            s.shield = true;
            setHasShield(true);
            gameSound.powerupCollect();
            triggerPraise(s.juice, 'SHIELD ON!', ox, PLAYER_Y - 26, 'emerald');
          } else {
            // Obstacle
            if (s.nitroTicks > 0) {
              s.score += 45;
              setScore(s.score);
              triggerBombExplosion(s.juice, ox, obj.y, 'medium', '#F97316');
              gameSound.emitVfx('explosion', 1.4, '#F97316');
              gameSound.catchGood();
              triggerPraise(s.juice, 'SMASH +45', ox, obj.y - 12, 'fire');
            } else if (s.shield) {
              s.shield = false;
              s.invulnTicks = 45;
              setHasShield(false);
              gameSound.shieldDeflect();
              triggerPraise(s.juice, 'SHIELD SAVED!', ox, PLAYER_Y - 24, 'lightning');
            } else if (s.invulnTicks === 0) {
              s.hp -= 1;
              s.combo = 0;
              s.invulnTicks = 60;
              setHp(s.hp);
              setCombo(0);
              triggerBombExplosion(s.juice, ox, obj.y, 'mega', '#EF4444');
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
          s.objects.splice(i, 1);
          continue;
        }

        if (obj.y > H + 50) s.objects.splice(i, 1);
      }

      // Check district finish
      if (s.distance >= dSpec.targetDist) {
        s.active = false;
        const bonus = s.hp * 60 + s.stage * 90;
        s.score += bonus;
        setScore(s.score);
        setDistance(dSpec.targetDist);
        const nextMax = Math.max(maxStage, Math.min(DISTRICTS.length, s.stage + 1));
        setMaxStage(nextMax);
        const newBest = Math.max(bestScore, s.score);
        setBestScore(newBest);
        onSaveProgress?.({
          currentLevel: Math.min(DISTRICTS.length, s.stage + 1),
          maxLevel: nextMax,
          bestScore: newBest,
          incrementPlay: true,
        });
        gameSound.stageClearFanfare(s.stage);
        if (s.stage >= DISTRICTS.length) {
          setPhase('ended');
        } else {
          setPhase('stageClear');
        }
        return;
      }

      stepJuice(s.juice, W, H);

      // Render highway
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);
      drawChillAtmosphere(ctx, s.juice, W, H);

      // Road bed
      ctx.fillStyle = '#0F1B17';
      ctx.fillRect(65, 0, 390, H);
      ctx.strokeStyle = dSpec.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(65, 0);
      ctx.lineTo(65, H);
      ctx.moveTo(455, 0);
      ctx.lineTo(455, H);
      ctx.stroke();

      // Dashed lane dividers
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([22, 22]);
      ctx.lineDashOffset = -s.roadOffset;
      [195, 325].forEach((divX) => {
        ctx.beginPath();
        ctx.moveTo(divX, 0);
        ctx.lineTo(divX, H);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Objects
      for (const obj of s.objects) {
        const ox = LANE_X[obj.lane];
        ctx.save();
        ctx.translate(ox, obj.y);
        if (obj.kind === 'cup' || obj.kind === 'gold') {
          ctx.fillStyle = obj.kind === 'gold' ? '#FDE047' : '#D97706';
          ctx.shadowColor = obj.kind === 'gold' ? '#FDE047' : '#F59E0B';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#181004';
          ctx.font = '16px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(obj.kind === 'gold' ? '★' : '☕', 0, 1);
        } else if (obj.kind === 'nitro') {
          ctx.fillStyle = '#38BDF8';
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#06151f';
          ctx.font = '900 15px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚡', 0, 1);
        } else if (obj.kind === 'shield') {
          ctx.fillStyle = '#34D399';
          ctx.shadowColor = '#34D399';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#041c13';
          ctx.font = '900 14px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🛡', 0, 1);
        } else if (obj.kind === 'cone') {
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.moveTo(0, -18);
          ctx.lineTo(18, 16);
          ctx.lineTo(-18, 16);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-9, 0, 18, 5);
        } else {
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.roundRect(-24, -22, 48, 44, 8);
          ctx.fill();
          ctx.fillStyle = '#FEE2E2';
          ctx.fillRect(-16, -12, 32, 10);
          ctx.fillStyle = '#111827';
          ctx.font = '900 10px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('STOP', 0, 12);
        }
        ctx.restore();
      }

      // Player Coffee Courier Bike
      const blink = s.invulnTicks > 0 && Math.floor(s.invulnTicks / 4) % 2 === 0;
      if (!blink) {
        ctx.save();
        ctx.translate(s.visualX, PLAYER_Y);
        if (s.nitroTicks > 0) {
          ctx.fillStyle = 'rgba(56,189,248,0.45)';
          ctx.beginPath();
          ctx.moveTo(-14, 20);
          ctx.lineTo(14, 20);
          ctx.lineTo(0, 52 + Math.random() * 14);
          ctx.closePath();
          ctx.fill();
        }
        if (s.shield) {
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 32, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = s.nitroTicks > 0 ? '#38BDF8' : '#C6A667';
        ctx.shadowColor = s.nitroTicks > 0 ? '#38BDF8' : '#F59E0B';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(-18, -24, 36, 48, 10);
        ctx.fill();
        ctx.fillStyle = '#09150f';
        ctx.font = '900 18px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🛵', 0, 1);
        ctx.restore();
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
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#0b1d15] to-[#06100c] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={distance}
        progressTarget={spec.targetDist}
        unitLabel="m"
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
          <span className="text-emerald-300 font-semibold">Combo x{combo}</span>
          {hasShield && (
            <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
              <Shield className="h-3.5 w-3.5" /> Shield
            </span>
          )}
          {nitroTicks > 0 && (
            <span className="inline-flex items-center gap-1 font-black text-sky-300 animate-pulse">
              <Flame className="h-3.5 w-3.5" /> NITRO x2
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-rose-300">{'❤'.repeat(Math.max(0, hp))}</span>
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
            touchStartX.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (phase !== 'playing' || touchStartX.current === null) return;
            const dx = e.clientX - touchStartX.current;
            if (Math.abs(dx) > 22) {
              shiftLane(dx > 0 ? 1 : -1);
            } else {
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = (e.clientX - rect.left) / rect.width;
              shiftLane(relX < 0.5 ? -1 : 1);
            }
            touchStartX.current = null;
          }}
        />

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/72 p-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-emerald-400 text-[#0c140e] shadow-lg text-2xl">
              🛵
            </div>
            <h3 className="text-xl font-black">
              {isVi ? 'Shipper Cà Phê Siêu Tốc' : 'ROAR Barista Sprint'}
            </h3>
            <p className="mt-1.5 max-w-sm text-xs text-white/75">
              {isVi
                ? 'Lạng lách 3 làn qua 5 cung đường Đà Lạt → Sài Gòn! Gom Espresso Vàng, Khiên & Nitro x2 húc bay vật cản.'
                : 'Weave across 3 lanes through 5 highland-to-city districts! Grab Golden Cups, Shields & obstacle-smashing Nitro.'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Xuất Phát Chặng ${stage}` : `Start District ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={hp >= 3 ? 3 : hp === 2 ? 2 : 1}
            bonusText={`+${hp * 60 + stage * 90} pts`}
            nextPreview={isVi ? DISTRICTS[stage]?.nameVi : DISTRICTS[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/82 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {hp > 0 ? (isVi ? 'Giao Trọn 5 Chặng!' : 'All 5 Districts Delivered!') : (isVi ? 'Va Chạm Rồi!' : 'Crash Stop!')}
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
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-[#1a1304]"
                  >
                    <Gift className="h-4 w-4" />
                    {isVi ? `Nhận thưởng (${remainingFreeToday})` : `Claim Free (${remainingFreeToday})`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={claiming || userPoints < extraCost}
                    onClick={() => handleClaim(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-[#081a12] disabled:opacity-40"
                  >
                    <Zap className="h-4 w-4" />
                    {isVi ? `Đổi ${extraCost} điểm` : `Claim (${extraCost} pts)`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemo}
                  className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white"
                >
                  {isVi ? 'Thử quà Demo' : 'Demo'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => startStage(1, true)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isVi ? 'Chạy lại Chặng 1' : 'Run Again from Stage 1'}
            </button>
          </div>
        )}
      </div>

      {/* Left / Right Mobile & Desktop Steering */}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            shiftLane(-1);
          }}
          className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-sm font-black text-white transition active:scale-95 active:bg-white/20"
        >
          <ChevronLeft className="h-5 w-5" />
          {isVi ? 'Làn Trái (A)' : 'Left (A)'}
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            shiftLane(1);
          }}
          className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-sm font-black text-white transition active:scale-95 active:bg-white/20"
        >
          {isVi ? 'Làn Phải (D)' : 'Right (D)'}
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};

export default RoarBaristaSprintGame;

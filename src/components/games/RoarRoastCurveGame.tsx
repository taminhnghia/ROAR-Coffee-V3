import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Play, RotateCcw, Sparkles, Trophy, Wind } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarRoastCurveGameProps {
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

interface RoastProfile {
  nameVi: string;
  nameEn: string;
  durationSec: number;
  startTemp: number;
  endTemp: number;
  firstCrackPct: number;
  tolerance: number;
}

const ROAST_PROFILES: RoastProfile[] = [
  { nameVi: 'Mẻ 1 · Pour-Over Sáng (196°C)', nameEn: 'Lot 1 · Light Pour-Over (196°C)', durationSec: 22, startTemp: 115, endTemp: 196, firstCrackPct: 0.72, tolerance: 13 },
  { nameVi: 'Mẻ 2 · Phin Di Sản Vừa (208°C)', nameEn: 'Lot 2 · Medium Phin (208°C)', durationSec: 24, startTemp: 120, endTemp: 208, firstCrackPct: 0.66, tolerance: 11 },
  { nameVi: 'Mẻ 3 · Espresso Reserve (216°C)', nameEn: 'Lot 3 · Espresso Reserve (216°C)', durationSec: 25, startTemp: 122, endTemp: 216, firstCrackPct: 0.62, tolerance: 10 },
];

function targetTempAt(profile: RoastProfile, p: number): number {
  const clamped = Math.max(0, Math.min(1, p));
  // Smooth specialty coffee S-curve: slight dip (turning point) then steady Maillard rise tapering at development
  const dip = -14 * Math.sin(Math.min(1, clamped * 5) * Math.PI) * (1 - clamped);
  const rise = (profile.endTemp - profile.startTemp) * Math.pow(clamped, 0.88);
  return profile.startTemp + rise + dip;
}

export const RoarRoastCurveGame: React.FC<RoarRoastCurveGameProps> = ({
  lang,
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
  const [phase, setPhase] = useState<'TITLE_MENU' | 'PLAYING' | 'GAME_OVER'>('TITLE_MENU');
  const [profileIdx, setProfileIdx] = useState(0);
  const [liveTemp, setLiveTemp] = useState(115);
  const [accuracyPct, setAccuracyPct] = useState(100);
  const [progressPct, setProgressPct] = useState(0);
  const [firstCrackHit, setFirstCrackHit] = useState(false);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const burnerHeldRef = useRef(false);
  const airHeldRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const simRef = useRef({
    elapsed: 0,
    temp: 115,
    vel: 0,
    samples: 0,
    inZoneSamples: 0,
    trail: [] as Array<{ p: number; temp: number; inZone: boolean }>,
    crackTriggered: false,
  });

  const profile = ROAST_PROFILES[profileIdx];

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    burnerHeldRef.current = false;
    airHeldRef.current = false;
  }, []);

  useEffect(() => () => stopLoop(), [stopLoop]);

  const finishRoast = useCallback(
    (finalAcc: number, crackBonus: boolean) => {
      stopLoop();
      const computed = Math.round(finalAcc * 5.2 + (crackBonus ? 85 : 0) + profileIdx * 45);
      setScore(computed);
      const nextBest = Math.max(bestScore, computed);
      setBestScore(nextBest);
      onSaveProgress?.({
        currentLevel: profileIdx + 1,
        maxLevel: Math.max(savedProgress?.max_level || 1, finalAcc >= 70 ? Math.min(ROAST_PROFILES.length, profileIdx + 2) : profileIdx + 1),
        bestScore: nextBest,
        incrementPlay: true,
      });
      setPhase('GAME_OVER');
      if (finalAcc >= 75) gameSound.playWin?.();
      else gameSound.playClick?.();
    },
    [bestScore, onSaveProgress, profileIdx, savedProgress?.max_level, stopLoop]
  );

  const startRoast = useCallback(
    (idx = profileIdx) => {
      ensureLoudspeakerAudioSession();
      stopLoop();
      const prof = ROAST_PROFILES[idx];
      setProfileIdx(idx);
      setClaimed(false);
      setFirstCrackHit(false);
      setLiveTemp(prof.startTemp);
      setAccuracyPct(100);
      setProgressPct(0);
      simRef.current = {
        elapsed: 0,
        temp: prof.startTemp,
        vel: 0,
        samples: 0,
        inZoneSamples: 0,
        trail: [{ p: 0, temp: prof.startTemp, inZone: true }],
        crackTriggered: false,
      };
      setPhase('PLAYING');
      gameSound.playClick?.();

      let lastTs = performance.now();
      const loop = (now: number) => {
        const dt = Math.min(0.05, (now - lastTs) / 1000);
        lastTs = now;

        const s = simRef.current;
        s.elapsed += dt;
        const p = Math.min(1, s.elapsed / prof.durationSec);
        const target = targetTempAt(prof, p);

        // Physics: natural drift cooling + burner thrust + airflow cooling
        const gasAccel = burnerHeldRef.current ? 46 : 0;
        const airAccel = airHeldRef.current ? -44 : 0;
        const ambientDrag = -9.5;
        s.vel = s.vel * 0.88 + (gasAccel + airAccel + ambientDrag) * dt;
        s.temp = Math.max(95, Math.min(235, s.temp + s.vel * dt * 3.1));

        const diff = Math.abs(s.temp - target);
        const inZone = diff <= prof.tolerance;
        s.samples += 1;
        if (inZone) s.inZoneSamples += 1;
        if (s.trail.length === 0 || p - s.trail[s.trail.length - 1].p >= 0.008) {
          s.trail.push({ p, temp: s.temp, inZone });
        }

        if (!s.crackTriggered && p >= prof.firstCrackPct) {
          s.crackTriggered = true;
          if (inZone) {
            setFirstCrackHit(true);
            gameSound.playCorrect?.();
          }
        }

        const acc = s.samples > 0 ? Math.round((s.inZoneSamples / s.samples) * 100) : 100;
        setLiveTemp(Math.round(s.temp));
        setAccuracyPct(acc);
        setProgressPct(Math.round(p * 100));

        // Draw Canvas
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const W = canvas.width;
            const H = canvas.height;
            ctx.clearRect(0, 0, W, H);
            ctx.fillStyle = '#0D1913';
            ctx.fillRect(0, 0, W, H);

            const padL = 42;
            const padR = 16;
            const padT = 18;
            const padB = 26;
            const plotW = W - padL - padR;
            const plotH = H - padT - padB;
            const toX = (u: number) => padL + u * plotW;
            const toY = (tVal: number) => padT + ((235 - tVal) / (235 - 95)) * plotH;

            // Grid lines
            ctx.strokeStyle = 'rgba(255,255,255,0.08)';
            ctx.lineWidth = 1;
            ctx.font = '10px monospace';
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            for (const tTick of [120, 150, 180, 210]) {
              const y = toY(tTick);
              ctx.beginPath();
              ctx.moveTo(padL, y);
              ctx.lineTo(W - padR, y);
              ctx.stroke();
              ctx.fillText(`${tTick}°`, 6, y + 3);
            }

            // First Crack marker
            const fcX = toX(prof.firstCrackPct);
            ctx.strokeStyle = 'rgba(230,201,135,0.45)';
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(fcX, padT);
            ctx.lineTo(fcX, H - padB);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#E6C987';
            ctx.fillText('1st Crack', fcX - 24, padT + 10);

            // Target Tolerance Band
            ctx.beginPath();
            for (let i = 0; i <= 50; i++) {
              const u = i / 50;
              const y = toY(targetTempAt(prof, u) + prof.tolerance);
              if (i === 0) ctx.moveTo(toX(u), y);
              else ctx.lineTo(toX(u), y);
            }
            for (let i = 50; i >= 0; i--) {
              const u = i / 50;
              ctx.lineTo(toX(u), toY(targetTempAt(prof, u) - prof.tolerance));
            }
            ctx.closePath();
            ctx.fillStyle = 'rgba(198,166,103,0.18)';
            ctx.fill();

            // Target Center Line
            ctx.beginPath();
            for (let i = 0; i <= 50; i++) {
              const u = i / 50;
              const x = toX(u);
              const y = toY(targetTempAt(prof, u));
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = '#C6A667';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Player Live Trail
            if (s.trail.length > 1) {
              ctx.lineWidth = 3;
              for (let i = 1; i < s.trail.length; i++) {
                ctx.beginPath();
                ctx.moveTo(toX(s.trail[i - 1].p), toY(s.trail[i - 1].temp));
                ctx.lineTo(toX(s.trail[i].p), toY(s.trail[i].temp));
                ctx.strokeStyle = s.trail[i].inZone ? '#34D399' : '#F87171';
                ctx.stroke();
              }
            }

            // Live Bean Probe Dot
            const curX = toX(p);
            const curY = toY(s.temp);
            ctx.beginPath();
            ctx.arc(curX, curY, 6, 0, Math.PI * 2);
            ctx.fillStyle = inZone ? '#34D399' : '#FB7185';
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }

        if (p >= 1) {
          finishRoast(acc, s.crackTriggered && inZone);
          return;
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    },
    [finishRoast, profileIdx, stopLoop]
  );

  // Keyboard support (ArrowUp / Space = Burner, ArrowDown = Airflow)
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'Space') {
        e.preventDefault();
        burnerHeldRef.current = true;
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        airHeldRef.current = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'Space') burnerHeldRef.current = false;
      else if (e.code === 'ArrowDown') airHeldRef.current = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [phase]);

  const handleClaim = async (useExtra = false) => {
    if (claiming || claimed) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(useExtra, Math.max(120, score));
      setClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#101D17] text-[#F8F5EF] border border-[#C6A667]/35 overflow-hidden relative">
      {phase === 'GAME_OVER' && accuracyPct >= 75 && <FireworksOverlay active />}

      {/* HUD */}
      <div className="px-4 py-3 bg-[#09130E] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-serif font-bold text-sm text-[#E6C987]">
            {isVi ? 'ROAR Nhịp Rang 210°C' : 'ROAR 210°C Roast Curve Pro'}
          </span>
          <span className="text-white/65">{isVi ? profile.nameVi : profile.nameEn}</span>
        </div>
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span className="text-orange-300 font-bold">{liveTemp}°C</span>
          <span className="text-emerald-400 font-bold">{accuracyPct}%</span>
          <span className="text-white/60">{progressPct}%</span>
        </div>
      </div>

      {phase === 'TITLE_MENU' ? (
        <div className="p-6 sm:p-8 text-center space-y-5 max-w-lg mx-auto">
          <Flame className="w-11 h-11 text-orange-400 mx-auto" />
          <div className="space-y-1.5">
            <h3 className="font-serif text-2xl font-bold">
              {isVi ? 'Điều Khiển Đường Cong Rang Đặc Sản' : 'Master the Specialty Roast Curve'}
            </h3>
            <p className="text-xs text-white/75 leading-relaxed">
              {isVi
                ? 'Nhấn giữ Tăng Lửa (hoặc phím Space / ↑) và Quạt Gió (↓) để giữ đường nhiệt độ hạt nằm trọn trong vùng Vàng Kim từ giai đoạn Sấy → Maillard → First Crack.'
                : 'Hold Gas Burner (Space / ↑) and Cooling Airflow (↓) to keep the bean temperature probe inside the Golden Target Band through First Crack.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {ROAST_PROFILES.map((p, idx) => (
              <button
                key={p.nameEn}
                type="button"
                onClick={() => setProfileIdx(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  profileIdx === idx ? 'bg-[#C6A667] text-[#141414]' : 'bg-white/10 hover:bg-white/15'
                }`}
              >
                {isVi ? p.nameVi : p.nameEn}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => startRoast(profileIdx)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#006936] text-white text-sm font-bold cursor-pointer"
          >
            <Play className="w-4 h-4 text-[#E6C987]" />
            <span>{isVi ? 'Đổ Hạt Vào Trống Rang' : 'Charge the Roaster Drum'}</span>
          </button>
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="rounded-xl border border-[#C6A667]/30 overflow-hidden bg-[#0D1913]">
            <canvas ref={canvasRef} width={640} height={270} className="w-full h-auto block" />
          </div>

          {phase === 'PLAYING' && (
            <div className="grid grid-cols-2 gap-3 select-none">
              <button
                type="button"
                onPointerDown={() => {
                  burnerHeldRef.current = true;
                  airHeldRef.current = false;
                }}
                onPointerUp={() => (burnerHeldRef.current = false)}
                onPointerLeave={() => (burnerHeldRef.current = false)}
                onPointerCancel={() => (burnerHeldRef.current = false)}
                className="py-4 rounded-xl bg-gradient-to-b from-orange-600 to-orange-700 active:scale-[0.98] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer touch-none"
              >
                <Flame className="w-5 h-5" />
                <span>{isVi ? 'GIỮ TĂNG LỬA (Gas ↑)' : 'HOLD GAS BURNER (↑)'}</span>
              </button>
              <button
                type="button"
                onPointerDown={() => {
                  airHeldRef.current = true;
                  burnerHeldRef.current = false;
                }}
                onPointerUp={() => (airHeldRef.current = false)}
                onPointerLeave={() => (airHeldRef.current = false)}
                onPointerCancel={() => (airHeldRef.current = false)}
                className="py-4 rounded-xl bg-gradient-to-b from-sky-700 to-sky-800 active:scale-[0.98] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer touch-none"
              >
                <Wind className="w-5 h-5" />
                <span>{isVi ? 'GIỮ QUẠT MÁT (Air ↓)' : 'HOLD AIRFLOW COOL (↓)'}</span>
              </button>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="rounded-xl bg-[#09130E] border border-[#C6A667]/40 p-4 text-center space-y-3">
              <div className="flex items-center justify-center gap-2 text-[#E6C987]">
                <Trophy className="w-5 h-5" />
                <h4 className="font-serif text-lg font-bold">
                  {isVi
                    ? `Hoàn Tất Mẻ Rang · Độ Chuẩn ${accuracyPct}%`
                    : `Batch Dropped · ${accuracyPct}% Curve Accuracy`}
                </h4>
              </div>
              <p className="text-xs text-white/75 font-mono tabular-nums">
                {isVi ? 'Điểm Nghệ Nhân:' : 'Roaster Score:'} <strong className="text-[#E6C987] text-sm">{score}</strong>
                {firstCrackHit ? ` · ${isVi ? 'Chuẩn First Crack (+85)' : 'First Crack Bonus (+85)'}` : ''}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {!claimed && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(remainingFreeToday <= 0)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A667] text-[#141414] text-xs font-bold cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    {remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà ROAR Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi 20 điểm nhận quà (${userPoints})` : 'Use 20 pts to Claim'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => rewards.length > 0 && onDemoResult(rewards[Math.floor(Math.random() * rewards.length)])}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#E6C987]" /> {isVi ? 'Thử Quà Demo' : 'Demo Prize'}
                </button>
                <button
                  type="button"
                  onClick={() => startRoast((profileIdx + 1) % ROAST_PROFILES.length)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> {isVi ? 'Rang Mẻ Tiếp Theo' : 'Next Roast Lot'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

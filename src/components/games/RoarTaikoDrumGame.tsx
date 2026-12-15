import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Music, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { ensureLoudspeakerAudioSession, registerLoudspeakerContext } from '../../lib/mobileLoudspeakerAudio';
import { FireworksOverlay } from './FireworksOverlay';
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

type Phase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type NoteKind = 'don' | 'ka' | 'mega';

interface DrumNote {
  id: number;
  kind: NoteKind;
  x: number;
  hit?: boolean;
  missed?: boolean;
}

const W = 760;
const H = 370;
const HIT_X = 148;
const LANE_Y = 188;

const TRACKS = [
  { id: 0, bpm: 118, speed: 5.4, notes: 42, nameVi: 'Tây Nguyên Groove (118 BPM)', nameEn: 'Highland Groove (118 BPM)' },
  { id: 1, bpm: 132, speed: 6.4, notes: 52, nameVi: 'Cyber Roastery Beat (132 BPM)', nameEn: 'Cyber Roastery Beat (132 BPM)' },
  { id: 2, bpm: 148, speed: 7.5, notes: 64, nameVi: 'Rồng Lửa Festival (148 BPM)', nameEn: 'Dragon Festival (148 BPM)' },
];

export const RoarTaikoDrumGame: React.FC<GameProps> = ({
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
  const audioRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [trackIdx, setTrackIdx] = useState(1);
  const trackIdxRef = useRef(1);
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const phaseRef = useRef<Phase>('TITLE_MENU');
  const [claiming, setClaiming] = useState(false);
  const [showFx, setShowFx] = useState(false);

  const [hud, setHud] = useState({
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfect: 0,
    progressPct: 0,
  });

  const ensureAudio = useCallback(() => {
    if (mutedRef.current) return null;
    ensureLoudspeakerAudioSession();
    if (!audioRef.current) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (Ctx) {
        audioRef.current = new Ctx();
        registerLoudspeakerContext(audioRef.current);
      }
    }
    if (audioRef.current && audioRef.current.state === 'suspended') {
      audioRef.current.resume().catch(() => {});
    }
    return audioRef.current;
  }, []);

  const playDrum = useCallback(
    (kind: 'don' | 'ka' | 'mega' | 'beat' | 'miss', step = 0) => {
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      if (kind === 'don' || kind === 'mega') {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(kind === 'mega' ? 195 : 165, now);
        o.frequency.exponentialRampToValueAtTime(52, now + 0.16);
        g.gain.setValueAtTime(kind === 'mega' ? 0.34 : 0.25, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.19);
      } else if (kind === 'ka') {
        // Crisp rimshot click
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(980, now);
        o.frequency.exponentialRampToValueAtTime(420, now + 0.07);
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.09);
      } else if (kind === 'beat') {
        // Pentatonic Highland synth pulse backing track
        const penta = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = step % 2 === 0 ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(penta[step % penta.length] * (step % 4 === 0 ? 0.5 : 1), now);
        g.gain.setValueAtTime(0.065, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.16);
      } else {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(140, now);
        o.frequency.exponentialRampToValueAtTime(90, now + 0.12);
        g.gain.setValueAtTime(0.1, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.14);
      }
    },
    [ensureAudio]
  );

  const stateRef = useRef({
    notes: [] as DrumNote[],
    totalNotes: 52,
    spawned: 0,
    spawnTimer: 0,
    beatStep: 0,
    beatTimer: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfect: 0,
    donFlash: 0,
    kaFlash: 0,
    t: 0,
    juice: createJuiceState(W, H, 28),
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    const processed = s.notes.filter((n) => n.hit || n.missed).length + Math.max(0, s.spawned - s.notes.length);
    setHud({
      score: Math.round(s.score),
      combo: s.combo,
      maxCombo: s.maxCombo,
      perfect: s.perfect,
      progressPct: Math.min(100, Math.round((processed / Math.max(1, s.totalNotes)) * 100)),
    });
  }, []);

  const hitPad = useCallback(
    (pad: 'don' | 'ka') => {
      if (phaseRef.current !== 'PLAYING') return;
      const s = stateRef.current;
      if (pad === 'don') s.donFlash = 10;
      else s.kaFlash = 10;

      // Find closest unhit note within hit window
      let best: DrumNote | null = null;
      let bestDist = 999;
      for (const n of s.notes) {
        if (n.hit || n.missed) continue;
        const d = Math.abs(n.x - HIT_X);
        if (d < 78 && d < bestDist) {
          bestDist = d;
          best = n;
        }
      }

      if (!best) {
        playDrum(pad);
        return;
      }

      const valid = best.kind === 'mega' || best.kind === pad;
      if (valid) {
        best.hit = true;
        const isPerfect = bestDist < 34;
        s.combo += 1;
        s.maxCombo = Math.max(s.maxCombo, s.combo);
        if (isPerfect) s.perfect += 1;
        const feverMult = s.combo >= 15 ? 2 : s.combo >= 8 ? 1.5 : 1;
        const pts = Math.round((best.kind === 'mega' ? 110 : isPerfect ? 55 : 32) * feverMult);
        s.score += pts;
        playDrum(best.kind === 'mega' ? 'mega' : pad);
        triggerBombExplosion(
          s.juice,
          HIT_X,
          LANE_Y,
          best.kind === 'mega' || s.combo % 10 === 0 ? 'mega' : 'medium',
          pad === 'don' ? '#FACC15' : '#38BDF8'
        );
        if (best.kind === 'mega' || (isPerfect && s.combo % 5 === 0)) {
          triggerLightning(s.juice, HIT_X, 30, HIT_X, H - 30, pad === 'don' ? '#FEF08A' : '#38BDF8', best.kind === 'mega');
          triggerPraise(
            s.juice,
            best.kind === 'mega' ? (isVi ? 'TRỐNG RỒNG!!' : 'DRAGON HIT!!') : isPerfect ? 'PERFECT!!' : 'GREAT!',
            HIT_X + 75,
            LANE_Y - 62,
            pad === 'don' ? 'gold' : 'lightning',
            `+${pts} · ${s.combo}x`
          );
        }
      } else {
        best.missed = true;
        s.combo = 0;
        playDrum('miss');
      }
      syncHud();
    },
    [isVi, playDrum, syncHud]
  );

  const startGame = useCallback(() => {
    ensureAudio();
    const tr = TRACKS[trackIdxRef.current] || TRACKS[1];
    const s = stateRef.current;
    s.notes = [];
    s.totalNotes = tr.notes;
    s.spawned = 0;
    s.spawnTimer = 25;
    s.beatStep = 0;
    s.beatTimer = 0;
    s.score = 0;
    s.combo = 0;
    s.maxCombo = 0;
    s.perfect = 0;
    s.donFlash = 0;
    s.kaFlash = 0;
    s.juice = createJuiceState(W, H, 28);
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
    setShowFx(false);
    syncHud();
  }, [ensureAudio, syncHud]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;
      const k = e.key.toLowerCase();
      if (k === 'f' || k === 'j' || k === ' ') {
        e.preventDefault();
        hitPad('don');
      } else if (k === 'd' || k === 'k') {
        e.preventDefault();
        hitPad('ka');
      }
    };
    window.addEventListener('keydown', onDown);
    return () => window.removeEventListener('keydown', onDown);
  }, [hitPad]);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = window.requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = stateRef.current;
      const tr = TRACKS[trackIdxRef.current] || TRACKS[1];
      s.t += 1;
      stepJuice(s.juice, W, H);
      if (s.donFlash > 0) s.donFlash -= 1;
      if (s.kaFlash > 0) s.kaFlash -= 1;

      if (phaseRef.current === 'PLAYING') {
        const framesPerBeat = Math.round((60 / tr.bpm) * 60);

        // Backing pentatonic pulse
        s.beatTimer -= 1;
        if (s.beatTimer <= 0) {
          playDrum('beat', s.beatStep);
          s.beatStep += 1;
          s.beatTimer = framesPerBeat;
        }

        // Spawn rhythm notes on beat subdivisions
        if (s.spawned < s.totalNotes) {
          s.spawnTimer -= 1;
          if (s.spawnTimer <= 0) {
            s.spawned += 1;
            const kind: NoteKind =
              s.spawned % 12 === 0 ? 'mega' : Math.random() < 0.56 ? 'don' : 'ka';
            s.notes.push({ id: s.spawned, kind, x: W + 36 });
            const subdiv = Math.random() < 0.35 ? 0.5 : 1;
            s.spawnTimer = Math.max(14, Math.round(framesPerBeat * subdiv));
          }
        }

        // Advance notes
        for (const n of s.notes) {
          n.x -= tr.speed;
          if (!n.hit && !n.missed && n.x < HIT_X - 74) {
            n.missed = true;
            s.combo = 0;
            playDrum('miss');
            syncHud();
          }
        }
        s.notes = s.notes.filter((n) => n.x > -60 && !n.hit);

        if (s.spawned >= s.totalNotes && s.notes.length === 0) {
          phaseRef.current = 'GAME_OVER';
          setPhase('GAME_OVER');
          setShowFx(s.score >= (config?.min_score_to_win || 420));
          syncHud();
          onSaveProgress?.({
            currentLevel: trackIdxRef.current + 1,
            maxLevel: Math.max(savedProgress?.max_level || 1, trackIdxRef.current + 1),
            bestScore: Math.max(savedProgress?.best_score || 0, Math.round(s.score)),
            incrementPlay: true,
          });
        }
      }

      // === RENDER CYBER TAIKO FESTIVAL STAGE ===
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);

      const fever = s.combo >= 15;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, fever ? '#1B1004' : '#05120D');
      bg.addColorStop(1, '#040907');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Sweeping concert beams
      for (let i = 0; i < 4; i++) {
        const bx = W * (0.15 + i * 0.24);
        ctx.save();
        ctx.translate(bx, 0);
        ctx.rotate(Math.sin(s.t * 0.03 + i * 1.6) * 0.4);
        const beam = ctx.createLinearGradient(0, 0, 0, H);
        beam.addColorStop(0, fever ? 'rgba(250,204,21,0.22)' : i % 2 === 0 ? 'rgba(56,189,248,0.14)' : 'rgba(52,211,153,0.14)');
        beam.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(18, 0);
        ctx.lineTo(96, H);
        ctx.lineTo(-96, H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      drawChillAtmosphere(ctx, s.juice, W, H);

      // Glowing Rhythm Track Lane
      ctx.fillStyle = 'rgba(4, 18, 12, 0.85)';
      ctx.fillRect(0, LANE_Y - 56, W, 112);
      ctx.strokeStyle = fever ? '#FACC15' : 'rgba(198,166,103,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, LANE_Y - 56);
      ctx.lineTo(W, LANE_Y - 56);
      ctx.moveTo(0, LANE_Y + 56);
      ctx.lineTo(W, LANE_Y + 56);
      ctx.stroke();

      // Target Taiko Drum Ring
      const pulse = Math.sin(s.t * 0.2) * 3;
      ctx.save();
      ctx.shadowColor = s.donFlash > 0 ? '#FACC15' : s.kaFlash > 0 ? '#38BDF8' : '#C6A667';
      ctx.shadowBlur = s.donFlash > 0 || s.kaFlash > 0 ? 28 : 12;
      ctx.strokeStyle = s.kaFlash > 0 ? '#38BDF8' : '#C6A667';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(HIT_X, LANE_Y, 38 + pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = s.donFlash > 0 ? 'rgba(250,204,21,0.55)' : 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.arc(HIT_X, LANE_Y, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Draw Incoming Notes
      for (const n of s.notes) {
        if (n.hit) continue;
        ctx.save();
        const r = n.kind === 'mega' ? 34 : 25;
        const fill = n.kind === 'mega' ? '#F97316' : n.kind === 'don' ? '#FACC15' : '#38BDF8';
        ctx.shadowColor = fill;
        ctx.shadowBlur = 18;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(n.x, LANE_Y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#09120E';
        ctx.font = n.kind === 'mega' ? '900 13px sans-serif' : '900 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.kind === 'mega' ? 'MEGA' : n.kind === 'don' ? 'DON' : 'KA', n.x, LANE_Y);
        ctx.restore();
      }

      // Fever banner
      if (fever && phaseRef.current === 'PLAYING') {
        ctx.save();
        ctx.fillStyle = '#FEF08A';
        ctx.font = '900 15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`🔥 FEVER x2 · COMBO ${s.combo} 🔥`, W / 2, 42);
        ctx.restore();
      }

      drawJuiceOverlay(ctx, s.juice, W, H);
      ctx.restore();
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [config?.min_score_to_win, onSaveProgress, playDrum, savedProgress?.best_score, savedProgress?.max_level, syncHud]);

  const minWinScore = config?.min_score_to_win || 420;

  return (
    <div className="rounded-2xl bg-[#07140F] text-[#F4F1EA] border border-[#C6A667]/30 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* Top HUD */}
      <div className="px-4 py-2.5 bg-[#040C09] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-bold text-[#C6A667]">{isVi ? 'ĐIỂM:' : 'SCORE:'} {hud.score}</span>
          <span className="text-amber-300 font-bold inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" /> COMBO {hud.combo}
          </span>
          <span className="text-emerald-400 font-bold">PERFECT {hud.perfect}</span>
          <span className="text-sky-300">{hud.progressPct}%</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              mutedRef.current = !mutedRef.current;
              setMuted(mutedRef.current);
            }}
            className="p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#C6A667]" />}
          </button>
          {phase !== 'TITLE_MENU' && (
            <>
              <button
                type="button"
                onClick={() => {
                  const next = phase === 'PLAYING' ? 'PAUSED' : 'PLAYING';
                  phaseRef.current = next;
                  setPhase(next);
                }}
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                {phase === 'PLAYING' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button type="button" onClick={startGame} className="p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Viewport */}
      <div className="relative flex justify-center bg-[#040C09] p-2 sm:p-3">
        <canvas ref={canvasRef} width={W} height={H} className="w-full max-w-[760px] aspect-[760/370] rounded-xl border border-white/10" />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#040C09]/92 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667] inline-flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5" />
              {isVi ? 'TRỐNG HỘI RHYTHM NEON · 3 NHỊP BPM · FEVER x2' : 'CYBER TAIKO RHYTHM · 3 BPM TRACKS · x2 FEVER'}
            </p>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
              {isVi ? 'ROAR Cyber Taiko · Trống Hội Tây Nguyên' : 'ROAR Cyber Taiko · Highland Rhythm'}
            </h3>
            <div className="flex flex-wrap justify-center gap-2">
              {TRACKS.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    setTrackIdx(tr.id);
                    trackIdxRef.current = tr.id;
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    trackIdx === tr.id ? 'bg-[#C6A667] text-[#111111]' : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {isVi ? tr.nameVi : tr.nameEn}
                </button>
              ))}
            </div>
            <p className="text-xs text-white/75 max-w-md">
              {isVi
                ? 'Gõ mặt trống VÀNG (DON: phím F / J / Space) hoặc vành XANH (KA: phím D / K) đúng nhịp khi nốt chạm vòng sáng!'
                : 'Strike GOLD DON (F / J / Space) or CYAN KA (D / K) right as each neon drum note hits the glowing ring!'}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-7 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 text-[#C6A667]" />
              <span>{isVi ? 'Vào Nhịp Trống Ngay' : 'Start Rhythm Stage'}</span>
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#040C09]/92 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <Trophy className={`w-12 h-12 ${hud.score >= minWinScore ? 'text-[#C6A667]' : 'text-white/40'}`} />
            <h3 className="text-2xl font-bold text-white">
              {isVi ? `Hoàn Thành Bản Nhạc · Max Combo ${hud.maxCombo}x!` : `Stage Clear · Max Combo ${hud.maxCombo}x!`}
            </h3>
            <p className="text-sm font-mono text-[#C6A667]">
              {isVi ? `Tổng điểm: ${hud.score} · ${hud.perfect} Perfect` : `Score: ${hud.score} · ${hud.perfect} Perfect`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {hud.score >= minWinScore && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={async () => {
                    if (!isSignedIn) {
                      onRequireLogin();
                      return;
                    }
                    setClaiming(true);
                    try {
                      await onPlayReal(remainingFreeToday <= 0, hud.score);
                    } finally {
                      setClaiming(false);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#C6A667] text-[#111111] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  <span>{claiming ? '...' : remainingFreeToday > 0 ? (isVi ? 'Nhận Quà Thật' : 'Claim Prize') : isVi ? `Đổi Quà (${config?.extra_play_cost_points || 20}đ)` : 'Redeem'}</span>
                </button>
              )}
              {rewards.length > 0 && !isSignedIn && (
                <button type="button" onClick={() => onDemoResult(rewards[0])} className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer">
                  {isVi ? 'Quà Demo' : 'Demo'}
                </button>
              )}
              <button type="button" onClick={startGame} className="px-5 py-2.5 rounded-xl bg-[#00552B] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer">
                <RotateCcw className="w-4 h-4" />
                <span>{isVi ? 'Chơi Lại' : 'Encore'}</span>
              </button>
            </div>
            {!isSignedIn && (
              <p className="text-[11px] text-white/55">
                {isVi ? `Điểm hiện có: ${userPoints} · Đăng nhập để nhận thưởng thật.` : 'Sign in to claim real rewards.'}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Big Tactile Drum Pads */}
      <div className="px-3 sm:px-4 py-3 bg-[#06110C] border-t border-white/10 grid grid-cols-2 gap-3">
        <button
          type="button"
          onPointerDown={() => hitPad('don')}
          className="h-14 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 active:scale-95 text-[#111111] font-black text-sm shadow-lg cursor-pointer select-none transition-transform"
        >
          🥁 DON · {isVi ? 'MẶT TRỐNG (F / J)' : 'CENTER (F / J)'}
        </button>
        <button
          type="button"
          onPointerDown={() => hitPad('ka')}
          className="h-14 rounded-xl bg-gradient-to-b from-sky-300 to-sky-500 active:scale-95 text-[#082F49] font-black text-sm shadow-lg cursor-pointer select-none transition-transform"
        >
          ⚡ KA · {isVi ? 'VÀNH TRỐNG (D / K)' : 'RIMSHOT (D / K)'}
        </button>
      </div>
    </div>
  );
};

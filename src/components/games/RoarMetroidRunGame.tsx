import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Gift,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Zap,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarMetroidRunGameProps {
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

const W = 760;
const H = 400;
const GROUND_Y = 340;

interface Platform {
  x: number;
  y: number;
  w: number;
}

interface Drone {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  isBoss?: boolean;
  dir: number;
  shootCd: number;
}

interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  friendly: boolean;
  dmg: number;
  color: string;
}

interface Powerup {
  x: number;
  y: number;
  kind: 'spread' | 'heal';
}

export const RoarMetroidRunGame: React.FC<RoarMetroidRunGameProps> = ({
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
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const phaseRef = useRef<Phase>('TITLE_MENU');
  phaseRef.current = phase;

  const [hud, setHud] = useState({
    stage: 1,
    hp: 100,
    score: 0,
    weaponTier: 1,
    bossHpPct: 0,
    victory: false,
  });
  const [claiming, setClaiming] = useState(false);
  const [showFx, setShowFx] = useState(false);

  const keysRef = useRef<Record<string, boolean>>({});
  const stateRef = useRef({
    stage: 1,
    score: 0,
    px: 80,
    py: GROUND_Y - 34,
    vx: 0,
    vy: 0,
    jumpsLeft: 2,
    facing: 1,
    hp: 100,
    invuln: 0,
    weaponTier: 1,
    fireCd: 0,
    platforms: [] as Platform[],
    enemies: [] as Drone[],
    shots: [] as Shot[],
    powerups: [] as Powerup[],
    bossSpawned: false,
    waveKills: 0,
    spawnTimer: 60,
  });

  const setupStage = useCallback((stageNum: number) => {
    const s = stateRef.current;
    s.stage = stageNum;
    s.px = 80;
    s.py = GROUND_Y - 34;
    s.vx = 0;
    s.vy = 0;
    s.shots = [];
    s.enemies = [];
    s.powerups = [];
    s.bossSpawned = false;
    s.waveKills = 0;
    s.spawnTimer = 30;
    s.platforms = [
      { x: 110, y: 258, w: 150 },
      { x: 320, y: 210, w: 160 },
      { x: 520, y: 258, w: 150 },
    ];
  }, []);

  const syncHud = useCallback((victory = false) => {
    const s = stateRef.current;
    const boss = s.enemies.find((e) => e.isBoss);
    setHud({
      stage: s.stage,
      hp: Math.max(0, Math.round(s.hp)),
      score: s.score,
      weaponTier: s.weaponTier,
      bossHpPct: boss ? Math.round((boss.hp / boss.maxHp) * 100) : 0,
      victory,
    });
  }, []);

  const startGame = useCallback(() => {
    ensureLoudspeakerAudioSession();
    gameSound.playClick();
    const s = stateRef.current;
    s.score = 0;
    s.hp = 100;
    s.weaponTier = 1;
    s.invuln = 30;
    setupStage(1);
    syncHud(false);
    setPhase('PLAYING');
  }, [setupStage, syncHud]);

  const doJump = useCallback(() => {
    const s = stateRef.current;
    if (phaseRef.current !== 'PLAYING') return;
    if (s.jumpsLeft > 0) {
      s.vy = -10.8;
      s.jumpsLeft -= 1;
      gameSound.cubeWhoosh(2);
    }
  }, []);

  const doFire = useCallback(() => {
    const s = stateRef.current;
    if (phaseRef.current !== 'PLAYING' || s.fireCd > 0) return;
    const speed = 9 * s.facing;
    if (s.weaponTier >= 2) {
      [-1.6, 0, 1.6].forEach((vy) => {
        s.shots.push({
          x: s.px + s.facing * 18,
          y: s.py + 14,
          vx: speed,
          vy,
          friendly: true,
          dmg: 14,
          color: '#F59E0B',
        });
      });
    } else {
      s.shots.push({
        x: s.px + s.facing * 18,
        y: s.py + 14,
        vx: speed,
        vy: 0,
        friendly: true,
        dmg: 16,
        color: '#C6A667',
      });
    }
    s.fireCd = 11;
    gameSound.playTick();
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;
      if (k === 'w' || k === 'arrowup' || k === ' ') {
        if (phaseRef.current === 'PLAYING') {
          e.preventDefault();
          doJump();
        }
      }
      if (k === 'j' || k === 'k') doFire();
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [doJump, doFire]);

  // Main 60fps Platformer + Boss Rush Loop
  useEffect(() => {
    let raf = 0;
    let tick = 0;

    const loop = () => {
      raf = window.requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = stateRef.current;

      if (phaseRef.current === 'PLAYING') {
        tick += 1;
        // Horizontal input
        let move = 0;
        if (keysRef.current['a'] || keysRef.current['arrowleft']) move -= 1;
        if (keysRef.current['d'] || keysRef.current['arrowright']) move += 1;
        if (move !== 0) s.facing = move;
        s.vx = move * 4.6;
        s.px = Math.max(20, Math.min(W - 20, s.px + s.vx));

        // Gravity & platforms
        const prevBottom = s.py + 34;
        s.vy = Math.min(13, s.vy + 0.52);
        s.py += s.vy;

        let landed = false;
        if (s.py + 34 >= GROUND_Y) {
          s.py = GROUND_Y - 34;
          s.vy = 0;
          landed = true;
        } else if (s.vy >= 0) {
          for (const pl of s.platforms) {
            if (s.px > pl.x - 10 && s.px < pl.x + pl.w + 10 && prevBottom <= pl.y + 4 && s.py + 34 >= pl.y) {
              s.py = pl.y - 34;
              s.vy = 0;
              landed = true;
              break;
            }
          }
        }
        if (landed) s.jumpsLeft = 2;

        if (s.invuln > 0) s.invuln -= 1;
        if (s.fireCd > 0) s.fireCd -= 1;
        if (keysRef.current['j'] || keysRef.current['k'] || tick % 14 === 0) {
          doFire();
        }

        // Spawn patrol drones until wave kills reach 6 → spawn Stage Boss!
        if (!s.bossSpawned) {
          if (s.waveKills >= 5 + s.stage) {
            s.bossSpawned = true;
            const bossHp = 180 + s.stage * 90;
            s.enemies.push({
              x: W - 90,
              y: 155,
              hp: bossHp,
              maxHp: bossHp,
              isBoss: true,
              dir: 1,
              shootCd: 45,
            });
            gameSound.chillBell();
          } else {
            s.spawnTimer -= 1;
            if (s.spawnTimer <= 0 && s.enemies.length < 4) {
              s.enemies.push({
                x: W - 25,
                y: 120 + Math.random() * 190,
                hp: 30 + s.stage * 12,
                maxHp: 30 + s.stage * 12,
                dir: -1,
                shootCd: 70,
              });
              s.spawnTimer = 85;
            }
          }
        }

        // Update Enemies
        for (const en of s.enemies) {
          if (en.isBoss) {
            en.y += en.dir * 2.1;
            if (en.y < 85 || en.y > 260) en.dir *= -1;
            en.shootCd -= 1;
            if (en.shootCd <= 0) {
              const ang = Math.atan2(s.py - en.y, s.px - en.x);
              [-0.25, 0, 0.25].forEach((off) => {
                s.shots.push({
                  x: en.x - 24,
                  y: en.y,
                  vx: Math.cos(ang + off) * 4.8,
                  vy: Math.sin(ang + off) * 4.8,
                  friendly: false,
                  dmg: 14,
                  color: '#F43F5E',
                });
              });
              en.shootCd = Math.max(36, 62 - s.stage * 8);
            }
          } else {
            en.x -= 1.8 + s.stage * 0.35;
            en.y += Math.sin(tick * 0.08 + en.x * 0.02) * 1.1;
            en.shootCd -= 1;
            if (en.shootCd <= 0) {
              s.shots.push({ x: en.x - 12, y: en.y, vx: -4.5, vy: 0, friendly: false, dmg: 10, color: '#FB7185' });
              en.shootCd = 90;
            }
            if (en.x < -30) en.x = W + 20;
          }

          if (s.invuln <= 0 && Math.hypot(en.x - s.px, en.y - (s.py + 17)) < (en.isBoss ? 36 : 22)) {
            s.hp -= 15;
            s.invuln = 36;
            gameSound.playWrong();
          }
        }

        // Update Shots
        for (let i = s.shots.length - 1; i >= 0; i--) {
          const sh = s.shots[i];
          sh.x += sh.vx;
          sh.y += sh.vy;
          if (sh.x < -20 || sh.x > W + 20 || sh.y < -20 || sh.y > H + 20) {
            s.shots.splice(i, 1);
            continue;
          }
          if (sh.friendly) {
            let hit = false;
            for (let j = s.enemies.length - 1; j >= 0; j--) {
              const en = s.enemies[j];
              const rad = en.isBoss ? 32 : 18;
              if (Math.hypot(sh.x - en.x, sh.y - en.y) < rad) {
                en.hp -= sh.dmg;
                hit = true;
                if (en.hp <= 0) {
                  const wasBoss = Boolean(en.isBoss);
                  s.score += wasBoss ? 350 : 45;
                  s.waveKills += 1;
                  if (Math.random() < 0.35) {
                    s.powerups.push({ x: en.x, y: en.y, kind: s.weaponTier < 2 ? 'spread' : 'heal' });
                  }
                  s.enemies.splice(j, 1);
                  gameSound.coinClink();
                  if (wasBoss) {
                    if (s.stage >= 3) {
                      s.score += Math.round(s.hp * 2);
                      gameSound.playWin();
                      setShowFx(true);
                      syncHud(true);
                      setPhase('GAME_OVER');
                      onSaveProgress?.({
                        currentLevel: 3,
                        maxLevel: 3,
                        bestScore: Math.max(savedProgress?.best_score || 0, s.score),
                        incrementPlay: true,
                      });
                    } else {
                      gameSound.playWin();
                      setupStage(s.stage + 1);
                    }
                  }
                }
                break;
              }
            }
            if (hit) s.shots.splice(i, 1);
          } else if (s.invuln <= 0 && Math.hypot(sh.x - s.px, sh.y - (s.py + 17)) < 18) {
            s.hp -= sh.dmg;
            s.invuln = 28;
            s.shots.splice(i, 1);
            gameSound.playWrong();
          }
        }

        // Powerups
        for (let i = s.powerups.length - 1; i >= 0; i--) {
          const p = s.powerups[i];
          p.y = Math.min(GROUND_Y - 12, p.y + 1.4);
          if (Math.hypot(p.x - s.px, p.y - (s.py + 17)) < 26) {
            if (p.kind === 'spread') s.weaponTier = 2;
            else s.hp = Math.min(100, s.hp + 28);
            gameSound.playCorrect();
            s.powerups.splice(i, 1);
          }
        }

        if (s.hp <= 0) {
          gameSound.playFail();
          syncHud(false);
          setPhase('GAME_OVER');
          onSaveProgress?.({
            currentLevel: s.stage,
            maxLevel: Math.max(savedProgress?.max_level || 1, s.stage),
            bestScore: Math.max(savedProgress?.best_score || 0, s.score),
            incrementPlay: true,
          });
        }

        if (tick % 6 === 0) syncHud();
      }

      // DRAW STAGE
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, s.stage === 3 ? '#1A0B18' : s.stage === 2 ? '#0A1C24' : '#082016');
      grad.addColorStop(1, '#050C09');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Highland Silhouette Mountains
      ctx.fillStyle = 'rgba(198,166,103,0.08)';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(150, 175);
      ctx.lineTo(310, GROUND_Y);
      ctx.lineTo(480, 150);
      ctx.lineTo(660, GROUND_Y);
      ctx.lineTo(W, 210);
      ctx.lineTo(W, GROUND_Y);
      ctx.fill();

      // Ground
      ctx.fillStyle = '#132A1F';
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = '#C6A667';
      ctx.fillRect(0, GROUND_Y, W, 3);

      // Platforms
      for (const pl of s.platforms) {
        ctx.fillStyle = '#1C3B2B';
        ctx.fillRect(pl.x, pl.y, pl.w, 12);
        ctx.fillStyle = '#C6A667';
        ctx.fillRect(pl.x, pl.y, pl.w, 3);
      }

      // Powerups
      for (const p of s.powerups) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = p.kind === 'spread' ? '#F59E0B' : '#10B981';
        ctx.fill();
        ctx.fillStyle = '#111111';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.kind === 'spread' ? '3X' : '+', p.x, p.y + 4);
      }

      // Enemies
      for (const en of s.enemies) {
        const rad = en.isBoss ? 30 : 16;
        ctx.beginPath();
        ctx.arc(en.x, en.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = en.isBoss ? '#991B1B' : '#B45309';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = en.isBoss ? '#F59E0B' : '#F4F1EA';
        ctx.stroke();

        // HP bar
        const bw = rad * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(en.x - bw / 2, en.y - rad - 10, bw, 5);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(en.x - bw / 2, en.y - rad - 10, bw * Math.max(0, en.hp / en.maxHp), 5);
      }

      // Player Runner
      ctx.save();
      ctx.globalAlpha = s.invuln > 0 && s.invuln % 6 < 3 ? 0.45 : 1;
      ctx.fillStyle = '#00552B';
      ctx.fillRect(s.px - 12, s.py, 24, 34);
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(s.px - 12, s.py, 24, 34);
      // Visor
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(s.facing > 0 ? s.px + 2 : s.px - 10, s.py + 7, 8, 5);
      ctx.restore();

      // Shots
      for (const sh of s.shots) {
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, sh.friendly ? 5 : 6, 0, Math.PI * 2);
        ctx.fillStyle = sh.color;
        ctx.fill();
      }
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [doFire, onSaveProgress, savedProgress?.best_score, savedProgress?.max_level, setupStage, syncHud]);

  const minWinScore = config?.min_score_to_win || 320;

  return (
    <div className="rounded-2xl bg-[#09140F] text-[#F4F1EA] border border-[#C6A667]/25 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* Top HUD */}
      <div className="px-4 py-3 bg-[#050C09] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-bold text-[#C6A667]">{isVi ? `MÀN ${hud.stage}/3` : `STAGE ${hud.stage}/3`}</span>
          <span className="text-rose-400 font-bold inline-flex items-center gap-1">
            <Heart className="w-3.5 h-3.5" /> {hud.hp}/100
          </span>
          <span className="text-amber-300 font-bold">
            {hud.weaponTier >= 2 ? '3X SPREAD' : 'BLASTER Lv.1'}
          </span>
          {hud.bossHpPct > 0 && (
            <span className="text-rose-300 font-bold">BOSS {hud.bossHpPct}%</span>
          )}
          <span className="text-emerald-400 font-bold">
            {isVi ? 'Điểm:' : 'Score:'} {hud.score}
          </span>
        </div>

        {phase !== 'TITLE_MENU' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPhase((p) => (p === 'PLAYING' ? 'PAUSED' : p === 'PAUSED' ? 'PLAYING' : p))}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {phase === 'PLAYING' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={startGame}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Canvas Viewport */}
      <div className="relative flex justify-center bg-[#050C09] p-2 sm:p-4">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="w-full max-w-[760px] aspect-[760/400] rounded-xl border border-white/10"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#050C09]/90 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <p className="text-xs font-mono text-[#C6A667]">
              {isVi ? 'ACTION PLATFORMER 60FPS · 3 MÀN ĐẤU BOSS · SÚNG 3 TIA' : '60FPS ACTION PLATFORMER · 3 BOSS STAGES · 3X SPREAD'}
            </p>
            <h3 className="text-2xl sm:text-3xl font-bold text-white">
              {isVi ? 'ROAR Cyber Express · Hành Động Đấu Boss' : 'ROAR Cyber Express · Boss Rush Platformer'}
            </h3>
            <p className="text-xs sm:text-sm text-white/75 max-w-lg">
              {isVi
                ? 'Di chuyển A/D hoặc Trái/Phải, Nhảy kép (W / Space), tự động bắn pháo Espresso, nhặt viên 3X nâng pháo tỏa 3 tia và hạ gục 3 Boss cơ khí trên đỉnh Cao Nguyên!'
                : 'Run with A/D or Arrows, Double-Jump with W/Space, auto-fire Espresso Blaster, grab 3X Spread power-ups, and conquer 3 mechanical Highland Bosses!'}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-7 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 text-[#C6A667]" />
              <span>{isVi ? 'Xuất Phát Ngay' : 'Launch Mission'}</span>
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#050C09]/92 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <Trophy className={`w-12 h-12 ${hud.victory ? 'text-[#C6A667]' : 'text-white/40'}`} />
            <h3 className="text-2xl font-bold text-white">
              {hud.victory ? (isVi ? 'Phá Đảo Toàn Bộ 3 Boss!' : 'All 3 Bosses Defeated!') : isVi ? `Dừng bước tại Màn ${hud.stage}` : `Stopped at Stage ${hud.stage}`}
            </h3>
            <p className="text-sm font-mono text-[#C6A667]">{isVi ? `Tổng điểm: ${hud.score}` : `Score: ${hud.score}`}</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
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
                <button
                  type="button"
                  onClick={() => onDemoResult(rewards[0])}
                  className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
                >
                  {isVi ? 'Quà Demo' : 'Demo'}
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="px-5 py-2.5 rounded-xl bg-[#00552B] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isVi ? 'Chơi Lại' : 'Play Again'}</span>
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

      {/* Touch / Arcade Controls */}
      <div className="px-4 py-3 bg-[#07110C] border-t border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => {
              keysRef.current['arrowleft'] = true;
            }}
            onPointerUp={() => {
              keysRef.current['arrowleft'] = false;
            }}
            onPointerLeave={() => {
              keysRef.current['arrowleft'] = false;
            }}
            className="w-12 h-11 rounded-lg bg-white/10 active:bg-[#C6A667] active:text-[#111111] font-bold text-base cursor-pointer select-none"
          >
            ←
          </button>
          <button
            type="button"
            onPointerDown={() => {
              keysRef.current['arrowright'] = true;
            }}
            onPointerUp={() => {
              keysRef.current['arrowright'] = false;
            }}
            onPointerLeave={() => {
              keysRef.current['arrowright'] = false;
            }}
            className="w-12 h-11 rounded-lg bg-white/10 active:bg-[#C6A667] active:text-[#111111] font-bold text-base cursor-pointer select-none"
          >
            →
          </button>
        </div>

        <button
          type="button"
          onClick={doJump}
          className="px-6 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-extrabold cursor-pointer select-none"
        >
          {isVi ? 'NHẢY KÉP (W / Space)' : 'DOUBLE JUMP (Space)'}
        </button>
      </div>
    </div>
  );
};

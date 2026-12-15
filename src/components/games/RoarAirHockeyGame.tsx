import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Play, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarAirHockeyGameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; stateJson?: any }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

type AiTier = 'chill' | 'pro' | 'master';

const TABLE_W = 360;
const TABLE_H = 540;
const GOAL_W = 136;
const GOAL_LEFT = (TABLE_W - GOAL_W) / 2;
const GOAL_RIGHT = GOAL_LEFT + GOAL_W;
const PUCK_R = 15;
const MALLET_R = 25;
const WIN_GOALS = 5;

const AI_SETTINGS: Record<AiTier, { speed: number; attack: number; bonus: number; labelVi: string; labelEn: string }> = {
  chill: { speed: 245, attack: 0.72, bonus: 320, labelVi: 'Chill', labelEn: 'Chill' },
  pro: { speed: 345, attack: 0.9, bonus: 480, labelVi: 'Pro', labelEn: 'Pro' },
  master: { speed: 440, attack: 1.04, bonus: 680, labelVi: 'Cao Thủ', labelEn: 'Master' },
};

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

interface TrailDot {
  x: number;
  y: number;
  alpha: number;
}

export const RoarAirHockeyGame: React.FC<RoarAirHockeyGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 300);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tier, setTier] = useState<AiTier>('pro');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [playerGoals, setPlayerGoals] = useState(0);
  const [aiGoals, setAiGoals] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [winsCount, setWinsCount] = useState(Number(savedProgress?.max_level || 0));
  const [goalBanner, setGoalBanner] = useState<string>('');
  const [showFireworks, setShowFireworks] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimedResult, setClaimedResult] = useState<{ won: boolean; text: string } | null>(null);

  const stateRef = useRef({
    running: false,
    tier: 'pro' as AiTier,
    puck: { x: TABLE_W / 2, y: TABLE_H / 2, vx: 0, vy: 0 },
    player: { x: TABLE_W / 2, y: TABLE_H - 76, vx: 0, vy: 0, targetX: TABLE_W / 2, targetY: TABLE_H - 76 },
    ai: { x: TABLE_W / 2, y: 76, vx: 0, vy: 0 },
    pGoals: 0,
    aGoals: 0,
    smashCount: 0,
    pauseTimer: 0,
    shake: 0,
    sparks: [] as Spark[],
    trail: [] as TrailDot[],
    stuckTimer: 0,
  });

  const spawnSparks = (x: number, y: number, color: string, count = 14) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 190;
      s.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.25,
        color,
        size: 2 + Math.random() * 2.5,
      });
    }
  };

  const resetPuck = (serveToPlayer: boolean) => {
    const s = stateRef.current;
    s.puck.x = TABLE_W / 2 + (Math.random() - 0.5) * 28;
    s.puck.y = serveToPlayer ? TABLE_H * 0.57 : TABLE_H * 0.43;
    s.puck.vx = (Math.random() - 0.5) * 90;
    s.puck.vy = serveToPlayer ? 150 : -150;
    s.player.x = TABLE_W / 2;
    s.player.y = TABLE_H - 76;
    s.player.targetX = TABLE_W / 2;
    s.player.targetY = TABLE_H - 76;
    s.ai.x = TABLE_W / 2;
    s.ai.y = 76;
    s.trail = [];
    s.pauseTimer = 0.72;
  };

  const startMatch = useCallback(
    (nextTier: AiTier = tier) => {
      setTier(nextTier);
      const s = stateRef.current;
      s.tier = nextTier;
      s.pGoals = 0;
      s.aGoals = 0;
      s.smashCount = 0;
      s.sparks = [];
      s.trail = [];
      s.shake = 0;
      s.stuckTimer = 0;
      resetPuck(true);
      s.pauseTimer = 0.35;
      s.running = true;

      setPlayerGoals(0);
      setAiGoals(0);
      setFinalScore(0);
      setGoalBanner('');
      setShowFireworks(false);
      setClaimedResult(null);
      setPhase('playing');
      gameSound.playClick();
    },
    [tier]
  );

  const finishMatch = useCallback(
    (pGoals: number, aGoals: number, smashes: number, matchTier: AiTier) => {
      const won = pGoals > aGoals;
      const tierCfg = AI_SETTINGS[matchTier];
      const computed = won
        ? tierCfg.bonus + pGoals * 45 + Math.max(0, pGoals - aGoals) * 40 + Math.min(120, smashes * 12)
        : pGoals * 55 + Math.min(80, smashes * 8);

      setFinalScore(computed);
      setPhase('ended');
      const nextBest = Math.max(bestScore, computed);
      const nextWins = won ? winsCount + 1 : winsCount;
      setBestScore(nextBest);
      if (won) {
        setWinsCount(nextWins);
        setShowFireworks(true);
        gameSound.victoryFanfare();
      } else {
        gameSound.gameOver();
      }
      onSaveProgress?.({
        currentLevel: nextWins,
        maxLevel: nextWins,
        bestScore: nextBest,
        stateJson: { tier: matchTier, pGoals, aGoals, score: computed },
      });
    },
    [bestScore, onSaveProgress, winsCount]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = TABLE_W * dpr;
    canvas.height = TABLE_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;
    let lastTs = performance.now();

    const collideMallet = (mallet: { x: number; y: number; vx: number; vy: number }, isPlayer: boolean) => {
      const s = stateRef.current;
      const dx = s.puck.x - mallet.x;
      const dy = s.puck.y - mallet.y;
      const dist = Math.hypot(dx, dy);
      const minDist = PUCK_R + MALLET_R;
      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        // Separate overlap
        s.puck.x = mallet.x + nx * (minDist + 1);
        s.puck.y = mallet.y + ny * (minDist + 1);

        const relVx = s.puck.vx - mallet.vx;
        const relVy = s.puck.vy - mallet.vy;
        const impact = relVx * nx + relVy * ny;

        if (impact < 0) {
          const restitution = 0.94;
          s.puck.vx -= (1 + restitution) * impact * nx;
          s.puck.vy -= (1 + restitution) * impact * ny;
        }
        // Add snappy strike boost from mallet velocity
        s.puck.vx += mallet.vx * 0.42 + nx * 85;
        s.puck.vy += mallet.vy * 0.42 + ny * 85;

        const speed = Math.hypot(s.puck.vx, s.puck.vy);
        const maxSpeed = 760;
        if (speed > maxSpeed) {
          s.puck.vx = (s.puck.vx / speed) * maxSpeed;
          s.puck.vy = (s.puck.vy / speed) * maxSpeed;
        }
        if (speed < 190) {
          s.puck.vx = nx * 240;
          s.puck.vy = ny * 240;
        }

        if (isPlayer && speed > 440) {
          s.smashCount += 1;
          s.shake = 5;
          spawnSparks(s.puck.x, s.puck.y, '#FDE047', 16);
          gameSound.catchGolden();
        } else {
          s.shake = Math.max(s.shake, 2.5);
          spawnSparks(s.puck.x, s.puck.y, isPlayer ? '#34D399' : '#FB7185', 10);
          gameSound.blockSnap();
        }
      }
    };

    const drawTable = () => {
      const s = stateRef.current;
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // Base surface
      const bg = ctx.createLinearGradient(0, 0, 0, TABLE_H);
      bg.addColorStop(0, '#072219');
      bg.addColorStop(0.5, '#0B3023');
      bg.addColorStop(1, '#072219');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);

      // Subtle vertical ice sheen stripes
      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      ctx.fillRect(TABLE_W * 0.14, 0, 32, TABLE_H);
      ctx.fillRect(TABLE_W * 0.72, 0, 22, TABLE_H);

      // Outer border frame
      ctx.strokeStyle = 'rgba(198,166,103,0.7)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, TABLE_W - 6, TABLE_H - 6);

      // Center line & center ROAR circle
      ctx.strokeStyle = 'rgba(198,166,103,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, TABLE_H / 2);
      ctx.lineTo(TABLE_W - 10, TABLE_H / 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(TABLE_W / 2, TABLE_H / 2, 54, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(198,166,103,0.12)';
      ctx.beginPath();
      ctx.arc(TABLE_W / 2, TABLE_H / 2, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(230,201,135,0.38)';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ROAR', TABLE_W / 2, TABLE_H / 2);

      // Goal creases
      ctx.strokeStyle = 'rgba(251,113,133,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(TABLE_W / 2, 0, GOAL_W * 0.56, 0, Math.PI);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(52,211,153,0.45)';
      ctx.beginPath();
      ctx.arc(TABLE_W / 2, TABLE_H, GOAL_W * 0.56, Math.PI, Math.PI * 2);
      ctx.stroke();

      // Goal slots (top AI goal & bottom Player goal)
      ctx.fillStyle = '#030C08';
      ctx.fillRect(GOAL_LEFT, 0, GOAL_W, 10);
      ctx.fillRect(GOAL_LEFT, TABLE_H - 10, GOAL_W, 10);

      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(GOAL_LEFT, 4);
      ctx.lineTo(GOAL_RIGHT, 4);
      ctx.stroke();

      ctx.strokeStyle = '#34D399';
      ctx.beginPath();
      ctx.moveTo(GOAL_LEFT, TABLE_H - 4);
      ctx.lineTo(GOAL_RIGHT, TABLE_H - 4);
      ctx.stroke();

      // Puck motion trail
      for (const dot of s.trail) {
        ctx.fillStyle = `rgba(253, 224, 71, ${dot.alpha * 0.35})`;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, PUCK_R * (0.45 + dot.alpha * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw mallets
      const drawMallet = (x: number, y: number, primary: string, rim: string, glow: string) => {
        ctx.save();
        ctx.shadowColor = glow;
        ctx.shadowBlur = 16;
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.arc(x, y, MALLET_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = rim;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(x, y, MALLET_R - 2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.arc(x, y, MALLET_R * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      drawMallet(s.ai.x, s.ai.y, '#9F1239', '#FDA4AF', 'rgba(251,113,133,0.65)');
      drawMallet(s.player.x, s.player.y, '#047857', '#A7F3D0', 'rgba(52,211,153,0.7)');

      // Draw Puck (Golden Espresso Disc)
      ctx.save();
      ctx.shadowColor = 'rgba(250, 204, 21, 0.85)';
      ctx.shadowBlur = 14;
      const puckGrad = ctx.createRadialGradient(
        s.puck.x - 4,
        s.puck.y - 4,
        2,
        s.puck.x,
        s.puck.y,
        PUCK_R
      );
      puckGrad.addColorStop(0, '#FEF08A');
      puckGrad.addColorStop(0.6, '#EAB308');
      puckGrad.addColorStop(1, '#92400E');
      ctx.fillStyle = puckGrad;
      ctx.beginPath();
      ctx.arc(s.puck.x, s.puck.y, PUCK_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Impact sparks
      for (const sp of s.sparks) {
        ctx.globalAlpha = Math.max(0, Math.min(1, sp.life * 1.8));
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - lastTs) / 1000);
      lastTs = now;
      const s = stateRef.current;

      // Update particles & shake even during pause
      s.shake = Math.max(0, s.shake - dt * 18);
      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.life -= dt;
        if (sp.life <= 0) s.sparks.splice(i, 1);
      }

      if (s.running) {
        if (s.pauseTimer > 0) {
          s.pauseTimer = Math.max(0, s.pauseTimer - dt);
        } else {
          // Player mallet tracks target smoothly with velocity tracking
          const prevPx = s.player.x;
          const prevPy = s.player.y;
          const lerp = Math.min(1, dt * 28);
          s.player.x += (s.player.targetX - s.player.x) * lerp;
          s.player.y += (s.player.targetY - s.player.y) * lerp;
          s.player.x = Math.max(MALLET_R + 6, Math.min(TABLE_W - MALLET_R - 6, s.player.x));
          s.player.y = Math.max(TABLE_H / 2 + MALLET_R + 4, Math.min(TABLE_H - MALLET_R - 10, s.player.y));
          s.player.vx = (s.player.x - prevPx) / Math.max(dt, 0.008);
          s.player.vy = (s.player.y - prevPy) / Math.max(dt, 0.008);

          // AI mallet brain
          const aiCfg = AI_SETTINGS[s.tier];
          const prevAx = s.ai.x;
          const prevAy = s.ai.y;
          let aiTargetX = TABLE_W / 2;
          let aiTargetY = 74;

          if (s.puck.y < TABLE_H * 0.56) {
            aiTargetX = s.puck.x + s.puck.vx * 0.08 * aiCfg.attack;
            aiTargetY = Math.min(TABLE_H / 2 - MALLET_R - 6, Math.max(46, s.puck.y - 12));
            if (s.puck.y < s.ai.y - 4) {
              // Retreat around puck to avoid own-goal
              aiTargetY = Math.max(38, s.puck.y - 36);
              aiTargetX = s.puck.x < TABLE_W / 2 ? s.puck.x + 42 : s.puck.x - 42;
            }
          } else {
            // Defend goal center tracking puck X
            aiTargetX = TABLE_W / 2 + (s.puck.x - TABLE_W / 2) * 0.58;
            aiTargetY = 66;
          }

          aiTargetX = Math.max(MALLET_R + 8, Math.min(TABLE_W - MALLET_R - 8, aiTargetX));
          aiTargetY = Math.max(MALLET_R + 10, Math.min(TABLE_H / 2 - MALLET_R - 4, aiTargetY));
          const adx = aiTargetX - s.ai.x;
          const ady = aiTargetY - s.ai.y;
          const adist = Math.hypot(adx, ady);
          const maxStep = aiCfg.speed * dt;
          if (adist > 1) {
            const step = Math.min(adist, maxStep);
            s.ai.x += (adx / adist) * step;
            s.ai.y += (ady / adist) * step;
          }
          s.ai.vx = (s.ai.x - prevAx) / Math.max(dt, 0.008);
          s.ai.vy = (s.ai.y - prevAy) / Math.max(dt, 0.008);

          // Move puck with subtle air-table friction
          s.puck.x += s.puck.vx * dt;
          s.puck.y += s.puck.vy * dt;
          const drag = Math.pow(0.992, dt * 60);
          s.puck.vx *= drag;
          s.puck.vy *= drag;

          // Prevent dead-corner stall
          const puckSpd = Math.hypot(s.puck.vx, s.puck.vy);
          if (puckSpd < 45 && (s.puck.y < TABLE_H * 0.45 || s.puck.x < 34 || s.puck.x > TABLE_W - 34)) {
            s.stuckTimer += dt;
            if (s.stuckTimer > 1.2) {
              s.puck.vx += (TABLE_W / 2 - s.puck.x) * 2.2;
              s.puck.vy += (TABLE_H / 2 - s.puck.y) * 2.2;
              s.stuckTimer = 0;
            }
          } else {
            s.stuckTimer = 0;
          }

          // Side rail bounces
          if (s.puck.x < PUCK_R + 6) {
            s.puck.x = PUCK_R + 6;
            s.puck.vx = Math.abs(s.puck.vx) * 0.92;
            spawnSparks(s.puck.x, s.puck.y, '#C6A667', 6);
            gameSound.tick();
          } else if (s.puck.x > TABLE_W - PUCK_R - 6) {
            s.puck.x = TABLE_W - PUCK_R - 6;
            s.puck.vx = -Math.abs(s.puck.vx) * 0.92;
            spawnSparks(s.puck.x, s.puck.y, '#C6A667', 6);
            gameSound.tick();
          }

          const inGoalMouth = s.puck.x > GOAL_LEFT + PUCK_R * 0.4 && s.puck.x < GOAL_RIGHT - PUCK_R * 0.4;

          // Top wall / AI Goal
          if (s.puck.y < PUCK_R + 6) {
            if (inGoalMouth) {
              if (s.puck.y < -PUCK_R * 0.5) {
                s.pGoals += 1;
                setPlayerGoals(s.pGoals);
                s.shake = 10;
                spawnSparks(s.puck.x, 12, '#34D399', 26);
                gameSound.playCorrect();
                setGoalBanner(isVi ? 'VÀO RỒI! +1 BÀN' : 'GOAL! +1');
                window.setTimeout(() => setGoalBanner(''), 900);
                if (s.pGoals >= WIN_GOALS) {
                  s.running = false;
                  finishMatch(s.pGoals, s.aGoals, s.smashCount, s.tier);
                } else {
                  resetPuck(false);
                }
              }
            } else {
              s.puck.y = PUCK_R + 6;
              s.puck.vy = Math.abs(s.puck.vy) * 0.92;
              spawnSparks(s.puck.x, s.puck.y, '#C6A667', 6);
              gameSound.tick();
            }
          }

          // Bottom wall / Player Goal
          if (s.puck.y > TABLE_H - PUCK_R - 6) {
            if (inGoalMouth) {
              if (s.puck.y > TABLE_H + PUCK_R * 0.5) {
                s.aGoals += 1;
                setAiGoals(s.aGoals);
                s.shake = 10;
                spawnSparks(s.puck.x, TABLE_H - 12, '#FB7185', 24);
                gameSound.playWrong();
                setGoalBanner(isVi ? 'AI GHI BÀN!' : 'AI SCORED!');
                window.setTimeout(() => setGoalBanner(''), 900);
                if (s.aGoals >= WIN_GOALS) {
                  s.running = false;
                  finishMatch(s.pGoals, s.aGoals, s.smashCount, s.tier);
                } else {
                  resetPuck(true);
                }
              }
            } else {
              s.puck.y = TABLE_H - PUCK_R - 6;
              s.puck.vy = -Math.abs(s.puck.vy) * 0.92;
              spawnSparks(s.puck.x, s.puck.y, '#C6A667', 6);
              gameSound.tick();
            }
          }

          // Mallet collisions
          collideMallet(s.player, true);
          collideMallet(s.ai, false);

          // Puck trail update
          s.trail.push({ x: s.puck.x, y: s.puck.y, alpha: 0.9 });
          if (s.trail.length > 12) s.trail.shift();
          for (const dot of s.trail) dot.alpha *= 0.84;
        }
      }

      drawTable();
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [finishMatch, isVi]);

  const updatePointerPos = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * TABLE_W;
    const y = ((clientY - rect.top) / rect.height) * TABLE_H;
    stateRef.current.player.targetX = Math.max(MALLET_R + 6, Math.min(TABLE_W - MALLET_R - 6, x));
    stateRef.current.player.targetY = Math.max(TABLE_H / 2 + MALLET_R + 4, Math.min(TABLE_H - MALLET_R - 10, y));
  };

  const handleClaimReward = async () => {
    if (claiming) return;
    if (!isSignedIn) {
      if (rewards.length > 0 && finalScore >= minScoreToWin) {
        onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
      } else {
        onRequireLogin();
      }
      return;
    }
    const useExtra = remainingFreeToday <= 0;
    if (useExtra && userPoints < extraCost) {
      setClaimedResult({
        won: false,
        text: isVi
          ? `Bạn cần ${extraCost} điểm ROAR để đổi thêm lượt nhận quà.`
          : `You need ${extraCost} ROAR points for an extra reward claim.`,
      });
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, finalScore);
      if (res?.won) {
        setClaimedResult({
          won: true,
          text: isVi
            ? `Nhận thưởng thành công: ${res.reward?.label_vi || 'Quà ROAR'}!`
            : `Claimed: ${res.reward?.label_en || 'ROAR Reward'}!`,
        });
      } else {
        setClaimedResult({
          won: false,
          text: isVi
            ? `Cần thắng trận (≥ ${minScoreToWin} điểm) để mở khóa quà.`
            : `Win the match (${minScoreToWin}+ pts) to unlock rewards.`,
        });
      }
    } finally {
      setClaiming(false);
    }
  };

  const playerWon = playerGoals > aiGoals;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#C6A667]/30 bg-gradient-to-b from-[#092118] via-[#061811] to-[#04100B] p-4 sm:p-6 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
            {isVi ? 'ARCADE THỂ THAO · FIRST TO 5 GOALS' : 'NEON ARCADE · FIRST TO 5 GOALS'}
          </div>
          <h3 className="mt-0.5 text-lg sm:text-xl font-black tracking-tight text-white">
            {isVi ? 'ROAR Khúc Côn Cầu Bàn Neon' : 'ROAR Neon Air Hockey'}
          </h3>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl bg-white/5 p-1 border border-white/10">
          {(Object.keys(AI_SETTINGS) as AiTier[]).map((tKey) => (
            <button
              key={tKey}
              type="button"
              onClick={() => startMatch(tKey)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                tier === tKey
                  ? 'bg-[#C6A667] text-[#061811] shadow'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              {isVi ? AI_SETTINGS[tKey].labelVi : AI_SETTINGS[tKey].labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Live Scoreboard */}
      <div className="mt-3.5 grid grid-cols-3 items-center gap-2 text-center">
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/25 px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-rose-200">
            {isVi ? 'AI ĐỐI THỦ' : 'AI RIVAL'}
          </div>
          <div className="text-2xl font-black tabular-nums text-rose-300">{aiGoals}</div>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 px-2 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#E6C987]">
            {isVi ? 'CHẠM 5 THẮNG' : 'RACE TO 5'}
          </div>
          <div className="mt-0.5 text-xs font-extrabold text-white/80">
            {isVi ? `Kỷ lục: ${bestScore}` : `Best: ${bestScore}`}
          </div>
        </div>
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/25 px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
            {isVi ? 'BẠN (ROAR)' : 'YOU (ROAR)'}
          </div>
          <div className="text-2xl font-black tabular-nums text-emerald-300">{playerGoals}</div>
        </div>
      </div>

      {/* Interactive Rink Canvas */}
      <div className="relative mt-4 flex justify-center">
        <div className="relative w-full max-w-[360px] aspect-[2/3] rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.65)] ring-1 ring-[#C6A667]/40">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updatePointerPos(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pointerType === 'touch' || phase === 'playing') {
                updatePointerPos(e.clientX, e.clientY);
              }
            }}
            className="h-full w-full block touch-none select-none cursor-none"
          />

          {/* Goal Flash Banner */}
          {goalBanner && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center">
              <div className="rounded-2xl bg-[#04100B]/90 border border-[#E6C987]/60 px-5 py-2 text-base font-black tracking-wide text-[#FDE047] shadow-2xl">
                {goalBanner}
              </div>
            </div>
          )}

          {/* Ready Overlay */}
          {phase === 'ready' && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#04100B]/80 backdrop-blur-sm p-5">
              <div className="text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                  <Zap className="w-7 h-7" />
                </div>
                <h4 className="text-lg font-black text-white">
                  {isVi ? 'Sẵn Sàng Bứt Tốc!' : 'Ready for Kickoff!'}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                  {isVi
                    ? 'Di chuột hoặc kéo ngón tay trực tiếp trên bàn để điều khiển tay đập xanh lá. Vung nhanh để tung cú đập Power Smash!'
                    : 'Drag directly with your finger or mouse to control the emerald mallet. Flick fast to unleash Power Smashes!'}
                </p>
                <button
                  type="button"
                  onClick={() => startMatch(tier)}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#C6A667] px-5 py-2.5 text-sm font-black text-[#061811] shadow-lg hover:bg-[#D8B978] transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {isVi ? 'Thi đấu ngay' : 'Start Match'}
                </button>
              </div>
            </div>
          )}

          {/* Match Ended Overlay */}
          {phase === 'ended' && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#04100B]/86 backdrop-blur-sm p-4">
              <div className="w-full max-w-[290px] rounded-2xl border border-[#C6A667]/40 bg-[#092118] p-5 text-center shadow-2xl">
                <div
                  className={`mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl ${
                    playerWon ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {playerWon ? <Trophy className="w-6 h-6" /> : <Flame className="w-6 h-6" />}
                </div>
                <h4 className="text-lg font-black text-white">
                  {playerWon
                    ? isVi
                      ? 'Vô Địch Bàn Đấu!'
                      : 'Table Champion!'
                    : isVi
                    ? 'AI Chiến Thắng!'
                    : 'AI Takes the Match!'}
                </h4>
                <p className="mt-1 text-xs text-white/80">
                  {isVi
                    ? `Tỉ số ${playerGoals} - ${aiGoals} · Điểm thưởng: ${finalScore}`
                    : `Final ${playerGoals} - ${aiGoals} · Score: ${finalScore}`}
                </p>

                {claimedResult && (
                  <div
                    className={`mt-3 rounded-xl px-3 py-2 text-xs font-bold ${
                      claimedResult.won ? 'bg-emerald-500/20 text-emerald-200' : 'bg-amber-500/20 text-amber-200'
                    }`}
                  >
                    {claimedResult.text}
                  </div>
                )}

                <div className="mt-4 flex flex-col gap-2">
                  {playerWon && !claimedResult?.won && (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={handleClaimReward}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#E6C987] px-4 py-2.5 text-xs font-black text-[#061811] shadow-lg hover:brightness-105 disabled:opacity-60 transition"
                    >
                      <Gift className="w-4 h-4" />
                      {claiming
                        ? isVi
                          ? 'Đang nhận quà...'
                          : 'Claiming...'
                        : remainingFreeToday > 0
                        ? isVi
                          ? `Nhận Quà ROAR (${remainingFreeToday} lượt free)`
                          : `Claim Reward (${remainingFreeToday} free)`
                        : isVi
                        ? `Đổi ${extraCost} điểm nhận quà`
                        : `Use ${extraCost} pts to claim`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startMatch(tier)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
                  >
                    <Sparkles className="w-4 h-4" />
                    {isVi ? 'Đấu lại ván mới' : 'Rematch'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Controls */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/65">
        <span>
          {isVi
            ? 'Kéo tay đập ở nửa sân dưới để chặn & đập bóng ghi 5 bàn trước.'
            : 'Control the bottom mallet to defend & score 5 goals first.'}
        </span>
        <button
          type="button"
          onClick={() => startMatch(tier)}
          className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {isVi ? 'Làm mới' : 'Reset'}
        </button>
      </div>
    </div>
  );
};

export default RoarAirHockeyGame;

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Play, RotateCcw, Shield, Sparkles, Trophy, Wind } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { stereoArcadeAudio, type BgmTrackId } from './RoarStereoArcadeAudio';
import { StereoBgmBar } from './StereoBgmBar';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarPenaltyKingGameProps {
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

type DifficultyKey = 'easy' | 'normal' | 'pro' | 'legend';

interface DiffConfig {
  key: DifficultyKey;
  labelVi: string;
  labelEn: string;
  keeperReact: number; // 0.3..0.88 chance keeper reads correctly
  keeperSpeed: number;
  windMax: number;
  scoreMult: number;
  showGuide: boolean;
}

const DIFFS: Record<DifficultyKey, DiffConfig> = {
  easy: { key: 'easy', labelVi: 'Dễ · Nhập Môn', labelEn: 'Easy', keeperReact: 0.28, keeperSpeed: 0.72, windMax: 0, scoreMult: 1.0, showGuide: true },
  normal: { key: 'normal', labelVi: 'Thường', labelEn: 'Normal', keeperReact: 0.48, keeperSpeed: 0.88, windMax: 18, scoreMult: 1.25, showGuide: true },
  pro: { key: 'pro', labelVi: 'Cao Thủ', labelEn: 'Pro', keeperReact: 0.66, keeperSpeed: 1.05, windMax: 34, scoreMult: 1.55, showGuide: false },
  legend: { key: 'legend', labelVi: 'Huyền Thoại', labelEn: 'Legend', keeperReact: 0.8, keeperSpeed: 1.22, windMax: 48, scoreMult: 1.9, showGuide: false },
};

const STAGES = [
  { stage: 1, nameVi: 'Vòng Bảng ROAR', nameEn: 'Group Stage', kicks: 5, keeperBoost: 0 },
  { stage: 2, nameVi: 'Tứ Kết Cao Nguyên', nameEn: 'Quarter Final', kicks: 5, keeperBoost: 0.08 },
  { stage: 3, nameVi: 'Bán Kết Đêm Rực Lửa', nameEn: 'Semi Final', kicks: 5, keeperBoost: 0.14 },
  { stage: 4, nameVi: 'Chung Kết Cúp Vàng', nameEn: 'Grand Final', kicks: 5, keeperBoost: 0.2 },
  { stage: 5, nameVi: 'Siêu Cúp ROAR Champions', nameEn: 'ROAR Super Cup', kicks: 5, keeperBoost: 0.25 },
];

const W = 540;
const H = 440;
const GOAL_LEFT = 102;
const GOAL_RIGHT = 438;
const GOAL_TOP = 92;
const GOAL_BOTTOM = 236;
const BALL_HOME_X = W / 2;
const BALL_HOME_Y = 382;

type TurnRole = 'shoot' | 'save';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export const RoarPenaltyKingGame: React.FC<RoarPenaltyKingGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 300);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyKey>('easy');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const [stageIdx, setStageIdx] = useState(0);
  const [turnRole, setTurnRole] = useState<TurnRole>('shoot');
  const [playerGoals, setPlayerGoals] = useState(0);
  const [cpuGoals, setCpuGoals] = useState(0);
  const [kickNum, setKickNum] = useState(1);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [wind, setWind] = useState(0);
  const [banner, setBanner] = useState('');
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('synthwave');
  const [muted, setMuted] = useState(() => stereoArcadeAudio.isMuted());
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;
  const diffRef = useRef(DIFFS[difficulty]);
  diffRef.current = DIFFS[difficulty];

  const simRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'stageclear' | 'gameover',
    stageIdx: 0,
    role: 'shoot' as TurnRole,
    playerGoals: 0,
    cpuGoals: 0,
    kicksTakenPlayer: 0,
    kicksTakenCpu: 0,
    score: 0,
    streak: 0,
    wind: 0,
    // Ball trajectory
    animating: false,
    t: 0,
    startX: BALL_HOME_X,
    startY: BALL_HOME_Y,
    targetX: W / 2,
    targetY: 160,
    curve: 0,
    ballX: BALL_HOME_X,
    ballY: BALL_HOME_Y,
    ballScale: 1,
    ballRot: 0,
    trail: [] as Array<{ x: number; y: number; s: number }>,
    // Dragging aim
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragCurX: 0,
    dragCurY: 0,
    // Keeper state
    keeperX: W / 2,
    keeperY: GOAL_BOTTOM - 22,
    keeperTargetX: W / 2,
    keeperTargetY: GOAL_BOTTOM - 22,
    keeperDiveAngle: 0,
    keeperDiveTarget: 0,
    // Opponent telegraphing (during 'save' phase)
    cpuWaitTimer: 0,
    cpuAimX: W / 2,
    cpuAimY: 165,
    playerDiveChosen: false,
    // Net & fx
    netRipple: 0,
    netHitX: W / 2,
    netHitY: 160,
    particles: [] as Particle[],
    outcomeResolved: false,
    nextTurnTimer: 0,
    lastBanner: '',
  });

  const rollWind = useCallback(() => {
    const maxW = diffRef.current.windMax;
    if (maxW <= 0) return 0;
    return Math.round((Math.random() * 2 - 1) * maxW);
  }, []);

  const resetShotVisuals = useCallback((nextRole: TurnRole) => {
    const s = simRef.current;
    s.role = nextRole;
    s.animating = false;
    s.t = 0;
    s.ballX = BALL_HOME_X;
    s.ballY = BALL_HOME_Y;
    s.ballScale = 1;
    s.trail = [];
    s.keeperX = W / 2;
    s.keeperY = GOAL_BOTTOM - 24;
    s.keeperTargetX = W / 2;
    s.keeperTargetY = GOAL_BOTTOM - 24;
    s.keeperDiveAngle = 0;
    s.keeperDiveTarget = 0;
    s.outcomeResolved = false;
    s.playerDiveChosen = false;
    s.wind = rollWind();
    setWind(s.wind);
    setTurnRole(nextRole);

    if (nextRole === 'save') {
      s.cpuWaitTimer = 1.65;
      s.cpuAimX = GOAL_LEFT + 34 + Math.random() * (GOAL_RIGHT - GOAL_LEFT - 68);
      s.cpuAimY = GOAL_TOP + 22 + Math.random() * (GOAL_BOTTOM - GOAL_TOP - 44);
    }
  }, [rollWind]);

  const startStage = useCallback(
    (idx: number, resetScore: boolean, chosenDiff?: DifficultyKey) => {
      if (chosenDiff) {
        setDifficulty(chosenDiff);
        diffRef.current = DIFFS[chosenDiff];
      }
      const s = simRef.current;
      s.phase = 'playing';
      s.stageIdx = idx;
      s.playerGoals = 0;
      s.cpuGoals = 0;
      s.kicksTakenPlayer = 0;
      s.kicksTakenCpu = 0;
      if (resetScore) {
        s.score = 0;
        s.streak = 0;
        setScore(0);
      }
      s.particles = [];
      s.nextTurnTimer = 0;
      setStageIdx(idx);
      setPlayerGoals(0);
      setCpuGoals(0);
      setKickNum(1);
      setPhase('playing');
      setBanner('');
      setClaimed(false);
      setClaimError('');
      setShowFx(false);
      resetShotVisuals('shoot');

      stereoArcadeAudio.unlock();
      stereoArcadeAudio.penaltyWhistle();
      stereoArcadeAudio.startBgm(bgmTrack);
    },
    [bgmTrack, resetShotVisuals],
  );

  const launchPlayerShot = useCallback((targetX: number, targetY: number, curve: number) => {
    const s = simRef.current;
    if (s.phase !== 'playing' || s.role !== 'shoot' || s.animating) return;

    const clampedX = Math.max(GOAL_LEFT - 32, Math.min(GOAL_RIGHT + 32, targetX));
    const clampedY = Math.max(GOAL_TOP - 28, Math.min(GOAL_BOTTOM - 8, targetY));

    s.animating = true;
    s.t = 0;
    s.startX = BALL_HOME_X;
    s.startY = BALL_HOME_Y;
    s.targetX = clampedX + s.wind * 0.7;
    s.targetY = clampedY;
    s.curve = curve;
    s.trail = [];
    s.outcomeResolved = false;

    // Decide AI goalkeeper dive based on difficulty & stage
    const stageBoost = STAGES[s.stageIdx]?.keeperBoost || 0;
    const readChance = Math.min(0.88, diffRef.current.keeperReact + stageBoost);
    const readsCorrectly = Math.random() < readChance;
    const desiredX = readsCorrectly
      ? s.targetX + (Math.random() - 0.5) * 44
      : GOAL_LEFT + 40 + Math.random() * (GOAL_RIGHT - GOAL_LEFT - 80);

    s.keeperTargetX = Math.max(GOAL_LEFT + 34, Math.min(GOAL_RIGHT - 34, desiredX));
    s.keeperTargetY = Math.max(GOAL_TOP + 34, Math.min(GOAL_BOTTOM - 22, s.targetY + 14));
    s.keeperDiveTarget = (s.keeperTargetX - W / 2) / 145;

    const pan = Math.max(-0.85, Math.min(0.85, ((s.targetX - W / 2) / (W / 2)) * 0.9));
    stereoArcadeAudio.penaltyKick(pan, 1);
  }, []);

  const launchCpuShot = useCallback(() => {
    const s = simRef.current;
    if (s.animating || s.role !== 'save') return;
    s.animating = true;
    s.t = 0;
    s.startX = BALL_HOME_X;
    s.startY = BALL_HOME_Y;
    s.targetX = s.cpuAimX;
    s.targetY = s.cpuAimY;
    s.curve = (Math.random() - 0.5) * 35;
    s.trail = [];
    s.outcomeResolved = false;
    const pan = Math.max(-0.85, Math.min(0.85, ((s.targetX - W / 2) / (W / 2)) * 0.9));
    stereoArcadeAudio.penaltyKick(pan, 0.95);
  }, []);

  const chooseKeeperDive = useCallback(
    (diveX: number, diveY: number) => {
      const s = simRef.current;
      if (s.phase !== 'playing' || s.role !== 'save' || s.playerDiveChosen) return;
      s.playerDiveChosen = true;
      s.keeperTargetX = Math.max(GOAL_LEFT + 28, Math.min(GOAL_RIGHT - 28, diveX));
      s.keeperTargetY = Math.max(GOAL_TOP + 30, Math.min(GOAL_BOTTOM - 20, diveY));
      s.keeperDiveTarget = (s.keeperTargetX - W / 2) / 140;
      if (!s.animating) launchCpuShot();
    },
    [launchCpuShot],
  );

  useEffect(() => {
    return () => {
      stereoArcadeAudio.stopBgm();
    };
  }, []);

  // Main 60fps Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const burst = (x: number, y: number, color: string, count = 22) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 210;
        s.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          life: 0.55 + Math.random() * 0.4,
          maxLife: 0.95,
          color,
          size: 2.5 + Math.random() * 4.5,
        });
      }
    };

    const advanceAfterTurn = () => {
      const s = simRef.current;
      const totalKicks = STAGES[s.stageIdx]?.kicks || 5;
      const bothEqualTurns = s.kicksTakenPlayer === s.kicksTakenCpu;

      // Early clinch or completed 5 kicks + sudden death check
      const pRem = Math.max(0, totalKicks - s.kicksTakenPlayer);
      const cRem = Math.max(0, totalKicks - s.kicksTakenCpu);
      const playerClinched =
        (s.kicksTakenPlayer <= totalKicks && s.playerGoals > s.cpuGoals + cRem) ||
        (bothEqualTurns && s.kicksTakenPlayer >= totalKicks && s.playerGoals > s.cpuGoals);
      const cpuClinched =
        (s.kicksTakenCpu <= totalKicks && s.cpuGoals > s.playerGoals + pRem) ||
        (bothEqualTurns && s.kicksTakenCpu >= totalKicks && s.cpuGoals > s.playerGoals);

      if (playerClinched) {
        const bonus = Math.round(140 * (s.stageIdx + 1) * diffRef.current.scoreMult);
        s.score += bonus;
        setScore(s.score);
        const nextBest = Math.max(bestRef.current, s.score);
        setBestScore(nextBest);
        onSaveRef.current?.({
          currentLevel: s.stageIdx + 1,
          maxLevel: Math.max(Number(savedProgress?.max_level || 1), s.stageIdx + 2),
          bestScore: nextBest,
        });
        stereoArcadeAudio.victoryFanfare();
        setShowFx(true);

        if (s.stageIdx + 1 < STAGES.length) {
          s.phase = 'stageclear';
          setPhase('stageclear');
        } else {
          s.phase = 'gameover';
          setPhase('gameover');
          stereoArcadeAudio.stopBgm();
        }
        return;
      }

      if (cpuClinched) {
        s.phase = 'gameover';
        setPhase('gameover');
        stereoArcadeAudio.stopBgm();
        const nextBest = Math.max(bestRef.current, s.score);
        setBestScore(nextBest);
        onSaveRef.current?.({
          currentLevel: s.stageIdx + 1,
          maxLevel: Math.max(Number(savedProgress?.max_level || 1), s.stageIdx + 1),
          bestScore: nextBest,
        });
        if (s.score >= minScoreToWin) {
          stereoArcadeAudio.victoryFanfare();
          setShowFx(true);
        } else {
          stereoArcadeAudio.gameOverTone();
        }
        return;
      }

      const nextRole: TurnRole = s.role === 'shoot' ? 'save' : 'shoot';
      if (nextRole === 'shoot') {
        setKickNum(s.kicksTakenPlayer + 1);
      }
      resetShotVisuals(nextRole);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - lastTs) / 1000);
      lastTs = now;

      const s = simRef.current;

      if (s.phase === 'playing') {
        if (s.nextTurnTimer > 0) {
          s.nextTurnTimer -= dt;
          if (s.nextTurnTimer <= 0) {
            setBanner('');
            advanceAfterTurn();
          }
        } else if (s.role === 'save' && !s.animating) {
          s.cpuWaitTimer -= dt;
          if (s.cpuWaitTimer <= 0) {
            launchCpuShot();
          }
        }

        if (s.animating) {
          const speed = s.role === 'shoot' ? 1.75 : 1.48;
          s.t = Math.min(1, s.t + dt * speed);
          const u = s.t;
          const arcLift = Math.sin(u * Math.PI) * 58;
          const curveBend = Math.sin(u * Math.PI) * s.curve;
          s.ballX = s.startX + (s.targetX - s.startX) * u + curveBend;
          s.ballY = s.startY + (s.targetY - s.startY) * u - arcLift;
          s.ballScale = 1 - u * 0.56;
          s.ballRot += dt * (11 + Math.abs(s.curve) * 0.12);
          s.trail.push({ x: s.ballX, y: s.ballY, s: s.ballScale });
          if (s.trail.length > 14) s.trail.shift();

          // Keeper dives toward target
          const diveRate = dt * 6.5 * (s.role === 'save' ? 1.25 : diffRef.current.keeperSpeed);
          s.keeperX += (s.keeperTargetX - s.keeperX) * Math.min(1, diveRate);
          s.keeperY += (s.keeperTargetY - s.keeperY) * Math.min(1, diveRate);
          s.keeperDiveAngle += (s.keeperDiveTarget - s.keeperDiveAngle) * Math.min(1, diveRate * 1.1);

          if (s.t >= 1 && !s.outcomeResolved) {
            s.outcomeResolved = true;
            const inGoalX = s.targetX >= GOAL_LEFT + 10 && s.targetX <= GOAL_RIGHT - 10;
            const inGoalY = s.targetY >= GOAL_TOP + 8 && s.targetY <= GOAL_BOTTOM - 4;
            const hitPost =
              !inGoalX &&
              Math.abs(s.targetX - GOAL_LEFT) < 15 ||
              Math.abs(s.targetX - GOAL_RIGHT) < 15;

            const keeperReach = s.role === 'save' ? 56 : 42;
            const distKeeper = Math.hypot(s.targetX - s.keeperX, s.targetY - s.keeperY);
            const saved = distKeeper < keeperReach;
            const pan = Math.max(-0.85, Math.min(0.85, ((s.targetX - W / 2) / (W / 2)) * 0.9));

            if (s.role === 'shoot') {
              s.kicksTakenPlayer += 1;
              if (!inGoalX || !inGoalY) {
                if (hitPost) stereoArcadeAudio.penaltyPost(pan);
                else stereoArcadeAudio.penaltySave(pan);
                s.streak = 0;
                setBanner(isVi ? 'BÓNG CHỆCH KHUNG THÀNH!' : 'WIDE OF THE POST!');
              } else if (saved) {
                stereoArcadeAudio.penaltySave(pan);
                s.streak = 0;
                burst(s.keeperX, s.keeperY, '#38BDF8', 14);
                setBanner(isVi ? 'THỦ MÔN CẢN PHÁ!' : 'KEEPER SAVE!');
              } else {
                // GOAL! Top-corner gives bonus!
                const isTopBin =
                  s.targetY < GOAL_TOP + 54 &&
                  (s.targetX < GOAL_LEFT + 82 || s.targetX > GOAL_RIGHT - 82);
                s.playerGoals += 1;
                s.streak += 1;
                setPlayerGoals(s.playerGoals);
                const pts = Math.round(((isTopBin ? 160 : 100) + s.streak * 20) * diffRef.current.scoreMult);
                s.score += pts;
                setScore(s.score);
                s.netRipple = 1;
                s.netHitX = s.targetX;
                s.netHitY = s.targetY;
                stereoArcadeAudio.penaltyGoal(pan);
                burst(s.targetX, s.targetY, '#FDE047', 26);
                setBanner(
                  isTopBin
                    ? isVi ? `SIÊU PHẨM GÓC CHỮ A! +${pts}` : `TOP CORNER SCREAMER! +${pts}`
                    : isVi ? `VÀO RỒI! +${pts} ĐIỂM` : `GOAL! +${pts} PTS`,
                );
              }
            } else {
              // Player is Goalkeeper!
              s.kicksTakenCpu += 1;
              if (saved) {
                const pts = Math.round(130 * diffRef.current.scoreMult);
                s.score += pts;
                setScore(s.score);
                stereoArcadeAudio.penaltySave(pan);
                stereoArcadeAudio.victoryFanfare();
                burst(s.keeperX, s.keeperY, '#4ADE80', 24);
                setBanner(isVi ? `CỨU THUA NGOẠN MỤC! +${pts}` : `SUPER SAVE! +${pts}`);
              } else {
                s.cpuGoals += 1;
                setCpuGoals(s.cpuGoals);
                s.netRipple = 1;
                s.netHitX = s.targetX;
                s.netHitY = s.targetY;
                stereoArcadeAudio.penaltyPost(pan);
                setBanner(isVi ? 'ĐỐI THỦ GHI BÀN!' : 'OPPONENT SCORES!');
              }
            }
            s.nextTurnTimer = 1.25;
          }
        }
      }

      if (s.netRipple > 0) s.netRipple = Math.max(0, s.netRipple - dt * 1.9);
      for (const p of s.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 380 * dt;
        p.life -= dt;
      }
      s.particles = s.particles.filter((p) => p.life > 0);

      // ===== RENDER 3D STADIUM =====
      // Night floodlit sky
      const sky = ctx.createLinearGradient(0, 0, 0, GOAL_BOTTOM);
      sky.addColorStop(0, '#04140D');
      sky.addColorStop(0.6, '#092B1B');
      sky.addColorStop(1, '#0D3B24');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, GOAL_BOTTOM);

      // Stadium floodlights
      [70, W - 70].forEach((lx) => {
        const lg = ctx.createRadialGradient(lx, 24, 4, lx, 54, 140);
        lg.addColorStop(0, 'rgba(254, 243, 199, 0.55)');
        lg.addColorStop(1, 'rgba(254, 243, 199, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(lx - 140, 0, 280, 180);
      });

      // Stadium crowd stands + shimmering fans
      ctx.fillStyle = '#061B12';
      ctx.fillRect(0, 140, W, 96);
      for (let i = 0; i < 48; i++) {
        const cx = (i * 29 + 11) % W;
        const cy = 152 + ((i * 17) % 62);
        const bob = Math.sin(now * 0.006 + i) * (s.netRipple > 0 ? 4 : 1);
        ctx.fillStyle = i % 5 === 0 ? '#C6A667' : i % 3 === 0 ? '#10B981' : '#334155';
        ctx.beginPath();
        ctx.arc(cx, cy + bob, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // LED ROAR Advertising Boards
      ctx.fillStyle = '#021A0F';
      ctx.fillRect(0, GOAL_BOTTOM - 22, W, 22);
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, GOAL_BOTTOM - 22);
      ctx.lineTo(W, GOAL_BOTTOM - 22);
      ctx.stroke();
      ctx.fillStyle = '#FDE68A';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ROAR COFFEE®  •  HIGHLANDS ARENA  •  ROAR NUTS & CACAO  •  ROAR COFFEE®', W / 2, GOAL_BOTTOM - 8);

      // Perspective Pitch Grass Stripes
      const pitch = ctx.createLinearGradient(0, GOAL_BOTTOM, 0, H);
      pitch.addColorStop(0, '#0F5132');
      pitch.addColorStop(0.5, '#146C43');
      pitch.addColorStop(1, '#0C4128');
      ctx.fillStyle = pitch;
      ctx.fillRect(0, GOAL_BOTTOM, W, H - GOAL_BOTTOM);

      for (let i = 0; i < 6; i++) {
        if (i % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.045)';
          const y0 = GOAL_BOTTOM + i * 34;
          ctx.fillRect(0, y0, W, 34);
        }
      }

      // Penalty box white perspective lines & spot
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(46, GOAL_BOTTOM);
      ctx.lineTo(14, H - 16);
      ctx.moveTo(W - 46, GOAL_BOTTOM);
      ctx.lineTo(W - 14, H - 16);
      ctx.moveTo(0, GOAL_BOTTOM);
      ctx.lineTo(W, GOAL_BOTTOM);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(BALL_HOME_X, BALL_HOME_Y + 12, 8, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3D Goal Depth + Rippling Net
      ctx.fillStyle = 'rgba(2, 14, 9, 0.45)';
      ctx.fillRect(GOAL_LEFT + 12, GOAL_TOP + 10, GOAL_RIGHT - GOAL_LEFT - 24, GOAL_BOTTOM - GOAL_TOP - 10);

      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      for (let gx = GOAL_LEFT + 14; gx < GOAL_RIGHT - 10; gx += 16) {
        const wave = s.netRipple * Math.sin((gx - s.netHitX) * 0.09 + now * 0.03) * 7;
        ctx.beginPath();
        ctx.moveTo(gx, GOAL_TOP + 4);
        ctx.quadraticCurveTo(gx + wave, (GOAL_TOP + GOAL_BOTTOM) / 2, gx, GOAL_BOTTOM);
        ctx.stroke();
      }
      for (let gy = GOAL_TOP + 12; gy < GOAL_BOTTOM; gy += 16) {
        const wave = s.netRipple * Math.sin((gy - s.netHitY) * 0.1 + now * 0.03) * 6;
        ctx.beginPath();
        ctx.moveTo(GOAL_LEFT + 4, gy);
        ctx.quadraticCurveTo(W / 2, gy + wave, GOAL_RIGHT - 4, gy);
        ctx.stroke();
      }

      // Easy/Normal Top-Corner Bonus Zones Indicator (when shooting)
      if (s.phase === 'playing' && s.role === 'shoot' && !s.animating && diffRef.current.showGuide) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.48)';
        ctx.fillStyle = 'rgba(253, 224, 71, 0.12)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        [GOAL_LEFT + 42, GOAL_RIGHT - 42].forEach((tx) => {
          ctx.beginPath();
          ctx.arc(tx, GOAL_TOP + 34, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Opponent Telegraph Target during 'save' role so player can react!
      if (s.phase === 'playing' && s.role === 'save' && !s.animating) {
        const pulse = 0.5 + Math.sin(now * 0.015) * 0.4;
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.4 + pulse * 0.5})`;
        ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(s.cpuAimX, s.cpuAimY, 24 + pulse * 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE4E6';
        ctx.font = '800 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isVi ? 'CHẠM ĐỂ BẮT!' : 'TAP TO SAVE!', s.cpuAimX, s.cpuAimY - 30);
        ctx.restore();
      }

      // Metallic White Goalposts
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(GOAL_LEFT, GOAL_BOTTOM);
      ctx.lineTo(GOAL_LEFT, GOAL_TOP);
      ctx.lineTo(GOAL_RIGHT, GOAL_TOP);
      ctx.lineTo(GOAL_RIGHT, GOAL_BOTTOM);
      ctx.stroke();

      // Animated Goalkeeper
      ctx.save();
      ctx.translate(s.keeperX, s.keeperY);
      ctx.rotate(s.keeperDiveAngle * 0.85);

      // Keeper shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 26, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Jersey torso
      ctx.fillStyle = s.role === 'save' ? '#C6A667' : '#F43F5E';
      ctx.beginPath();
      ctx.roundRect(-14, -18, 28, 32, 8);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Stretched arms & glowing gloves
      ctx.strokeStyle = s.role === 'save' ? '#FDE68A' : '#FDA4AF';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(-34, -22);
      ctx.moveTo(12, -10);
      ctx.lineTo(34, -22);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-36, -24, 7.5, 0, Math.PI * 2);
      ctx.arc(36, -24, 7.5, 0, Math.PI * 2);
      ctx.fill();

      // Head
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(0, -28, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Drag Aiming Arrow when player swipes/drags
      if (s.dragging && s.role === 'shoot' && !s.animating) {
        const dx = s.dragCurX - s.dragStartX;
        const dy = s.dragCurY - s.dragStartY;
        const aimX = BALL_HOME_X + dx * 1.45;
        const aimY = Math.min(GOAL_BOTTOM - 16, GOAL_BOTTOM - Math.max(40, -dy * 1.15));
        ctx.save();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(BALL_HOME_X, BALL_HOME_Y);
        ctx.quadraticCurveTo(BALL_HOME_X + dx * 0.4, (BALL_HOME_Y + aimY) / 2, aimX, aimY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(aimX, aimY, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ball trail
      for (let i = 0; i < s.trail.length; i++) {
        const tr = s.trail[i];
        const a = (i / s.trail.length) * 0.35;
        ctx.fillStyle = `rgba(253, 224, 71, ${a})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 17 * tr.s * (i / s.trail.length), 0, Math.PI * 2);
        ctx.fill();
      }

      // Soccer ball shadow & 3D sphere
      const ballR = 20 * s.ballScale;
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(s.ballX, s.ballY + ballR * 0.9, ballR * 0.9, ballR * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(s.ballX, s.ballY);
      ctx.rotate(s.ballRot);
      const bGrad = ctx.createRadialGradient(-ballR * 0.3, -ballR * 0.3, ballR * 0.1, 0, 0, ballR);
      bGrad.addColorStop(0, '#FFFFFF');
      bGrad.addColorStop(0.75, '#E2E8F0');
      bGrad.addColorStop(1, '#94A3B8');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(0, 0, ballR, 0, Math.PI * 2);
      ctx.fill();

      // Classic pentagon patches
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, ballR * 0.34, 0, Math.PI * 2);
      ctx.fill();
      for (let k = 0; k < 5; k++) {
        const a = (Math.PI * 2 * k) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * ballR * 0.72, Math.sin(a) * ballR * 0.72, ballR * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Particles
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Top Scoreboard Pill inside Canvas
      ctx.fillStyle = 'rgba(2, 16, 10, 0.78)';
      ctx.beginPath();
      ctx.roundRect(16, 10, W - 32, 34, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(198, 166, 103, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#FDE68A';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      const st = STAGES[s.stageIdx] || STAGES[0];
      ctx.fillText(`M${st.stage}: ${isVi ? st.nameVi : st.nameEn}`, 28, 31);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`YOU ${s.playerGoals} - ${s.cpuGoals} AI`, W / 2 + 24, 32);

      ctx.fillStyle = s.role === 'shoot' ? '#4ADE80' : '#38BDF8';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(s.role === 'shoot' ? (isVi ? '⚽ LƯỢT SÚT' : '⚽ STRIKER') : (isVi ? '🧤 CẢN PHÁ' : '🧤 KEEPER'), W - 28, 31);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isVi, launchCpuShot, minScoreToWin, resetShotVisuals, savedProgress?.max_level]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: W / 2, y: 160 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.phase !== 'playing' || s.animating) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);

    // Goalkeeper phase: tap anywhere inside goal to dive immediately!
    if (s.role === 'save') {
      chooseKeeperDive(pt.x, pt.y);
      return;
    }

    // Striker phase: tap directly inside goal OR swipe up from ball!
    if (pt.y <= GOAL_BOTTOM + 24) {
      launchPlayerShot(pt.x, pt.y, (pt.x - W / 2) * 0.14);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    s.dragging = true;
    s.dragStartX = pt.x;
    s.dragStartY = pt.y;
    s.dragCurX = pt.x;
    s.dragCurY = pt.y;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (!s.dragging) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    s.dragCurX = pt.x;
    s.dragCurY = pt.y;
  };

  const handlePointerUp = () => {
    const s = simRef.current;
    if (!s.dragging) return;
    s.dragging = false;
    const dx = s.dragCurX - s.dragStartX;
    const dy = s.dragCurY - s.dragStartY;
    if (Math.hypot(dx, dy) < 16) return;
    const targetX = BALL_HOME_X + dx * 1.45;
    const targetY = Math.min(GOAL_BOTTOM - 16, GOAL_BOTTOM - Math.max(40, -dy * 1.15));
    launchPlayerShot(targetX, targetY, dx * 0.22);
  };

  const qualified = score >= minScoreToWin;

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
      setShowFx(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này' : 'Could not claim reward'));
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoPrize = () => {
    if (!rewards.length) return;
    onDemoResult(rewards[0]);
  };

  return (
    <div className="w-full max-w-[740px] mx-auto flex flex-col items-center gap-2.5 select-none">
      <StereoBgmBar
        isVi={isVi}
        track={bgmTrack}
        muted={muted}
        onSelectTrack={(t) => {
          setBgmTrack(t);
          if (simRef.current.phase === 'playing') stereoArcadeAudio.startBgm(t);
        }}
        onToggleMute={() => {
          const next = !stereoArcadeAudio.isMuted();
          stereoArcadeAudio.setMuted(next);
          setMuted(next);
        }}
      />

      {/* Top Score & Match Strip */}
      <div className="w-full grid grid-cols-4 gap-1.5 sm:gap-2">
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Điểm Cúp' : 'Cup Score'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-[#FDE68A] tabular-nums">{score}</div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Tỷ Số' : 'Scoreline'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-emerald-300 tabular-nums">
            {playerGoals} - {cpuGoals}
          </div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Lượt / Vòng' : 'Kick / Stage'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-white tabular-nums">
            #{kickNum} · M{stageIdx + 1}
          </div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Gió Sân' : 'Wind'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-sky-300 inline-flex items-center gap-1 tabular-nums">
            <Wind className="w-3.5 h-3.5" />
            {wind === 0 ? '0' : wind > 0 ? `→${wind}` : `←${Math.abs(wind)}`}
          </div>
        </div>
      </div>

      {/* Main 3D Stadium Canvas */}
      <div className="relative w-full rounded-2xl overflow-hidden border-2 border-[#C6A667]/40 bg-[#04140D] shadow-2xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="w-full h-auto max-h-[68dvh] object-contain block touch-none cursor-crosshair mx-auto"
        />

        {showFx && <FireworksOverlay active={showFx} />}

        {banner && (
          <div className="pointer-events-none absolute top-14 inset-x-4 flex justify-center">
            <div className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081C12] font-black text-xs sm:text-sm shadow-xl">
              {banner}
            </div>
          </div>
        )}

        {/* Ready Screen */}
        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-6 text-center text-white">
            <div className="text-3xl mb-1.5">⚽ 🧤 🏆</div>
            <h3 className="text-xl sm:text-2xl font-black text-[#FDE68A]">
              {isVi ? 'ROAR PENALTY KING 3D · ĐÁ LUÂN LƯU' : 'ROAR PENALTY KING 3D'}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-md mt-1.5">
              {isVi
                ? 'Chạm trực tiếp vào góc khung thành (hoặc vuốt bóng lên) để sút xoáy, sau đó chạm hướng cản phá! Chinh phục 5 vòng đấu Cúp Vàng ROAR.'
                : 'Tap any goal corner (or swipe up) to curl your shot, then tap to dive & save! Conquer 5 ROAR Cup stages.'}
            </p>

            <div className="mt-4 w-full max-w-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C6A667] mb-1.5">
                {isVi ? 'Chọn cấp độ (Mặc định: Dễ)' : 'Select Difficulty (Default: Easy)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(Object.keys(DIFFS) as DifficultyKey[]).map((key) => {
                  const d = DIFFS[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDifficulty(key)}
                      className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        difficulty === key
                          ? 'bg-[#C6A667] text-[#081A10] border-[#FDE68A]'
                          : 'bg-white/5 text-white/80 border-white/15 hover:bg-white/10'
                      }`}
                    >
                      {isVi ? d.labelVi : d.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => startStage(0, true)}
              className="mt-5 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'RA SÂN ĐÁ LUÂN LƯU' : 'KICK OFF NOW'}
            </button>
          </div>
        )}

        {/* Stage Clear Overlay */}
        {phase === 'stageclear' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className="w-12 h-12 text-[#FDE047] mb-2" />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {isVi ? `CHIẾN THẮNG ${STAGES[stageIdx].nameVi.toUpperCase()}!` : `${STAGES[stageIdx].nameEn.toUpperCase()} WON!`}
            </h4>
            <p className="text-sm text-emerald-300 font-bold mt-1">
              {playerGoals} - {cpuGoals} · {score} {isVi ? 'điểm' : 'pts'}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => startStage(stageIdx + 1, false)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                {isVi ? `Tiếp tục Màn ${stageIdx + 2}: ${STAGES[stageIdx + 1].nameVi}` : `Next Stage ${stageIdx + 2}`}
              </button>
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5" />
                  {isVi ? 'Nhận Quà Ngay' : 'Claim Prize'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {stageIdx === STAGES.length - 1 && playerGoals > cpuGoals
                ? isVi ? 'VÔ ĐỊCH SIÊU CÚP ROAR!' : 'ROAR SUPER CUP CHAMPION!'
                : isVi ? 'KẾT THÚC LOẠT SÚT LUÂN LƯU' : 'SHOOTOUT COMPLETE'}
            </h4>
            <div className="mt-1.5 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi ? 'Thành tích xuất sắc · Mở quà ROAR ngay!' : 'Qualified for a real ROAR reward!'
                : isVi ? `Cần tối thiểu ${minScoreToWin} điểm để nhận quà.` : `Reach at least ${minScoreToWin} pts to claim.`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#111111] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Gift className="w-4 h-4" />
                  {claiming
                    ? isVi ? 'Đang mở quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi ${extraCost} điểm nhận quà` : `Use ${extraCost} pts`}
                </button>
              )}
              {qualified && !isSignedIn && (
                <button
                  type="button"
                  onClick={handleDemoPrize}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  {isVi ? 'Mở thử quà' : 'Demo Prize'}
                </button>
              )}
              <button
                type="button"
                onClick={() => startStage(0, true)}
                className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {isVi ? 'Đá lại từ đầu' : 'Play Again'}
              </button>
            </div>
            {userPoints > 0 && (
              <p className="mt-2 text-[11px] text-white/55">
                {isVi ? `Điểm ROAR hiện có: ${userPoints.toLocaleString()}` : `ROAR Balance: ${userPoints.toLocaleString()} pts`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Quick Corner Action Pad for Instant Mobile Accessibility */}
      <div className="w-full grid grid-cols-3 gap-1.5 sm:gap-2">
        {[
          { label: turnRole === 'shoot' ? (isVi ? '↖ Góc Trái' : '↖ Top Left') : (isVi ? '🧤 Bay Trái' : '🧤 Dive Left'), x: GOAL_LEFT + 44, y: GOAL_TOP + 36, c: -22 },
          { label: turnRole === 'shoot' ? (isVi ? '↑ Chính Giữa' : '↑ Center') : (isVi ? '🧤 Đứng Giữa' : '🧤 Stay Center'), x: W / 2, y: GOAL_TOP + 62, c: 0 },
          { label: turnRole === 'shoot' ? (isVi ? '↗ Góc Phải' : '↗ Top Right') : (isVi ? '🧤 Bay Phải' : '🧤 Dive Right'), x: GOAL_RIGHT - 44, y: GOAL_TOP + 36, c: 22 },
        ].map((btn, i) => (
          <button
            key={i}
            type="button"
            disabled={phase !== 'playing'}
            onClick={() => {
              if (turnRole === 'shoot') launchPlayerShot(btn.x, btn.y, btn.c);
              else chooseKeeperDive(btn.x, btn.y);
            }}
            className={`py-2.5 px-2 rounded-xl font-bold text-xs border transition-all cursor-pointer disabled:opacity-40 inline-flex items-center justify-center gap-1 ${
              turnRole === 'shoot'
                ? 'bg-[#00552B] hover:bg-[#006B37] text-white border-[#C6A667]/30'
                : 'bg-sky-900/80 hover:bg-sky-800 text-sky-100 border-sky-400/30'
            }`}
          >
            {turnRole === 'save' && <Shield className="w-3.5 h-3.5" />}
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
};

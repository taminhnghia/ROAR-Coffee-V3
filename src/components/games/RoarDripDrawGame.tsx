import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Droplets, Eraser, Gift, Play, RotateCcw, Sparkles, Trophy, Undo2 } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarDripDrawGameProps {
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

interface Pt {
  x: number;
  y: number;
}

interface ObstacleRect {
  x: number;
  y: number;
  w: number;
  h: number;
  hazard?: boolean; // Hot steam vent that evaporates droplets!
}

interface DripStage {
  nameVi: string;
  nameEn: string;
  spout: Pt;
  cup: { x: number; y: number; w: number; h: number };
  targetDrops: number;
  maxInk: number;
  obstacles: ObstacleRect[];
}

const W = 400;
const H = 460;
const TOTAL_DROPS = 56;

const DRIP_STAGES: DripStage[] = [
  {
    nameVi: 'Màn 1 · Dẫn Dòng Khởi Đầu',
    nameEn: 'Stage 1 · First Pour',
    spout: { x: 110, y: 44 },
    cup: { x: 255, y: 360, w: 86, h: 74 },
    targetDrops: 26,
    maxInk: 420,
    obstacles: [{ x: 165, y: 205, w: 72, h: 16 }],
  },
  {
    nameVi: 'Màn 2 · Cầu Qua Hơi Nóng',
    nameEn: 'Stage 2 · Steam Bridge',
    spout: { x: 200, y: 44 },
    cup: { x: 270, y: 360, w: 84, h: 74 },
    targetDrops: 26,
    maxInk: 440,
    obstacles: [{ x: 145, y: 270, w: 105, h: 18, hazard: true }],
  },
  {
    nameVi: 'Màn 3 · Đồi Bazan Hai Tầng',
    nameEn: 'Stage 3 · Twin Basalt Ledges',
    spout: { x: 300, y: 44 },
    cup: { x: 70, y: 360, w: 84, h: 74 },
    targetDrops: 28,
    maxInk: 520,
    obstacles: [
      { x: 215, y: 170, w: 120, h: 16 },
      { x: 65, y: 275, w: 115, h: 16, hazard: true },
    ],
  },
  {
    nameVi: 'Màn 4 · Phễu Kem Muối',
    nameEn: 'Stage 4 · Salted Cream Funnel',
    spout: { x: 200, y: 44 },
    cup: { x: 160, y: 360, w: 80, h: 74 },
    targetDrops: 28,
    maxInk: 460,
    obstacles: [
      { x: 162, y: 185, w: 76, h: 18, hazard: true },
      { x: 40, y: 285, w: 88, h: 14 },
      { x: 272, y: 285, w: 88, h: 14 },
    ],
  },
  {
    nameVi: 'Màn 5 · Khe Hẹp Cao Nguyên',
    nameEn: 'Stage 5 · Highland Gorge',
    spout: { x: 95, y: 44 },
    cup: { x: 265, y: 360, w: 82, h: 74 },
    targetDrops: 28,
    maxInk: 520,
    obstacles: [
      { x: 175, y: 120, w: 18, h: 145 },
      { x: 175, y: 320, w: 18, h: 90, hazard: true },
    ],
  },
  {
    nameVi: 'Màn 6 · Máng Trượt Đắk Lắk',
    nameEn: 'Stage 6 · Dak Lak Chute',
    spout: { x: 310, y: 44 },
    cup: { x: 275, y: 360, w: 82, h: 74 },
    targetDrops: 30,
    maxInk: 560,
    obstacles: [
      { x: 225, y: 195, w: 145, h: 18, hazard: true },
      { x: 75, y: 295, w: 110, h: 16 },
    ],
  },
  {
    nameVi: 'Màn 7 · Tháp Lọc Barista',
    nameEn: 'Stage 7 · Barista Cascade',
    spout: { x: 195, y: 44 },
    cup: { x: 64, y: 360, w: 82, h: 74 },
    targetDrops: 30,
    maxInk: 560,
    obstacles: [
      { x: 130, y: 155, w: 130, h: 16 },
      { x: 225, y: 255, w: 120, h: 16, hazard: true },
      { x: 35, y: 245, w: 95, h: 16, hazard: true },
    ],
  },
  {
    nameVi: 'Màn 8 · Siêu Phẩm Reserve',
    nameEn: 'Stage 8 · Reserve Finale',
    spout: { x: 95, y: 44 },
    cup: { x: 270, y: 360, w: 80, h: 74 },
    targetDrops: 32,
    maxInk: 600,
    obstacles: [
      { x: 145, y: 145, w: 110, h: 16, hazard: true },
      { x: 225, y: 255, w: 125, h: 16, hazard: true },
      { x: 45, y: 310, w: 115, h: 16 },
    ],
  },
];

interface DropParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  cream: boolean;
  caught: boolean;
  dead: boolean;
}

function closestPointOnSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): Pt {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-4) return { x: x1, y: y1 };
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return { x: x1 + t * dx, y: y1 + t * dy };
}

export const RoarDripDrawGame: React.FC<RoarDripDrawGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 260);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const [stageIdx, setStageIdx] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'drawing' | 'pouring' | 'stageclear' | 'failed'>('ready');
  const [inkUsed, setInkUsed] = useState(0);
  const [caughtCount, setCaughtCount] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [showFx, setShowFx] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Pt[][]>([]);
  const drawingRef = useRef(false);
  const dropsRef = useRef<DropParticle[]>([]);
  const spawnedRef = useRef(0);
  const spawnTickRef = useRef(0);
  const settledFramesRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef(phase);
  const stageIdxRef = useRef(stageIdx);
  const scoreRef = useRef(score);
  const inkUsedRef = useRef(inkUsed);

  phaseRef.current = phase;
  stageIdxRef.current = stageIdx;
  scoreRef.current = score;
  inkUsedRef.current = inkUsed;

  const currentStage = DRIP_STAGES[stageIdx % DRIP_STAGES.length];

  const computeTotalInk = (strokes: Pt[][]): number => {
    let total = 0;
    for (const s of strokes) {
      for (let i = 1; i < s.length; i++) {
        total += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
      }
    }
    return Math.round(total);
  };

  const resetStage = useCallback((nextIdx: number, resetTotalScore = false) => {
    strokesRef.current = [];
    dropsRef.current = [];
    spawnedRef.current = 0;
    spawnTickRef.current = 0;
    settledFramesRef.current = 0;
    drawingRef.current = false;
    setStageIdx(nextIdx);
    setInkUsed(0);
    setCaughtCount(0);
    setShowFx(false);
    if (resetTotalScore) {
      setScore(0);
      setClaimed(false);
      setClaimError('');
    }
    setPhase('drawing');
  }, []);

  const handlePour = useCallback(() => {
    ensureLoudspeakerAudioSession(true);
    if (phaseRef.current !== 'drawing') return;
    dropsRef.current = [];
    spawnedRef.current = 0;
    spawnTickRef.current = 0;
    settledFramesRef.current = 0;
    setCaughtCount(0);
    setPhase('pouring');
    gameSound.tick();
  }, []);

  const handleClear = useCallback(() => {
    if (phaseRef.current !== 'drawing') {
      resetStage(stageIdxRef.current, false);
      return;
    }
    strokesRef.current = [];
    setInkUsed(0);
    gameSound.tick();
  }, [resetStage]);

  const handleUndo = useCallback(() => {
    if (phaseRef.current !== 'drawing' || strokesRef.current.length === 0) return;
    strokesRef.current.pop();
    setInkUsed(computeTotalInk(strokesRef.current));
    gameSound.tick();
  }, []);

  // Main Canvas Render & Physics Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tick = () => {
      const st = DRIP_STAGES[stageIdxRef.current % DRIP_STAGES.length];
      const curPhase = phaseRef.current;

      // Update physics while pouring
      if (curPhase === 'pouring') {
        spawnTickRef.current++;
        if (spawnedRef.current < TOTAL_DROPS && spawnTickRef.current % 3 === 0) {
          spawnedRef.current++;
          dropsRef.current.push({
            x: st.spout.x + (Math.random() - 0.5) * 6,
            y: st.spout.y + 14,
            vx: (Math.random() - 0.5) * 0.45,
            vy: 0.9,
            r: 5.2,
            cream: spawnedRef.current % 4 === 0,
            caught: false,
            dead: false,
          });
          if (spawnedRef.current % 6 === 0) gameSound.coinClink();
        }

        const cup = st.cup;
        let caughtNow = 0;
        let movingCount = 0;

        // Build solid segments from cup walls + obstacles + player strokes
        const segments: Array<{ x1: number; y1: number; x2: number; y2: number; hazard?: boolean }> = [
          // Cup Left wall, Right wall, Bottom floor
          { x1: cup.x, y1: cup.y, x2: cup.x + 6, y2: cup.y + cup.h },
          { x1: cup.x + cup.w, y1: cup.y, x2: cup.x + cup.w - 6, y2: cup.y + cup.h },
          { x1: cup.x + 6, y1: cup.y + cup.h, x2: cup.x + cup.w - 6, y2: cup.y + cup.h },
        ];

        for (const s of strokesRef.current) {
          for (let i = 1; i < s.length; i++) {
            segments.push({ x1: s[i - 1].x, y1: s[i - 1].y, x2: s[i].x, y2: s[i].y });
          }
        }

        for (const d of dropsRef.current) {
          if (d.dead) continue;
          d.vy += 0.23; // gravity
          d.vx *= 0.992;
          d.vy = Math.min(8.5, d.vy);

          // Sub-steps for tunneling prevention
          for (let sub = 0; sub < 2; sub++) {
            d.x += d.vx * 0.5;
            d.y += d.vy * 0.5;

            // Wall bounds
            if (d.x < d.r) {
              d.x = d.r;
              d.vx = Math.abs(d.vx) * 0.5;
            } else if (d.x > W - d.r) {
              d.x = W - d.r;
              d.vx = -Math.abs(d.vx) * 0.5;
            }

            // Obstacle box collisions
            for (const ob of st.obstacles) {
              const cx = Math.max(ob.x, Math.min(d.x, ob.x + ob.w));
              const cy = Math.max(ob.y, Math.min(d.y, ob.y + ob.h));
              const dx = d.x - cx;
              const dy = d.y - cy;
              const distSq = dx * dx + dy * dy;
              if (distSq < d.r * d.r) {
                if (ob.hazard) {
                  d.dead = true;
                  break;
                }
                const dist = Math.sqrt(distSq) || 0.001;
                const nx = dx / dist;
                const ny = dy / dist;
                d.x = cx + nx * d.r;
                d.y = cy + ny * d.r;
                const dot = d.vx * nx + d.vy * ny;
                if (dot < 0) {
                  d.vx -= 1.35 * dot * nx;
                  d.vy -= 1.35 * dot * ny;
                  d.vx *= 0.85;
                  d.vy *= 0.72;
                }
              }
            }
            if (d.dead) break;

            // Line segment collisions (drawn bridges & cup walls)
            for (const seg of segments) {
              const cp = closestPointOnSegment(d.x, d.y, seg.x1, seg.y1, seg.x2, seg.y2);
              const dx = d.x - cp.x;
              const dy = d.y - cp.y;
              const distSq = dx * dx + dy * dy;
              const hitR = d.r + 3.2;
              if (distSq < hitR * hitR) {
                const dist = Math.sqrt(distSq) || 0.001;
                const nx = dx / dist;
                const ny = dy / dist;
                d.x = cp.x + nx * hitR;
                d.y = cp.y + ny * hitR;
                const dot = d.vx * nx + d.vy * ny;
                if (dot < 0) {
                  d.vx -= 1.18 * dot * nx;
                  d.vy -= 1.18 * dot * ny;
                  // Slight tangential flow slide so coffee runs cleanly along drawn channels
                  d.vx *= 0.94;
                  d.vy *= 0.86;
                }
              }
            }
          }

          if (d.y > H + 20) {
            d.dead = true;
            continue;
          }

          // Check inside ROAR cup interior
          if (
            d.x > cup.x + 5 &&
            d.x < cup.x + cup.w - 5 &&
            d.y > cup.y + 8 &&
            d.y < cup.y + cup.h
          ) {
            d.caught = true;
            caughtNow++;
          } else if (Math.abs(d.vx) > 0.25 || Math.abs(d.vy) > 0.35) {
            movingCount++;
          }
        }

        // Light particle-particle separation inside cup so liquid stacks
        const cupDrops = dropsRef.current.filter((d) => !d.dead && d.caught);
        for (let i = 0; i < cupDrops.length; i++) {
          for (let j = i + 1; j < cupDrops.length; j++) {
            const a = cupDrops[i];
            const b = cupDrops[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const distSq = dx * dx + dy * dy;
            const minD = a.r + b.r - 1;
            if (distSq > 0.01 && distSq < minD * minD) {
              const dist = Math.sqrt(distSq);
              const push = (minD - dist) * 0.25;
              const nx = dx / dist;
              const ny = dy / dist;
              a.x -= nx * push;
              a.y -= ny * push;
              b.x += nx * push;
              b.y += ny * push;
            }
          }
        }

        setCaughtCount(caughtNow);

        // Win check immediately once cup reaches target + brief settle
        if (caughtNow >= st.targetDrops) {
          settledFramesRef.current++;
          if (settledFramesRef.current > 24) {
            const inkBonus = Math.max(20, Math.round((1 - inkUsedRef.current / st.maxInk) * 120));
            const stagePts = 140 + caughtNow * 3 + inkBonus;
            const nextTotal = scoreRef.current + stagePts;
            setScore(nextTotal);
            setPhase('stageclear');
            setShowFx(true);
            gameSound.victoryFanfare();
            gameSound.emitVfx('victory', 1.3, '#C6A667', `MÀN ${stageIdxRef.current + 1} ĐẦY LY!`);
            const nextBest = Math.max(bestScore, nextTotal);
            setBestScore(nextBest);
            onSaveProgress?.({
              currentLevel: stageIdxRef.current + 2,
              maxLevel: stageIdxRef.current + 2,
              bestScore: nextBest,
              incrementPlay: true,
            });
          }
        } else if (spawnedRef.current >= TOTAL_DROPS && movingCount === 0) {
          settledFramesRef.current++;
          if (settledFramesRef.current > 55) {
            setPhase('failed');
            gameSound.playFail();
          }
        } else {
          settledFramesRef.current = 0;
        }
      }

      // Draw Background (Warm Blueprint Roast Table)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#0D1F17');
      bgGrad.addColorStop(1, '#07120D');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle Blueprint Grid
      ctx.strokeStyle = 'rgba(198,166,103,0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 25) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy < H; gy += 25) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Copper Phin Dripper Spout at top
      const sx = st.spout.x;
      const sy = st.spout.y;
      ctx.fillStyle = '#C6A667';
      ctx.fillRect(sx - 24, sy - 26, 48, 22);
      ctx.fillStyle = '#92400E';
      ctx.fillRect(sx - 28, sy - 6, 56, 6);
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.moveTo(sx - 10, sy);
      ctx.lineTo(sx + 10, sy);
      ctx.lineTo(sx + 4, sy + 12);
      ctx.lineTo(sx - 4, sy + 12);
      ctx.closePath();
      ctx.fill();

      // Obstacles (Basalt platforms & Red Hot Steam Hazards)
      for (const ob of st.obstacles) {
        if (ob.hazard) {
          const hGrad = ctx.createLinearGradient(ob.x, ob.y, ob.x, ob.y + ob.h);
          hGrad.addColorStop(0, '#EF4444');
          hGrad.addColorStop(1, '#991B1B');
          ctx.fillStyle = hGrad;
          ctx.beginPath();
          ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 6);
          ctx.fill();
          ctx.strokeStyle = '#FCA5A5';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('🔥 STEAM', ob.x + ob.w / 2, ob.y + ob.h / 2 + 3.5);
        } else {
          ctx.fillStyle = '#3F2A1D';
          ctx.beginPath();
          ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 6);
          ctx.fill();
          ctx.strokeStyle = '#C6A667';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Draw Player Golden Ink Channels
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const stroke of strokesRef.current) {
        if (stroke.length < 2) continue;
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(stroke[0].x, stroke[0].y);
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i].x, stroke[i].y);
        }
        ctx.stroke();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Draw ROAR Cup Liquid Fill Glow & Glass Frame
      const cup = st.cup;
      const fillFrac = Math.min(1, dropsRef.current.filter((d) => !d.dead && d.caught).length / st.targetDrops);
      if (fillFrac > 0) {
        const liqH = (cup.h - 10) * fillFrac;
        const lGrad = ctx.createLinearGradient(cup.x, cup.y + cup.h - liqH, cup.x, cup.y + cup.h);
        lGrad.addColorStop(0, '#D97706');
        lGrad.addColorStop(0.25, '#78350F');
        lGrad.addColorStop(1, '#3B1806');
        ctx.fillStyle = lGrad;
        ctx.fillRect(cup.x + 7, cup.y + cup.h - liqH - 2, cup.w - 14, liqH);
      }

      // Draw Coffee & Salted Cream Droplets
      for (const d of dropsRef.current) {
        if (d.dead) continue;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = d.cream ? '#FDE68A' : '#92400E';
        ctx.fill();
        ctx.strokeStyle = d.cream ? '#FFFFFF' : '#D97706';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Glass Cup Outline & Target Line
      ctx.strokeStyle = '#F8F5EF';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cup.x, cup.y);
      ctx.lineTo(cup.x + 6, cup.y + cup.h);
      ctx.lineTo(cup.x + cup.w - 6, cup.y + cup.h);
      ctx.lineTo(cup.x + cup.w, cup.y);
      ctx.stroke();

      // Target Fill Dashed Line
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = fillFrac >= 1 ? '#4ADE80' : '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cup.x + 4, cup.y + 20);
      ctx.lineTo(cup.x + cup.w - 4, cup.y + 20);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#FDE68A';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ROAR', cup.x + cup.w / 2, cup.y + cup.h - 12);

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [bestScore, onSaveProgress]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'drawing') return;
    ensureLoudspeakerAudioSession(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    drawingRef.current = true;
    strokesRef.current.push([pt]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || phase !== 'drawing') return;
    const stroke = strokesRef.current[strokesRef.current.length - 1];
    if (!stroke) return;
    const pt = getCanvasPoint(e);
    const last = stroke[stroke.length - 1];
    const dist = Math.hypot(pt.x - last.x, pt.y - last.y);
    if (dist < 4) return;
    if (inkUsedRef.current + dist > currentStage.maxInk) return;
    stroke.push(pt);
    const nextInk = Math.round(inkUsedRef.current + dist);
    inkUsedRef.current = nextInk;
    setInkUsed(nextInk);
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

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

  const inkLeftPct = Math.max(0, Math.round(((currentStage.maxInk - inkUsed) / currentStage.maxInk) * 100));
  const fillPct = Math.min(100, Math.round((caughtCount / currentStage.targetDrops) * 100));
  const qualified = score >= minScoreToWin;

  return (
    <div className="w-full max-w-[460px] mx-auto flex flex-col gap-3 select-none">
      {/* Top HUD */}
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#0B1E15] border border-[#C6A667]/25 px-3 py-2 text-white">
        <div>
          <span className="text-[10px] text-white/60 block">{isVi ? 'Màn chơi' : 'Stage'}</span>
          <span className="font-mono text-sm font-black text-[#FDE68A] tabular-nums">
            {(stageIdx % DRIP_STAGES.length) + 1}/{DRIP_STAGES.length}
          </span>
        </div>
        <div className="text-center">
          <span className="text-[10px] text-white/60 block">{isVi ? 'Mực vẽ còn' : 'Ink Left'}</span>
          <span className="font-mono text-sm font-black text-emerald-300 tabular-nums">{inkLeftPct}%</span>
        </div>
        <div className="text-right">
          <span className="text-[10px] text-white/60 block">{isVi ? 'Điểm / Đầy ly' : 'Score / Fill'}</span>
          <span className="font-mono text-sm font-black text-white tabular-nums">
            {score} · {fillPct}%
          </span>
        </div>
      </div>

      {/* Physics Drawing Canvas */}
      <div className="relative rounded-2xl border border-[#C6A667]/35 bg-[#07120D] overflow-hidden shadow-2xl">
        <FireworksOverlay active={showFx} />

        <div className="px-3 py-1.5 bg-[#0A1A12] border-b border-white/10 text-center text-[11px] font-bold text-[#FDE68A]">
          {isVi ? currentStage.nameVi : currentStage.nameEn}
        </div>

        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full aspect-[400/460] touch-none cursor-crosshair block"
        />

        {/* Ready Overlay */}
        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <h4 className="text-xl font-black text-[#FDE68A]">
              {isVi ? 'ROAR Drip Draw · Vẽ Dẫn Cốt Phin' : 'ROAR Drip Draw · Physics Pour'}
            </h4>
            <p className="mt-2 text-xs text-white/75 max-w-xs leading-relaxed">
              {isVi
                ? 'Dùng ngón tay vẽ máng dẫn dòng cốt cà phê & kem muối vượt chướng ngại vật vào đúng ly ROAR. Tránh các thanh hơi nóng đỏ!'
                : 'Draw golden channels with your finger to guide coffee & salted cream around steam hazards into the ROAR cup!'}
            </p>
            <button
              type="button"
              onClick={() => resetStage(0, true)}
              className="mt-5 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer active:scale-95"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Bắt đầu vẽ dẫn dòng' : 'Start Drawing'}
            </button>
          </div>
        )}

        {/* Failed Overlay */}
        {phase === 'failed' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <h4 className="text-lg font-black text-rose-300">
              {isVi ? 'Ly chưa đủ cốt cà phê!' : 'Cup not full enough!'}
            </h4>
            <p className="mt-1 text-xs text-white/75">
              {isVi
                ? `Mới hứng được ${fillPct}%. Hãy vẽ đường dẫn dốc hơn về phía miệng ly.`
                : `Reached ${fillPct}%. Try drawing a smoother funnel toward the cup rim.`}
            </p>
            <button
              type="button"
              onClick={() => resetStage(stageIdx, false)}
              className="mt-4 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {isVi ? 'Vẽ lại màn này' : 'Retry Stage'}
            </button>
          </div>
        )}

        {/* Stage Clear Overlay */}
        {phase === 'stageclear' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className="w-10 h-10 text-[#FDE047] mb-2" />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {isVi ? `HOÀN THÀNH MÀN ${stageIdx + 1}!` : `STAGE ${stageIdx + 1} CLEARED!`}
            </h4>
            <div className="mt-1 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {isVi
                ? `Đầy ly ${fillPct}% · Mực dư ${inkLeftPct}%${qualified ? ' · Đủ điểm mở quà ROAR!' : ''}`
                : `Cup ${fillPct}% · Ink saved ${inkLeftPct}%`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => resetStage((stageIdx + 1) % DRIP_STAGES.length, false)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {isVi ? `Qua Màn ${((stageIdx + 1) % DRIP_STAGES.length) + 1}` : `Next Stage`}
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

      {/* Bottom 1-Hand Action Controls */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleUndo}
          disabled={phase !== 'drawing'}
          className="py-2.5 px-3 rounded-xl bg-[#0B1E15] hover:bg-[#123022] disabled:opacity-40 border border-[#C6A667]/25 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5 text-[#C6A667]" />
          {isVi ? 'Hoàn tác' : 'Undo'}
        </button>
        <button
          type="button"
          onClick={handlePour}
          disabled={phase !== 'drawing'}
          className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] disabled:opacity-45 text-[#081A10] text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-lg cursor-pointer active:scale-95"
        >
          <Droplets className="w-4 h-4" />
          {isVi ? 'Rót Cốt Phin' : 'Pour Coffee'}
        </button>
        <button
          type="button"
          onClick={handleClear}
          className="py-2.5 px-3 rounded-xl bg-[#0B1E15] hover:bg-[#123022] border border-[#C6A667]/25 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5 text-emerald-400" />
          {isVi ? 'Xóa / Vẽ lại' : 'Clear'}
        </button>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Eye,
  Gift,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';

interface RoarScratchCardGameProps {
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

interface ScratchCardTile {
  symbol: string;
  label: string;
  prizeText: string;
  highlight?: boolean;
}

interface FoilFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  w: number;
  h: number;
  life: number;
  color: string;
}

const CARD_W = 440;
const CARD_H = 276;

function generateTicket(): {
  serial: string;
  targetSymbol: string;
  targetLabelVi: string;
  targetLabelEn: string;
  headlineVi: string;
  headlineEn: string;
  winIndices: number[];
  tiles: ScratchCardTile[];
} {
  const num = 100000 + Math.floor(Math.random() * 899999);
  const serial = `ROAR-${num}-VN`;
  const sets = [
    {
      targetSymbol: '🐆',
      targetLabelVi: '3× BÁO ĐEN RESERVE',
      targetLabelEn: '3× BLACK PANTHER',
      headlineVi: 'TRÚNG ĐỘC ĐẮC BỘ 3 BÁO ĐEN SIGNATURE RESERVE!',
      headlineEn: 'JACKPOT! TRIPLE BLACK PANTHER MATCH!',
      winIndices: [0, 4, 8],
      tiles: [
        { symbol: '🐆', label: 'PANTHER', prizeText: 'VIP', highlight: true },
        { symbol: '☕', label: 'PHIN', prizeText: '50đ' },
        { symbol: '🌿', label: 'HIGHLAND', prizeText: '20đ' },
        { symbol: '🔥', label: 'ROAST', prizeText: '30đ' },
        { symbol: '🐆', label: 'PANTHER', prizeText: 'VIP', highlight: true },
        { symbol: '⭐', label: 'CULI', prizeText: '80đ' },
        { symbol: '🎁', label: 'COMBO', prizeText: '100đ' },
        { symbol: '☕', label: 'ARABICA', prizeText: '40đ' },
        { symbol: '🐆', label: 'PANTHER', prizeText: 'VIP', highlight: true },
      ],
    },
    {
      targetSymbol: 'R·O·A·R',
      targetLabelVi: '4 TRỤ CỘT BRAND DNA',
      targetLabelEn: '4 BRAND DNA PILLARS',
      headlineVi: 'NỔ HŨ BRAND DNA · R – O – A – R HOÀN HẢO!',
      headlineEn: 'BRAND DNA JACKPOT · R – O – A – R COMPLETE!',
      winIndices: [0, 2, 4, 6],
      tiles: [
        { symbol: 'R', label: 'ROOTS', prizeText: 'DNA', highlight: true },
        { symbol: '☕', label: 'ROBUSTA', prizeText: '40đ' },
        { symbol: 'O', label: 'ORIGINAL', prizeText: 'DNA', highlight: true },
        { symbol: '🔥', label: 'HIGHLAND', prizeText: '50đ' },
        { symbol: 'A', label: 'ARTISTRY', prizeText: 'DNA', highlight: true },
        { symbol: '🌿', label: 'ARABICA', prizeText: '30đ' },
        { symbol: 'R', label: 'REFINE', prizeText: 'DNA', highlight: true },
        { symbol: '🐆', label: 'PANTHER', prizeText: '90đ' },
        { symbol: '⭐', label: 'RESERVE', prizeText: '70đ' },
      ],
    },
    {
      targetSymbol: '☕',
      targetLabelVi: '3× PHIN VÀNG CAO NGUYÊN',
      targetLabelEn: '3× GOLDEN HIGHLAND PHIN',
      headlineVi: 'TRÚNG HÀNG NGANG 3 PHIN VÀNG CAO NGUYÊN!',
      headlineEn: 'WINNING ROW! 3× GOLDEN HIGHLAND PHIN!',
      winIndices: [3, 4, 5],
      tiles: [
        { symbol: '🌿', label: 'BAZAN', prizeText: '25đ' },
        { symbol: '🔥', label: 'CULI S18', prizeText: '60đ' },
        { symbol: '⭐', label: 'GOLD', prizeText: '45đ' },
        { symbol: '☕', label: 'PHIN GOLD', prizeText: 'WIN', highlight: true },
        { symbol: '☕', label: 'PHIN GOLD', prizeText: 'WIN', highlight: true },
        { symbol: '☕', label: 'PHIN GOLD', prizeText: 'WIN', highlight: true },
        { symbol: '🐆', label: 'PANTHER', prizeText: '80đ' },
        { symbol: '🎁', label: 'GIFT', prizeText: '50đ' },
        { symbol: '🌿', label: 'ARABICA', prizeText: '35đ' },
      ],
    },
  ];
  return { serial, ...sets[Math.floor(Math.random() * sets.length)] };
}

export const RoarScratchCardGame: React.FC<RoarScratchCardGameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  userPoints,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isVi = lang === 'vi';
  const extraCost = config?.extra_play_cost_points ?? 20;

  const foilCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const coinPosRef = useRef<{ x: number; y: number; active: boolean }>({ x: -100, y: -100, active: false });
  const flakesRef = useRef<FoilFlake[]>([]);
  const scratchedCellsRef = useRef<Set<number>>(new Set());
  const soundTickRef = useRef(0);

  const [ticket, setTicket] = useState(() => generateTicket());
  const [scratchPct, setScratchPct] = useState<number>(0);
  const [revealed, setRevealed] = useState<boolean>(false);
  const [claimedCard, setClaimedCard] = useState<boolean>(false);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);
  const [shimmerPos, setShimmerPos] = useState<number>(50);

  const paintLuxuryFoil = useCallback(() => {
    const canvas = foilCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.globalCompositeOperation = 'source-over';
    // Realistic metallic brushed gold/silver scratch-off latex coat
    const grad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    grad.addColorStop(0, '#9E7831');
    grad.addColorStop(0.22, '#E6C981');
    grad.addColorStop(0.45, '#C4A056');
    grad.addColorStop(0.68, '#F4E2A9');
    grad.addColorStop(0.85, '#B48D3F');
    grad.addColorStop(1, '#856221');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    // Fine metallic brushed grain texture
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    for (let x = -CARD_H; x < CARD_W + CARD_H; x += 9) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + CARD_H * 0.7, CARD_H);
      ctx.stroke();
    }

    // Subtle guilloché security wave pattern like real lottery tickets
    ctx.strokeStyle = 'rgba(69, 44, 6, 0.14)';
    ctx.lineWidth = 1.1;
    for (let row = 18; row < CARD_H; row += 22) {
      ctx.beginPath();
      for (let x = 0; x <= CARD_W; x += 8) {
        const y = row + Math.sin(x * 0.065 + row) * 4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // 3x3 embossed dashed scratch zones on the foil
    const padX = 18;
    const padY = 16;
    const cellW = (CARD_W - padX * 2 - 20) / 3;
    const cellH = (CARD_H - padY * 2 - 16) / 3;
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.42)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const bx = padX + c * (cellW + 10);
        const by = padY + r * (cellH + 8);
        ctx.strokeRect(bx, by, cellW, cellH);
        ctx.fillStyle = 'rgba(69, 39, 4, 0.35)';
        ctx.font = '900 18px ui-serif, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', bx + cellW / 2, by + cellH / 2);
      }
    }
    ctx.setLineDash([]);

    // Embossed Foil Stamp Banner in center
    ctx.fillStyle = 'rgba(17, 17, 17, 0.72)';
    ctx.beginPath();
    ctx.roundRect(CARD_W / 2 - 138, CARD_H / 2 - 30, 276, 60, 10);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 17px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ROAR · GOLDEN TICKET', CARD_W / 2, CARD_H / 2 - 7);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(
      isVi ? 'DÙNG ĐỒNG XU CÀO NHŨ VÀNG TẠI ĐÂY' : 'SCRATCH WITH GOLDEN COIN HERE',
      CARD_W / 2,
      CARD_H / 2 + 15
    );
  }, [isVi]);

  useEffect(() => {
    paintLuxuryFoil();
  }, [paintLuxuryFoil, ticket]);

  // 60fps Foil Flakes + Scraping Golden Coin Overlay Loop
  useEffect(() => {
    let rafId = 0;
    const renderFx = () => {
      const canvas = fxCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, CARD_W, CARD_H);

          // Update & draw falling metallic latex shavings
          for (const f of flakesRef.current) {
            f.x += f.vx;
            f.y += f.vy;
            f.vy += 0.24;
            f.rot += f.vRot;
            f.life -= 0.032;

            ctx.save();
            ctx.globalAlpha = Math.max(0, f.life);
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot);
            ctx.fillStyle = f.color;
            ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
            ctx.restore();
          }
          flakesRef.current = flakesRef.current.filter((f) => f.life > 0 && f.y < CARD_H + 20);

          // Draw tactile angled 3D Gold Coin scraping cursor!
          const coin = coinPosRef.current;
          if (coin.active && !revealed) {
            ctx.save();
            ctx.translate(coin.x + 12, coin.y - 10);
            ctx.rotate(-0.48);

            // Coin drop shadow
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.beginPath();
            ctx.ellipse(2, 4, 18, 12, 0, 0, Math.PI * 2);
            ctx.fill();

            // Coin rim thickness
            ctx.fillStyle = '#92400E';
            ctx.beginPath();
            ctx.ellipse(0, 2.5, 18, 12, 0, 0, Math.PI * 2);
            ctx.fill();

            // Brushed gold face
            const cGrad = ctx.createLinearGradient(-16, -10, 16, 10);
            cGrad.addColorStop(0, '#FEF9C3');
            cGrad.addColorStop(0.5, '#F59E0B');
            cGrad.addColorStop(1, '#B45309');
            ctx.fillStyle = cGrad;
            ctx.beginPath();
            ctx.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            ctx.fillStyle = '#451A03';
            ctx.font = '900 8px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('ROAR', 0, 0.5);
            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(renderFx);
    };
    rafId = requestAnimationFrame(renderFx);
    return () => cancelAnimationFrame(rafId);
  }, [revealed]);

  const finishReveal = useCallback(() => {
    setRevealed(true);
    setScratchPct(100);
    setShowFireworks(true);
    coinPosRef.current.active = false;
    if (soundOn) gameSound.fortuneReveal();
    const canvas = foilCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, CARD_W, CARD_H);
    }
  }, [soundOn]);

  const scratchStroke = (clientX: number, clientY: number) => {
    if (revealed) return;
    const canvas = foilCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * CARD_W;
    const y = ((clientY - rect.top) / rect.height) * CARD_H;
    coinPosRef.current = { x, y, active: true };
    setShimmerPos(Math.round((x / CARD_W) * 100));

    ctx.globalCompositeOperation = 'destination-out';
    const prev = lastPtRef.current ?? { x, y };
    const dist = Math.hypot(x - prev.x, y - prev.y);
    const steps = Math.max(1, Math.ceil(dist / 6));

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const sx = prev.x + (x - prev.x) * t;
      const sy = prev.y + (y - prev.y) * t;
      // Slightly organic coin-edge scratch circle + textured satellite nicks
      ctx.beginPath();
      ctx.arc(sx, sy, 23, 0, Math.PI * 2);
      ctx.fill();
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        ctx.arc(sx + (Math.random() - 0.5) * 18, sy + (Math.random() - 0.5) * 18, 7 + Math.random() * 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mark grid coverage (16x10 = 160 cells)
      const col = Math.max(0, Math.min(15, Math.floor((sx / CARD_W) * 16)));
      const row = Math.max(0, Math.min(9, Math.floor((sy / CARD_H) * 10)));
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = row + dr;
          const cc = col + dc;
          if (rr >= 0 && rr < 10 && cc >= 0 && cc < 16) {
            scratchedCellsRef.current.add(rr * 16 + cc);
          }
        }
      }
    }
    lastPtRef.current = { x, y };

    // Spawn metallic gold latex shavings flying off the coin edge!
    const flakeColors = ['#FDE68A', '#D97706', '#FEF3C7', '#92400E'];
    for (let i = 0; i < 4; i++) {
      flakesRef.current.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 3.8,
        vy: -Math.random() * 2.5 - 0.4,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.35,
        w: 3 + Math.random() * 4.5,
        h: 2 + Math.random() * 3,
        life: 1,
        color: flakeColors[Math.floor(Math.random() * flakeColors.length)],
      });
    }

    const pct = Math.min(100, Math.round((scratchedCellsRef.current.size / 160) * 100));
    setScratchPct(pct);

    soundTickRef.current += 1;
    if (soundOn && soundTickRef.current % 3 === 0) {
      gameSound.scratchFoil();
    }

    if (pct >= 62) {
      finishReveal();
    }
  };

  const resetCard = () => {
    scratchedCellsRef.current = new Set();
    flakesRef.current = [];
    lastPtRef.current = null;
    setScratchPct(0);
    setRevealed(false);
    setClaimedCard(false);
    setShowFireworks(false);
    setTicket(generateTicket());
  };

  const handleClaimPrize = async (useExtra = false) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, 100);
      if (res?.ok) setClaimedCard(true);
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoClaim = () => {
    if (rewards.length === 0) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
    setClaimedCard(true);
  };

  return (
    <div className="relative rounded-2xl bg-[#071E14] text-white border border-[#C6A667]/35 p-3 sm:p-5 space-y-4 overflow-hidden">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono font-bold text-[#FDE68A] tabular-nums">
            {isVi ? `Đã cào: ${scratchPct}%` : `Scratched: ${scratchPct}%`}
          </span>
          <span className="text-white/25">·</span>
          <span className="text-white/70">
            {isVi ? 'Cào sạch lớp nhũ vàng để so khớp 3 biểu tượng!' : 'Scratch off the foil to reveal your match!'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-pointer"
        >
          {soundOn ? <Volume2 className="w-4 h-4 text-[#C6A667]" /> : <VolumeX className="w-4 h-4 text-white/50" />}
        </button>
      </div>

      {/* Physical Printed Lottery Ticket Shell */}
      <div className="flex flex-col items-center gap-3">
        <div
          className="relative w-full max-w-[440px] rounded-2xl border-2 border-[#C6A667] bg-gradient-to-b from-[#0E3323] via-[#092418] to-[#061810] shadow-2xl overflow-hidden select-none"
          style={{
            backgroundImage: `radial-gradient(circle at ${shimmerPos}% 0%, rgba(253,230,138,0.16), transparent 55%)`,
          }}
        >
          {/* Perforated Ticket Header */}
          <div className="px-4 py-2.5 border-b border-dashed border-[#C6A667]/50 flex items-center justify-between gap-2 bg-black/25">
            <div>
              <p className="text-[10px] font-mono tracking-widest text-[#C6A667]">ROAR COFFEE · INSTANT WIN</p>
              <p className="text-xs font-extrabold text-white">
                {isVi ? `Mục tiêu: ${ticket.targetLabelVi}` : `Match: ${ticket.targetLabelEn}`}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-mono text-white/50">{ticket.serial}</p>
              <p className="text-xs font-black text-[#FDE68A]">{ticket.targetSymbol}</p>
            </div>
          </div>

          {/* 3x3 Scratch Field with Dual Canvas (Foil + Shavings/Coin FX) */}
          <div className="relative w-full aspect-[440/276]">
            {/* Underneath Printed Security Paper Prize Grid */}
            <div className="absolute inset-0 p-3.5 grid grid-cols-3 gap-2.5 bg-[#081F15]">
              {ticket.tiles.map((tile, idx) => {
                const isWinner = revealed && tile.highlight;
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border flex flex-col items-center justify-center p-1.5 transition-all duration-300 ${
                      isWinner
                        ? 'bg-[#C6A667]/25 border-[#FEF08A] text-[#FEF08A] scale-[1.04] shadow-[0_0_16px_rgba(253,230,138,0.35)]'
                        : tile.highlight
                          ? 'bg-[#C6A667]/12 border-[#C6A667]/50 text-[#FDE68A]'
                          : 'bg-white/[0.03] border-white/10 text-white/75'
                    }`}
                  >
                    <span className="text-2xl sm:text-3xl font-black leading-none">{tile.symbol}</span>
                    <span className="text-[9px] font-mono font-bold tracking-wider mt-1 opacity-90">{tile.label}</span>
                    <span className="text-[9px] font-mono text-[#C6A667]">{tile.prizeText}</span>
                  </div>
                );
              })}
            </div>

            {/* Gold Metallic Latex Coating Canvas */}
            <canvas
              ref={foilCanvasRef}
              width={CARD_W}
              height={CARD_H}
              onPointerDown={(e) => {
                scratchingRef.current = true;
                lastPtRef.current = null;
                e.currentTarget.setPointerCapture(e.pointerId);
                scratchStroke(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * CARD_W;
                const y = ((e.clientY - rect.top) / rect.height) * CARD_H;
                coinPosRef.current = { x, y, active: !revealed };
                setShimmerPos(Math.round((x / CARD_W) * 100));
                if (!scratchingRef.current) return;
                scratchStroke(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                scratchingRef.current = false;
                lastPtRef.current = null;
              }}
              onPointerLeave={() => {
                scratchingRef.current = false;
                lastPtRef.current = null;
                coinPosRef.current.active = false;
              }}
              onPointerCancel={() => {
                scratchingRef.current = false;
                lastPtRef.current = null;
                coinPosRef.current.active = false;
              }}
              className={`absolute inset-0 w-full h-full touch-none cursor-none transition-opacity duration-300 ${
                revealed ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            />

            {/* Foil Shavings Particles & 3D Scraping Coin Overlay */}
            <canvas
              ref={fxCanvasRef}
              width={CARD_W}
              height={CARD_H}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
          </div>

          {/* Perforated Ticket Footer */}
          <div className="px-4 py-1.5 border-t border-dashed border-[#C6A667]/40 bg-black/30 flex items-center justify-between text-[10px] font-mono text-white/55">
            <span>{isVi ? 'BẢN GIỚI HẠN R–O–A–R' : 'LIMITED R–O–A–R EDITION'}</span>
            <span>{revealed ? (isVi ? 'ĐÃ XÁC THỰC TRÚNG QUÀ' : 'WINNER VERIFIED') : 'VOID IF REMOVED'}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="w-full max-w-[440px] flex flex-wrap items-center gap-2">
          {!revealed ? (
            <button
              type="button"
              onClick={finishReveal}
              className="flex-1 h-11 px-4 rounded-xl bg-white/12 hover:bg-white/20 border border-[#C6A667]/40 text-[#FDE68A] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>{isVi ? 'Cào nhanh toàn bộ thẻ' : 'Reveal Full Ticket'}</span>
            </button>
          ) : (
            <>
              <div className="w-full text-center text-sm font-extrabold text-[#FDE68A] py-1">
                {isVi ? ticket.headlineVi : ticket.headlineEn}
              </div>

              {!claimedCard ? (
                isSignedIn ? (
                  remainingFreeToday > 0 ? (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={() => handleClaimPrize(false)}
                      className="flex-1 h-11 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d8b874] text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{claiming ? (isVi ? 'Đang nhận quà...' : 'Claiming...') : isVi ? 'Nhận Lộc Thẻ Cào Miễn Phí' : 'Claim Free Scratch Prize'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={claiming || userPoints < extraCost}
                      onClick={() => handleClaimPrize(true)}
                      className="flex-1 h-11 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d8b874] disabled:opacity-50 text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Coins className="w-4 h-4" />
                      <span>{isVi ? `Đổi ${extraCost} điểm cào thưởng` : `Use ${extraCost} pts to Claim`}</span>
                    </button>
                  )
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onRequireLogin}
                      className="flex-1 h-11 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d8b874] text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{isVi ? 'Đăng nhập nhận quà thật' : 'Sign In to Claim'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDemoClaim}
                      className="h-11 px-3.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                      <span>{isVi ? 'Thử mở quà' : 'Demo Prize'}</span>
                    </button>
                  </>
                )
              ) : null}

              <button
                type="button"
                onClick={resetCard}
                className="h-11 px-4 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isVi ? 'Lấy thẻ mới' : 'New Ticket'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

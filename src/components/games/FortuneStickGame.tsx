import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Gift,
  Music2,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Product } from '../../context/StoreContext';
import {
  FORTUNE_SLIPS,
  type FortuneSlipItem,
  type GameConfigRecord,
  type GameRewardRecord,
} from '../../lib/gamesCatalog';
import { AdaptiveLogo } from '../AdaptiveLogo';
import { gameSound } from './RoarGamesSound';

interface FortuneStickGameProps {
  lang: 'vi' | 'en';
  config: GameConfigRecord;
  rewards: GameRewardRecord[];
  products: Product[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  onPlayReal: (useExtraPoints: boolean) => Promise<any>;
  onAddProductToCart: (product: Product) => void;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

type RitualPhase = 'idle' | 'shaking' | 'popping' | 'revealed';

const STICK_LAYOUT = [
  { x: 54, y: 26, rot: -18, h: 78, tone: '#C9A15E', glyph: '福' },
  { x: 64, y: 18, rot: -12, h: 86, tone: '#DFB976', glyph: '祿' },
  { x: 74, y: 14, rot: -7, h: 90, tone: '#EED091', glyph: '安' },
  { x: 84, y: 11, rot: -2, h: 93, tone: '#F6DEAA', glyph: '吉' },
  { x: 94, y: 12, rot: 3, h: 92, tone: '#E8C582', glyph: '興' },
  { x: 104, y: 16, rot: 8, h: 88, tone: '#DBB572', glyph: '壽' },
  { x: 114, y: 22, rot: 14, h: 82, tone: '#C79E5B', glyph: '祥' },
  { x: 122, y: 29, rot: 20, h: 75, tone: '#B98E4B', glyph: '和' },
];

export const FortuneStickGame: React.FC<FortuneStickGameProps> = ({
  lang,
  config,
  rewards,
  products,
  remainingFreeToday,
  isSignedIn,
  userPoints,
  onPlayReal,
  onAddProductToCart,
  onRequireLogin,
  onDemoResult,
}) => {
  const [phase, setPhase] = useState<RitualPhase>('idle');
  const [shakeFrame, setShakeFrame] = useState(0);
  const [shakeEnergy, setShakeEnergy] = useState(0);
  const [holding, setHolding] = useState(false);
  const [drawnSlip, setDrawnSlip] = useState<FortuneSlipItem | null>(null);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);
  const [muted, setMuted] = useState(gameSound.muted);
  const [chillChimeOn, setChillChimeOn] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);
  const [copiedSlip, setCopiedSlip] = useState(false);

  const timersRef = useRef<number[]>([]);
  const holdIntervalRef = useRef<number | null>(null);
  const busyRef = useRef(false);

  const canFree = remainingFreeToday > 0;
  const costPts = Math.max(1, Number(config.extra_play_cost_points || 25));
  const blockedNoPoints = isSignedIn && !canFree && userPoints < costPts;
  const shaking = phase === 'shaking' || phase === 'popping';

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (holdIntervalRef.current) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  // Optional soothing temple chime ambience every few seconds when toggled on
  useEffect(() => {
    if (!chillChimeOn || muted) return;
    gameSound.zenChime();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        gameSound.zenChime();
      }
    }, 5200);
    return () => window.clearInterval(id);
  }, [chillChimeOn, muted]);

  const completeRitual = useCallback(
    async (useExtraPoints: boolean) => {
      if (busyRef.current) return;
      if (isSignedIn && useExtraPoints && userPoints < costPts) return;

      busyRef.current = true;
      clearAllTimers();
      setHolding(false);
      setPhase('shaking');
      setDrawnSlip(null);
      setWonReward(null);

      let realPromise: Promise<any> | null = null;
      if (isSignedIn) {
        realPromise = onPlayReal(useExtraPoints);
      }

      // Multi-stage realistic bamboo cylinder shake cadence
      const rattleTimes = [0, 170, 340, 520, 710, 910];
      rattleTimes.forEach((ms, idx) => {
        const tid = window.setTimeout(() => {
          setShakeFrame(idx + 1);
          setShakeEnergy(Math.min(100, Math.round(((idx + 1) / rattleTimes.length) * 100)));
          gameSound.rattle(0.85 + (idx % 3) * 0.22);
        }, ms);
        timersRef.current.push(tid);
      });

      // Stage 2: Chosen golden fortune stick pops upward out of the cylinder
      const popTimer = window.setTimeout(() => {
        setPhase('popping');
        setShakeEnergy(100);
        gameSound.bambooStickPop();
      }, 1120);
      timersRef.current.push(popTimer);

      // Stage 3: Unfurl gilded parchment fortune slip with temple singing bowl + đàn tranh
      const revealTimer = window.setTimeout(async () => {
        const pickedSlip = FORTUNE_SLIPS[Math.floor(Math.random() * FORTUNE_SLIPS.length)];
        setDrawnSlip(pickedSlip);
        setPhase('revealed');
        setShakeFrame(0);
        setShakeEnergy(0);
        setShakeCount((c) => c + 1);
        gameSound.fortuneReveal();

        if (!isSignedIn) {
          const pool = rewards.filter((r) => r.active && (r.stock_total < 0 || r.stock_remaining > 0));
          const list = pool.length > 0 ? pool : rewards;
          const totalW = list.reduce((acc, r) => acc + Math.max(1, Number(r.weight || 1)), 0);
          let roll = Math.random() * totalW;
          let picked = list[0];
          for (const r of list) {
            roll -= Math.max(1, Number(r.weight || 1));
            if (roll <= 0) {
              picked = r;
              break;
            }
          }
          if (picked) {
            setWonReward(picked);
            onDemoResult(picked);
          }
        } else if (realPromise) {
          const res = await realPromise;
          if (res?.won && res.reward) {
            setWonReward(res.reward);
          }
        }
        busyRef.current = false;
      }, 1680);
      timersRef.current.push(revealTimer);
    },
    [clearAllTimers, costPts, isSignedIn, onDemoResult, onPlayReal, rewards, userPoints]
  );

  // Tactile Press-and-Hold charging shake on cylinder
  const startHoldShake = () => {
    if (busyRef.current || blockedNoPoints || phase !== 'idle') return;
    setHolding(true);
    let charge = 18;
    setShakeEnergy(charge);
    setShakeFrame((f) => f + 1);
    gameSound.rattle(0.75);

    holdIntervalRef.current = window.setInterval(() => {
      charge += 24;
      setShakeFrame((f) => f + 1);
      setShakeEnergy(Math.min(100, charge));
      gameSound.rattle(0.9 + Math.min(0.45, charge / 200));
      if (charge >= 100) {
        if (holdIntervalRef.current) {
          window.clearInterval(holdIntervalRef.current);
          holdIntervalRef.current = null;
        }
        setHolding(false);
        void completeRitual(isSignedIn && !canFree);
      }
    }, 180);
  };

  const endHoldShake = () => {
    if (!holding) return;
    setHolding(false);
    if (holdIntervalRef.current) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    if (!busyRef.current && phase === 'idle') {
      void completeRitual(isSignedIn && !canFree);
    }
  };

  // Optional DeviceMotion shake trigger on mobile
  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return;
    let lastX = 0;
    let lastY = 0;
    let init = false;
    const onMotion = (ev: DeviceMotionEvent) => {
      if (busyRef.current || drawnSlip || blockedNoPoints) return;
      const a = ev.accelerationIncludingGravity;
      if (!a) return;
      const x = a.x ?? 0;
      const y = a.y ?? 0;
      if (!init) {
        lastX = x;
        lastY = y;
        init = true;
        return;
      }
      const delta = Math.abs(x - lastX) + Math.abs(y - lastY);
      lastX = x;
      lastY = y;
      if (delta > 26) {
        void completeRitual(isSignedIn && !canFree);
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [blockedNoPoints, canFree, completeRitual, drawnSlip, isSignedIn]);

  const toggleMute = () => {
    gameSound.muted = !muted;
    setMuted(gameSound.muted);
  };

  const matchedProduct = drawnSlip
    ? products.find((p) => p.slug === drawnSlip.recommendedProductSlug) || products[0]
    : null;

  const cylinderTransform = (() => {
    if (phase === 'popping') return 'rotate(0deg) translateY(3px) scale(1.02)';
    if (phase === 'shaking' || holding) {
      const tilt = shakeFrame % 2 === 0 ? -13 : 11;
      const lift = shakeFrame % 2 === 0 ? -8 : -3;
      return `rotate(${tilt}deg) translateY(${lift}px)`;
    }
    return 'rotate(0deg) translateY(0px)';
  })();

  const handleCopyFortune = async () => {
    if (!drawnSlip) return;
    const text =
      lang === 'en'
        ? `ROAR COFFEE Fortune Stick #${drawnSlip.number} (${drawnSlip.tierEn}) — "${drawnSlip.titleEn}": ${drawnSlip.verseEn}`
        : `Quẻ Xăm ROAR COFFEE #${drawnSlip.number} (${drawnSlip.tierVi}) — "${drawnSlip.titleVi}": ${drawnSlip.verseVi}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSlip(true);
      window.setTimeout(() => setCopiedSlip(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Header Status & Audio Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 text-[11px] sm:text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 min-w-0">
          {isSignedIn ? (
            <span className="truncate font-medium">
              {canFree
                ? lang === 'en'
                  ? `Free draws: ${remainingFreeToday}`
                  : `Lượt gieo miễn phí: ${remainingFreeToday}`
                : lang === 'en'
                  ? `Cost: ${costPts} pts`
                  : `Đổi ${costPts} điểm`}
            </span>
          ) : (
            <span className="truncate font-medium">
              {lang === 'en' ? 'Demo mode' : 'Gieo thử miễn phí'}
            </span>
          )}
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-[#00552B] dark:text-[#C6A667] font-semibold whitespace-nowrap shrink-0">
            <Smartphone className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'Hold, tap or shake' : 'Giữ, chạm hoặc lắc máy'}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !chillChimeOn;
              setChillChimeOn(next);
              if (next && muted) {
                gameSound.muted = false;
                setMuted(false);
              }
            }}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              chillChimeOn && !muted
                ? 'border-[#C6A667] bg-[#C6A667]/15 text-[#8C6D32] dark:text-[#C6A667]'
                : 'border-[#202020]/15 dark:border-white/15 text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:bg-black/5 dark:hover:bg-white/5'
            }`}
            title={lang === 'en' ? 'Toggle chill temple chimes' : 'Bật/tắt chuông thiền chill'}
          >
            <Music2 className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'Zen Chill' : 'Nhạc Thiền'}</span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            aria-label="Toggle Sound"
          >
            {muted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            )}
          </button>
        </div>
      </div>

      {/* Atmospheric Tea-House & Lacquered Bamboo Ritual Stage */}
      <div className="relative overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_top,_#193F2C_0%,_#0D2318_52%,_#07140E_100%)] text-white border border-[#C6A667]/40 p-5 sm:p-8 flex flex-col items-center space-y-4 sm:space-y-6 shadow-xl">
        {/* Warm Lantern Glow & Subtle Incense Wisps */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-60 rounded-full bg-[#E5B869]/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#1F140B]/70 via-[#150E08]/25 to-transparent"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 400 180"
          className="pointer-events-none absolute top-0 inset-x-0 w-full h-36 opacity-25"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="incenseWisp" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#F5DDA4" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F5DDA4" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M70,180 C55,135 95,105 78,60 C66,30 85,12 96,0"
            fill="none"
            stroke="url(#incenseWisp)"
            strokeWidth="2.5"
            className="animate-pulse"
          />
          <path
            d="M332,180 C348,132 308,96 326,52 C338,24 318,10 308,0"
            fill="none"
            stroke="url(#incenseWisp)"
            strokeWidth="2"
            className="animate-pulse"
          />
          {/* Subtle lattice cloud border */}
          <path
            d="M24,20 H376 M24,24 H64 M336,24 H376"
            stroke="#C6A667"
            strokeWidth="0.8"
            opacity="0.45"
          />
        </svg>

        {!drawnSlip ? (
          <>
            <div className="relative z-10 text-center space-y-1.5 max-w-md">
              <p className="text-[11px] sm:text-xs uppercase tracking-[0.22em] text-[#E6C783] font-bold">
                {lang === 'en' ? 'ROAR HIGHLAND TEA-HOUSE FORTUNE RITUAL' : 'TRÀ THẤT CAO NGUYÊN · GIEO QUẺ BẢN LĨNH'}
              </p>
              <p className="text-xs text-[#F8F5EF]/80 leading-relaxed">
                {phase === 'popping'
                  ? lang === 'en'
                    ? 'A lucky bamboo stick is rising from the cylinder...'
                    : 'Một thẻ xăm vàng đang bật lên khỏi ống tre...'
                  : phase === 'shaking' || holding
                    ? lang === 'en'
                      ? 'Keep calm & listen to the bamboo sticks...'
                      : 'Tĩnh tâm lắng nghe tiếng xăm tre lách tách...'
                    : lang === 'en'
                      ? 'Press & hold or tap the lacquered cylinder to shake and unveil today’s coffee blessing.'
                      : 'Nhấn giữ hoặc chạm nhẹ vào ống xăm sơn mài để lắc quẻ đầu ngày thật chill.'}
              </p>
            </div>

            {/* 3D-Shaded Lacquered Bamboo Cylinder with Dynamic Jumping Sticks */}
            <div className="relative z-10 flex flex-col items-center">
              <button
                type="button"
                disabled={shaking || blockedNoPoints}
                onMouseDown={startHoldShake}
                onMouseUp={endHoldShake}
                onMouseLeave={endHoldShake}
                onTouchStart={(e) => {
                  e.preventDefault();
                  startHoldShake();
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  endHoldShake();
                }}
                onClick={() => {
                  if (!busyRef.current && phase === 'idle') {
                    void completeRitual(isSignedIn && !canFree);
                  }
                }}
                className="relative w-48 h-56 sm:w-56 sm:h-64 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed focus:outline-none touch-manipulation select-none"
                style={{
                  transform: cylinderTransform,
                  transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                aria-label={lang === 'en' ? 'Shake bamboo fortune cylinder' : 'Lắc ống xin xăm tre'}
              >
                <svg viewBox="0 0 210 250" className="w-full h-full drop-shadow-[0_18px_28px_rgba(0,0,0,0.55)]">
                  <defs>
                    {/* Lacquered Forest-Mahogany Cylinder 3D Shading */}
                    <linearGradient id="tubeBodyGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#1A0E09" />
                      <stop offset="18%" stopColor="#4A2116" />
                      <stop offset="46%" stopColor="#6D2F1E" />
                      <stop offset="76%" stopColor="#3B1910" />
                      <stop offset="100%" stopColor="#140A07" />
                    </linearGradient>
                    <linearGradient id="brassRingGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#7C5E28" />
                      <stop offset="30%" stopColor="#E9CC87" />
                      <stop offset="55%" stopColor="#FFF1C2" />
                      <stop offset="82%" stopColor="#B89044" />
                      <stop offset="100%" stopColor="#6A4E1F" />
                    </linearGradient>
                    <linearGradient id="luckyStickGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#D6A954" />
                      <stop offset="50%" stopColor="#FFF0C4" />
                      <stop offset="100%" stopColor="#C8963E" />
                    </linearGradient>
                    <radialGradient id="tubeRimInner" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#070403" />
                      <stop offset="78%" stopColor="#1E0E0A" />
                      <stop offset="100%" stopColor="#3C1E14" />
                    </radialGradient>
                  </defs>

                  {/* Soft Shadow on Wooden Tea Table */}
                  <ellipse cx="105" cy="234" rx="64" ry="11" fill="#000000" opacity="0.45" />

                  {/* Back Rim of Cylinder */}
                  <ellipse cx="105" cy="100" rx="52" ry="14" fill="url(#tubeRimInner)" stroke="url(#brassRingGrad)" strokeWidth="2.8" />

                  {/* Bundle of 8 Shaded Bamboo Fortune Sticks */}
                  <g>
                    {STICK_LAYOUT.map((s, idx) => {
                      const isWinnerStick = idx === 3;
                      const jitterY =
                        phase === 'popping' && isWinnerStick
                          ? -36
                          : phase === 'shaking' || holding
                            ? ((shakeFrame + idx) % 3 - 1) * 7
                            : 0;
                      const jitterRot =
                        phase === 'popping' && isWinnerStick
                          ? 0
                          : phase === 'shaking' || holding
                            ? s.rot + ((shakeFrame + idx) % 2 === 0 ? -4 : 4)
                            : s.rot;

                      return (
                        <g
                          key={idx}
                          style={{
                            transform: `translateY(${jitterY}px)`,
                            transition: isWinnerStick && phase === 'popping'
                              ? 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)'
                              : 'transform 110ms ease-out',
                          }}
                        >
                          <g transform={`rotate(${jitterRot} ${s.x + 6} 102)`}>
                            {isWinnerStick && phase === 'popping' && (
                              <rect
                                x={s.x - 3}
                                y={s.y - 4}
                                width="17"
                                height={s.h + 6}
                                rx="5"
                                fill="#F5D387"
                                opacity="0.35"
                              />
                            )}
                            <rect
                              x={s.x}
                              y={s.y}
                              width="11"
                              height={s.h}
                              rx="2.5"
                              fill={isWinnerStick && phase === 'popping' ? 'url(#luckyStickGrad)' : s.tone}
                              stroke="#6B4A1B"
                              strokeWidth="0.7"
                            />
                            {/* Vermilion Lacquer Tip */}
                            <rect x={s.x} y={s.y} width="11" height="17" rx="2.5" fill="#9E1B1B" />
                            <line
                              x1={s.x}
                              y1={s.y + 17}
                              x2={s.x + 11}
                              y2={s.y + 17}
                              stroke="#F4D388"
                              strokeWidth="1.2"
                            />
                            {/* Subtle Bamboo Calligraphy Mark */}
                            <text
                              x={s.x + 5.5}
                              y={s.y + 34}
                              textAnchor="middle"
                              fontSize="8.5"
                              fill="#5C3612"
                              fontFamily="serif"
                              fontWeight="700"
                              opacity="0.75"
                            >
                              {s.glyph}
                            </text>
                          </g>
                        </g>
                      );
                    })}
                  </g>

                  {/* Front Lacquered Cylinder Body (Masks lower sticks naturally) */}
                  <path
                    d="M53,100 L56,214 C56,226 78,233 105,233 C132,233 154,226 154,214 L157,100 C157,108 134,114 105,114 C76,114 53,108 53,100 Z"
                    fill="url(#tubeBodyGrad)"
                    stroke="#2A120B"
                    strokeWidth="1.2"
                  />

                  {/* Specular Lacquer Highlight Strip */}
                  <path
                    d="M72,112 L74,224 C81,226 86,227 90,227 L89,114 C82,114 76,113 72,112 Z"
                    fill="#FFFFFF"
                    opacity="0.09"
                  />

                  {/* Top & Bottom Embossed Brass Bands */}
                  <path
                    d="M53,100 C53,108 76,114 105,114 C134,114 157,108 157,100"
                    fill="none"
                    stroke="url(#brassRingGrad)"
                    strokeWidth="4.2"
                  />
                  <path
                    d="M55,148 C55,155 77,160 105,160 C133,160 155,155 155,148"
                    fill="none"
                    stroke="url(#brassRingGrad)"
                    strokeWidth="2.2"
                    opacity="0.85"
                  />
                  <path
                    d="M56,206 C56,214 78,220 105,220 C132,220 154,214 154,206"
                    fill="none"
                    stroke="url(#brassRingGrad)"
                    strokeWidth="3.2"
                  />

                  {/* Central Emerald & Gold Medallion */}
                  <circle cx="105" cy="166" r="30" fill="#0B291B" stroke="url(#brassRingGrad)" strokeWidth="2.6" />
                  <circle cx="105" cy="166" r="25" fill="none" stroke="#C6A667" strokeWidth="0.9" strokeDasharray="3 2.5" opacity="0.7" />
                </svg>

                <span className="pointer-events-none absolute top-[65%] left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
                  <AdaptiveLogo
                    variant="vertical"
                    surface="dark"
                    darkTone="gold"
                    size="2xs"
                    className="scale-[0.82] sm:scale-95"
                  />
                </span>
              </button>

              {/* Tactile Shake Energy Bar */}
              <div className="w-44 sm:w-52 space-y-1 mt-1">
                <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#C6A667] via-[#F4DA9B] to-[#C6A667] transition-all duration-150"
                    style={{ width: `${Math.max(8, shakeEnergy)}%` }}
                  />
                </div>
                <p className="text-[10px] text-center font-mono uppercase tracking-wider text-[#E6C783]/80">
                  {phase === 'popping'
                    ? lang === 'en'
                      ? 'Fortune stick drawn!'
                      : 'Thẻ xăm đã xuất hiện!'
                    : shakeEnergy > 0
                      ? lang === 'en'
                        ? `Resonance ${shakeEnergy}%`
                        : `Độ linh ứng ${shakeEnergy}%`
                      : lang === 'en'
                        ? 'Hold cylinder or press button'
                        : 'Nhấn giữ ống xăm hoặc bấm nút'}
                </p>
              </div>
            </div>

            {blockedNoPoints ? (
              <div className="relative z-10 text-center space-y-2">
                <p className="text-xs text-amber-300">
                  {lang === 'en'
                    ? `Need ${costPts} pts to draw another stick today.`
                    : `Cần ${costPts} điểm ROAR để gieo quẻ thêm hôm nay.`}
                </p>
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="px-5 py-2 rounded-xl bg-white/15 hover:bg-white/20 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  {lang === 'en' ? 'Earn More Points' : 'Tích điểm tại Điểm Danh'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={shaking}
                onClick={() => void completeRitual(isSignedIn && !canFree)}
                className="relative z-10 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#DFC282] to-[#C6A667] hover:brightness-105 text-[#111111] text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-[0_8px_24px_rgba(198,166,103,0.32)] cursor-pointer whitespace-nowrap disabled:opacity-65 min-h-[44px] transition"
              >
                {isSignedIn && !canFree ? <Coins className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                <span>
                  {phase === 'popping'
                    ? lang === 'en'
                      ? 'Opening Fortune Scroll...'
                      : 'Đang Mở Sớ Xăm...'
                    : shaking
                      ? lang === 'en'
                        ? 'Shaking Bamboo Cylinder...'
                        : 'Đang Lắc Ống Xăm...'
                      : !isSignedIn
                        ? lang === 'en'
                          ? 'Shake & Draw Stick (Demo)'
                          : 'Lắc Ống Xin Xăm Ngay (Thử)'
                        : canFree
                          ? lang === 'en'
                            ? 'Shake & Draw Fortune Stick'
                            : 'Lắc Ống Xin Xăm Đầu Ngày'
                          : lang === 'en'
                            ? `Draw Stick (-${costPts} pts)`
                            : `Xin Quẻ Mới (-${costPts} điểm)`}
                </span>
              </button>
            )}
          </>
        ) : (
          /* Gilded Aged-Parchment Fortune Scroll Reveal */
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-[#FAF4E8] dark:bg-[#14201A] text-[#202020] dark:text-[#F1EFEA] border-2 border-[#C6A667] p-5 sm:p-6 space-y-4 text-left shadow-2xl">
            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#C6A667]/35">
              <div>
                <AdaptiveLogo variant="horizontal" surface="auto" darkTone="gold" size="2xs" className="mb-1.5" />
                <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#9E1B1B] dark:text-[#E6C783]">
                  {lang === 'en'
                    ? `FORTUNE STICK #${drawnSlip.number} · ${drawnSlip.tierEn}`
                    : `QUẺ XĂM SỐ ${drawnSlip.number} · ${drawnSlip.tierVi}`}
                </div>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#111111] dark:text-[#F8F5EF] mt-1">
                  {lang === 'en' ? drawnSlip.titleEn : drawnSlip.titleVi}
                </h3>
              </div>

              {/* Traditional Red Vermilion Seal Stamp */}
              <div className="flex flex-col items-center px-2.5 py-1.5 rounded-lg border-2 border-[#9E1B1B] bg-[#9E1B1B]/10 text-[#9E1B1B] dark:border-[#E06D53] dark:text-[#F4A08C] shrink-0">
                <span className="text-[9px] font-bold uppercase tracking-widest leading-none">
                  {lang === 'en' ? 'SEAL' : 'ĐẠI CÁT'}
                </span>
                <span className="font-mono text-base font-black leading-tight mt-0.5">
                  #{drawnSlip.number}
                </span>
              </div>
            </div>

            <blockquote className="italic text-sm sm:text-base font-serif text-[#004A26] dark:text-[#E6C783] bg-white/85 dark:bg-[#0D1612] p-4 rounded-xl border-l-4 border-[#9E1B1B] dark:border-[#C6A667] leading-relaxed">
              “{lang === 'en' ? drawnSlip.verseEn : drawnSlip.verseVi}”
            </blockquote>

            <p className="text-xs sm:text-[13px] leading-relaxed text-[#202020]/85 dark:text-[#F1EFEA]/85">
              <strong className="text-[#00552B] dark:text-[#C6A667]">
                {lang === 'en' ? 'Guidance:' : 'Lời giải quẻ:'}
              </strong>{' '}
              {lang === 'en' ? drawnSlip.adviceEn : drawnSlip.adviceVi}
            </p>

            <div className="p-3.5 rounded-xl bg-white dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                {lang === 'en' ? 'Lucky Coffee Pairing Today' : 'Tách Cà Phê Hợp Vận Hôm Nay'}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">
                    {matchedProduct
                      ? lang === 'en'
                        ? matchedProduct.name_en
                        : matchedProduct.name_vi
                      : drawnSlip.recommendedProductSlug}
                  </div>
                  <div className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {lang === 'en' ? drawnSlip.brewNoteEn : drawnSlip.brewNoteVi}
                  </div>
                </div>
                {matchedProduct && (
                  <button
                    type="button"
                    onClick={() => onAddProductToCart(matchedProduct)}
                    className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{lang === 'en' ? 'Add to Cart' : 'Thêm Vào Giỏ'}</span>
                  </button>
                )}
              </div>
            </div>

            {wonReward && (
              <div className="p-3 rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 border border-[#00552B]/25 dark:border-[#C6A667]/35 flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
                  {lang === 'en' ? wonReward.label_en : wonReward.label_vi}
                </span>
                <span className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  {isSignedIn
                    ? lang === 'en'
                      ? 'Saved in bag'
                      : 'Đã lưu Túi Quà'
                    : lang === 'en'
                      ? 'Demo preview'
                      : 'Xem thử'}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDrawnSlip(null);
                    setWonReward(null);
                    setPhase('idle');
                    setShakeEnergy(0);
                  }}
                  className="px-4 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? `Draw Again (${shakeCount})` : `Lắc Quẻ Lại (${shakeCount})`}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyFortune}
                  className="px-3 py-2 rounded-xl border border-[#C6A667]/40 text-xs font-semibold text-[#8C6D32] dark:text-[#C6A667] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#C6A667]/10"
                >
                  {copiedSlip ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSlip ? (lang === 'en' ? 'Copied' : 'Đã chép') : (lang === 'en' ? 'Copy Slip' : 'Chép quẻ')}</span>
                </button>
              </div>

              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Sign In to Claim' : 'Đăng nhập nhận lộc'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

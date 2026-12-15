import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coffee,
  Crown,
  Flame,
  Gift,
  Heart,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';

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

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

interface MenuDrink {
  id: number;
  keyHint: string;
  code: string;
  nameVi: string;
  nameEn: string;
  accent: string;
}

const MENU_DRINKS: MenuDrink[] = [
  { id: 0, keyHint: '1', code: 'PHIN', nameVi: 'Phin Sữa Đá', nameEn: 'Phin Milk Coffee', accent: 'border-[#C6A667] bg-[#3B2314]/85' },
  { id: 1, keyHint: '2', code: 'SALT', nameVi: 'Cà Phê Muối Huế', nameEn: 'Hue Salted Coffee', accent: 'border-amber-400 bg-[#5C2D0C]/85' },
  { id: 2, keyHint: '3', code: 'ESPR', nameVi: 'Espresso 9-Bar', nameEn: '9-Bar Espresso', accent: 'border-stone-400 bg-[#231F1D]/90' },
  { id: 3, keyHint: '4', code: 'COLD', nameVi: 'Cold Brew Cam Sả', nameEn: 'Citrus Cold Brew', accent: 'border-teal-400 bg-[#0D3B38]/85' },
  { id: 4, keyHint: '5', code: 'BACX', nameVi: 'Bạc Xỉu Kem Béo', nameEn: 'Creamy Bac Xiu', accent: 'border-orange-300 bg-[#4A321F]/85' },
  { id: 5, keyHint: '6', code: 'MTCH', nameVi: 'Matcha Kem Muối', nameEn: 'Salted Matcha Latte', accent: 'border-emerald-400 bg-[#0B3A26]/85' },
];

interface OrderTicket {
  id: number;
  drinks: number[]; // Single drink or 2-3 drink VIP Boss Tray!
  completedSteps: number;
  customerVi: string;
  customerEn: string;
  noteVi: string;
  noteEn: string;
  isVipBoss: boolean;
  patienceMax: number;
  patienceLeft: number;
}

const CUSTOMERS = [
  { vi: 'Anh Minh · Bàn 2', en: 'Minh · Table 2' },
  { vi: 'Chị Lan · Mang đi', en: 'Lan · Takeaway' },
  { vi: 'Bạn Huy · Quầy Bar', en: 'Huy · Bar Counter' },
  { vi: 'Cô Thảo · Hàng Xóm', en: 'Thao · Neighbor' },
  { vi: 'Team Văn Phòng · Gấp', en: 'Office Team · Express' },
];

const BOSS_CUSTOMERS = [
  { vi: 'GIÁM KHẢO ẨM THỰC VIP', en: 'VIP FOOD CRITIC BOSS' },
  { vi: 'ĐOÀN KHÁCH ROAR GOLD', en: 'ROAR GOLD EXECUTIVE TRAY' },
];

const NOTES = [
  { vi: 'Ít ngọt · Đá riêng', en: 'Less sweet · Ice side' },
  { vi: 'Đậm gu Tây Nguyên', en: 'Extra bold roast' },
  { vi: 'Giao nóng nội khu', en: 'Hot local order' },
  { vi: 'Chuẩn vị ROAR', en: 'ROAR signature' },
];

function createTicket(seqId: number, shift: number): OrderTicket {
  const isVipBoss = seqId % 5 === 0;
  const trayCount = isVipBoss ? (shift >= 3 ? 3 : 2) : shift >= 3 && Math.random() < 0.3 ? 2 : 1;
  const drinks: number[] = [];
  for (let i = 0; i < trayCount; i++) {
    drinks.push(Math.floor(Math.random() * MENU_DRINKS.length));
  }
  const cust = isVipBoss
    ? BOSS_CUSTOMERS[Math.floor(Math.random() * BOSS_CUSTOMERS.length)]
    : CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
  const note = NOTES[Math.floor(Math.random() * NOTES.length)];
  const basePatience = isVipBoss ? 12 : shift === 1 ? 10 : shift === 2 ? 8.5 : 7.5;

  return {
    id: seqId,
    drinks,
    completedSteps: 0,
    customerVi: cust.vi,
    customerEn: cust.en,
    noteVi: isVipBoss ? `Khay VIP ${trayCount} ly liên tiếp` : note.vi,
    noteEn: isVipBoss ? `VIP ${trayCount}-drink combo tray` : note.en,
    isVipBoss,
    patienceMax: basePatience,
    patienceLeft: basePatience,
  };
}

function playBeep(freq: number, dur = 0.08, type: OscillatorType = 'triangle', muted = false) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
    window.setTimeout(() => ctx.close().catch(() => {}), (dur + 0.05) * 1000);
  } catch {}
}

const MATCH_SECONDS = 60;

export const RoarBaristaOrderRushGame: React.FC<GameProps> = ({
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
  const vi = lang === 'vi';
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [mode, setMode] = useState<'demo' | 'real'>('demo');
  const [muted, setMuted] = useState(false);

  const [timeLeft, setTimeLeft] = useState(MATCH_SECONDS);
  const [lives, setLives] = useState(3);
  const [shift, setShift] = useState(1);
  const [queue, setQueue] = useState<OrderTicket[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [served, setServed] = useState(0);
  const [vipCleared, setVipCleared] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [feverGauge, setFeverGauge] = useState(0);
  const [freezeSec, setFreezeSec] = useState(0);
  const [goldenSec, setGoldenSec] = useState(0);
  const [freezeUses, setFreezeUses] = useState(1);
  const [turboUses, setTurboUses] = useState(1);
  const [goldenUses, setGoldenUses] = useState(1);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const nextTicketIdRef = useRef(1);
  const scoreRef = useRef(0);
  const servedRef = useRef(0);
  const shiftRef = useRef(1);

  const minWin = config?.min_score_to_win ?? 450;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  const finishMatch = useCallback(() => {
    setPhase('GAME_OVER');
    const finalScore = scoreRef.current;
    if (finalScore >= minWin) {
      setShowFireworks(true);
      playBeep(659, 0.14, 'triangle', muted);
      window.setTimeout(() => playBeep(880, 0.22, 'triangle', muted), 130);
    } else {
      playBeep(220, 0.2, 'sawtooth', muted);
    }
    onSaveProgress?.({
      currentLevel: Math.max(1, shiftRef.current),
      maxLevel: Math.max(savedProgress?.max_level ?? 1, shiftRef.current),
      bestScore: Math.max(savedProgress?.best_score ?? 0, finalScore),
      incrementPlay: true,
    });
  }, [minWin, muted, onSaveProgress, savedProgress]);

  // 200ms smooth game loop for shift clock, skill buffs, and live customer patience bars
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setGoldenSec((g) => Math.max(0, Number((g - 0.2).toFixed(1))));
      setFreezeSec((f) => {
        if (f > 0) return Math.max(0, Number((f - 0.2).toFixed(1)));
        // Clock & patience tick only when not frozen
        setTimeLeft((prev) => {
          const next = Number((prev - 0.2).toFixed(1));
          if (next <= 0) {
            window.setTimeout(finishMatch, 0);
            return 0;
          }
          return next;
        });

        setQueue((prev) => {
          if (prev.length === 0) return prev;
          const head = prev[0];
          const nextPatience = Number((head.patienceLeft - 0.2).toFixed(1));
          if (nextPatience <= 0) {
            // Customer lost patience!
            setCombo(0);
            setMistakes((m) => m + 1);
            setFeedback({
              text: vi ? 'Khách hết kiên nhẫn! -1 Sao quán' : 'Customer walked out! -1 Star',
              ok: false,
            });
            playBeep(165, 0.18, 'sawtooth', muted);
            setLives((lv) => {
              const rem = lv - 1;
              if (rem <= 0) window.setTimeout(finishMatch, 0);
              return Math.max(0, rem);
            });
            return [...prev.slice(1), createTicket(nextTicketIdRef.current++, shiftRef.current)];
          }
          return [{ ...head, patienceLeft: nextPatience }, ...prev.slice(1)];
        });
        return 0;
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, finishMatch, muted, vi]);

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    nextTicketIdRef.current = 1;
    shiftRef.current = 1;
    const initialQueue = [
      createTicket(nextTicketIdRef.current++, 1),
      createTicket(nextTicketIdRef.current++, 1),
      createTicket(nextTicketIdRef.current++, 1),
    ];
    scoreRef.current = 0;
    servedRef.current = 0;
    setMode(playMode);
    setQueue(initialQueue);
    setTimeLeft(MATCH_SECONDS);
    setLives(3);
    setShift(1);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setServed(0);
    setVipCleared(0);
    setMistakes(0);
    setFeverGauge(0);
    setFreezeSec(0);
    setGoldenSec(0);
    setFreezeUses(1);
    setTurboUses(1);
    setGoldenUses(1);
    setFeedback(null);
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
    playBeep(523, 0.08, 'triangle', muted);
  };

  const completeActiveTicket = useCallback(
    (active: OrderTicket, bonusMult = 1) => {
      const nextCombo = combo + 1;
      const comboMult = nextCombo >= 12 ? 4 : nextCombo >= 7 ? 3 : nextCombo >= 3 ? 2 : 1;
      const goldenMult = goldenSec > 0 ? 2 : 1;
      const basePts = active.isVipBoss ? 85 * active.drinks.length : 25 * active.drinks.length;
      const patienceBonus = Math.round((active.patienceLeft / active.patienceMax) * 20);
      const earned = (basePts + patienceBonus) * comboMult * goldenMult * bonusMult;

      scoreRef.current += earned;
      servedRef.current += 1;
      setScore(scoreRef.current);
      setServed(servedRef.current);
      setCombo(nextCombo);
      setMaxCombo((m) => Math.max(m, nextCombo));
      if (active.isVipBoss) {
        setVipCleared((v) => v + 1);
      }

      // Escalate shift every 7 served orders (Shift 1 -> Shift 2 -> Shift 3 Boss Rush)
      const nextShift = servedRef.current >= 14 ? 3 : servedRef.current >= 7 ? 2 : 1;
      if (nextShift > shiftRef.current) {
        shiftRef.current = nextShift;
        setShift(nextShift);
        setTimeLeft((t) => Math.min(MATCH_SECONDS, t + 6));
        setFreezeUses((u) => u + 1);
      }

      // Recharge Fever Gauge -> grants +1 Turbo skill when hitting 100%!
      setFeverGauge((g) => {
        const nextG = g + (active.isVipBoss ? 35 : 20);
        if (nextG >= 100) {
          setTurboUses((u) => u + 1);
          return 0;
        }
        return nextG;
      });

      setFeedback({
        text: `+${earned}đ${active.isVipBoss ? ' ★ VIP BOSS!' : ''}${goldenMult > 1 ? ' · ×2 GOLD' : ''}`,
        ok: true,
      });
      playBeep(active.isVipBoss ? 784 : 520 + Math.min(nextCombo, 10) * 30, 0.09, 'triangle', muted);
      setQueue((prev) => [...prev.slice(1), createTicket(nextTicketIdRef.current++, shiftRef.current)]);
    },
    [combo, goldenSec, muted]
  );

  const handleServeDrink = useCallback(
    (drinkId: number) => {
      if (phase !== 'PLAYING' || queue.length === 0) return;
      const active = queue[0];
      const expectedDrinkId = active.drinks[active.completedSteps];

      if (expectedDrinkId === drinkId) {
        const nextStep = active.completedSteps + 1;
        if (nextStep >= active.drinks.length) {
          completeActiveTicket(active, 1);
        } else {
          // Multi-drink tray step completed!
          playBeep(580, 0.06, 'triangle', muted);
          setQueue((prev) => [{ ...prev[0], completedSteps: nextStep }, ...prev.slice(1)]);
          setFeedback({
            text: vi
              ? `Xong ly ${nextStep}/${active.drinks.length} — tiếp ly kế!`
              : `Cup ${nextStep}/${active.drinks.length} ready — next cup!`,
            ok: true,
          });
        }
      } else {
        setCombo(0);
        setMistakes((m) => m + 1);
        scoreRef.current = Math.max(0, scoreRef.current - 15);
        setScore(scoreRef.current);
        setFeedback({
          text: vi ? 'Nhầm món! -15đ & mất chuỗi combo' : 'Wrong drink! -15 pts & combo reset',
          ok: false,
        });
        playBeep(175, 0.14, 'sawtooth', muted);
      }
    },
    [phase, queue, completeActiveTicket, muted, vi]
  );

  // Active Barista Skills (Q / W / E)
  const triggerFreezeSkill = useCallback(() => {
    if (phase !== 'PLAYING' || freezeUses <= 0) return;
    setFreezeUses((u) => u - 1);
    setFreezeSec(6);
    setFeedback({ text: vi ? 'Đóng băng thời gian & kiên nhẫn 6 giây!' : 'Clock & patience frozen for 6s!', ok: true });
    playBeep(880, 0.15, 'sine', muted);
  }, [phase, freezeUses, muted, vi]);

  const triggerTurboSkill = useCallback(() => {
    if (phase !== 'PLAYING' || turboUses <= 0 || queue.length === 0) return;
    setTurboUses((u) => u - 1);
    completeActiveTicket(queue[0], 2);
  }, [phase, turboUses, queue, completeActiveTicket]);

  const triggerGoldenSkill = useCallback(() => {
    if (phase !== 'PLAYING' || goldenUses <= 0) return;
    setGoldenUses((u) => u - 1);
    setGoldenSec(8);
    setFeedback({ text: vi ? 'Kích hoạt Giờ Vàng ×2 điểm trong 8 giây!' : 'Golden Hour ×2 Score for 8s!', ok: true });
    playBeep(700, 0.14, 'triangle', muted);
  }, [phase, goldenUses, muted, vi]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      const lower = e.key.toLowerCase();
      if (lower === 'q') {
        triggerFreezeSkill();
        return;
      }
      if (lower === 'w') {
        triggerTurboSkill();
        return;
      }
      if (lower === 'e') {
        triggerGoldenSkill();
        return;
      }
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < MENU_DRINKS.length) {
        handleServeDrink(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, handleServeDrink, triggerFreezeSkill, triggerTurboSkill, triggerGoldenSkill]);

  const handleClaimReward = async () => {
    if (claiming || rewardClaimed) return;
    if (mode === 'demo') {
      const sample = rewards[Math.floor(Math.random() * Math.max(1, rewards.length))];
      if (sample) onDemoResult(sample);
      setRewardClaimed(true);
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, score);
      setRewardClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const activeTicket = queue[0];
  const nextTicket = queue[1];
  const accuracy = served + mistakes > 0 ? Math.round((served / (served + mistakes)) * 100) : 100;
  const multiplier = (combo >= 12 ? 4 : combo >= 7 ? 3 : combo >= 3 ? 2 : 1) * (goldenSec > 0 ? 2 : 1);
  const shiftLabel =
    shift === 1
      ? vi
        ? 'Ca 1 · Sáng Sớm'
        : 'Shift 1 · Morning'
      : shift === 2
      ? vi
        ? 'Ca 2 · Cao Điểm Trưa'
        : 'Shift 2 · Lunch Peak'
      : vi
        ? 'Ca 3 · VIP & Giám Khảo'
        : 'Shift 3 · VIP Critic Rush';

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#1A130D] via-[#261B13] to-[#120D09] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[550px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#E3B873] font-medium">
            {vi
              ? `${shiftLabel} · Phím 1–6 Ra Món · Q/W/E Kỹ Năng Barista`
              : `${shiftLabel} · Keys 1–6 Serve · Q/W/E Barista Skills`}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Barista 3 Ca Cao Điểm (Order Rush RPG)' : 'ROAR Barista 3-Shift Rush RPG'}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          <span className="inline-flex items-center gap-0.5 text-rose-400">
            {[0, 1, 2].map((i) => (
              <Heart key={i} className={`w-3.5 h-3.5 ${i < lives ? 'fill-rose-400' : 'opacity-25'}`} />
            ))}
          </span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span className={`inline-flex items-center gap-1 ${freezeSec > 0 ? 'text-sky-300 font-bold' : timeLeft <= 12 ? 'text-rose-300 font-bold' : 'text-white'}`}>
            <Timer className="w-3.5 h-3.5" />
            {Math.ceil(timeLeft)}s
          </span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>
            {vi ? 'Điểm' : 'Score'}: <strong className="text-[#E3B873]">{score}</strong>
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Toggle Sound"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {phase === 'TITLE_MENU' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#C6A667] to-[#8C6A29] text-[#18110B] flex items-center justify-center shadow-xl">
            <Coffee className="w-8 h-8" />
          </div>
          <div className="max-w-xl space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi
                ? 'Vượt 3 Ca Cao Điểm · Phục Vụ Khay VIP & Kích Hoạt 3 Kỹ Năng Barista'
                : 'Conquer 3 Café Shifts · Serve VIP Trays & Master 3 Active Barista Skills'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Mỗi khách có thanh kiên nhẫn giảm dần; cứ 5 đơn sẽ xuất hiện Khay Giám Khảo VIP 2–3 ly thưởng điểm cực lớn! Sử dụng 3 tuyệt kỹ: [Q] Đóng Băng 6s · [W] Ra Món Thần Tốc ×2 · [E] Giờ Vàng ×2. Đạt ${minWin}+ điểm nhận quà!`
                : `Every ticket has a live patience bar, and every 5th order spawns a multi-drink VIP Critic Boss tray! Trigger [Q] Ice Freeze, [W] Turbo Brew ×2, and [E] Golden Hour ×2. Score ${minWin}+ to claim rewards!`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame('real')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {remainingFreeToday > 0
                  ? vi
                    ? `Vào Ca Săn Quà (Còn ${remainingFreeToday} lượt)`
                    : `Start Shift (${remainingFreeToday} free)`
                  : vi
                    ? `Vào Ca Săn Quà (${extraCost}đ · Ví ${userPoints}đ)`
                    : `Start Shift (${extraCost} pts)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => startGame('demo')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Luyện Ca Miễn Phí' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'PLAYING' && activeTicket && (
        <div className="flex-1 flex flex-col justify-between gap-3.5">
          {/* Combo + Fever Gauge + Feedback */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                <Flame className="w-3.5 h-3.5" />
                Combo {combo} · ×{multiplier}
              </span>
              <span className="text-white/70">
                {vi ? 'Nạp Turbo' : 'Turbo Charge'}: <strong className="text-emerald-300">{feverGauge}%</strong>
              </span>
              {goldenSec > 0 && (
                <span className="text-[#FDE68A] font-bold">
                  {vi ? `GIỜ VÀNG ${Math.ceil(goldenSec)}s` : `GOLDEN ${Math.ceil(goldenSec)}s`}
                </span>
              )}
            </div>
            {feedback && (
              <span className={`font-bold ${feedback.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                {feedback.text}
              </span>
            )}
          </div>

          {/* 3 Active Barista Skills Bar */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={freezeUses <= 0}
              onClick={triggerFreezeSkill}
              className="px-2.5 py-2 rounded-xl border border-sky-400/35 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-35 text-xs font-bold text-sky-100 flex items-center justify-between gap-1 cursor-pointer transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Snowflake className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="truncate">{vi ? '[Q] Đóng Băng' : '[Q] Freeze'}</span>
              </span>
              <span className="font-mono text-sky-200">{freezeUses}</span>
            </button>

            <button
              type="button"
              disabled={turboUses <= 0}
              onClick={triggerTurboSkill}
              className="px-2.5 py-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-35 text-xs font-bold text-emerald-100 flex items-center justify-between gap-1 cursor-pointer transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Zap className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="truncate">{vi ? '[W] Turbo ×2' : '[W] Turbo ×2'}</span>
              </span>
              <span className="font-mono text-emerald-200">{turboUses}</span>
            </button>

            <button
              type="button"
              disabled={goldenUses <= 0}
              onClick={triggerGoldenSkill}
              className="px-2.5 py-2 rounded-xl border border-amber-400/35 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-35 text-xs font-bold text-amber-100 flex items-center justify-between gap-1 cursor-pointer transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">{vi ? '[E] Giờ Vàng' : '[E] Golden ×2'}</span>
              </span>
              <span className="font-mono text-amber-200">{goldenUses}</span>
            </button>
          </div>

          {/* Active Order Ticket (Supports Multi-Drink VIP Trays + Live Patience Bar) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
            <div
              className={`sm:col-span-8 rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 shadow-xl ${
                activeTicket.isVipBoss
                  ? 'bg-gradient-to-br from-[#3D250F] via-[#2B1707] to-[#1D0F04] border-[#F59E0B]'
                  : 'bg-[#FAF5E8] text-[#1A130D] border-[#C6A667]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase tracking-wider">
                <span className={activeTicket.isVipBoss ? 'text-[#FCD34D]' : 'text-[#00552B]'}>
                  {activeTicket.isVipBoss
                    ? vi
                      ? `★ KHAY VIP BOSS (${activeTicket.drinks.length} LY)`
                      : `★ VIP BOSS TRAY (${activeTicket.drinks.length} CUPS)`
                    : vi
                      ? 'PHIẾU ORDER HIỆN TẠI'
                      : 'ACTIVE ORDER TICKET'}
                </span>
                <span className={activeTicket.isVipBoss ? 'text-white/75' : 'text-[#1A130D]/60'}>
                  #{activeTicket.id} · {Math.ceil(activeTicket.patienceLeft)}s
                </span>
              </div>

              {/* Drink Sequence Chips */}
              <div className="flex flex-wrap items-center gap-2">
                {activeTicket.drinks.map((dId, stepIdx) => {
                  const drink = MENU_DRINKS[dId];
                  const done = stepIdx < activeTicket.completedSteps;
                  const current = stepIdx === activeTicket.completedSteps;
                  return (
                    <div
                      key={stepIdx}
                      className={`px-3 py-2 rounded-xl border text-sm font-black transition-all ${
                        done
                          ? 'bg-emerald-600/25 border-emerald-500 text-emerald-600 dark:text-emerald-300 line-through opacity-70'
                          : current
                          ? activeTicket.isVipBoss
                            ? 'bg-[#C6A667] text-[#111] border-[#FDE68A] scale-[1.03]'
                            : 'bg-[#00552B] text-white border-[#00552B] scale-[1.03]'
                          : activeTicket.isVipBoss
                          ? 'bg-white/10 text-white/75 border-white/15'
                          : 'bg-black/5 text-[#1A130D]/60 border-black/10'
                      }`}
                    >
                      [{drink.keyHint}] {vi ? drink.nameVi : drink.nameEn}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <p className={`text-xs font-medium ${activeTicket.isVipBoss ? 'text-white/80' : 'text-[#1A130D]/70'}`}>
                  {vi ? activeTicket.customerVi : activeTicket.customerEn} · {vi ? activeTicket.noteVi : activeTicket.noteEn}
                </p>
                {/* Live Patience Bar */}
                <div className="h-2 rounded-full bg-black/15 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      freezeSec > 0
                        ? 'bg-sky-400'
                        : activeTicket.patienceLeft / activeTicket.patienceMax < 0.3
                        ? 'bg-rose-500'
                        : activeTicket.patienceLeft / activeTicket.patienceMax < 0.6
                        ? 'bg-amber-400'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, (activeTicket.patienceLeft / activeTicket.patienceMax) * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            {nextTicket && (
              <div className="sm:col-span-4 rounded-2xl p-3.5 bg-white/6 border border-white/12 flex flex-col justify-center gap-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-white/55">
                  {nextTicket.isVipBoss ? (vi ? '★ Kế tiếp: KHAY VIP!' : '★ Next: VIP BOSS!') : vi ? 'Kế tiếp trong hàng chờ' : 'Up Next'}
                </span>
                <p className="text-sm font-bold text-[#F3D79B]">
                  {nextTicket.drinks.map((d) => (vi ? MENU_DRINKS[d].nameVi : MENU_DRINKS[d].nameEn)).join(' + ')}
                </p>
                <p className="text-[11px] text-white/60">
                  {vi ? nextTicket.customerVi : nextTicket.customerEn}
                </p>
              </div>
            )}
          </div>

          {/* 6-Button Barista Quick Serve Pad */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {MENU_DRINKS.map((drink) => (
              <button
                key={drink.id}
                type="button"
                onClick={() => handleServeDrink(drink.id)}
                className={`min-h-[66px] rounded-xl border-2 px-3 py-2.5 text-left transition-transform active:scale-95 hover:brightness-115 cursor-pointer flex flex-col justify-between ${drink.accent}`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-white/75">
                  <span>{drink.code}</span>
                  <span className="px-1.5 py-0.5 rounded bg-black/30">[{drink.keyHint}]</span>
                </div>
                <span className="text-xs sm:text-sm font-bold text-white leading-tight mt-1">
                  {vi ? drink.nameVi : drink.nameEn}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            <Trophy className="w-7 h-7 text-[#C6A667]" />
          </div>
          <div className="space-y-1">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {score >= minWin
                ? vi
                  ? 'Bậc Thầy Quầy Bar 3 Ca Cao Điểm!'
                  : '3-Shift Master Barista!'
                : vi
                  ? 'Kết Thúc Ca Làm Việc!'
                  : 'Rush Shift Complete!'}
            </h4>
            <p className="text-sm text-white/80 font-mono tabular-nums">
              {vi
                ? `Phục vụ ${served} đơn · ${vipCleared} khay VIP · Chính xác ${accuracy}% · Combo ×${maxCombo}`
                : `Served ${served} orders · ${vipCleared} VIP trays · ${accuracy}% accuracy · Best Combo ×${maxCombo}`}
            </p>
            <p className="text-xl font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Tổng điểm' : 'Total Score'}: {score} ({vi ? `Kỷ lục ${bestScore}` : `Best ${bestScore}`})
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {score >= minWin && !rewardClaimed && (
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaimReward}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (vi ? 'Đang mở quà...' : 'Claiming...') : vi ? 'Nhận Thưởng ROAR' : 'Claim Reward'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => startGame(mode)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer border border-white/15"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{vi ? 'Chơi Ca Mới' : 'Play Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

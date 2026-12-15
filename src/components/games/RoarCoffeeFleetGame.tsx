import React, { useCallback, useState } from 'react';
import {
  Anchor,
  Crosshair,
  Flame,
  Gift,
  Play,
  Radar,
  RotateCcw,
  Shield,
  Sparkles,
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
type CellState = 'hidden' | 'miss' | 'hit' | 'sunk';
type WeaponMode = 'cannon' | 'salvo' | 'radar';
type FleetDifficulty = 'sailor' | 'admiral' | 'grandmaster';

interface ShipSpec {
  id: number;
  nameVi: string;
  nameEn: string;
  size: number;
  cells: number[];
}

const GRID = 7;

const DIFFICULTY_CFG: Record<
  FleetDifficulty,
  {
    labelVi: string;
    labelEn: string;
    shots: number;
    hullMax: number;
    salvos: number;
    radars: number;
    shields: number;
    counterChance: number;
    multiplier: number;
  }
> = {
  sailor: {
    labelVi: 'Thủy Thủ',
    labelEn: 'Sailor',
    shots: 28,
    hullMax: 6,
    salvos: 2,
    radars: 2,
    shields: 2,
    counterChance: 0.25,
    multiplier: 1.0,
  },
  admiral: {
    labelVi: 'Đô Đốc',
    labelEn: 'Admiral',
    shots: 24,
    hullMax: 5,
    salvos: 2,
    radars: 2,
    shields: 2,
    counterChance: 0.42,
    multiplier: 1.35,
  },
  grandmaster: {
    labelVi: 'Đại Đô Đốc',
    labelEn: 'Grand Admiral',
    shots: 21,
    hullMax: 4,
    salvos: 1,
    radars: 2,
    shields: 1,
    counterChance: 0.58,
    multiplier: 1.75,
  },
};

const SHIP_DEFS = [
  { id: 1, nameVi: 'Soái Hạm Rang Xay', nameEn: 'Roaster Flagship', size: 4 },
  { id: 2, nameVi: 'Tàu Khu Trục Espresso', nameEn: 'Espresso Frigate', size: 3 },
  { id: 3, nameVi: 'Thuyền Buồm Arabica', nameEn: 'Arabica Brig', size: 2 },
  { id: 4, nameVi: 'Ca-nô Phin Đồng', nameEn: 'Phin Sloop', size: 2 },
];

function playNavalTone(freq: number, duration = 0.14, muted = false, wave: OscillatorType = 'sine') {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    window.setTimeout(() => ctx.close().catch(() => {}), (duration + 0.08) * 1000);
  } catch {}
}

function generateFleet(): ShipSpec[] {
  const occupied = new Set<number>();
  const placed: ShipSpec[] = [];

  for (const def of SHIP_DEFS) {
    let ok = false;
    for (let attempt = 0; attempt < 200; attempt++) {
      const horiz = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (horiz ? GRID : GRID - def.size + 1));
      const c = Math.floor(Math.random() * (horiz ? GRID - def.size + 1 : GRID));
      const cells: number[] = [];
      let clash = false;
      for (let i = 0; i < def.size; i++) {
        const idx = (horiz ? r : r + i) * GRID + (horiz ? c + i : c);
        if (occupied.has(idx)) {
          clash = true;
          break;
        }
        cells.push(idx);
      }
      if (!clash) {
        cells.forEach((idx) => occupied.add(idx));
        placed.push({ ...def, cells });
        ok = true;
        break;
      }
    }
    if (!ok) return generateFleet();
  }
  return placed;
}

export const RoarCoffeeFleetGame: React.FC<GameProps> = ({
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
  const [difficulty, setDifficulty] = useState<FleetDifficulty>('admiral');
  const [muted, setMuted] = useState(false);

  const [ships, setShips] = useState<ShipSpec[]>([]);
  const [board, setBoard] = useState<CellState[]>(Array(GRID * GRID).fill('hidden'));
  const [shotsLeft, setShotsLeft] = useState(24);
  const [hullHp, setHullHp] = useState(5);
  const [hullMax, setHullMax] = useState(5);
  const [weapon, setWeapon] = useState<WeaponMode>('cannon');
  const [salvoUses, setSalvoUses] = useState(2);
  const [radarUses, setRadarUses] = useState(2);
  const [shieldUses, setShieldUses] = useState(2);
  const [shieldActive, setShieldActive] = useState(false);
  const [radarHint, setRadarHint] = useState<string>('');
  const [radarArea, setRadarArea] = useState<number[]>([]);
  const [lastBlastCells, setLastBlastCells] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [battleLog, setBattleLog] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const minWin = config?.min_score_to_win ?? 420;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);
  const diffCfg = DIFFICULTY_CFG[difficulty];

  const pushLog = useCallback((entry: string) => {
    setBattleLog((prev) => [entry, ...prev].slice(0, 4));
  }, []);

  const startGame = (playMode: 'demo' | 'real', selectedDiff = difficulty) => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    const cfg = DIFFICULTY_CFG[selectedDiff];
    setMode(playMode);
    setDifficulty(selectedDiff);
    setShips(generateFleet());
    setBoard(Array(GRID * GRID).fill('hidden'));
    setShotsLeft(cfg.shots);
    setHullHp(cfg.hullMax);
    setHullMax(cfg.hullMax);
    setWeapon('cannon');
    setSalvoUses(cfg.salvos);
    setRadarUses(cfg.radars);
    setShieldUses(cfg.shields);
    setShieldActive(false);
    setRadarHint('');
    setRadarArea([]);
    setLastBlastCells([]);
    setScore(0);
    setStreak(0);
    setBattleLog([]);
    setStatusMsg(
      vi
        ? `Cấp ${cfg.labelVi} (×${cfg.multiplier}): Dùng Pháo Đơn, Oanh Tạc 3 ô, Radar 3×3 & Khiên Khói tiêu diệt 4 chiến hạm!`
        : `${cfg.labelEn} (×${cfg.multiplier}): Combine Single Cannon, 3-Tile Broadside Salvo, Sonar & Smoke Shield!`
    );
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
  };

  const finishGame = useCallback(
    (rawScore: number, won: boolean, remainingShots: number, remainingHull: number) => {
      const cfg = DIFFICULTY_CFG[difficulty];
      const baseTotal = won
        ? rawScore + remainingShots * 20 + remainingHull * 30 + 180
        : rawScore;
      const total = Math.round(baseTotal * cfg.multiplier);
      setScore(total);
      setPhase('GAME_OVER');
      setStatusMsg(
        won
          ? vi
            ? `Toàn thắng cấp ${cfg.labelVi}! Đánh chìm 4/4 chiến hạm · Còn ${remainingHull}/${cfg.hullMax} giáp & ${remainingShots} pháo.`
            : `${cfg.labelEn} Victory! All 4 ships sunk with ${remainingHull}/${cfg.hullMax} hull & ${remainingShots} shots left.`
          : remainingHull <= 0
          ? vi
            ? 'Soái hạm ROAR hết giáp trước hỏa lực phản công! Thử kích hoạt Khiên Khói ở trận sau.'
            : 'Your ROAR flagship hull breached! Deploy Smoke Shields against enemy counter-fire.'
          : vi
            ? 'Hết đạn pháo! Vị trí các chiến hạm địch còn sống đã được hé lộ.'
            : 'Out of shells! Surviving enemy ship positions revealed.'
      );
      if (total >= minWin) {
        setShowFireworks(true);
        playNavalTone(660, 0.16, muted, 'triangle');
        window.setTimeout(() => playNavalTone(880, 0.25, muted, 'triangle'), 130);
      } else {
        playNavalTone(185, 0.25, muted, 'sawtooth');
      }
      onSaveProgress?.({
        currentLevel: won ? (difficulty === 'grandmaster' ? 4 : difficulty === 'admiral' ? 3 : 2) : 1,
        maxLevel: Math.max(
          savedProgress?.max_level ?? 1,
          won ? (difficulty === 'grandmaster' ? 4 : difficulty === 'admiral' ? 3 : 2) : 1
        ),
        bestScore: Math.max(savedProgress?.best_score ?? 0, total),
        incrementPlay: true,
      });
    },
    [difficulty, minWin, muted, onSaveProgress, savedProgress, vi]
  );

  const handleActivateShield = () => {
    if (phase !== 'PLAYING' || shieldUses <= 0 || shieldActive) return;
    setShieldActive(true);
    setShieldUses((u) => u - 1);
    const msg = vi
      ? 'Đã bật Khiên Khói! Chặn hoàn toàn loạt pháo phản công tiếp theo.'
      : 'Smoke Shield armed! Blocks the next enemy counter-volley.';
    setStatusMsg(msg);
    pushLog(msg);
    playNavalTone(520, 0.16, muted, 'sine');
  };

  const handleCellClick = (idx: number) => {
    if (phase !== 'PLAYING') return;

    // Weapon 1: 3x3 Sonar Scan
    if (weapon === 'radar' && radarUses > 0) {
      const r0 = Math.floor(idx / GRID);
      const c0 = idx % GRID;
      const area: number[] = [];
      let detected = 0;
      const shipSet = new Set(ships.flatMap((s) => s.cells));
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r0 + dr;
          const nc = c0 + dc;
          if (nr >= 0 && nr < GRID && nc >= 0 && nc < GRID) {
            const ni = nr * GRID + nc;
            area.push(ni);
            if (shipSet.has(ni) && board[ni] === 'hidden') detected += 1;
          }
        }
      }
      setRadarArea(area);
      setRadarUses((u) => u - 1);
      setWeapon('cannon');
      const hint = vi
        ? `Radar 3×3: Phát hiện ${detected} đốt thân tàu chưa trúng trong vùng sáng!`
        : `3×3 Sonar: Detected ${detected} unhit hull tiles in highlighted sector!`;
      setRadarHint(hint);
      pushLog(hint);
      playNavalTone(740, 0.22, muted, 'sine');
      return;
    }

    // Build target tile list (Single Cannon vs 3-Tile Broadside Salvo)
    const r0 = Math.floor(idx / GRID);
    const c0 = idx % GRID;
    let targetCells: number[] = [idx];
    const isSalvo = weapon === 'salvo' && salvoUses > 0;

    if (isSalvo) {
      const candidateCols = [c0 - 1, c0, c0 + 1].filter((c) => c >= 0 && c < GRID);
      targetCells = candidateCols.map((c) => r0 * GRID + c).filter((i) => board[i] === 'hidden');
      if (targetCells.length === 0) return;
      setSalvoUses((u) => u - 1);
      setWeapon('cannon');
    } else if (board[idx] !== 'hidden') {
      return;
    }

    const nextBoard = [...board];
    const nextShots = shotsLeft - 1;
    setRadarArea([]);
    setLastBlastCells(targetCells);

    let hitCount = 0;
    let gainedTotal = 0;
    let sunkNames: string[] = [];
    let runningStreak = streak;

    for (const cellIdx of targetCells) {
      const hitShip = ships.find((s) => s.cells.includes(cellIdx));
      if (hitShip) {
        hitCount += 1;
        runningStreak += 1;
        nextBoard[cellIdx] = 'hit';
        const mult = Math.min(4, 1 + Math.floor((runningStreak - 1) / 2));
        gainedTotal += 45 * mult;

        const isSunk = hitShip.cells.every((c) => nextBoard[c] === 'hit' || nextBoard[c] === 'sunk');
        if (isSunk) {
          hitShip.cells.forEach((c) => {
            nextBoard[c] = 'sunk';
          });
          gainedTotal += hitShip.size * 30;
          sunkNames.push(vi ? hitShip.nameVi : hitShip.nameEn);
        }
      } else {
        nextBoard[cellIdx] = 'miss';
      }
    }

    let nextHull = hullHp;
    let nextShield = shieldActive;
    let counterNote = '';

    if (hitCount > 0) {
      const msg =
        sunkNames.length > 0
          ? vi
            ? `ĐÁNH CHÌM ${sunkNames.join(', ')}! (+${gainedTotal}đ · Chuỗi ×${runningStreak})`
            : `SUNK ${sunkNames.join(', ')}! (+${gainedTotal} pts · Streak ×${runningStreak})`
          : vi
            ? `${isSalvo ? 'Oanh tạc' : 'Bắn'} trúng ${hitCount} đốt tàu! +${gainedTotal}đ (Combo ×${runningStreak})`
            : `${isSalvo ? 'Salvo' : 'Cannon'} hit ${hitCount} hull(s)! +${gainedTotal} pts (Combo ×${runningStreak})`;
      setStatusMsg(msg);
      pushLog(msg);
      playNavalTone(sunkNames.length > 0 ? 660 : 480 + runningStreak * 28, 0.16, muted, 'triangle');
    } else {
      runningStreak = 0;
      // Enemy Armada counter-volley chance on miss!
      if (Math.random() < diffCfg.counterChance) {
        if (nextShield) {
          nextShield = false;
          counterNote = vi
            ? ' · Khiên Khói chặn gọn pháo phản công!'
            : ' · Smoke Shield blocked enemy counter-fire!';
          playNavalTone(620, 0.15, muted, 'sine');
        } else {
          nextHull = Math.max(0, nextHull - 1);
          counterNote = vi
            ? ` · Địch phản công! Giáp còn ${nextHull}/${hullMax}`
            : ` · Enemy counter-hit! Hull ${nextHull}/${hullMax}`;
          playNavalTone(150, 0.22, muted, 'sawtooth');
        }
      } else {
        playNavalTone(220, 0.12, muted, 'sine');
      }
      const msg = (vi ? 'Đạn rơi xuống biển' : 'Splash! Missed target') + counterNote;
      setStatusMsg(msg);
      pushLog(msg);
    }

    const nextScore = score + gainedTotal;
    setBoard(nextBoard);
    setShotsLeft(nextShots);
    setHullHp(nextHull);
    setShieldActive(nextShield);
    setStreak(runningStreak);
    setScore(nextScore);

    const allSunk = ships.every((s) => s.cells.every((c) => nextBoard[c] === 'sunk'));
    if (allSunk) {
      finishGame(nextScore, true, nextShots, nextHull);
    } else if (nextHull <= 0 || nextShots <= 0) {
      finishGame(nextScore, false, nextShots, nextHull);
    }
  };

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

  const sunkCount = ships.filter((s) => s.cells.every((c) => board[c] === 'sunk')).length;
  const allShipCells = new Set(ships.flatMap((s) => s.cells));

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#071824] via-[#0B2538] to-[#051019] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[540px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi
              ? 'Hải Chiến Chiến Thuật · Oanh Tạc 3 Ô · Radar 3×3 · Khiên Khói'
              : 'Tactical Naval Warfare · Broadside Salvo · Sonar · Smoke Shield'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Hải Chiến Cà Phê (Armada Tactics 7×7)' : 'ROAR Coffee Armada Tactics 7×7'}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-white/80">
          <span>
            {vi ? 'Giáp' : 'Hull'}:{' '}
            <strong className={hullHp <= 1 ? 'text-rose-400' : 'text-sky-300'}>
              {hullHp}/{hullMax}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Đạn' : 'Shells'}:{' '}
            <strong className={shotsLeft <= 6 ? 'text-rose-300' : 'text-[#C6A667]'}>{shotsLeft}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Chìm' : 'Sunk'}: <strong className="text-emerald-300">{sunkCount}/4</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Điểm' : 'Score'}: <strong className="text-white">{score}</strong>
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
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-4">
          <div className="w-16 h-16 rounded-2xl bg-[#C6A667]/15 border border-[#C6A667]/50 flex items-center justify-center">
            <Anchor className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-xl space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi
                ? 'Chỉ Huy Soái Hạm ROAR — Đấu Pháo Chiến Thuật Với Hạm Đội Địch'
                : 'Command the ROAR Flagship — Tactical Naval Battle vs Enemy Armada'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Hạm đội địch có thể phản công khi bạn bắn trượt! Kết hợp Pháo Đơn, Oanh Tạc Ngang 3 ô, Radar 3×3 và Khiên Khói để bảo toàn giáp & đánh chìm 4 chiến hạm. Đạt ${minWin}+ điểm nhận quà ROAR!`
                : `Enemy ships counter-fire when you miss! Combine Single Cannon, 3-Tile Broadside Salvos, 3×3 Sonar, and Smoke Shields to protect your hull and sink all 4 ships. Score ${minWin}+ to unlock rewards!`}
            </p>
          </div>

          {/* 3 AI Difficulty Selector */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(['sailor', 'admiral', 'grandmaster'] as FleetDifficulty[]).map((d) => {
              const cfg = DIFFICULTY_CFG[d];
              const active = difficulty === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#C6A667] text-[#111] border-[#FDE68A]'
                      : 'bg-white/8 hover:bg-white/15 text-white border-white/15'
                  }`}
                >
                  {vi ? cfg.labelVi : cfg.labelEn} · ×{cfg.multiplier} ({cfg.shots} {vi ? 'đạn' : 'shots'})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame('real')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer shadow-lg whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {remainingFreeToday > 0
                  ? vi
                    ? `Xuất Kích Săn Quà (Còn ${remainingFreeToday} lượt)`
                    : `Play for Rewards (${remainingFreeToday} free)`
                  : vi
                    ? `Xuất Kích Săn Quà (${extraCost}đ · Ví ${userPoints}đ)`
                    : `Play for Rewards (${extraCost} pts)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => startGame('demo')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Luyện Chiến Thuật' : 'Practice Battle'}</span>
            </button>
          </div>
        </div>
      )}

      {(phase === 'PLAYING' || phase === 'GAME_OVER') && (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-[1fr_270px] gap-4 items-start">
          {/* Left: Ocean Grid + Status */}
          <div className="flex flex-col items-center gap-3">
            <div className="w-full max-w-[380px] space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-semibold text-[#F3D79B] truncate">{statusMsg}</span>
                {streak >= 2 && (
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-300 shrink-0">
                    <Flame className="w-3.5 h-3.5" />×{Math.min(4, 1 + Math.floor((streak - 1) / 2))}
                  </span>
                )}
              </div>
              {radarHint && <p className="text-xs text-emerald-300 font-medium">{radarHint}</p>}
            </div>

            <div className="w-full max-w-[380px] aspect-square grid grid-cols-7 gap-1.5 p-2.5 rounded-2xl bg-[#04111A] border border-white/15">
              {board.map((cell, idx) => {
                const isRadarHighlight = radarArea.includes(idx);
                const isLastBlast = lastBlastCells.includes(idx);
                const revealShip = phase === 'GAME_OVER' && cell === 'hidden' && allShipCells.has(idx);
                let cls = 'bg-[#0F2C40] hover:bg-[#19405B] border-white/10';
                let symbol = '';

                if (cell === 'miss') {
                  cls = 'bg-[#081A26] border-white/5 text-sky-300/60';
                  symbol = '•';
                } else if (cell === 'hit') {
                  cls = 'bg-amber-600/85 border-amber-300 text-white';
                  symbol = '✕';
                } else if (cell === 'sunk') {
                  cls = 'bg-rose-700/90 border-rose-300 text-white';
                  symbol = '★';
                } else if (revealShip) {
                  cls = 'bg-[#C6A667]/35 border-[#C6A667] text-[#F3D79B]';
                  symbol = '■';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={phase !== 'PLAYING' || (weapon !== 'radar' && weapon !== 'salvo' && cell !== 'hidden')}
                    onClick={() => handleCellClick(idx)}
                    className={`rounded-lg border flex items-center justify-center text-sm font-bold transition-all ${cls} ${
                      isRadarHighlight ? 'ring-2 ring-emerald-400' : isLastBlast ? 'ring-2 ring-amber-300' : ''
                    } ${phase === 'PLAYING' ? 'cursor-pointer active:scale-95' : 'cursor-default'}`}
                    aria-label={`Grid ${idx + 1}`}
                  >
                    {symbol}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Tactical Arsenal, Hull Gauge & Target Fleet */}
          <div className="space-y-3">
            {/* Flagship Hull Meter */}
            <div className="rounded-xl bg-white/[0.05] border border-white/10 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white/90">
                  {vi ? 'Giáp Soái Hạm ROAR' : 'ROAR Flagship Hull'}
                </span>
                <span className="font-mono font-bold tabular-nums text-sky-300">
                  {hullHp}/{hullMax} {shieldActive ? (vi ? '· KHIÊN BẬT' : '· SHIELDED') : ''}
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/40 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    shieldActive ? 'bg-emerald-400' : hullHp <= 1 ? 'bg-rose-500' : 'bg-sky-400'
                  }`}
                  style={{ width: `${(hullHp / Math.max(1, hullMax)) * 100}%` }}
                />
              </div>
            </div>

            {phase === 'PLAYING' ? (
              <>
                {/* 4 Tactical Weapon Controls */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWeapon('cannon')}
                    className={`px-3 py-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer transition-colors ${
                      weapon === 'cannon'
                        ? 'bg-[#C6A667] text-[#111] border-[#FDE68A]'
                        : 'bg-white/8 hover:bg-white/15 text-white border-white/12'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>{vi ? 'Pháo Đơn' : 'Cannon'}</span>
                    </div>
                    <div className="text-[10px] opacity-75 mt-0.5">{vi ? '1 ô chính xác' : '1 tile shot'}</div>
                  </button>

                  <button
                    type="button"
                    disabled={salvoUses <= 0}
                    onClick={() => setWeapon((w) => (w === 'salvo' ? 'cannon' : 'salvo'))}
                    className={`px-3 py-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer transition-colors disabled:opacity-40 ${
                      weapon === 'salvo'
                        ? 'bg-amber-400 text-[#111] border-amber-200'
                        : 'bg-white/8 hover:bg-white/15 text-white border-white/12'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5" />
                      <span>
                        {vi ? 'Oanh Tạc' : 'Salvo'} ({salvoUses})
                      </span>
                    </div>
                    <div className="text-[10px] opacity-75 mt-0.5">{vi ? 'Bắn ngang 3 ô' : '3-tile row blast'}</div>
                  </button>

                  <button
                    type="button"
                    disabled={radarUses <= 0}
                    onClick={() => setWeapon((w) => (w === 'radar' ? 'cannon' : 'radar'))}
                    className={`px-3 py-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer transition-colors disabled:opacity-40 ${
                      weapon === 'radar'
                        ? 'bg-emerald-400 text-[#052014] border-emerald-200'
                        : 'bg-white/8 hover:bg-white/15 text-white border-white/12'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Radar className="w-3.5 h-3.5" />
                      <span>Radar ({radarUses})</span>
                    </div>
                    <div className="text-[10px] opacity-75 mt-0.5">{vi ? 'Quét 3×3 ô' : '3×3 scan'}</div>
                  </button>

                  <button
                    type="button"
                    disabled={shieldUses <= 0 || shieldActive}
                    onClick={handleActivateShield}
                    className={`px-3 py-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer transition-colors disabled:opacity-40 ${
                      shieldActive
                        ? 'bg-sky-400 text-[#041824] border-sky-200'
                        : 'bg-white/8 hover:bg-white/15 text-white border-white/12'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      <span>
                        {vi ? 'Khiên' : 'Shield'} ({shieldUses})
                      </span>
                    </div>
                    <div className="text-[10px] opacity-75 mt-0.5">{vi ? 'Chặn phản công' : 'Block counter'}</div>
                  </button>
                </div>

                {/* Target Fleet Status */}
                <div className="rounded-xl bg-white/[0.05] border border-white/10 p-3 space-y-1.5">
                  <div className="text-xs font-semibold text-[#C6A667] flex items-center justify-between">
                    <span>{vi ? 'Hạm Đội Địch' : 'Enemy Fleet'}</span>
                    <span className="font-mono text-white/60">×{diffCfg.multiplier}</span>
                  </div>
                  {ships.map((s) => {
                    const isDown = s.cells.every((c) => board[c] === 'sunk');
                    return (
                      <div key={s.id} className="flex items-center justify-between text-xs">
                        <span className={isDown ? 'line-through text-white/40' : 'text-white/90'}>
                          {vi ? s.nameVi : s.nameEn}
                        </span>
                        <span className="font-mono tabular-nums text-[#C6A667]">
                          {isDown ? (vi ? 'CHÌM' : 'SUNK') : `${s.size} ô`}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Live Battle Feed */}
                {battleLog.length > 0 && (
                  <div className="rounded-xl bg-black/25 border border-white/8 p-2.5 space-y-1 text-[11px] text-white/70">
                    {battleLog.slice(0, 3).map((line, i) => (
                      <div key={i} className={i === 0 ? 'text-white font-medium' : 'opacity-70'}>
                        {line}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-2xl bg-white/[0.06] border border-[#C6A667]/40 p-4 text-center space-y-3">
                <Trophy className="w-7 h-7 text-[#C6A667] mx-auto" />
                <div className="text-lg font-bold text-[#F3D79B]">
                  {score >= minWin ? (vi ? 'Đô Đốc ROAR Toàn Thắng!' : 'Armada Commander Victory!') : vi ? 'Kết Thúc Hải Chiến' : 'Battle Ended'}
                </div>
                <div className="text-base font-mono font-bold text-[#C6A667] tabular-nums">
                  {score} {vi ? 'điểm' : 'pts'} ({vi ? `Kỷ lục ${bestScore}` : `Best ${bestScore}`})
                </div>
                <div className="flex flex-col gap-2">
                  {score >= minWin && !rewardClaimed && (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={handleClaimReward}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-xs cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{claiming ? (vi ? 'Đang mở quà...' : 'Claiming...') : vi ? 'Nhận Thưởng ROAR' : 'Claim Reward'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startGame(mode)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-xs cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{vi ? 'Ra Khơi Trận Mới' : 'New Naval Battle'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

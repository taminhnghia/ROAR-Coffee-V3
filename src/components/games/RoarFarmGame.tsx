import React, { useEffect, useMemo, useState } from 'react';
import {
  CloudRain,
  Coins,
  Droplets,
  Flame,
  Gift,
  Sparkles,
  Sprout,
  Sun,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';

interface RoarFarmGameProps {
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

type CropId = 'robusta' | 'arabica' | 'culi' | 'reserve';

interface CropSpec {
  id: CropId;
  nameVi: string;
  nameEn: string;
  originVi: string;
  emoji: string;
  seedCost: number;
  growSec: number;
  yieldCoins: number;
  yieldScore: number;
}

const CROPS: CropSpec[] = [
  { id: 'robusta', nameVi: 'Robusta Cư M\'gar', nameEn: 'Cu M\'gar Robusta', originVi: 'Đắk Lắk', emoji: '🌱', seedCost: 0, growSec: 12, yieldCoins: 35, yieldScore: 40 },
  { id: 'arabica', nameVi: 'Arabica Cầu Đất', nameEn: 'Cau Dat Arabica', originVi: 'Lâm Đồng', emoji: '🌿', seedCost: 40, growSec: 22, yieldCoins: 95, yieldScore: 95 },
  { id: 'culi', nameVi: 'Culi Honey Đắk Nông', nameEn: 'Dak Nong Culi Honey', originVi: 'Đắk Nông', emoji: '🍒', seedCost: 110, growSec: 34, yieldCoins: 240, yieldScore: 180 },
  { id: 'reserve', nameVi: 'Signature Reserve', nameEn: 'Signature Reserve', originVi: 'Tuyển chọn', emoji: '👑', seedCost: 260, growSec: 50, yieldCoins: 560, yieldScore: 340 },
];

interface FarmPlot {
  id: number;
  unlocked: boolean;
  cropId: CropId | null;
  plantedAt: number;
  watered: boolean;
}

interface FarmPersistState {
  farmCoins: number;
  harvestScore: number;
  totalHarvests: number;
  farmLevel: number;
  sprinklerLevel: number; // reduces grow time 12% per level
  roasterLevel: number;   // +20% yield per level
  plots: FarmPlot[];
}

const LOCAL_FARM_KEY = 'roar_highland_farm_v1';

function createDefaultFarm(): FarmPersistState {
  return {
    farmCoins: 80,
    harvestScore: 0,
    totalHarvests: 0,
    farmLevel: 1,
    sprinklerLevel: 1,
    roasterLevel: 1,
    plots: [
      { id: 0, unlocked: true, cropId: 'robusta', plantedAt: Date.now() - 8000, watered: false },
      { id: 1, unlocked: true, cropId: null, plantedAt: 0, watered: false },
      { id: 2, unlocked: true, cropId: null, plantedAt: 0, watered: false },
      { id: 3, unlocked: false, cropId: null, plantedAt: 0, watered: false },
      { id: 4, unlocked: false, cropId: null, plantedAt: 0, watered: false },
      { id: 5, unlocked: false, cropId: null, plantedAt: 0, watered: false },
    ],
  };
}

export const RoarFarmGame: React.FC<RoarFarmGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 250;
  const extraCost = config?.extra_play_cost_points ?? 35;

  const [farm, setFarm] = useState<FarmPersistState>(() => {
    try {
      const fromSaved = savedProgress?.state_json;
      if (fromSaved && Array.isArray(fromSaved.plots)) {
        return { ...createDefaultFarm(), ...fromSaved };
      }
      const raw = window.localStorage.getItem(LOCAL_FARM_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.plots)) {
          return { ...createDefaultFarm(), ...parsed };
        }
      }
    } catch {
      // ignore
    }
    return createDefaultFarm();
  });

  const [selectedSeed, setSelectedSeed] = useState<CropId>('robusta');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  // Live 500ms ticker for smooth real-time & offline-resumed growth
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  // Auto-save farm state to localStorage + unified 26-game hub
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_FARM_KEY, JSON.stringify(farm));
    } catch {
      // ignore
    }
    onSaveProgress?.({
      currentLevel: farm.farmLevel,
      maxLevel: Math.max(farm.farmLevel, savedProgress?.max_level || 1),
      bestScore: Math.max(farm.harvestScore, savedProgress?.best_score || 0),
      stateJson: farm,
    });
  }, [farm]);

  const getCrop = (id: CropId) => CROPS.find((c) => c.id === id) || CROPS[0];

  const getGrowDurationMs = (crop: CropSpec, watered: boolean) => {
    const sprinklerFactor = Math.max(0.45, 1 - (farm.sprinklerLevel - 1) * 0.12);
    const waterFactor = watered ? 0.65 : 1;
    return crop.growSec * 1000 * sprinklerFactor * waterFactor;
  };

  const getPlotProgress = (plot: FarmPlot) => {
    if (!plot.cropId) return 0;
    const crop = getCrop(plot.cropId);
    const dur = getGrowDurationMs(crop, plot.watered);
    return Math.min(1, Math.max(0, (nowMs - plot.plantedAt) / dur));
  };

  const yieldMultiplier = 1 + (farm.roasterLevel - 1) * 0.25;

  const handlePlant = (plotId: number) => {
    const crop = getCrop(selectedSeed);
    if (farm.farmCoins < crop.seedCost) {
      setStatusMsg(isVi ? `Cần ${crop.seedCost} Xu Nông Trại để trồng ${crop.nameVi}` : `Need ${crop.seedCost} Farm Coins`);
      if (soundOn) gameSound.playWrong();
      return;
    }
    setFarm((prev) => ({
      ...prev,
      farmCoins: prev.farmCoins - crop.seedCost,
      plots: prev.plots.map((p) =>
        p.id === plotId ? { ...p, cropId: crop.id, plantedAt: Date.now(), watered: false } : p
      ),
    }));
    setStatusMsg(isVi ? `Đã gieo ${crop.nameVi} vào ô đất #${plotId + 1}` : `Planted ${crop.nameEn}`);
    if (soundOn) gameSound.playClick();
  };

  const handleWater = (plotId: number) => {
    setFarm((prev) => ({
      ...prev,
      plots: prev.plots.map((p) => (p.id === plotId ? { ...p, watered: true } : p)),
    }));
    if (soundOn) gameSound.playTick();
  };

  const handleHarvest = (plotId: number) => {
    const plot = farm.plots.find((p) => p.id === plotId);
    if (!plot?.cropId) return;
    const crop = getCrop(plot.cropId);
    const coinsGained = Math.round(crop.yieldCoins * yieldMultiplier);
    const scoreGained = Math.round(crop.yieldScore * yieldMultiplier);
    const nextHarvests = farm.totalHarvests + 1;
    const nextLevel = 1 + Math.floor(nextHarvests / 4);

    setFarm((prev) => ({
      ...prev,
      farmCoins: prev.farmCoins + coinsGained,
      harvestScore: prev.harvestScore + scoreGained,
      totalHarvests: nextHarvests,
      farmLevel: Math.max(prev.farmLevel, nextLevel),
      plots: prev.plots.map((p) =>
        p.id === plotId ? { ...p, cropId: null, plantedAt: 0, watered: false } : p
      ),
    }));
    setStatusMsg(
      isVi
        ? `Thu hoạch ${crop.nameVi}: +${coinsGained} Xu · +${scoreGained} điểm nông trại!`
        : `Harvested ${crop.nameEn}: +${coinsGained} coins · +${scoreGained} pts!`
    );
    if (soundOn) gameSound.playCorrect();
  };

  const handleUnlockPlot = (plotId: number) => {
    const unlockedCount = farm.plots.filter((p) => p.unlocked).length;
    const unlockCost = unlockedCount * 90;
    if (farm.farmCoins < unlockCost) {
      setStatusMsg(isVi ? `Cần ${unlockCost} Xu Nông Trại để khai hoang ô đất mới` : `Need ${unlockCost} Farm Coins`);
      if (soundOn) gameSound.playWrong();
      return;
    }
    setFarm((prev) => ({
      ...prev,
      farmCoins: prev.farmCoins - unlockCost,
      plots: prev.plots.map((p) => (p.id === plotId ? { ...p, unlocked: true } : p)),
    }));
    if (soundOn) gameSound.playWin();
  };

  const sprinklerCost = farm.sprinklerLevel * 120;
  const roasterCost = farm.roasterLevel * 150;

  const upgradeSprinkler = () => {
    if (farm.farmCoins < sprinklerCost || farm.sprinklerLevel >= 5) return;
    setFarm((prev) => ({
      ...prev,
      farmCoins: prev.farmCoins - sprinklerCost,
      sprinklerLevel: prev.sprinklerLevel + 1,
    }));
    if (soundOn) gameSound.playCorrect();
  };

  const upgradeRoaster = () => {
    if (farm.farmCoins < roasterCost || farm.roasterLevel >= 5) return;
    setFarm((prev) => ({
      ...prev,
      farmCoins: prev.farmCoins - roasterCost,
      roasterLevel: prev.roasterLevel + 1,
    }));
    if (soundOn) gameSound.playCorrect();
  };

  const handleHarvestAll = () => {
    const readyPlots = farm.plots.filter((p) => p.unlocked && p.cropId && getPlotProgress(p) >= 1);
    if (!readyPlots.length) return;
    let totalC = 0;
    let totalS = 0;
    const readyIds = new Set(readyPlots.map((p) => p.id));
    for (const p of readyPlots) {
      const c = getCrop(p.cropId!);
      totalC += Math.round(c.yieldCoins * yieldMultiplier);
      totalS += Math.round(c.yieldScore * yieldMultiplier);
    }
    setFarm((prev) => {
      const nextH = prev.totalHarvests + readyPlots.length;
      return {
        ...prev,
        farmCoins: prev.farmCoins + totalC,
        harvestScore: prev.harvestScore + totalS,
        totalHarvests: nextH,
        farmLevel: Math.max(prev.farmLevel, 1 + Math.floor(nextH / 4)),
        plots: prev.plots.map((p) =>
          readyIds.has(p.id) ? { ...p, cropId: null, plantedAt: 0, watered: false } : p
        ),
      };
    });
    setStatusMsg(isVi ? `Thu hoạch nhanh ${readyPlots.length} luống: +${totalC} Xu · +${totalS} điểm!` : `Harvested ${readyPlots.length} plots!`);
    if (soundOn) gameSound.playWin();
  };

  const handleClaimReward = async (useExtra: boolean) => {
    if (farm.harvestScore < minScoreToWin) return;
    if (!isSignedIn) {
      if (rewards.length > 0) {
        onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
        setShowFireworks(true);
        if (soundOn) gameSound.playWin();
      } else {
        onRequireLogin();
      }
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, farm.harvestScore);
      if (res) {
        setShowFireworks(true);
        if (soundOn) gameSound.playWin();
      }
    } finally {
      setClaiming(false);
    }
  };

  const readyCount = useMemo(
    () => farm.plots.filter((p) => p.unlocked && p.cropId && getPlotProgress(p) >= 1).length,
    [farm.plots, nowMs]
  );

  const unlockedCount = farm.plots.filter((p) => p.unlocked).length;
  const nextUnlockCost = unlockedCount * 90;
  const canClaim = farm.harvestScore >= minScoreToWin;

  return (
    <div className="relative rounded-2xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-6 space-y-5">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
            {isVi ? `NÔNG TRẠI CẤP ${farm.farmLevel} · TỰ LỚN NGAY CẢ KHI THOÁT TRANG` : `FARM LV.${farm.farmLevel} · GROWS EVEN OFFLINE`}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {isVi ? 'ROAR Farm Mini · Nông Trại Tây Nguyên' : 'ROAR Farm Mini · Highland Plantation'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs font-bold text-[#B38735] dark:text-[#E5C98B] inline-flex items-center gap-1.5 tabular-nums">
            <Coins className="w-3.5 h-3.5" />
            {farm.farmCoins.toLocaleString()} {isVi ? 'Xu Nông Trại' : 'Farm Coins'}
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
            {farm.harvestScore.toLocaleString()} {isVi ? 'điểm mùa vụ' : 'harvest pts'}
          </div>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="p-2 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 cursor-pointer"
            aria-label="Toggle sound"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Seed Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {CROPS.map((crop) => {
          const active = selectedSeed === crop.id;
          return (
            <button
              key={crop.id}
              type="button"
              onClick={() => setSelectedSeed(crop.id)}
              className={`rounded-xl p-3 text-left border transition-all cursor-pointer ${
                active
                  ? 'bg-[#00552B] text-white border-[#C6A667] shadow-sm'
                  : 'bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-lg">{crop.emoji}</span>
                <span className={`text-[10px] font-mono font-bold ${active ? 'text-[#E8C984]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                  {crop.seedCost === 0 ? (isVi ? 'Miễn phí' : 'Free') : `${crop.seedCost} Xu`}
                </span>
              </div>
              <div className="text-xs font-bold mt-1 truncate">{isVi ? crop.nameVi : crop.nameEn}</div>
              <div className={`text-[10px] mt-0.5 tabular-nums ${active ? 'text-white/80' : 'text-[#202020]/60 dark:text-[#F1EFEA]/60'}`}>
                {crop.growSec}s · +{Math.round(crop.yieldCoins * yieldMultiplier)} Xu
              </div>
            </button>
          );
        })}
      </div>

      {/* Highland Basalt 6-Plot Plantation */}
      <div className="rounded-2xl bg-gradient-to-b from-[#17281F] to-[#261D17] p-4 sm:p-5 border border-[#C6A667]/25 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#F1EFEA]">
          <div className="flex items-center gap-2">
            <Sun className="w-4 h-4 text-[#E8C984]" />
            <span>
              {isVi
                ? 'Đất đỏ Bazan Tây Nguyên · Chạm ô trống để gieo hạt, tưới nước để chín nhanh hơn 35%'
                : 'Central Highlands Red Basalt · Tap empty plot to plant, water to speed growth by 35%'}
            </span>
          </div>
          {readyCount > 0 && (
            <button
              type="button"
              onClick={handleHarvestAll}
              className="px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#141A16] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isVi ? `Thu hoạch nhanh (${readyCount})` : `Harvest All (${readyCount})`}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {farm.plots.map((plot) => {
            if (!plot.unlocked) {
              return (
                <button
                  key={plot.id}
                  type="button"
                  onClick={() => handleUnlockPlot(plot.id)}
                  className="rounded-xl border border-dashed border-white/25 bg-black/25 p-4 flex flex-col items-center justify-center text-center min-h-[144px] hover:border-[#C6A667] transition-colors cursor-pointer"
                >
                  <Sprout className="w-6 h-6 text-white/40" />
                  <span className="text-xs font-bold text-white/80 mt-2">
                    {isVi ? `Mở luống #${plot.id + 1}` : `Unlock Plot #${plot.id + 1}`}
                  </span>
                  <span className="text-[11px] font-mono text-[#E8C984] mt-0.5 tabular-nums">
                    {nextUnlockCost} Xu
                  </span>
                </button>
              );
            }

            if (!plot.cropId) {
              const sel = getCrop(selectedSeed);
              return (
                <button
                  key={plot.id}
                  type="button"
                  onClick={() => handlePlant(plot.id)}
                  className="rounded-xl border border-[#C6A667]/30 bg-[#3B2A20]/70 hover:bg-[#493427] p-4 flex flex-col items-center justify-center text-center min-h-[144px] transition-colors cursor-pointer"
                >
                  <span className="text-2xl opacity-80">{sel.emoji}</span>
                  <span className="text-xs font-bold text-[#F8F5EF] mt-1.5">
                    {isVi ? `Trồng ${sel.nameVi}` : `Plant ${sel.nameEn}`}
                  </span>
                  <span className="text-[10px] text-[#E8C984]/85 mt-0.5">
                    {sel.seedCost === 0 ? (isVi ? 'Chạm để gieo ngay' : 'Tap to plant free') : `${sel.seedCost} Xu`}
                  </span>
                </button>
              );
            }

            const crop = getCrop(plot.cropId);
            const prog = getPlotProgress(plot);
            const ready = prog >= 1;
            const remainSec = Math.max(0, Math.ceil(((1 - prog) * getGrowDurationMs(crop, plot.watered)) / 1000));

            return (
              <div
                key={plot.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between min-h-[144px] transition-all ${
                  ready
                    ? 'bg-[#00552B]/85 border-[#E8C984] shadow-md'
                    : 'bg-[#2C211A] border-white/15'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className={`text-2xl ${ready ? 'animate-bounce' : ''}`}>
                    {ready ? '☕' : prog > 0.5 ? crop.emoji : '🌱'}
                  </span>
                  <span className="text-[10px] font-mono text-[#E8C984] tabular-nums">
                    {ready ? (isVi ? 'CHÍN ĐỎ!' : 'READY!') : `${remainSec}s`}
                  </span>
                </div>

                <div className="space-y-1.5 my-2">
                  <div className="text-xs font-bold text-white truncate">
                    {isVi ? crop.nameVi : crop.nameEn}
                  </div>
                  <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C6A667] to-[#4CE09B] transition-all duration-300"
                      style={{ width: `${Math.round(prog * 100)}%` }}
                    />
                  </div>
                </div>

                {ready ? (
                  <button
                    type="button"
                    onClick={() => handleHarvest(plot.id)}
                    className="w-full py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#D8BA7C] text-[#141A16] text-xs font-bold cursor-pointer"
                  >
                    {isVi ? `Thu hoạch (+${Math.round(crop.yieldCoins * yieldMultiplier)} Xu)` : 'Harvest Now'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={plot.watered}
                    onClick={() => handleWater(plot.id)}
                    className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-50 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Droplets className="w-3.5 h-3.5 text-sky-300" />
                    {plot.watered ? (isVi ? 'Đã tưới (-35% giờ)' : 'Watered') : (isVi ? 'Tưới nước' : 'Water')}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {statusMsg && (
          <p className="text-xs text-[#E8C984] font-medium">{statusMsg}</p>
        )}
      </div>

      {/* Upgrades & Reward Claim */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-3.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
              <CloudRain className="w-4 h-4 text-sky-500" />
              {isVi ? `Hệ Tưới Phun Lv.${farm.sprinklerLevel}` : `Sprinkler Lv.${farm.sprinklerLevel}`}
            </div>
            <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {isVi ? 'Rút ngắn 12% thời gian chín/cấp' : '-12% grow time per level'}
            </p>
          </div>
          <button
            type="button"
            disabled={farm.sprinklerLevel >= 5 || farm.farmCoins < sprinklerCost}
            onClick={upgradeSprinkler}
            className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0 tabular-nums"
          >
            {farm.sprinklerLevel >= 5 ? 'MAX' : `${sprinklerCost} Xu`}
          </button>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-3.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#C6A667]" />
              {isVi ? `Xưởng Rang Lv.${farm.roasterLevel}` : `Roastery Lv.${farm.roasterLevel}`}
            </div>
            <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {isVi ? `Sản lượng x${yieldMultiplier.toFixed(2)} mỗi vụ` : `${yieldMultiplier.toFixed(2)}x harvest yield`}
            </p>
          </div>
          <button
            type="button"
            disabled={farm.roasterLevel >= 5 || farm.farmCoins < roasterCost}
            onClick={upgradeRoaster}
            className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0 tabular-nums"
          >
            {farm.roasterLevel >= 5 ? 'MAX' : `${roasterCost} Xu`}
          </button>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#C6A667]/40 p-3.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              {isVi ? `Mốc đổi quà: ${minScoreToWin}đ` : `Reward goal: ${minScoreToWin} pts`}
            </div>
            <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 tabular-nums">
              {isVi ? `Đã thu hoạch ${farm.totalHarvests} vụ` : `${farm.totalHarvests} harvests`}
            </p>
          </div>
          <button
            type="button"
            disabled={!canClaim || claiming}
            onClick={() => handleClaimReward(remainingFreeToday <= 0)}
            className="px-3 py-2 rounded-lg bg-[#C6A667] text-[#141A16] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Gift className="w-3.5 h-3.5" />
            {claiming
              ? '...'
              : remainingFreeToday > 0 || !isSignedIn
              ? isVi ? 'Nhận quà' : 'Claim'
              : `${extraCost}đ`}
          </button>
        </div>
      </div>
    </div>
  );
};

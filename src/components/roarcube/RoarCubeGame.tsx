import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Crown,
  Flame,
  Gift,
  Hammer,
  Lightbulb,
  Megaphone,
  Palette,
  Play,
  RotateCcw,
  Share2,
  Shuffle,
  Sparkles,
  Swords,
  Ticket,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { gameSound as roarGamesSound } from '../games/RoarGamesSound';
import {
  ALL_SHAPE_IDS,
  CHECKIN_7DAY_REWARDS,
  checkBlockRay,
  CUBE_SHAPES_META,
  CUBE_SKINS,
  DAILY_MILESTONES,
  findClearableBlock,
  generateRoarCubeLevel,
  getCountdownToSundayReset,
  getDailyCubeLevel,
  getTodayDateKey,
  LUCKY_WHEEL_SLICES,
  rotateDir90,
  SEASON_PASS_TIERS,
  shuffleSolvableBlocks,
  WEEKLY_TOURNAMENT_PRIZES,
  type CubeGameMode,
  type CubeShapeId,
  type RoarCubeBlock,
  type RoarCubeLevelSpec,
} from '../../lib/roarCubeEngine';
import {
  useRoarCubeStore,
  useWeeklyLeaderboard,
  type PvpRoomItem,
  type RoarPlayerVoucher,
} from '../../lib/roarCubeStore';
import { RoarCube3DViewport } from './RoarCube3DViewport';

export type ActiveDrawerTab =
  | null
  | 'wallet'
  | 'rewards'
  | 'wheel'
  | 'leaderboard'
  | 'pass'
  | 'pvp'
  | 'studio'
  | 'referral'
  | 'announcements';

export interface RoarCubeGameProps {
  openDrawerSignal?: { tab: ActiveDrawerTab; seq: number } | null;
  onApplyVoucherToCheckout: (voucher: RoarPlayerVoucher) => void;
  onWalletSummaryChange?: (summary: {
    beans: number;
    activeVouchers: number;
    level: number;
    doubleCoins: boolean;
  }) => void;
}

const RoarCubeGame: React.FC<RoarCubeGameProps> = ({
  openDrawerSignal,
  onApplyVoucherToCheckout,
  onWalletSummaryChange,
}) => {
  const { lang, t, localePath } = useI18n();
  const navigate = useNavigate();
  const { theme, showToast, user: storeUser } = useStore();
  const darkMode = theme === 'dark';

  const cubeStore = useRoarCubeStore(storeUser);
  const {
    fbUser,
    profile,
    vouchers,
    activeVouchersCount,
    cmsVouchers,
    announcements,
    cmsConfig,
    pvpRooms,
    customLevels,
    saveProfile,
    claimReferralIfPending,
    recordLevelWin,
    claimDailyCheckin,
    claimDailyMilestone,
    spinLuckyWheel,
    claimSeasonPassTier,
    claimAnnouncementGift,
    selectOrBuySkin,
    redeemVoucherTemplate,
    createPvpRoom,
    joinPvpRoom,
    updatePvpProgress,
    publishCustomLevel,
    signInGoogle,
  } = cubeStore;

  const { weekKey, entries: leaderboard } = useWeeklyLeaderboard(10);

  // Active gameplay state
  const [mode, setMode] = useState<CubeGameMode>('endless');
  const [currentLevelNum, setCurrentLevelNum] = useState<number>(() => Math.max(1, profile.level || 1));
  const [levelSpec, setLevelSpec] = useState<RoarCubeLevelSpec>(() => generateRoarCubeLevel(Math.max(1, profile.level || 1)));
  const [blocks, setBlocks] = useState<RoarCubeBlock[]>(() => levelSpec.blocks);
  const [initialCount, setInitialCount] = useState<number>(() => levelSpec.blocks.length);
  const [movesUsed, setMovesUsed] = useState(0);
  const [combo, setCombo] = useState(0);
  const [wandMode, setWandMode] = useState(false);
  const [hintBlockId, setHintBlockId] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawerTab>(null);
  const [walletSubTab, setWalletSubTab] = useState<'shop' | 'my_vouchers'>('my_vouchers');

  // Animations & timers
  const [flyOutEvent, setFlyOutEvent] = useState<{
    id: string;
    dir: RoarCubeBlock['dir'];
    seq: number;
    portal?: boolean;
    goldRail?: boolean;
  } | null>(null);
  const [bumpEvent, setBumpEvent] = useState<{ id: string; dir: RoarCubeBlock['dir']; seq: number } | null>(null);
  const [crackEvent, setCrackEvent] = useState<{ id: string; seq: number } | null>(null);
  const [rotateEvent, setRotateEvent] = useState<{ id: string; seq: number } | null>(null);
  const [resetCameraSeq, setResetCameraSeq] = useState(0);
  const [levelStartMs, setLevelStartMs] = useState<number>(() => Date.now());
  const [speedrunSec, setSpeedrunSec] = useState(60);
  const [winBanner, setWinBanner] = useState<{
    beans: number;
    stars: number;
    durationSec: number;
    multiplier: number;
  } | null>(null);

  // Lucky Wheel animation state
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);

  // PvP active room
  const [activePvpRoom, setActivePvpRoom] = useState<PvpRoomItem | null>(null);

  // Studio level builder state
  const [studioTitle, setStudioTitle] = useState('Khối Cà Phê Cư M\'gar');
  const [studioShape, setStudioShape] = useState<CubeShapeId>('coffee_cup');
  const [studioTier, setStudioTier] = useState(2);
  const [studioBusy, setStudioBusy] = useState(false);

  // Weekly reset countdown
  const [countdown, setCountdown] = useState(() => getCountdownToSundayReset());

  const seqRef = useRef(1);
  const hasClaimedRefOnMount = useRef(false);

  // Notify parent header of live beans & voucher counts
  useEffect(() => {
    onWalletSummaryChange?.({
      beans: profile.beans,
      activeVouchers: activeVouchersCount,
      level: profile.level,
      doubleCoins: cmsConfig.doubleCoinsActive,
    });
  }, [profile.beans, activeVouchersCount, profile.level, cmsConfig.doubleCoinsActive, onWalletSummaryChange]);

  // Listen to external header open-drawer trigger (e.g. clicking "Ví Voucher" in top header)
  useEffect(() => {
    if (openDrawerSignal?.tab) {
      setActiveDrawer(openDrawerSignal.tab);
      if (openDrawerSignal.tab === 'wallet') {
        setWalletSubTab('my_vouchers');
      }
    }
  }, [openDrawerSignal]);

  // Claim stored ?ref=CODE referral bonus automatically on mount
  useEffect(() => {
    if (hasClaimedRefOnMount.current) return;
    hasClaimedRefOnMount.current = true;
    claimReferralIfPending().then((res) => {
      if (res.claimed) {
        showToast(
          t(
            `Quà giới thiệu (${res.code}): Đã tặng +150 ROAR Beans & +2 Đũa phép!`,
            `Referral Bonus (${res.code}): +150 ROAR Beans & +2 Magic Wands credited!`
          )
        );
      }
    });
  }, [claimReferralIfPending, showToast, t]);

  // Update Sunday 23:59 countdown timer
  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getCountdownToSundayReset()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Speedrun countdown timer
  useEffect(() => {
    if (mode !== 'speedrun' || winBanner || blocks.length === 0) return;
    const id = window.setInterval(() => {
      setSpeedrunSec((s) => {
        if (s <= 1) {
          showToast(t('Hết giờ Đua tốc độ! Thử lại ngay nhé.', 'Speedrun time up! Try again.'));
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, winBanner, blocks.length, showToast, t]);

  // Sync active PvP room updates from Firestore list
  useEffect(() => {
    if (!activePvpRoom) return;
    const fresh = pvpRooms.find((r) => r.id === activePvpRoom.id);
    if (fresh) setActivePvpRoom(fresh);
  }, [pvpRooms, activePvpRoom]);

  const loadLevel = useCallback(
    (nextMode: CubeGameMode, lvlNum: number, customSpec?: RoarCubeLevelSpec) => {
      const spec =
        customSpec ||
        (nextMode === 'daily' ? getDailyCubeLevel() : generateRoarCubeLevel(lvlNum));
      setMode(nextMode);
      setCurrentLevelNum(spec.level);
      setLevelSpec(spec);
      setBlocks(spec.blocks);
      setInitialCount(spec.blocks.length);
      setMovesUsed(0);
      setCombo(0);
      setWandMode(false);
      setHintBlockId(null);
      setWinBanner(null);
      setLevelStartMs(Date.now());
      if (nextMode === 'speedrun') setSpeedrunSec(60);
      setResetCameraSeq((n) => n + 1);
    },
    []
  );

  // Sync sound mute state
  useEffect(() => {
    roarGamesSound.muted = !soundOn;
  }, [soundOn]);

  // Handle Win Detection
  const handleVictory = useCallback(
    async (elapsedMs: number) => {
      roarGamesSound.win();
      const starsEarned =
        mode === 'zen' ? 1 : movesUsed <= levelSpec.parMoves ? 3 : movesUsed <= levelSpec.parMoves + 6 ? 2 : 1;
      const res = await recordLevelWin({
        level: levelSpec.level,
        baseBeans: levelSpec.rewardBeans,
        starsEarned,
        durationMs: elapsedMs,
        mode,
      });
      setWinBanner({
        beans: res.earnedBeans,
        stars: starsEarned,
        durationSec: Math.max(1, Math.round(elapsedMs / 1000)),
        multiplier: res.multiplier,
      });
      if (activePvpRoom && mode === 'pvp') {
        updatePvpProgress(activePvpRoom, 100, true);
      }
    },
    [mode, movesUsed, levelSpec, recordLevelWin, activePvpRoom, updatePvpProgress]
  );

  // Core Tap Handler with all 6 block mechanics
  const handleTapBlock = useCallback(
    (blockId: string) => {
      if (winBanner) return;
      if (mode === 'speedrun' && speedrunSec <= 0) return;
      const target = blocks.find((b) => b.id === blockId);
      if (!target) return;

      setHintBlockId(null);

      // Magic Wand Mode: instantly clears any block including Red Blockers & Ice!
      if (wandMode) {
        if (profile.wands <= 0) {
          setWandMode(false);
          showToast(t('Bạn đã hết Đũa phép!', 'Out of Magic Wands!'));
          return;
        }
        setWandMode(false);
        saveProfile((p) => ({ ...p, wands: Math.max(0, p.wands - 1) }));
        seqRef.current += 1;
        setFlyOutEvent({ id: target.id, dir: target.dir, seq: seqRef.current, goldRail: true });
        roarGamesSound.catchGolden();
        const nextBlocks = blocks.filter((b) => b.id !== target.id);
        setBlocks(nextBlocks);
        setMovesUsed((m) => m + 1);
        setCombo((c) => c + 1);
        if (activePvpRoom && mode === 'pvp') {
          const pct = ((initialCount - nextBlocks.length) / Math.max(1, initialCount)) * 100;
          updatePvpProgress(activePvpRoom, pct, nextBlocks.length === 0);
        }
        if (nextBlocks.length === 0) {
          handleVictory(Date.now() - levelStartMs);
        }
        return;
      }

      const ray = checkBlockRay(target, blocks);

      // Ice block: crack first!
      if (ray.requiresCrack) {
        roarGamesSound.tick();
        seqRef.current += 1;
        setCrackEvent({ id: target.id, seq: seqRef.current });
        setBlocks((prev) => prev.map((b) => (b.id === target.id ? { ...b, hp: 1 } : b)));
        setMovesUsed((m) => m + 1);
        showToast(t('Đã phá lớp băng! Chạm lần nữa để bắn khối.', 'Ice cracked! Tap again to clear.'));
        return;
      }

      if (ray.canClear) {
        seqRef.current += 1;
        setFlyOutEvent({
          id: target.id,
          dir: ray.portalExitBlock ? ray.portalExitBlock.dir : target.dir,
          seq: seqRef.current,
          portal: Boolean(ray.portalExitBlock),
          goldRail: ray.pierceGoldRail || target.type === 'gold_rail',
        });
        if (mode === 'zen') {
          roarGamesSound.cubeWhooshChill(combo + 1);
        } else {
          roarGamesSound.cubeWhoosh(combo + 1);
        }

        const nextBlocks = blocks.filter((b) => b.id !== target.id);
        setBlocks(nextBlocks);
        setMovesUsed((m) => m + 1);
        setCombo((c) => c + 1);

        if (activePvpRoom && mode === 'pvp') {
          const pct = ((initialCount - nextBlocks.length) / Math.max(1, initialCount)) * 100;
          updatePvpProgress(activePvpRoom, pct, nextBlocks.length === 0);
        }

        if (nextBlocks.length === 0) {
          handleVictory(Date.now() - levelStartMs);
        }
        return;
      }

      // Redirector block when blocked: tap rotates direction 90°!
      if (target.type === 'redirector') {
        const nextDir = rotateDir90(target.dir);
        seqRef.current += 1;
        setRotateEvent({ id: target.id, seq: seqRef.current });
        roarGamesSound.flip();
        setBlocks((prev) => prev.map((b) => (b.id === target.id ? { ...b, dir: nextDir } : b)));
        setMovesUsed((m) => m + 1);
        showToast(t('Khối Chuyển Hướng đã xoay góc 90°!', 'Redirector rotated 90°!'));
        return;
      }

      // Blocked: bump back animation
      seqRef.current += 1;
      setBumpEvent({ id: target.id, dir: target.dir, seq: seqRef.current });
      roarGamesSound.catchBad();
      setCombo(0);
      setMovesUsed((m) => m + 1);
    },
    [
      winBanner,
      mode,
      speedrunSec,
      blocks,
      wandMode,
      profile.wands,
      saveProfile,
      showToast,
      t,
      combo,
      activePvpRoom,
      initialCount,
      updatePvpProgress,
      handleVictory,
      levelStartMs,
    ]
  );

  // Boosters
  const handleUseHint = () => {
    const clearable = findClearableBlock(blocks);
    if (!clearable) {
      showToast(t('Không còn nước đi mở — hãy dùng Xáo khối!', 'No open moves — use Shuffle!'));
      return;
    }
    if (profile.hints <= 0) {
      showToast(t('Bạn đã hết Gợi ý! Quay Vòng Quay hoặc điểm danh để nhận thêm.', 'Out of Hints!'));
      return;
    }
    saveProfile((p) => ({ ...p, hints: Math.max(0, p.hints - 1) }));
    setHintBlockId(clearable.id);
    roarGamesSound.match();
  };

  const handleUseShuffle = () => {
    if (profile.shuffles <= 0) {
      showToast(t('Bạn đã hết lượt Xáo khối!', 'Out of Shuffles!'));
      return;
    }
    saveProfile((p) => ({ ...p, shuffles: Math.max(0, p.shuffles - 1) }));
    setBlocks((prev) => shuffleSolvableBlocks(prev));
    setHintBlockId(null);
    roarGamesSound.flip();
    showToast(t('Đã xáo lại hướng khối 100% có lời giải!', 'Reshuffled into guaranteed solvable layout!'));
  };

  const handleToggleNotificationReminder = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast(t('Trình duyệt không hỗ trợ thông báo đẩy.', 'Browser does not support Web Notifications.'));
      return;
    }
    if (Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        showToast(t('Bạn chưa cấp quyền thông báo.', 'Notification permission declined.'));
        return;
      }
    }
    const nextVal = !profile.notifyReminder;
    await saveProfile((p) => ({ ...p, notifyReminder: nextVal }));
    showToast(
      nextVal
        ? t('Đã bật nhắc săn Voucher & điểm danh ROAR Cube mỗi ngày!', 'Daily ROAR Cube reminder enabled!')
        : t('Đã tắt nhắc thông báo.', 'Daily reminder muted.')
    );
  };

  const todayKey = getTodayDateKey();
  const canCheckinToday = profile.lastCheckinDate !== todayKey;
  const canSpinToday = profile.lastWheelDate !== todayKey;
  const todayClears = profile.dailyClearsDate === todayKey ? profile.dailyClears : 0;
  const unclaimedAnnouncementsCount = announcements.filter(
    (a) => !profile.claimedAnnouncements.includes(a.id) && (a.giftBeans > 0 || a.giftWands > 0)
  ).length;

  const referralUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/game?ref=${encodeURIComponent(profile.referralCode)}`;
  }, [profile.referralCode]);

  const copyReferralLink = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      showToast(t('Đã sao chép link mời bạn bè (+150 Xu & +2 Đũa phép)!', 'Referral link copied (+150 Beans & +2 Wands)!'));
    } catch {
      showToast(referralUrl);
    }
  };

  const handleSpinWheelClick = async () => {
    if (wheelSpinning || !canSpinToday) return;
    setWheelSpinning(true);
    roarGamesSound.rattle();
    const res = await spinLuckyWheel();
    if (!res) {
      setWheelSpinning(false);
      return;
    }
    const sliceAngle = 360 / LUCKY_WHEEL_SLICES.length;
    const targetDeg = 1440 + (360 - res.idx * sliceAngle - sliceAngle / 2);
    setWheelAngle((prev) => prev + targetDeg);
    window.setTimeout(() => {
      setWheelSpinning(false);
      roarGamesSound.win();
      showToast(
        t(
          `Chúc mừng! Bạn trúng ${res.slice.labelVi}!`,
          `Congrats! You won ${res.slice.labelEn}!`
        )
      );
    }, 2900);
  };

  const clearedPct = Math.round(((initialCount - blocks.length) / Math.max(1, initialCount)) * 100);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0A1611] text-[#F8F5EF]">
      {/* Full-Bleed Three.js 3D Frosted Glass Viewport */}
      <RoarCube3DViewport
        blocks={blocks}
        skinId={profile.activeSkin}
        darkMode={darkMode}
        hintBlockId={hintBlockId}
        wandMode={wandMode}
        onTapBlock={handleTapBlock}
        flyOutEvent={flyOutEvent}
        bumpEvent={bumpEvent}
        crackEvent={crackEvent}
        rotateEvent={rotateEvent}
        resetCameraSeq={resetCameraSeq}
      />

      {/* TOP EDGE HUD (Compact, never obstructs center 3D cube, no backdrop-filter over canvas) */}
      <div className="pointer-events-none absolute top-3 inset-x-3 z-20 flex flex-wrap items-start justify-between gap-2">
        {/* Left: Level & Progress */}
        <div className="pointer-events-auto flex items-center gap-2 bg-[#0E1E17]/95 border border-[#C6A667]/30 rounded-xl px-3 py-2 shadow-lg">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#C6A667]">
                {mode === 'daily'
                  ? t('Khối Ngày', 'Daily Cube')
                  : mode === 'speedrun'
                  ? t('Đua Tốc Độ', 'Speedrun')
                  : mode === 'zen'
                  ? 'Zen'
                  : mode === 'pvp'
                  ? '1v1 PvP'
                  : mode === 'studio'
                  ? 'Studio 3D'
                  : `LV.${levelSpec.level}`}
              </span>
              {cmsConfig.doubleCoinsActive && (
                <span className="px-1.5 py-0.5 rounded bg-[#C6A667] text-[#0E1512] text-[10px] font-extrabold">
                  x2 XU
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-[#F8F5EF] leading-tight">
              {lang === 'vi' ? levelSpec.shapeLabelVi : levelSpec.shapeLabelEn}
            </p>
          </div>
          <div className="h-7 w-px bg-white/15 mx-1" />
          <div className="text-right tabular-nums">
            <p className="text-[10px] uppercase text-[#F8F5EF]/60">{t('Còn lại', 'Left')}</p>
            <p className="text-xs font-mono font-bold text-[#86EFAC]">
              {blocks.length}/{initialCount}
            </p>
          </div>
          {mode === 'speedrun' && (
            <>
              <div className="h-7 w-px bg-white/15 mx-0.5" />
              <div className="flex items-center gap-1 text-amber-300 font-mono text-xs font-bold tabular-nums">
                <Timer className="w-3.5 h-3.5" />
                {speedrunSec}s
              </div>
            </>
          )}
          {combo >= 2 && (
            <span className="px-2 py-0.5 rounded bg-[#00552B] text-[#FDE68A] text-[11px] font-bold tabular-nums">
              ×{combo}
            </span>
          )}
        </div>

        {/* Right: Quick Action Pills & Mode Switcher */}
        <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap justify-end">
          <div className="flex items-center bg-[#0E1E17]/95 border border-white/15 rounded-xl p-1 gap-0.5">
            {(
              [
                { id: 'endless', vi: 'Vô tận', en: 'Levels' },
                { id: 'speedrun', vi: 'Tốc độ', en: 'Speed' },
                { id: 'zen', vi: 'Zen', en: 'Zen' },
                { id: 'daily', vi: 'Ngày', en: 'Daily' },
              ] as Array<{ id: CubeGameMode; vi: string; en: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => loadLevel(m.id, m.id === 'endless' ? profile.level : currentLevelNum)}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === m.id
                    ? 'bg-[#00552B] text-white'
                    : 'text-[#F8F5EF]/75 hover:text-white hover:bg-white/10'
                }`}
              >
                {t(m.vi, m.en)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveDrawer('announcements')}
            aria-label={t('Thông báo & Quà', 'Announcements')}
            className="relative p-2 rounded-xl bg-[#0E1E17]/95 border border-white/15 text-[#F8F5EF] hover:border-[#C6A667] cursor-pointer"
          >
            <Megaphone className="w-4 h-4 text-[#C6A667]" />
            {unclaimedAnnouncementsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-[10px] font-bold text-white flex items-center justify-center">
                {unclaimedAnnouncementsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setResetCameraSeq((s) => s + 1)}
            aria-label={t('Căn giữa góc nhìn', 'Reset camera')}
            className="p-2 rounded-xl bg-[#0E1E17]/95 border border-white/15 text-[#F8F5EF] hover:border-[#C6A667] cursor-pointer"
          >
            <Compass className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            aria-label={t('Bật/Tắt âm thanh', 'Toggle audio')}
            className="p-2 rounded-xl bg-[#0E1E17]/95 border border-white/15 text-[#F8F5EF] hover:border-[#C6A667] cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-[#C6A667]" /> : <VolumeX className="w-4 h-4 text-white/45" />}
          </button>
        </div>
      </div>

      {/* Live PvP Match Progress Strip (Only visible during active 1v1 match) */}
      {mode === 'pvp' && activePvpRoom && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,420px)] bg-[#0E1E17]/95 border border-[#C6A667]/40 rounded-xl px-3.5 py-2 shadow-xl">
          <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
            <span className="text-[#86EFAC]">
              {activePvpRoom.hostName}: {activePvpRoom.hostProgress}%
            </span>
            <span className="font-mono text-[#C6A667]">1v1 · #{activePvpRoom.roomCode}</span>
            <span className="text-amber-300">
              {activePvpRoom.guestName || t('Đang chờ...', 'Waiting...')}: {activePvpRoom.guestProgress}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden flex">
            <div className="h-full bg-emerald-400 transition-all" style={{ width: `${activePvpRoom.hostProgress / 2}%` }} />
            <div className="flex-1" />
            <div className="h-full bg-amber-400 transition-all" style={{ width: `${activePvpRoom.guestProgress / 2}%` }} />
          </div>
        </div>
      )}

      {/* Active Wand Mode Indicator */}
      {wandMode && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 bg-[#C6A667] text-[#0E1512] px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 shadow-lg">
          <Wand2 className="w-3.5 h-3.5" />
          <span>{t('Chạm bất kỳ khối nào (kể cả Chắn Đỏ / Băng) để phá ngay!', 'Tap any block to vaporize instantly!')}</span>
          <button type="button" onClick={() => setWandMode(false)} className="ml-1 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* VICTORY OVERLAY */}
      {winBanner && (
        <div className="absolute inset-0 z-30 bg-[#07110D]/88 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#11221A] border border-[#C6A667]/45 rounded-2xl p-6 text-center space-y-5 shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#00552B] border border-[#C6A667]/50 flex items-center justify-center">
              <Trophy className="w-7 h-7 text-[#C6A667]" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#C6A667]">
                {t('HOÀN THÀNH KHỐI 3D', 'CUBE CLEARED')}
              </p>
              <h2 className="text-2xl font-bold text-[#F8F5EF]">
                {lang === 'vi' ? levelSpec.titleVi : levelSpec.titleEn}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-[#0A1611] border border-white/10 rounded-xl p-3">
                <p className="text-[11px] text-white/60">{t('ROAR Beans', 'Beans')}</p>
                <p className="text-lg font-bold text-[#C6A667] tabular-nums">+{winBanner.beans}</p>
                {winBanner.multiplier > 1 && (
                  <span className="text-[10px] font-bold text-emerald-300">x{winBanner.multiplier} Event</span>
                )}
              </div>
              <div className="bg-[#0A1611] border border-white/10 rounded-xl p-3">
                <p className="text-[11px] text-white/60">{t('Sao Pass', 'Stars')}</p>
                <p className="text-lg font-bold text-amber-300 tabular-nums">+{winBanner.stars} ★</p>
              </div>
              <div className="bg-[#0A1611] border border-white/10 rounded-xl p-3">
                <p className="text-[11px] text-white/60">{t('Thời gian', 'Time')}</p>
                <p className="text-lg font-bold text-[#86EFAC] tabular-nums">{winBanner.durationSec}s</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setWinBanner(null);
                  setActiveDrawer('wallet');
                  setWalletSubTab('shop');
                }}
                className="flex-1 py-2.5 px-4 rounded-xl border border-[#C6A667]/50 text-[#C6A667] text-xs font-bold hover:bg-[#C6A667]/10 transition-colors cursor-pointer"
              >
                {t('Đổi Voucher ROAR', 'Redeem ROAR Voucher')}
              </button>
              <button
                type="button"
                onClick={() => loadLevel('endless', Math.min(240, levelSpec.level + 1))}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                {t(`Chơi Màn ${Math.min(240, levelSpec.level + 1)} →`, `Next Level ${Math.min(240, levelSpec.level + 1)} →`)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM COLLAPSIBLE DOCK (Boosters + Retention Tabs) */}
      <div className="pointer-events-none absolute bottom-3 inset-x-3 z-20 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => setDockExpanded((v) => !v)}
          className="pointer-events-auto px-3 py-1 rounded-full bg-[#0E1E17]/95 border border-white/15 text-[11px] font-semibold text-[#F8F5EF]/80 hover:text-white flex items-center gap-1 cursor-pointer shadow"
        >
          {dockExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockExpanded ? t('Thu gọn thanh công cụ', 'Hide Controls') : t('Mở thanh công cụ & Quà', 'Open Controls & Rewards')}</span>
        </button>

        {dockExpanded && (
          <div className="pointer-events-auto w-full max-w-[780px] bg-[#0E1E17]/95 border border-[#C6A667]/25 rounded-2xl px-3 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-2">
            {/* Boosters */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWandMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  wandMode
                    ? 'bg-[#C6A667] text-[#0E1512] border-[#C6A667]'
                    : 'bg-[#162B22] text-[#F8F5EF] border-white/15 hover:border-[#C6A667]'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{t('Đũa phép', 'Wand')}</span>
                <span className="font-mono text-[11px] opacity-80">({profile.wands})</span>
              </button>

              <button
                type="button"
                onClick={handleUseHint}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#162B22] text-[#F8F5EF] border border-white/15 hover:border-[#C6A667] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
                <span>{t('Gợi ý', 'Hint')}</span>
                <span className="font-mono text-[11px] opacity-80">({profile.hints})</span>
              </button>

              <button
                type="button"
                onClick={handleUseShuffle}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#162B22] text-[#F8F5EF] border border-white/15 hover:border-[#C6A667] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5 text-emerald-300" />
                <span>{t('Xáo', 'Shuffle')}</span>
                <span className="font-mono text-[11px] opacity-80">({profile.shuffles})</span>
              </button>

              <button
                type="button"
                onClick={() => loadLevel(mode, currentLevelNum)}
                title={t('Chơi lại màn', 'Restart level')}
                className="p-1.5 rounded-xl bg-[#162B22] text-[#F8F5EF]/80 border border-white/15 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Retention & Feature Drawers */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  setActiveDrawer('wallet');
                  setWalletSubTab('shop');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Ticket className="w-3.5 h-3.5 text-[#C6A667]" />
                <span>{t('Đổi Voucher', 'Vouchers')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer('rewards')}
                className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#162B22] border border-white/15 hover:border-[#C6A667] text-xs font-semibold text-[#F8F5EF] cursor-pointer whitespace-nowrap"
              >
                <CalendarCheck className="w-3.5 h-3.5 text-emerald-300" />
                <span>{t('Điểm danh', 'Daily')}</span>
                {canCheckinToday && <span className="w-2 h-2 rounded-full bg-amber-400" />}
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer('wheel')}
                className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#162B22] border border-white/15 hover:border-[#C6A667] text-xs font-semibold text-[#F8F5EF] cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                <span>{t('Vòng quay', 'Wheel')}</span>
                {canSpinToday && <span className="w-2 h-2 rounded-full bg-amber-400" />}
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer('leaderboard')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#162B22] border border-white/15 hover:border-[#C6A667] text-xs font-semibold text-[#F8F5EF] cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                <span>{t('Giải Tuần', 'Tourney')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer('pass')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#162B22] border border-white/15 hover:border-[#C6A667] text-xs font-semibold text-[#F8F5EF] cursor-pointer whitespace-nowrap"
              >
                <Palette className="w-3.5 h-3.5 text-sky-300" />
                <span>Pass & Skin</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer('pvp')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#162B22] border border-white/15 hover:border-[#C6A667] text-xs font-semibold text-[#F8F5EF] cursor-pointer whitespace-nowrap"
              >
                <Swords className="w-3.5 h-3.5 text-rose-300" />
                <span>PvP</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer('studio')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#162B22] border border-white/15 hover:border-[#C6A667] text-xs font-semibold text-[#F8F5EF] cursor-pointer whitespace-nowrap"
              >
                <Hammer className="w-3.5 h-3.5 text-amber-200" />
                <span>Studio</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer('referral')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#162B22] border border-white/15 hover:border-[#C6A667] text-xs font-semibold text-[#F8F5EF] cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5 text-[#C6A667]" />
                <span>+150 Xu</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* UNIFIED FEATURE MODAL DRAWER */}
      {activeDrawer && (
        <div className="absolute inset-0 z-40 bg-black/70 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-xl max-h-[88%] bg-[#102019] border border-[#C6A667]/35 rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#0A1611]">
              <div className="flex items-center gap-2">
                {activeDrawer === 'wallet' && <Ticket className="w-4 h-4 text-[#C6A667]" />}
                {activeDrawer === 'rewards' && <CalendarCheck className="w-4 h-4 text-emerald-400" />}
                {activeDrawer === 'wheel' && <Sparkles className="w-4 h-4 text-[#C6A667]" />}
                {activeDrawer === 'leaderboard' && <Trophy className="w-4 h-4 text-amber-300" />}
                {activeDrawer === 'pass' && <Award className="w-4 h-4 text-sky-300" />}
                {activeDrawer === 'pvp' && <Swords className="w-4 h-4 text-rose-400" />}
                {activeDrawer === 'studio' && <Hammer className="w-4 h-4 text-amber-300" />}
                {activeDrawer === 'referral' && <Share2 className="w-4 h-4 text-[#C6A667]" />}
                {activeDrawer === 'announcements' && <Megaphone className="w-4 h-4 text-[#C6A667]" />}
                <h3 className="text-sm font-bold text-[#F8F5EF]">
                  {activeDrawer === 'wallet' && t('Đổi Voucher & Ví Quà Tặng ROAR Coffee', 'ROAR Coffee Voucher Shop & Wallet')}
                  {activeDrawer === 'rewards' && t('Điểm Danh 7 Ngày & Mốc Thu Nhập', '7-Day Check-In & Daily Milestones')}
                  {activeDrawer === 'wheel' && t('Vòng Quay May Mắn Miễn Phí Hằng Ngày', 'Daily Free Lucky Wheel')}
                  {activeDrawer === 'leaderboard' && t(`Giải Đấu Tuần (${weekKey})`, `Weekly Tournament (${weekKey})`)}
                  {activeDrawer === 'pass' && t('Season Pass Theo Sao & Giao Diện Kính Mờ', 'Star Season Pass & Frosted Skins')}
                  {activeDrawer === 'pvp' && t('Đấu Trường 1v1 PvP Trực Tuyến', 'Live 1v1 PvP Arena')}
                  {activeDrawer === 'studio' && t('Xưởng Tạo Khối 3D Cộng Đồng', '3D Cube Studio Creator')}
                  {activeDrawer === 'referral' && t('Mời Bạn Bè · Nhận +150 Xu & +2 Đũa Phép', 'Refer Friends · +150 Beans & +2 Wands')}
                  {activeDrawer === 'announcements' && t('Tin Tức & Quà Tặng Từ ROAR Coffee', 'Announcements & Admin Gift Drops')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/75 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Scrollable Content */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* 1. VOUCHER SHOP & GIFT WALLET */}
              {activeDrawer === 'wallet' && (
                <>
                  <div className="flex items-center justify-between bg-[#0A1611] border border-[#C6A667]/25 rounded-xl px-4 py-3">
                    <div>
                      <p className="text-[11px] text-white/60">{t('Số dư khả dụng', 'Available Balance')}</p>
                      <p className="text-lg font-bold text-[#C6A667] tabular-nums">
                        {profile.beans.toLocaleString('vi-VN')} ROAR Beans
                      </p>
                    </div>
                    <div className="flex rounded-lg bg-[#162B22] p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => setWalletSubTab('shop')}
                        className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                          walletSubTab === 'shop' ? 'bg-[#00552B] text-white' : 'text-white/70'
                        }`}
                      >
                        {t('Đổi Voucher', 'Redeem')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setWalletSubTab('my_vouchers')}
                        className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                          walletSubTab === 'my_vouchers' ? 'bg-[#00552B] text-white' : 'text-white/70'
                        }`}
                      >
                        {t(`Ví của tôi (${activeVouchersCount})`, `My Wallet (${activeVouchersCount})`)}
                      </button>
                    </div>
                  </div>

                  {walletSubTab === 'shop' ? (
                    <div className="space-y-2.5">
                      {cmsVouchers.map((tpl) => {
                        const affordable = profile.beans >= tpl.costBeans;
                        return (
                          <div
                            key={tpl.id}
                            className="bg-[#0A1611] border border-white/10 rounded-xl p-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-[#00552B]/40 text-[#86EFAC] font-mono text-[10px] font-bold">
                                  {tpl.codePrefix}-XXXX
                                </span>
                                <span className="text-[11px] text-white/50">HSD {tpl.validDays} ngày</span>
                              </div>
                              <p className="font-bold text-sm text-[#F8F5EF]">{lang === 'vi' ? tpl.titleVi : tpl.titleEn}</p>
                              <p className="text-[11px] text-white/65">{lang === 'vi' ? tpl.descVi : tpl.descEn}</p>
                            </div>
                            <button
                              type="button"
                              disabled={!affordable}
                              onClick={async () => {
                                const res = await redeemVoucherTemplate(tpl);
                                if (res.ok && res.voucher) {
                                  roarGamesSound.win();
                                  showToast(
                                    t(
                                      `Đổi thành công mã ${res.voucher.code}! Mở Ví để áp dụng ngay.`,
                                      `Redeemed ${res.voucher.code}! Ready in your Wallet.`
                                    )
                                  );
                                  setWalletSubTab('my_vouchers');
                                } else {
                                  showToast(res.error || t('Không đủ ROAR Beans', 'Insufficient Beans'));
                                }
                              }}
                              className={`shrink-0 px-3 py-2 rounded-xl font-bold tabular-nums cursor-pointer whitespace-nowrap ${
                                affordable
                                  ? 'bg-[#C6A667] hover:bg-[#D4B678] text-[#0E1512]'
                                  : 'bg-white/10 text-white/40 cursor-not-allowed'
                              }`}
                            >
                              {tpl.costBeans} Xu
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {vouchers.length === 0 ? (
                        <div className="text-center py-8 bg-[#0A1611] rounded-xl border border-white/10 space-y-2">
                          <Gift className="w-8 h-8 mx-auto text-[#C6A667]/60" />
                          <p className="text-white/75">{t('Ví Voucher chưa có mã nào.', 'Your voucher wallet is empty.')}</p>
                          <button
                            type="button"
                            onClick={() => setWalletSubTab('shop')}
                            className="px-4 py-2 rounded-lg bg-[#00552B] text-white font-bold cursor-pointer"
                          >
                            {t('Đổi Voucher bằng ROAR Beans →', 'Redeem with ROAR Beans →')}
                          </button>
                        </div>
                      ) : (
                        vouchers.map((v) => {
                          const isExpired = v.status === 'expired' || new Date(v.expiresAt).getTime() < Date.now();
                          const isUsed = v.status === 'used';
                          const usable = !isUsed && !isExpired;
                          return (
                            <div
                              key={v.id}
                              className={`bg-[#0A1611] border rounded-xl p-3.5 flex items-center justify-between gap-3 ${
                                usable ? 'border-[#C6A667]/45' : 'border-white/10 opacity-65'
                              }`}
                            >
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono font-bold text-xs text-[#C6A667]">{v.code}</span>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      isUsed
                                        ? 'bg-white/10 text-white/60'
                                        : isExpired
                                        ? 'bg-red-900/50 text-red-200'
                                        : 'bg-emerald-900/60 text-emerald-300'
                                    }`}
                                  >
                                    {isUsed
                                      ? t('Đã dùng', 'Used')
                                      : isExpired
                                      ? t('Hết hạn', 'Expired')
                                      : t('Khả dụng', 'Active')}
                                  </span>
                                </div>
                                <p className="font-bold text-[#F8F5EF]">{lang === 'vi' ? v.titleVi : v.titleEn}</p>
                                <p className="text-[11px] text-white/55">
                                  {t('HSD:', 'Exp:')} {String(v.expiresAt).slice(0, 10)} · {t('Đơn từ', 'Min')}{' '}
                                  {v.minOrderVnd.toLocaleString('vi-VN')}₫
                                  {v.usedOrderNumber ? ` · #${v.usedOrderNumber}` : ''}
                                </p>
                              </div>
                              {usable && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveDrawer(null);
                                    onApplyVoucherToCheckout(v);
                                  }}
                                  className="shrink-0 px-3.5 py-2 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold cursor-pointer whitespace-nowrap"
                                >
                                  {t('Dùng ngay →', 'Use Now →')}
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </>
              )}

              {/* 2. 7-DAY CHECK-IN & DAILY MILESTONES & REMINDER */}
              {activeDrawer === 'rewards' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-sm text-[#C6A667]">
                        {t(`Điểm danh 7 ngày (Chuỗi: ${profile.checkinStreak} ngày)`, `7-Day Check-In (Streak: ${profile.checkinStreak}d)`)}
                      </p>
                      <button
                        type="button"
                        disabled={!canCheckinToday}
                        onClick={async () => {
                          const rw = await claimDailyCheckin();
                          if (rw) {
                            roarGamesSound.win();
                            showToast(t(`Điểm danh ngày ${rw.day} thành công: +${rw.beans} Xu!`, `Day ${rw.day} claimed: +${rw.beans} Beans!`));
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                          canCheckinToday
                            ? 'bg-[#C6A667] text-[#0E1512]'
                            : 'bg-white/10 text-white/50 cursor-not-allowed'
                        }`}
                      >
                        {canCheckinToday ? t('Điểm danh hôm nay', 'Check-in Today') : t('Đã điểm danh ✓', 'Checked In ✓')}
                      </button>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                      {CHECKIN_7DAY_REWARDS.map((r) => {
                        const claimed = profile.checkinStreak >= r.day;
                        return (
                          <div
                            key={r.day}
                            className={`rounded-xl p-2 text-center border ${
                              claimed
                                ? 'bg-[#00552B]/40 border-[#86EFAC]/50'
                                : 'bg-[#0A1611] border-white/10'
                            }`}
                          >
                            <p className="text-[10px] text-white/60">N{r.day}</p>
                            <p className="font-bold text-[#C6A667] tabular-nums mt-0.5">+{r.beans}</p>
                            {claimed && <Check className="w-3 h-3 mx-auto text-[#86EFAC] mt-0.5" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Daily Play Milestones 1/3/5 */}
                  <div className="space-y-2">
                    <p className="font-bold text-sm text-[#F8F5EF]">
                      {t(`Mốc Thu Nhập Hôm Nay (${todayClears}/5 màn)`, `Daily Play Milestones (${todayClears}/5 clears)`)}
                    </p>
                    {DAILY_MILESTONES.map((m) => {
                      const claimed =
                        profile.dailyClearsDate === todayKey && profile.claimedMilestones.includes(m.clears);
                      const ready = todayClears >= m.clears && !claimed;
                      return (
                        <div
                          key={m.clears}
                          className="bg-[#0A1611] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-semibold text-[#F8F5EF]">{lang === 'vi' ? m.labelVi : m.labelEn}</p>
                            <p className="text-[11px] text-[#C6A667]">
                              +{m.beans} Xu{m.wands ? ` · +${m.wands} Đũa phép` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={!ready}
                            onClick={async () => {
                              const res = await claimDailyMilestone(m.clears);
                              if (res) {
                                roarGamesSound.win();
                                showToast(t(`Nhận mốc ${m.clears} màn: +${m.beans} Xu!`, `Claimed +${m.beans} Beans!`));
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                              claimed
                                ? 'bg-emerald-950 text-emerald-300'
                                : ready
                                ? 'bg-[#C6A667] text-[#0E1512]'
                                : 'bg-white/10 text-white/45 cursor-not-allowed'
                            }`}
                          >
                            {claimed ? t('Đã nhận ✓', 'Claimed ✓') : ready ? t('Nhận ngay', 'Claim') : `${todayClears}/${m.clears}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Web Notification Reminder Toggle */}
                  <div className="bg-[#0A1611] border border-white/10 rounded-xl px-3.5 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Bell className="w-4 h-4 text-[#C6A667]" />
                      <div>
                        <p className="font-semibold text-[#F8F5EF]">
                          {t('Nhắc điểm danh & săn Voucher mỗi ngày', 'Daily Voucher & Check-In Reminder')}
                        </p>
                        <p className="text-[11px] text-white/55">Web Notification</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleNotificationReminder}
                      className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                        profile.notifyReminder ? 'bg-[#00552B] text-white' : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {profile.notifyReminder ? t('Đang bật', 'ON') : t('Bật nhắc', 'Enable')}
                    </button>
                  </div>
                </div>
              )}

              {/* 3. FREE DAILY LUCKY WHEEL */}
              {activeDrawer === 'wheel' && (
                <div className="flex flex-col items-center space-y-4 py-2">
                  <div className="relative w-60 h-60">
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[18px] border-l-transparent border-r-transparent border-t-[#FACC15]" />
                    <svg
                      viewBox="0 0 200 200"
                      className="w-full h-full transition-transform duration-[2800ms] ease-out"
                      style={{ transform: `rotate(${wheelAngle}deg)` }}
                    >
                      {LUCKY_WHEEL_SLICES.map((s, idx) => {
                        const count = LUCKY_WHEEL_SLICES.length;
                        const a0 = ((idx * 360) / count - 90) * (Math.PI / 180);
                        const a1 = (((idx + 1) * 360) / count - 90) * (Math.PI / 180);
                        const x0 = 100 + 95 * Math.cos(a0);
                        const y0 = 100 + 95 * Math.sin(a0);
                        const x1 = 100 + 95 * Math.cos(a1);
                        const y1 = 100 + 95 * Math.sin(a1);
                        const mid = (a0 + a1) / 2;
                        const tx = 100 + 60 * Math.cos(mid);
                        const ty = 100 + 60 * Math.sin(mid);
                        return (
                          <g key={s.id}>
                            <path
                              d={`M100,100 L${x0},${y0} A95,95 0 0,1 ${x1},${y1} Z`}
                              fill={s.color}
                              stroke="#F8F5EF"
                              strokeWidth="1.5"
                            />
                            <text
                              x={tx}
                              y={ty}
                              fill="#F8F5EF"
                              fontSize="8.5"
                              fontWeight="700"
                              textAnchor="middle"
                              dominantBaseline="middle"
                            >
                              {lang === 'vi' ? s.labelVi : s.labelEn}
                            </text>
                          </g>
                        );
                      })}
                      <circle cx="100" cy="100" r="18" fill="#0E1512" stroke="#C6A667" strokeWidth="3" />
                      <text x="100" y="102" textAnchor="middle" fill="#C6A667" fontSize="8" fontWeight="800">
                        ROAR
                      </text>
                    </svg>
                  </div>

                  <button
                    type="button"
                    disabled={!canSpinToday || wheelSpinning}
                    onClick={handleSpinWheelClick}
                    className={`px-6 py-2.5 rounded-xl font-bold text-sm cursor-pointer ${
                      canSpinToday && !wheelSpinning
                        ? 'bg-[#C6A667] hover:bg-[#D5B77B] text-[#0E1512]'
                        : 'bg-white/10 text-white/45 cursor-not-allowed'
                    }`}
                  >
                    {wheelSpinning
                      ? t('Đang quay...', 'Spinning...')
                      : canSpinToday
                      ? t('Quay Miễn Phí Hôm Nay', 'Spin Free Today')
                      : t('Đã quay hôm nay · Hẹn ngày mai!', 'Already spun today · Back tomorrow!')}
                  </button>
                </div>
              )}

              {/* 4. WEEKLY TOURNAMENT LEADERBOARD */}
              {activeDrawer === 'leaderboard' && (
                <div className="space-y-4">
                  <div className="bg-[#0A1611] border border-[#C6A667]/30 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#C6A667] font-bold">
                        {t('Reset 23:59 Chủ Nhật', 'Resets Sunday 23:59')}
                      </p>
                      <p className="font-mono text-base font-bold text-white tabular-nums">{countdown.formatted}</p>
                    </div>
                    {!storeUser && (
                      <button
                        type="button"
                        onClick={() => navigate(`${localePath('/account')}?redirect=${encodeURIComponent(localePath('/game'))}`)}
                        className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-bold cursor-pointer"
                      >
                        {t('Đăng nhập Thành viên để lên BXH', 'Member Sign In to Rank')}
                      </button>
                    )}
                  </div>

                  {/* Top 1/2/3 Prizes */}
                  <div className="grid grid-cols-3 gap-2">
                    {WEEKLY_TOURNAMENT_PRIZES.map((p) => (
                      <div key={p.rank} className="bg-[#0A1611] border border-white/10 rounded-xl p-2.5 text-center space-y-1">
                        <span className="text-[10px] font-extrabold" style={{ color: p.accent }}>
                          {p.badge}
                        </span>
                        <p className="text-[11px] font-semibold text-[#F8F5EF] leading-snug">
                          {lang === 'vi' ? p.titleVi : p.titleEn}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    {leaderboard.map((row, idx) => (
                      <div
                        key={`${row.uid}-${idx}`}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border ${
                          idx < 3 ? 'bg-[#00552B]/25 border-[#C6A667]/35' : 'bg-[#0A1611] border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 text-center font-mono font-bold text-[#C6A667]">#{idx + 1}</span>
                          <div className="min-w-0">
                            <p className="font-bold text-[#F8F5EF] truncate">{row.displayName}</p>
                            <p className="text-[10px] text-white/55">{row.levelsCleared} {t('màn thắng', 'clears')}</p>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-[#86EFAC] tabular-nums">
                          {row.score.toLocaleString('vi-VN')} pts
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. SEASON PASS & SKINS */}
              {activeDrawer === 'pass' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="font-bold text-sm text-[#C6A667]">
                      {t(`Season Pass Theo Sao (Hiện có: ${profile.stars} ★)`, `Star Season Pass (${profile.stars} ★)`)}
                    </p>
                    {SEASON_PASS_TIERS.map((tier) => {
                      const claimed = profile.claimedPassTiers.includes(tier.tier);
                      const ready = profile.stars >= tier.starsNeeded && !claimed;
                      return (
                        <div
                          key={tier.tier}
                          className="bg-[#0A1611] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-semibold text-[#F8F5EF]">{lang === 'vi' ? tier.labelVi : tier.labelEn}</p>
                            <p className="text-[11px] text-amber-300">{t('Yêu cầu', 'Requires')} {tier.starsNeeded} ★</p>
                          </div>
                          <button
                            type="button"
                            disabled={!ready}
                            onClick={async () => {
                              const res = await claimSeasonPassTier(tier.tier);
                              if (res) {
                                roarGamesSound.win();
                                showToast(t(`Đã nhận thưởng Pass bậc ${tier.tier}!`, `Claimed Season Pass Tier ${tier.tier}!`));
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                              claimed
                                ? 'bg-emerald-950 text-emerald-300'
                                : ready
                                ? 'bg-[#C6A667] text-[#0E1512]'
                                : 'bg-white/10 text-white/45 cursor-not-allowed'
                            }`}
                          >
                            {claimed ? t('Đã nhận ✓', 'Claimed ✓') : ready ? t('Nhận', 'Claim') : `${profile.stars}/${tier.starsNeeded} ★`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    <p className="font-bold text-sm text-[#F8F5EF]">{t('Kho Giao Diện Kính Mờ 3D', 'Frosted Glass Skins')}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {CUBE_SKINS.map((sk) => {
                        const owned = profile.unlockedSkins.includes(sk.id);
                        const active = profile.activeSkin === sk.id;
                        return (
                          <div
                            key={sk.id}
                            className={`bg-[#0A1611] border rounded-xl p-3 flex items-center justify-between gap-2 ${
                              active ? 'border-[#C6A667]' : 'border-white/10'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="flex -space-x-1">
                                {sk.colors.slice(0, 3).map((c) => (
                                  <span
                                    key={c}
                                    className="w-4 h-4 rounded-full border border-white/30"
                                    style={{ backgroundColor: c }}
                                  />
                                ))}
                              </div>
                              <div>
                                <p className="font-bold text-[#F8F5EF]">{lang === 'vi' ? sk.nameVi : sk.nameEn}</p>
                                <p className="text-[10px] text-white/55">
                                  {owned ? t('Đã sở hữu', 'Owned') : `${sk.costBeans} Xu`}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await selectOrBuySkin(sk.id);
                                if (res.ok) {
                                  showToast(t(`Đã áp dụng skin ${sk.nameVi}`, `Applied ${sk.nameEn}`));
                                } else {
                                  showToast(res.error || 'Chưa đủ Xu');
                                }
                              }}
                              className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                                active
                                  ? 'bg-[#00552B] text-white'
                                  : owned
                                  ? 'bg-white/10 text-white'
                                  : 'bg-[#C6A667] text-[#0E1512]'
                              }`}
                            >
                              {active ? t('Đang dùng', 'Active') : owned ? t('Chọn', 'Equip') : t('Mở khóa', 'Unlock')}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 6. 1v1 PvP LIVE ARENA */}
              {activeDrawer === 'pvp' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-[#0A1611] border border-white/10 rounded-xl p-3.5">
                    <div>
                      <p className="font-bold text-[#F8F5EF]">{t('Đấu tốc độ 1v1 cùng một Khối 3D', '1v1 Speed Duel on Identical 3D Cube')}</p>
                      <p className="text-[11px] text-white/60">
                        {t('Ai gỡ sạch khối nhanh hơn thắng ngay +100 Xu!', 'First to 100% clear wins +100 ROAR Beans!')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!storeUser) {
                          navigate(`${localePath('/account')}?redirect=${encodeURIComponent(localePath('/game'))}`);
                          return;
                        }
                        const res = await createPvpRoom();
                        if (res.ok && res.room) {
                          setActivePvpRoom(res.room);
                          const spec = generateRoarCubeLevel(6, res.room.levelSeed);
                          loadLevel('pvp', 6, spec);
                          setActiveDrawer(null);
                          showToast(t(`Đã tạo phòng #${res.room.roomCode}! Bắt đầu gỡ khối ngay!`, `Room #${res.room.roomCode} created!`));
                        } else {
                          showToast(res.error || 'Không thể tạo phòng');
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#C6A667] text-[#0E1512] font-bold cursor-pointer whitespace-nowrap"
                    >
                      {storeUser ? t('+ Tạo phòng', '+ Create Room') : t('Đăng nhập Thành viên', 'Member Sign In')}
                    </button>
                  </div>

                  {pvpRooms.length === 0 ? (
                    <p className="text-center text-white/55 py-6">
                      {t('Chưa có phòng chờ nào. Hãy tạo phòng đầu tiên!', 'No open PvP rooms yet. Create the first one!')}
                    </p>
                  ) : (
                    pvpRooms.slice(0, 8).map((r) => (
                      <div
                        key={r.id}
                        className="bg-[#0A1611] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-bold text-[#F8F5EF]">
                            #{r.roomCode} · {r.hostName}
                          </p>
                          <p className="text-[11px] text-white/55">
                            {r.status === 'waiting'
                              ? t('Đang chờ đối thủ', 'Waiting for challenger')
                              : r.status === 'playing'
                              ? `${r.hostProgress}% vs ${r.guestProgress}%`
                              : t('Đã kết thúc', 'Finished')}
                          </p>
                        </div>
                        {r.status === 'waiting' && r.hostUid !== fbUser?.uid && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await joinPvpRoom(r);
                              if (res.ok) {
                                setActivePvpRoom({ ...r, guestUid: fbUser?.uid, status: 'playing' });
                                loadLevel('pvp', 6, generateRoarCubeLevel(6, r.levelSeed));
                                setActiveDrawer(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-bold cursor-pointer"
                          >
                            {t('Vào đấu', 'Join')}
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 7. 3D STUDIO LEVEL CREATOR */}
              {activeDrawer === 'studio' && (
                <div className="space-y-4">
                  <div className="bg-[#0A1611] border border-white/10 rounded-xl p-4 space-y-3">
                    <p className="font-bold text-sm text-[#C6A667]">{t('Thiết kế & Xuất bản Màn 3D của bạn', 'Build & Publish Your 3D Cube')}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={studioTitle}
                        onChange={(e) => setStudioTitle(e.target.value)}
                        placeholder={t('Tên màn chơi 3D...', 'Level title...')}
                        className="bg-[#162B22] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                      />
                      <select
                        value={studioShape}
                        onChange={(e) => setStudioShape(e.target.value as CubeShapeId)}
                        className="bg-[#162B22] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                      >
                        {ALL_SHAPE_IDS.map((sid) => (
                          <option key={sid} value={sid}>
                            {lang === 'vi' ? CUBE_SHAPES_META[sid].vi : CUBE_SHAPES_META[sid].en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-white/70">
                        {t('Độ phức tạp:', 'Complexity:')} <span className="font-bold text-[#C6A667]">Cấp {studioTier}</span>
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={4}
                        value={studioTier}
                        onChange={(e) => setStudioTier(Number(e.target.value))}
                        className="w-36 accent-[#C6A667]"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const idx = ALL_SHAPE_IDS.indexOf(studioShape);
                          const spec = generateRoarCubeLevel(idx + 1 + (studioTier - 1) * 8, Date.now());
                          loadLevel('studio', spec.level, { ...spec, titleVi: studioTitle, titleEn: studioTitle });
                          setActiveDrawer(null);
                        }}
                        className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 inline mr-1" />
                        {t('Chơi thử ngay', 'Test Play')}
                      </button>
                      <button
                        type="button"
                        disabled={studioBusy}
                        onClick={async () => {
                          if (!fbUser) {
                            await signInGoogle();
                            return;
                          }
                          setStudioBusy(true);
                          try {
                            const idx = ALL_SHAPE_IDS.indexOf(studioShape);
                            const spec = generateRoarCubeLevel(idx + 1 + (studioTier - 1) * 8, Date.now());
                            const res = await publishCustomLevel(
                              studioTitle || 'ROAR Custom Cube',
                              CUBE_SHAPES_META[studioShape].vi,
                              JSON.stringify(spec.blocks)
                            );
                            if (res.ok) {
                              showToast(t('Đã xuất bản màn 3D lên Xưởng Cộng Đồng!', 'Published to Community Studio!'));
                            } else {
                              showToast(res.error || 'Lỗi lưu màn chơi');
                            }
                          } finally {
                            setStudioBusy(false);
                          }
                        }}
                        className="flex-1 py-2 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold cursor-pointer"
                      >
                        {t('Xuất bản Cộng đồng', 'Publish Level')}
                      </button>
                    </div>
                  </div>

                  {customLevels.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-bold text-white/80">{t('Màn 3D do Cộng đồng ROAR sáng tạo', 'Community 3D Levels')}</p>
                      {customLevels.slice(0, 6).map((lv) => (
                        <div
                          key={lv.id}
                          className="bg-[#0A1611] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-[#F8F5EF]">{lv.title}</p>
                            <p className="text-[11px] text-white/55">
                              {lv.authorName} · {lv.shapeName}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                const parsedBlocks = JSON.parse(lv.blocksJson) as RoarCubeBlock[];
                                loadLevel('studio', 1, {
                                  level: 1,
                                  shape: 'cube',
                                  shapeLabelVi: lv.shapeName,
                                  shapeLabelEn: lv.shapeName,
                                  titleVi: lv.title,
                                  titleEn: lv.title,
                                  parMoves: parsedBlocks.length + 6,
                                  rewardBeans: 60,
                                  blocks: parsedBlocks,
                                  mechanics: ['normal'],
                                });
                                setActiveDrawer(null);
                              } catch {
                                showToast('Không thể tải dữ liệu khối.');
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#0E1512] font-bold cursor-pointer"
                          >
                            {t('Chơi', 'Play')}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 8. REFERRAL LOOP (?ref=CODE) */}
              {activeDrawer === 'referral' && (
                <div className="space-y-4">
                  <div className="bg-gradient-to-br from-[#00552B]/40 to-[#0A1611] border border-[#C6A667]/35 rounded-xl p-4 space-y-2">
                    <p className="text-sm font-bold text-[#C6A667]">
                      {t('Tặng bạn bè +150 ROAR Beans & +2 Đũa Phép!', 'Gift Friends +150 ROAR Beans & +2 Magic Wands!')}
                    </p>
                    <p className="text-white/75 leading-relaxed">
                      {t(
                        'Mỗi khi bạn bè mở bất kỳ trang nào của ROAR Coffee qua liên kết có mã giới thiệu của bạn, hệ thống tự động lưu mã và tặng ngay +150 Xu + 2 Đũa phép khi họ vào ROAR Cube 3D.',
                        'Anyone visiting ROAR Coffee via your referral link automatically receives +150 Beans & +2 Magic Wands when launching ROAR Cube 3D.'
                      )}
                    </p>
                  </div>

                  <div className="bg-[#0A1611] border border-white/10 rounded-xl p-3.5 space-y-2">
                    <p className="text-[11px] text-white/55">{t('Mã giới thiệu của bạn', 'Your Referral Code')}</p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={referralUrl}
                        className="flex-1 bg-[#162B22] border border-white/15 rounded-lg px-3 py-2 font-mono text-xs text-[#C6A667]"
                      />
                      <button
                        type="button"
                        onClick={copyReferralLink}
                        className="px-3.5 py-2 rounded-lg bg-[#C6A667] text-[#0E1512] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t('Sao chép', 'Copy')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 9. ADMIN ANNOUNCEMENTS & GIFT DROPS */}
              {activeDrawer === 'announcements' && (
                <div className="space-y-2.5">
                  {announcements.length === 0 ? (
                    <p className="text-center text-white/55 py-6">
                      {t('Hiện chưa có thông báo mới từ ROAR Coffee.', 'No active announcements right now.')}
                    </p>
                  ) : (
                    announcements.map((ann) => {
                      const claimed = profile.claimedAnnouncements.includes(ann.id);
                      const hasGift = (ann.giftBeans || 0) > 0 || (ann.giftWands || 0) > 0;
                      return (
                        <div key={ann.id} className="bg-[#0A1611] border border-[#C6A667]/25 rounded-xl p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-sm text-[#C6A667]">{lang === 'vi' ? ann.titleVi : ann.titleEn || ann.titleVi}</p>
                            <span className="text-[10px] text-white/45">{String(ann.createdAt).slice(0, 10)}</span>
                          </div>
                          <p className="text-white/80 leading-relaxed">{lang === 'vi' ? ann.bodyVi : ann.bodyEn || ann.bodyVi}</p>
                          {hasGift && (
                            <div className="flex items-center justify-between pt-2 border-t border-white/10">
                              <span className="text-[#86EFAC] font-bold">
                                🎁 {ann.giftBeans > 0 ? `+${ann.giftBeans} Xu ` : ''}
                                {ann.giftWands > 0 ? `+${ann.giftWands} Đũa phép` : ''}
                              </span>
                              <button
                                type="button"
                                disabled={claimed}
                                onClick={async () => {
                                  const ok = await claimAnnouncementGift(ann);
                                  if (ok) {
                                    roarGamesSound.win();
                                    showToast(t('Đã nhận quà từ ROAR Coffee!', 'Gift drop claimed!'));
                                  }
                                }}
                                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                                  claimed ? 'bg-white/10 text-white/50' : 'bg-[#C6A667] text-[#0E1512]'
                                }`}
                              >
                                {claimed ? t('Đã nhận ✓', 'Claimed ✓') : t('Nhận quà', 'Claim Gift')}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoarCubeGame;

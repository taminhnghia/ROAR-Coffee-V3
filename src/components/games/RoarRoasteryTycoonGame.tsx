import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Coffee,
  Coins,
  Flame,
  Gift,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarRoasteryTycoonGameProps {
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

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type ConsoleTab = 'ops' | 'upgrade' | 'contracts';

interface MarketEvent {
  id: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  choiceA: {
    labelVi: string;
    labelEn: string;
    effect: (s: TycoonState) => Partial<TycoonState> & { logVi: string; logEn: string };
  };
  choiceB: {
    labelVi: string;
    labelEn: string;
    effect: (s: TycoonState) => Partial<TycoonState> & { logVi: string; logEn: string };
  };
}

interface TycoonState {
  day: number;
  cash: number; // in thousands VND (e.g. 12000 = 12,000,000đ)
  totalRevenue: number;
  greenKg: number;
  roastedKg: number;
  reputation: number; // 0-100
  cupsSoldTotal: number;
  pricePerCup: number; // in thousands VND (e.g. 42 = 42,000đ)
  beanPricePerKg: number; // fluctuates 110 - 210k
  roastProfile: 'phin' | 'espresso' | 'specialty';
  branchLevel: number; // 1..4
  staffRoaster: number; // 0..3
  staffBarista: number; // 0..3
  staffMarketing: number; // 0..3
  staffB2B: number; // 0..3
  claimedContracts: string[];
  dailyHistory: Array<{ day: number; profit: number; cups: number }>;
  lastLogVi: string;
  lastLogEn: string;
}

const SAVE_KEY = 'roar_roastery_tycoon_save_v1';

const BRANCHES = [
  { level: 1, nameVi: 'Xe Phin Khởi Nghiệp', nameEn: 'Artisan Phin Cart', capCups: 45, cost: 0, upkeep: 450 },
  { level: 2, nameVi: 'Xưởng Rang Probat 15kg', nameEn: '15kg Probat Roastery', capCups: 110, cost: 18000, upkeep: 1100 },
  { level: 3, nameVi: 'Flagship Café Quận 1', nameEn: 'District 1 Flagship Café', capCups: 220, cost: 48000, upkeep: 2400 },
  { level: 4, nameVi: 'Đế Chế Xuất Khẩu B2B', nameEn: 'B2B Export Empire', capCups: 420, cost: 110000, upkeep: 4600 },
];

const STAFF_UPGRADES = [
  {
    key: 'staffRoaster' as const,
    nameVi: 'Master Roaster (Tự động rang)',
    nameEn: 'Master Roaster (Auto-Roast)',
    descVi: 'Tự rang +12kg/ngày & giảm hao hụt nhiệt',
    descEn: 'Auto-roasts +12kg/day with better yield',
    baseCost: 7500,
  },
  {
    key: 'staffBarista' as const,
    nameVi: 'Head Barista (Tăng sức phục vụ)',
    nameEn: 'Head Barista (Serve Capacity)',
    descVi: '+35% tốc độ pha chế & +2 uy tín/ngày',
    descEn: '+35% cup capacity & +2 reputation/day',
    baseCost: 6500,
  },
  {
    key: 'staffMarketing' as const,
    nameVi: 'Team Viral SocialFlow',
    nameEn: 'SocialFlow Growth Team',
    descVi: '+30% lượng khách tự nhiên mỗi ngày',
    descEn: '+30% organic daily café demand',
    baseCost: 9000,
  },
  {
    key: 'staffB2B' as const,
    nameVi: 'Giám đốc B2B & Khách sạn',
    nameEn: 'B2B HoReCa Director',
    descVi: 'Thu nhập sỉ định kỳ +3.800k/ngày mỗi cấp',
    descEn: 'Guaranteed +3,800k/day wholesale income per tier',
    baseCost: 14000,
  },
];

const CONTRACTS = [
  {
    id: 'c_first_25m',
    titleVi: 'Cột mốc 25 Triệu Doanh Thu',
    titleEn: '25M VND Revenue Milestone',
    rewardCash: 6000,
    check: (s: TycoonState) => s.totalRevenue >= 25000,
  },
  {
    id: 'c_rep_75',
    titleVi: 'Thương hiệu Uy Tín 75★',
    titleEn: '75★ Brand Reputation',
    rewardCash: 8000,
    check: (s: TycoonState) => s.reputation >= 75,
  },
  {
    id: 'c_probat',
    titleVi: 'Vận hành Xưởng Rang Probat',
    titleEn: 'Operate Probat Roastery',
    rewardCash: 10000,
    check: (s: TycoonState) => s.branchLevel >= 2,
  },
  {
    id: 'c_flagship',
    titleVi: 'Khai trương Flagship Quận 1',
    titleEn: 'Open Flagship Café',
    rewardCash: 18000,
    check: (s: TycoonState) => s.branchLevel >= 3,
  },
  {
    id: 'c_empire_180m',
    titleVi: 'Đế Chế ROAR 180 Triệu Doanh Thu',
    titleEn: '180M VND ROAR Empire',
    rewardCash: 35000,
    check: (s: TycoonState) => s.totalRevenue >= 180000,
  },
];

const MARKET_EVENTS: MarketEvent[] = [
  {
    id: 'ev_salt_trend',
    titleVi: 'Trend Cà Phê Muối bùng nổ mạng xã hội!',
    titleEn: 'Salted Cream Coffee Goes Viral!',
    descVi: 'Khách hàng đổ xô tìm mua món Cà Phê Muối Rang Mộc. Bạn sẽ đầu tư chiến dịch hay giữ nguyên nhịp?',
    descEn: 'Customers are lining up for Salted Cream Coffee. Invest in a promo push or keep steady margins?',
    choiceA: {
      labelVi: 'Chi 4.000k chạy chiến dịch (+14★ Uy tín, +15kg hạt rang)',
      labelEn: 'Invest 4,000k Promo (+14★ Rep, +15kg roasted)',
      effect: (s) => ({
        cash: Math.max(0, s.cash - 4000),
        reputation: Math.min(100, s.reputation + 14),
        roastedKg: s.roastedKg + 15,
        logVi: 'Chiến dịch Cà Phê Muối viral mạnh, uy tín tăng vọt +14★!',
        logEn: 'Salted Cream viral campaign surged reputation by +14★!',
      }),
    },
    choiceB: {
      labelVi: 'Bán giá cao hơn hưởng lời ngay (+6.500k tiền mặt, -3★)',
      labelEn: 'Capture Surge Margin (+6,500k cash, -3★)',
      effect: (s) => ({
        cash: s.cash + 6500,
        totalRevenue: s.totalRevenue + 6500,
        reputation: Math.max(10, s.reputation - 3),
        logVi: 'Thu ngay +6.500k doanh thu từ cơn sốt Cà Phê Muối.',
        logEn: 'Banked +6,500k instant surge profit.',
      }),
    },
  },
  {
    id: 'ev_highland_harvest',
    titleVi: 'Lô Robusta Honey Đắk Lắk loại 1 giá hời',
    titleEn: 'Direct Dak Lak Honey Robusta Harvest Deal',
    descVi: 'Nông hộ liên kết chào bán trực tiếp 35kg nhân xanh chất lượng cao với giá ưu đãi tại vườn.',
    descEn: 'A partner Highland farm offers 35kg of Grade-1 green beans directly at harvest discount.',
    choiceA: {
      labelVi: 'Ôm trọn lô 35kg (-3.500k, +35kg nhân xanh, +5★)',
      labelEn: 'Buy Full 35kg Lot (-3,500k, +35kg green, +5★)',
      effect: (s) => ({
        cash: Math.max(0, s.cash - 3500),
        greenKg: s.greenKg + 35,
        reputation: Math.min(100, s.reputation + 5),
        logVi: 'Đã nhập 35kg Robusta Honey chuẩn vườn với giá siêu tốt!',
        logEn: 'Secured 35kg Grade-1 Honey Robusta at farm-gate pricing!',
      }),
    },
    choiceB: {
      labelVi: 'Bỏ qua giữ dòng tiền mặt (+2.000k tiền lãi ngân hàng)',
      labelEn: 'Keep Cash Reserve (+2,000k treasury yield)',
      effect: (s) => ({
        cash: s.cash + 2000,
        logVi: 'Giữ vững dòng tiền mặt dự phòng (+2.000k).',
        logEn: 'Preserved liquid reserves (+2,000k).',
      }),
    },
  },
  {
    id: 'ev_hotel_contract',
    titleVi: 'Chuỗi Khách sạn 5 Sao đặt thử mẫu B2B',
    titleEn: '5-Star Hotel Chain Requests B2B Tasting',
    descVi: 'Họ cần 18kg cà phê rang mộc trong hôm nay để ký hợp đồng dài hạn.',
    descEn: 'They need 18kg of freshly roasted beans today to qualify for a long-term supply deal.',
    choiceA: {
      labelVi: 'Giao ngay 18kg hạt rang (+14.000k doanh thu, +10★)',
      labelEn: 'Deliver 18kg Roasted (+14,000k revenue, +10★)',
      effect: (s) =>
        s.roastedKg >= 18
          ? {
              roastedKg: s.roastedKg - 18,
              cash: s.cash + 14000,
              totalRevenue: s.totalRevenue + 14000,
              reputation: Math.min(100, s.reputation + 10),
              logVi: 'Ký thành công đơn khách sạn 5 sao: +14.000k & +10★ Uy tín!',
              logEn: 'Closed 5-star hotel deal: +14,000k & +10★ Reputation!',
            }
          : {
              reputation: Math.max(10, s.reputation - 4),
              logVi: 'Kho hạt rang không đủ 18kg nên lỡ đơn khách sạn (-4★).',
              logEn: 'Insufficient roasted stock (need 18kg), missed deal (-4★).',
            },
    },
    choiceB: {
      labelVi: 'Gửi bộ mẫu nhỏ miễn phí (+4★ Uy tín, không mất kho)',
      labelEn: 'Send Complimentary Sample Kit (+4★ Rep)',
      effect: (s) => ({
        reputation: Math.min(100, s.reputation + 4),
        logVi: 'Khách sạn đánh giá cao sự chuyên nghiệp (+4★).',
        logEn: 'Hotel praised your tasting kit (+4★).',
      }),
    },
  },
  {
    id: 'ev_rainstorm',
    titleVi: 'Mưa lớn kéo dài ở Tây Nguyên',
    titleEn: 'Heavy Monsoon Hits Highland Supply Routes',
    descVi: 'Giá vận chuyển hạt nhân tăng đột biến trong tuần này.',
    descEn: 'Green bean logistics costs spike temporarily across the highlands.',
    choiceA: {
      labelVi: 'Trợ giá cho nông dân giữ nguồn ổn định (-2.500k, +9★)',
      labelEn: 'Support Partner Farmers (-2,500k, +9★)',
      effect: (s) => ({
        cash: Math.max(0, s.cash - 2500),
        reputation: Math.min(100, s.reputation + 9),
        beanPricePerKg: 135,
        logVi: 'Cộng đồng khen ngợi trách nhiệm xã hội của ROAR (+9★)!',
        logEn: 'Community praised ROAR fair-trade support (+9★)!',
      }),
    },
    choiceB: {
      labelVi: 'Tạm tăng giá ly thêm 4k để bù chi phí (+3.500k)',
      labelEn: 'Raise Cup Price Temporarily (+3,500k)',
      effect: (s) => ({
        cash: s.cash + 3500,
        pricePerCup: Math.min(85, s.pricePerCup + 4),
        reputation: Math.max(10, s.reputation - 2),
        logVi: 'Điều chỉnh giá bán nhẹ để giữ biên lợi nhuận (+3.500k).',
        logEn: 'Adjusted retail pricing to protect margin (+3,500k).',
      }),
    },
  },
];

function createInitialState(): TycoonState {
  return {
    day: 1,
    cash: 14000,
    totalRevenue: 0,
    greenKg: 24,
    roastedKg: 16,
    reputation: 52,
    cupsSoldTotal: 0,
    pricePerCup: 44,
    beanPricePerKg: 145,
    roastProfile: 'phin',
    branchLevel: 1,
    staffRoaster: 0,
    staffBarista: 0,
    staffMarketing: 0,
    staffB2B: 0,
    claimedContracts: [],
    dailyHistory: [],
    lastLogVi: 'Ngày 1 khai trương: Hãy nhập hạt xanh, rang mẻ đầu tiên và mở rộng Đế chế ROAR!',
    lastLogEn: 'Day 1 Opening: Source green beans, roast fresh batches, and build your ROAR Empire!',
  };
}

function fmtK(k: number): string {
  if (Math.abs(k) >= 1000) return `${(k / 1000).toFixed(1)}M₫`;
  return `${Math.round(k).toLocaleString()}k₫`;
}

export const RoarRoasteryTycoonGame: React.FC<RoarRoasteryTycoonGameProps> = ({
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
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [tab, setTab] = useState<ConsoleTab>('ops');
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [state, setState] = useState<TycoonState>(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return { ...createInitialState(), ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return createInitialState();
  });
  const [activeEvent, setActiveEvent] = useState<MarketEvent | null>(null);
  const [dayProgress, setDayProgress] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [showFx, setShowFx] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;

  const empireScore = useMemo(() => {
    return Math.round(
      state.totalRevenue / 250 +
        state.reputation * 6 +
        state.branchLevel * 120 +
        state.claimedContracts.length * 90 +
        state.cupsSoldTotal * 0.25
    );
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const simulateDayEnd = useCallback(() => {
    setState((prev) => {
      const branch = BRANCHES.find((b) => b.level === prev.branchLevel) || BRANCHES[0];

      // Auto-roast from Master Roaster
      let nextGreen = prev.greenKg;
      let nextRoasted = prev.roastedKg;
      if (prev.staffRoaster > 0 && nextGreen > 0) {
        const autoAmt = Math.min(nextGreen, prev.staffRoaster * 12);
        nextGreen -= autoAmt;
        nextRoasted += Math.round(autoAmt * 0.85 * 10) / 10;
      }

      // Demand formula based on reputation, marketing, price elasticity, roast profile
      const profilePriceIdeal = prev.roastProfile === 'specialty' ? 58 : prev.roastProfile === 'espresso' ? 50 : 42;
      const priceFactor = Math.max(0.35, 1.35 - (prev.pricePerCup - profilePriceIdeal) * 0.024);
      const marketingFactor = 1 + prev.staffMarketing * 0.3;
      const capacity = Math.round(branch.capCups * (1 + prev.staffBarista * 0.35));
      const rawDemand = Math.round((24 + prev.reputation * 1.15) * priceFactor * marketingFactor * (0.88 + Math.random() * 0.24));
      const desiredCups = Math.min(capacity, Math.max(6, rawDemand));

      // 1 kg roasted coffee yields ~42 cups
      const maxCupsFromStock = Math.floor(nextRoasted * 42);
      const cupsSold = Math.min(desiredCups, maxCupsFromStock);
      const kgUsed = Math.round((cupsSold / 42) * 10) / 10;
      nextRoasted = Math.max(0, Math.round((nextRoasted - kgUsed) * 10) / 10);

      const cafeRevenue = cupsSold * prev.pricePerCup;
      const b2bRevenue = prev.staffB2B * 3800;
      const staffPayroll = (prev.staffRoaster + prev.staffBarista + prev.staffMarketing + prev.staffB2B) * 450;
      const totalUpkeep = branch.upkeep + staffPayroll;
      const dailyProfit = cafeRevenue + b2bRevenue - totalUpkeep;

      const stockoutPenalty = maxCupsFromStock < desiredCups ? -3 : 1;
      const profileBonus = prev.roastProfile === 'specialty' ? 2 : 1;
      const nextRep = Math.max(
        5,
        Math.min(100, prev.reputation + stockoutPenalty + (prev.staffBarista > 0 ? 1 : 0) + (cupsSold > 30 ? profileBonus : 0))
      );

      const nextBeanPrice = Math.max(115, Math.min(205, prev.beanPricePerKg + Math.round((Math.random() - 0.5) * 28)));
      const nextDay = prev.day + 1;

      const logVi =
        cupsSold === 0
          ? `Ngày ${prev.day}: Hết hạt rang trong kho! Hãy rang thêm ngay để không mất khách.`
          : `Ngày ${prev.day}: Bán ${cupsSold} ly (+${fmtK(cafeRevenue + b2bRevenue)}) · Lãi ròng ${dailyProfit >= 0 ? '+' : ''}${fmtK(dailyProfit)}.`;
      const logEn =
        cupsSold === 0
          ? `Day ${prev.day}: Out of roasted stock! Roast beans immediately to serve customers.`
          : `Day ${prev.day}: Sold ${cupsSold} cups (+${fmtK(cafeRevenue + b2bRevenue)}) · Net ${dailyProfit >= 0 ? '+' : ''}${fmtK(dailyProfit)}.`;

      if (dailyProfit > 0) gameSound.coinClink();
      else gameSound.playTick();

      const nextHistory = [...prev.dailyHistory.slice(-11), { day: prev.day, profit: dailyProfit, cups: cupsSold }];

      return {
        ...prev,
        day: nextDay,
        cash: Math.max(0, prev.cash + dailyProfit),
        totalRevenue: prev.totalRevenue + cafeRevenue + b2bRevenue,
        greenKg: Math.round(nextGreen * 10) / 10,
        roastedKg: nextRoasted,
        reputation: nextRep,
        cupsSoldTotal: prev.cupsSoldTotal + cupsSold,
        beanPricePerKg: nextBeanPrice,
        dailyHistory: nextHistory,
        lastLogVi: logVi,
        lastLogEn: logEn,
      };
    });
  }, []);

  // Trigger random market event every 4 days & finish campaign at Day 30
  useEffect(() => {
    if (phase !== 'PLAYING' || activeEvent) return;
    if (state.day > 30) {
      gameSound.playWin();
      setShowFx(true);
      setPhase('GAME_OVER');
      onSaveProgress?.({
        currentLevel: state.branchLevel,
        maxLevel: Math.max(savedProgress?.max_level || 1, state.branchLevel),
        bestScore: Math.max(savedProgress?.best_score || 0, empireScore),
        incrementPlay: true,
      });
      return;
    }
    if (state.day > 1 && state.day % 4 === 0 && dayProgress === 0) {
      const ev = MARKET_EVENTS[(state.day / 4 - 1) % MARKET_EVENTS.length];
      setActiveEvent(ev);
      gameSound.chillBell();
    }
  }, [phase, state.day, activeEvent, dayProgress, empireScore, onSaveProgress, savedProgress?.best_score, savedProgress?.max_level, state.branchLevel]);

  // Real-time day progress loop
  useEffect(() => {
    if (phase !== 'PLAYING' || activeEvent) return;
    const stepMs = speed === 2 ? 95 : 185;
    const timer = window.setInterval(() => {
      setDayProgress((p) => {
        if (p + 5 >= 100) {
          simulateDayEnd();
          return 0;
        }
        return p + 5;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [phase, activeEvent, speed, simulateDayEnd]);

  const handleStart = (fresh: boolean) => {
    ensureLoudspeakerAudioSession();
    gameSound.playClick();
    if (fresh) {
      const init = createInitialState();
      setState(init);
      setDayProgress(0);
      setActiveEvent(null);
    }
    setPhase('PLAYING');
  };

  const handleBuyGreen = (kg: number) => {
    const cost = kg * state.beanPricePerKg;
    if (state.cash < cost) {
      gameSound.playWrong();
      return;
    }
    gameSound.coinClink();
    setState((s) => ({
      ...s,
      cash: s.cash - cost,
      greenKg: Math.round((s.greenKg + kg) * 10) / 10,
      lastLogVi: `Đã nhập +${kg}kg hạt nhân xanh (-${fmtK(cost)}).`,
      lastLogEn: `Purchased +${kg}kg green beans (-${fmtK(cost)}).`,
    }));
  };

  const handleRoastBatch = (kg: number) => {
    const amount = Math.min(kg, state.greenKg);
    if (amount <= 0) {
      gameSound.playWrong();
      return;
    }
    const yieldRate = state.roastProfile === 'specialty' ? 0.86 : 0.82;
    const outKg = Math.round(amount * yieldRate * 10) / 10;
    gameSound.cubeWhoosh(2);
    setState((s) => ({
      ...s,
      greenKg: Math.round((s.greenKg - amount) * 10) / 10,
      roastedKg: Math.round((s.roastedKg + outKg) * 10) / 10,
      lastLogVi: `Rang thành công ${amount}kg → thu ${outKg}kg hạt rang mộc chuẩn ${s.roastProfile.toUpperCase()}!`,
      lastLogEn: `Roasted ${amount}kg → yielded ${outKg}kg fresh ${s.roastProfile.toUpperCase()} beans!`,
    }));
  };

  const handleUpgradeBranch = () => {
    const nextBranch = BRANCHES.find((b) => b.level === state.branchLevel + 1);
    if (!nextBranch || state.cash < nextBranch.cost) {
      gameSound.playWrong();
      return;
    }
    gameSound.playWin();
    setState((s) => ({
      ...s,
      cash: s.cash - nextBranch.cost,
      branchLevel: nextBranch.level,
      reputation: Math.min(100, s.reputation + 10),
      lastLogVi: `Nâng cấp thành công lên ${nextBranch.nameVi}! Sức phục vụ ${nextBranch.capCups} ly/ngày.`,
      lastLogEn: `Expanded to ${nextBranch.nameEn}! Capacity ${nextBranch.capCups} cups/day.`,
    }));
  };

  const handleUpgradeStaff = (key: 'staffRoaster' | 'staffBarista' | 'staffMarketing' | 'staffB2B', baseCost: number) => {
    const curLvl = state[key];
    if (curLvl >= 3) return;
    const cost = Math.round(baseCost * Math.pow(1.7, curLvl));
    if (state.cash < cost) {
      gameSound.playWrong();
      return;
    }
    gameSound.playCorrect();
    setState((s) => ({
      ...s,
      cash: s.cash - cost,
      [key]: curLvl + 1,
      lastLogVi: `Đã nâng cấp đội ngũ lên Cấp ${curLvl + 1} (-${fmtK(cost)}).`,
      lastLogEn: `Upgraded staff role to Lv.${curLvl + 1} (-${fmtK(cost)}).`,
    }));
  };

  const handleClaimContract = (c: (typeof CONTRACTS)[number]) => {
    if (state.claimedContracts.includes(c.id) || !c.check(state)) return;
    gameSound.playWin();
    setState((s) => ({
      ...s,
      cash: s.cash + c.rewardCash,
      claimedContracts: [...s.claimedContracts, c.id],
      lastLogVi: `Hoàn thành hợp đồng "${c.titleVi}"! Thưởng nóng +${fmtK(c.rewardCash)}.`,
      lastLogEn: `Completed contract "${c.titleEn}"! Bonus +${fmtK(c.rewardCash)}.`,
    }));
  };

  const handleResolveEvent = (side: 'A' | 'B') => {
    if (!activeEvent) return;
    gameSound.playCorrect();
    const chosen = side === 'A' ? activeEvent.choiceA : activeEvent.choiceB;
    setState((prev) => {
      const patch = chosen.effect(prev);
      return {
        ...prev,
        ...patch,
        lastLogVi: patch.logVi,
        lastLogEn: patch.logEn,
      };
    });
    setActiveEvent(null);
    setDayProgress(5);
  };

  const handleClaimPrize = async (useExtra: boolean) => {
    if (claiming) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(useExtra, Math.max(empireScore, config?.min_score_to_win || 350));
    } finally {
      setClaiming(false);
    }
  };

  const currentBranch = BRANCHES.find((b) => b.level === state.branchLevel) || BRANCHES[0];
  const nextBranch = BRANCHES.find((b) => b.level === state.branchLevel + 1) || null;
  const minWinScore = config?.min_score_to_win || 350;

  return (
    <div className="rounded-2xl bg-[#0B1611] text-[#F4F1EA] border border-[#C6A667]/25 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* Top Resource HUD */}
      <div className="px-4 sm:px-6 py-3.5 bg-[#07100C] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums">
          <span className="font-bold text-[#C6A667]">
            {isVi ? `NGÀY ${Math.min(30, state.day)}/30` : `DAY ${Math.min(30, state.day)}/30`}
          </span>
          <span className="text-emerald-400 font-bold">
            {isVi ? 'Tiền mặt:' : 'Cash:'} {fmtK(state.cash)}
          </span>
          <span className="text-[#F4F1EA]">
            {isVi ? 'Nhân xanh:' : 'Green:'} {state.greenKg}kg
          </span>
          <span className="text-amber-300">
            {isVi ? 'Hạt rang:' : 'Roasted:'} {state.roastedKg}kg
          </span>
          <span className="text-[#C6A667]">
            ★ {state.reputation}/100
          </span>
          <span className="text-white/80">
            {isVi ? 'Điểm Đế Chế:' : 'Empire:'} <strong>{empireScore}</strong>
          </span>
        </div>

        {phase !== 'TITLE_MENU' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-mono font-bold cursor-pointer whitespace-nowrap"
            >
              {speed}x
            </button>
            <button
              type="button"
              onClick={() => setPhase((p) => (p === 'PLAYING' ? 'PAUSED' : 'PLAYING'))}
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              {phase === 'PLAYING' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{phase === 'PLAYING' ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Tiếp tục' : 'Resume'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleStart(true)}
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-rose-500/30 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chơi lại' : 'Reset'}</span>
            </button>
          </div>
        )}
      </div>

      {/* TITLE MENU */}
      {phase === 'TITLE_MENU' && (
        <div className="p-6 sm:p-10 text-center space-y-6 max-w-2xl mx-auto">
          <div className="space-y-2">
            <p className="text-xs font-mono text-[#C6A667]">
              {isVi ? 'CHIẾN DỊCH KINH DOANH 30 NGÀY · TỰ ĐỘNG LƯU TIẾN ĐỘ' : '30-DAY BUSINESS CAMPAIGN · AUTO-SAVED'}
            </p>
            <h3 className="text-2xl sm:text-3xl font-bold text-white text-balance">
              {isVi ? 'ROAR Empire · Đế Chế Xưởng Rang & Chuỗi Quán' : 'ROAR Empire · Roastery & Café Tycoon'}
            </h3>
            <p className="text-sm text-white/75 leading-relaxed">
              {isVi
                ? 'Khởi nghiệp từ chiếc Xe Phin 14 triệu đồng: săn hạt nhân xanh giá tốt ở Tây Nguyên, chọn mẻ rang chuẩn vị, tuyển Master Roaster & mở rộng lên Flagship Quận 1 và Đế Chế Xuất Khẩu B2B trong 30 ngày!'
                : 'Build a coffee empire from a 14M VND Phin cart: trade Highland green beans, roast artisan batches, hire staff, navigate live market events, and scale to B2B export within 30 days.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left text-xs">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <p className="font-bold text-[#C6A667]">{isVi ? '1. Chuỗi cung ứng thật' : '1. Real Supply Chain'}</p>
              <p className="text-white/70">{isVi ? 'Mua nhân xanh theo giá thị trường → Rang mộc → Bán từng ly.' : 'Buy green beans at live prices → Roast → Serve cups.'}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <p className="font-bold text-[#C6A667]">{isVi ? '2. Nhân sự & 4 Chi nhánh' : '2. Staff & 4 Branches'}</p>
              <p className="text-white/70">{isVi ? 'Nâng cấp Probat 15kg, Flagship Q1 & đội ngũ tự động vận hành.' : 'Unlock Probat 15kg, Flagship Café & automated staff.'}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <p className="font-bold text-[#C6A667]">{isVi ? '3. Sự kiện & Hợp đồng' : '3. Dynamic Events'}</p>
              <p className="text-white/70">{isVi ? 'Xử lý biến cố thị trường & chốt 5 hợp đồng lớn nhận thưởng.' : 'Navigate viral trends, storms & 5 milestone contracts.'}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {state.day > 1 && state.day <= 30 && (
              <button
                type="button"
                onClick={() => handleStart(false)}
                className="px-6 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>{isVi ? `Tiếp tục Ngày ${state.day}` : `Resume Day ${state.day}`}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleStart(true)}
              className="px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{isVi ? 'Bắt đầu Chiến dịch Mới' : 'Start New Campaign'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE GAME CONSOLE */}
      {(phase === 'PLAYING' || phase === 'PAUSED') && (
        <div className="p-4 sm:p-6 space-y-5">
          {/* Day Progress & Live Ticker */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#C6A667]">
                {isVi ? currentBranch.nameVi : currentBranch.nameEn} · {isVi ? `Tổng doanh thu: ${fmtK(state.totalRevenue)}` : `Revenue: ${fmtK(state.totalRevenue)}`}
              </span>
              <span className="text-white/75 truncate max-w-xl">
                {isVi ? state.lastLogVi : state.lastLogEn}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-all duration-150"
                style={{ width: `${dayProgress}%` }}
              />
            </div>
          </div>

          {/* Random Market Event Modal Inline */}
          {activeEvent && (
            <div className="p-4 sm:p-5 rounded-xl bg-[#16281F] border border-[#C6A667] space-y-3">
              <div className="flex items-center gap-2 text-[#C6A667] font-bold text-sm">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{isVi ? activeEvent.titleVi : activeEvent.titleEn}</span>
              </div>
              <p className="text-xs text-white/80 leading-relaxed">
                {isVi ? activeEvent.descVi : activeEvent.descEn}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleResolveEvent('A')}
                  className="p-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold text-left cursor-pointer"
                >
                  A. {isVi ? activeEvent.choiceA.labelVi : activeEvent.choiceA.labelEn}
                </button>
                <button
                  type="button"
                  onClick={() => handleResolveEvent('B')}
                  className="p-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold text-left cursor-pointer"
                >
                  B. {isVi ? activeEvent.choiceB.labelVi : activeEvent.choiceB.labelEn}
                </button>
              </div>
            </div>
          )}

          {/* Console Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-xl bg-white/5 border border-white/10 gap-1">
              {[
                { id: 'ops' as const, vi: 'Rang & Bán hàng', en: 'Roast & Ops', icon: Flame },
                { id: 'upgrade' as const, vi: 'Xưởng & Nhân sự', en: 'Branches & Staff', icon: Building2 },
                { id: 'contracts' as const, vi: `Hợp đồng (${state.claimedContracts.length}/${CONTRACTS.length})`, en: `Contracts (${state.claimedContracts.length}/${CONTRACTS.length})`, icon: Trophy },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                      tab === item.id ? 'bg-[#C6A667] text-[#111111]' : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{isVi ? item.vi : item.en}</span>
                  </button>
                );
              })}
            </div>

            {empireScore >= minWinScore && (
              <button
                type="button"
                onClick={() => setPhase('GAME_OVER')}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chốt Điểm & Nhận Quà ROAR' : 'Finish & Claim Prize'}</span>
              </button>
            )}
          </div>

          {/* TAB 1: OPERATIONS */}
          {tab === 'ops' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Green Bean Market */}
              <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#C6A667] flex items-center gap-1.5">
                    <Coins className="w-4 h-4" />
                    <span>{isVi ? 'Sàn Hạt Nhân Tây Nguyên' : 'Highland Green Bean Market'}</span>
                  </h4>
                  <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums">
                    {state.beanPricePerKg}k₫/kg
                  </span>
                </div>
                <p className="text-xs text-white/65">
                  {isVi ? 'Giá dao động mỗi ngày (115k–205k/kg). Mua lúc giá thấp để tối ưu biên lãi!' : 'Market price shifts daily (115k–205k/kg). Buy low to maximize margin!'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleBuyGreen(10)}
                    className="py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
                  >
                    +10kg ({fmtK(10 * state.beanPricePerKg)})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBuyGreen(30)}
                    className="py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
                  >
                    +30kg ({fmtK(30 * state.beanPricePerKg)})
                  </button>
                </div>
              </div>

              {/* Drum Roaster Controls */}
              <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                <h4 className="text-sm font-bold text-[#C6A667] flex items-center gap-1.5">
                  <Flame className="w-4 h-4" />
                  <span>{isVi ? 'Lò Rang Trống Mộc' : 'Drum Roaster Batch'}</span>
                </h4>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'phin', vi: 'Phin Đậm', en: 'Phin Bold' },
                      { id: 'espresso', vi: 'Espresso', en: 'Espresso' },
                      { id: 'specialty', vi: 'Specialty', en: 'Specialty' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setState((s) => ({ ...s, roastProfile: p.id }))}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold cursor-pointer border ${
                        state.roastProfile === p.id
                          ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                          : 'bg-white/5 text-white/75 border-white/10'
                      }`}
                    >
                      {isVi ? p.vi : p.en}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleRoastBatch(8)}
                    className="py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                  >
                    {isVi ? 'Rang mẻ 8kg' : 'Roast 8kg'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRoastBatch(20)}
                    className="py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                  >
                    {isVi ? 'Rang mẻ 20kg' : 'Roast 20kg'}
                  </button>
                </div>
              </div>

              {/* Retail Pricing & Daily Chart */}
              <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#C6A667] flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4" />
                    <span>{isVi ? 'Giá Bán & Sức Mua' : 'Cup Pricing & Demand'}</span>
                  </h4>
                  <span className="font-mono text-sm font-bold text-white tabular-nums">{state.pricePerCup}.000₫/ly</span>
                </div>
                <input
                  type="range"
                  min={28}
                  max={78}
                  value={state.pricePerCup}
                  onChange={(e) => setState((s) => ({ ...s, pricePerCup: Number(e.target.value) }))}
                  className="w-full accent-[#C6A667] cursor-pointer"
                />
                <div className="flex items-end gap-1 h-12 pt-1">
                  {state.dailyHistory.slice(-10).map((d) => {
                    const h = Math.max(12, Math.min(100, Math.round((Math.abs(d.profit) / 14000) * 100)));
                    return (
                      <div
                        key={d.day}
                        title={`Day ${d.day}: ${fmtK(d.profit)}`}
                        className={`flex-1 rounded-t ${d.profit >= 0 ? 'bg-emerald-500/80' : 'bg-rose-500/80'}`}
                        style={{ height: `${h}%` }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BRANCHES & STAFF */}
          {tab === 'upgrade' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-white/5 border border-[#C6A667]/35 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-mono text-[#C6A667]">
                    {isVi ? `QUY MÔ HIỆN TẠI · CẤP ${state.branchLevel}/4` : `CURRENT SCALE · TIER ${state.branchLevel}/4`}
                  </p>
                  <h4 className="text-base font-bold text-white">
                    {isVi ? currentBranch.nameVi : currentBranch.nameEn} ({currentBranch.capCups} {isVi ? 'ly/ngày' : 'cups/day'})
                  </h4>
                </div>
                {nextBranch ? (
                  <button
                    type="button"
                    disabled={state.cash < nextBranch.cost}
                    onClick={handleUpgradeBranch}
                    className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] disabled:opacity-40 text-[#111111] text-xs font-bold cursor-pointer"
                  >
                    {isVi ? `Mở rộng: ${nextBranch.nameVi} (${fmtK(nextBranch.cost)})` : `Expand: ${nextBranch.nameEn} (${fmtK(nextBranch.cost)})`}
                  </button>
                ) : (
                  <span className="text-xs font-bold text-emerald-400">
                    {isVi ? 'Đã đạt cấp tối đa Đế Chế Xuất Khẩu ✓' : 'Max Export Empire Tier Reached ✓'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STAFF_UPGRADES.map((st) => {
                  const lvl = state[st.key];
                  const cost = Math.round(st.baseCost * Math.pow(1.7, lvl));
                  return (
                    <div key={st.key} className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">
                          {isVi ? st.nameVi : st.nameEn} <span className="text-[#C6A667] font-mono">Lv.{lvl}/3</span>
                        </p>
                        <p className="text-xs text-white/65">{isVi ? st.descVi : st.descEn}</p>
                      </div>
                      <button
                        type="button"
                        disabled={lvl >= 3 || state.cash < cost}
                        onClick={() => handleUpgradeStaff(st.key, st.baseCost)}
                        className="px-3 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-40 text-white text-xs font-bold shrink-0 cursor-pointer"
                      >
                        {lvl >= 3 ? 'MAX' : fmtK(cost)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: CONTRACTS */}
          {tab === 'contracts' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CONTRACTS.map((c) => {
                const done = state.claimedContracts.includes(c.id);
                const ready = !done && c.check(state);
                return (
                  <div
                    key={c.id}
                    className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
                      done
                        ? 'bg-emerald-950/40 border-emerald-500/35'
                        : ready
                          ? 'bg-[#1A2D22] border-[#C6A667]'
                          : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-white">{isVi ? c.titleVi : c.titleEn}</p>
                      <p className="text-xs font-mono text-[#C6A667]">+{fmtK(c.rewardCash)}</p>
                    </div>
                    {done ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : (
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => handleClaimContract(c)}
                        className="px-3 py-2 rounded-lg bg-[#C6A667] disabled:bg-white/10 disabled:text-white/40 text-[#111111] text-xs font-bold cursor-pointer shrink-0"
                      >
                        {ready ? (isVi ? 'Nhận thưởng' : 'Claim') : isVi ? 'Đang chạy' : 'In Progress'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* GAME OVER / CAMPAIGN SUMMARY */}
      {phase === 'GAME_OVER' && (
        <div className="p-6 sm:p-10 text-center space-y-5 max-w-xl mx-auto">
          <Trophy className="w-12 h-12 text-[#C6A667] mx-auto" />
          <div className="space-y-1">
            <p className="text-xs font-mono text-[#C6A667]">{isVi ? 'TỔNG KẾT ĐẾ CHẾ ROAR COFFEE' : 'ROAR EMPIRE SUMMARY'}</p>
            <h3 className="text-2xl font-bold text-white">
              {isVi ? `Điểm Đế Chế: ${empireScore.toLocaleString()}` : `Empire Score: ${empireScore.toLocaleString()}`}
            </h3>
            <p className="text-xs text-white/75">
              {isVi
                ? `Tổng doanh thu ${fmtK(state.totalRevenue)} · ${state.cupsSoldTotal.toLocaleString()} ly đã phục vụ · Uy tín ${state.reputation}★`
                : `Total Revenue ${fmtK(state.totalRevenue)} · ${state.cupsSoldTotal.toLocaleString()} cups served · ${state.reputation}★ Rep`}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {empireScore >= minWinScore && (
              <button
                type="button"
                disabled={claiming}
                onClick={() => handleClaimPrize(remainingFreeToday <= 0)}
                className="px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>
                  {claiming
                    ? isVi ? 'Đang nhận quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Thật Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi Quà (${config?.extra_play_cost_points || 20}đ)` : `Redeem (${config?.extra_play_cost_points || 20} pts)`}
                </span>
              </button>
            )}
            {rewards.length > 0 && !isSignedIn && (
              <button
                type="button"
                onClick={() => onDemoResult(rewards[0])}
                className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                {isVi ? 'Xem Quà Demo' : 'Demo Reward'}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleStart(true)}
              className="px-5 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isVi ? 'Chơi Chiến Dịch Mới' : 'New Campaign'}</span>
            </button>
          </div>
          {!isSignedIn && (
            <p className="text-[11px] text-white/55">
              {isVi ? `Đăng nhập ROAR CLUB để lưu điểm & nhận quà thật (hiện có ${userPoints} điểm).` : 'Sign in to claim real ROAR CLUB rewards.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

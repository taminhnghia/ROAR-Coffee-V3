import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Gift,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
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
type RivalTier = 'apprentice' | 'roaster' | 'scaBoss';
type QuestionCategory = 'roasting' | 'brewing' | 'origins' | 'sensory';

interface RivalProfile {
  id: RivalTier;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  subtitleEn: string;
  accuracy: number;
  speedRange: [number, number];
  scoreMult: number;
}

const RIVALS: RivalProfile[] = [
  {
    id: 'apprentice',
    nameVi: 'Barista Tập Sự',
    nameEn: 'Apprentice Barista',
    subtitleVi: 'Chính xác 60% · Dễ làm quen',
    subtitleEn: '60% Accuracy · Warm-up duel',
    accuracy: 0.6,
    speedRange: [4, 10],
    scoreMult: 1.0,
  },
  {
    id: 'roaster',
    nameVi: 'Trưởng Rang ROAR',
    nameEn: 'ROAR Head Roaster',
    subtitleVi: 'Chính xác 78% · Cạnh tranh gắt',
    subtitleEn: '78% Accuracy · Sharp competitor',
    accuracy: 0.78,
    speedRange: [6, 12],
    scoreMult: 1.35,
  },
  {
    id: 'scaBoss',
    nameVi: 'Giám Khảo SCA Boss',
    nameEn: 'Grand Q-Grader Boss',
    subtitleVi: 'Chính xác 90% · Thưởng ×1.75',
    subtitleEn: '90% Accuracy · ×1.75 Bonus',
    accuracy: 0.9,
    speedRange: [8, 13],
    scoreMult: 1.75,
  },
];

const CATEGORY_LABELS: Record<QuestionCategory, { vi: string; en: string }> = {
  roasting: { vi: 'Rang Xay', en: 'Roasting' },
  brewing: { vi: 'Pha Chế', en: 'Brewing' },
  origins: { vi: 'Vùng Nguyên Liệu', en: 'Origins' },
  sensory: { vi: 'Cảm Quan SCA', en: 'SCA Sensory' },
};

interface TriviaQuestion {
  id: string;
  category: QuestionCategory;
  qVi: string;
  qEn: string;
  optionsVi: [string, string, string, string];
  optionsEn: [string, string, string, string];
  answerIdx: number;
  factVi: string;
  factEn: string;
}

const QUESTION_BANK: TriviaQuestion[] = [
  {
    id: 'espresso_bar',
    category: 'brewing',
    qVi: 'Áp suất tiêu chuẩn chiết xuất một shot Espresso chuẩn Ý là bao nhiêu?',
    qEn: 'What is the standard extraction pressure for a classic Italian espresso shot?',
    optionsVi: ['3 bar', '9 bar', '18 bar', '25 bar'],
    optionsEn: ['3 bar', '9 bar', '18 bar', '25 bar'],
    answerIdx: 1,
    factVi: '9 bar là áp suất vàng giúp hòa tan tinh dầu cà phê tạo lớp crema mịn màu hổ phách.',
    factEn: '9 bars emulsify coffee oils into a dense hazelnut-colored crema.',
  },
  {
    id: 'cau_dat_altitude',
    category: 'origins',
    qVi: 'Vùng trồng Arabica Cầu Đất (Đà Lạt) nổi tiếng nằm ở độ cao khoảng bao nhiêu?',
    qEn: 'At roughly what elevation does the famed Cau Dat Arabica region in Da Lat grow?',
    optionsVi: ['400m – 600m', '800m – 950m', '1.450m – 1.650m', '2.800m – 3.000m'],
    optionsEn: ['400m – 600m', '800m – 950m', '1,450m – 1,650m', '2,800m – 3,000m'],
    answerIdx: 2,
    factVi: 'Độ cao ~1.500m với khí hậu mát quanh năm giúp hạt Arabica chín chậm và tích lũy hương hoa trái.',
    factEn: 'At ~1,500m, cool mountain nights slow cherry ripening, concentrating floral acidity.',
  },
  {
    id: 'robusta_caffeine',
    category: 'sensory',
    qVi: 'So với hạt Arabica, hàm lượng Caffeine trong hạt Robusta thường như thế nào?',
    qEn: 'Compared to Arabica, how much caffeine does Robusta typically contain?',
    optionsVi: ['Thấp hơn một nửa', 'Gần gấp đôi (2.2% – 2.7%)', 'Hoàn toàn bằng nhau', 'Không chứa caffeine'],
    optionsEn: ['Half as much', 'Nearly double (2.2%–2.7%)', 'Exactly the same', 'Zero caffeine'],
    answerIdx: 1,
    factVi: 'Robusta giàu caffeine (~2.4%) giúp tạo vị đậm đà, hậu vị mạnh và lớp crema cực dày.',
    factEn: 'Robusta holds ~2.4% caffeine—almost double Arabica—producing bold body and rich crema.',
  },
  {
    id: 'v60_ratio',
    category: 'brewing',
    qVi: 'Tỷ lệ pha Pour-Over V60 cân bằng phổ biến nhất cho 15g cà phê là bao nhiêu nước?',
    qEn: 'What is the most popular balanced V60 pour-over water weight for 15g of coffee?',
    optionsVi: ['75g (1:5)', '150g (1:10)', '240g – 250g (1:16)', '450g (1:30)'],
    optionsEn: ['75g (1:5)', '150g (1:10)', '240g–250g (1:16)', '450g (1:30)'],
    answerIdx: 2,
    factVi: 'Tỷ lệ 1:16 (15g cà phê : 240ml nước) mang lại độ ngọt, độ chua và độ trong hài hòa.',
    factEn: 'A 1:16 ratio (15g coffee to 240g water) highlights sweetness, clarity, and balanced acidity.',
  },
  {
    id: 'bloom_purpose',
    category: 'brewing',
    qVi: 'Bước "ủ nở" (Bloom 30–45 giây) khi pha V60 hoặc Phin có mục đích chính là gì?',
    qEn: 'What is the main purpose of the 30–45s "Bloom" phase in V60 or Phin brewing?',
    optionsVi: ['Làm nguội nước nhanh', 'Xả khí CO₂ để nước thấm đều bột cà phê', 'Tăng lượng đường tự nhiên', 'Giảm màu nâu của nước'],
    optionsEn: ['Cool down the water', 'Release trapped CO₂ so water extracts evenly', 'Add natural sugar', 'Lighten the brew color'],
    answerIdx: 1,
    factVi: 'Cà phê mới rang chứa nhiều CO₂; nếu không Bloom, bọt khí sẽ đẩy nước ra khiến chiết xuất bị nhạt.',
    factEn: 'Freshly roasted beans hold CO₂ that repels water—blooming vents gas for even extraction.',
  },
  {
    id: 'honey_process',
    category: 'origins',
    qVi: 'Sơ chế "Honey Process" (chế biến mật ong) có dùng mật ong thật tẩm vào hạt không?',
    qEn: 'Does "Honey Process" coffee involve soaking beans in real bee honey?',
    optionsVi: ['Có, ngâm mật ong rừng 48h', 'Không, giữ lại lớp chất nhầy quả cà phê khi phơi', 'Có, phun si-rô đường mía', 'Chỉ dùng cho cà phê hòa tan'],
    optionsEn: ['Yes, soaked in honey 48h', 'No—it dries the bean with sweet fruit mucilage intact', 'Yes, sprayed with cane syrup', 'Only for instant coffee'],
    answerIdx: 1,
    factVi: 'Tên "Honey" xuất phát từ lớp chất nhầy (mucilage) ngọt dính màu vàng mật bám quanh hạt khi phơi giàn.',
    factEn: 'The name refers to the sticky, honey-like fruit mucilage left on the parchment during drying.',
  },
  {
    id: 'first_crack',
    category: 'roasting',
    qVi: 'Âm thanh lách tách đầu tiên khi hạt cà phê nổ bung trong trống rang gọi là gì?',
    qEn: 'What is the audible popping stage when roasting beans first expand called?',
    optionsVi: ['First Crack', 'Crema Burst', 'Degassing Pop', 'Thermal Flash'],
    optionsEn: ['First Crack', 'Crema Burst', 'Degassing Pop', 'Thermal Flash'],
    answerIdx: 0,
    factVi: 'First Crack xảy ra quanh 196°C–205°C khi áp suất hơi nước bên trong làm hạt nở lớn.',
    factEn: 'First Crack occurs around 196°C–205°C as internal steam pressure expands the bean structure.',
  },
  {
    id: 'degas_days',
    category: 'roasting',
    qVi: 'Sau khi rang xong, hạt cà phê nên nghỉ (Degas) khoảng bao lâu để pha Espresso ngon nhất?',
    qEn: 'How long should freshly roasted beans typically rest (degas) before pulling peak espresso?',
    optionsVi: ['Pha ngay sau 5 phút', '7 – 14 ngày', '6 tháng', '1 năm'],
    optionsEn: ['Within 5 minutes', '7 to 14 days', '6 months', '1 year'],
    answerIdx: 1,
    factVi: 'Nghỉ 7–14 ngày giúp xả bớt CO₂ dư thừa, giúp dòng espresso chảy mượt, ít bọt rỗng và ngọt sâu.',
    factEn: 'Resting 7–14 days lets excess CO₂ escape so espresso pulls syrupy rather than gassy.',
  },
  {
    id: 'vietnam_rank',
    category: 'origins',
    qVi: 'Việt Nam hiện giữ vị trí thứ mấy thế giới về sản lượng xuất khẩu cà phê Robusta?',
    qEn: 'Where does Vietnam rank globally in Robusta coffee production?',
    optionsVi: ['Số 1 Thế Giới', 'Số 3 Thế Giới', 'Số 5 Thế Giới', 'Số 8 Thế Giới'],
    optionsEn: ['#1 in the World', '#3 in the World', '#5 in the World', '#8 in the World'],
    answerIdx: 0,
    factVi: 'Việt Nam là cường quốc Robusta số 1 thế giới, nổi bật nhất ở cao nguyên Đắk Lắk, Lâm Đồng, Gia Lai.',
    factEn: 'Vietnam is the world’s #1 Robusta producer, anchored by the volcanic Central Highlands.',
  },
  {
    id: 'cold_brew_time',
    category: 'brewing',
    qVi: 'Thời gian ủ lạnh tiêu chuẩn của Cold Brew (ủ nước lạnh 4–10°C) là bao lâu?',
    qEn: 'What is the typical cold-water steeping window for smooth Cold Brew coffee?',
    optionsVi: ['15 phút', '2 giờ', '12 – 18 giờ', '7 ngày'],
    optionsEn: ['15 minutes', '2 hours', '12 – 18 hours', '7 days'],
    answerIdx: 2,
    factVi: 'Ủ lạnh 12–18 giờ chiết xuất ít axit đắng hơn 60%, cho hậu vị sô-cô-la ngọt mát tự nhiên.',
    factEn: '12–18 hours of cold immersion extracts far less bitterness, creating silky chocolate smoothness.',
  },
  {
    id: 'water_temp',
    category: 'brewing',
    qVi: 'Nhiệt độ nước lý tưởng để pha cà phê rang vừa (Medium Roast) bằng phin hoặc giấy lọc là?',
    qEn: 'What is the ideal brewing water temperature for Medium Roast filter or Phin coffee?',
    optionsVi: ['65°C – 70°C', '90°C – 94°C', '100°C sôi sùng sục', '45°C'],
    optionsEn: ['65°C – 70°C', '90°C – 94°C', '100°C rolling boil', '45°C'],
    answerIdx: 1,
    factVi: '90–94°C hòa tan tối ưu hợp chất thơm mà không làm cháy khét vị đắng gắt của bột cà phê.',
    factEn: '90–94°C extracts sweet aromatics without scorching bitter woody compounds.',
  },
  {
    id: 'sca_specialty',
    category: 'sensory',
    qVi: 'Theo hiệp hội SCA, cà phê đạt từ bao nhiêu điểm trên thang 100 được gọi là Specialty Coffee?',
    qEn: 'According to the SCA scale, what minimum score out of 100 qualifies as Specialty Coffee?',
    optionsVi: ['60 điểm', '70 điểm', '80 điểm trở lên', '95 điểm trở lên'],
    optionsEn: ['60 points', '70 points', '80+ points', '95+ points'],
    answerIdx: 2,
    factVi: 'Mọi lô hạt đạt từ 80/100 điểm trở lên do Q-Grader chấm định đều được công nhận là Specialty Coffee.',
    factEn: 'Lots scoring 80+ out of 100 by certified Q-Graders earn official Specialty Coffee status.',
  },
  {
    id: 'grind_size',
    category: 'brewing',
    qVi: 'Nếu tách cà phê pha ra bị chua loãng và chảy quá nhanh, bạn nên điều chỉnh cỡ xay thế nào?',
    qEn: 'If your brew runs too fast and tastes sour and thin, how should you adjust your grind?',
    optionsVi: ['Xay mịn hơn', 'Xay thô hơn', 'Dùng ít bột hơn', 'Giảm nhiệt độ xuống 70°C'],
    optionsEn: ['Grind finer', 'Grind coarser', 'Use less coffee', 'Drop temp to 70°C'],
    answerIdx: 0,
    factVi: 'Xay mịn hơn làm tăng diện tích tiếp xúc và làm chậm dòng chảy, khắc phục chiết xuất thiếu (under-extraction).',
    factEn: 'Grinding finer increases resistance and surface area, fixing sour under-extraction.',
  },
  {
    id: 'arabica_origin',
    category: 'origins',
    qVi: 'Quốc gia nào được xem là cái nôi khởi nguồn của giống cà phê Arabica?',
    qEn: 'Which country is recognized as the botanical birthplace of Arabica coffee?',
    optionsVi: ['Brazil', 'Ethiopia', 'Colombia', 'Ý'],
    optionsEn: ['Brazil', 'Ethiopia', 'Colombia', 'Italy'],
    answerIdx: 1,
    factVi: 'Cây Coffea Arabica bắt nguồn từ vùng cao nguyên Ethiopia trước khi lan tỏa khắp thế giới.',
    factEn: 'Coffea Arabica originated in the highland forests of Ethiopia before spreading worldwide.',
  },
  {
    id: 'maillard_reaction',
    category: 'roasting',
    qVi: 'Phản ứng hóa học nào trong trống rang (150°C–200°C) tạo ra hương bánh mì nướng, hạt dẻ & caramel?',
    qEn: 'Which roasting reaction (150°C–200°C) creates toasted bread, nutty, and caramel aromatics?',
    optionsVi: ['Phản ứng Maillard', 'Quang hợp ngược', 'Lên men rượu', 'Kết tinh muối'],
    optionsEn: ['Maillard Reaction', 'Reverse Photosynthesis', 'Alcoholic Fermentation', 'Salt Crystallization'],
    answerIdx: 0,
    factVi: 'Phản ứng Maillard giữa axit amin và đường khử là trái tim tạo nên màu nâu và hàng trăm hương thơm cà phê.',
    factEn: 'The Maillard reaction between amino acids and sugars generates hundreds of complex coffee aromas.',
  },
  {
    id: 'peaberry_bean',
    category: 'origins',
    qVi: 'Hạt Culi (Peaberry) quý hiếm có hình dáng đặc trưng như thế nào?',
    qEn: 'What distinctive shape characterizes rare Peaberry (Culi) coffee beans?',
    optionsVi: ['Dẹt mỏng như lá', 'Tròn đơn một nhân duy nhất trong quả', 'Vuông 4 cạnh', 'Dài gấp 3 lần hạt thường'],
    optionsEn: ['Paper-thin flat bean', 'Single round bean inside the cherry', 'Four-sided cube', 'Triple normal length'],
    answerIdx: 1,
    factVi: 'Chỉ khoảng 5% quả cà phê phát triển 1 nhân tròn duy nhất (Culi), tích tụ dưỡng chất đậm vị & thơm nồng.',
    factEn: 'Only ~5% of cherries form a single round Peaberry seed, concentrating bright, dense flavor.',
  },
  {
    id: 'cupping_slurp',
    category: 'sensory',
    qVi: 'Vì sao các giám khảo Q-Grader thường húp mạnh ("slurp") khi nếm thử cà phê Cupping?',
    qEn: 'Why do Q-Graders forcefully "slurp" coffee from spoons during SCA cupping?',
    optionsVi: ['Để làm nguội nhanh hơn', 'Phun sương cà phê đều khắp vòm miệng & khoang mũi', 'Tạo âm thanh cho vui', 'Tách lớp dầu nổi lên'],
    optionsEn: ['To cool it faster', 'Atomize coffee across the palate & retronasal passages', 'Purely for tradition', 'Separate surface oils'],
    answerIdx: 1,
    factVi: 'Húp mạnh hòa trộn oxy và phun sương hương vị lên toàn bộ lưỡi cùng khứu giác vòm họng, giúp nhận diện nốt hương chuẩn xác.',
    factEn: 'Slurping aerates and sprays coffee across taste buds and retronasal receptors for full aroma evaluation.',
  },
  {
    id: 'agtron_scale',
    category: 'roasting',
    qVi: 'Chỉ số Agtron trong xưởng rang chuyên nghiệp dùng để đo lường thông số nào?',
    qEn: 'What does the Agtron scale measure in a professional specialty roastery?',
    optionsVi: ['Độ ẩm không khí', 'Màu sắc / mức độ rang của hạt cà phê', 'Tốc độ gió làm nguội', 'Giá cà phê sàn London'],
    optionsEn: ['Room humidity', 'Roast color / degree of roast development', 'Cooling tray airflow', 'London futures price'],
    answerIdx: 1,
    factVi: 'Chỉ số Agtron càng cao thì hạt rang càng sáng (Light), càng thấp thì hạt rang càng đậm (Dark).',
    factEn: 'Higher Agtron numbers indicate lighter roasts, while lower numbers indicate darker roast levels.',
  },
  {
    id: 'golden_cup_extraction',
    category: 'sensory',
    qVi: 'Tỷ lệ chiết xuất lý tưởng ("Golden Cup Extraction Yield") theo chuẩn SCA nằm trong khoảng nào?',
    qEn: 'What is the SCA "Golden Cup" target extraction yield range for balanced filter coffee?',
    optionsVi: ['5% – 8%', '18% – 22%', '45% – 50%', '80% – 90%'],
    optionsEn: ['5% – 8%', '18% – 22%', '45% – 50%', '80% – 90%'],
    answerIdx: 1,
    factVi: 'Chiết xuất 18–22% hòa tan đủ axit trái cây và đường ngọt mà chưa kéo theo hợp chất gỗ đắng chát.',
    factEn: '18–22% extraction balances bright acidity and sweetness before bitter dry compounds dominate.',
  },
  {
    id: 'roast_development_time',
    category: 'roasting',
    qVi: 'Giai đoạn từ khi bắt đầu First Crack cho tới lúc xả hạt ra khỏi trống rang gọi là gì?',
    qEn: 'What is the phase from First Crack until the beans are dropped into the cooling tray called?',
    optionsVi: ['Thời gian phát triển (Development Time)', 'Giai đoạn sấy khô (Drying)', 'Giai đoạn ủ lạnh', 'Thời gian khử caffein'],
    optionsEn: ['Development Time', 'Drying Phase', 'Cold Immersion', 'Decaffeination Window'],
    answerIdx: 0,
    factVi: 'Tỷ lệ Development Time Ratio (DTR ~15–22%) quyết định cân bằng giữa vị chua sáng và độ ngọt caramel.',
    factEn: 'Development Time Ratio (typically 15–22%) shapes the balance between bright acidity and caramel sweetness.',
  },
];

function playQuizTone(freq: number, duration = 0.14, muted = false, wave: OscillatorType = 'triangle') {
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
    window.setTimeout(() => ctx.close().catch(() => {}), (duration + 0.06) * 1000);
  } catch {}
}

export const RoarCoffeeQuizDuelGame: React.FC<GameProps> = ({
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
  const [rivalId, setRivalId] = useState<RivalTier>('roaster');
  const [muted, setMuted] = useState(false);

  const [questions, setQuestions] = useState<TriviaQuestion[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [eliminated, setEliminated] = useState<number[]>([]);
  const [fiftyLeft, setFiftyLeft] = useState(1);
  const [freezeLeft, setFreezeLeft] = useState(1);
  const [wagerLeft, setWagerLeft] = useState(1);
  const [wagerActive, setWagerActive] = useState(false);

  const [score, setScore] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [lastRoundSummary, setLastRoundSummary] = useState<{
    playerDelta: number;
    rivalDelta: number;
    rivalRight: boolean;
  } | null>(null);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const TOTAL_ROUNDS = 8;
  const rival = RIVALS.find((r) => r.id === rivalId) ?? RIVALS[1];
  const minWin = config?.min_score_to_win ?? 450;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);
  const currentQ = questions[qIdx];
  const isBossShowdown = qIdx === TOTAL_ROUNDS - 1;

  const finishQuiz = useCallback(
    (finalPts: number, finalRivalPts: number, rightAnswers: number) => {
      const wonDuel = finalPts > finalRivalPts;
      const duelBonus = wonDuel ? Math.round(180 * rival.scoreMult) : 0;
      const grandTotal = finalPts + duelBonus;
      setScore(grandTotal);
      setPhase('GAME_OVER');
      if (grandTotal >= minWin || wonDuel) {
        setShowFireworks(true);
        playQuizTone(659, 0.16, muted);
        window.setTimeout(() => playQuizTone(880, 0.24, muted), 130);
      } else {
        playQuizTone(220, 0.22, muted, 'sawtooth');
      }
      onSaveProgress?.({
        currentLevel: rightAnswers,
        maxLevel: Math.max(savedProgress?.max_level ?? 1, rightAnswers),
        bestScore: Math.max(savedProgress?.best_score ?? 0, grandTotal),
        incrementPlay: true,
      });
    },
    [minWin, muted, onSaveProgress, rival.scoreMult, savedProgress]
  );

  const submitAnswer = useCallback(
    (choiceIdx: number) => {
      if (phase !== 'PLAYING' || selectedIdx !== null || !currentQ) return;
      setSelectedIdx(choiceIdx);
      const isRight = choiceIdx === currentQ.answerIdx;
      const stakesMult = (isBossShowdown ? 2 : 1) * (wagerActive ? 2 : 1);

      // Simulate AI Rival response for this round
      const rivalRight = Math.random() < rival.accuracy;
      const [minSpd, maxSpd] = rival.speedRange;
      const rivalSpeed = minSpd + Math.floor(Math.random() * (maxSpd - minSpd + 1));
      const rivalGain = rivalRight ? Math.round((60 + rivalSpeed * 3.5) * (isBossShowdown ? 2 : 1)) : 0;
      const nextRivalScore = rivalScore + rivalGain;
      setRivalScore(nextRivalScore);

      let playerDelta = 0;
      let nextScore = score;
      let nextCorrect = correctCount;

      if (isRight) {
        const nextStreak = streak + 1;
        const speedBonus = Math.round(timeLeft * 4);
        const baseGain = 65 + speedBonus + Math.min(3, nextStreak - 1) * 15;
        playerDelta = Math.round(baseGain * stakesMult * rival.scoreMult);
        nextScore = score + playerDelta;
        nextCorrect = correctCount + 1;
        setStreak(nextStreak);
        setScore(nextScore);
        setCorrectCount(nextCorrect);
        playQuizTone(587, 0.12, muted);
        window.setTimeout(() => playQuizTone(784, 0.16, muted), 95);
      } else {
        setStreak(0);
        if (wagerActive) {
          playerDelta = -30;
          nextScore = Math.max(0, score - 30);
          setScore(nextScore);
        }
        playQuizTone(196, 0.22, muted, 'sawtooth');
      }

      setLastRoundSummary({ playerDelta, rivalDelta: rivalGain, rivalRight });

      if (qIdx >= questions.length - 1) {
        window.setTimeout(() => finishQuiz(nextScore, nextRivalScore, nextCorrect), 1650);
      }
    },
    [
      phase,
      selectedIdx,
      currentQ,
      isBossShowdown,
      wagerActive,
      rival,
      rivalScore,
      score,
      correctCount,
      streak,
      timeLeft,
      muted,
      qIdx,
      questions.length,
      finishQuiz,
    ]
  );

  // Countdown timer
  useEffect(() => {
    if (phase !== 'PLAYING' || selectedIdx !== null) return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          submitAnswer(-1);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, selectedIdx, submitAnswer]);

  const nextQuestion = useCallback(() => {
    if (qIdx >= questions.length - 1) {
      finishQuiz(score, rivalScore, correctCount);
      return;
    }
    setQIdx((i) => i + 1);
    setTimeLeft(15);
    setSelectedIdx(null);
    setEliminated([]);
    setWagerActive(false);
    setLastRoundSummary(null);
  }, [qIdx, questions.length, finishQuiz, score, rivalScore, correctCount]);

  const useFiftyFifty = useCallback(() => {
    if (fiftyLeft <= 0 || selectedIdx !== null || !currentQ) return;
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== currentQ.answerIdx);
    const toRemove = wrongIndices.sort(() => Math.random() - 0.5).slice(0, 2);
    setEliminated(toRemove);
    setFiftyLeft(0);
    playQuizTone(523, 0.1, muted);
  }, [fiftyLeft, selectedIdx, currentQ, muted]);

  const useFreeze = useCallback(() => {
    if (freezeLeft <= 0 || selectedIdx !== null) return;
    setTimeLeft((t) => Math.min(25, t + 8));
    setFreezeLeft(0);
    playQuizTone(659, 0.1, muted);
  }, [freezeLeft, selectedIdx, muted]);

  const useDoubleWager = useCallback(() => {
    if (wagerLeft <= 0 || wagerActive || selectedIdx !== null) return;
    setWagerLeft(0);
    setWagerActive(true);
    playQuizTone(784, 0.14, muted, 'sine');
  }, [wagerLeft, wagerActive, selectedIdx, muted]);

  // Keyboard 1–4, Q/W/E lifelines, Enter/Space for next
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      const k = e.key.toLowerCase();
      if (selectedIdx === null) {
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= 4 && !eliminated.includes(n - 1)) {
          submitAnswer(n - 1);
        } else if (k === 'q') {
          useFiftyFifty();
        } else if (k === 'w') {
          useFreeze();
        } else if (k === 'e') {
          useDoubleWager();
        }
      } else if ((e.key === 'Enter' || e.key === ' ') && qIdx < questions.length - 1) {
        e.preventDefault();
        nextQuestion();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    phase,
    selectedIdx,
    eliminated,
    qIdx,
    questions.length,
    submitAnswer,
    useFiftyFifty,
    useFreeze,
    useDoubleWager,
    nextQuestion,
  ]);

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    // Pull balanced mix across all 4 categories
    const cats: QuestionCategory[] = ['roasting', 'brewing', 'origins', 'sensory'];
    const picked: TriviaQuestion[] = [];
    for (const c of cats) {
      const pool = QUESTION_BANK.filter((q) => q.category === c).sort(() => Math.random() - 0.5);
      picked.push(...pool.slice(0, 2));
    }
    const shuffled = picked.sort(() => Math.random() - 0.5).slice(0, TOTAL_ROUNDS);

    setMode(playMode);
    setQuestions(shuffled);
    setQIdx(0);
    setTimeLeft(15);
    setSelectedIdx(null);
    setEliminated([]);
    setFiftyLeft(1);
    setFreezeLeft(1);
    setWagerLeft(1);
    setWagerActive(false);
    setScore(0);
    setRivalScore(0);
    setLastRoundSummary(null);
    setStreak(0);
    setCorrectCount(0);
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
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

  const totalDuelPts = Math.max(1, score + rivalScore);
  const playerSharePct = score === 0 && rivalScore === 0 ? 50 : Math.max(10, Math.min(90, Math.round((score / totalDuelPts) * 100)));
  const beatRival = score > rivalScore;

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#0A1F18] via-[#102E24] to-[#061410] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[540px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi
              ? 'Đấu Trường 1v1 vs Đối Thủ AI · 20 Câu Hỏi SCA & Vòng Boss ×2'
              : '1v1 Arena vs AI Rival · 20 SCA Questions & ×2 Boss Showdown'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Đấu Trường Q-Grader 1v1 (Quiz Duel Pro)' : 'ROAR Q-Grader 1v1 Arena'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-white/80">
          <span>
            {vi ? 'Câu' : 'Q'}:{' '}
            <strong className="text-[#C6A667]">
              {Math.min(qIdx + 1, TOTAL_ROUNDS)}/{TOTAL_ROUNDS}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Bạn' : 'You'}: <strong className="text-emerald-300">{score}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            AI: <strong className="text-rose-300">{rivalScore}</strong>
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
            <Swords className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-xl space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'So Tài Tri Thức Cà Phê 1v1 Với Cao Thủ AI' : 'Head-to-Head Coffee Knowledge Duel vs AI'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Thi đấu 8 câu hỏi tốc độ (4 chủ đề Rang · Pha · Vùng · SCA) cùng 3 quyền trợ giúp [Q] 50:50, [W] +8s, [E] ×2 Cược Điểm. Vòng 8/8 nhân đôi điểm — đánh bại AI để nhận +${Math.round(180 * rival.scoreMult)}đ thưởng hạ gục!`
                : `Battle across 8 rapid-fire SCA rounds with 3 lifelines ([Q] 50:50, [W] +8s, [E] ×2 Wager). Round 8/8 is a ×2 Boss Showdown — outscore your AI rival for a +${Math.round(180 * rival.scoreMult)} Knockout Bonus!`}
            </p>
          </div>

          {/* 3 AI Rival Tiers */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full max-w-2xl text-left">
            {RIVALS.map((r) => {
              const selected = r.id === rivalId;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRivalId(r.id)}
                  className={`p-3 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#C6A667]/20 border-[#C6A667] text-white'
                      : 'bg-white/[0.05] border-white/15 text-white/75 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="truncate">{vi ? r.nameVi : r.nameEn}</span>
                    <span className="font-mono text-[#C6A667] ml-1">×{r.scoreMult}</span>
                  </div>
                  <p className="text-[11px] text-white/65 mt-1">{vi ? r.subtitleVi : r.subtitleEn}</p>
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
                    ? `Vào Đấu Trường (Còn ${remainingFreeToday} lượt)`
                    : `Enter Arena (${remainingFreeToday} free)`
                  : vi
                    ? `Vào Đấu Trường (${extraCost}đ · Ví ${userPoints}đ)`
                    : `Enter Arena (${extraCost} pts)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => startGame('demo')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Luyện Đấu Miễn Phí' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'PLAYING' && currentQ && (
        <div className="flex-1 flex flex-col justify-between gap-3.5 max-w-2xl w-full mx-auto">
          {/* 1v1 Tug-of-War Scoreboard */}
          <div className="rounded-xl bg-black/30 border border-white/10 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-emerald-300 font-mono tabular-nums">
                {vi ? 'BẠN' : 'YOU'}: {score}
                {streak >= 2 && (
                  <span className="ml-2 text-amber-300">
                    <Flame className="w-3 h-3 inline -mt-0.5" /> ×{streak}
                  </span>
                )}
              </span>
              <span className="text-[11px] text-white/60">VS</span>
              <span className="text-rose-300 font-mono tabular-nums">
                {vi ? rival.nameVi : rival.nameEn}: {rivalScore}
              </span>
            </div>
            <div className="h-2 rounded-full bg-rose-500/40 overflow-hidden flex">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${playerSharePct}%` }}
              />
            </div>
          </div>

          {/* Timer + 3 Tactical Lifelines */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-mono tabular-nums">
              <Clock className={`w-4 h-4 ${timeLeft <= 5 ? 'text-rose-400' : 'text-[#C6A667]'}`} />
              <span className={timeLeft <= 5 ? 'text-rose-300 font-bold' : 'text-white font-semibold'}>
                {timeLeft}s
              </span>
              <span className="px-2 py-0.5 rounded bg-white/10 text-[#F3D79B] font-sans text-[11px] font-semibold">
                {vi ? CATEGORY_LABELS[currentQ.category].vi : CATEGORY_LABELS[currentQ.category].en}
              </span>
              {isBossShowdown && (
                <span className="px-2 py-0.5 rounded bg-amber-500/25 border border-amber-300/60 text-amber-200 font-sans text-[11px] font-bold">
                  {vi ? 'VÒNG BOSS ×2' : 'BOSS ×2'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={fiftyLeft <= 0 || selectedIdx !== null}
                onClick={useFiftyFifty}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white font-semibold cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#C6A667]" />
                <span>[Q] 50:50 ({fiftyLeft})</span>
              </button>
              <button
                type="button"
                disabled={freezeLeft <= 0 || selectedIdx !== null}
                onClick={useFreeze}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white font-semibold cursor-pointer whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5 text-emerald-300" />
                <span>[W] +8s ({freezeLeft})</span>
              </button>
              <button
                type="button"
                disabled={(wagerLeft <= 0 && !wagerActive) || selectedIdx !== null}
                onClick={useDoubleWager}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap border ${
                  wagerActive
                    ? 'bg-amber-400 text-[#111] border-amber-300'
                    : 'bg-white/10 hover:bg-white/20 border-transparent text-white disabled:opacity-40'
                }`}
              >
                <Zap className={`w-3.5 h-3.5 ${wagerActive ? 'text-[#111]' : 'text-amber-300'}`} />
                <span>
                  {wagerActive
                    ? vi
                      ? 'Đang Cược ×2!'
                      : '×2 Active!'
                    : `[E] ${vi ? 'Cược ×2' : '×2 Wager'} (${wagerLeft})`}
                </span>
              </button>
            </div>
          </div>

          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${timeLeft <= 5 ? 'bg-rose-400' : 'bg-[#C6A667]'}`}
              style={{ width: `${Math.min(100, (timeLeft / 15) * 100)}%` }}
            />
          </div>

          <div className="rounded-2xl bg-white/[0.06] border border-white/12 p-4 sm:p-5 space-y-4">
            <h4 className="text-base sm:text-lg font-bold leading-snug text-white">
              {vi ? currentQ.qVi : currentQ.qEn}
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(vi ? currentQ.optionsVi : currentQ.optionsEn).map((opt, idx) => {
                const isRemoved = eliminated.includes(idx);
                const isPicked = selectedIdx === idx;
                const isCorrect = idx === currentQ.answerIdx;

                let cls = 'bg-white/8 hover:bg-white/16 border-white/15 text-white';
                if (selectedIdx !== null) {
                  if (isCorrect) cls = 'bg-emerald-600/40 border-emerald-300 text-white';
                  else if (isPicked) cls = 'bg-rose-600/40 border-rose-300 text-white';
                  else cls = 'bg-white/5 border-white/10 text-white/45';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isRemoved || selectedIdx !== null}
                    onClick={() => submitAnswer(idx)}
                    className={`min-h-[54px] px-4 py-3 rounded-xl border text-left text-sm font-semibold flex items-center justify-between gap-2 transition-colors ${
                      isRemoved ? 'opacity-20 line-through cursor-not-allowed bg-black/20 border-white/5' : `${cls} cursor-pointer`
                    }`}
                  >
                    <span>
                      <span className="font-mono text-xs text-[#C6A667] mr-2">[{idx + 1}]</span>
                      {opt}
                    </span>
                    {selectedIdx !== null && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />}
                    {selectedIdx !== null && isPicked && !isCorrect && <XCircle className="w-4 h-4 text-rose-300 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {selectedIdx !== null && (
              <div className="rounded-xl bg-[#071510] border border-[#C6A667]/35 p-3.5 space-y-2.5">
                {lastRoundSummary && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums border-b border-white/10 pb-2">
                    <span className={lastRoundSummary.playerDelta > 0 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                      {vi ? 'Bạn' : 'You'}:{' '}
                      {lastRoundSummary.playerDelta >= 0 ? `+${lastRoundSummary.playerDelta}đ` : `${lastRoundSummary.playerDelta}đ`}
                    </span>
                    <span className={lastRoundSummary.rivalRight ? 'text-amber-200' : 'text-white/55'}>
                      {vi ? rival.nameVi : rival.nameEn}:{' '}
                      {lastRoundSummary.rivalRight
                        ? `+${lastRoundSummary.rivalDelta}đ`
                        : vi
                          ? 'Trả lời sai (+0đ)'
                          : 'Missed (+0)'}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs sm:text-sm text-[#F3D79B] leading-relaxed flex-1">
                    {vi ? currentQ.factVi : currentQ.factEn}
                  </p>
                  {qIdx < questions.length - 1 && (
                    <button
                      type="button"
                      onClick={nextQuestion}
                      className="px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-xs cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {qIdx === TOTAL_ROUNDS - 2
                        ? vi
                          ? 'Tới Vòng Boss ×2 →'
                          : 'Boss Showdown ×2 →'
                        : vi
                          ? 'Câu Tiếp →'
                          : 'Next →'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            {beatRival ? <Trophy className="w-7 h-7 text-[#C6A667]" /> : <Award className="w-7 h-7 text-[#C6A667]" />}
          </div>
          <div className="space-y-1.5 max-w-md">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {beatRival
                ? vi
                  ? `Hạ Gục ${rival.nameVi} Thuyết Phục!`
                  : `Defeated ${rival.nameEn}!`
                : score >= minWin
                  ? vi
                    ? 'Đạt Chuẩn Q-Grader Xuất Sắc!'
                    : 'Certified Coffee Q-Grader!'
                  : vi
                    ? 'Hoàn Thành Trận Đấu Tri Thức'
                    : 'Arena Duel Complete'}
            </h4>
            <p className="text-sm text-white/80 font-mono tabular-nums">
              {vi ? 'Bạn' : 'You'}: <strong className="text-emerald-300">{score}</strong> vs{' '}
              {vi ? rival.nameVi : rival.nameEn}: <strong className="text-rose-300">{rivalScore}</strong>
            </p>
            <p className="text-xs text-white/70 font-mono tabular-nums">
              {vi ? 'Trả lời đúng' : 'Correct'}: {correctCount}/{TOTAL_ROUNDS} · {vi ? 'Kỷ lục' : 'Best'}: {bestScore}
            </p>
            <p className="text-lg font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Tổng điểm' : 'Final Score'}: {score} ({vi ? `Mục tiêu ${minWin}đ` : `Target ${minWin}`})
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {score >= minWin && !rewardClaimed && (
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaimReward}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer whitespace-nowrap"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (vi ? 'Đang mở quà...' : 'Claiming...') : vi ? 'Nhận Thưởng ROAR' : 'Claim Reward'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => startGame(mode)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer border border-white/15 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{vi ? 'Tái Đấu Bộ Đề Mới' : 'Rematch New Deck'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

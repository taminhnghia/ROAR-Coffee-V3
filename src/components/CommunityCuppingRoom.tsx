import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Check, EyeOff, FlaskConical, Send, Share2, Shuffle, Sparkles, Star, Trophy } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';
import { gameSound } from './games/RoarGamesSound';

interface SensoryScores {
  body: number; // 1-10
  aroma: number; // 1-10
  acidity: number; // 1-10
  sweetness: number; // 1-10
  balance: number; // 1-10
}

interface QGraderStats {
  bestScore: number;
  attempts: number;
  streak80: number;
}

const QGRADER_STORAGE_KEY = 'roar_qgrader_stats_v1';

function loadQGraderStats(): QGraderStats {
  if (typeof window === 'undefined') return { bestScore: 0, attempts: 0, streak80: 0 };
  try {
    const raw = window.localStorage.getItem(QGRADER_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      bestScore: Number(parsed?.bestScore || 0),
      attempts: Number(parsed?.attempts || 0),
      streak80: Number(parsed?.streak80 || 0),
    };
  } catch {
    return { bestScore: 0, attempts: 0, streak80: 0 };
  }
}

function getQGraderRank(accuracy: number) {
  if (accuracy >= 92) return { vi: 'Q-Grader ROAR Đẳng Cấp', en: 'Master ROAR Q-Grader', color: '#FDE047' };
  if (accuracy >= 84) return { vi: 'Chuyên Gia Cảm Quan', en: 'Sensory Specialist', color: '#86EFAC' };
  if (accuracy >= 72) return { vi: 'Sành Vị Tây Nguyên', en: 'Highland Connoisseur', color: '#E8CA86' };
  return { vi: 'Tân Binh Thử Nếm', en: 'Cupping Apprentice', color: '#CBD5E1' };
}

interface CuppingReview {
  id: string;
  productSlug: string;
  reviewer: string;
  method: string;
  rating: number; // 1-5
  scores: SensoryScores;
  notes: string[];
  comment: string;
  dateLabel: string;
}

interface CuppingCatalogItem {
  slug: string;
  nameVi: string;
  nameEn: string;
  originVi: string;
  originEn: string;
  roasterScores: SensoryScores;
  signatureNotesVi: string[];
}

const CUPPING_PRODUCTS: CuppingCatalogItem[] = [
  {
    slug: 'roar-dam-bold',
    nameVi: 'ROAR Đậm Bold (Robusta Honey)',
    nameEn: 'ROAR Bold (Robusta Honey)',
    originVi: 'Đắk Lắk · Rang đậm vừa',
    originEn: 'Dak Lak · Medium-Dark',
    roasterScores: { body: 9.4, aroma: 8.3, acidity: 3.4, sweetness: 7.4, balance: 8.2 },
    signatureNotesVi: ['Sô-cô-la đen', 'Hạt dẻ rang', 'Caramel cháy', 'Hậu sâu'],
  },
  {
    slug: 'arabica-selection',
    nameVi: 'Arabica Selection Cầu Đất 1.500m',
    nameEn: 'Cau Dat 1,500m Arabica Selection',
    originVi: 'Lâm Đồng · Rang vừa sáng',
    originEn: 'Lam Dong · Light-Medium',
    roasterScores: { body: 6.4, aroma: 9.5, acidity: 8.6, sweetness: 8.8, balance: 9.1 },
    signatureNotesVi: ['Hoa nhài', 'Cam quýt', 'Mật ong rừng', 'Trà ô long'],
  },
  {
    slug: 'roar-espresso-gold',
    nameVi: 'ROAR Espresso Gold',
    nameEn: 'ROAR Espresso Gold',
    originVi: 'Cầu Đất × Đắk Lắk · Rang vừa chuẩn máy',
    originEn: 'Cau Dat × Dak Lak · Espresso Roast',
    roasterScores: { body: 8.7, aroma: 9.0, acidity: 5.8, sweetness: 8.5, balance: 9.2 },
    signatureNotesVi: ['Crema dày', 'Cacao sữa', 'Hạnh nhân', 'Ngọt thanh'],
  },
  {
    slug: 'robusta-house-blend',
    nameVi: 'Robusta House Blend (Phin Sữa Đá)',
    nameEn: 'Robusta House Blend',
    originVi: 'Tây Nguyên · Rang truyền thống',
    originEn: 'Central Highlands · Traditional Roast',
    roasterScores: { body: 9.2, aroma: 8.0, acidity: 3.0, sweetness: 7.6, balance: 8.4 },
    signatureNotesVi: ['Đậm chịu đá', 'Mạch nha', 'Cacao đắng', 'Êm cổ'],
  },
  {
    slug: 'signature-reserve',
    nameVi: 'ROAR Signature Reserve Micro-Lot',
    nameEn: 'ROAR Signature Reserve Micro-Lot',
    originVi: 'Lô tuyển chọn giới hạn · Sơ chế Honey/Anaerobic',
    originEn: 'Limited Micro-Lot · Honey/Anaerobic',
    roasterScores: { body: 8.5, aroma: 9.7, acidity: 7.6, sweetness: 9.3, balance: 9.5 },
    signatureNotesVi: ['Trái cây chín', 'Rượu vang nhẹ', 'Mật hoa', 'Hậu kéo dài'],
  },
  {
    slug: 'roar-soi-ben-bi',
    nameVi: 'ROAR Sói Bền Bỉ (70% Robusta Honey · 30% Culi)',
    nameEn: 'ROAR Enduring Wolf (Robusta Honey & Culi)',
    originVi: 'Đắk Lắk × Lâm Đồng · Rang vừa đậm chịu đá',
    originEn: 'Dak Lak × Lam Dong · Iced Endurance Roast',
    roasterScores: { body: 9.6, aroma: 8.6, acidity: 3.1, sweetness: 7.9, balance: 8.6 },
    signatureNotesVi: ['Sô-cô-la đen 75%', 'Gỗ tuyết tùng', 'Hạnh nhân rang', 'Chịu đá bền'],
  },
  {
    slug: 'roar-cu-meo-thanh-tao',
    nameVi: 'ROAR Cú Mèo Thanh Tao (100% Arabica Cầu Đất)',
    nameEn: 'ROAR Scholar Owl (100% Cau Dat Arabica)',
    originVi: 'Cầu Đất 1.500m · Rang sáng-vừa Pour-Over',
    originEn: 'Cau Dat 1,500m · Light-Medium Filter Roast',
    roasterScores: { body: 6.2, aroma: 9.7, acidity: 8.7, sweetness: 9.1, balance: 9.3 },
    signatureNotesVi: ['Hoa nhài trắng', 'Vỏ cam chanh', 'Trà ô long', 'Mật ong thanh'],
  },
  {
    slug: 'roar-rong-thang-long',
    nameVi: 'ROAR Rồng Thăng Long (Khí Phách Tuyển Chọn)',
    nameEn: 'ROAR Imperial Dragon (Heritage Flagship)',
    originVi: 'Đắk Lắk × Cầu Đất · 50% Honey · 30% CBU · 20% Culi',
    originEn: 'Dak Lak × Cau Dat · 50% Honey · 30% CBU · 20% Culi',
    roasterScores: { body: 9.2, aroma: 9.5, acidity: 5.6, sweetness: 9.2, balance: 9.6 },
    signatureNotesVi: ['Mật ong rừng', 'Cacao nguyên chất', 'Quế ấm', 'Trái cây chín'],
  },
];

const FLAVOR_NOTE_CHIPS = [
  'Sô-cô-la đen',
  'Hạt dẻ rang',
  'Caramel',
  'Hoa nhài',
  'Cam chanh',
  'Mật ong',
  'Trái cây chín',
  'Gỗ thông ấm',
  'Kem béo mịn',
  'Hậu ngọt kéo dài',
];

const INITIAL_REVIEWS: CuppingReview[] = [
  {
    id: 'rev-1',
    productSlug: 'roar-dam-bold',
    reviewer: 'Hoàng Minh · Barista Q.3',
    method: 'Phin truyền thống',
    rating: 5,
    scores: { body: 9.5, aroma: 8.5, acidity: 3.5, sweetness: 7.5, balance: 8.5 },
    notes: ['Sô-cô-la đen', 'Hạt dẻ rang', 'Hậu ngọt kéo dài'],
    comment: 'Pha phin với sữa đặc cực dày, đá tan vẫn không bị loãng mùi cà phê. Rất sạch vị, không gắt cổ.',
    dateLabel: '2 ngày trước',
  },
  {
    id: 'rev-2',
    productSlug: 'arabica-selection',
    reviewer: 'Lan Anh · Home Brewer',
    method: 'Pour-Over V60',
    rating: 5,
    scores: { body: 6.5, aroma: 9.6, acidity: 8.5, sweetness: 9.0, balance: 9.2 },
    notes: ['Hoa nhài', 'Cam chanh', 'Mật ong'],
    comment: 'Mở túi ra thơm nức mùi hoa trắng. Để nguội xuống 50°C uống ngọt thanh như trà trái cây.',
    dateLabel: 'Hôm qua',
  },
  {
    id: 'rev-3',
    productSlug: 'roar-espresso-gold',
    reviewer: 'Đức Thành · Chủ quán Đà Nẵng',
    method: 'Espresso 9 Bar',
    rating: 5,
    scores: { body: 8.8, aroma: 9.1, acidity: 5.5, sweetness: 8.6, balance: 9.3 },
    notes: ['Kem béo mịn', 'Caramel', 'Sô-cô-la đen'],
    comment: 'Chiết xuất 18g → 36g trong 28 giây ra lớp crema hổ phách dày mịn, pha Latte khách khen liên tục.',
    dateLabel: 'Hôm nay',
  },
  {
    id: 'rev-4',
    productSlug: 'signature-reserve',
    reviewer: 'Khánh Vy · Cupping Club',
    method: 'Pour-Over V60',
    rating: 5,
    scores: { body: 8.4, aroma: 9.8, acidity: 7.8, sweetness: 9.4, balance: 9.5 },
    notes: ['Trái cây chín', 'Mật ong', 'Hậu ngọt kéo dài'],
    comment: 'Tầng hương rất phức hợp, vừa có độ dày êm vừa bung hương trái cây nhiệt đới cực cuốn.',
    dateLabel: 'Hôm nay',
  },
  {
    id: 'rev-5',
    productSlug: 'roar-soi-ben-bi',
    reviewer: 'Quốc Bảo · Dev Lead Thủ Đức',
    method: 'Phin truyền thống',
    rating: 5,
    scores: { body: 9.6, aroma: 8.7, acidity: 3.0, sweetness: 8.0, balance: 8.7 },
    notes: ['Sô-cô-la đen', 'Gỗ thông ấm', 'Hậu ngọt kéo dài'],
    comment: 'Pha 24g phin đen đá ngồi code 3 tiếng đá tan hết mà vị sô-cô-la đen vẫn đậm chất, quá bền vị!',
    dateLabel: 'Hôm nay',
  },
  {
    id: 'rev-6',
    productSlug: 'roar-cu-meo-thanh-tao',
    reviewer: 'Minh Thư · Book Club Q.1',
    method: 'Pour-Over V60',
    rating: 5,
    scores: { body: 6.3, aroma: 9.7, acidity: 8.6, sweetness: 9.2, balance: 9.4 },
    notes: ['Hoa nhài', 'Cam chanh', 'Mật ong'],
    comment: 'Ủ Cold Brew 18 tiếng ra nước trong như trà ô long, thơm hoa nhài và cam chanh rất êm dịu để đọc sách tối.',
    dateLabel: 'Hôm nay',
  },
  {
    id: 'rev-7',
    productSlug: 'roar-rong-thang-long',
    reviewer: 'Anh Tuấn · Founder Hà Nội',
    method: 'Espresso 9 Bar',
    rating: 5,
    scores: { body: 9.2, aroma: 9.6, acidity: 5.5, sweetness: 9.3, balance: 9.6 },
    notes: ['Mật ong', 'Sô-cô-la đen', 'Trái cây chín', 'Hậu ngọt kéo dài'],
    comment: 'Phối trộn 3 dòng hạt quá đỉnh: mở đầu dày lực như Robusta Honey, hậu vị bật lên mật ong & trái cây chín của Cầu Đất.',
    dateLabel: 'Vừa xong',
  },
];

const STORAGE_KEY = 'roar_community_cupping_v1';

function loadReviews(): CuppingReview[] {
  if (typeof window === 'undefined') return INITIAL_REVIEWS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_REVIEWS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_REVIEWS;
    const existingIds = new Set(parsed.map((item: CuppingReview) => item.id));
    const missingSeeded = INITIAL_REVIEWS.filter((item) => !existingIds.has(item.id));
    return missingSeeded.length > 0 ? [...parsed, ...missingSeeded] : parsed;
  } catch {
    return INITIAL_REVIEWS;
  }
}

const AXES: Array<{ key: keyof SensoryScores; labelVi: string; labelEn: string }> = [
  { key: 'body', labelVi: 'Độ Đậm', labelEn: 'Body' },
  { key: 'aroma', labelVi: 'Hương Thơm', labelEn: 'Aroma' },
  { key: 'acidity', labelVi: 'Chua Thanh', labelEn: 'Acidity' },
  { key: 'sweetness', labelVi: 'Ngọt Hậu', labelEn: 'Sweetness' },
  { key: 'balance', labelVi: 'Cân Bằng', labelEn: 'Balance' },
];

function computeRadarPoints(scores: SensoryScores, cx: number, cy: number, radius: number): string {
  return AXES.map((axis, idx) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / AXES.length;
    const val = Math.max(1, Math.min(10, scores[axis.key])) / 10;
    const x = cx + Math.cos(angle) * radius * val;
    const y = cy + Math.sin(angle) * radius * val;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

export const CommunityCuppingRoom: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, showToast } = useStore();
  const isVi = lang === 'vi';

  const [roomMode, setRoomMode] = useState<'community' | 'blind_qgrader'>('community');
  const [selectedSlug, setSelectedSlug] = useState<string>(CUPPING_PRODUCTS[0].slug);
  const [reviews, setReviews] = useState<CuppingReview[]>(() => loadReviews());
  const [reviewer, setReviewer] = useState(user?.fullName || '');
  const [method, setMethod] = useState('Phin truyền thống');
  const [rating, setRating] = useState(5);
  const [draftScores, setDraftScores] = useState<SensoryScores>({
    body: 8.5,
    aroma: 8.5,
    acidity: 5.5,
    sweetness: 8.0,
    balance: 8.5,
  });
  const [pickedNotes, setPickedNotes] = useState<string[]>(['Sô-cô-la đen', 'Hậu ngọt kéo dài']);
  const [comment, setComment] = useState('');
  const [pageCopied, setPageCopied] = useState(false);

  // Blind Q-Grader Challenge State
  const [blindGuess, setBlindGuess] = useState<SensoryScores>({
    body: 7.0,
    aroma: 7.5,
    acidity: 5.0,
    sweetness: 7.5,
    balance: 7.5,
  });
  const [blindResult, setBlindResult] = useState<{
    accuracy: number;
    avgDelta: number;
    deltas: Record<keyof SensoryScores, number>;
  } | null>(null);
  const [qStats, setQStats] = useState<QGraderStats>(() => loadQGraderStats());

  const activeProduct = useMemo(
    () => CUPPING_PRODUCTS.find((p) => p.slug === selectedSlug) || CUPPING_PRODUCTS[0],
    [selectedSlug]
  );

  const productReviews = useMemo(
    () => reviews.filter((r) => r.productSlug === selectedSlug),
    [reviews, selectedSlug]
  );

  const communityAvg = useMemo<SensoryScores>(() => {
    if (!productReviews.length) return activeProduct.roasterScores;
    const sum: SensoryScores = { body: 0, aroma: 0, acidity: 0, sweetness: 0, balance: 0 };
    productReviews.forEach((r) => {
      sum.body += r.scores.body;
      sum.aroma += r.scores.aroma;
      sum.acidity += r.scores.acidity;
      sum.sweetness += r.scores.sweetness;
      sum.balance += r.scores.balance;
    });
    const n = productReviews.length;
    return {
      body: Number((sum.body / n).toFixed(1)),
      aroma: Number((sum.aroma / n).toFixed(1)),
      acidity: Number((sum.acidity / n).toFixed(1)),
      sweetness: Number((sum.sweetness / n).toFixed(1)),
      balance: Number((sum.balance / n).toFixed(1)),
    };
  }, [productReviews, activeProduct]);

  const avgStars = useMemo(() => {
    if (!productReviews.length) return '4.9';
    const avg = productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length;
    return avg.toFixed(1);
  }, [productReviews]);

  const toggleNote = (note: string) => {
    setPickedNotes((prev) =>
      prev.includes(note) ? prev.filter((n) => n !== note) : prev.length < 4 ? [...prev, note] : prev
    );
  };

  const handleRandomBlindSample = () => {
    const others = CUPPING_PRODUCTS.filter((p) => p.slug !== selectedSlug);
    const next = others[Math.floor(Math.random() * others.length)] || CUPPING_PRODUCTS[0];
    setSelectedSlug(next.slug);
    setBlindResult(null);
    setBlindGuess({ body: 7.0, aroma: 7.5, acidity: 5.5, sweetness: 7.5, balance: 7.5 });
    gameSound.playClick();
  };

  const handleGradeBlindCupping = () => {
    const ref = activeProduct.roasterScores;
    const deltas = {
      body: Number((blindGuess.body - ref.body).toFixed(1)),
      aroma: Number((blindGuess.aroma - ref.aroma).toFixed(1)),
      acidity: Number((blindGuess.acidity - ref.acidity).toFixed(1)),
      sweetness: Number((blindGuess.sweetness - ref.sweetness).toFixed(1)),
      balance: Number((blindGuess.balance - ref.balance).toFixed(1)),
    };
    const avgDelta =
      (Math.abs(deltas.body) +
        Math.abs(deltas.aroma) +
        Math.abs(deltas.acidity) +
        Math.abs(deltas.sweetness) +
        Math.abs(deltas.balance)) /
      5;
    const accuracy = Math.max(35, Math.min(100, Math.round(100 - avgDelta * 12.5)));
    setBlindResult({ accuracy, avgDelta: Number(avgDelta.toFixed(2)), deltas });

    const nextStats: QGraderStats = {
      bestScore: Math.max(qStats.bestScore, accuracy),
      attempts: qStats.attempts + 1,
      streak80: accuracy >= 80 ? qStats.streak80 + 1 : 0,
    };
    setQStats(nextStats);
    try {
      window.localStorage.setItem(QGRADER_STORAGE_KEY, JSON.stringify(nextStats));
      if (accuracy >= 85) {
        const prevBeans = Number(window.localStorage.getItem('roar_bonus_beans_v1') || '0');
        window.localStorage.setItem('roar_bonus_beans_v1', String(prevBeans + 25));
      }
    } catch {
      // ignore
    }

    if (accuracy >= 85) {
      gameSound.victoryFanfare();
      showToast(
        t(
          `Đỉnh cao! Bạn đạt ${accuracy}% độ chuẩn Q-Grader (+25 ROAR Bean)!`,
          `Outstanding! ${accuracy}% Q-Grader Match (+25 ROAR Beans)!`
        )
      );
    } else {
      gameSound.playCorrect();
      showToast(
        t(
          `Đã chấm xong! Độ khớp Roaster của bạn đạt ${accuracy}%.`,
          `Graded! Your palate matched the Roaster at ${accuracy}%.`
        )
      );
    }
  };

  const handleSubmitCupping = (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 6) {
      showToast(t('Hãy chia sẻ ít nhất 1 câu cảm nhận thử nếm nhé!', 'Please write a short tasting impression!'));
      return;
    }
    const newRev: CuppingReview = {
      id: `rev-${Date.now()}`,
      productSlug: selectedSlug,
      reviewer: reviewer.trim() || (isVi ? 'Thành viên ROAR Cupping' : 'ROAR Cupper'),
      method,
      rating,
      scores: { ...draftScores },
      notes: pickedNotes.length ? pickedNotes : ['Hậu ngọt kéo dài'],
      comment: comment.trim(),
      dateLabel: isVi ? 'Vừa xong' : 'Just now',
    };
    const next = [newRev, ...reviews];
    setReviews(next);
    setComment('');
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      const prevBeans = Number(window.localStorage.getItem('roar_bonus_beans_v1') || '0');
      window.localStorage.setItem('roar_bonus_beans_v1', String(prevBeans + 20));
    } catch {
      // ignore
    }
    showToast(
      t(
        'Đã ghi nhận phiếu thử nếm! Biểu đồ Radar cộng đồng đã cập nhật (+20 ROAR Bean).',
        'Cupping score submitted! Community Radar updated (+20 ROAR Beans).'
      )
    );
  };

  const sharePageUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${localePath('/phong-thu-nem')}`;
  }, [localePath]);

  const cx = 150;
  const cy = 145;
  const maxR = 102;

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <FlaskConical className="w-4 h-4" />
            <span>{t('ROAR Community Cupping Room · Radar Hương Vị & Đấu Trường Q-Grader', 'ROAR Community Cupping Room · Live Radar & Q-Grader Arena')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
            {t('Phòng Thử Nếm Cộng Đồng & Đấu Trường Thử Nếm Mù Q-Grader', 'Community Coffee Cupping & Blind Q-Grader Challenge')}
          </h2>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {t(
              'So sánh biểu đồ cảm quan từ Roaster với cộng đồng, hoặc bật chế độ Thử Nếm Mù để ẩn đáp án và kiểm tra xem vị giác của bạn đạt bao nhiêu % chuẩn Q-Grader!',
              'Compare Roaster baselines against community scores, or switch to Blind Cupping Mode to test your palate % against our Head Roaster!'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {qStats.bestScore > 0 && (
            <span className="px-3 py-1.5 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#E8CA86] text-xs font-bold inline-flex items-center gap-1.5 tabular-nums">
              <Trophy className="w-3.5 h-3.5" />
              <span>{t(`Kỷ lục Q-Grader: ${qStats.bestScore}%`, `Best Q-Grader: ${qStats.bestScore}%`)}</span>
            </span>
          )}
          <button
            type="button"
            onClick={async () => {
              await copyShareText(sharePageUrl);
              setPageCopied(true);
              showToast(t('Đã sao chép đường dẫn riêng /phong-thu-nem', 'Copied dedicated link /phong-thu-nem'));
              window.setTimeout(() => setPageCopied(false), 2200);
            }}
            className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {pageCopied ? <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{pageCopied ? t('Đã chép link', 'Copied') : t('Chia sẻ trang này', 'Share Page Link')}</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher: Community Radar vs Blind Q-Grader Arena */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
          <button
            type="button"
            onClick={() => setRoomMode('community')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
              roomMode === 'community'
                ? 'bg-[#00552B] text-white'
                : 'text-[#202020]/70 dark:text-white/70 hover:text-[#00552B]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>{t('Radar Cộng Đồng (Vivino)', 'Community Radar')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRoomMode('blind_qgrader');
              setBlindResult(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
              roomMode === 'blind_qgrader'
                ? 'bg-gradient-to-r from-[#C6A667] to-[#E8CA86] text-[#081710]'
                : 'text-[#202020]/70 dark:text-white/70 hover:text-[#00552B]'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>{t('Đấu Trường Thử Nếm Mù · Chấm % Q-Grader', 'Blind Cupping · Q-Grader % Challenge')}</span>
          </button>
        </div>

        {roomMode === 'blind_qgrader' && (
          <button
            type="button"
            onClick={handleRandomBlindSample}
            className="px-3 py-2 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#E8CA86] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>{t('Bốc Ngẫu Nhiên 1 Mẫu Mù', 'Random Blind Sample')}</span>
          </button>
        )}
      </div>

      {/* Product Selector Bar */}
      <div className="flex flex-wrap gap-1.5">
        {CUPPING_PRODUCTS.map((p) => (
          <button
            key={p.slug}
            type="button"
            onClick={() => {
              setSelectedSlug(p.slug);
              setBlindResult(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              selectedSlug === p.slug
                ? 'bg-[#00552B] text-white'
                : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B] dark:hover:text-[#C6A667]'
            }`}
          >
            {isVi ? p.nameVi : p.nameEn}
          </button>
        ))}
      </div>

      {/* Blind Q-Grader Arena Panel (when blind_qgrader active) */}
      {roomMode === 'blind_qgrader' && (
        <div className="rounded-2xl bg-gradient-to-br from-[#0A2318] via-[#0F2F21] to-[#061710] text-white border border-[#C6A667]/40 p-5 sm:p-6 space-y-5 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#FDE047] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('THỬ NẾM MÙ Q-GRADER · ĐÁP ÁN ROASTER ĐANG ĐƯỢC CHE KÍN', 'BLIND CUPPING · ROASTER PROFILE HIDDEN')}</span>
              </p>
              <h3 className="text-lg sm:text-xl font-black mt-0.5">
                {t('Mẫu thử:', 'Sample:')} {isVi ? activeProduct.nameVi : activeProduct.nameEn}
              </h3>
              <p className="text-xs text-white/70">
                {t(
                  'Hãy nhấp 1 ngụm cà phê (hoặc đoán dựa trên vùng hạt & mức rang), kéo 5 thanh cảm quan rồi bấm Chấm Điểm để đối chiếu với Head Roaster!',
                  'Take a sip (or infer from origin & roast), dial all 5 sensory axes, then reveal how close you are to our Head Roaster!'
                )}
              </p>
            </div>
            <div className="text-right text-xs font-mono text-white/75 tabular-nums">
              <p>{t(`Số lượt thi: ${qStats.attempts}`, `Attempts: ${qStats.attempts}`)}</p>
              <p className="text-[#FDE047]">{t(`Chuỗi ≥80%: ${qStats.streak80}`, `80%+ Streak: ${qStats.streak80}`)}</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-5 items-center">
            {/* Left: Blind / Revealed Overlaid Radar */}
            <div className="lg:col-span-5 rounded-xl bg-black/30 border border-white/10 p-4 flex flex-col items-center">
              <svg viewBox="0 0 300 290" className="w-full max-w-[280px] h-auto">
                {[0.25, 0.5, 0.75, 1].map((scale) => (
                  <polygon
                    key={scale}
                    points={AXES.map((_, idx) => {
                      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / AXES.length;
                      return `${(cx + Math.cos(angle) * maxR * scale).toFixed(1)},${(cy + Math.sin(angle) * maxR * scale).toFixed(1)}`;
                    }).join(' ')}
                    fill="none"
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="1"
                  />
                ))}
                {AXES.map((axis, idx) => {
                  const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / AXES.length;
                  return (
                    <g key={axis.key}>
                      <line
                        x1={cx}
                        y1={cy}
                        x2={cx + Math.cos(angle) * maxR}
                        y2={cy + Math.sin(angle) * maxR}
                        stroke="rgba(255,255,255,0.16)"
                        strokeWidth="1"
                      />
                      <text
                        x={cx + Math.cos(angle) * (maxR + 24)}
                        y={cy + Math.sin(angle) * (maxR + 18)}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="fill-white text-[10px] font-semibold"
                      >
                        {isVi ? axis.labelVi : axis.labelEn}
                      </text>
                    </g>
                  );
                })}
                {/* Roaster Answer Polygon (ONLY after grading!) */}
                {blindResult && (
                  <polygon
                    points={computeRadarPoints(activeProduct.roasterScores, cx, cy, maxR)}
                    fill="rgba(232, 202, 134, 0.28)"
                    stroke="#E8CA86"
                    strokeWidth="2.4"
                  />
                )}
                {/* User Guess Polygon */}
                <polygon
                  points={computeRadarPoints(blindGuess, cx, cy, maxR)}
                  fill="rgba(52, 211, 153, 0.28)"
                  stroke="#34D399"
                  strokeWidth="2.4"
                />
              </svg>

              <div className="flex items-center gap-4 text-[11px] font-semibold mt-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                  <span>{t('Điểm bạn chấm', 'Your Palate')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#E8CA86]" />
                  <span>{blindResult ? t('Đáp án Head Roaster', 'Head Roaster') : t('Đáp án đang ẩn', 'Hidden Answer')}</span>
                </span>
              </div>
            </div>

            {/* Right: 5 Blind Sliders + Reveal Result */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                {AXES.map((axis) => (
                  <label key={axis.key} className="block rounded-xl bg-white/6 border border-white/10 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{isVi ? axis.labelVi : axis.labelEn}</span>
                      <span className="font-mono text-emerald-300 tabular-nums">
                        {blindGuess[axis.key].toFixed(1)}/10
                        {blindResult && (
                          <span className="text-[#E8CA86] ml-1.5">
                            (R: {activeProduct.roasterScores[axis.key]})
                          </span>
                        )}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={0.5}
                      value={blindGuess[axis.key]}
                      onChange={(e) => {
                        setBlindGuess((prev) => ({ ...prev, [axis.key]: Number(e.target.value) }));
                        if (blindResult) setBlindResult(null);
                      }}
                      className="w-full accent-[#E8CA86] cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              {blindResult ? (
                <div className="rounded-xl bg-black/35 border border-[#FDE047]/50 p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/65">
                      {t('KẾT QUẢ ĐỐI CHIẾU HEAD ROASTER', 'HEAD ROASTER ACCURACY RESULT')}
                    </p>
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-3xl font-black text-[#FDE047] tabular-nums">{blindResult.accuracy}%</span>
                      <span
                        className="text-sm font-black inline-flex items-center gap-1"
                        style={{ color: getQGraderRank(blindResult.accuracy).color }}
                      >
                        <Award className="w-4 h-4" />
                        {t(getQGraderRank(blindResult.accuracy).vi, getQGraderRank(blindResult.accuracy).en)}
                      </span>
                    </div>
                    <p className="text-xs text-white/70">
                      {t(
                        `Độ lệch trung bình chỉ ±${blindResult.avgDelta} điểm trên 5 trục cảm quan.`,
                        `Average deviation of ±${blindResult.avgDelta} across 5 sensory axes.`
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const rank = getQGraderRank(blindResult.accuracy);
                        const txt = isVi
                          ? `Tôi vừa đạt ${blindResult.accuracy}% chuẩn Q-Grader (${rank.vi}) khi thử nếm mù "${activeProduct.nameVi}" tại Phòng Thử Nếm ROAR! Thử tài vị giác ngay: ${sharePageUrl}`
                          : `I scored ${blindResult.accuracy}% Q-Grader accuracy (${rank.en}) blind-cupping "${activeProduct.nameEn}" at ROAR Cupping Room! Try it: ${sharePageUrl}`;
                        await copyShareText(txt);
                        showToast(t('Đã sao chép kết quả Q-Grader để khoe bạn bè!', 'Copied your Q-Grader result!'));
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{t('Khoe % Q-Grader', 'Share Score')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRandomBlindSample}
                      className="px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                    >
                      {t('Thử Mẫu Tiếp →', 'Next Sample →')}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleGradeBlindCupping}
                  className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#E8CA86] hover:brightness-105 text-[#071A12] text-sm font-black inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
                >
                  <Award className="w-4 h-4" />
                  <span>{t('Chấm Trình Độ Q-Grader & Lật Đáp Án Roaster', 'Grade My Palate & Reveal Roaster Scores')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Radar Visualization + Cupping Form */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Dual Radar & Metrics */}
        <div className="lg:col-span-6 p-5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                {isVi ? activeProduct.nameVi : activeProduct.nameEn}
              </h3>
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {isVi ? activeProduct.originVi : activeProduct.originEn}
              </p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1 tabular-nums">
                <Star className="w-4 h-4 fill-[#C6A667] text-[#C6A667]" />
                <span>{avgStars}/5.0</span>
              </p>
              <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums">
                {productReviews.length} {t('phiếu thử nếm', 'cupping logs')}
              </p>
            </div>
          </div>

          {/* Dual SVG Radar */}
          <div className="flex flex-col items-center">
            <svg viewBox="0 0 300 290" className="w-full max-w-[300px] h-auto">
              {[0.25, 0.5, 0.75, 1].map((scale) => (
                <polygon
                  key={scale}
                  points={AXES.map((_, idx) => {
                    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / AXES.length;
                    const x = cx + Math.cos(angle) * maxR * scale;
                    const y = cy + Math.sin(angle) * maxR * scale;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  }).join(' ')}
                  fill="none"
                  stroke="currentColor"
                  className="text-[#202020]/15 dark:text-white/15"
                  strokeWidth="1"
                />
              ))}

              {AXES.map((axis, idx) => {
                const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / AXES.length;
                const x2 = cx + Math.cos(angle) * maxR;
                const y2 = cy + Math.sin(angle) * maxR;
                const lx = cx + Math.cos(angle) * (maxR + 24);
                const ly = cy + Math.sin(angle) * (maxR + 18);
                return (
                  <g key={axis.key}>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={x2}
                      y2={y2}
                      stroke="currentColor"
                      className="text-[#202020]/15 dark:text-white/15"
                      strokeWidth="1"
                    />
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-[#202020] dark:fill-[#F1EFEA] text-[10px] font-semibold"
                    >
                      {isVi ? axis.labelVi : axis.labelEn}
                    </text>
                  </g>
                );
              })}

              {/* Roaster Baseline Polygon (Gold) */}
              <polygon
                points={computeRadarPoints(activeProduct.roasterScores, cx, cy, maxR)}
                fill="rgba(198, 166, 103, 0.22)"
                stroke="#C6A667"
                strokeWidth="2"
              />

              {/* Community Average Polygon (ROAR Emerald) */}
              <polygon
                points={computeRadarPoints(communityAvg, cx, cy, maxR)}
                fill="rgba(0, 85, 43, 0.28)"
                stroke="#00552B"
                strokeWidth="2.4"
              />
            </svg>

            <div className="flex items-center gap-5 text-xs font-medium mt-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#C6A667]" />
                <span>{t('Thông số Roaster', 'Roaster Profile')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#00552B]" />
                <span>{t('Cộng đồng chấm', 'Community Avg')}</span>
              </span>
            </div>
          </div>

          {/* Numeric Table Comparison */}
          <div className="grid grid-cols-5 gap-1.5 text-center pt-2 border-t border-[#202020]/10 dark:border-white/10">
            {AXES.map((a) => (
              <div key={a.key} className="p-2 rounded-lg bg-white dark:bg-[#16221C]">
                <p className="text-[10px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                  {isVi ? a.labelVi : a.labelEn}
                </p>
                <p className="text-xs font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums mt-0.5">
                  {communityAvg[a.key]}
                </p>
                <p className="text-[10px] font-mono text-[#202020]/50 dark:text-[#F1EFEA]/50 tabular-nums">
                  R: {activeProduct.roasterScores[a.key]}
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 text-xs">
            <span className="text-[#202020]/65 dark:text-[#F1EFEA]/65 truncate">
              {activeProduct.signatureNotesVi.join(' · ')}
            </span>
            <Link
              to={localePath(`/product/${activeProduct.slug}`)}
              className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap shrink-0"
            >
              {t('Mua dòng hạt này →', 'Shop this roast →')}
            </Link>
          </div>
        </div>

        {/* Right: Interactive Submit Cupping Form */}
        <form
          onSubmit={handleSubmitCupping}
          className="lg:col-span-6 p-5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-4"
        >
          <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Gửi Phiếu Thử Nếm Của Bạn (+20 ROAR Bean)', 'Submit Your Cupping Sheet (+20 Beans)')}
          </h3>

          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
              placeholder={t('Tên của bạn (VD: Minh · Q.1)', 'Your name')}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs"
            />
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs"
            >
              <option value="Phin truyền thống">Phin truyền thống</option>
              <option value="Espresso 9 Bar">Espresso 9 Bar</option>
              <option value="Pour-Over V60">Pour-Over V60</option>
              <option value="Cold Brew">Cold Brew</option>
              <option value="Moka Pot / Phin Giấy">Moka Pot / Phin Giấy</option>
            </select>
          </div>

          {/* 5 Sensory Sliders */}
          <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2.5">
            {AXES.map((axis) => (
              <label key={axis.key} className="block space-y-1">
                <span className="flex items-center justify-between text-xs font-medium">
                  <span>{isVi ? axis.labelVi : axis.labelEn}</span>
                  <span className="font-mono text-[#00552B] dark:text-[#C6A667] font-bold tabular-nums">
                    {draftScores[axis.key].toFixed(1)}/10
                  </span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={0.5}
                  value={draftScores[axis.key]}
                  onChange={(e) =>
                    setDraftScores((prev) => ({ ...prev, [axis.key]: Number(e.target.value) }))
                  }
                  className="w-full accent-[#00552B] dark:accent-[#C6A667] h-1.5 cursor-pointer"
                />
              </label>
            ))}

            {/* Star Rating */}
            <div className="space-y-1">
              <span className="text-xs font-medium block">{t('Đánh giá tổng thể', 'Overall Rating')}</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1 cursor-pointer"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`w-4 h-4 ${
                        star <= rating ? 'fill-[#C6A667] text-[#C6A667]' : 'text-[#202020]/25 dark:text-white/25'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Flavor Notes Multi-Select */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium block">
              {t('Nốt hương bạn cảm nhận được (tối đa 4)', 'Flavor notes you tasted (up to 4)')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {FLAVOR_NOTE_CHIPS.map((note) => {
                const active = pickedNotes.includes(note);
                return (
                  <button
                    key={note}
                    type="button"
                    onClick={() => toggleNote(note)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#00552B] text-white'
                        : 'bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-[#202020]/75 dark:text-[#F1EFEA]/75'
                    }`}
                  >
                    {note}
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('Cảm nhận ngắn của bạn khi pha và thưởng thức dòng hạt này...', 'Your tasting impression...')}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs resize-none"
          />

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Send className="w-3.5 h-3.5 text-[#C6A667]" />
            <span>{t('Gửi Phiếu Thử Nếm & Cập Nhật Radar (+20 Bean)', 'Submit Cupping & Update Radar (+20 Beans)')}</span>
          </button>
        </form>
      </div>

      {/* Community Reviews Feed for Active Product */}
      <div className="space-y-3 pt-2">
        <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
          {t('Ghi Chép Thử Nếm Từ Cộng Đồng', 'Recent Community Cupping Notes')} ({productReviews.length})
        </h3>
        <div className="grid md:grid-cols-2 gap-3.5">
          {productReviews.map((rev) => (
            <article
              key={rev.id}
              className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#202020] dark:text-[#F1EFEA]">{rev.reviewer}</span>
                <span className="text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  {rev.method} · {rev.dateLabel}
                </span>
              </div>
              <p className="text-xs text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">{rev.comment}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#00552B] dark:text-[#C6A667] font-medium">
                <span>{rev.notes.join(' · ')}</span>
                <span className="font-mono tabular-nums">{'★'.repeat(rev.rating)}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

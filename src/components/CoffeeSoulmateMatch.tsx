import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  HeartHandshake,
  RefreshCw,
  Share2,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { OFFICIAL_LOGOS } from '../lib/media';
import { copyShareText } from '../lib/socialShare';

interface MatchQuestion {
  id: string;
  titleVi: string;
  titleEn: string;
  options: Array<{
    code: 'A' | 'B' | 'C' | 'D';
    labelVi: string;
    labelEn: string;
    trait: string;
  }>;
}

const MATCH_QUESTIONS: MatchQuestion[] = [
  {
    id: 'intensity',
    titleVi: '1. Độ đậm lý tưởng của tách cà phê mỗi sáng?',
    titleEn: '1. Your ideal morning coffee intensity?',
    options: [
      { code: 'A', labelVi: 'Đậm đặc tỉnh táo tức thì (Robusta)', labelEn: 'Bold instant kick (Robusta)', trait: 'tiger' },
      { code: 'B', labelVi: 'Cân bằng tròn vị, hậu ngọt', labelEn: 'Balanced & smooth finish', trait: 'lion' },
      { code: 'C', labelVi: 'Thơm thanh, chua nhẹ hoa quả', labelEn: 'Bright floral & citrus', trait: 'fox' },
      { code: 'D', labelVi: 'Đậm sâu, hương cacao & gỗ ấm', labelEn: 'Deep cacao & woody complexity', trait: 'black-panther' },
    ],
  },
  {
    id: 'method',
    titleVi: '2. Kiểu pha bạn mê nhất?',
    titleEn: '2. Your favorite brewing ritual?',
    options: [
      { code: 'A', labelVi: 'Phin truyền thống nhỏ từng giọt', labelEn: 'Traditional Vietnamese Phin', trait: 'wolf' },
      { code: 'B', labelVi: 'Espresso máy / Latte kem mịn', labelEn: '9-Bar Espresso / Latte', trait: 'lion' },
      { code: 'C', labelVi: 'Pour-Over V60 / Phin giấy', labelEn: 'Pour-Over V60 / Drip Bag', trait: 'fox' },
      { code: 'D', labelVi: 'Cold Brew ủ lạnh êm dịu', labelEn: 'Slow-steeped Cold Brew', trait: 'owl' },
    ],
  },
  {
    id: 'style',
    titleVi: '3. Bạn thuộc team uống kiểu nào?',
    titleEn: '3. How do you usually take your cup?',
    options: [
      { code: 'A', labelVi: 'Đen đá không đường nguyên bản', labelEn: 'Iced black, zero sugar', trait: 'tiger' },
      { code: 'B', labelVi: 'Nâu sữa đá / Bạc xỉu ngọt dịu', labelEn: 'Vietnamese iced milk coffee', trait: 'wolf' },
      { code: 'C', labelVi: 'Cà phê muối / Kem béo sáng tạo', labelEn: 'Salted cream / signature craft', trait: 'fox' },
      { code: 'D', labelVi: 'Uống nóng thưởng trọn tầng hương', labelEn: 'Hot sip for full aromatics', trait: 'eagle' },
    ],
  },
  {
    id: 'time',
    titleVi: '4. Khung giờ "vàng" nạp cà phê của bạn?',
    titleEn: '4. Your golden coffee hour?',
    options: [
      { code: 'A', labelVi: '6:00 – 8:00 · Khởi động trước mọi người', labelEn: '6:00 – 8:00 AM · Early starter', trait: 'eagle' },
      { code: 'B', labelVi: '8:30 – 10:30 · Nhịp công sở tập trung', labelEn: '8:30 – 10:30 AM · Desk focus', trait: 'lion' },
      { code: 'C', labelVi: '13:30 – 15:30 · Cứu nguy chiều deadline', labelEn: '1:30 – 3:30 PM · Afternoon boost', trait: 'tiger' },
      { code: 'D', labelVi: 'Cuối tuần chill quán yên tĩnh đọc sách', labelEn: 'Slow weekend quiet café', trait: 'owl' },
    ],
  },
  {
    id: 'vibe',
    titleVi: '5. Một buổi hẹn cà phê chuẩn gu với bạn là?',
    titleEn: '5. Your ideal coffee date vibe?',
    options: [
      { code: 'A', labelVi: 'Bàn ý tưởng, công việc & dự án lớn', labelEn: 'Brainstorming big ideas', trait: 'dragon' },
      { code: 'B', labelVi: 'Nghe nhạc Jazz/Ballad, ngắm mưa trò chuyện', labelEn: 'Jazz/Ballad music & rainy talks', trait: 'owl' },
      { code: 'C', labelVi: 'Thử các món pha thủ công mới lạ', labelEn: 'Exploring specialty pours', trait: 'fox' },
      { code: 'D', labelVi: 'Vỉa hè thoáng mát, cười nói rôm rả', labelEn: 'Lively street-side catch-up', trait: 'wolf' },
    ],
  },
];

interface MascotMini {
  slug: string;
  nameVi: string;
  nameEn: string;
  productSlug: string;
  productVi: string;
  productEn: string;
}

const MASCOT_MAP: Record<string, MascotMini> = {
  tiger: {
    slug: 'tiger',
    nameVi: 'Hổ Bản Lĩnh',
    nameEn: 'Bold Tiger',
    productSlug: 'roar-dam-bold',
    productVi: 'ROAR Đậm Bold',
    productEn: 'ROAR Bold',
  },
  lion: {
    slug: 'lion',
    nameVi: 'Sư Tử Thủ Lĩnh',
    nameEn: 'Sovereign Lion',
    productSlug: 'roar-espresso-gold',
    productVi: 'ROAR Espresso Gold',
    productEn: 'ROAR Espresso Gold',
  },
  fox: {
    slug: 'fox',
    nameVi: 'Cáo Sáng Tạo',
    nameEn: 'Agile Fox',
    productSlug: 'arabica-selection',
    productVi: 'Arabica Selection Cầu Đất',
    productEn: 'Cau Dat Arabica Selection',
  },
  eagle: {
    slug: 'eagle',
    nameVi: 'Đại Bàng Tầm Nhìn',
    nameEn: 'Visionary Eagle',
    productSlug: 'ca-phe-rang-xay-thom-500g',
    productVi: 'ROAR Rang Xay Thơm',
    productEn: 'ROAR Aromatic Ground',
  },
  wolf: {
    slug: 'wolf',
    nameVi: 'Sói Kiên Định',
    nameEn: 'Enduring Wolf',
    productSlug: 'roar-soi-ben-bi',
    productVi: 'ROAR Sói Bền Bỉ 500g',
    productEn: 'ROAR Enduring Wolf 500g',
  },
  owl: {
    slug: 'owl',
    nameVi: 'Cú Mèo Chiều Sâu',
    nameEn: 'Contemplative Owl',
    productSlug: 'roar-cu-meo-thanh-tao',
    productVi: 'ROAR Cú Mèo Thanh Tao 500g',
    productEn: 'ROAR Scholar Owl 500g',
  },
  'black-panther': {
    slug: 'black-panther',
    nameVi: 'Báo Đen Reserve',
    nameEn: 'Black Panther Reserve',
    productSlug: 'signature-reserve',
    productVi: 'ROAR Signature Reserve',
    productEn: 'ROAR Signature Reserve',
  },
  dragon: {
    slug: 'dragon',
    nameVi: 'Rồng Thăng Long',
    nameEn: 'Imperial Dragon',
    productSlug: 'roar-rong-thang-long',
    productVi: 'ROAR Rồng Thăng Long 500g',
    productEn: 'ROAR Imperial Dragon 500g',
  },
};

function encodeInvite(name: string, answers: string[]): string {
  const safeName = encodeURIComponent((name || 'Ban ROAR').trim().slice(0, 24));
  const code = answers.join('');
  return `${safeName}~${code}`;
}

function decodeInvite(raw: string | null): { name: string; answers: string[] } | null {
  if (!raw) return null;
  const parts = raw.split('~');
  if (parts.length !== 2) return null;
  const code = parts[1].toUpperCase();
  if (code.length !== 5 || !/^[ABCD]{5}$/.test(code)) return null;
  try {
    return {
      name: decodeURIComponent(parts[0]).slice(0, 24) || 'Bạn ROAR',
      answers: code.split(''),
    };
  } catch {
    return null;
  }
}

function resolveMascotFromAnswers(answers: string[]): MascotMini {
  const tally: Record<string, number> = {};
  answers.forEach((code, qIdx) => {
    const q = MATCH_QUESTIONS[qIdx];
    const opt = q?.options.find((o) => o.code === code);
    if (opt) {
      tally[opt.trait] = (tally[opt.trait] || 0) + 1;
    }
  });
  let top = 'lion';
  let best = -1;
  Object.entries(tally).forEach(([trait, count]) => {
    if (count > best) {
      best = count;
      top = trait;
    }
  });
  return MASCOT_MAP[top] || MASCOT_MAP.lion;
}

function calculateCompatibility(a: string[], b: string[]): number {
  let score = 62;
  a.forEach((ansA, idx) => {
    const ansB = b[idx];
    if (ansA === ansB) {
      score += 7.4;
    } else if (Math.abs(ansA.charCodeAt(0) - ansB.charCodeAt(0)) === 1) {
      score += 3.8;
    } else {
      score += 1.6;
    }
  });
  return Math.min(99, Math.max(66, Math.round(score)));
}

export const CoffeeSoulmateMatch: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, showToast } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const isVi = lang === 'vi';

  const incomingInvite = useMemo(
    () => decodeInvite(searchParams.get('m') || searchParams.get('match')),
    [searchParams]
  );

  const [myName, setMyName] = useState(user?.fullName || '');
  const [answers, setAnswers] = useState<string[]>(['A', 'A', 'A', 'B', 'A']);
  const [createdLink, setCreatedLink] = useState<string | null>(null);
  const [partnerResult, setPartnerResult] = useState<{
    hostName: string;
    hostAnswers: string[];
    guestName: string;
    guestAnswers: string[];
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [pageCopied, setPageCopied] = useState(false);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setLogoImg(img);
    img.src = OFFICIAL_LOGOS.horizontal;
  }, []);

  const sharePageUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${localePath('/hop-gu-ca-phe')}`;
  }, [localePath]);

  const handleSelectAnswer = (qIdx: number, code: 'A' | 'B' | 'C' | 'D') => {
    setAnswers((prev) => {
      const next = [...prev];
      next[qIdx] = code;
      return next;
    });
  };

  const awardMatchBeans = (amount: number, reasonVi: string, reasonEn: string) => {
    try {
      const current = Number(window.localStorage.getItem('roar_bonus_beans_v1') || '0');
      window.localStorage.setItem('roar_bonus_beans_v1', String(current + amount));
    } catch {
      // ignore
    }
    showToast(t(reasonVi, reasonEn));
  };

  const handleGenerateInviteLink = () => {
    const displayName = myName.trim() || (isVi ? 'Tín đồ ROAR' : 'ROAR Coffee Lover');
    const token = encodeInvite(displayName, answers);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${origin}${localePath('/hop-gu-ca-phe')}?m=${token}`;
    setCreatedLink(link);
    awardMatchBeans(
      20,
      'Đã tạo Link Hợp Gu! +20 ROAR Bean · Gửi ngay cho bạn thân hoặc người ấy nhé!',
      'Coffee Match Link created! +20 ROAR Beans · Share it with your friend!'
    );
  };

  const handleSimulatePartner = () => {
    const displayName = myName.trim() || (isVi ? 'Bạn' : 'You');
    const token = encodeInvite(displayName, answers);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('m', token);
    setSearchParams(nextParams, { replace: true });
    setPartnerResult(null);
    setMyName('');
    setAnswers(['B', 'C', 'B', 'A', 'B']);
  };

  const handleComputeMatch = () => {
    if (!incomingInvite) return;
    const guestName = myName.trim() || (isVi ? 'Tri kỷ ROAR' : 'ROAR Partner');
    setPartnerResult({
      hostName: incomingInvite.name,
      hostAnswers: incomingInvite.answers,
      guestName,
      guestAnswers: answers,
    });
    awardMatchBeans(
      25,
      'Đã chấm điểm Độ Hợp Gu! +25 ROAR Bean · Tải thẻ đôi 9:16 khoe Story ngay!',
      'Compatibility calculated! +25 ROAR Beans · Download your 9:16 couple card!'
    );
  };

  const matchSummary = useMemo(() => {
    if (!partnerResult) return null;
    const score = calculateCompatibility(partnerResult.hostAnswers, partnerResult.guestAnswers);
    const hostMascot = resolveMascotFromAnswers(partnerResult.hostAnswers);
    const guestMascot = resolveMascotFromAnswers(partnerResult.guestAnswers);
    let tierVi = 'Bộ Đôi Cà Phê Bù Trừ Thú Vị';
    let tierEn = 'Complementary Coffee Duo';
    let noteVi = 'Hai gu hương vị khác biệt nhưng lại tạo nên những buổi hẹn cà phê cực kỳ cuốn hút.';
    let noteEn = 'Two distinct flavor worlds that spark unforgettable coffee conversations.';
    if (score >= 90) {
      tierVi = 'Tri Kỷ Cà Phê Trời Sinh';
      tierEn = 'True Coffee Soulmates';
      noteVi = 'Từ độ đậm đến nhịp thưởng thức đều đồng điệu tuyệt đối — gọi chung 1 combo ROAR là chuẩn bài!';
      noteEn = 'Aligned from intensity to ritual — sharing a ROAR coffee duo is effortless.';
    } else if (score >= 80) {
      tierVi = 'Cặp Bài Trùng Khởi Sáng';
      tierEn = 'Morning Power Pair';
      noteVi = 'Cùng chung tần số năng lượng, chỉ cần một tách ROAR là đủ bật nguồn cảm hứng cả ngày.';
      noteEn = 'Synced morning energy — one ROAR pour sparks all-day momentum.';
    }
    return { score, hostMascot, guestMascot, tierVi, tierEn, noteVi, noteEn };
  }, [partnerResult]);

  const drawCoupleCard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !partnerResult || !matchSummary) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    // Deep ROAR emerald gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#003D25');
    grad.addColorStop(0.55, '#072217');
    grad.addColorStop(1, '#04110B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle ROAR logo watermark pattern
    if (logoImg) {
      ctx.save();
      ctx.globalAlpha = 0.06;
      const wmW = 460;
      const wmH = (logoImg.height / logoImg.width) * wmW;
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-0.18);
      ctx.drawImage(logoImg, -wmW / 2, -wmH / 2, wmW, wmH);
      ctx.restore();
    }

    // Gold frame
    ctx.strokeStyle = 'rgba(198, 166, 103, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 56, W - 112, H - 112);

    // Top brand crest
    if (logoImg) {
      const crestW = 240;
      const crestH = (logoImg.height / logoImg.width) * crestW;
      ctx.drawImage(logoImg, (W - crestW) / 2, 118, crestW, crestH);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#C6A667';
    ctx.font = '600 30px "Be Vietnam Pro", sans-serif';
    ctx.fillText(
      isVi ? 'THỬ THÁCH HỢP GU CÀ PHÊ ROAR' : 'ROAR COFFEE COMPATIBILITY',
      W / 2,
      280
    );

    // Couple Names
    ctx.fillStyle = '#F8F5EF';
    ctx.font = '700 66px "Playfair Display", serif';
    ctx.fillText(`${partnerResult.hostName} × ${partnerResult.guestName}`, W / 2, 420, W - 160);

    // Big Score Circle
    ctx.beginPath();
    ctx.arc(W / 2, 740, 210, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(198, 166, 103, 0.12)';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#C6A667';
    ctx.stroke();

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 154px "Playfair Display", serif';
    ctx.fillText(`${matchSummary.score}%`, W / 2, 780);

    ctx.fillStyle = '#F8F5EF';
    ctx.font = '600 30px "Be Vietnam Pro", sans-serif';
    ctx.fillText(isVi ? 'ĐỘ HỢP GU' : 'COMPATIBILITY', W / 2, 852);

    // Tier Headline
    ctx.fillStyle = '#F8F5EF';
    ctx.font = '700 54px "Playfair Display", serif';
    ctx.fillText(isVi ? matchSummary.tierVi : matchSummary.tierEn, W / 2, 1080, W - 160);

    // Two Mascot Cards
    const drawSideBox = (x: number, title: string, mascotName: string, product: string) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = 'rgba(198, 166, 103, 0.4)';
      ctx.lineWidth = 2;
      ctx.fillRect(x, 1170, 440, 310);
      ctx.strokeRect(x, 1170, 440, 310);

      ctx.fillStyle = '#C6A667';
      ctx.font = '600 26px "Be Vietnam Pro", sans-serif';
      ctx.fillText(title, x + 220, 1235, 390);

      ctx.fillStyle = '#F8F5EF';
      ctx.font = '700 38px "Playfair Display", serif';
      ctx.fillText(mascotName, x + 220, 1320, 390);

      ctx.fillStyle = 'rgba(248, 245, 239, 0.78)';
      ctx.font = '500 26px "Be Vietnam Pro", sans-serif';
      ctx.fillText(product, x + 220, 1410, 390);
    };

    drawSideBox(
      84,
      partnerResult.hostName,
      isVi ? matchSummary.hostMascot.nameVi : matchSummary.hostMascot.nameEn,
      isVi ? matchSummary.hostMascot.productVi : matchSummary.hostMascot.productEn
    );
    drawSideBox(
      556,
      partnerResult.guestName,
      isVi ? matchSummary.guestMascot.nameVi : matchSummary.guestMascot.nameEn,
      isVi ? matchSummary.guestMascot.productVi : matchSummary.guestMascot.productEn
    );

    // Footer CTA
    ctx.fillStyle = '#C6A667';
    ctx.font = '600 30px "Be Vietnam Pro", sans-serif';
    ctx.fillText('roarcoffee.vn/hop-gu-ca-phe', W / 2, 1740);
    ctx.fillStyle = 'rgba(248, 245, 239, 0.65)';
    ctx.font = '400 24px "Be Vietnam Pro", sans-serif';
    ctx.fillText(
      isVi ? 'Thử xem bạn và người ấy hợp gu cà phê bao nhiêu %!' : 'Test your coffee compatibility with friends!',
      W / 2,
      1795
    );
  }, [partnerResult, matchSummary, logoImg, isVi]);

  useEffect(() => {
    if (partnerResult && matchSummary) {
      void document.fonts?.ready.then(() => drawCoupleCard());
      drawCoupleCard();
    }
  }, [partnerResult, matchSummary, drawCoupleCard]);

  const handleDownloadCard = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `roar-hop-gu-${matchSummary?.score || 90}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
    showToast(t('Đã tải Thẻ Đôi 9:16! Đăng Story tag người ấy ngay nhé!', '9:16 Couple Story Card downloaded!'));
  };

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
      {/* Header + Dedicated Share URL */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <HeartHandshake className="w-4 h-4" />
            <span>{t('ROAR Coffee Soulmate Match · Chơi cùng người yêu, bạn thân, đồng nghiệp', 'ROAR Coffee Soulmate Match · Play with Friends & Colleagues')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
            {incomingInvite
              ? t(
                  `${incomingInvite.name} mời bạn so độ hợp gu cà phê!`,
                  `${incomingInvite.name} challenged you to a Coffee Match!`
                )
              : t('So Độ Hợp Gu Cà Phê 2 Người', 'Two-Person Coffee Compatibility Match')}
          </h2>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {incomingInvite
              ? t(
                  'Trả lời 5 câu hỏi nhanh bên dưới để chấm % hợp gu với lời mời này và nhận Thẻ Đôi 9:16 đăng Story.',
                  'Answer 5 quick questions below to reveal your compatibility % and generate a 9:16 Couple Story Card.'
                )
              : t(
                  'Chọn 5 thói quen uống cà phê của bạn → tạo Link Mời gửi người ấy / hội bạn để đo % hợp gu & xuất Thẻ Đôi 9:16 cực cuốn.',
                  'Pick 5 coffee habits → generate an invite link for friends to compute your compatibility % and download a 9:16 Couple Card.'
                )}
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            await copyShareText(sharePageUrl);
            setPageCopied(true);
            showToast(t('Đã sao chép đường dẫn riêng /hop-gu-ca-phe', 'Copied dedicated link /hop-gu-ca-phe'));
            window.setTimeout(() => setPageCopied(false), 2200);
          }}
          className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          {pageCopied ? <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> : <Share2 className="w-3.5 h-3.5" />}
          <span>{pageCopied ? t('Đã chép link trang', 'Link Copied') : t('Chia sẻ trang này', 'Share Page Link')}</span>
        </button>
      </div>

      {/* Result State (after partner completes match) */}
      {partnerResult && matchSummary ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#C6A667]">
                    {partnerResult.hostName} × {partnerResult.guestName}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-bold mt-1">
                    {isVi ? matchSummary.tierVi : matchSummary.tierEn}
                  </h3>
                </div>
                <div className="text-right">
                  <span className="text-4xl sm:text-5xl font-bold text-[#C6A667] tabular-nums">
                    {matchSummary.score}%
                  </span>
                  <p className="text-xs text-white/75">{t('Độ hợp gu', 'Match score')}</p>
                </div>
              </div>
              <p className="text-sm text-white/85 leading-relaxed">
                {isVi ? matchSummary.noteVi : matchSummary.noteEn}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {[
                { person: partnerResult.hostName, mascot: matchSummary.hostMascot },
                { person: partnerResult.guestName, mascot: matchSummary.guestMascot },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-2"
                >
                  <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">{item.person}</p>
                  <p className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {isVi ? item.mascot.nameVi : item.mascot.nameEn}
                  </p>
                  <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
                    {t('Dòng hạt sinh ra cho gu này:', 'Signature bean match:')}{' '}
                    <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                      {isVi ? item.mascot.productVi : item.mascot.productEn}
                    </span>
                  </p>
                  <Link
                    to={localePath(`/product/${item.mascot.productSlug}`)}
                    className="inline-block text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline pt-1"
                  >
                    {t('Xem sản phẩm →', 'View Coffee →')}
                  </Link>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadCard}
                className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4 text-[#C6A667]" />
                <span>{t('Tải Thẻ Đôi 9:16 đăng Story', 'Download 9:16 Couple Card')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPartnerResult(null);
                  setCreatedLink(null);
                  const p = new URLSearchParams(searchParams);
                  p.delete('m');
                  p.delete('match');
                  setSearchParams(p, { replace: true });
                }}
                className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('Tạo link mời mới của bạn', 'Create Your Own Invite Link')}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col items-center space-y-2">
            <canvas
              ref={canvasRef}
              className="w-full max-w-[270px] rounded-xl border border-[#C6A667]/40 shadow-lg"
            />
            <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {t('Xem trước thẻ 9:16 · Xuất ảnh sắc nét 1080×1920', '9:16 Story preview · Crisp 1080×1920 PNG')}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Name Input */}
          <div className="max-w-md space-y-1.5">
            <label className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
              {t('Tên / Biệt danh của bạn (hiển thị trên Thẻ Đôi)', 'Your Name / Nickname (shown on Couple Card)')}
            </label>
            <input
              type="text"
              value={myName}
              onChange={(e) => setMyName(e.target.value)}
              placeholder={t('VD: Minh Quân, Thảo Vy...', 'e.g. Alex, Linh...')}
              maxLength={24}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B] dark:focus:border-[#C6A667]"
            />
          </div>

          {/* 5 Quick Coffee Questions */}
          <div className="grid md:grid-cols-2 gap-4">
            {MATCH_QUESTIONS.map((q, qIdx) => (
              <div
                key={q.id}
                className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 space-y-2.5"
              >
                <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {isVi ? q.titleVi : q.titleEn}
                </p>
                <div className="space-y-1.5">
                  {q.options.map((opt) => {
                    const selected = answers[qIdx] === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => handleSelectAnswer(qIdx, opt.code)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? 'bg-[#00552B] text-white'
                            : 'bg-white dark:bg-[#16221C] text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]/40 border border-[#202020]/10 dark:border-white/10'
                        }`}
                      >
                        <span>{isVi ? opt.labelVi : opt.labelEn}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* CTA Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {incomingInvite ? (
              <button
                type="button"
                onClick={handleComputeMatch}
                className="px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                <span>
                  {t(
                    `Chấm % Hợp Gu với ${incomingInvite.name} (+25 Bean)`,
                    `Reveal Compatibility with ${incomingInvite.name} (+25 Beans)`
                  )}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleGenerateInviteLink}
                  className="px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <UserPlus className="w-4 h-4 text-[#C6A667]" />
                  <span>{t('Tạo Link Mời Bạn So Gu (+20 Bean)', 'Generate Friend Match Link (+20 Beans)')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSimulatePartner}
                  className="px-4 py-3 rounded-xl border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold cursor-pointer transition-colors"
                >
                  {t('Trải nghiệm ngay góc nhìn Người bạn mở link', 'Preview Friend View Right Here')}
                </button>
              </>
            )}
          </div>

          {/* Generated Share Box */}
          {createdLink && !incomingInvite && (
            <div className="p-5 rounded-xl bg-[#003D25] text-[#F8F5EF] space-y-3">
              <p className="text-xs font-semibold text-[#C6A667]">
                {t('Link mời hợp gu của bạn đã sẵn sàng — Gửi Zalo / Messenger / Bio ngay!', 'Your Coffee Match Invite Link is ready — share it now!')}
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  value={createdLink}
                  className="flex-1 px-3 py-2 rounded-lg bg-white/10 border border-white/15 text-xs font-mono text-white select-all"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await copyShareText(
                      isVi
                        ? `Thử xem bạn và ${myName.trim() || 'mình'} hợp gu cà phê bao nhiêu % tại ROAR COFFEE nhé: ${createdLink}`
                        : `See our ROAR Coffee compatibility score: ${createdLink}`
                    );
                    setCopied(true);
                    showToast(t('Đã sao chép lời mời & đường dẫn!', 'Copied invite message & link!'));
                    window.setTimeout(() => setCopied(false), 2400);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#C6A667] text-[#111111] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? t('Đã chép!', 'Copied!') : t('Chép Link Mời', 'Copy Invite')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

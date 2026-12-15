import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Coffee,
  Download,
  Gift,
  Heart,
  Send,
  Share2,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { OFFICIAL_LOGOS } from '../lib/media';
import { copyShareText } from '../lib/socialShare';

type MoodTag = 'all' | 'deadline' | 'monday' | 'rainy' | 'cheer';

interface SuspendedCup {
  id: string;
  sender: string;
  city: string;
  drinkVi: string;
  drinkEn: string;
  mood: Exclude<MoodTag, 'all'>;
  messageVi: string;
  messageEn: string;
  claimed: boolean;
  claimedBy?: string;
  pickupCode?: string;
  thanksCount: number;
  createdAt: string;
}

const INITIAL_CUPS: SuspendedCup[] = [
  {
    id: 'cup-1',
    sender: 'Minh Khôi',
    city: 'TP. Hồ Chí Minh',
    drinkVi: 'Phin Sữa Đá Bản Lĩnh',
    drinkEn: 'Bold Iced Milk Phin',
    mood: 'deadline',
    messageVi: 'Chúc người nhận ly này hoàn thành deadline thật gọn gàng rồi nghỉ ngơi sớm nhé. Bạn đang làm rất tốt rồi!',
    messageEn: 'Wishing whoever claims this cup a smooth finish on your deadline. You are doing great!',
    claimed: false,
    thanksCount: 18,
    createdAt: 'Hôm nay',
  },
  {
    id: 'cup-2',
    sender: 'Thảo Nguyên',
    city: 'Đà Lạt',
    drinkVi: 'Pour-Over Arabica Cầu Đất',
    drinkEn: 'Cau Dat Arabica Pour-Over',
    mood: 'rainy',
    messageVi: 'Ngoài trời có mưa cũng đừng buồn nhé. Uống một ngụm cà phê ấm, nghe chút nhạc Jazz và cho bản thân chậm lại 10 phút.',
    messageEn: 'Rainy days are made for slowing down. Take a warm sip, put on some Jazz, and breathe.',
    claimed: false,
    thanksCount: 24,
    createdAt: 'Hôm nay',
  },
  {
    id: 'cup-3',
    sender: 'Anh Tuấn · Roaster',
    city: 'Buôn Ma Thuột',
    drinkVi: 'Đen Đá Robusta Honey S18',
    drinkEn: 'Iced Black Robusta Honey S18',
    mood: 'monday',
    messageVi: 'Sáng đầu tuần nhiều việc thật, nhưng cứ đi từng bước chắc chắn như từng giọt phin rơi vậy. Cố lên nhé người bạn xa lạ!',
    messageEn: 'Mondays feel heavy, but steady drops fill the cup. Wishing you strong focus all week!',
    claimed: false,
    thanksCount: 31,
    createdAt: 'Hôm nay',
  },
  {
    id: 'cup-4',
    sender: 'Ngọc Hân',
    city: 'Hà Nội',
    drinkVi: 'Cà Phê Muối Kem Béo',
    drinkEn: 'Salted Cream Coffee',
    mood: 'cheer',
    messageVi: 'Hôm nay mình vừa nhận tin vui công việc, gửi tặng lại bạn một chút ngọt ngào & may mắn cho ngày mới rực rỡ!',
    messageEn: 'Got good news today, so I am paying it forward. Hope this sweet cup brings luck your way!',
    claimed: false,
    thanksCount: 15,
    createdAt: 'Hôm nay',
  },
  {
    id: 'cup-5',
    sender: 'Ẩn danh từ Đà Nẵng',
    city: 'Đà Nẵng',
    drinkVi: 'Espresso Gold Sáng Tạo',
    drinkEn: 'Creative Espresso Gold',
    mood: 'deadline',
    messageVi: 'Nếu bạn đang bí ý tưởng, hãy đứng dậy uống ngụm nước, hít hương cà phê và thử lại. Đột phá luôn ở ngay phía trước!',
    messageEn: 'Stuck on an idea? Stand up, breathe in fresh coffee aroma, and try once more. Breakthroughs come next!',
    claimed: false,
    thanksCount: 12,
    createdAt: 'Hôm qua',
  },
];

const DRINK_CHOICES = [
  { vi: 'Phin Sữa Đá Bản Lĩnh', en: 'Bold Iced Milk Phin' },
  { vi: 'Đen Đá Không Đường', en: 'Pure Iced Black Coffee' },
  { vi: 'Cà Phê Muối Kem Mịn', en: 'Velvet Salted Coffee' },
  { vi: 'Pour-Over Arabica Cầu Đất', en: 'Cau Dat Arabica Pour-Over' },
  { vi: 'Espresso Gold Năng Lượng', en: 'Espresso Gold Energy' },
];

const QUICK_NOTES_VI = [
  'Chúc bạn một ngày làm việc thật tỉnh táo, nhẹ nhàng và nhiều niềm vui bất ngờ!',
  'Nếu hôm nay hơi mệt, hãy nghỉ 5 phút nhâm nhi ly cà phê này nhé. Mọi chuyện rồi sẽ ổn!',
  'Gửi bạn một chút năng lượng Tây Nguyên để bứt phá mọi mục tiêu trong tuần này!',
];

const STORAGE_KEY = 'roar_suspended_coffee_wall_v1';

function loadWallCups(): SuspendedCup[] {
  if (typeof window === 'undefined') return INITIAL_CUPS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_CUPS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return INITIAL_CUPS;
  } catch {
    return INITIAL_CUPS;
  }
}

export const SuspendedCoffeeWall: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, showToast, setPendingVoucherCode, addToCart, setCartOpen } = useStore();
  const isVi = lang === 'vi';

  const [cups, setCups] = useState<SuspendedCup[]>(() => loadWallCups());
  const [moodFilter, setMoodFilter] = useState<MoodTag>('all');
  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [city, setCity] = useState('TP. Hồ Chí Minh');
  const [drinkIdx, setDrinkIdx] = useState(0);
  const [mood, setMood] = useState<Exclude<MoodTag, 'all'>>('cheer');
  const [message, setMessage] = useState('');
  const [openedCup, setOpenedCup] = useState<SuspendedCup | null>(null);
  const [pageCopied, setPageCopied] = useState(false);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setLogoImg(img);
    img.src = OFFICIAL_LOGOS.horizontal;
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/community/suspended-cups')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.cups) && data.cups.length > 0) {
          setCups(data.cups);
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data.cups));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const persistCups = (next: SuspendedCup[]) => {
    setCups(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const filteredCups = useMemo(
    () => (moodFilter === 'all' ? cups : cups.filter((c) => c.mood === moodFilter)),
    [cups, moodFilter]
  );

  const sharePageUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${localePath('/ca-phe-treo')}`;
  }, [localePath]);

  const handleHangCup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 8) {
      showToast(t('Hãy viết lời nhắn động lực ít nhất 8 ký tự nhé!', 'Please write an encouraging message (at least 8 chars).'));
      return;
    }
    const chosenDrink = DRINK_CHOICES[drinkIdx] || DRINK_CHOICES[0];
    const payload = {
      sender: senderName.trim() || (isVi ? 'Người bạn ROAR ẩn danh' : 'Anonymous ROAR Friend'),
      city: city.trim() || 'Việt Nam',
      drinkVi: chosenDrink.vi,
      drinkEn: chosenDrink.en,
      mood,
      messageVi: trimmed,
      messageEn: trimmed,
    };

    setSubmitting(true);
    try {
      let created: SuspendedCup | null = null;
      const res = await fetch('/api/community/suspended-cups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.cup) created = data.cup;
      }
      const fallbackCup: SuspendedCup = created || {
        id: `cup-${Date.now()}`,
        ...payload,
        claimed: false,
        thanksCount: 1,
        createdAt: isVi ? 'Vừa xong' : 'Just now',
      };
      persistCups([fallbackCup, ...cups]);
      setMessage('');
      try {
        const prev = Number(window.localStorage.getItem('roar_bonus_beans_v1') || '0');
        window.localStorage.setItem('roar_bonus_beans_v1', String(prev + 25));
      } catch {
        // ignore
      }
      showToast(
        t(
          'Đã treo 1 ly cà phê năng lượng lên Tường Cộng Đồng! Cảm ơn tấm lòng của bạn (+25 ROAR Bean).',
          'Suspended coffee hung on the Community Wall! Thank you (+25 ROAR Beans).'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSponsorRealCup = () => {
    const chosenDrink = DRINK_CHOICES[drinkIdx] || DRINK_CHOICES[0];
    addToCart({
      productId: 9901,
      slug: 'ca-phe-treo-roar',
      sku: 'ROAR-SUSPENDED-CUP',
      nameVi: `Tài trợ 1 Ly Cà Phê Treo · ${chosenDrink.vi}`,
      nameEn: `Sponsor 1 Suspended Cup · ${chosenDrink.en}`,
      variantLabel: senderName.trim() ? `Gửi từ ${senderName.trim()}` : 'Gửi tặng cộng đồng ROAR',
      unitPriceVnd: 39000,
      unitPriceUsd: 2,
      quantity: 1,
      imageKey: 'phin-den',
      unit: 'unit',
    });
    setCartOpen(true);
    showToast(
      t(
        'Đã thêm 1 Ly Cà Phê Treo thật (39.000₫) vào giỏ hàng để trao tận tay tại quầy ROAR!',
        'Added 1 real Suspended Coffee (39,000₫) to cart for pickup at ROAR bar!'
      )
    );
  };

  const handleClaimCup = async (cup: SuspendedCup) => {
    const claimer = user?.fullName || (isVi ? 'Một người bạn ghé thăm' : 'A grateful visitor');
    let pickupCode = `ROAR-TREO-${String(Date.now()).slice(-4)}`;
    try {
      const res = await fetch(`/api/community/suspended-cups/${encodeURIComponent(cup.id)}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claimedBy: claimer }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        showToast(data.error || t('Ly này vừa được người khác nhận rồi!', 'This cup was just claimed!'));
        return;
      }
      if (res.ok && data.pickupCode) {
        pickupCode = data.pickupCode;
      }
    } catch {
      // keep fallback code
    }

    const next = cups.map((c) =>
      c.id === cup.id
        ? {
            ...c,
            claimed: true,
            claimedBy: claimer,
            pickupCode,
            thanksCount: c.thanksCount + 1,
          }
        : c
    );
    persistCups(next);
    setOpenedCup({ ...cup, claimed: true, pickupCode, thanksCount: cup.thanksCount + 1 });
    setPendingVoucherCode('ROARWARM10');
    try {
      const prev = Number(window.localStorage.getItem('roar_bonus_beans_v1') || '0');
      window.localStorage.setItem('roar_bonus_beans_v1', String(prev + 15));
    } catch {
      // ignore
    }
    showToast(
      t(
        `Đã nhận Ly Cà Phê Treo! Mã quầy: ${pickupCode} · Đã tự áp mã ROARWARM10 vào giỏ.`,
        `Claimed Suspended Coffee! Counter code: ${pickupCode} · ROARWARM10 applied to cart.`
      )
    );
  };

  const handleThankCup = (id: string) => {
    const next = cups.map((c) => (c.id === id ? { ...c, thanksCount: c.thanksCount + 1 } : c));
    persistCups(next);
    fetch(`/api/community/suspended-cups/${encodeURIComponent(id)}/thank`, { method: 'POST' }).catch(() => {});
  };

  const drawThankYouCard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !openedCup) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#003D25');
    grad.addColorStop(1, '#081711');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    if (logoImg) {
      ctx.save();
      ctx.globalAlpha = 0.06;
      const wmW = 480;
      const wmH = (logoImg.height / logoImg.width) * wmW;
      ctx.drawImage(logoImg, (W - wmW) / 2, (H - wmH) / 2, wmW, wmH);
      ctx.restore();

      const crestW = 240;
      const crestH = (logoImg.height / logoImg.width) * crestW;
      ctx.drawImage(logoImg, (W - crestW) / 2, 130, crestW, crestH);
    }

    ctx.strokeStyle = 'rgba(198, 166, 103, 0.5)';
    ctx.lineWidth = 3;
    ctx.strokeRect(60, 60, W - 120, H - 120);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#C6A667';
    ctx.font = '600 30px "Be Vietnam Pro", sans-serif';
    ctx.fillText(isVi ? 'BỨC TƯỜNG CÀ PHÊ TREO ROAR' : 'ROAR SUSPENDED COFFEE WALL', W / 2, 310);

    ctx.fillStyle = '#F8F5EF';
    ctx.font = '700 60px "Playfair Display", serif';
    ctx.fillText(isVi ? 'Hôm nay tôi được mời:' : 'Today I received:', W / 2, 460);

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 54px "Playfair Display", serif';
    ctx.fillText(isVi ? openedCup.drinkVi : openedCup.drinkEn, W / 2, 560, W - 180);

    // Quote card
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = 'rgba(198,166,103,0.45)';
    ctx.lineWidth = 2;
    ctx.fillRect(100, 680, W - 200, 620);
    ctx.strokeRect(100, 680, W - 200, 620);

    // Wrap message text
    const text = `"${isVi ? openedCup.messageVi : openedCup.messageEn}"`;
    ctx.fillStyle = '#F8F5EF';
    ctx.font = '500 40px "Be Vietnam Pro", sans-serif';
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > W - 290 && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    let y = 820;
    lines.slice(0, 6).forEach((ln) => {
      ctx.fillText(ln, W / 2, y);
      y += 66;
    });

    ctx.fillStyle = '#C6A667';
    ctx.font = '600 30px "Be Vietnam Pro", sans-serif';
    ctx.fillText(`— ${openedCup.sender} · ${openedCup.city}`, W / 2, 1230);

    ctx.fillStyle = '#F8F5EF';
    ctx.font = '600 30px "Be Vietnam Pro", sans-serif';
    ctx.fillText(isVi ? 'Cảm ơn một ly năng lượng ấm áp!' : 'Thank you for paying kindness forward!', W / 2, 1480);

    ctx.fillStyle = '#C6A667';
    ctx.font = '600 30px "Be Vietnam Pro", sans-serif';
    ctx.fillText('roarcoffee.vn/ca-phe-treo', W / 2, 1740);
  }, [openedCup, logoImg, isVi]);

  useEffect(() => {
    if (openedCup) {
      void document.fonts?.ready.then(() => drawThankYouCard());
      drawThankYouCard();
    }
  }, [openedCup, drawThankYouCard]);

  const unclaimedCount = cups.filter((c) => !c.claimed).length;

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Coffee className="w-4 h-4" />
            <span>{t('Caffè Sospeso Phiên Bản ROAR · Lan Tỏa Năng Lượng Tích Cực', 'ROAR Suspended Coffee · Pay It Forward Wall')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
            {t('Bức Tường "Cà Phê Treo" — Gửi Ly Năng Lượng Cho Người Lạ', 'Suspended Coffee Wall — Gift Kindness to a Stranger')}
          </h2>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {t(
              `Hiện có ${unclaimedCount} ly cà phê kèm lời nhắn ấm áp đang chờ được nhận. Bạn có thể "treo" một lời chúc mới (+25 Bean) hoặc nhận 1 ly đang treo (+15 Bean & mã quà).`,
              `${unclaimedCount} suspended cups with warm messages are waiting. Hang a cup (+25 Beans) or claim one for a boost (+15 Beans & gift code).`
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            await copyShareText(sharePageUrl);
            setPageCopied(true);
            showToast(t('Đã sao chép đường dẫn riêng /ca-phe-treo', 'Copied dedicated link /ca-phe-treo'));
            window.setTimeout(() => setPageCopied(false), 2200);
          }}
          className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          {pageCopied ? <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> : <Share2 className="w-3.5 h-3.5" />}
          <span>{pageCopied ? t('Đã chép link', 'Copied') : t('Chia sẻ trang này', 'Share Page Link')}</span>
        </button>
      </div>

      {/* Opened Cup Modal-like Spotlight */}
      {openedCup && (
        <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] p-6 grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 space-y-3">
            <p className="text-xs font-semibold text-[#C6A667] flex items-center gap-1.5">
              <Gift className="w-4 h-4" />
              <span>{t('Bạn vừa nhận được 1 Ly Cà Phê Treo!', 'You claimed a Suspended Coffee!')}</span>
            </p>
            <h3 className="text-xl sm:text-2xl font-bold">
              {isVi ? openedCup.drinkVi : openedCup.drinkEn}
            </h3>
            <p className="text-sm sm:text-base italic text-white/90 leading-relaxed">
              “{isVi ? openedCup.messageVi : openedCup.messageEn}”
            </p>
            <p className="text-xs text-[#C6A667]">
              — {openedCup.sender} · {openedCup.city}
              {openedCup.pickupCode ? ` · Mã quầy: ${openedCup.pickupCode}` : ''}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (!canvasRef.current) return;
                  const a = document.createElement('a');
                  a.download = `roar-ca-phe-treo-${openedCup.id}.png`;
                  a.href = canvasRef.current.toDataURL('image/png');
                  a.click();
                  showToast(t('Đã tải Thiệp Cảm Ơn 9:16 đăng Story!', 'Downloaded 9:16 Thank-You Story Card!'));
                }}
                className="px-4 py-2 rounded-lg bg-[#C6A667] text-[#111111] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Tải Thiệp Cảm Ơn 9:16', 'Download 9:16 Story Card')}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setPendingVoucherCode('ROARWARM10');
                  await copyShareText(openedCup.pickupCode || 'ROARWARM10');
                  showToast(
                    t(
                      `Đã sao chép mã ${openedCup.pickupCode || 'ROARWARM10'} & áp mã giảm 10% vào giỏ!`,
                      `Copied ${openedCup.pickupCode || 'ROARWARM10'} & applied 10% OFF to cart!`
                    )
                  );
                }}
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                {openedCup.pickupCode
                  ? t(`Chép mã quầy: ${openedCup.pickupCode}`, `Copy Pickup: ${openedCup.pickupCode}`)
                  : t('Chép mã quà: ROARWARM10', 'Copy Gift Code: ROARWARM10')}
              </button>
              <button
                type="button"
                onClick={() => setOpenedCup(null)}
                className="px-3 py-2 text-xs text-white/70 hover:text-white cursor-pointer"
              >
                {t('Đóng', 'Close')}
              </button>
            </div>
          </div>
          <div className="md:col-span-5 flex justify-center">
            <canvas
              ref={canvasRef}
              className="w-[180px] rounded-lg border border-[#C6A667]/40 shadow-md"
            />
          </div>
        </div>
      )}

      {/* Main Split: Left Hang a Cup Form | Right Live Wall */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleHangCup}
          className="lg:col-span-4 p-5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-3.5"
        >
          <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Treo 1 Ly Cà Phê Năng Lượng', 'Hang a Suspended Coffee')}</span>
          </h3>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t('Chọn thức uống muốn mời', 'Choose coffee to gift')}
            </label>
            <select
              value={drinkIdx}
              onChange={(e) => setDrinkIdx(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-medium"
            >
              {DRINK_CHOICES.map((d, i) => (
                <option key={d.vi} value={i}>
                  {isVi ? d.vi : d.en}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75">
                {t('Tên / Ẩn danh', 'Your Name')}
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={t('Ẩn danh', 'Anonymous')}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75">
                {t('Thành phố', 'City')}
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t('Dành tặng cho tâm trạng', 'Best for mood')}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'deadline', vi: 'Chạy Deadline', en: 'Deadline Push' },
                  { id: 'monday', vi: 'Sáng Đầu Tuần', en: 'Monday Boost' },
                  { id: 'rainy', vi: 'Ngày Mưa Chill', en: 'Rainy Day' },
                  { id: 'cheer', vi: 'Tiếp Lửa Vui', en: 'Good Vibes' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMood(m.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    mood === m.id
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white dark:bg-[#16221C] text-[#202020]/70 dark:text-[#F1EFEA]/70 border border-[#202020]/10 dark:border-white/10'
                  }`}
                >
                  {isVi ? m.vi : m.en}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t('Lời nhắn gửi người lạ', 'Message to a stranger')}
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('Viết vài dòng động lực ấm áp...', 'Write an encouraging note...')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs resize-none"
            />
            <div className="flex flex-wrap gap-1">
              {QUICK_NOTES_VI.map((tpl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setMessage(tpl)}
                  className="text-[10px] text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                >
                  {t(`+ Gợi ý #${idx + 1}`, `+ Sample #${idx + 1}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>
                {submitting
                  ? t('Đang treo lên tường...', 'Hanging on wall...')
                  : t('Treo Lời Nhắn Lên Tường (+25 Bean)', 'Hang Message on Wall (+25 Beans)')}
              </span>
            </button>
            <button
              type="button"
              onClick={handleSponsorRealCup}
              className="w-full py-2 px-4 rounded-xl border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/6 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{t('Tài trợ 1 ly thật tại quầy (39.000₫)', 'Sponsor 1 Real Bar Cup (39,000₫)')}</span>
            </button>
          </div>
        </form>

        {/* Right: Filter + Wall Cards */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', vi: 'Tất cả lời nhắn', en: 'All Notes' },
                { id: 'deadline', vi: 'Cần tỉnh táo Deadline', en: 'Deadline Focus' },
                { id: 'monday', vi: 'Sáng đầu tuần', en: 'Monday Boost' },
                { id: 'rainy', vi: 'Ngày mưa chill', en: 'Rainy Day' },
                { id: 'cheer', vi: 'Chia sẻ niềm vui', en: 'Good Vibes' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setMoodFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  moodFilter === f.id
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B]'
                }`}
              >
                {isVi ? f.vi : f.en}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {filteredCups.map((cup) => (
              <article
                key={cup.id}
                className="p-5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {isVi ? cup.drinkVi : cup.drinkEn}
                    </span>
                    <span>{cup.createdAt}</span>
                  </div>
                  <p className="text-sm text-[#202020] dark:text-[#F1EFEA] leading-relaxed">
                    “{isVi ? cup.messageVi : cup.messageEn}”
                  </p>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    — {cup.sender} · {cup.city}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#202020]/8 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => handleThankCup(cup.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer tabular-nums"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>{cup.thanksCount}</span>
                  </button>

                  {cup.claimed ? (
                    <span className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {t('Đã trao năng lượng ✓', 'Claimed ✓')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleClaimCup(cup)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      {t('Nhận Ly Này (+15 Bean)', 'Claim Cup (+15 Beans)')}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

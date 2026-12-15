import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, CalendarCheck2, Camera, Check, Download, Gift, Share2, ShoppingBag, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { OFFICIAL_LOGOS } from '../lib/media';
import { copyShareText } from '../lib/socialShare';

interface HabitDay {
  day: number;
  titleVi: string;
  titleEn: string;
  taskVi: string;
  taskEn: string;
  tipVi: string;
  tipEn: string;
  rewardBeans: number;
}

const CHALLENGE_DAYS: HabitDay[] = [
  {
    day: 1,
    titleVi: 'Ngày 1 · Cảm Vị Đen Mộc Nguyên Bản',
    titleEn: 'Day 1 · Pure Black Tasting',
    taskVi: 'Thử 3 ngụm đầu tiên không đường, không sữa để lưỡi cảm nhận trọn vị ngọt tự nhiên và sô-cô-la của hạt rang mộc.',
    taskEn: 'Take your first 3 sips black with zero sugar to notice natural roast sweetness and dark cacao notes.',
    tipVi: 'Nhấm từng ngụm nhỏ và để cà phê lan đều 2 bên lưỡi 3 giây trước khi nuốt.',
    tipEn: 'Sip slowly and let the coffee coat your palate for 3 seconds.',
    rewardBeans: 15,
  },
  {
    day: 2,
    titleVi: 'Ngày 2 · Nghi Thức Ủ Bloom 30 Giây',
    titleEn: 'Day 2 · 30-Second Bloom Ritual',
    taskVi: 'Rót lượng nước nóng bằng 2 lần khối lượng bột (VD: 20g bột → 40ml nước 92°C) và đợi 30 giây cho khí CO₂ thoát ra.',
    taskEn: 'Pour 2x coffee weight in 92°C water (e.g., 40ml for 20g grounds) and wait 30 seconds for degassing.',
    tipVi: 'Ủ bloom đúng chuẩn giúp tách cà phê giảm hẳn vị chát gắt và dậy hương hạt dẻ rõ rệt.',
    tipEn: 'Proper blooming removes harsh astringency and unlocks nutty aromatics.',
    rewardBeans: 20,
  },
  {
    day: 3,
    titleVi: 'Ngày 3 · So Sánh Hương Khô & Hương Ướt',
    titleEn: 'Day 3 · Dry Fragrance vs. Wet Aroma',
    taskVi: 'Ngửi mùi bột cà phê ngay sau khi mở túi (Fragrance), sau đó ngửi lại lúc vừa rót nước nóng (Aroma) để thấy 2 tầng hương khác nhau.',
    taskEn: 'Smell freshly ground dry coffee first, then inhale the steam after pouring hot water to contrast both aroma layers.',
    tipVi: 'Cột mốc Ngày 3 mở khóa huy hiệu "Người Thưởng Thức Tinh Tế".',
    tipEn: 'Day 3 milestone unlocks the "Refined Palate" milestone.',
    rewardBeans: 25,
  },
  {
    day: 4,
    titleVi: 'Ngày 4 · Khung Giờ Vàng Trước 14:00',
    titleEn: 'Day 4 · Pre-2PM Caffeine Window',
    taskVi: 'Thưởng thức tách cà phê cuối cùng trong ngày trước 14:00 để tối ưu sự tỉnh táo chiều và giấc ngủ sâu ban đêm.',
    taskEn: 'Enjoy your final cup before 2:00 PM to maximize afternoon clarity while protecting deep sleep.',
    tipVi: 'Bạn có thể kiểm tra chi tiết chu kỳ đào thải tại tab Lịch Caffeine của ROAR Coffee Lab.',
    tipEn: 'Check your exact caffeine curve in ROAR Coffee Lab’s Caffeine Planner.',
    rewardBeans: 25,
  },
  {
    day: 5,
    titleVi: 'Ngày 5 · Thử Tỉ Lệ Vàng Chuẩn Barista',
    titleEn: 'Day 5 · Golden Ratio Calibration',
    taskVi: 'Dùng cân hoặc thìa định lượng pha chuẩn tỉ lệ: Phin 1:3.5 (25g : 90ml) hoặc Pour-Over 1:15 (15g : 225ml).',
    taskEn: 'Measure accurately: Vietnamese Phin 1:3.5 (25g:90ml) or Pour-Over 1:15 (15g:225ml).',
    tipVi: 'Định lượng chuẩn 1 lần giúp bạn pha ly nào cũng ngon đồng đều như quán specialty.',
    tipEn: 'Consistent ratio equals café-grade repeatability every morning.',
    rewardBeans: 30,
  },
  {
    day: 6,
    titleVi: 'Ngày 6 · Cảm Vị Khi Cà Phê Nguội Dần',
    titleEn: 'Day 6 · Temperature Tasting Curve',
    taskVi: 'Thử 1 ngụm lúc nóng (65°C), 1 ngụm lúc ấm (50°C) và 1 ngụm lúc nguội (35°C) — bạn sẽ bất ngờ vì vị ngọt hậu tăng mạnh lúc ấm!',
    taskEn: 'Taste at hot (65°C), warm (50°C), and cool (35°C) — notice sweetness blossoming as it cools!',
    tipVi: 'Hạt rang mộc chất lượng cao càng nguội càng sạch vị và ngọt hậu, không bị gắt cổ.',
    tipEn: 'High-grade clean roasts taste sweeter and cleaner as they cool down.',
    rewardBeans: 35,
  },
  {
    day: 7,
    titleVi: 'Ngày 7 · Pha 1 Tách Tặng Người Thân / Đồng Nghiệp',
    titleEn: 'Day 7 · Brew a Cup for Someone Else',
    taskVi: 'Tự tay pha 1 ly cà phê ROAR tặng người thân, bạn bè hoặc đồng nghiệp và ghi lại cảm nhận hoàn thành hành trình 7 ngày!',
    taskEn: 'Hand-brew a cup of ROAR Coffee for a loved one or teammate and celebrate completing all 7 days!',
    tipVi: 'Hoàn thành Ngày 7 để nhận +50 Bean & tải Chứng Nhận 9:16 "ROAR Coffee Connoisseur"!',
    tipEn: 'Complete Day 7 for +50 Beans and your 9:16 ROAR Coffee Connoisseur Certificate!',
    rewardBeans: 50,
  },
];

const STORAGE_KEY = 'roar_7day_habit_challenge_v1';

interface HabitStorage {
  completedDays: number[];
  notes: Record<number, string>;
  participantName: string;
}

function loadHabitStorage(): HabitStorage {
  if (typeof window === 'undefined') {
    return { completedDays: [], notes: {}, participantName: '' };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { completedDays: [], notes: {}, participantName: '' };
    const parsed = JSON.parse(raw);
    return {
      completedDays: Array.isArray(parsed.completedDays) ? parsed.completedDays : [],
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      participantName: typeof parsed.participantName === 'string' ? parsed.participantName : '',
    };
  } catch {
    return { completedDays: [], notes: {}, participantName: '' };
  }
}

export const SevenDayHabitChallenge: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, setPendingVoucherCode, setCartOpen, refreshUser, showToast } = useStore();
  const isVi = lang === 'vi';

  const [store, setStore] = useState<HabitStorage>(() => loadHabitStorage());
  const [nameInput, setNameInput] = useState(store.participantName || user?.fullName || '');
  const [pageCopied, setPageCopied] = useState(false);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [cardMode, setCardMode] = useState<'polaroid' | 'certificate'>('polaroid');
  const [cupPhotoImg, setCupPhotoImg] = useState<HTMLImageElement | null>(null);
  const [polaroidCaption, setPolaroidCaption] = useState(
    isVi ? 'Sáng tỉnh táo với 100% cà phê rang mộc không pha tạp' : 'Pure highland roast to start the morning clean'
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setLogoImg(img);
    img.src = OFFICIAL_LOGOS.horizontal;
  }, []);

  const handleCupPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setCupPhotoImg(img);
        setCardMode('polaroid');
        showToast(t('Đã ghép ảnh ly cà phê sáng vào khung Polaroid 9:16!', 'Framed your morning cup in the 9:16 Polaroid!'));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const persist = (next: HabitStorage) => {
    setStore(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const toggleDayComplete = async (dayObj: HabitDay) => {
    const already = store.completedDays.includes(dayObj.day);
    if (already) return;
    const next: HabitStorage = {
      ...store,
      participantName: nameInput.trim() || store.participantName,
      completedDays: [...store.completedDays, dayObj.day].sort((a, b) => a - b),
    };
    persist(next);
    try {
      const prev = Number(window.localStorage.getItem('roar_bonus_beans_v1') || '0');
      window.localStorage.setItem('roar_bonus_beans_v1', String(prev + dayObj.rewardBeans));
    } catch {
      // ignore
    }

    let syncedMemberPts = 0;
    if (user) {
      try {
        const res = await apiFetch('/api/community/commerce/checkin', {
          method: 'POST',
          body: JSON.stringify({}),
        });
        if (res.ok) {
          const data = await res.json();
          syncedMemberPts = Number(data?.pointsAwarded || 0);
          if (syncedMemberPts > 0) refreshUser();
        }
      } catch {
        // non-blocking
      }
    }

    const totalDone = next.completedDays.length;
    if (totalDone === 7) {
      setPendingVoucherCode('ROAR7DAY20');
      showToast(
        t(
          `Chúc mừng hoàn thành 7/7 ngày! Đã mở khóa & lưu sẵn mã ROAR7DAY20 (-20%) trong giỏ hàng${syncedMemberPts ? ` + đồng bộ ${syncedMemberPts} điểm Thành viên` : ''}.`,
          `7/7 days complete! Unlocked & saved code ROAR7DAY20 (-20%) to cart${syncedMemberPts ? ` + synced ${syncedMemberPts} Member pts` : ''}.`
        )
      );
    } else if (totalDone === 3) {
      setPendingVoucherCode('ROARHABIT10');
      showToast(
        t(
          `Chạm mốc 3/7 ngày! Đã mở khóa & lưu sẵn mã ROARHABIT10 (-10%) trong giỏ hàng${syncedMemberPts ? ` + đồng bộ ${syncedMemberPts} điểm Thành viên` : ''}.`,
          `Day 3 milestone reached! Unlocked & saved ROARHABIT10 (-10%) to cart${syncedMemberPts ? ` + synced ${syncedMemberPts} Member pts` : ''}.`
        )
      );
    } else {
      showToast(
        t(
          `Hoàn thành Ngày ${dayObj.day}! +${dayObj.rewardBeans} ROAR Bean${syncedMemberPts ? ` (+${syncedMemberPts} điểm Thành viên đã đồng bộ)` : ''}.`,
          `Day ${dayObj.day} completed! +${dayObj.rewardBeans} ROAR Beans${syncedMemberPts ? ` (+${syncedMemberPts} Member pts synced)` : ''}.`
        )
      );
    }
  };

  const handleApplyHabitVoucher = (code: string, pct: number) => {
    setPendingVoucherCode(code);
    setCartOpen(true);
    showToast(
      t(
        `Đã lưu mã ${code} (-${pct}%) vào giỏ hàng — áp dụng ngay khi thanh toán!`,
        `Saved ${code} (-${pct}%) to your cart for instant checkout!`
      )
    );
  };

  const updateDayNote = (day: number, value: string) => {
    persist({
      ...store,
      notes: { ...store.notes, [day]: value },
    });
  };

  const completedCount = store.completedDays.length;
  const totalBeansEarned = CHALLENGE_DAYS.filter((d) => store.completedDays.includes(d.day)).reduce(
    (sum, d) => sum + d.rewardBeans,
    0
  );
  const progressPct = Math.round((completedCount / 7) * 100);
  const displayName = nameInput.trim() || user?.fullName || (isVi ? 'Người Yêu Cà Phê ROAR' : 'ROAR Coffee Enthusiast');

  const drawCertificate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#003D25');
    grad.addColorStop(0.55, '#072217');
    grad.addColorStop(1, '#04120C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    if (cardMode === 'polaroid') {
      const todayLabel = new Date().toLocaleDateString(isVi ? 'vi-VN' : 'en-US', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
      // Outer dark emerald backdrop
      ctx.strokeStyle = 'rgba(198, 166, 103, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(48, 48, W - 96, H - 96);

      // Top Day Streak & Brand Header
      ctx.textAlign = 'center';
      ctx.fillStyle = '#C6A667';
      ctx.font = '700 28px "Be Vietnam Pro", sans-serif';
      ctx.fillText(
        isVi
          ? `CHECK-IN SÁNG · NGÀY ${Math.max(1, completedCount)}/7 SẠCH GU`
          : `MORNING CHECK-IN · DAY ${Math.max(1, completedCount)}/7 STREAK`,
        W / 2,
        155
      );
      ctx.fillStyle = '#F8F5EF';
      ctx.font = '700 54px "Playfair Display", serif';
      ctx.fillText('ROAR MORNING RITUAL', W / 2, 232);

      // Cream Polaroid Card Frame
      const cardX = 104;
      const cardY = 290;
      const cardW = W - 208;
      const cardH = 1140;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = '#FAF6EE';
      ctx.fillRect(cardX, cardY, cardW, cardH);
      ctx.restore();

      // Photo Window inside Polaroid
      const photoX = cardX + 44;
      const photoY = cardY + 44;
      const photoW = cardW - 88;
      const photoH = 820;

      ctx.save();
      ctx.beginPath();
      ctx.rect(photoX, photoY, photoW, photoH);
      ctx.clip();

      if (cupPhotoImg) {
        const scale = Math.max(photoW / cupPhotoImg.width, photoH / cupPhotoImg.height);
        const dw = cupPhotoImg.width * scale;
        const dh = cupPhotoImg.height * scale;
        ctx.drawImage(cupPhotoImg, photoX + (photoW - dw) / 2, photoY + (photoH - dh) / 2, dw, dh);
      } else {
        const cupGrad = ctx.createLinearGradient(photoX, photoY, photoX + photoW, photoY + photoH);
        cupGrad.addColorStop(0, '#1B3B2B');
        cupGrad.addColorStop(0.55, '#0F251A');
        cupGrad.addColorStop(1, '#2C1B10');
        ctx.fillStyle = cupGrad;
        ctx.fillRect(photoX, photoY, photoW, photoH);
        ctx.fillStyle = 'rgba(198, 166, 103, 0.16)';
        ctx.beginPath();
        ctx.arc(photoX + photoW / 2, photoY + photoH / 2 - 20, 200, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F3D79B';
        ctx.font = '700 44px "Playfair Display", serif';
        ctx.fillText(isVi ? '100% RANG MỘC' : '100% PURE ROAST', photoX + photoW / 2, photoY + photoH / 2 - 15);
        ctx.fillStyle = 'rgba(248, 245, 239, 0.78)';
        ctx.font = '500 26px "Be Vietnam Pro", sans-serif';
        ctx.fillText(
          isVi ? 'Tải ảnh ly cà phê sáng của bạn lên đây' : 'Upload your morning cup photo here',
          photoX + photoW / 2,
          photoY + photoH / 2 + 42
        );
      }

      // Film Date Stamp overlay (bottom-right of photo)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.fillRect(photoX + photoW - 245, photoY + photoH - 64, 225, 44);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#F5C45E';
      ctx.font = '700 24px monospace';
      ctx.fillText(`● ${todayLabel}`, photoX + photoW - 36, photoY + photoH - 34);
      ctx.restore();

      // Polaroid Bottom Handwritten Caption Area
      ctx.textAlign = 'left';
      ctx.fillStyle = '#003D25';
      ctx.font = '700 36px "Playfair Display", serif';
      ctx.fillText(displayName, photoX, photoY + photoH + 74, photoW - 200);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#8A6728';
      ctx.font = '700 26px monospace';
      ctx.fillText(`DAY ${Math.max(1, completedCount)} / 7`, photoX + photoW, photoY + photoH + 72);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#2A2A2A';
      ctx.font = '500 28px "Be Vietnam Pro", sans-serif';
      const cap = polaroidCaption.trim() || (isVi ? 'Tỉnh táo êm, không pha tạp.' : 'Clean highland energy.');
      ctx.fillText(`“${cap.slice(0, 56)}”`, photoX, photoY + photoH + 132, photoW);

      ctx.fillStyle = '#00552B';
      ctx.font = '600 24px monospace';
      ctx.fillText(
        completedCount >= 7
          ? 'UNLOCKED: ROAR7DAY20 (-20%)'
          : completedCount >= 3
          ? 'UNLOCKED: ROARHABIT10 (-10%)'
          : `+${totalBeansEarned} ROAR BEANS EARNED`,
        photoX,
        photoY + photoH + 195
      );

      // 7-Day Mini Progress Pills below Polaroid
      const dotStart = 210;
      CHALLENGE_DAYS.forEach((d, idx) => {
        const cx = dotStart + idx * 110;
        const cy = 1545;
        const done = store.completedDays.includes(d.day);
        ctx.beginPath();
        ctx.arc(cx, cy, 32, 0, Math.PI * 2);
        ctx.fillStyle = done ? '#C6A667' : 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.strokeStyle = '#C6A667';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = done ? '#111111' : '#F8F5EF';
        ctx.font = '700 24px "Be Vietnam Pro", sans-serif';
        ctx.fillText(`D${d.day}`, cx, cy + 8);
      });

      if (logoImg) {
        const crestW = 200;
        const crestH = (logoImg.height / logoImg.width) * crestW;
        ctx.drawImage(logoImg, (W - crestW) / 2, 1645, crestW, crestH);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#C6A667';
      ctx.font = '600 28px monospace';
      ctx.fillText('roarcoffee.vn/thu-thach-7-ngay', W / 2, 1815);
      return;
    }

    if (logoImg) {
      ctx.save();
      ctx.globalAlpha = 0.055;
      const wmW = 480;
      const wmH = (logoImg.height / logoImg.width) * wmW;
      ctx.drawImage(logoImg, (W - wmW) / 2, (H - wmH) / 2, wmW, wmH);
      ctx.restore();

      const crestW = 240;
      const crestH = (logoImg.height / logoImg.width) * crestW;
      ctx.drawImage(logoImg, (W - crestW) / 2, 130, crestW, crestH);
    }

    ctx.strokeStyle = 'rgba(198, 166, 103, 0.58)';
    ctx.lineWidth = 4;
    ctx.strokeRect(58, 58, W - 116, H - 116);
    ctx.strokeStyle = 'rgba(198, 166, 103, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(78, 78, W - 156, H - 156);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#C6A667';
    ctx.font = '600 30px "Be Vietnam Pro", sans-serif';
    ctx.fillText(isVi ? 'CHỨNG NHẬN HÀNH TRÌNH 7 NGÀY' : '7-DAY COFFEE RITUAL CERTIFICATE', W / 2, 330);

    ctx.fillStyle = '#F8F5EF';
    ctx.font = '700 68px "Playfair Display", serif';
    ctx.fillText(
      completedCount === 7
        ? isVi
          ? 'Bậc Thầy Gu Cà Phê'
          : 'ROAR Coffee Connoisseur'
        : isVi
        ? `Tiến Độ ${completedCount}/7 Ngày`
        : `${completedCount}/7 Days Progress`,
      W / 2,
      480
    );

    ctx.fillStyle = 'rgba(248, 245, 239, 0.72)';
    ctx.font = '500 30px "Be Vietnam Pro", sans-serif';
    ctx.fillText(isVi ? 'TRAO TẶNG CHO' : 'AWARDED TO', W / 2, 620);

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 66px "Playfair Display", serif';
    ctx.fillText(displayName, W / 2, 725, W - 180);

    // 7-day dots strip
    const startX = 210;
    const gap = 110;
    CHALLENGE_DAYS.forEach((d, idx) => {
      const cx = startX + idx * gap;
      const cy = 920;
      const done = store.completedDays.includes(d.day);
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
      ctx.fillStyle = done ? '#C6A667' : 'rgba(255,255,255,0.08)';
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = done ? '#111111' : '#F8F5EF';
      ctx.font = '700 28px "Be Vietnam Pro", sans-serif';
      ctx.fillText(`D${d.day}`, cx, cy + 10);
    });

    ctx.fillStyle = '#F8F5EF';
    ctx.font = '500 34px "Be Vietnam Pro", sans-serif';
    ctx.fillText(
      isVi
        ? `Hoàn thành ${completedCount}/7 nghi thức thưởng thức chuẩn gu`
        : `Completed ${completedCount}/7 specialty coffee rituals`,
      W / 2,
      1100
    );

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 42px "Be Vietnam Pro", sans-serif';
    ctx.fillText(`+${totalBeansEarned} ROAR BEANS`, W / 2, 1210);

    ctx.fillStyle = 'rgba(248, 245, 239, 0.78)';
    ctx.font = 'italic 32px "Playfair Display", serif';
    ctx.fillText(
      isVi ? '“Mỗi tách cà phê sáng là một nghi thức của bản lĩnh.”' : '“Every morning pour is a ritual of character.”',
      W / 2,
      1410,
      W - 180
    );

    ctx.fillStyle = '#C6A667';
    ctx.font = '600 30px "Be Vietnam Pro", sans-serif';
    ctx.fillText('roarcoffee.vn/thu-thach-7-ngay', W / 2, 1730);
  }, [cardMode, completedCount, cupPhotoImg, displayName, logoImg, isVi, polaroidCaption, store.completedDays, totalBeansEarned]);

  useEffect(() => {
    void document.fonts?.ready.then(() => drawCertificate());
    drawCertificate();
  }, [drawCertificate]);

  const sharePageUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${localePath('/thu-thach-7-ngay')}`;
  }, [localePath]);

  return (
    <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <CalendarCheck2 className="w-4 h-4" />
            <span>{t('7-Day Coffee Connoisseur Challenge · Tổng thưởng 200 ROAR Bean', '7-Day Coffee Connoisseur Challenge · Up to 200 ROAR Beans')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] text-balance">
            {t('Thử Thách 7 Ngày Uống Cà Phê Chuẩn Gu', '7-Day Specialty Coffee Habit Challenge')}
          </h2>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {t(
              'Mỗi ngày thực hiện 1 nghi thức thưởng thức nhỏ để nâng trình cảm vị cà phê rang mộc, ghi lại cảm nhận và mở khóa Chứng Nhận 9:16 khoe Story.',
              'Complete 1 simple tasting ritual each day to sharpen your specialty palate, log tasting notes, and unlock your 9:16 Certificate.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            await copyShareText(sharePageUrl);
            setPageCopied(true);
            showToast(t('Đã sao chép đường dẫn riêng /thu-thach-7-ngay', 'Copied dedicated link /thu-thach-7-ngay'));
            window.setTimeout(() => setPageCopied(false), 2200);
          }}
          className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          {pageCopied ? <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> : <Share2 className="w-3.5 h-3.5" />}
          <span>{pageCopied ? t('Đã chép link', 'Copied') : t('Chia sẻ trang này', 'Share Page Link')}</span>
        </button>
      </div>

      {/* Progress Banner */}
      <div className="p-4 sm:p-5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <span className="text-[#202020] dark:text-[#F1EFEA]">
            {t('Tiến độ thử thách:', 'Challenge Progress:')}{' '}
            <strong className="text-[#00552B] dark:text-[#C6A667] tabular-nums">{completedCount}/7 ngày ({progressPct}%)</strong>
          </span>
          <span className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
            +{totalBeansEarned} / 200 ROAR Bean
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#00552B] dark:bg-[#C6A667] transition-all duration-300"
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>

        {/* Real Checkout Voucher Milestones */}
        <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            {
              minDays: 3,
              code: 'ROARHABIT10',
              pct: 10,
              labelVi: 'Mốc Ngày 3 · Voucher -10% (ROARHABIT10)',
              labelEn: 'Day 3 Milestone · 10% OFF (ROARHABIT10)',
            },
            {
              minDays: 7,
              code: 'ROAR7DAY20',
              pct: 20,
              labelVi: 'Mốc Ngày 7 · Voucher VIP -20% (ROAR7DAY20)',
              labelEn: 'Day 7 Milestone · 20% OFF (ROAR7DAY20)',
            },
          ].map((reward) => {
            const unlocked = completedCount >= reward.minDays;
            return (
              <div
                key={reward.code}
                className={`px-3 py-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
                  unlocked
                    ? 'bg-[#00552B]/10 dark:bg-[#00552B]/25 border-[#00552B]/35 dark:border-[#C6A667]/45'
                    : 'bg-white/75 dark:bg-[#16221C]/75 border-[#202020]/10 dark:border-white/10 opacity-80'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#202020] dark:text-[#F1EFEA]">
                  <Gift className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                  <span>{t(reward.labelVi, reward.labelEn)}</span>
                </span>
                {unlocked ? (
                  <button
                    type="button"
                    onClick={() => handleApplyHabitVoucher(reward.code, reward.pct)}
                    className="px-2.5 py-1 rounded-md bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <ShoppingBag className="w-3 h-3 text-[#C6A667]" />
                    <span>{t('Lưu mã vào giỏ', 'Save to Cart')}</span>
                  </button>
                ) : (
                  <span className="font-mono text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    {t(`Còn ${reward.minDays - completedCount} ngày`, `${reward.minDays - completedCount}d left`)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Split: 7 Days Checklist + Live Certificate Card */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-3">
          {CHALLENGE_DAYS.map((d) => {
            const done = store.completedDays.includes(d.day);
            return (
              <div
                key={d.day}
                className={`p-4 sm:p-5 rounded-xl border transition-colors space-y-3 ${
                  done
                    ? 'bg-[#00552B]/6 dark:bg-[#00552B]/20 border-[#00552B]/40 dark:border-[#C6A667]/40'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 max-w-xl">
                    <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {isVi ? d.titleVi : d.titleEn}
                    </h3>
                    <p className="text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                      {isVi ? d.taskVi : d.taskEn}
                    </p>
                    <p className="text-[11px] text-[#00552B] dark:text-[#C6A667]">
                      {t('Mẹo Roaster:', 'Roaster Tip:')} {isVi ? d.tipVi : d.tipEn}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={done}
                    onClick={() => toggleDayComplete(d)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors ${
                      done
                        ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#C6A667] cursor-default'
                        : 'bg-[#00552B] hover:bg-[#003D25] text-white cursor-pointer'
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />}
                    <span>
                      {done
                        ? t('Đã hoàn thành', 'Completed')
                        : t(`Tick xong (+${d.rewardBeans} Bean)`, `Complete (+${d.rewardBeans} Beans)`)}
                    </span>
                  </button>
                </div>

                <input
                  type="text"
                  value={store.notes[d.day] || ''}
                  onChange={(e) => updateDayNote(d.day, e.target.value)}
                  placeholder={t('Ghi nhanh cảm nhận vị hôm nay (VD: hậu ngọt thanh, thơm cacao)...', 'Log a quick tasting note for today...')}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-xs text-[#202020] dark:text-[#F1EFEA]"
                />
              </div>
            );
          })}
        </div>

        {/* Polaroid Check-in & Certificate 9:16 Exporter */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 rounded-xl bg-[#003D25] text-[#F8F5EF] space-y-3.5 border border-[#C6A667]/30">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-black/25 border border-white/10">
              <button
                type="button"
                onClick={() => setCardMode('polaroid')}
                className={`py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  cardMode === 'polaroid' ? 'bg-[#C6A667] text-[#111111]' : 'text-white/75 hover:text-white'
                }`}
              >
                {t('Polaroid Ly Sáng', 'Morning Polaroid')}
              </button>
              <button
                type="button"
                onClick={() => setCardMode('certificate')}
                className={`py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  cardMode === 'certificate' ? 'bg-[#C6A667] text-[#111111]' : 'text-white/75 hover:text-white'
                }`}
              >
                {t('Chứng Nhận 7 Ngày', '7-Day Certificate')}
              </button>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#C6A667] flex items-center gap-1.5">
                {cardMode === 'polaroid' ? <Camera className="w-4 h-4" /> : <Award className="w-4 h-4" />}
                <span>
                  {cardMode === 'polaroid'
                    ? t('Khung Ảnh Polaroid Check-in Sáng 9:16', 'Morning Cup Polaroid Frame 9:16')
                    : t('Chứng Nhận 7 Ngày 9:16 Của Bạn', 'Your 9:16 Certificate')}
                </span>
              </p>
              <p className="text-[11px] text-white/75 leading-relaxed">
                {cardMode === 'polaroid'
                  ? t(
                      'Chụp hoặc chọn ảnh ly cà phê sáng để tự động đóng dấu ngày, số chuỗi Check-in & đăng Story khoe gu.',
                      'Snap or upload your morning coffee to auto-stamp the date, streak count, and share to Stories.'
                    )
                  : t(
                      'Nhập tên muốn in trên chứng nhận rồi tải ảnh 1080×1920 đăng Story khoe thành tích.',
                      'Enter your name and download your 1080×1920 certificate card.'
                    )}
              </p>
            </div>

            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={t('Tên in trên thẻ...', 'Name on card...')}
              className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/50"
            />

            {cardMode === 'polaroid' && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleCupPhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 px-3 rounded-lg border border-dashed border-[#C6A667]/70 bg-white/8 hover:bg-white/14 text-[#F3D79B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>
                    {cupPhotoImg
                      ? t('Đổi ảnh ly cà phê sáng khác', 'Change Morning Cup Photo')
                      : t('Chụp / Chọn ảnh ly cà phê sáng', 'Snap / Upload Morning Cup')}
                  </span>
                </button>
                <input
                  type="text"
                  value={polaroidCaption}
                  onChange={(e) => setPolaroidCaption(e.target.value)}
                  maxLength={60}
                  placeholder={t('Ghi chú ngắn dưới khung ảnh...', 'Short caption under photo...')}
                  className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/50"
                />
              </>
            )}

            <div className="flex justify-center">
              <canvas
                ref={canvasRef}
                className="w-full max-w-[230px] rounded-xl border border-[#C6A667]/40 shadow-lg"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (!canvasRef.current) return;
                const a = document.createElement('a');
                a.download =
                  cardMode === 'polaroid'
                    ? `roar-morning-polaroid-day${Math.max(1, completedCount)}.png`
                    : `roar-7-ngay-chuan-gu-${completedCount}of7.png`;
                a.href = canvasRef.current.toDataURL('image/png');
                a.click();
                showToast(
                  cardMode === 'polaroid'
                    ? t('Đã tải khung Polaroid Ly Sáng 9:16 — đăng Story ngay!', 'Downloaded 9:16 Morning Polaroid!')
                    : t('Đã tải Chứng Nhận 7 Ngày 9:16!', 'Downloaded 9:16 7-Day Certificate!')
                );
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d8ba7a] text-[#111111] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                {cardMode === 'polaroid'
                  ? t('Tải Ảnh Polaroid 9:16 Đăng Story', 'Download 9:16 Polaroid PNG')
                  : t('Tải Chứng Nhận 9:16', 'Download 9:16 Certificate')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

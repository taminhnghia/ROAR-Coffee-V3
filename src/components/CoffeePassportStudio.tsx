import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Check, Compass, Download, MapPin, QrCode, RefreshCw, ShoppingBag, Stamp, Star, Tag, Timer } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { subscribeFirebaseAuth } from '../lib/firebaseClient';
import {
  loadCloudPassport,
  loadLocalPassport,
  saveCloudPassport,
  type CoffeePassportState,
} from '../lib/growthCloudService';

interface CoffeeRegionStamp {
  id: string;
  regionVi: string;
  regionEn: string;
  altitude: string;
  varietal: string;
  notesVi: string;
  notesEn: string;
  storyVi: string;
  storyEn: string;
}

const COFFEE_REGIONS: CoffeeRegionStamp[] = [
  {
    id: 'dak-lak',
    regionVi: 'Đắk Lắk · Buôn Ma Thuột',
    regionEn: 'Dak Lak · Buon Ma Thuot',
    altitude: '500 – 800m',
    varietal: 'Fine Robusta Honey',
    notesVi: 'Sô-cô-la đắng · Hạnh nhân · Hậu ngọt kéo dài',
    notesEn: 'Dark chocolate · Almond · Lingering sweetness',
    storyVi: 'Thủ phủ cà phê đất đỏ bazan với giống Robusta đậm đà bản lĩnh, tạo nên linh hồn ly cà phê Phin Việt.',
    storyEn: 'Red basalt highland capital renowned for bold Fine Robusta that defines Vietnamese Phin heritage.',
  },
  {
    id: 'cau-dat',
    regionVi: 'Lâm Đồng · Cầu Đất Đà Lạt',
    regionEn: 'Lam Dong · Cau Dat Da Lat',
    altitude: '1,500 – 1,650m',
    varietal: 'Arabica Bourbon & Typica',
    notesVi: 'Hoa trắng · Cam chín · Chua thanh mật ong',
    notesEn: 'White blossom · Ripe orange · Honeyed acidity',
    storyVi: 'Vùng sương mù độ cao trên 1.500m cho hạt Arabica chín chậm, thơm thanh tao bậc nhất Đông Nam Á.',
    storyEn: 'High-altitude misty ridges above 1,500m yielding slow-ripened Arabica with delicate floral clarity.',
  },
  {
    id: 'dak-ha',
    regionVi: 'Kon Tum · Đắk Hà',
    regionEn: 'Kon Tum · Dak Ha',
    altitude: '650 – 900m',
    varietal: 'Robusta S18 Natural',
    notesVi: 'Caramel · Ca cao · Body tròn dày',
    notesEn: 'Caramel · Cacao · Syrupy round body',
    storyVi: 'Hạt Robusta sàng 18 phơi giàn tự nhiên dưới nắng gió Bắc Tây Nguyên, hậu vị êm và ngọt sạch.',
    storyEn: 'Screen-18 sun-dried Robusta from Northern Central Highlands with rich cacao body and clean finish.',
  },
  {
    id: 'son-la',
    regionVi: 'Sơn La · Tây Bắc',
    regionEn: 'Son La · Northwest',
    altitude: '1,100 – 1,350m',
    varietal: 'Arabica Catimor Washed',
    notesVi: 'Trà ô long · Mận hậu · Đường nâu',
    notesEn: 'Oolong tea · Highland plum · Brown sugar',
    storyVi: 'Cà phê núi cao biên độ nhiệt lớn ngày đêm tạo vị ngọt trái cây tự nhiên và hương trà thanh lịch.',
    storyEn: 'Mountain Arabica grown with wide diurnal temperature swings for crisp stone-fruit sweetness.',
  },
  {
    id: 'di-linh',
    regionVi: 'Lâm Đồng · Di Linh',
    regionEn: 'Lam Dong · Di Linh',
    altitude: '950 – 1,050m',
    varietal: 'Robusta Culi (Peaberry)',
    notesVi: 'Hạt phỉ · Mạch nha · Độ mạnh sâu',
    notesEn: 'Hazelnut · Malt · Deep caffeine kick',
    storyVi: 'Chỉ chiếm dưới 5% sản lượng mỗi vụ, hạt Culi tròn đơn nhân gói trọn tinh túy đậm đặc và lớp crema dày.',
    storyEn: 'Rare single-seed Peaberry representing under 5% of each harvest, treasured for intense crema and depth.',
  },
  {
    id: 'pleiku',
    regionVi: 'Gia Lai · Pleiku',
    regionEn: 'Gia Lai · Pleiku',
    altitude: '750 – 850m',
    varietal: 'Robusta & Moka Blend',
    notesVi: 'Gia vị ấm · Hạt điều rang · Cân bằng',
    notesEn: 'Warm spice · Roasted cashew · Balanced',
    storyVi: 'Vùng đất miệng núi lửa cổ tạo nên chất hạt thơm béo đặc trưng, cực hợp pha Espresso sữa hoặc sữa đá.',
    storyEn: 'Volcanic crater soil lending distinctive nutty richness ideal for milk espresso and iced coffee.',
  },
  {
    id: 'signature-reserve',
    regionVi: 'ROAR Signature Reserve',
    regionEn: 'ROAR Signature Reserve',
    altitude: 'Micro-lot 1,450m+',
    varietal: 'Báo Đen · Độc Bản',
    notesVi: 'Rượu vang nhẹ · Nho đen · Cacao thượng hạng',
    notesEn: 'Fine wine · Blackcurrant · Artisan cacao',
    storyVi: 'Lô rang giới hạn tuyển chọn hạt chín đỏ 100% thủ công, đánh số từng mẻ rang trong tuần.',
    storyEn: 'Small-batch hand-picked ripe cherries roasted to order and numbered per weekly micro-lot.',
  },
  {
    id: 'phin-heritage',
    regionVi: 'Phin Đen Di Sản ROAR',
    regionEn: 'ROAR Heritage Phin',
    altitude: 'Cao Nguyên Tuyển Chọn',
    varietal: 'Sư Tử · Rang Mộc 100%',
    notesVi: 'Khói gỗ nhẹ · Đậm đà · Ngọt hậu nguyên bản',
    notesEn: 'Subtle woodsmoke · Bold · Pure sweet finish',
    storyVi: 'Không tẩm bơ, không hương liệu — giữ trọn bản sắc cà phê rang mộc Việt Nam cho người sành vị.',
    storyEn: 'Zero butter, zero additives — pure Vietnamese wood-fired roast craft for true purists.',
  },
];

const PASSPORT_MILESTONES = [
  {
    id: 'm3',
    required: 3,
    code: 'ROARPASS10',
    titleVi: 'Mốc 3/8 · Người Khai Phá',
    titleEn: '3/8 · Highland Explorer',
    rewardVi: 'Voucher Giảm 10% (tối đa 60.000₫)',
    rewardEn: '10% OFF Voucher (up to 60,000 VND)',
  },
  {
    id: 'm6',
    required: 6,
    code: 'ROARPASS50K',
    titleVi: 'Mốc 6/8 · Nghệ Nhân Thử Vị',
    titleEn: '6/8 · Tasting Artisan',
    rewardVi: 'Voucher Giảm Trực Tiếp 50.000₫',
    rewardEn: '50,000 VND Instant Discount',
  },
  {
    id: 'm8',
    required: 8,
    code: 'ROARPASSVIP',
    titleVi: 'Mốc 8/8 · Master Taster ROAR',
    titleEn: '8/8 · ROAR Master Taster',
    rewardVi: 'Đặc Quyền -150.000₫ + Chứng Nhận Master PNG',
    rewardEn: '150,000 VND VIP Reward + Master Certificate PNG',
  },
];

const REGION_MATCH_KEYWORDS: Record<string, string[]> = {
  'dak-lak': ['dak-lak', 'daklak', 'đắk lắk', 'buôn ma thuột', 'bmt', 'robusta', 'honey', '-dl'],
  'cau-dat': ['cau-dat', 'caudat', 'cầu đất', 'đà lạt', 'arabica', 'bourbon', 'typica', '-cd'],
  'dak-ha': ['dak-ha', 'dakha', 'đắk hà', 'kon tum', 's18', '-dh'],
  'son-la': ['son-la', 'sonla', 'sơn la', 'tây bắc', 'catimor', '-sl'],
  'di-linh': ['di-linh', 'dilinh', 'di linh', 'culi', 'peaberry', '-cu'],
  pleiku: ['pleiku', 'gia lai', 'moka', 'blend', 'espresso', '-pl'],
  'signature-reserve': ['reserve', 'signature', 'báo đen', 'bao-den', 'micro-lot', '-sr'],
  'phin-heritage': ['phin', 'sư tử', 'su-tu', 'di sản', 'rang mộc', '-ph'],
};

const REGION_BREW_DEFAULTS: Record<string, { method: string; shopQuery: string }> = {
  'dak-lak': { method: 'phin', shopQuery: 'Robusta' },
  'cau-dat': { method: 'v60', shopQuery: 'Arabica' },
  'dak-ha': { method: 'phin', shopQuery: 'Robusta' },
  'son-la': { method: 'v60', shopQuery: 'Arabica' },
  'di-linh': { method: 'espresso', shopQuery: 'Culi' },
  pleiku: { method: 'espresso', shopQuery: 'Espresso' },
  'signature-reserve': { method: 'v60', shopQuery: 'Reserve' },
  'phin-heritage': { method: 'phin', shopQuery: 'Phin' },
};

export const CoffeePassportStudio: React.FC = () => {
  const { t, localePath } = useI18n();
  const { setPendingVoucherCode, showToast, user, apiFetch } = useStore();

  const [passport, setPassport] = useState<CoffeePassportState>(() => loadLocalPassport());
  const [activeRegionId, setActiveRegionId] = useState<string>(COFFEE_REGIONS[0].id);
  const [ratingInput, setRatingInput] = useState<number>(5);
  const [noteInput, setNoteInput] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [batchCodeInput, setBatchCodeInput] = useState('');
  const [scanningOrders, setScanningOrders] = useState(false);

  useEffect(() => {
    const syncCloud = () => {
      loadCloudPassport()
        .then((cloud) => {
          if (cloud) setPassport(cloud);
        })
        .catch(() => {});
    };
    syncCloud();
    const unsub = subscribeFirebaseAuth((fbUser) => {
      if (fbUser) syncCloud();
    });
    return unsub;
  }, []);

  const activeRegion = useMemo(
    () => COFFEE_REGIONS.find((r) => r.id === activeRegionId) || COFFEE_REGIONS[0],
    [activeRegionId]
  );

  useEffect(() => {
    const existing = passport.tastingNotes?.[activeRegionId];
    setRatingInput(existing?.rating || 5);
    setNoteInput(existing?.note || '');
  }, [activeRegionId, passport.tastingNotes]);

  const stampedCount = passport.stampedRegions.length;
  const progressPct = Math.round((stampedCount / COFFEE_REGIONS.length) * 100);
  const isCurrentStamped = passport.stampedRegions.includes(activeRegionId);

  const handleStampRegion = async () => {
    setSaving(true);
    try {
      const nextStamped = Array.from(new Set([...passport.stampedRegions, activeRegionId]));
      const nextNotes = {
        ...(passport.tastingNotes || {}),
        [activeRegionId]: {
          rating: ratingInput,
          note: noteInput.trim() || t('Hương vị rất ấn tượng, hậu ngọt rõ!', 'Memorable cup with clean sweet finish!'),
          stampedAt: new Date().toISOString().slice(0, 10),
        },
      };
      const updated: CoffeePassportState = {
        ...passport,
        stampedRegions: nextStamped,
        tastingNotes: nextNotes,
      };
      setPassport(updated);
      await saveCloudPassport(updated);
      showToast(
        t(
          `Đã đóng mộc vùng ${activeRegion.regionVi} (${nextStamped.length}/8)!`,
          `Stamped ${activeRegion.regionEn} (${nextStamped.length}/8)!`
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyBatchCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = batchCodeInput.trim().toLowerCase();
    if (raw.length < 3) {
      showToast(t('Nhập mã lô rang trên túi hạt ROAR (VD: ROAR-2603-DL hoặc CAUDAT).', 'Enter a ROAR bag batch code (e.g. ROAR-2603-DL or CAUDAT).'));
      return;
    }
    const matchedRegion = COFFEE_REGIONS.find((r) =>
      (REGION_MATCH_KEYWORDS[r.id] || []).some((kw) => raw.includes(kw))
    );
    const targetRegion = matchedRegion || activeRegion;
    const nextStamped = Array.from(new Set([...passport.stampedRegions, targetRegion.id]));
    const nextNotes = {
      ...(passport.tastingNotes || {}),
      [targetRegion.id]: {
        rating: passport.tastingNotes?.[targetRegion.id]?.rating || 5,
        note:
          passport.tastingNotes?.[targetRegion.id]?.note ||
          t(`Xác thực túi hạt lô ${batchCodeInput.trim().toUpperCase()} ✓`, `Verified roast bag batch ${batchCodeInput.trim().toUpperCase()} ✓`),
        stampedAt: new Date().toISOString().slice(0, 10),
      },
    };
    const updated: CoffeePassportState = {
      ...passport,
      stampedRegions: nextStamped,
      tastingNotes: nextNotes,
    };
    setPassport(updated);
    setActiveRegionId(targetRegion.id);
    setBatchCodeInput('');
    await saveCloudPassport(updated);
    showToast(
      t(
        `Đã xác thực lô ${batchCodeInput.trim().toUpperCase()} & đóng mộc ${targetRegion.regionVi}!`,
        `Verified batch ${batchCodeInput.trim().toUpperCase()} & stamped ${targetRegion.regionEn}!`
      )
    );
  };

  const handleAutoScanOrders = async () => {
    if (!user) {
      showToast(t('Hãy đăng nhập tài khoản ROAR để tự động đồng bộ mộc từ lịch sử đơn hàng.', 'Sign in to auto-stamp origins from your ROAR order history.'));
      return;
    }
    setScanningOrders(true);
    try {
      const res = await apiFetch('/api/orders/my');
      const data = await res.json().catch(() => ({}));
      const orders = Array.isArray(data?.orders) ? data.orders : [];
      const foundRegions = new Set<string>(passport.stampedRegions);
      const nextNotes = { ...(passport.tastingNotes || {}) };
      let addedCount = 0;

      for (const order of orders) {
        const items = Array.isArray(order?.items) ? order.items : [];
        for (const item of items) {
          const text = `${item?.product_name_vi || item?.name_vi || ''} ${item?.product_name_en || item?.name_en || ''} ${item?.slug || ''} ${item?.sku || ''}`.toLowerCase();
          for (const region of COFFEE_REGIONS) {
            if (foundRegions.has(region.id)) continue;
            if ((REGION_MATCH_KEYWORDS[region.id] || []).some((kw) => text.includes(kw))) {
              foundRegions.add(region.id);
              nextNotes[region.id] = {
                rating: 5,
                note: t(
                  `Tự động đóng mộc từ đơn hàng ${order.order_number || '#ROAR'}`,
                  `Auto-stamped from order ${order.order_number || '#ROAR'}`
                ),
                stampedAt: String(order.created_at || new Date().toISOString()).slice(0, 10),
              };
              addedCount += 1;
            }
          }
        }
      }

      if (addedCount > 0) {
        const updated: CoffeePassportState = {
          ...passport,
          stampedRegions: Array.from(foundRegions),
          tastingNotes: nextNotes,
        };
        setPassport(updated);
        await saveCloudPassport(updated);
        showToast(
          t(
            `Đã quét đơn hàng ROAR và tự động đóng thêm ${addedCount} mộc vùng mới!`,
            `Scanned your ROAR orders and auto-stamped ${addedCount} new origin(s)!`
          )
        );
      } else {
        showToast(
          t(
            'Tất cả vùng nguyên liệu trong đơn hàng của bạn đã được đóng mộc (hoặc chưa có đơn hạt rang mới).',
            'All regions from your past orders are already stamped (or no new roasted bean orders found).'
          )
        );
      }
    } catch {
      showToast(t('Không thể quét lịch sử đơn hàng lúc này.', 'Could not scan order history right now.'));
    } finally {
      setScanningOrders(false);
    }
  };

  const handleClaimMilestone = async (milestone: (typeof PASSPORT_MILESTONES)[number]) => {
    if (stampedCount < milestone.required) return;
    setPendingVoucherCode(milestone.code);
    navigator.clipboard?.writeText(milestone.code).catch(() => {});
    if (!passport.claimedMilestones.includes(milestone.id)) {
      const updated: CoffeePassportState = {
        ...passport,
        claimedMilestones: [...passport.claimedMilestones, milestone.id],
      };
      setPassport(updated);
      await saveCloudPassport(updated);
    }
    showToast(
      t(
        `Đã mở khóa & áp dụng mã ${milestone.code} (${milestone.rewardVi})!`,
        `Unlocked & applied ${milestone.code} (${milestone.rewardEn})!`
      )
    );
  };

  const handleDownloadCertificate = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1120;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1600, 1120);
    grad.addColorStop(0, '#071710');
    grad.addColorStop(0.55, '#003D25');
    grad.addColorStop(1, '#12100A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1600, 1120);

    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 6;
    ctx.strokeRect(48, 48, 1504, 1024);
    ctx.strokeStyle = 'rgba(198,166,103,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 72, 1456, 976);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#C6A667';
    ctx.font = '600 28px monospace';
    ctx.fillText('ROAR COFFEE® · VIETNAMESE COFFEE TASTING PASSPORT', 800, 175);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 68px Georgia, serif';
    ctx.fillText('MASTER COFFEE TASTER', 800, 290);

    ctx.fillStyle = 'rgba(248,245,239,0.78)';
    ctx.font = 'italic 32px Georgia, serif';
    ctx.fillText('Chứng nhận hoàn thành hành trình thử vị 8/8 vùng nguyên liệu Việt Nam', 800, 360);

    ctx.fillStyle = '#E6CC93';
    ctx.font = 'bold 60px Georgia, serif';
    ctx.fillText((user?.fullName || 'ROAR COFFEE CONNOISSEUR').toUpperCase(), 800, 515);

    ctx.strokeStyle = 'rgba(198,166,103,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(420, 555);
    ctx.lineTo(1180, 555);
    ctx.stroke();

    ctx.fillStyle = 'rgba(248,245,239,0.85)';
    ctx.font = '500 28px sans-serif';
    ctx.fillText('Đắk Lắk · Cầu Đất · Đắk Hà · Sơn La · Di Linh · Pleiku · Reserve · Phin Di Sản', 800, 645);

    ctx.fillStyle = '#C6A667';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('VIP CODE: ROARPASSVIP (-150.000₫)', 800, 775);

    ctx.fillStyle = 'rgba(248,245,239,0.6)';
    ctx.font = '500 24px monospace';
    ctx.fillText(`ISSUED ${new Date().toISOString().slice(0, 10)} · ROARCOFFEE.VN`, 800, 955);

    const a = document.createElement('a');
    a.download = 'ROAR-Master-Coffee-Taster-Certificate.png';
    a.href = canvas.toDataURL('image/png');
    a.click();
    showToast(t('Đã tải Chứng Nhận Master Coffee Taster (PNG)!', 'Downloaded Master Coffee Taster Certificate!'));
  };

  return (
    <section className="space-y-6">
      {/* Header & Progress Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            <span>{t('HỘ CHIẾU THỬ VỊ CÀ PHÊ VIỆT NAM · LƯU ĐÁM MÂY', 'VIETNAMESE COFFEE TASTING PASSPORT · CLOUD SYNCED')}</span>
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Hộ Chiếu 8 Vùng Nguyên Liệu Cao Nguyên', '8-Region Highland Coffee Passport')}
          </h2>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 max-w-2xl">
            {t(
              'Ghi lại dấu ấn thưởng thức từng vùng cà phê Việt Nam, lưu nhật ký thử nếm cá nhân và mở khóa 3 tầng ưu đãi đặc quyền lên tới 150.000₫.',
              'Collect terroir stamps across 8 iconic Vietnamese coffee origins, log your personal tasting notes, and unlock 3 reward tiers up to 150,000 VND.'
            )}
          </p>
        </div>

        <div className="min-w-[220px] rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-[#C6A667]/30 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Tiến độ hộ chiếu', 'Passport Progress')}</span>
            <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
              {stampedCount} / {COFFEE_REGIONS.length} ({progressPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Quick Verification Bar: Batch QR Code + Auto-Scan ROAR Orders */}
      <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <form onSubmit={handleVerifyBatchCode} className="flex-1 flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <QrCode className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={batchCodeInput}
              onChange={(e) => setBatchCodeInput(e.target.value)}
              placeholder={t(
                'Nhập mã Lô Rang trên túi hạt ROAR (VD: ROAR-2603-DL, CAUDAT, SONLA)...',
                'Enter Roast Batch code on bag (e.g. ROAR-2603-DL, CAUDAT, SONLA)...'
              )}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('Xác thực đóng mộc', 'Verify & Stamp')}
          </button>
        </form>

        <button
          type="button"
          disabled={scanningOrders}
          onClick={handleAutoScanOrders}
          className="px-3.5 py-2 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/6 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${scanningOrders ? 'animate-spin' : ''}`} />
          <span>{scanningOrders ? t('Đang quét đơn...', 'Scanning...') : t('Tự động quét đơn ROAR của tôi', 'Auto-Scan My ROAR Orders')}</span>
        </button>
      </div>

      {/* Main Split: 8-Stamp Grid + Selected Terroir Detail & Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {COFFEE_REGIONS.map((region, idx) => {
            const stamped = passport.stampedRegions.includes(region.id);
            const selected = activeRegionId === region.id;
            const log = passport.tastingNotes?.[region.id];
            return (
              <button
                key={region.id}
                type="button"
                onClick={() => setActiveRegionId(region.id)}
                className={`relative rounded-xl p-4 text-left border transition cursor-pointer ${
                  selected
                    ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/5 dark:bg-[#C6A667]/12 shadow-sm'
                    : 'border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] hover:border-[#C6A667]/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-widest text-[#00552B] dark:text-[#C6A667]">
                      0{idx + 1} · {region.altitude}
                    </p>
                    <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                      {t(region.regionVi, region.regionEn)}
                    </h3>
                    <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                      {region.varietal}
                    </p>
                  </div>
                  <div
                    className={`w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                      stamped
                        ? 'border-[#C6A667] bg-[#003D25] text-[#E6CC93] rotate-[-8deg]'
                        : 'border-dashed border-[#202020]/20 dark:border-white/20 text-[#202020]/30 dark:text-white/25'
                    }`}
                  >
                    {stamped ? <Check className="w-5 h-5" /> : <MapPin className="w-4 h-4" />}
                  </div>
                </div>

                {log && (
                  <div className="mt-3 pt-2.5 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between text-[11px]">
                    <span className="text-[#C6A667] font-mono font-bold">
                      {'★'.repeat(log.rating)}
                      {'☆'.repeat(Math.max(0, 5 - log.rating))}
                    </span>
                    <span className="font-mono text-[#202020]/50 dark:text-[#F1EFEA]/50 tabular-nums">
                      {log.stampedAt}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Stamp & Tasting Note Form */}
        <div className="lg:col-span-5 rounded-2xl border border-[#C6A667]/45 bg-[#0E1E16] text-[#F8F5EF] p-6 space-y-5 shadow-xl">
          <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
                {activeRegion.altitude} · {activeRegion.varietal}
              </p>
              <h3 className="text-xl font-serif font-bold text-white mt-1">
                {t(activeRegion.regionVi, activeRegion.regionEn)}
              </h3>
            </div>
            <span className="text-xs font-mono font-bold text-[#E6CC93]">
              {isCurrentStamped ? t('ĐÃ ĐÓNG MỘC ✓', 'STAMPED ✓') : t('CHƯA MỞ', 'UNSTAMPED')}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-white/80">
            {t(activeRegion.storyVi, activeRegion.storyEn)}
          </p>

          <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 text-xs">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#C6A667]">
              {t('Hồ sơ hương vị đặc trưng', 'Signature Tasting Notes')}
            </p>
            <p className="mt-1 font-medium text-white">
              {t(activeRegion.notesVi, activeRegion.notesEn)}
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white/80">{t('Đánh giá của bạn', 'Your Rating')}</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingInput(star)}
                    className="p-1 cursor-pointer"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= ratingInput ? 'text-[#E6CC93] fill-[#E6CC93]' : 'text-white/25'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={3}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={t(
                'Ghi chú cảm nhận của bạn (VD: Pha phin sữa đá rất thơm mùi ca cao, hậu ngọt dễ uống)...',
                'Log your tasting notes (e.g., silky crema, bright citrus finish)...'
              )}
              className="w-full rounded-xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-xs text-white focus:border-[#C6A667] outline-none resize-none"
            />

            <button
              type="button"
              disabled={saving}
              onClick={handleStampRegion}
              className="w-full py-3 rounded-xl bg-[#C6A667] hover:bg-[#b59454] text-[#0E1512] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-50"
            >
              <Stamp className="w-4 h-4" />
              <span>
                {saving
                  ? t('Đang đóng mộc...', 'Stamping...')
                  : isCurrentStamped
                  ? t('Cập Nhật Nhật Ký & Mộc Vùng Này', 'Update Tasting Log')
                  : t('Đóng Mộc Hộ Chiếu Vùng Này', 'Stamp This Coffee Origin')}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link
                to={localePath(`/shop?q=${encodeURIComponent(REGION_BREW_DEFAULTS[activeRegion.id]?.shopQuery || 'ROAR')}`)}
                className="py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#C6A667]" />
                <span>{t('Đặt hạt vùng này', 'Shop Origin')}</span>
              </Link>
              <Link
                to={localePath(
                  `/dong-ho-pha-che?method=${encodeURIComponent(
                    REGION_BREW_DEFAULTS[activeRegion.id]?.method || 'phin'
                  )}&recipeTitle=${encodeURIComponent(activeRegion.regionVi)}&author=${encodeURIComponent('ROAR Passport')}`
                )}
                className="py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Timer className="w-3.5 h-3.5 text-[#C6A667]" />
                <span>{t('Pha thử vùng này', 'Brew Origin')}</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 3-Tier Passport Milestone Rewards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
        {PASSPORT_MILESTONES.map((ms) => {
          const unlocked = stampedCount >= ms.required;
          return (
            <div
              key={ms.id}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                unlocked
                  ? 'bg-gradient-to-br from-[#003D25] to-[#0E1E16] text-white border-[#C6A667]/60'
                  : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className={unlocked ? 'text-[#E6CC93] font-bold' : 'text-[#00552B] dark:text-[#C6A667] font-semibold'}>
                    {t(ms.titleVi, ms.titleEn)}
                  </span>
                  <Award className={`w-4 h-4 ${unlocked ? 'text-[#E6CC93]' : 'opacity-35'}`} />
                </div>
                <p className={`text-sm font-bold ${unlocked ? 'text-white' : 'text-[#202020] dark:text-[#F1EFEA]'}`}>
                  {t(ms.rewardVi, ms.rewardEn)}
                </p>
                <p className={`text-xs font-mono ${unlocked ? 'text-white/75' : 'text-[#202020]/55 dark:text-[#F1EFEA]/55'}`}>
                  CODE: {ms.code}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => handleClaimMilestone(ms)}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                    unlocked
                      ? 'bg-[#C6A667] hover:bg-[#b59454] text-[#0E1512] cursor-pointer'
                      : 'bg-[#202020]/8 dark:bg-white/8 text-[#202020]/45 dark:text-white/40 cursor-not-allowed'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>
                    {unlocked
                      ? t('Nhận & Áp Dụng Mã', 'Apply Voucher')
                      : t(`Cần thêm ${ms.required - stampedCount} mộc`, `Need ${ms.required - stampedCount} more`)}
                  </span>
                </button>
                {ms.id === 'm8' && unlocked && (
                  <button
                    type="button"
                    onClick={handleDownloadCertificate}
                    className="py-2 px-3 rounded-lg border border-[#C6A667] text-[#E6CC93] hover:bg-[#C6A667]/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PNG</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

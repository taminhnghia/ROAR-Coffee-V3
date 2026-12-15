import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Coffee,
  Download,
  Film,
  Flame,
  PiggyBank,
  Share2,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';
import { gameSound } from './games/RoarGamesSound';
import { exportAnimatedReelsVideo } from '../lib/reelsVideoExporter';

interface ArchetypeOption {
  id: string;
  emoji: string;
  nameVi: string;
  nameEn: string;
  roastVi: string;
  roastEn: string;
  accent: string;
  taglineVi: string;
  taglineEn: string;
}

const ARCHETYPES: ArchetypeOption[] = [
  {
    id: 'tiger',
    emoji: '🐯',
    nameVi: 'Hổ Thủ Lĩnh Đậm Lực',
    nameEn: 'Bold Leader Tiger',
    roastVi: 'ROAR Đậm Bold · Robusta Honey Cư M’gar',
    roastEn: 'ROAR Bold · Cu M’gar Robusta Honey',
    accent: '#E8CA86',
    taglineVi: 'Uống đậm chuẩn gu, quyết đoán từng cú bật năng lượng buổi sáng.',
    taglineEn: 'Unapologetically bold brews powering decisive morning momentum.',
  },
  {
    id: 'owl',
    emoji: '🦉',
    nameVi: 'Cú Mèo Thanh Tao',
    nameEn: 'Scholar Owl',
    roastVi: 'Arabica Cầu Đất 1.500m · Pour-Over V60',
    roastEn: 'Cau Dat 1,500m Arabica · V60 Pour-Over',
    accent: '#86EFAC',
    taglineVi: 'Mê tầng hương hoa nhài, hậu trà ô long và sự tập trung tĩnh lặng.',
    taglineEn: 'Chasing floral jasmine layers, tea-like finishes, and calm deep focus.',
  },
  {
    id: 'wolf',
    emoji: '🐺',
    nameVi: 'Sói Bền Bỉ Chịu Đá',
    nameEn: 'Enduring Iced Wolf',
    roastVi: 'ROAR Sói Bền Bỉ · 70% Robusta Honey / 30% Culi',
    roastEn: 'ROAR Enduring Wolf · 70% Honey / 30% Culi',
    accent: '#FCD34D',
    taglineVi: 'Cà phê đen đá / sữa đá đồng hành bền bỉ qua mọi dự án đường dài.',
    taglineEn: 'Iced dark endurance built for long sprints and relentless creativity.',
  },
  {
    id: 'dragon',
    emoji: '🐉',
    nameVi: 'Rồng Thăng Long Sành Vị',
    nameEn: 'Imperial Dragon Connoisseur',
    roastVi: 'ROAR Rồng Thăng Long · Micro-Lot 3 Vùng Hạt',
    roastEn: 'ROAR Imperial Dragon · 3-Origin Micro-Lot',
    accent: '#FDE047',
    taglineVi: 'Đòi hỏi sự cân bằng đỉnh cao giữa lực đậm Tây Nguyên và hương hoa Đà Lạt.',
    taglineEn: 'Demanding harmony between Highland punch and Da Lat floral elegance.',
  },
];

function readLocalStats() {
  if (typeof window === 'undefined') {
    return { gs1Packs: 0, cuppingCount: 0, bestQGrader: 0, bonusBeans: 0 };
  }
  try {
    const barcodes = JSON.parse(window.localStorage.getItem('roar_blindbox_barcodes_v1') || '[]');
    const cuppings = JSON.parse(window.localStorage.getItem('roar_community_cupping_v1') || '[]');
    const qStats = JSON.parse(window.localStorage.getItem('roar_qgrader_stats_v1') || '{}');
    const bonusBeans = Number(window.localStorage.getItem('roar_bonus_beans_v1') || '0');
    return {
      gs1Packs: Array.isArray(barcodes) ? barcodes.length : 0,
      cuppingCount: Array.isArray(cuppings) ? Math.max(0, cuppings.length - 7) : 0,
      bestQGrader: Number(qStats?.bestScore || 0),
      bonusBeans,
    };
  } catch {
    return { gs1Packs: 0, cuppingCount: 0, bestQGrader: 0, bonusBeans: 0 };
  }
}

export const RoarWrappedStudio: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, showToast } = useStore();
  const isVi = lang === 'vi';

  const [displayName, setDisplayName] = useState(user?.fullName || (isVi ? 'Người Yêu Cà Phê ROAR' : 'ROAR Coffee Lover'));
  const [cupsPerDay, setCupsPerDay] = useState(2);
  const [cafePriceVnd, setCafePriceVnd] = useState(49000);
  const [archetypeId, setArchetypeId] = useState('tiger');
  const [orderCount, setOrderCount] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [videoExportPct, setVideoExportPct] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const localStats = useMemo(() => readLocalStats(), []);

  useEffect(() => {
    if (user?.fullName) setDisplayName(user.fullName);
  }, [user?.fullName]);

  useEffect(() => {
    if (!user) return;
    apiFetch('/api/orders')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data)) setOrderCount(data.length);
        else if (Array.isArray(data?.orders)) setOrderCount(data.orders.length);
      })
      .catch(() => {});
  }, [user, apiFetch]);

  const archetype = useMemo(
    () => ARCHETYPES.find((a) => a.id === archetypeId) || ARCHETYPES[0],
    [archetypeId]
  );

  // Personalized Annual Coffee Analytics
  const metrics = useMemo(() => {
    const annualCups = cupsPerDay * 320 + orderCount * 18;
    const homeBrewCostPerCup = 9500;
    const savedPerCup = Math.max(0, cafePriceVnd - homeBrewCostPerCup);
    const annualSavedVnd = annualCups * savedPerCup;
    const totalBeansKg = Number(((annualCups * 18) / 1000).toFixed(1));
    const totalCaffeineG = Number(((annualCups * 135) / 1000).toFixed(1));
    const topPercentile = Math.max(1, Math.min(28, 30 - cupsPerDay * 6 - Math.min(6, localStats.gs1Packs + orderCount)));
    return { annualCups, annualSavedVnd, totalBeansKg, totalCaffeineG, topPercentile };
  }, [cupsPerDay, cafePriceVnd, orderCount, localStats.gs1Packs]);

  const handleDownloadPoster = () => {
    setExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Rich Dark Forest Emerald Gradient Background
      const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
      bg.addColorStop(0, '#061A12');
      bg.addColorStop(0.45, '#0B3522');
      bg.addColorStop(1, '#04120C');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1920);

      // Decorative Gold Frame Border
      ctx.strokeStyle = 'rgba(198, 166, 103, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, 984, 1824);

      // Soft Top Radial Glow
      const glow = ctx.createRadialGradient(540, 420, 60, 540, 420, 520);
      glow.addColorStop(0, 'rgba(198, 166, 103, 0.22)');
      glow.addColorStop(1, 'rgba(198, 166, 103, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(48, 48, 984, 1000);

      // Header Branding
      ctx.fillStyle = '#E8CA86';
      ctx.font = 'bold 28px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ROAR COFFEE® · WRAPPED 2026', 540, 145);

      ctx.fillStyle = 'rgba(248, 245, 239, 0.72)';
      ctx.font = '600 24px "Be Vietnam Pro", sans-serif';
      ctx.fillText(isVi ? 'BẢN ĐỒ GU CÀ PHÊ CÁ NHÂN' : 'PERSONAL COFFEE PROFILE REPORT', 540, 192);

      // Archetype Emoji Badge
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(540, 360, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.font = '112px sans-serif';
      ctx.fillText(archetype.emoji, 540, 400);

      // User Name & Archetype Title
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 46px "Be Vietnam Pro", sans-serif';
      ctx.fillText(displayName.slice(0, 28), 540, 545);

      ctx.fillStyle = archetype.accent;
      ctx.font = 'bold 54px "Be Vietnam Pro", sans-serif';
      ctx.fillText(isVi ? archetype.nameVi : archetype.nameEn, 540, 622);

      ctx.fillStyle = 'rgba(248, 245, 239, 0.8)';
      ctx.font = '500 26px "Be Vietnam Pro", sans-serif';
      ctx.fillText(isVi ? archetype.roastVi : archetype.roastEn, 540, 675);

      // 4 Stat Cards (2x2 Grid)
      const cards = [
        {
          label: isVi ? 'TỔNG SỐ LY / NĂM' : 'ANNUAL ROAR CUPS',
          value: `${metrics.annualCups.toLocaleString('vi-VN')} ${isVi ? 'ly' : 'cups'}`,
        },
        {
          label: isVi ? 'TIẾT KIỆM SO VỚI QUÁN' : 'SAVED VS CAFÉ',
          value: `${(metrics.annualSavedVnd / 1_000_000).toFixed(1)}M ₫`,
        },
        {
          label: isVi ? 'HẠT RANG ĐÃ PHA' : 'BEANS BREWED',
          value: `${metrics.totalBeansKg} kg`,
        },
        {
          label: isVi ? 'XẾP HẠNG ĐAM MÊ' : 'DRINKER RANK',
          value: `Top ${metrics.topPercentile}%`,
        },
      ];

      cards.forEach((c, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 96 + col * 460;
        const y = 760 + row * 260;
        const w = 428;
        const h = 225;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(198, 166, 103, 0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#E8CA86';
        ctx.font = 'bold 22px "Be Vietnam Pro", sans-serif';
        ctx.fillText(c.label, x + 34, y + 66);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 58px "Be Vietnam Pro", sans-serif';
        ctx.fillText(c.value, x + 34, y + 158);
      });

      // Community Achievement Strip
      ctx.fillStyle = 'rgba(0, 85, 43, 0.45)';
      ctx.fillRect(96, 1320, 888, 220);
      ctx.strokeStyle = 'rgba(198, 166, 103, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(96, 1320, 888, 220);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#FDE047';
      ctx.font = 'bold 26px "Be Vietnam Pro", sans-serif';
      ctx.fillText(
        isVi ? 'THÀNH TÍCH CỘNG ĐỒNG ROAR COFFEE' : 'ROAR COFFEE COMMUNITY MILESTONES',
        540,
        1382
      );

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 28px "Be Vietnam Pro", sans-serif';
      const milestoneLine = isVi
        ? `Caffeine: ${metrics.totalCaffeineG}g/năm · Điểm thành viên: ${(user?.points?.available || localStats.bonusBeans).toLocaleString('vi-VN')}đ`
        : `Caffeine: ${metrics.totalCaffeineG}g/yr · Member Pts: ${(user?.points?.available || localStats.bonusBeans).toLocaleString()}`;
      ctx.fillText(milestoneLine, 540, 1445);

      const qLine =
        localStats.bestQGrader > 0
          ? isVi
            ? `Đỉnh cao Q-Grader: ${localStats.bestQGrader}% · Gói GS1 đã quét: ${localStats.gs1Packs}`
            : `Best Q-Grader: ${localStats.bestQGrader}% · GS1 Packs Verified: ${localStats.gs1Packs}`
          : isVi
            ? 'Hương vị chuẩn nguyên bản Tây Nguyên · GS1 893531280'
            : 'Authentic Central Highlands Craft · GS1 893531280';
      ctx.fillStyle = 'rgba(248, 245, 239, 0.78)';
      ctx.font = '500 24px "Be Vietnam Pro", sans-serif';
      ctx.fillText(qLine, 540, 1498);

      // Footer CTA
      ctx.fillStyle = '#E8CA86';
      ctx.font = 'bold 30px "Be Vietnam Pro", sans-serif';
      ctx.fillText('roarcoffee.vn/roar-wrapped', 540, 1730);
      ctx.fillStyle = 'rgba(248, 245, 239, 0.58)';
      ctx.font = '500 22px "Be Vietnam Pro", sans-serif';
      ctx.fillText(
        isVi ? 'Tạo Poster ROAR Wrapped 9:16 của riêng bạn ngay hôm nay' : 'Generate your own 9:16 ROAR Wrapped Poster today',
        540,
        1782
      );

      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `ROAR-Wrapped-2026-${archetype.id}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      gameSound.victoryFanfare();
      showToast(t('Đã tải Poster ROAR Wrapped 9:16 (1080×1920 PNG) cực nét!', 'Downloaded your 9:16 ROAR Wrapped PNG poster!'));
    } finally {
      setExporting(false);
    }
  };

  const handleShareText = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const text = isVi
      ? `ROAR Wrapped của ${displayName}: ${archetype.emoji} ${archetype.nameVi} · ${metrics.annualCups} ly/năm · Tiết kiệm ${(metrics.annualSavedVnd / 1_000_000).toFixed(1)} triệu ₫ so với uống quán ngoài (Top ${metrics.topPercentile}% tín đồ ROAR)! Tạo thẻ của bạn: ${origin}${localePath('/roar-wrapped')}`
      : `${displayName}'s ROAR Wrapped: ${archetype.emoji} ${archetype.nameEn} · ${metrics.annualCups} cups/yr · Saved ${(metrics.annualSavedVnd / 1_000_000).toFixed(1)}M VND vs café (Top ${metrics.topPercentile}%)! Make yours: ${origin}${localePath('/roar-wrapped')}`;
    await copyShareText(text);
    setCopied(true);
    showToast(t('Đã sao chép bản tổng kết ROAR Wrapped để dán lên Story/Facebook!', 'Copied ROAR Wrapped summary!'));
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 Cols: Interactive Personalization Controls */}
      <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-7 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            <span>{t('ROAR WRAPPED · TỔNG KẾT GU CÀ PHÊ CÁ NHÂN', 'ROAR WRAPPED · YOUR PERSONAL COFFEE REPORT')}</span>
          </p>
          <h2 className="text-2xl sm:text-3xl font-black text-[#202020] dark:text-[#F1EFEA] text-balance">
            {t('Một Năm Uống ROAR Của Bạn Tiết Kiệm Bao Nhiêu & Thuộc Hệ Linh Vật Nào?', 'See Your Annual ROAR Coffee Stats, Savings & Mascot Poster')}
          </h2>
          <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Tự động tổng hợp từ lịch sử đơn hàng, điểm thành viên, số gói GS1 đã quét & thói quen pha hàng ngày — xuất Poster 9:16 chuẩn 1080×1920 để khoe lên Story/TikTok ngay.',
              'Combines your order history, member points, verified GS1 packs & daily brew rhythm into a crisp 1080×1920 9:16 Story PNG poster.'
            )}
          </p>
        </div>

        {/* Inputs */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Tên in trên Poster ROAR Wrapped', 'Display Name on Poster')}
            </label>
            <input
              type="text"
              maxLength={32}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm font-semibold"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{t('Số ly pha mỗi ngày', 'Cups Brewed / Day')}</span>
                <span className="font-mono text-[#00552B] dark:text-[#E8CA86] tabular-nums">
                  {cupsPerDay} {t('ly/ngày', 'cups/day')}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={cupsPerDay}
                onChange={(e) => setCupsPerDay(Number(e.target.value))}
                className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
              />
            </label>

            <label className="block p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{t('Giá trung bình 1 ly quán ngoài', 'Avg Café Cup Price')}</span>
                <span className="font-mono text-[#00552B] dark:text-[#E8CA86] tabular-nums">
                  {cafePriceVnd.toLocaleString('vi-VN')}₫
                </span>
              </div>
              <input
                type="range"
                min={25000}
                max={85000}
                step={5000}
                value={cafePriceVnd}
                onChange={(e) => setCafePriceVnd(Number(e.target.value))}
                className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
              />
            </label>
          </div>

          {/* Mascot Archetype Selector */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] block">
              {t('Chọn Gu Linh Vật Đại Diện Của Bạn', 'Choose Your Signature Mascot Archetype')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ARCHETYPES.map((item) => {
                const active = item.id === archetypeId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setArchetypeId(item.id);
                      gameSound.playClick();
                    }}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 cursor-pointer transition ${
                      active
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 text-[#202020] dark:text-[#F1EFEA]'
                    }`}
                  >
                    <span className="text-2xl shrink-0">{item.emoji}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-black truncate">{t(item.nameVi, item.nameEn)}</p>
                      <p className={`text-[10.5px] truncate ${active ? 'text-white/75' : 'text-[#202020]/60 dark:text-white/55'}`}>
                        {t(item.roastVi, item.roastEn)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Telemetry Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="rounded-xl bg-[#00552B]/8 dark:bg-white/5 p-3">
              <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <p className="text-base font-black font-mono tabular-nums mt-1">{metrics.annualCups}</p>
              <p className="text-[10.5px] text-[#202020]/60 dark:text-white/55">{t('Ly ROAR / năm', 'Cups / year')}</p>
            </div>
            <div className="rounded-xl bg-emerald-500/10 p-3">
              <PiggyBank className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <p className="text-base font-black font-mono tabular-nums mt-1 text-emerald-700 dark:text-emerald-300">
                {(metrics.annualSavedVnd / 1_000_000).toFixed(1)}M₫
              </p>
              <p className="text-[10.5px] text-[#202020]/60 dark:text-white/55">{t('Tiết kiệm / năm', 'Saved / year')}</p>
            </div>
            <div className="rounded-xl bg-amber-500/10 p-3">
              <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <p className="text-base font-black font-mono tabular-nums mt-1">{metrics.totalBeansKg}kg</p>
              <p className="text-[10.5px] text-[#202020]/60 dark:text-white/55">{t('Hạt rang nguyên chất', 'Fresh beans')}</p>
            </div>
            <div className="rounded-xl bg-[#00552B]/8 dark:bg-white/5 p-3">
              <Zap className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <p className="text-base font-black font-mono tabular-nums mt-1">Top {metrics.topPercentile}%</p>
              <p className="text-[10.5px] text-[#202020]/60 dark:text-white/55">{t('Cộng đồng ROAR', 'ROAR Rank')}</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPoster}
              className="flex-1 min-w-[180px] py-3 px-5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#E8CA86] hover:brightness-105 text-[#071A12] text-sm font-black inline-flex items-center justify-center gap-2 shadow-md cursor-pointer transition"
            >
              <Download className="w-4 h-4" />
              <span>
                {exporting
                  ? t('Đang xuất ảnh...', 'Exporting PNG...')
                  : t('Tải Poster 9:16 (PNG)', 'Download 9:16 PNG')}
              </span>
            </button>

            <button
              type="button"
              disabled={videoExportPct !== null}
              onClick={async () => {
                setVideoExportPct(1);
                try {
                  const { ext } = await exportAnimatedReelsVideo({
                    eyebrow: 'ROAR COFFEE® · WRAPPED 2026',
                    headline: `${displayName}`,
                    subtitle: `${t(archetype.nameVi, archetype.nameEn)} · ${t(archetype.roastVi, archetype.roastEn)}`,
                    accentColor: archetype.accent,
                    stats: [
                      {
                        label: t('Tổng số ly trong năm', 'Annual Cups Brewed'),
                        value: `${metrics.annualCups.toLocaleString('vi-VN')} ${t('ly', 'cups')}`,
                      },
                      {
                        label: t('Tiết kiệm khi pha tại nhà', 'Annual Savings vs Café'),
                        value: `${metrics.annualSavedVnd.toLocaleString('vi-VN')} ₫`,
                      },
                      {
                        label: t('Lượng hạt rang đã thưởng thức', 'Fresh Roasted Beans'),
                        value: `${metrics.totalBeansKg} kg`,
                      },
                      {
                        label: t('Thứ hạng Cộng đồng ROAR', 'ROAR Community Rank'),
                        value: `Top ${metrics.topPercentile}%`,
                      },
                    ],
                    fileName: `ROAR-Wrapped-2026-Reel-${archetype.id}`,
                    onProgress: (pct) => setVideoExportPct(pct),
                  });
                  showToast(
                    t(
                      `Đã xuất Video Reels ROAR Wrapped (.${ext}) kèm nhạc nền!`,
                      `Exported ROAR Wrapped 9:16 Reel (.${ext}) with ambient music!`
                    )
                  );
                } catch (err: any) {
                  showToast(err?.message || t('Trình duyệt chưa hỗ trợ xuất video.', 'Video export unavailable.'));
                } finally {
                  setVideoExportPct(null);
                }
              }}
              className="py-3 px-4 rounded-xl bg-[#14201B] hover:bg-[#1E2F28] text-[#F4EFE6] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-60"
            >
              <Film className="w-4 h-4 text-[#E8CA86]" />
              <span>
                {videoExportPct !== null
                  ? t(`Đang dựng Video ${videoExportPct}%...`, `Rendering ${videoExportPct}%...`)
                  : t('Xuất Video Reels / TikTok', 'Export Reels / TikTok Video')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleShareText}
              className="py-3 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              {copied ? <Check className="w-4 h-4 text-[#E8CA86]" /> : <Share2 className="w-4 h-4 text-[#E8CA86]" />}
              <span>{copied ? t('Đã sao chép!', 'Copied!') : t('Chép Khoe Story', 'Copy Summary')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right 5 Cols: Live 9:16 Poster Card Preview */}
      <div className="lg:col-span-5 flex justify-center">
        <div className="w-full max-w-[360px] rounded-[28px] bg-gradient-to-b from-[#061A12] via-[#0C3723] to-[#05130D] text-white border-2 border-[#C6A667]/60 p-6 shadow-2xl space-y-5 relative overflow-hidden">
          <div className="text-center space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#E8CA86]">
              ROAR COFFEE® · WRAPPED 2026
            </p>
            <div className="mx-auto w-20 h-20 rounded-full bg-black/35 border-2 border-[#C6A667] flex items-center justify-center text-4xl shadow-lg my-3">
              {archetype.emoji}
            </div>
            <p className="text-sm font-bold text-white/90 truncate">{displayName}</p>
            <h3 className="text-xl font-black leading-tight" style={{ color: archetype.accent }}>
              {t(archetype.nameVi, archetype.nameEn)}
            </h3>
            <p className="text-[11px] text-white/75">{t(archetype.roastVi, archetype.roastEn)}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-white/8 border border-[#C6A667]/30 p-3">
              <p className="text-[9.5px] font-bold uppercase text-[#E8CA86]">{t('Số ly / năm', 'Annual Cups')}</p>
              <p className="text-xl font-black tabular-nums mt-0.5">{metrics.annualCups.toLocaleString('vi-VN')}</p>
            </div>
            <div className="rounded-xl bg-white/8 border border-[#C6A667]/30 p-3">
              <p className="text-[9.5px] font-bold uppercase text-[#E8CA86]">{t('Tiết kiệm quán', 'Saved vs Café')}</p>
              <p className="text-xl font-black tabular-nums mt-0.5 text-emerald-300">
                {(metrics.annualSavedVnd / 1_000_000).toFixed(1)}M₫
              </p>
            </div>
            <div className="rounded-xl bg-white/8 border border-[#C6A667]/30 p-3">
              <p className="text-[9.5px] font-bold uppercase text-[#E8CA86]">{t('Hạt rang đã pha', 'Beans Brewed')}</p>
              <p className="text-xl font-black tabular-nums mt-0.5">{metrics.totalBeansKg} kg</p>
            </div>
            <div className="rounded-xl bg-white/8 border border-[#C6A667]/30 p-3">
              <p className="text-[9.5px] font-bold uppercase text-[#E8CA86]">{t('Xếp hạng ROAR', 'ROAR Rank')}</p>
              <p className="text-xl font-black tabular-nums mt-0.5 text-[#FDE047]">Top {metrics.topPercentile}%</p>
            </div>
          </div>

          <div className="rounded-xl bg-[#00552B]/45 border border-[#C6A667]/35 p-3 text-center space-y-1">
            <p className="text-[10px] font-bold text-[#FDE047] inline-flex items-center justify-center gap-1">
              <Award className="w-3.5 h-3.5" />
              <span>{t(archetype.taglineVi, archetype.taglineEn)}</span>
            </p>
            <p className="text-[10.5px] text-white/70 font-mono">
              {localStats.bestQGrader > 0
                ? `Q-Grader: ${localStats.bestQGrader}% · GS1: ${localStats.gs1Packs} packs`
                : `Caffeine: ${metrics.totalCaffeineG}g/yr · roarcoffee.vn`}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default RoarWrappedStudio;

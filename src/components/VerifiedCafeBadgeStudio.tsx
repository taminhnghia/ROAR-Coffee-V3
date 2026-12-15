import React, { useState } from 'react';
import { Award, Check, Copy, Download, ShieldCheck, Store } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { exportViralStoryCardPng } from '../lib/viralResultCardExporter';

export const VerifiedCafeBadgeStudio: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useStore();
  const [cafeName, setCafeName] = useState('Mộc Yên Espresso');
  const [cityName, setCityName] = useState('Quận 3, TP.HCM');
  const [signatureLot, setSignatureLot] = useState('Robusta Honey S18 × Arabica Cầu Đất');
  const [exporting, setExporting] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const safeCafe = cafeName.trim() || 'Your Coffee House';
  const safeCity = cityName.trim() || 'Việt Nam';
  const safeLot = signatureLot.trim() || 'ROAR S18 Pure Roast';

  const handleExportPoster = async () => {
    setExporting(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
      await exportViralStoryCardPng({
        kicker: 'CHỨNG NHẬN ĐỐI TÁC QUÁN SẠCH · ROAR COFFEE®',
        title: `${safeCafe} · 100% Cà Phê Rang Mộc`,
        heroValue: '100%',
        heroUnit: 'HẠT CHÍN TÂY NGUYÊN · KHÔNG TẨM BƠ ĐẬU NÀNH',
        verdictBadge: `VERIFIED PARTNER · ${safeCity.toUpperCase()}`,
        verdictTone: 'emerald',
        verdictSummary: `${safeCafe} cam kết phục vụ dòng hạt ${safeLot} rang mới hàng tuần bởi ROAR COFFEE® — đậm vị tự nhiên, sạch hậu vị, êm dạ dày.`,
        metrics: [
          { label: 'Thương hiệu quán', value: safeCafe, accent: 'gold' },
          { label: 'Dòng hạt chủ lực', value: safeLot.slice(0, 24), accent: 'emerald' },
          { label: 'Khu vực', value: safeCity, accent: 'amber' },
        ],
        targetUrl: `${origin}/bao-gia-si`,
        voucherCode: 'ROARPARTNER',
        voucherSubtitle: 'Chứng nhận nguồn hạt rang mộc minh bạch từ ROAR COFFEE®',
        ctaLine: 'Quét QR kiểm chứng nguồn hạt rang mộc Tây Nguyên!',
        fileSlug: `roar-verified-cafe-${safeCafe.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}`,
      });
      showToast(
        t(
          'Đã tải Huy Hiệu Quán Sạch 9:16! In đặt quầy bar hoặc đăng Fanpage ngay nhé.',
          'Verified Pure-Roast Café Poster downloaded! Ready for counter print or Facebook.'
        )
      );
    } catch {
      showToast(t('Không thể xuất ảnh huy hiệu lúc này.', 'Unable to export badge right now.'));
    } finally {
      setExporting(false);
    }
  };

  const handleCopyCaption = async () => {
    const caption = [
      `✅ ${safeCafe.toUpperCase()} CAM KẾT PHỤC VỤ 100% CÀ PHÊ RANG MỘC NGUYÊN CHẤT!`,
      `📍 Khu vực: ${safeCity}`,
      `☕ Dòng hạt sử dụng: ${safeLot} (đối tác cung ứng trực tiếp từ xưởng rang ROAR COFFEE®)`,
      ``,
      `• 0% đậu nành, bắp cháy, bơ công nghiệp hay hương liệu tổng hợp`,
      `• Rang mẻ mới hàng tuần giữ lớp crema dày & hậu ngọt sạch tự nhiên`,
      `• Ghé ${safeCafe} thưởng thức ly cà phê sạch đúng gu hôm nay nhé!`,
      `#CaPheRangMoc #CaPheSach #ROARCOFFEE #VerifiedCafe`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(caption);
      setCopiedCaption(true);
      showToast(t('Đã sao chép Caption đăng Fanpage / TikTok cho quán!', 'Copied social caption for your café page!'));
      window.setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      showToast(t('Không thể sao chép tự động lúc này.', 'Could not copy automatically.'));
    }
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* Left Controls */}
      <div className="lg:col-span-7 p-6 sm:p-8 space-y-4 border-b lg:border-b-0 lg:border-r border-[#202020]/10 dark:border-white/10">
        <div className="space-y-1">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5" />
            <span>{t('HUY HIỆU XÁC THỰC QUÁN SẠCH · B2B SOCIAL PROOF', 'VERIFIED PURE-ROAST CAFÉ BADGE')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Tạo Poster "Quán Dùng 100% Cà Phê Rang Mộc" Đặt Quầy & Đăng Fanpage', 'Generate Your "100% Pure-Roast Verified" Counter Poster & Social Badge')}
          </h2>
          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Tăng niềm tin khách uống ngay tại quầy bar & Fanpage quán bằng chứng nhận nguồn hạt rang mộc minh bạch từ ROAR COFFEE®.',
              'Build instant guest trust at your espresso bar and social channels with a branded ROAR pure-roast authenticity poster.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold opacity-75 mb-1">{t('Tên Quán / Thương hiệu của bạn', 'Your Café Name')}</label>
            <input
              type="text"
              value={cafeName}
              onChange={(e) => setCafeName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">{t('Quận / Tỉnh thành', 'District / City')}</label>
            <input
              type="text"
              value={cityName}
              onChange={(e) => setCityName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
            />
          </div>
        </div>

        <div className="text-xs">
          <label className="block font-semibold opacity-75 mb-1">{t('Dòng hạt đang phục vụ tại quán', 'Signature Bean Blend Served')}</label>
          <input
            type="text"
            value={signatureLot}
            onChange={(e) => setSignatureLot(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPoster}
            className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5 text-[#E6CB8A]" />
            <span>
              {exporting
                ? t('Đang xuất Poster 9:16...', 'Rendering Poster...')
                : t('Tải Poster Huy Hiệu Quán Sạch (9:16)', 'Download Verified Badge Poster (9:16)')}
            </span>
          </button>
          <button
            type="button"
            onClick={handleCopyCaption}
            className="px-4 py-2.5 rounded-xl border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/6 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedCaption ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCaption ? t('Đã chép Caption!', 'Caption Copied!') : t('Chép Caption đăng Fanpage', 'Copy Social Caption')}</span>
          </button>
        </div>
      </div>

      {/* Right Live Luxury Counter Seal Preview */}
      <div className="lg:col-span-5 bg-gradient-to-br from-[#071A12] via-[#003D25] to-[#112A1F] text-[#F8F5EF] p-6 sm:p-8 flex flex-col justify-between gap-5">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.16em] text-[#E6CB8A]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            <span>VERIFIED PURE ROAST</span>
          </span>
          <span>ROAR® HORECA</span>
        </div>

        <div className="rounded-xl border-2 border-[#C6A667]/60 bg-black/25 p-5 text-center space-y-2.5">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#C6A667]/15 border border-[#C6A667] flex items-center justify-center">
            <Store className="w-6 h-6 text-[#E6CB8A]" />
          </div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E6CB8A]">
            {t('QUÁN ĐỐI TÁC CÀ PHÊ SẠCH CHÍNH THỨC', 'OFFICIAL PURE-ROAST PARTNER CAFÉ')}
          </p>
          <h3 className="font-serif text-xl sm:text-2xl font-bold text-white">{safeCafe}</h3>
          <p className="text-xs text-[#F8F5EF]/80">{safeCity}</p>
          <div className="pt-2 border-t border-white/15 text-[11px] font-medium text-emerald-200">
            {t('Phục vụ 100% Hạt Rang Mộc:', 'Serving 100% Pure Roast:')} <strong className="text-white">{safeLot}</strong>
          </div>
        </div>

        <p className="text-[11px] text-[#F8F5EF]/70 text-center">
          {t('Không độn đậu nành · Không bơ công nghiệp · Rang mới theo mẻ hàng tuần', 'Zero soy fillers · Zero margarine · Small-batch fresh roast weekly')}
        </p>
      </div>
    </section>
  );
};

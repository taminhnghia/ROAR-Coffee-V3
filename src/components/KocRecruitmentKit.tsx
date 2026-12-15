import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Calculator,
  Check,
  Clapperboard,
  Copy,
  Download,
  QrCode,
  Share2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface KocScriptItem {
  id: string;
  tagVi: string;
  tagEn: string;
  titleVi: string;
  titleEn: string;
  hookVi: string;
  bodyVi: string;
  ctaVi: string;
  hookEn: string;
  bodyEn: string;
  ctaEn: string;
}

const VIRAL_KOC_SCRIPTS: KocScriptItem[] = [
  {
    id: 'purity-test',
    tagVi: 'TikTok / Reels 15s · Dễ lên xu hướng',
    tagEn: '15s TikTok / Reels · Viral Hook',
    titleVi: 'Thử nghiệm 10 giây phân biệt cà phê sạch & độn bắp',
    titleEn: '10-Second Pure Roast vs Filler Test',
    hookVi: '“Đừng uống cà phê mỗi sáng nếu bạn chưa thử thả 1 muỗng bột vào ly nước lạnh này!”',
    bodyVi:
      'Quay cận cảnh rắc 1 thìa cà phê rang mộc ROAR lên mặt ly nước lọc: bột tơi nhẹ nổi đều, nhả màu nâu cánh gián cực chậm — khác hẳn loại độn đậu nành chìm nhanh đen kịt.',
    ctaVi:
      'Gắn link gian hàng Đại Sứ của bạn + câu: “Mình để link túi rang mộc hái chín & công cụ soi nhãn miễn phí ở bio, nhập mã ROARWELCOME10 giảm thêm 10% nhé!”',
    hookEn: '“Never drink your morning coffee before trying this 10-second cold water test!”',
    bodyEn:
      'Film a spoon of ROAR pure-roasted grounds floating on cold water and slowly blooming amber-brown — proving zero soy or caramel fillers.',
    ctaEn: 'Drop your Ambassador link in bio with code ROARWELCOME10 for 10% off.',
  },
  {
    id: 'save-13m',
    tagVi: 'Văn phòng / Gen Z · Chốt đơn mạnh',
    tagEn: 'Office / Lifestyle · High Conversion',
    titleVi: 'Tính thử 1 năm tiền uống cà phê quán = 1 chuyến Đà Lạt',
    titleEn: '1 Year of Café Spend = A Full Vacation',
    hookVi: '“Hôm nay mình bấm thử máy tính xem 1 năm tốn bao nhiêu tiền uống cà phê quán… nhìn số mà đứng hình luôn!”',
    bodyVi:
      'Quay màn hình công cụ roarcoffee.vn/so-sanh-chi-phi-1-ly: 1 ly 45K/ngày = hơn 16 triệu/năm. Chuyển sang tự pha phin/phin giấy ROAR chỉ 8K/ly, dư ngay 13 triệu!',
    ctaVi:
      '“Link máy tính & combo rang mộc tiết kiệm 22% mình ghim ngay dưới bình luận nhé!”',
    hookEn: '“I calculated my yearly café spend and immediately switched to home-brewing…”',
    bodyEn:
      'Screen-record roarcoffee.vn/so-sanh-chi-phi-1-ly showing 13M+ VND/year saved by switching to 8,000 VND pure-roasted ROAR cups.',
    ctaEn: 'Pin your Ambassador Mini-Shop link right in the top comment.',
  },
  {
    id: 'drip-90s',
    tagVi: 'Bàn làm việc / Du lịch · 90 Giây',
    tagEn: 'Desk / Travel · 90-Second Brew',
    titleVi: 'Pha cà phê rang mộc 90 giây tại bàn không cần rửa phin',
    titleEn: '90-Second Real Coffee at Your Desk',
    hookVi: '“Ai nói dân văn phòng bận rộn là phải uống cà phê hòa tan đầy đường?”',
    bodyVi:
      'Xé gói Cà phê Phin Giấy ROAR, gác tai giấy lên ly, rót nước nóng 92°C nghe tiếng cà phê nở thơm lừng — 100% bột rang xay thật, pha xong nhấc bỏ gọn gàng.',
    ctaVi:
      '“Mình săn hộp 10 phin & túi 30 phin ngay tại link Đại Sứ ROAR, đặt chung đồng nghiệp Freeship luôn!”',
    hookEn: '“Busy office mornings don’t mean settling for sugary instant coffee.”',
    bodyEn:
      'Tear open a ROAR Drip Bag, hook onto a mug, pour 92°C water — 100% real ground coffee ready in 90 seconds with zero cleanup.',
    ctaEn: 'Share your Ambassador link for 10-pack boxes and 30-pack office pouches.',
  },
  {
    id: 'eatclean-2kcal',
    tagVi: 'Gym / Eat-Clean / Keto · Niche Tỷ Lệ Mua Cao',
    tagEn: 'Fitness / Eat-Clean · High Intent',
    titleVi: 'Giảm 150 Kcal mỗi sáng chỉ bằng 1 thay đổi nhỏ',
    titleEn: 'Cut 150 Kcal Every Morning Effortlessly',
    hookVi: '“Nhiều bạn ăn kiêng cả tuần không giảm cân vì quên mất 1 ly cà phê sữa đá buổi sáng đã gần 160 calo!”',
    bodyVi:
      'Chuyển sang cà phê đen rang mộc ROAR không tẩm bơ (chỉ 2 kcal, 0g đường), uống trước buổi tập 30 phút cực tỉnh táo, không cồn ruột.',
    ctaVi:
      '“Bấm link bio tính calo ly bạn đang uống + đặt túi rang mộc chuẩn Eat-Clean giảm 10% nha!”',
    hookEn: '“One daily iced milk coffee quietly adds 160 kcal and 20g sugar to your cut.”',
    bodyEn:
      'Switch to 100% butter-free ROAR black coffee (only 2 kcal, 0g sugar) 30 minutes pre-workout for clean energy.',
    ctaEn: 'Link your Ambassador storefront + ROAR Calorie Calculator in bio.',
  },
];

interface KocRecruitmentKitProps {
  initialHandle?: string;
}

export const KocRecruitmentKit: React.FC<KocRecruitmentKitProps> = ({ initialHandle = '' }) => {
  const { lang, t } = useI18n();
  const { showToast } = useStore();

  // Commission Simulator State
  const [combosPerMonth, setCombosPerMonth] = useState(25);
  const [b2bCafesReferred, setB2bCafesReferred] = useState(1);

  // Instant KOC Link + QR State
  const [quickHandle, setQuickHandle] = useState(() =>
    (initialHandle || 'KOCROAR').replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase()
  );
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (initialHandle && initialHandle.trim()) {
      setQuickHandle(initialHandle.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase());
    }
  }, [initialHandle]);

  const cleanHandle = useMemo(() => {
    const cleaned = quickHandle.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase();
    return cleaned.length >= 2 ? cleaned : 'ROAROFFICIAL';
  }, [quickHandle]);

  const kocReferralUrl = `https://roarcoffee.vn/dai-su/${cleanHandle}?utm_source=koc_share&ref=${cleanHandle}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(kocReferralUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#003D25', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [kocReferralUrl]);

  // Income math: Avg Retail Combo 420,000 VND × 8% = 33,600 VND/combo; Avg B2B Café 18kg/mo × 240,000 × 5% = 216,000 VND/café/mo
  const retailCommissionMonthly = Math.round(combosPerMonth * 420000 * 0.08);
  const b2bCommissionMonthly = Math.round(b2bCafesReferred * 18 * 240000 * 0.05);
  const totalMonthlyVnd = retailCommissionMonthly + b2bCommissionMonthly;
  const totalYearlyVnd = totalMonthlyVnd * 12;

  const formatVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}₫`;

  const copyWithFeedback = async (id: string, text: string, toastMsg: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedId(id);
      showToast(toastMsg);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      showToast(text);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `ROAR-KOC-QR-${cleanHandle}.png`;
    a.click();
    showToast(t('Đã tải mã QR Đại Sứ cá nhân!', 'Downloaded your personal Ambassador QR!'));
  };

  const handleShareKocLink = async () => {
    const text =
      lang === 'vi'
        ? `Ghé gian hàng cà phê rang mộc 100% ROAR COFFEE® mình tuyển chọn & nhận mã giảm 10% (ROARWELCOME10):`
        : `Explore my curated 100% pure-roasted ROAR COFFEE® picks & grab 10% off (ROARWELCOME10):`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: `ROAR COFFEE® · @${cleanHandle}`, text, url: kocReferralUrl });
        return;
      }
      await copyWithFeedback(
        'share-link',
        `${text} ${kocReferralUrl}`,
        t('Đã sao chép lời mời & link Đại Sứ!', 'Copied invite & Ambassador link!')
      );
    } catch {
      // cancelled
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Zero-Capital Commission Simulator + Instant 10s QR/Link Creator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Commission Calculator */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-1.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5" />
              <span>{t('TUYỂN KOC / CTV KHÔNG CẦN VỐN · KHÔNG ÔM HÀNG', 'ZERO-CAPITAL KOC & AFFILIATE EARNINGS SIMULATOR')}</span>
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Tính Thu Nhập Thụ Động Hàng Tháng Cùng ROAR COFFEE®', 'Estimate Your Monthly Coffee Affiliate Income')}
            </h2>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
              {t(
                'Cà phê là sản phẩm tiêu dùng lặp lại mỗi tháng: giới thiệu 1 lần, nhận 8% hoa hồng đơn lẻ & 5% tái đơn khi khách sỉ/văn phòng mua lại định kỳ.',
                'Coffee is a monthly repeat habit: earn 8% on retail combos plus 5% recurring commission when referred offices or cafés restock.'
              )}
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Số đơn Combo bán lẻ giới thiệu / tháng (~420K/đơn)', 'Retail Combos Referred / Month (~420K avg)')}
                </span>
                <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {combosPerMonth} {t('đơn/tháng', 'orders/mo')}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={200}
                step={5}
                value={combosPerMonth}
                onChange={(e) => setCombosPerMonth(Number(e.target.value))}
                className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Số Quán Café / Pantry Văn Phòng nhập sỉ tái đơn', 'Recurring Café / Office Pantry Accounts')}
                </span>
                <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {b2bCafesReferred} {t('đối tác', 'accounts')}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={15}
                step={1}
                value={b2bCafesReferred}
                onChange={(e) => setB2bCafesReferred(Number(e.target.value))}
                className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#003D25] text-[#F8F5EF] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 border border-[#C6A667]/35">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#F3D79B] flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{t('Thu nhập dự kiến / tháng', 'Est. Monthly Commission')}</span>
              </p>
              <p className="mt-1 text-2xl sm:text-3xl font-serif font-bold text-white tabular-nums">
                {formatVnd(totalMonthlyVnd)}
              </p>
              <p className="text-[11px] text-emerald-200/80 font-mono mt-0.5 tabular-nums">
                {t(`Lẻ: ${formatVnd(retailCommissionMonthly)} · Sỉ: ${formatVnd(b2bCommissionMonthly)}`, `Retail: ${formatVnd(retailCommissionMonthly)} · B2B: ${formatVnd(b2bCommissionMonthly)}`)}
              </p>
            </div>
            <div className="sm:border-l sm:border-white/15 sm:pl-4 flex flex-col justify-center">
              <p className="text-[10px] font-mono uppercase tracking-widest text-white/65">
                {t('Tích lũy 12 tháng (vốn 0₫)', '12-Month Cumulative (0₫ Capital)')}
              </p>
              <p className="mt-1 text-xl sm:text-2xl font-mono font-bold text-[#F3D79B] tabular-nums">
                {formatVnd(totalYearlyVnd)}
              </p>
              <p className="text-[11px] text-white/70">
                {t('Rút tự động về Ví ROAR hoặc chuyển khoản', 'Auto-credited to ROAR Wallet or bank payout')}
              </p>
            </div>
          </div>
        </div>

        {/* Right: 10-Second Instant KOC Link + QR Generator */}
        <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#003D25] via-[#072619] to-[#0E1813] text-[#F8F5EF] border border-[#C6A667]/40 p-5 sm:p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#F3D79B] flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              <span>{t('TẠO LINK & QR CTV TRONG 10 GIÂY', '10-SECOND KOC LINK & QR')}</span>
            </p>
            <h3 className="text-lg font-bold text-white">
              {t('Tạo Mã Giới Thiệu Cá Nhân Ngay', 'Generate Your Personal Tracking QR')}
            </h3>
          </div>

          <div className="space-y-1.5 text-xs">
            <label className="text-white/75 font-semibold block">
              {t('Nhập mã / biệt danh KOC của bạn (không dấu)', 'Choose your KOC handle')}
            </label>
            <div className="flex items-center rounded-xl bg-black/35 border border-white/20 overflow-hidden">
              <span className="px-3 py-2 text-[11px] font-mono text-[#F3D79B] bg-white/5 border-r border-white/15 shrink-0">
                roarcoffee.vn/dai-su/
              </span>
              <input
                type="text"
                value={quickHandle}
                onChange={(e) => setQuickHandle(e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 20))}
                placeholder="TENBAN"
                className="w-full px-3 py-2 bg-transparent text-white font-mono font-bold text-xs outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 bg-white/8 border border-white/15 rounded-xl p-3.5">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR ${cleanHandle}`}
                className="w-24 h-24 rounded-lg bg-white p-1 shrink-0"
              />
            )}
            <div className="min-w-0 space-y-1.5">
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#F3D79B]">
                @{cleanHandle} · -10% ROARWELCOME10
              </p>
              <p className="text-[11px] text-white/80 leading-relaxed">
                {t(
                  'Dán QR vào góc video TikTok, Story hoặc gửi nhóm Zalo văn phòng — hệ thống tự lưu cookie hoa hồng 30 ngày.',
                  'Overlay this QR on TikTok videos or send to group chats — 30-day attribution cookie included.'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() =>
                copyWithFeedback(
                  'koc-url',
                  kocReferralUrl,
                  t(`Đã sao chép link KOC @${cleanHandle}!`, `Copied KOC link @${cleanHandle}!`)
                )
              }
              className="py-2.5 px-2 rounded-xl bg-[#C6A667] hover:bg-[#d8ba7c] text-[#111111] font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              {copiedId === 'koc-url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedId === 'koc-url' ? t('Đã chép', 'Copied') : t('Chép Link', 'Copy')}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadQr}
              className="py-2.5 px-2 rounded-xl bg-white/12 hover:bg-white/20 text-white font-semibold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#F3D79B]" />
              <span>{t('Tải QR', 'Save QR')}</span>
            </button>
            <button
              type="button"
              onClick={handleShareKocLink}
              className="py-2.5 px-2 rounded-xl border border-white/25 hover:bg-white/10 text-white font-semibold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t('Gửi ngay', 'Share')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Ready-to-Film 15-Second TikTok / Reels / Zalo Scripts Kit */}
      <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
              <Clapperboard className="w-3.5 h-3.5" />
              <span>{t('KHO KỊCH BẢN QUAY VIDEO 15 GIÂY DỄ LÊN XU HƯỚNG', 'READY-TO-FILM 15S VIRAL VIDEO SCRIPTS')}</span>
            </p>
            <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
              {t('Copy Kịch Bản Quay TikTok / Reels / Đăng Zalo Dùng Ngay', 'Copy-Paste TikTok, Reels & Zalo Scripts')}
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            {t('4 kịch bản tỷ lệ chuyển đổi cao', '4 high-converting templates')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {VIRAL_KOC_SCRIPTS.map((sc) => {
            const fullCopy =
              lang === 'vi'
                ? `[Kịch bản ROAR 15s: ${sc.titleVi}]\n• Câu mở đầu (0-3s): ${sc.hookVi}\n• Cảnh quay (3-12s): ${sc.bodyVi}\n• Kêu gọi (12-15s): ${sc.ctaVi}\n• Link của mình: ${kocReferralUrl}`
                : `[15s ROAR Script: ${sc.titleEn}]\n• Hook (0-3s): ${sc.hookEn}\n• Visual (3-12s): ${sc.bodyEn}\n• CTA (12-15s): ${sc.ctaEn}\n• My Link: ${kocReferralUrl}`;

            return (
              <article
                key={sc.id}
                className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <p className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                    {lang === 'vi' ? sc.tagVi : sc.tagEn}
                  </p>
                  <h4 className="text-sm font-bold text-[#202020] dark:text-white">
                    {lang === 'vi' ? sc.titleVi : sc.titleEn}
                  </h4>
                  <p className="text-xs font-semibold text-[#003D25] dark:text-[#F3D79B]">
                    {lang === 'vi' ? sc.hookVi : sc.hookEn}
                  </p>
                  <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                    {lang === 'vi' ? sc.bodyVi : sc.bodyEn}
                  </p>
                </div>

                <div className="pt-2 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                    {t('Đã tự gắn link @', 'Auto-tagged @')}
                    {cleanHandle}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyWithFeedback(
                        sc.id,
                        fullCopy,
                        t('Đã copy trọn kịch bản + gắn sẵn link KOC của bạn!', 'Copied script with your KOC link!')
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedId === sc.id ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === sc.id ? t('Đã copy', 'Copied') : t('Copy kịch bản', 'Copy Script')}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};

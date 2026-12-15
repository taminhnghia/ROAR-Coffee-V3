import React, { useState } from 'react';
import { Check, Coffee, Copy, Download, Gift, Sparkles, Sun } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { exportViralStoryCardPng } from '../lib/viralResultCardExporter';

const MORNING_WISH_PRESETS = [
  {
    id: 'monday_boost',
    labelVi: 'Tiếp năng lượng Thứ Hai',
    labelEn: 'Monday Energy Boost',
    vi: 'Chúc {to} một tuần mới tỉnh táo, deadline trôi mượt và mọi kèo đều chốt gọn như ly Phin rang mộc sáng nay!',
    en: 'Wishing {to} a sharp week ahead — smooth deadlines and clean energy like a fresh Highland morning roast!',
  },
  {
    id: 'eat_clean',
    labelVi: 'Gu Eat-Clean 2 Kcal',
    labelEn: 'Eat-Clean 2 Kcal Vibe',
    vi: 'Gửi {to} ly cà phê rang mộc 2 kcal — tỉnh táo 5 tiếng không đường không bơ, giữ dáng vẫn đẹp rạng rỡ cả ngày!',
    en: 'Sending {to} a 2-kcal pure-roasted coffee boost — 5 hours of clean focus with zero sugar or butter!',
  },
  {
    id: 'thank_you',
    labelVi: 'Cảm ơn đồng nghiệp',
    labelEn: 'Teammate Thank-You',
    vi: 'Cảm ơn {to} đã hỗ trợ hết mình tuần qua! Tặng bạn mã cà phê sạch ROAR làm quen để mỗi sáng đều thật chill.',
    en: 'Thank you {to} for being an awesome teammate! Enjoy this pure-roast welcome gift for your morning ritual.',
  },
  {
    id: 'love_care',
    labelVi: 'Quan tâm nhẹ nhàng',
    labelEn: 'Warm Morning Care',
    vi: 'Đừng uống cà phê tẩm cồn ruột nữa nhé {to} ơi! Uống 100% rang mộc nguyên chất cho khỏe dạ dày và thật nhiều năng lượng.',
    en: 'Skip harsh adulterated coffee today, {to}! Here is 100% pure-roasted goodness for a gentle, energized morning.',
  },
];

export const MorningCoffeeCardStudio: React.FC = () => {
  const { lang, t } = useI18n();
  const { showToast } = useStore();
  const initialQuery = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const [senderName, setSenderName] = useState(() => initialQuery?.get('from')?.trim() || 'Minh Anh');
  const [recipientName, setRecipientName] = useState(() => initialQuery?.get('to')?.trim() || 'Hải Đăng');
  const [presetId, setPresetId] = useState(() => {
    const requested = initialQuery?.get('preset')?.trim();
    return MORNING_WISH_PRESETS.some((p) => p.id === requested) ? requested! : MORNING_WISH_PRESETS[0].id;
  });
  const [customWish, setCustomWish] = useState('');
  const [copiedZalo, setCopiedZalo] = useState(false);
  const [exporting, setExporting] = useState(false);

  const activePreset = MORNING_WISH_PRESETS.find((p) => p.id === presetId) || MORNING_WISH_PRESETS[0];
  const resolvedRecipient = recipientName.trim() || t('bạn thân', 'friend');
  const resolvedSender = senderName.trim() || 'ROAR Friend';
  const finalWish = (
    customWish.trim() ||
    (lang === 'vi' ? activePreset.vi : activePreset.en)
  ).replace(/\{to\}/g, resolvedRecipient);

  const shareOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
  const claimUrl = `${shareOrigin}/mua-ngay?voucher=ROARWELCOME10&from=${encodeURIComponent(resolvedSender)}`;

  const handleCopyZaloMessage = async () => {
    const text = [
      `☀️ CHÚC BUỔI SÁNG TỐT LÀNH GỬI ${resolvedRecipient.toUpperCase()}!`,
      `"${finalWish}"`,
      `— Gửi từ ${resolvedSender} ☕`,
      ``,
      `🎁 Tặng riêng bạn mã làm quen cà phê rang mộc sạch ROAR COFFEE®:`,
      `• Mã giảm 10%: ROARWELCOME10 (100% rang mộc, không tẩm bơ đậu nành)`,
      `👉 Mở quà ngay: ${claimUrl}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedZalo(true);
      showToast(
        t(
          'Đã sao chép Thiệp & Mã quà 10% — dán gửi Zalo / Messenger cho bạn bè ngay!',
          'Morning card & 10% gift code copied — paste into Zalo or Messenger!'
        )
      );
      window.setTimeout(() => setCopiedZalo(false), 2200);
    } catch {
      showToast(t('Không thể sao chép tự động lúc này.', 'Could not copy automatically.'));
    }
  };

  const handleExportCard916 = async () => {
    setExporting(true);
    try {
      await exportViralStoryCardPng({
        kicker: `THIỆP SÁNG TỐT LÀNH · TỪ ${resolvedSender.toUpperCase()}`,
        title: `Gửi ${resolvedRecipient}: Một Sáng Tỉnh Táo Sạch Gu`,
        heroValue: '-10%',
        heroUnit: 'TẶNG MÃ CÀ PHÊ RANG MỘC SẠCH',
        verdictBadge: '100% RANG MỘC TÂY NGUYÊN · KHÔNG TẨM BƠ',
        verdictTone: 'emerald',
        verdictSummary: finalWish,
        metrics: [
          { label: 'Người nhận', value: resolvedRecipient, accent: 'gold' },
          { label: 'Người gửi', value: resolvedSender, accent: 'emerald' },
          { label: 'Quà làm quen', value: 'ROARWELCOME10', accent: 'amber' },
        ],
        targetUrl: claimUrl,
        voucherCode: 'ROARWELCOME10',
        voucherSubtitle: 'Quét QR nhận ngay ưu đãi -10% cà phê rang mộc ROAR',
        ctaLine: 'Chúc bạn ngày mới thật nhiều năng lượng sạch!',
        fileSlug: `roar-thiep-sang-${resolvedRecipient.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}`,
      });
      showToast(
        t(
          'Đã tải Thiệp Sáng 9:16! Gửi qua Zalo hoặc đăng Story tag bạn bè ngay nhé.',
          '9:16 Morning E-Card downloaded! Send via Zalo or post on Story.'
        )
      );
    } catch {
      showToast(t('Không thể xuất ảnh thiệp lúc này.', 'Unable to export card right now.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* Left Editor */}
      <div className="lg:col-span-7 p-5 sm:p-7 space-y-4 border-b lg:border-b-0 lg:border-r border-[#202020]/10 dark:border-white/10">
        <div className="space-y-1">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5" />
            <span>{t('THIỆP CHÚC SÁNG 0₫ · LAN TỎA CÀ PHÊ SẠCH', 'FREE 9:16 MORNING COFFEE E-CARD')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Tạo Thiệp Chúc Buổi Sáng Kèm Mã Quà -10% Gửi Zalo', 'Send a Morning Coffee Wish + 10% Pure-Roast Gift')}
          </h2>
          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Miễn phí 100% · Không cần đăng nhập. Gửi tặng đồng nghiệp, bạn thân hoặc người thương 1 lời chúc sáng ấm áp kèm mã làm quen cà phê rang mộc sạch.',
              '100% free · No sign-in required. Craft a warm morning greeting card stamped with a 10% pure-roast welcome code.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold opacity-75 mb-1">{t('Tên người nhận', 'Recipient Name')}</label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder={t('VD: Hải Đăng, Team Design...', 'e.g. Alex, Design Team...')}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">{t('Tên người gửi (Bạn)', 'Your Name')}</label>
            <input
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={t('VD: Minh Anh', 'e.g. Jamie')}
              className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold opacity-75">{t('Chọn nhanh mẫu lời chúc:', 'Quick wish templates:')}</p>
          <div className="flex flex-wrap gap-1.5">
            {MORNING_WISH_PRESETS.map((p) => {
              const active = presetId === p.id && !customWish.trim();
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPresetId(p.id);
                    setCustomWish('');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]'
                  }`}
                >
                  {lang === 'vi' ? p.labelVi : p.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        <div className="text-xs">
          <label className="block font-semibold opacity-75 mb-1">
            {t('Hoặc tự viết lời chúc riêng (tùy chọn)', 'Or write your own custom note (optional)')}
          </label>
          <textarea
            rows={2}
            value={customWish}
            onChange={(e) => setCustomWish(e.target.value)}
            placeholder={t('Nhập lời nhắn riêng của bạn...', 'Write your personal note...')}
            className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 resize-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportCard916}
            className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5 text-[#E6CB8A]" />
            <span>
              {exporting ? t('Đang xuất ảnh 9:16...', 'Rendering 9:16...') : t('Tải Ảnh Thiệp 9:16', 'Download 9:16 Card')}
            </span>
          </button>
          <button
            type="button"
            onClick={handleCopyZaloMessage}
            className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedZalo ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>
              {copiedZalo
                ? t('Đã chép gửi Zalo!', 'Copied for Zalo!')
                : t('Chép Lời Chúc & Mã -10% Gửi Zalo', 'Copy Zalo Wish + 10% Gift')}
            </span>
          </button>
        </div>
      </div>

      {/* Right Live Preview Card */}
      <div className="lg:col-span-5 bg-gradient-to-br from-[#003D25] via-[#004E2C] to-[#0B1E16] text-[#F8F5EF] p-6 sm:p-7 flex flex-col justify-between gap-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[#E6CB8A]">
            <span className="inline-flex items-center gap-1.5">
              <Coffee className="w-3.5 h-3.5" />
              <span>ROAR MORNING E-CARD</span>
            </span>
            <span>0₫ GIFT</span>
          </div>

          <div className="rounded-xl bg-black/25 border border-[#C6A667]/40 p-4 space-y-3">
            <p className="text-xs font-semibold text-[#E6CB8A]">
              {t(`Thân gửi ${resolvedRecipient},`, `Dear ${resolvedRecipient},`)}
            </p>
            <p className="font-serif text-base sm:text-lg text-white leading-relaxed italic">
              “{finalWish}”
            </p>
            <p className="text-xs text-[#F8F5EF]/75 text-right font-medium">
              — {resolvedSender} ☕
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-[#C6A667]/15 border border-[#C6A667]/45 p-3.5 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#E6CB8A] inline-flex items-center gap-1">
              <Gift className="w-3 h-3" />
              <span>{t('QUÀ LÀM QUEN KÈM THIỆP', 'INCLUDED WELCOME GIFT')}</span>
            </p>
            <p className="font-mono text-sm font-extrabold text-white">ROARWELCOME10 · -10%</p>
            <p className="text-[11px] text-[#F8F5EF]/75">
              {t('100% Cà phê rang mộc · Không tẩm bơ đậu nành', '100% Pure Roast · Zero Additives')}
            </p>
          </div>
          <Sparkles className="w-6 h-6 text-[#C6A667] shrink-0" />
        </div>
      </div>
    </section>
  );
};

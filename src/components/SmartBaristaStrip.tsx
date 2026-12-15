import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Coffee, Copy, Gift, Moon, RefreshCw, Send, Sparkles, Sun, Sunrise, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { createWaxSealGiftCard, loadLocalPassport } from '../lib/growthCloudService';

interface SmartBaristaStripProps {
  products: Product[];
  onQuickCategory?: (cat: string) => void;
}

export const SmartBaristaStrip: React.FC<SmartBaristaStripProps> = ({ products, onQuickCategory }) => {
  const { lang, t, localePath } = useI18n();
  const { user, addToCart, setCartOpen, setPendingVoucherCode, showToast } = useStore();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [recipientName, setRecipientName] = useState('');
  const [giftNote, setGiftNote] = useState(
    t(
      'Mời bạn 1 ly cà phê ROAR COFFEE thật tỉnh táo & nhiều năng lượng nhé!',
      'Treating you to a fresh cup of ROAR COFFEE — enjoy every bold sip!'
    )
  );
  const [selectedSlug, setSelectedSlug] = useState('robusta-house-blend');
  const [creating, setCreating] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);

  // Time-of-day intelligent recommendation
  const timeSlot = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 11) {
      return {
        icon: <Sunrise className="w-4 h-4 text-amber-500 shrink-0" />,
        labelVi: 'Sáng Tỉnh Táo (5h–11h)',
        labelEn: 'Morning Focus (5–11 AM)',
        tipVi: 'Gợi ý: Phin Đậm Robusta / ROAR Espresso đánh thức bản lĩnh.',
        tipEn: 'Barista Pick: Bold Phin Robusta or ROAR Espresso.',
        cat: 'roasted',
        slugs: ['robusta-house-blend', 'roar-espresso', 'signature-reserve'],
      };
    }
    if (hour >= 11 && hour < 17) {
      return {
        icon: <Sun className="w-4 h-4 text-emerald-600 dark:text-[#C6A667] shrink-0" />,
        labelVi: 'Chiều Tập Trung (11h–17h)',
        labelEn: 'Afternoon Flow (11 AM–5 PM)',
        tipVi: 'Gợi ý: Phin Giấy tiện lợi tại văn phòng hoặc Arabica thanh mượt.',
        tipEn: 'Barista Pick: Office Drip Bags or smooth Highland Arabica.',
        cat: 'drip_bag',
        slugs: ['arabica-selection', 'ca-phe-phin-giay-robusta', 'roar-gold-instant'],
      };
    }
    return {
      icon: <Moon className="w-4 h-4 text-indigo-500 dark:text-[#C6A667] shrink-0" />,
      labelVi: 'Buổi Tối & Quà Tặng (17h–5h)',
      labelEn: 'Evening Chill & Gifts',
      tipVi: 'Gợi ý: Vị thanh nhẹ hậu ngọt hoặc bộ Quà Tặng & Merchandise ROAR.',
      tipEn: 'Barista Pick: Smooth Arabica or ROAR Branded Merchandise Gifts.',
      cat: 'gift_voucher',
      slugs: ['arabica-selection', 'merch-ly-su-roar', 'merch-phin-ca-phe-roar'],
    };
  }, []);

  // Smart Restock Estimator synced with Tasting Passport
  const restockAlert = useMemo(() => {
    const passport = loadLocalPassport();
    const gramsPerCup = passport.restockMethod === 'phin' ? 22 : passport.restockMethod === 'coldbrew' ? 30 : 18;
    const totalDays = Math.max(5, Math.round((passport.restockBagGrams || 500) / (gramsPerCup * Math.max(1, passport.restockCupsPerDay || 2))));
    const startMs = Date.parse(passport.restockStartDate || '');
    const elapsedDays = Number.isFinite(startMs) ? Math.max(0, Math.floor((Date.now() - startMs) / 86400000)) : 0;
    const daysLeft = Math.max(0, totalDays - elapsedDays);
    const targetProduct =
      products.find((p) => p.slug === passport.restockProductSlug) ||
      products.find((p) => p.category === 'roasted');
    return {
      daysLeft,
      totalDays,
      targetProduct,
      isLow: daysLeft <= 7,
    };
  }, [products]);

  const featuredPick = useMemo(() => {
    for (const slug of timeSlot.slugs) {
      const found = products.find((p) => p.slug === slug);
      if (found) return found;
    }
    return products.find((p) => p.category === 'roasted') || null;
  }, [products, timeSlot.slugs]);

  const giftOptions = useMemo(() => {
    return products
      .filter((p) => ['roasted', 'roasted_beans', 'drip_bag', 'gift_voucher'].includes(String(p.category)))
      .slice(0, 8);
  }, [products]);

  const handleQuickReorder = () => {
    const prod = restockAlert.targetProduct;
    if (!prod) return;
    const v = prod.variants?.[0];
    addToCart({
      productId: prod.id,
      slug: prod.slug,
      sku: v?.sku || prod.sku,
      nameVi: prod.name_vi,
      nameEn: prod.name_en,
      variantLabel: v?.label || '250g',
      unitPriceVnd: v?.priceVnd || prod.price_vnd,
      unitPriceUsd: v?.priceUsd || prod.price_usd,
      quantity: 1,
      imageKey: v?.imageKey || prod.image_key,
    });
    setPendingVoucherCode('ROARWELCOME10');
    setCartOpen(true);
    showToast(t('Đã nạp đúng gu quen thuộc + gắn mã ưu đãi vào giỏ!', 'Reordered your favorite roast + applied discount!'));
  };

  const handleCreateCoffeeInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const prod = products.find((p) => p.slug === selectedSlug);
      const res = await createWaxSealGiftCard({
        senderName: senderName.trim() || user?.fullName || t('Người bạn ROAR', 'ROAR Friend'),
        recipientName: recipientName.trim() || t('Bạn thân mến', 'Dear Friend'),
        message: giftNote.trim(),
        cardTheme: 'gold',
        voucherCode: 'ROARWELCOME10',
        giftSummaryVi: prod ? `Mời bạn thưởng thức ${prod.name_vi}` : 'Mời bạn 1 ly cà phê ROAR COFFEE',
        giftSummaryEn: prod ? `Treating you to ${prod.name_en}` : 'A cup of ROAR COFFEE for you',
        productSlugs: prod ? [prod.slug] : ['robusta-house-blend'],
      });
      const fullUrl = `${window.location.origin}${localePath(res.sharePath)}`;
      setShareUrl(fullUrl);
      navigator.clipboard?.writeText(fullUrl).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      showToast(t('Đã tạo & sao chép link Thiệp Sáp Vàng mời cà phê!', 'Wax-Seal coffee invite link created & copied!'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 px-3 py-2.5 sm:px-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2 text-xs overflow-hidden">
        {/* Time-of-Day Smart Barista Pick */}
        <div className="flex items-start sm:items-center gap-2 min-w-0 md:flex-1">
          <div className="mt-0.5 sm:mt-0 shrink-0">{timeSlot.icon}</div>
          <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-2 gap-y-0.5">
            <span className="font-bold text-[#00552B] dark:text-[#C6A667] shrink-0">
              {lang === 'vi' ? timeSlot.labelVi : timeSlot.labelEn}
            </span>
            <span className="text-[#202020]/75 dark:text-[#F1EFEA]/75 text-[11px] sm:text-xs leading-snug line-clamp-1">
              {lang === 'vi' ? timeSlot.tipVi : timeSlot.tipEn}
            </span>
          </div>
        </div>

        {/* Action Strip */}
        <div className="flex flex-wrap items-center gap-1.5 md:shrink-0">
          {featuredPick && (
            <Link
              to={localePath(`/product/${featuredPick.slug}`)}
              className="px-2.5 py-1.5 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? featuredPick.name_vi : featuredPick.name_en}</span>
            </Link>
          )}

          {onQuickCategory && (
            <button
              type="button"
              onClick={() => onQuickCategory(timeSlot.cat)}
              className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-semibold cursor-pointer whitespace-nowrap"
            >
              {t('Lọc đúng khung giờ', 'Filter for Now')}
            </button>
          )}

          {restockAlert.targetProduct && (
            <button
              type="button"
              onClick={handleQuickReorder}
              title={t(`Ước tính còn ~${restockAlert.daysLeft} ngày dùng hạt`, `Est. ~${restockAlert.daysLeft} days left`)}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/12 border border-amber-500/35 text-amber-800 dark:text-amber-300 hover:bg-amber-500 hover:text-white font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {restockAlert.isLow
                  ? t(`Sắp hết hạt (${restockAlert.daysLeft}ng) · Đặt lại`, `Low Beans (${restockAlert.daysLeft}d) · Reorder`)
                  : t('Đặt lại đúng gu (-10%)', '1-Tap Reorder (-10%)')}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShareUrl('');
              setInviteOpen(true);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Gift className="w-3.5 h-3.5 text-[#C6A667]" />
            <span>{t('Mời bạn 1 ly cà phê', 'Treat a Friend')}</span>
          </button>
        </div>
      </div>

      {/* 1-Tap "Mời Bạn 1 Ly Cà Phê" Wax-Seal Gift Link Modal */}
      {inviteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[105] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInviteOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#16221C] border border-[#C6A667]/35 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#003D25] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                <h3 className="text-sm font-bold">
                  {t('Mời Bạn 1 Ly Cà Phê · Thiệp Sáp Vàng', 'Treat a Friend · Wax-Seal Coffee Link')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCoffeeInvite} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
                    {t('Tên bạn (Người gửi)', 'Your Name')}
                  </span>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder={t('VD: Minh Anh', 'e.g. Alex')}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
                    {t('Gửi tặng ai?', 'Recipient Name')}
                  </span>
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder={t('VD: Anh Tuấn', 'e.g. Sam')}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
                  {t('Chọn ly cà phê / quà tặng đính kèm', 'Pick Coffee or Gift Item')}
                </span>
                <select
                  value={selectedSlug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
                >
                  {giftOptions.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {lang === 'vi' ? p.name_vi : p.name_en}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
                  {t('Lời chúc in trên phong bì sáp vàng', 'Personal Message on Wax-Seal Card')}
                </span>
                <textarea
                  rows={2}
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
                />
              </label>

              {shareUrl ? (
                <div className="p-3 rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/12 border border-[#00552B]/25 space-y-2">
                  <p className="font-bold text-[#00552B] dark:text-[#C6A667]">
                    {t('Link Thiệp Sáp Vàng đã sẵn sàng gửi Zalo / Messenger:', 'Your Wax-Seal Gift Link is ready:')}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      className="flex-1 px-2.5 py-1.5 rounded bg-white dark:bg-[#0E1512] border border-[#202020]/15 font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(shareUrl).catch(() => {});
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? t('Đã chép', 'Copied') : t('Chép', 'Copy')}</span>
                    </button>
                  </div>
                  <Link
                    to={shareUrl.replace(window.location.origin, '')}
                    onClick={() => setInviteOpen(false)}
                    className="inline-block text-[11px] font-bold underline text-[#00552B] dark:text-[#C6A667]"
                  >
                    {t('Mở xem trước hiệu ứng phá sáp vàng →', 'Preview Wax-Seal Opening Animation →')}
                  </Link>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={creating}
                  className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{creating ? '...' : t('Tạo Link Thiệp Sáp Vàng ngay', 'Generate Wax-Seal Gift Link')}</span>
                </button>
              )}
            </form>
          </div>
        </div>
      )}
    </>
  );
};

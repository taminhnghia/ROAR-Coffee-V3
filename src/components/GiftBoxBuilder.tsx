import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, EyeOff, Gift, Plus, ShoppingBag, Sparkles, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from './MediaImage';

interface BoxOption {
  id: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  priceVnd: number;
  priceUsd: number;
}

const BOX_OPTIONS: BoxOption[] = [
  {
    id: 'forest-kraft',
    nameVi: 'Hộp Xanh Rừng ROAR & Ruy-băng Vàng',
    nameEn: 'ROAR Forest Box & Gold Ribbon',
    descVi: 'Hộp cứng ép kim logo ROAR, kèm túi giấy sang trọng',
    descEn: 'Rigid gold-foiled forest green box with gift bag',
    priceVnd: 0,
    priceUsd: 0,
  },
  {
    id: 'signature-lacquer',
    nameVi: 'Hộp Sơn Mài Đen Vàng Signature Reserve',
    nameEn: 'Signature Obsidian & Gold Gift Box',
    descVi: 'Hộp nam châm cao cấp dành tặng đối tác & sếp',
    descEn: 'Magnetic executive gift box for corporate & VIP gifting',
    priceVnd: 85000,
    priceUsd: 3.5,
  },
  {
    id: 'wood-phin-set',
    nameVi: 'Hộp Gỗ Thông + Phin Inox 304 Khắc Laser',
    nameEn: 'Pine Wood Box + Engraved Stainless Phin',
    descVi: 'Tặng kèm 1 Phin inox cao cấp ROAR COFFEE® trong hộp',
    descEn: 'Includes a laser-engraved ROAR stainless steel Phin',
    priceVnd: 145000,
    priceUsd: 6,
  },
];

const CARD_OCCASIONS = [
  { id: 'birthday', labelVi: 'Chúc Mừng Sinh Nhật', labelEn: 'Happy Birthday', defaultMsgVi: 'Chúc bạn tuổi mới luôn tràn đầy năng lượng, tỉnh táo và thật nhiều khoảnh khắc bình yên bên tách cà phê sáng!', defaultMsgEn: 'Wishing you a bright year ahead filled with energy, clarity, and peaceful morning cups!' },
  { id: 'partner', labelVi: 'Tri Ân Đối Tác', labelEn: 'Partner Appreciation', defaultMsgVi: 'Trân trọng cảm ơn sự đồng hành quý báu của Quý Đối Tác. Kính chúc hợp tác ngày càng bền chặt và thịnh vượng!', defaultMsgEn: 'Thank you for your valued partnership. Wishing our collaboration continued success and growth!' },
  { id: 'festive', labelVi: 'Tết & Lễ Hội', labelEn: 'Festive & Holidays', defaultMsgVi: 'Kính chúc gia đình một mùa lễ ấm áp, sum vầy, an khang và đậm đà niềm vui như hương cà phê Tây Nguyên!', defaultMsgEn: 'Wishing you and your family warmth, joy, and prosperity this festive season!' },
  { id: 'love', labelVi: 'Gửi Người Thương', labelEn: 'For Someone Special', defaultMsgVi: 'Gửi đến bạn hương vị cà phê ấm áp thay lời chúc mỗi buổi sáng luôn ngọt ngào và an nhiên.', defaultMsgEn: 'Sending warm coffee notes to brighten every morning with sweetness and calm.' },
];

export const GiftBoxBuilder: React.FC = () => {
  const { lang, t } = useI18n();
  const { user, addToCart, setCartOpen, formatPrice, showToast } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [boxId, setBoxId] = useState<string>(BOX_OPTIONS[0].id);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [occasionId, setOccasionId] = useState<string>(CARD_OCCASIONS[0].id);
  const [recipientName, setRecipientName] = useState('');
  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [message, setMessage] = useState(CARD_OCCASIONS[0].defaultMsgVi);
  const [hidePriceOnInvoice, setHidePriceOnInvoice] = useState(true);
  const cardCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        const eligible = (Array.isArray(list) ? list : []).filter(
          (p) => p.status === 'active' && p.category !== 'green_bean' && p.sub_category !== 'Gift Voucher'
        );
        setProducts(eligible);
        if (eligible.length >= 2) {
          setSelectedSlugs([eligible[0].slug, eligible[1].slug]);
        }
      })
      .catch(() => {});
  }, []);

  const selectedBox = useMemo(() => BOX_OPTIONS.find((b) => b.id === boxId) || BOX_OPTIONS[0], [boxId]);
  const selectedOccasion = useMemo(
    () => CARD_OCCASIONS.find((o) => o.id === occasionId) || CARD_OCCASIONS[0],
    [occasionId]
  );

  const selectedProducts = useMemo(
    () => selectedSlugs.map((slug) => products.find((p) => p.slug === slug)).filter(Boolean) as Product[],
    [selectedSlugs, products]
  );

  const toggleProduct = (slug: string) => {
    if (selectedSlugs.includes(slug)) {
      setSelectedSlugs(selectedSlugs.filter((s) => s !== slug));
      return;
    }
    if (selectedSlugs.length >= 3) {
      showToast(t('Mỗi hộp quà chứa tối đa 3 sản phẩm.', 'Each gift box holds up to 3 items.'));
      return;
    }
    setSelectedSlugs([...selectedSlugs, slug]);
  };

  const rawItemsTotalVnd = selectedProducts.reduce((sum, p) => {
    const v = p.variants?.[0];
    return sum + (v?.priceVnd || p.price_vnd);
  }, 0);
  const discountPct = selectedProducts.length >= 3 ? 12 : selectedProducts.length === 2 ? 8 : 0;
  const discountVnd = Math.round((rawItemsTotalVnd * discountPct) / 100);
  const finalTotalVnd = rawItemsTotalVnd - discountVnd + selectedBox.priceVnd;

  const handleDownloadCard = () => {
    const canvas = cardCanvasRef.current || document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Forest luxury backdrop
    const grad = ctx.createLinearGradient(0, 0, 1200, 800);
    grad.addColorStop(0, '#003D25');
    grad.addColorStop(1, '#081812');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 800);

    // Double gold border
    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, 1128, 728);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(50, 50, 1100, 700);

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ROAR COFFEE® · SIGNATURE GIFTING', 600, 115);

    ctx.fillStyle = '#F8F5EF';
    ctx.font = '700 46px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(lang === 'vi' ? selectedOccasion.labelVi : selectedOccasion.labelEn, 600, 190);

    ctx.fillStyle = '#C6A667';
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    const toLine = `${t('Kính gửi:', 'Dear')} ${recipientName.trim() || t('Người bạn đặc biệt', 'Special Friend')}`;
    ctx.fillText(toLine, 600, 265);

    // Wrap message
    ctx.fillStyle = '#F8F5EF';
    ctx.font = '400 28px "Plus Jakarta Sans", sans-serif';
    const words = (message || '').split(/\s+/);
    const lines: string[] = [];
    let curr = '';
    for (const w of words) {
      const test = curr ? `${curr} ${w}` : w;
      if (ctx.measureText(test).width > 900) {
        lines.push(curr);
        curr = w;
      } else {
        curr = test;
      }
    }
    if (curr) lines.push(curr);
    let y = 345;
    for (const ln of lines.slice(0, 6)) {
      ctx.fillText(ln, 600, y);
      y += 46;
    }

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`— ${senderName.trim() || 'ROAR Coffee Lover'}`, 600, 675);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `ROAR-Gift-Card-${occasionId}.png`;
    a.click();
    showToast(t('Đã tải Thiệp Chúc Mừng PNG!', 'Downloaded Greeting Card PNG!'));
  };

  const handleAddGiftBoxToCart = () => {
    if (selectedProducts.length === 0) {
      showToast(t('Vui lòng chọn ít nhất 1 sản phẩm cho hộp quà.', 'Please pick at least 1 product for your gift box.'));
      return;
    }
    const factor = 1 - discountPct / 100;
    for (const p of selectedProducts) {
      const v = p.variants?.[0];
      const baseVnd = v?.priceVnd || p.price_vnd;
      const baseUsd = v?.priceUsd || p.price_usd;
      addToCart({
        productId: p.id,
        slug: p.slug,
        sku: p.sku,
        nameVi: p.name_vi,
        nameEn: p.name_en,
        variantLabel: `${v?.label || 'Standard'} · ${t('Hộp Quà', 'Gift Box')}${discountPct > 0 ? ` (-${discountPct}%)` : ''}`,
        unitPriceVnd: Math.round(baseVnd * factor),
        unitPriceUsd: Number((baseUsd * factor).toFixed(2)),
        quantity: 1,
        imageKey: p.image_key,
      });
    }
    try {
      const giftNote = [
        `[HỘP QUÀ: ${selectedBox.nameVi}]`,
        recipientName ? `Người nhận: ${recipientName}` : '',
        senderName ? `Người gửi: ${senderName}` : '',
        message ? `Lời chúc: "${message}"` : '',
        hidePriceOnInvoice ? '(ẨN GIÁ TRÊN HÓA ĐƠN GIAO HÀNG)' : '',
      ]
        .filter(Boolean)
        .join(' · ');
      sessionStorage.setItem('roar_gift_box_note', giftNote);
    } catch {
      // ignore
    }
    setCartOpen(true);
    showToast(
      t(
        `Đã thêm Hộp Quà (${selectedProducts.length} món${discountPct > 0 ? `, giảm ${discountPct}%` : ''}) vào giỏ hàng!`,
        `Added Custom Gift Box (${selectedProducts.length} items) to cart!`
      )
    );
  };

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 3-step Customizer */}
        <div className="lg:col-span-7 space-y-5">
          {/* Step 1: Box Style */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3.5">
            <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
              <span className="font-mono text-xs text-[#00552B] dark:text-[#C6A667]">01</span>
              <span>{t('Chọn Kiểu Hộp Quà Tặng', 'Choose Gift Box Style')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {BOX_OPTIONS.map((box) => {
                const active = box.id === boxId;
                return (
                  <button
                    key={box.id}
                    type="button"
                    onClick={() => setBoxId(box.id)}
                    className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                      active
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold leading-snug">{lang === 'vi' ? box.nameVi : box.nameEn}</p>
                      <p className={`text-[11px] mt-1 ${active ? 'text-white/80' : 'opacity-65'}`}>
                        {lang === 'vi' ? box.descVi : box.descEn}
                      </p>
                    </div>
                    <span className={`font-mono text-xs font-bold tabular-nums ${active ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                      {box.priceVnd === 0 ? t('Miễn phí', 'Complimentary') : `+${formatPrice(box.priceVnd, box.priceUsd)}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Pick 2-3 Items */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
                <span className="font-mono text-xs text-[#00552B] dark:text-[#C6A667]">02</span>
                <span>{t('Chọn 2–3 Sản Phẩm Vào Hộp', 'Pick 2–3 Items for Your Box')}</span>
              </h3>
              <span className="font-mono text-[11px] font-bold text-[#00552B] dark:text-[#C6A667]">
                {t('2 món -8% · 3 món -12%', '2 items -8% · 3 items -12%')}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
              {products.slice(0, 12).map((p) => {
                const picked = selectedSlugs.includes(p.slug);
                const price = p.variants?.[0]?.priceVnd || p.price_vnd;
                return (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => toggleProduct(p.slug)}
                    className={`text-left p-2.5 rounded-xl border flex items-center gap-3 cursor-pointer transition-colors ${
                      picked
                        ? 'bg-[#00552B]/8 dark:bg-[#C6A667]/12 border-[#00552B] dark:border-[#C6A667]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-white dark:bg-[#16221C]">
                      <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate">{lang === 'vi' ? p.name_vi : p.name_en}</p>
                      <p className="font-mono text-[11px] text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {formatPrice(price)}
                      </p>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        picked ? 'bg-[#00552B] text-white' : 'border border-[#202020]/20 dark:border-white/20'
                      }`}
                    >
                      {picked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Greeting Card Designer */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
              <span className="font-mono text-xs text-[#00552B] dark:text-[#C6A667]">03</span>
              <span>{t('Viết Thiệp Lời Chúc & Tùy Chọn Giao Quà', 'Personalize Greeting Card & Delivery')}</span>
            </h3>

            <div className="flex flex-wrap gap-1.5">
              {CARD_OCCASIONS.map((occ) => (
                <button
                  key={occ.id}
                  type="button"
                  onClick={() => {
                    setOccasionId(occ.id);
                    setMessage(lang === 'vi' ? occ.defaultMsgVi : occ.defaultMsgEn);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    occasionId === occ.id
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15'
                  }`}
                >
                  {lang === 'vi' ? occ.labelVi : occ.labelEn}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder={t('Tên người nhận quà...', 'Recipient name...')}
                className="bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={t('Tên người gửi...', 'Sender name...')}
                className="bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-2 text-xs"
              />
            </div>

            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('Nhập lời chúc in trên thiệp...', 'Write your greeting card message...')}
              className="w-full bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-2 text-xs leading-relaxed"
            />

            <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hidePriceOnInvoice}
                onChange={(e) => setHidePriceOnInvoice(e.target.checked)}
                className="accent-[#00552B] w-4 h-4"
              />
              <EyeOff className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Ẩn giá tiền trên phiếu giao hàng (gửi tặng trực tiếp cho người nhận)', 'Hide prices on packing slip (direct gift delivery)')}</span>
            </label>
          </div>
        </div>

        {/* Right: Live Greeting Card Preview & Box Summary */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
          {/* Live Card Preview */}
          <div className="rounded-2xl bg-gradient-to-br from-[#003D25] to-[#081812] text-[#F8F5EF] p-6 border border-[#C6A667]/50 space-y-4 shadow-lg">
            <div className="border border-[#C6A667]/35 rounded-xl p-5 text-center space-y-3">
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
                ROAR COFFEE® · SIGNATURE GIFTING
              </p>
              <h4 className="text-xl font-bold">
                {lang === 'vi' ? selectedOccasion.labelVi : selectedOccasion.labelEn}
              </h4>
              <p className="text-xs font-semibold text-[#C6A667]">
                {t('Kính gửi:', 'Dear')} {recipientName.trim() || t('Người bạn đặc biệt', 'Special Friend')}
              </p>
              <p className="text-xs text-[#F8F5EF]/85 leading-relaxed italic">
                “{message.trim() || t('Chúc bạn luôn tràn đầy năng lượng!', 'Wishing you joy and energy!')}”
              </p>
              <p className="text-xs font-bold text-[#C6A667] pt-1">
                — {senderName.trim() || 'ROAR Coffee Lover'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadCard}
              className="w-full py-2 rounded-lg border border-[#C6A667]/50 hover:bg-[#C6A667]/15 text-[#F8F5EF] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>{t('Tải Thiệp Điện Tử PNG gửi Zalo', 'Download E-Card PNG')}</span>
            </button>
          </div>

          {/* Box Summary & Checkout */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Tóm Tắt Hộp Quà Của Bạn', 'Your Custom Gift Box')}</span>
              </h4>
              <span className="font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {selectedProducts.length}/3 {t('món', 'items')}
              </span>
            </div>

            {selectedProducts.length === 0 ? (
              <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 py-2">
                {t('Chọn 2–3 sản phẩm bên trái để nhận ưu đãi combo hộp quà lên đến -12%.', 'Select 2–3 items on the left to unlock up to 12% gift combo savings.')}
              </p>
            ) : (
              <div className="space-y-2">
                {selectedProducts.map((p) => (
                  <div key={p.slug} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium">{lang === 'vi' ? p.name_vi : p.name_en}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums">{formatPrice(p.variants?.[0]?.priceVnd || p.price_vnd)}</span>
                      <button
                        type="button"
                        onClick={() => toggleProduct(p.slug)}
                        className="text-[#202020]/45 dark:text-white/45 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="opacity-70">{lang === 'vi' ? selectedBox.nameVi : selectedBox.nameEn}</span>
                <span className="font-mono tabular-nums">
                  {selectedBox.priceVnd === 0 ? t('Miễn phí', 'Free') : formatPrice(selectedBox.priceVnd)}
                </span>
              </div>
              {discountVnd > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-[#7CE0A8] font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    {t(`Ưu đãi Combo Hộp Quà (-${discountPct}%)`, `Gift Box Bundle (-${discountPct}%)`)}
                  </span>
                  <span className="font-mono tabular-nums">-{formatPrice(discountVnd)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold pt-2 border-t border-[#202020]/10 dark:border-white/10">
                <span>{t('Tổng trọn bộ', 'Total Gift Box')}</span>
                <span className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {formatPrice(finalTotalVnd)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddGiftBoxToCart}
              className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-4 h-4 text-[#C6A667]" />
              <span>{t('Thêm Trọn Bộ Hộp Quà Vào Giỏ', 'Add Complete Gift Box to Cart')}</span>
            </button>
          </div>
        </div>
      </div>

      <canvas ref={cardCanvasRef} className="hidden" />
    </section>
  );
};

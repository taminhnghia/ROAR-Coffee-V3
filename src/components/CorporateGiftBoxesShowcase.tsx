import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, FileSignature, Gift, ShoppingBag, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';
import { NEW_CORPORATE_GIFT_BOXES, type CorporateGiftBoxSpec } from '../data/corporateGiftBoxes';

interface CorporateGiftBoxesShowcaseProps {
  darkSurface?: boolean;
  onSelectForMultiAddress?: (boxId: string) => void;
}

export const CorporateGiftBoxesShowcase: React.FC<CorporateGiftBoxesShowcaseProps> = ({
  darkSurface = false,
  onSelectForMultiAddress,
}) => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, formatPrice, vcbRate, showToast } = useStore();
  const navigate = useNavigate();

  const handleAddBoxToCart = (box: CorporateGiftBoxSpec) => {
    addToCart({
      productId: 9000 + NEW_CORPORATE_GIFT_BOXES.indexOf(box) + 1,
      slug: box.sku.toLowerCase(),
      sku: box.sku,
      nameVi: box.nameVi,
      nameEn: box.nameEn,
      variantLabel: lang === 'vi' ? `Hộp Quà DN · Logo ROAR` : `Corporate Box · ROAR Logo`,
      unitPriceVnd: box.priceVnd,
      unitPriceUsd: Number((box.priceVnd / vcbRate).toFixed(2)),
      quantity: 1,
      imageKey: box.imageKey,
    });
    showToast(
      t(`Đã thêm "${box.nameVi}" (${box.sku}) vào giỏ hàng!`, `Added "${box.nameEn}" (${box.sku}) to cart!`)
    );
  };

  const handleCreateProposal = (box: CorporateGiftBoxSpec) => {
    try {
      window.sessionStorage.setItem(
        'roar_proposal_prefill',
        JSON.stringify({
          title: lang === 'vi' ? `Báo Giá Quà Tặng Doanh Nghiệp — ${box.nameVi}` : `Corporate Gift Proposal — ${box.nameEn}`,
          items: [
            {
              sku: box.sku,
              name: lang === 'vi' ? box.nameVi : box.nameEn,
              unit: lang === 'vi' ? 'Hộp' : 'Box',
              qty: box.moq,
              unitPriceVnd: box.priceVnd,
            },
          ],
          notes: lang === 'vi'
            ? `${box.logoSpecVi}. Bao gồm hóa đơn VAT và giao đa địa chỉ toàn quốc.`
            : `${box.logoSpecEn}. Includes VAT invoice & nationwide multi-address delivery.`,
        })
      );
    } catch {
      // ignore storage errors
    }
    navigate(localePath('/bao-gia-dien-tu'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#C6A667] font-bold inline-flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5" />
            <span>{t('Bộ Sưu Tập Quà Tặng Doanh Nghiệp ROAR Coffee', 'ROAR Coffee Corporate Gifting Collection')}</span>
          </p>
          <h2
            className={`text-xl sm:text-2xl font-bold tracking-tight ${
              darkSurface ? 'text-white' : 'text-[#202020] dark:text-[#F1EFEA]'
            }`}
          >
            {t('3 Phiên Bản Hộp Quà Doanh Nghiệp Mới Ép Kim Logo ROAR', '3 New Corporate Gift Boxes with Embossed ROAR Logo')}
          </h2>
          <p className={`text-xs sm:text-sm max-w-2xl ${darkSurface ? 'text-white/75' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'}`}>
            {t(
              'Thiết kế đồng bộ logo ROAR Coffee ép kim vàng, hỗ trợ tùy biến thêm sản phẩm trong danh mục, in thiệp riêng & giao đến nhiều địa chỉ đối tác trên toàn quốc.',
              'Signature gold-foil ROAR Coffee packaging with customizable add-on catalog items, personal greeting cards, and nationwide multi-address delivery.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(localePath('/bao-gia-dien-tu'))}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C6A667] hover:bg-[#D5B77B] text-[#111111] text-xs font-bold cursor-pointer shrink-0 transition-colors"
        >
          <FileSignature className="w-3.5 h-3.5" />
          <span>{t('Tạo Link Báo Giá Ký Điện Tử', 'Create E-Sign Proposal Link')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {NEW_CORPORATE_GIFT_BOXES.map((box) => (
          <article
            key={box.id}
            className={`rounded-2xl overflow-hidden border flex flex-col transition-all ${
              darkSurface
                ? 'bg-[#141A16] border-[#C6A667]/30 text-white'
                : 'bg-white dark:bg-[#16221C] border-[#202020]/12 dark:border-[#C6A667]/25 text-[#202020] dark:text-[#F1EFEA] shadow-sm'
            }`}
          >
            {/* Branded Luxury Box Lid Visual with ROAR Coffee Logo */}
            <div className={`relative bg-gradient-to-br ${box.accentBg} p-5 border-b ${box.accentBorder} text-[#F8F5EF] space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-black/35 border border-[#C6A667]/45 text-[10px] font-mono font-bold text-[#E6C987] tracking-wider">
                  SKU: {box.sku}
                </span>
                <span className="text-[10px] font-semibold text-[#C6A667] inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {lang === 'vi' ? box.badgeVi : box.badgeEn}
                </span>
              </div>

              {/* Embossed Gift Box Lid Mockup */}
              <div className="rounded-xl border border-[#C6A667]/40 bg-black/25 px-4 py-5 flex flex-col items-center justify-center text-center gap-2 relative overflow-hidden">
                <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#E6C987]/80 to-transparent" />
                <div className="absolute inset-x-6 bottom-0 h-px bg-gradient-to-r from-transparent via-[#E6C987]/60 to-transparent" />
                <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="xs" />
                <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#E6C987]/90">
                  CORPORATE GIFT EDITION · {box.sku}
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white leading-snug">
                  {lang === 'vi' ? box.nameVi : box.nameEn}
                </h3>
                <p className="text-[11px] text-[#F8F5EF]/75 mt-0.5 leading-snug">
                  {lang === 'vi' ? box.subtitleVi : box.subtitleEn}
                </p>
              </div>

              <div className="flex items-baseline justify-between pt-1 border-t border-white/12">
                <div>
                  <span className="text-lg font-bold font-mono text-[#E6C987] tabular-nums">
                    {formatPrice(box.priceVnd)}
                  </span>
                  <span className="text-[11px] text-white/65 ml-1">/ {t('hộp', 'box')}</span>
                </div>
                <span className="text-[10px] font-mono text-white/70">
                  MOQ: {box.moq}+ {t('hộp (-5%→15%)', 'boxes (-5%→15%)')}
                </span>
              </div>
            </div>

            {/* Contents & Logo Spec */}
            <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4 text-xs">
              <div className="space-y-3">
                <p className={`text-[11px] font-medium px-2.5 py-1.5 rounded-lg border ${
                  darkSurface
                    ? 'bg-white/5 border-white/10 text-[#E6C987]'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#C6A667]/30 text-[#003D25] dark:text-[#E6C987]'
                }`}>
                  {lang === 'vi' ? box.logoSpecVi : box.logoSpecEn}
                </p>

                <ul className="space-y-1.5">
                  {(lang === 'vi' ? box.contentsVi : box.contentsEn).map((line) => (
                    <li key={line} className="flex items-start gap-2 leading-snug">
                      <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                      <span className={darkSurface ? 'text-white/85' : 'text-[#202020]/80 dark:text-[#F1EFEA]/80'}>
                        {line}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-2 border-t border-current/10">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddBoxToCart(box)}
                    className="py-2 px-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{t('Đặt mẫu / Giỏ', 'Add to Cart')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCreateProposal(box)}
                    className={`py-2 px-2.5 rounded-lg border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      darkSurface
                        ? 'border-[#C6A667]/50 text-[#E6C987] hover:bg-[#C6A667]/15'
                        : 'border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5'
                    }`}
                  >
                    <FileSignature className="w-3.5 h-3.5" />
                    <span>{t('Báo giá E-Sign', 'E-Sign Quote')}</span>
                  </button>
                </div>

                {onSelectForMultiAddress && (
                  <button
                    type="button"
                    onClick={() => onSelectForMultiAddress(box.id)}
                    className="w-full py-2 px-3 rounded-lg bg-[#C6A667] hover:bg-[#D5B77B] text-[#111111] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{t('Chọn hộp này cho đơn nhiều địa chỉ ↓', 'Select for Multi-Address Order ↓')}</span>
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

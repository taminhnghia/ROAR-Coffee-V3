import React, { useEffect, useState } from 'react';
import { CheckCircle2, HeartHandshake, Send, Star } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface PostSaleNpsWidgetProps {
  orderNumber: string;
  customerName?: string;
  customerEmail?: string;
  compact?: boolean;
}

const NPS_TAGS = [
  { id: 'taste', vi: 'Hương vị đậm ngon', en: 'Rich Flavor' },
  { id: 'roast', vi: 'Hạt rang mới thơm', en: 'Fresh Roast Aroma' },
  { id: 'pack', vi: 'Đóng gói sang trọng', en: 'Premium Packaging' },
  { id: 'speed', vi: 'Giao hàng nhanh', en: 'Fast Delivery' },
  { id: 'care', vi: 'Tư vấn tận tâm', en: 'Helpful Support' },
  { id: 'value', vi: 'Giá xứng đáng', en: 'Great Value' },
];

const SUBMITTED_KEY = 'roar_nps_submitted_orders_v1';

function hasSubmittedOrder(orderNo: string): boolean {
  if (typeof window === 'undefined' || !orderNo) return false;
  try {
    const raw = window.localStorage.getItem(SUBMITTED_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(list) && list.includes(orderNo);
  } catch {
    return false;
  }
}

function markSubmittedOrder(orderNo: string) {
  if (typeof window === 'undefined' || !orderNo) return;
  try {
    const raw = window.localStorage.getItem(SUBMITTED_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    if (!list.includes(orderNo)) {
      window.localStorage.setItem(SUBMITTED_KEY, JSON.stringify([...list, orderNo].slice(-60)));
    }
  } catch {
    // ignore
  }
}

export const PostSaleNpsWidget: React.FC<PostSaleNpsWidgetProps> = ({
  orderNumber,
  customerName = '',
  customerEmail = '',
  compact = false,
}) => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [score, setScore] = useState<number | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(() => hasSubmittedOrder(orderNumber));

  useEffect(() => {
    setSubmitted(hasSubmittedOrder(orderNumber));
    setScore(null);
    setSelectedTags([]);
    setComment('');
  }, [orderNumber]);

  const toggleTag = (label: string) => {
    setSelectedTags((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (score === null) {
      showToast(t('Vui lòng chọn điểm hài lòng từ 0 đến 10.', 'Please select a score from 0 to 10.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/nps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber,
          customerName,
          customerEmail,
          score,
          tags: selectedTags,
          comment: comment.trim(),
        }),
      });
      if (!res.ok) {
        showToast(t('Không thể gửi khảo sát lúc này.', 'Unable to submit feedback right now.'));
        return;
      }
      markSubmittedOrder(orderNumber);
      setSubmitted(true);
      showToast(t('Cảm ơn bạn đã đánh giá trải nghiệm ROAR COFFEE!', 'Thank you for rating your ROAR COFFEE experience!'));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-center gap-3 text-xs">
        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-300 shrink-0" />
        <div>
          <p className="font-bold text-emerald-800 dark:text-emerald-200">
            {t(`Cảm ơn bạn đã gửi khảo sát hài lòng cho đơn ${orderNumber}!`, `Thank you for submitting NPS feedback for ${orderNumber}!`)}
          </p>
          <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
            {t('Phản hồi của bạn giúp ROAR COFFEE hoàn thiện chất lượng rang xay và dịch vụ mỗi ngày.', 'Your feedback helps ROAR COFFEE continuously refine our roast craft and service.')}
          </p>
        </div>
      </div>
    );
  }

  const scoreSentiment =
    score === null
      ? null
      : score >= 9
        ? { vi: 'Rất hài lòng (Promoter)', en: 'Promoter — Delighted', cls: 'text-emerald-700 dark:text-emerald-300' }
        : score >= 7
          ? { vi: 'Hài lòng (Passive)', en: 'Passive — Satisfied', cls: 'text-amber-700 dark:text-amber-300' }
          : { vi: 'Cần cải thiện (Detractor)', en: 'Detractor — Needs Improvement', cls: 'text-red-600 dark:text-red-400' };

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/25 ${
        compact ? 'p-4 space-y-3' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold inline-flex items-center gap-1.5">
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>{t('Khảo Sát Hài Lòng Sau Bán · NPS', 'Post-Sale Satisfaction · NPS')}</span>
          </p>
          <h3 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
            {t(
              `Bạn sẵn sàng giới thiệu ROAR COFFEE cho bạn bè ở mức mấy? (Đơn ${orderNumber})`,
              `How likely are you to recommend ROAR COFFEE? (Order ${orderNumber})`
            )}
          </h3>
        </div>
        {scoreSentiment && (
          <span className={`text-xs font-bold ${scoreSentiment.cls}`}>
            {lang === 'vi' ? scoreSentiment.vi : scoreSentiment.en}
          </span>
        )}
      </div>

      {/* 0 to 10 NPS Scale */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-11 gap-1 sm:gap-1.5">
          {Array.from({ length: 11 }, (_, n) => {
            const active = score === n;
            const activeBg =
              n >= 9 ? 'bg-emerald-600 text-white border-emerald-600' : n >= 7 ? 'bg-amber-500 text-white border-amber-500' : 'bg-red-600 text-white border-red-600';
            return (
              <button
                key={n}
                type="button"
                onClick={() => setScore(n)}
                className={`py-2 rounded-lg font-mono text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                  active
                    ? `${activeBg} scale-105 shadow-sm`
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15 hover:border-[#00552B]'
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="flex justify-between text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 font-medium">
          <span>{t('0 — Chưa hài lòng', '0 — Not likely')}</span>
          <span>{t('10 — Chắc chắn giới thiệu', '10 — Extremely likely')}</span>
        </div>
      </div>

      {/* Quick Aspect Tags */}
      {score !== null && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {NPS_TAGS.map((tag) => {
              const label = lang === 'vi' ? tag.vi : tag.en;
              const on = selectedTags.includes(label);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(label)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                    on
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15'
                  }`}
                >
                  {on ? '✓ ' : '+ '}
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t('Góp ý thêm về hương vị, giao hàng hoặc đóng gói (tuỳ chọn)...', 'Optional comment on flavor, delivery, or packaging...')}
              className="flex-1 px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {submitting ? <Star className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{submitting ? t('Đang gửi...', 'Sending...') : t('Gửi Đánh Giá NPS', 'Submit NPS')}</span>
            </button>
          </div>
        </div>
      )}
    </form>
  );
};

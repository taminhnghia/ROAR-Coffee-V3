import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, HelpCircle, Loader2, MessageSquarePlus, Send, ShieldCheck, ThumbsUp } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { MemberAvatar } from './MemberAvatar';
import { CommunityMemberProfileModal } from './CommunityMemberModal';

interface QaAnswer {
  id: number;
  questionId: number;
  userId: number | null;
  authorName: string;
  authorAvatarUrl: string;
  authorTier: string;
  isRoasterOfficial: boolean;
  isVerifiedBuyer: boolean;
  answer: string;
  helpfulCount: number;
  helpfulByMe: boolean;
  createdAt: string;
}

interface QaQuestion {
  id: number;
  userId: number | null;
  authorName: string;
  authorAvatarUrl: string;
  authorTier: string;
  productSlug: string;
  productNameVi: string;
  productNameEn: string;
  topic: string;
  question: string;
  createdAt: string;
  answers: QaAnswer[];
}

const TOPICS = [
  { id: 'all', vi: 'Tất cả chủ đề', en: 'All Topics' },
  { id: 'brewing', vi: 'Kỹ thuật pha chế', en: 'Brewing Technique' },
  { id: 'pairing', vi: 'Kết hợp Hạt & Cacao', en: 'Nuts & Cacao Pairing' },
  { id: 'storage', vi: 'Bảo quản & Degas', en: 'Storage & Degassing' },
  { id: 'beans', vi: 'Nguồn gốc & Hồ sơ rang', en: 'Origins & Roast Profile' },
  { id: 'b2b', vi: 'Quán & Sỉ HORECA', en: 'Cafe & HORECA' },
];

export const RoarQaHub: React.FC<{ productSlug?: string; productName?: string; compact?: boolean }> = ({
  productSlug = '',
  productName = '',
  compact = false,
}) => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, showToast, refreshUser } = useStore();
  const [questions, setQuestions] = useState<QaQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [topicFilter, setTopicFilter] = useState('all');

  // Ask question form
  const [askText, setAskText] = useState('');
  const [askTopic, setAskTopic] = useState('brewing');
  const [asking, setAsking] = useState(false);

  // Answer drafts per question
  const [replyOpenId, setReplyOpenId] = useState<number | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [replyingId, setReplyingId] = useState<number | null>(null);
  const [profileMemberId, setProfileMemberId] = useState<number | null>(null);

  const loadQa = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (productSlug) params.set('productSlug', productSlug);
      if (topicFilter !== 'all') params.set('topic', topicFilter);
      const res = await apiFetch(`/api/community/qa?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setQuestions(Array.isArray(data.questions) ? data.questions : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQa();
  }, [productSlug, topicFilter, user?.id]);

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast(t('Vui lòng đăng nhập để đặt câu hỏi cho Chuyên gia Rang ROAR.', 'Please sign in to ask ROAR Roaster.'));
      return;
    }
    if (askText.trim().length < 8) {
      showToast(t('Vui lòng nhập câu hỏi rõ ràng tối thiểu 8 ký tự.', 'Please enter at least 8 characters.'));
      return;
    }
    setAsking(true);
    try {
      const res = await apiFetch('/api/community/qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: askText.trim(),
          productSlug: productSlug || '',
          topic: askTopic,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setAskText('');
        await loadQa();
        showToast(t('Đã gửi câu hỏi lên cộng đồng & Chuyên gia Rang ROAR!', 'Question submitted to ROAR Roaster & Community!'));
      } else {
        showToast(data.error || t('Không thể gửi câu hỏi.', 'Could not submit question.'));
      }
    } finally {
      setAsking(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent, qId: number) => {
    e.preventDefault();
    if (!user) {
      showToast(t('Đăng nhập để trả lời câu hỏi & nhận +10 điểm ROAR.', 'Sign in to answer & earn +10 ROAR pts.'));
      return;
    }
    const text = (replyDrafts[qId] || '').trim();
    if (text.length < 5) return;
    setReplyingId(qId);
    try {
      const res = await apiFetch(`/api/community/qa/${qId}/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answer: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setReplyDrafts((prev) => ({ ...prev, [qId]: '' }));
        setReplyOpenId(null);
        await loadQa();
        if (data.pointsAwarded > 0) {
          refreshUser();
          showToast(t(`Đã gửi câu trả lời! (+${data.pointsAwarded} điểm ROAR)`, `Answer posted! (+${data.pointsAwarded} ROAR pts)`));
        } else {
          showToast(t('Đã gửi câu trả lời của bạn!', 'Your answer has been posted!'));
        }
      } else {
        showToast(data.error || t('Không thể gửi câu trả lời.', 'Could not post answer.'));
      }
    } finally {
      setReplyingId(null);
    }
  };

  const toggleHelpful = async (qId: number, answerId: number) => {
    if (!user) {
      showToast(t('Đăng nhập để bình chọn câu trả lời hữu ích.', 'Sign in to mark answers helpful.'));
      return;
    }
    const res = await apiFetch(`/api/community/qa/answers/${answerId}/helpful`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === qId
            ? {
                ...q,
                answers: q.answers.map((a) =>
                  a.id === answerId
                    ? { ...a, helpfulByMe: Boolean(data.helpful), helpfulCount: Number(data.helpfulCount || 0) }
                    : a
                ),
              }
            : q
        )
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Ask Form */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
              {productSlug
                ? t('Hỏi Đáp Sản Phẩm & Tư Vấn Pha Chế Trực Tiếp', 'Product Q&A & Direct Roaster Advice')
                : t('Hỏi Chuyên Gia Rang ROAR · Giải đáp hữu ích nhận +10 điểm ROAR', 'Ask ROAR Head Roaster · Helpful Answers Earn +10 ROAR Pts')}
            </p>
            <h2 className={`${compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'} font-bold text-[#202020] dark:text-[#F1EFEA]`}>
              {productName
                ? t(`Hỏi đáp về ${productName}`, `Q&A about ${productName}`)
                : t('Hỏi Đáp Pha Chế, Nguồn Gốc & Kết Hợp Hạt Dinh Dưỡng', 'Brewing, Roast Profile & Pairing Q&A')}
            </h2>
          </div>
          {!user && (
            <Link
              to={localePath('/account')}
              className="px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold whitespace-nowrap"
            >
              {t('Đăng nhập để đặt câu hỏi', 'Sign In to Ask')}
            </Link>
          )}
        </div>

        <form onSubmit={handleAskQuestion} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            {!productSlug && (
              <select
                value={askTopic}
                onChange={(e) => setAskTopic(e.target.value)}
                className="sm:w-52 px-3 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-medium"
              >
                {TOPICS.filter((tp) => tp.id !== 'all').map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {t(tp.vi, tp.en)}
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              value={askText}
              onChange={(e) => setAskText(e.target.value)}
              placeholder={
                productSlug
                  ? t('Hỏi về cỡ xay, nhiệt độ pha, thời gian degas hoặc cách bảo quản sản phẩm này...', 'Ask about grind size, water temp, degassing, or storage...')
                  : t('Đặt câu hỏi cho Chuyên gia Rang ROAR hoặc cộng đồng Barista...', 'Ask ROAR Roasters or our home barista community...')
              }
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs sm:text-sm"
            />
            <button
              type="submit"
              disabled={asking}
              className="px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              {asking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MessageSquarePlus className="w-4 h-4" />}
              <span>{t('Gửi câu hỏi', 'Ask Now')}</span>
            </button>
          </div>
        </form>

        {!productSlug && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {TOPICS.map((tp) => (
              <button
                key={tp.id}
                type="button"
                onClick={() => setTopicFilter(tp.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  topicFilter === tp.id
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:border-[#00552B]'
                }`}
              >
                {t(tp.vi, tp.en)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Questions List */}
      {loading ? (
        <div className="py-10 text-center text-sm text-[#202020]/60 dark:text-[#F1EFEA]/60">
          {t('Đang tải danh sách câu hỏi...', 'Loading Q&A threads...')}
        </div>
      ) : questions.length === 0 ? (
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-8 text-center space-y-2">
          <HelpCircle className="w-7 h-7 mx-auto text-[#00552B] dark:text-[#C6A667]" />
          <p className="text-sm font-semibold text-[#202020] dark:text-[#F1EFEA]">
            {t('Chưa có câu hỏi nào cho mục này.', 'No questions posted here yet.')}
          </p>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
            {t('Hãy đặt câu hỏi đầu tiên — đội ngũ Q-Grader & Barista ROAR sẽ phản hồi chi tiết!', 'Ask the first question — our Q-Graders & Baristas will respond with tailored tips!')}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q) => (
            <article
              key={q.id}
              className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4"
            >
              {/* Question Header */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MemberAvatar
                      name={q.authorName}
                      avatarUrl={q.authorAvatarUrl}
                      size="sm"
                      onClick={q.userId ? () => setProfileMemberId(q.userId) : undefined}
                    />
                    <div className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 flex flex-wrap items-center gap-x-1.5">
                      <button
                        type="button"
                        disabled={!q.userId}
                        onClick={() => q.userId && setProfileMemberId(q.userId)}
                        className={`font-bold text-[#202020] dark:text-[#F1EFEA] ${
                          q.userId ? 'hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer' : ''
                        }`}
                      >
                        {q.authorName}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span>{q.authorTier}</span>
                      {!productSlug && q.productSlug && (
                        <>
                          <span aria-hidden="true">·</span>
                          <Link
                            to={localePath(`/product/${q.productSlug}`)}
                            className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                          >
                            {lang === 'en' ? q.productNameEn : q.productNameVi}
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyOpenId(replyOpenId === q.id ? null : q.id)}
                    className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {replyOpenId === q.id ? t('Đóng ô trả lời', 'Cancel Reply') : t('Viết câu trả lời (+10đ)', 'Write Answer (+10 pts)')}
                  </button>
                </div>

                <h3 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
                  {q.question}
                </h3>
              </div>

              {/* Answers */}
              {q.answers.length > 0 && (
                <div className="space-y-3 pt-3 border-t border-[#202020]/8 dark:border-white/10">
                  {q.answers.map((ans) => (
                    <div
                      key={ans.id}
                      className={`p-3.5 sm:p-4 rounded-xl space-y-2 ${
                        ans.isRoasterOfficial
                          ? 'bg-[#00552B]/[0.05] dark:bg-[#C6A667]/[0.08] border border-[#00552B]/20 dark:border-[#C6A667]/25'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <MemberAvatar
                            name={ans.authorName}
                            avatarUrl={ans.authorAvatarUrl}
                            size="xs"
                            onClick={ans.userId ? () => setProfileMemberId(ans.userId) : undefined}
                          />
                          <div className="flex flex-wrap items-center gap-x-1.5 text-xs">
                            <button
                              type="button"
                              disabled={!ans.userId}
                              onClick={() => ans.userId && setProfileMemberId(ans.userId)}
                              className="font-bold text-[#202020] dark:text-[#F1EFEA] hover:underline cursor-pointer"
                            >
                              {ans.authorName}
                            </button>
                            {ans.isRoasterOfficial && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00552B] dark:text-[#C6A667]">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>ROAR Official Roaster</span>
                              </span>
                            )}
                            {!ans.isRoasterOfficial && ans.isVerifiedBuyer && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{t('Đã mua hàng', 'Verified Buyer')}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleHelpful(q.id, ans.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer tabular-nums ${
                            ans.helpfulByMe
                              ? 'bg-[#00552B] text-white'
                              : 'bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:border-[#00552B]'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" />
                          <span>
                            {t('Hữu ích', 'Helpful')} ({ans.helpfulCount})
                          </span>
                        </button>
                      </div>

                      <p className="text-xs sm:text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
                        {ans.answer}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Reply Input */}
              {replyOpenId === q.id && (
                <form
                  onSubmit={(e) => handleSubmitAnswer(e, q.id)}
                  className="pt-2 flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    required
                    value={replyDrafts[q.id] || ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder={t('Chia sẻ kinh nghiệm pha chế hoặc trải nghiệm thực tế của bạn...', 'Share your brewing experience or tip...')}
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                  />
                  <button
                    type="submit"
                    disabled={replyingId === q.id}
                    className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {replyingId === q.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>{t('Gửi câu trả lời', 'Post Answer')}</span>
                  </button>
                </form>
              )}
            </article>
          ))}
        </div>
      )}

      <CommunityMemberProfileModal
        memberId={profileMemberId}
        onClose={() => setProfileMemberId(null)}
      />
    </div>
  );
};

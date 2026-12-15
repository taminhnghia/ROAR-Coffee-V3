import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Gift,
  Plus,
  Share2,
  ShoppingBag,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import {
  claimLuckyEnvelopeSlot,
  createLuckyEnvelope,
  DEMO_LUCKY_ENVELOPE,
  getMyLocalEnvelopeClaim,
  loadLuckyEnvelope,
  type LuckyEnvelopeClaim,
  type LuckyEnvelopeRecord,
} from '../lib/engagementCloudService';
import { gameSound } from './games/RoarGamesSound';

export const LuckyEnvelopeHub: React.FC = () => {
  const { t, localePath } = useI18n();
  const { user, setPendingVoucherCode, showToast } = useStore();
  const navigate = useNavigate();
  const { code: routeCode } = useParams<{ code?: string }>();
  const [searchParams] = useSearchParams();

  const fromOrder = searchParams.get('fromOrder') || '';
  const encodedParam = searchParams.get('e');
  const activeEnvelopeId = routeCode || searchParams.get('envelope') || '';

  const [mode, setMode] = useState<'open' | 'create'>(
    fromOrder ? 'create' : activeEnvelopeId ? 'open' : 'open'
  );
  const [envelope, setEnvelope] = useState<LuckyEnvelopeRecord>(DEMO_LUCKY_ENVELOPE);
  const [loading, setLoading] = useState<boolean>(false);
  const [claimerName, setClaimerName] = useState<string>(user?.fullName || '');
  const [myClaim, setMyClaim] = useState<LuckyEnvelopeClaim | null>(null);
  const [openingIdx, setOpeningIdx] = useState<number | null>(null);

  // Create form state
  const [hostName, setHostName] = useState<string>(user?.fullName || '');
  const [orderCode, setOrderCode] = useState<string>(fromOrder);
  const [message, setMessage] = useState<string>(
    'Vừa chốt mẻ rang mới tại ROAR COFFEE — gửi hội mình 5 bao lì xì uống cà phê tỉnh táo cả tuần nhé!'
  );
  const [maxSlots, setMaxSlots] = useState<number>(5);
  const [creating, setCreating] = useState<boolean>(false);
  const [createdShareUrl, setCreatedShareUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (user?.fullName) {
      if (!claimerName) setClaimerName(user.fullName);
      if (!hostName) setHostName(user.fullName);
    }
  }, [user]);

  useEffect(() => {
    const idToLoad = activeEnvelopeId || DEMO_LUCKY_ENVELOPE.envelopeId;
    setLoading(true);
    loadLuckyEnvelope(idToLoad, encodedParam)
      .then((rec) => {
        if (rec) {
          setEnvelope(rec);
          setMyClaim(getMyLocalEnvelopeClaim(rec.envelopeId));
        }
      })
      .finally(() => setLoading(false));
  }, [activeEnvelopeId, encodedParam]);

  const handleOpenSlot = async (slotIndex: number) => {
    if (myClaim) return;
    if ((envelope.claims?.length || 0) >= envelope.maxSlots) {
      showToast(t('Bộ bao lì xì này đã hết lượt mở rồi!', 'All slots in this envelope have been claimed!'));
      return;
    }
    setOpeningIdx(slotIndex);
    try {
      gameSound.playClick();
      await new Promise((r) => setTimeout(r, 420));
      const { updated, claim } = await claimLuckyEnvelopeSlot(
        envelope,
        claimerName.trim() || t('Bạn Yêu Cà Phê', 'Coffee Lover'),
        slotIndex
      );
      setEnvelope(updated);
      setMyClaim(claim);
      gameSound.playWin();
      showToast(
        t(`Chúc mừng! Bạn mở trúng mã ${claim.voucherCode}`, `Congrats! You unlocked ${claim.voucherCode}`)
      );
    } finally {
      setOpeningIdx(null);
    }
  };

  const handleApplyVoucher = (code: string) => {
    setPendingVoucherCode(code);
    showToast(
      t(`Đã lưu mã ${code} vào giỏ hàng ROAR!`, `Applied ${code} to your ROAR cart!`)
    );
    navigate(localePath('/cart'));
  };

  const handleCreateEnvelope = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { envelope: created, sharePath } = await createLuckyEnvelope({
        hostName: hostName.trim() || t('Thành viên ROAR', 'ROAR Member'),
        orderCode: orderCode.trim(),
        message: message.trim(),
        maxSlots,
      });
      const fullUrl = `${window.location.origin}${localePath(sharePath)}`;
      setEnvelope(created);
      setMyClaim(null);
      setCreatedShareUrl(fullUrl);
      gameSound.playWin();
      showToast(t('Đã tạo bộ Bao Lì Xì 5 Người! Hãy gửi link cho bạn bè.', 'Lucky Envelope created! Share the link with friends.'));
    } finally {
      setCreating(false);
    }
  };

  const handleCopyLink = async (urlToCopy?: string) => {
    const target = urlToCopy || createdShareUrl || window.location.href;
    try {
      await navigator.clipboard.writeText(target);
      setCopied(true);
      showToast(t('Đã sao chép link Chia Lộc ROAR!', 'Copied ROAR Lucky Envelope link!'));
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(target);
    }
  };

  const remainingSlots = Math.max(0, envelope.maxSlots - (envelope.claims?.length || 0));
  const claimedSlotIndices = new Set((envelope.claims || []).map((c) => c.slotIndex));

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#6B1218] via-[#4A0E14] to-[#1A130D] text-[#F8F5EF] p-6 sm:p-8 border border-[#C6A667]/40 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#E8C984]">
            {t('CHIA LỘC SAU ĐƠN HÀNG · LAN TỎA 5 NGƯỜI BẠN', 'POST-ORDER LUCKY ENVELOPE · SHARE WITH 5 FRIENDS')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-balance">
            {t('Bao Lì Xì Chia Lộc Cà Phê ROAR', 'ROAR Coffee Lucky Envelopes')}
          </h2>
          <p className="text-sm text-[#F8F5EF]/80 leading-relaxed">
            {t(
              'Mỗi đơn hàng hoặc thành viên ROAR có thể tạo ngay 1 bộ 5 Bao Lì Xì gửi nhóm đồng nghiệp & bạn bè. Ai mở cũng nhận mã giảm 50K, 25K, -10% hoặc Freeship áp dụng 1 chạm!',
              'Create a shareable set of 5 Lucky Envelopes for friends & coworkers. Every recipient draws an instant ROAR voucher (50K off, 25K off, 10% off, or Freeship)!'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMode('open')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'open'
                ? 'bg-[#C6A667] text-[#141A16]'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <Gift className="w-4 h-4" />
            {t('Mở Bao Lì Xì', 'Open Envelope')}
          </button>
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'create'
                ? 'bg-[#C6A667] text-[#141A16]'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <Plus className="w-4 h-4" />
            {t('Tạo Bộ Lì Xì Mới', 'Create New Set')}
          </button>
        </div>
      </section>

      {mode === 'open' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
          {/* Interactive 5-Envelope Grid */}
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-4">
              <div>
                <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                  {t(`Gửi từ: ${envelope.hostName}`, `Hosted by: ${envelope.hostName}`)}
                  {envelope.orderCode ? ` · #${envelope.orderCode}` : ''}
                </p>
                <p className="text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 mt-1 italic">
                  “{envelope.message}”
                </p>
              </div>
              <span className="text-xs font-bold font-mono text-[#8B1A22] dark:text-[#E8C984] tabular-nums shrink-0">
                {t(`Còn ${remainingSlots}/${envelope.maxSlots} bao`, `${remainingSlots}/${envelope.maxSlots} left`)}
              </span>
            </div>

            {!myClaim && remainingSlots > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <label className="text-xs font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 shrink-0">
                  {t('Tên của bạn khi nhận lộc:', 'Your name:')}
                </label>
                <input
                  type="text"
                  value={claimerName}
                  onChange={(e) => setClaimerName(e.target.value)}
                  placeholder={t('VD: Minh Anh · Team Marketing', 'e.g. Alex')}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs text-[#202020] dark:text-[#F1EFEA]"
                />
              </div>
            )}

            {/* 5 Tactile Gold-Sealed Red Envelopes */}
            {loading ? (
              <div className="py-12 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {t('Đang mở hộp lì xì...', 'Loading envelopes...')}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {Array.from({ length: envelope.maxSlots }).map((_, idx) => {
                  const isMine = myClaim?.slotIndex === idx;
                  const taken = claimedSlotIndices.has(idx);
                  const isOpening = openingIdx === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={Boolean(myClaim) || taken || remainingSlots === 0 || isOpening}
                      onClick={() => handleOpenSlot(idx)}
                      className={`group relative aspect-[3/4] rounded-2xl border-2 p-3 flex flex-col items-center justify-between text-center transition-all ${
                        isMine
                          ? 'bg-gradient-to-b from-[#00552B] to-[#003119] border-[#E8C984] text-white shadow-lg scale-[1.03]'
                          : taken
                          ? 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 text-[#202020]/40 dark:text-[#F1EFEA]/40 opacity-65'
                          : 'bg-gradient-to-b from-[#9E1C24] via-[#7E141B] to-[#560D12] border-[#C6A667] text-[#F8E7BF] hover:-translate-y-1 hover:shadow-xl cursor-pointer'
                      }`}
                    >
                      <span className="text-[10px] font-mono uppercase tracking-widest opacity-80">
                        {isMine ? t('LỘC CỦA BẠN', 'YOURS') : taken ? t('ĐÃ MỞ', 'OPENED') : `BAO #${idx + 1}`}
                      </span>

                      <div
                        className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-transform ${
                          isOpening
                            ? 'animate-spin bg-[#C6A667] border-white text-[#141A16]'
                            : isMine
                            ? 'bg-[#C6A667] border-white text-[#141A16]'
                            : taken
                            ? 'bg-black/5 dark:bg-white/5 border-current/20'
                            : 'bg-[#C6A667] border-[#FFF2CE] text-[#560D12] group-hover:scale-110 shadow-md'
                        }`}
                      >
                        {isMine ? <Ticket className="w-5 h-5" /> : <Gift className="w-5 h-5" />}
                      </div>

                      <span className="text-[11px] font-bold">
                        {isOpening
                          ? t('Đang bóc...', 'Opening...')
                          : isMine
                          ? myClaim?.voucherCode
                          : taken
                          ? t('Đã có chủ', 'Claimed')
                          : t('Chạm bóc lộc', 'Tap to Open')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Revealed Claim Reward Card */}
            {myClaim && (
              <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] p-5 border border-[#C6A667]/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#E8C984] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    {t('CHÚC MỪNG BẠN NHẬN LỘC ROAR!', 'CONGRATS ON YOUR ROAR LUCK!')}
                  </div>
                  <div className="text-lg font-bold">
                    {t(myClaim.rewardLabelVi, myClaim.rewardLabelEn)}
                  </div>
                  <div className="text-xs text-[#F8F5EF]/80">
                    {t(`Mã ưu đãi: ${myClaim.voucherCode} · Tặng thêm +${myClaim.beansBonus} ROAR Beans`, `Code: ${myClaim.voucherCode} · +${myClaim.beansBonus} ROAR Beans`)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyVoucher(myClaim.voucherCode)}
                  className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D8BA7C] text-[#141A16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {t('Áp mã vào giỏ hàng ngay', 'Apply to Cart Now')}
                </button>
              </div>
            )}
          </div>

          {/* Right Sidebar: Claims History & Share */}
          <aside className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                {t('Danh sách đã nhận lộc', 'Claimed History')}
              </h3>
              <span className="text-xs font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {envelope.claims?.length || 0}/{envelope.maxSlots}
              </span>
            </div>

            {(envelope.claims || []).length === 0 ? (
              <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 py-4 text-center">
                {t('Chưa có ai mở bao này. Bạn hãy là người mở hàng may mắn đầu tiên!', 'No claims yet. Be the first to open an envelope!')}
              </p>
            ) : (
              <div className="space-y-2.5">
                {(envelope.claims || []).map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#202020] dark:text-[#F1EFEA]">{c.claimerName}</span>
                      <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{c.voucherCode}</span>
                    </div>
                    <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
                      {t(c.rewardLabelVi, c.rewardLabelEn)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => handleCopyLink()}
              className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {copied ? t('Đã copy link!', 'Link Copied!') : t('Copy link chia cho bạn bè', 'Copy Share Link')}
            </button>
          </aside>
        </div>
      ) : (
        /* Create New 5-Slot Lucky Envelope Form */
        <form
          onSubmit={handleCreateEnvelope}
          className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-6 max-w-2xl space-y-4"
        >
          <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Tạo Bộ Bao Lì Xì Chia Lộc ROAR', 'Create Your ROAR Lucky Envelope Set')}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80">
                {t('Tên người gửi lộc *', 'Host Name *')}
              </label>
              <input
                type="text"
                required
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                placeholder={t('VD: Minh Khôi', 'e.g. Alex')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80">
                {t('Mã đơn hàng (tuỳ chọn)', 'Order Code (optional)')}
              </label>
              <input
                type="text"
                value={orderCode}
                onChange={(e) => setOrderCode(e.target.value)}
                placeholder="ROAR-2026-..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm font-mono text-[#202020] dark:text-[#F1EFEA]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80">
              {t('Số lượng bao lì xì (2–5 bạn)', 'Number of Envelopes (2–5 friends)')}
            </label>
            <div className="flex gap-2">
              {[3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMaxSlots(n)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    maxSlots === n
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/15 dark:border-white/15'
                  }`}
                >
                  {n} {t('người', 'slots')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80">
              {t('Lời chúc gửi hội bạn *', 'Greeting Message *')}
            </label>
            <textarea
              rows={3}
              required
              maxLength={220}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
            />
          </div>

          <button
            type="submit"
            disabled={creating}
            className="px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {creating ? t('Đang tạo bộ lì xì...', 'Creating...') : t('Tạo Link Chia Lộc 5 Người', 'Generate Shareable Envelope Link')}
          </button>

          {createdShareUrl && (
            <div className="rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 border border-[#00552B]/25 dark:border-[#C6A667]/30 p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                {t('Link Chia Lộc đã sẵn sàng! Gửi ngay qua Zalo / Messenger:', 'Your Lucky Envelope link is ready!')}
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={createdShareUrl}
                  className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-mono text-[#202020] dark:text-[#F1EFEA]"
                />
                <button
                  type="button"
                  onClick={() => handleCopyLink(createdShareUrl)}
                  className="px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {t('Copy', 'Copy')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setMode('open')}
                className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
              >
                {t('Xem trước & tự mở thử 1 bao →', 'Preview & open an envelope →')}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Gift, Send } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface P2PTransferItem {
  id: number;
  refCode: string;
  direction: 'sent' | 'received';
  counterpartyName: string;
  points: number;
  note: string;
  createdAt: string;
}

const PRESET_POINTS = [50, 100, 250, 500];

export const RoarP2PTransferCard: React.FC<{ onTransferred?: () => void }> = ({ onTransferred }) => {
  const { t } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [availablePoints, setAvailablePoints] = useState<number>(0);
  const [transfers, setTransfers] = useState<P2PTransferItem[]>([]);
  const [recipientQuery, setRecipientQuery] = useState('');
  const [points, setPoints] = useState<number>(100);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadHistory = async () => {
    try {
      const res = await apiFetch('/api/account/p2p-transfers');
      const data = await res.json();
      if (res.ok && data.ok) {
        setAvailablePoints(Number(data.availablePoints || 0));
        setTransfers(Array.isArray(data.transfers) ? data.transfers : []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientQuery.trim()) {
      showToast(t('Nhập SĐT, Email hoặc Mã thẻ RC26/RN26 của người nhận.', 'Enter recipient Phone, Email, or RC26/RN26 card code.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/account/p2p-transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientQuery: recipientQuery.trim(),
          points,
          note: note.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể tặng điểm lúc này.', 'Could not transfer points right now.'));
        return;
      }
      setAvailablePoints(Number(data.availablePoints ?? Math.max(0, availablePoints - points)));
      setRecipientQuery('');
      setNote('');
      showToast(
        t(
          `Đã tặng ${points} điểm ROAR cho ${data.recipientName} (Mã ${data.refCode})!`,
          `Gifted ${points} ROAR Points to ${data.recipientName} (${data.refCode})!`
        )
      );
      window.dispatchEvent(new Event('roar:wallet-updated'));
      onTransferred?.();
      await loadHistory();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5" />
            <span>{t('Chuyển Điểm & Mời Cà Phê Nội Bộ ROAR Club', 'ROAR Peer-to-Peer Points Gift')}</span>
          </p>
          <h3 className="text-base sm:text-lg font-bold text-[#111111] dark:text-white">
            {t('Tặng Điểm ROAR Bean Cho Đồng Nghiệp & Hàng Xóm', 'Send ROAR Points to Friends & Neighbors')}
          </h3>
          <p className="text-xs text-[#202020]/65 dark:text-white/65">
            {t(
              'Chuyển điểm tức thì qua SĐT, Email, Mã giới thiệu hoặc Mã thẻ RC26 / RN26 (100 điểm = 10.000₫ quy đổi Ví ROAR).',
              'Transfer points instantly via Phone, Email, Referral Code, or RC26/RN26 Card ID (100 pts = 10,000 VND).'
            )}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('Điểm khả dụng', 'Available Points')}</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
            {availablePoints.toLocaleString('vi-VN')} pts
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={handleSend} className="lg:col-span-6 space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#202020]/75 dark:text-white/75 mb-1">
              {t('Người nhận (SĐT / Email / Mã thẻ RC26 · RN26)', 'Recipient (Phone / Email / Card Code)')}
            </label>
            <input
              type="text"
              required
              value={recipientQuery}
              onChange={(e) => setRecipientQuery(e.target.value)}
              placeholder="VD: 0909123456, banbe@gmail.com hoặc RN26-8821"
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0D1511] text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-[#202020]/75 dark:text-white/75">
                {t('Số điểm muốn tặng (20 – 5.000)', 'Points to Gift (20 – 5,000)')}
              </label>
              <span className="font-mono text-[#00552B] dark:text-[#C6A667] font-semibold tabular-nums">
                ≈ {(points * 100).toLocaleString('vi-VN')}₫
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_POINTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPoints(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                    points === p
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#F8F5EF] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12 text-[#202020]/75 dark:text-white/75'
                  }`}
                >
                  {p} pts
                </button>
              ))}
              <input
                type="number"
                min={20}
                max={5000}
                value={points}
                onChange={(e) => setPoints(Math.max(20, Math.min(5000, Number(e.target.value) || 20)))}
                className="w-24 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202020]/75 dark:text-white/75 mb-1">
              {t('Lời nhắn mời cà phê (tùy chọn)', 'Gift Note (optional)')}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('VD: Mời bạn ly Phin Sữa Đá sáng nay nhé!', 'e.g., Coffee on me this morning!')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0D1511] text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || availablePoints < 20}
            className="w-full py-2.5 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-[#C6A667]" />
            <span>
              {submitting
                ? t('Đang chuyển điểm...', 'Sending points...')
                : t(`Gửi tặng ${points.toLocaleString('vi-VN')} điểm ROAR ngay`, `Send ${points.toLocaleString('en-US')} ROAR Points`)}
            </span>
          </button>
        </form>

        <div className="lg:col-span-6 space-y-2.5">
          <p className="text-xs font-bold text-[#111111] dark:text-white">
            {t('Lịch sử tặng & nhận điểm gần đây', 'Recent P2P Transfers')}
          </p>
          {transfers.length === 0 ? (
            <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0D1511] p-4 text-xs text-[#202020]/65 dark:text-white/65">
              {t(
                'Chưa có giao dịch chuyển điểm nào. Bạn có thể dùng điểm tích lũy từ đơn hàng hoặc mini-game để mời cà phê bạn bè ngay lập tức!',
                'No transfers yet. Share points earned from orders or mini-games with friends anytime!'
              )}
            </div>
          ) : (
            <div className="divide-y divide-[#202020]/8 dark:divide-white/8 border border-[#202020]/10 dark:border-white/10 rounded-xl overflow-hidden">
              {transfers.slice(0, 6).map((tx) => (
                <div key={tx.id} className="p-3 bg-[#F8F5EF]/60 dark:bg-[#0D1511]/60 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex items-start gap-2">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        tx.direction === 'received'
                          ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0AD]'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {tx.direction === 'received' ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#111111] dark:text-white truncate">
                        {tx.direction === 'received' ? t('Nhận từ', 'From') : t('Tặng cho', 'To')} {tx.counterpartyName}
                      </p>
                      <p className="text-[11px] text-[#202020]/60 dark:text-white/60 truncate">
                        {tx.refCode} · {tx.note || tx.createdAt.slice(0, 10)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono font-bold tabular-nums shrink-0 ${
                      tx.direction === 'received' ? 'text-[#00552B] dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {tx.direction === 'received' ? '+' : '-'}
                    {tx.points.toLocaleString('vi-VN')} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

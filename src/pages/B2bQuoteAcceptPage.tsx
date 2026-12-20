import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Coffee,
  MapPin,
  Package,
  QrCode,
  ShieldCheck,
} from 'lucide-react';

interface PublicQuote {
  code: string;
  customerName: string;
  phoneMasked: string;
  deliveryAddress: string;
  lines: Array<{
    sku: string;
    productName: string;
    unit: string;
    qty: number;
    unitPriceVnd: number;
    discountPct: number;
    lineTotalVnd: number;
  }>;
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  validUntil: string;
  note: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  vietQrUrl: string;
  status: 'pending' | 'accepted' | 'expired';
  acceptedOrderCode: string | null;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} ₫`;

export const B2bQuoteAcceptPage: React.FC = () => {
  const { token = '' } = useParams<{ token: string }>();
  const [quote, setQuote] = useState<PublicQuote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [acceptedCode, setAcceptedCode] = useState<string>('');
  const [activeQrUrl, setActiveQrUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetch(`/api/public/quotes/${encodeURIComponent(token)}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!active) return;
        if (!r.ok || !d?.quote) {
          setError(d.error || 'Không tìm thấy hoặc link báo giá đã hết hạn.');
          return;
        }
        setQuote(d.quote as PublicQuote);
        setDeliveryAddress(d.quote.deliveryAddress || '');
        setActiveQrUrl(d.quote.vietQrUrl || '');
        if (d.quote.acceptedOrderCode) {
          setAcceptedCode(d.quote.acceptedOrderCode);
        }
      })
      .catch(() => {
        if (active) setError('Không thể kết nối máy chủ, vui lòng thử lại.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quote) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/public/quotes/${encodeURIComponent(token)}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deliveryAddress: deliveryAddress.trim(), note: note.trim() }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d?.ok) {
        setError(d.error || 'Không thể chốt báo giá.');
        return;
      }
      setAcceptedCode(d.orderCode || '');
      if (d.vietQrUrl) setActiveQrUrl(d.vietQrUrl);
      setQuote((prev) => (prev ? { ...prev, status: 'accepted', acceptedOrderCode: d.orderCode || null } : prev));
    } catch {
      setError('Lỗi kết nối khi chốt đơn.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
        Đang tải báo giá điện tử ROAR COFFEE...
      </div>
    );
  }

  if (error && !quote) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
          <div className="font-bold">{error}</div>
          <Link to="/orders/track" className="mt-4 inline-block rounded-lg bg-[#00552B] px-4 py-2 text-xs font-semibold text-white">
            Về cổng tra cứu đơn hàng
          </Link>
        </div>
      </div>
    );
  }

  if (!quote) return null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
      <div className="overflow-hidden rounded-2xl border border-[#202020]/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#13201A]">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 bg-[#0D1B14] px-6 py-5 text-[#F8F5EF]">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C6A667]">
              <Coffee className="h-3.5 w-3.5" />
              <span>Báo giá sỉ B2B · ROAR COFFEE®</span>
            </div>
            <h1 className="mt-1 text-xl font-bold">
              {quote.code} — {quote.customerName}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-white/75">
              <span>{quote.phoneMasked}</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#C6A667]" />
                Hiệu lực đến {new Date(quote.validUntil).toLocaleDateString('vi-VN')}
              </span>
            </div>
          </div>

          <span
            className={`rounded-lg px-3 py-1 text-xs font-bold ${
              quote.status === 'accepted'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                : quote.status === 'expired'
                  ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                  : 'bg-[#C6A667]/20 text-[#F3D79B] border border-[#C6A667]/40'
            }`}
          >
            {quote.status === 'accepted'
              ? `Đã chốt (${acceptedCode || quote.acceptedOrderCode})`
              : quote.status === 'expired'
                ? 'Đã hết hiệu lực'
                : 'Chờ xác nhận chốt đơn'}
          </span>
        </div>

        <div className="grid gap-6 p-6 lg:grid-cols-[1fr_290px]">
          {/* Line items & Accept */}
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-[#202020]/10 dark:border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6F4EE] text-[#202020]/75 dark:bg-[#0D1712] dark:text-white/75">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Sản phẩm</th>
                    <th className="px-3 py-2 text-center font-semibold">SL</th>
                    <th className="px-3 py-2 text-right font-semibold">Đơn giá</th>
                    <th className="px-3 py-2 text-right font-semibold">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]/10 dark:divide-white/10">
                  {quote.lines.map((l, idx) => (
                    <tr key={`${l.sku}_${idx}`}>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-[#202020] dark:text-white">{l.productName}</div>
                        <div className="text-[11px] text-[#202020]/55 dark:text-white/55">
                          SKU: {l.sku} {l.discountPct > 0 ? `· CK ${l.discountPct}%` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        {l.qty} {l.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtVnd(l.unitPriceVnd)}</td>
                      <td className="px-3 py-2.5 text-right font-semibold whitespace-nowrap text-[#00552B] dark:text-[#C6A667]">
                        {fmtVnd(l.lineTotalVnd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1 rounded-xl bg-[#FAF9F5] p-4 text-xs dark:bg-[#0D1712]">
              <div className="flex justify-between text-[#202020]/70 dark:text-white/70">
                <span>Tạm tính</span>
                <span>{fmtVnd(quote.subtotalVnd)}</span>
              </div>
              {quote.discountVnd > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Chiết khấu ưu đãi B2B</span>
                  <span>-{fmtVnd(quote.discountVnd)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#202020]/10 pt-2 text-base font-bold text-[#00552B] dark:border-white/10 dark:text-[#C6A667]">
                <span>Tổng thanh toán</span>
                <span>{fmtVnd(quote.totalVnd)}</span>
              </div>
            </div>

            {quote.note && (
              <div className="rounded-lg border border-[#C6A667]/30 bg-[#C6A667]/10 px-3 py-2 text-xs text-[#202020] dark:text-[#F3D79B]">
                <strong>Ghi chú từ kinh doanh:</strong> {quote.note}
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            {quote.status === 'accepted' ? (
              <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>Đã chốt đơn hàng {acceptedCode || quote.acceptedOrderCode}!</span>
                </div>
                <p>
                  Quý khách vui lòng quét mã VietQR bên cạnh với đúng nội dung chuyển khoản để hệ thống tự động đối soát và ưu tiên rang xay.
                </p>
                <Link
                  to="/orders/track?tab=b2b"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] px-3 py-1.5 font-semibold text-white"
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>Theo dõi tiến độ đơn hàng</span>
                </Link>
              </div>
            ) : quote.status === 'pending' ? (
              <form onSubmit={handleAccept} className="space-y-3 rounded-xl border border-[#202020]/10 p-4 dark:border-white/10">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#202020] dark:text-white">
                  <MapPin className="h-3.5 w-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>Xác nhận địa chỉ giao &amp; chốt đơn</span>
                </div>
                <input
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Địa chỉ nhận hàng chính xác (quán / kho)"
                  className="w-full rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs focus:border-[#00552B] focus:outline-none dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
                />
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ghi chú thêm (cỡ xay, giờ nhận hàng...)"
                  className="w-full rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs focus:border-[#00552B] focus:outline-none dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#00552B] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#003D25] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Đang tạo đơn hàng...' : `Chốt đơn ngay · ${fmtVnd(quote.totalVnd)}`}
                </button>
                <div className="flex items-center justify-center gap-1 text-[11px] text-[#202020]/55 dark:text-white/55">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>Báo giá được bảo vệ bằng chữ ký xác thực từ máy chủ</span>
                </div>
              </form>
            ) : null}
          </div>

          {/* VietQR Payment Card */}
          <div className="flex flex-col items-center rounded-xl border border-[#202020]/10 bg-[#FAF9F5] p-4 text-center dark:border-white/10 dark:bg-[#0D1712]">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
              <QrCode className="h-4 w-4" />
              <span>Thanh toán VietQR nhanh</span>
            </div>
            {activeQrUrl && (
              <img
                src={activeQrUrl}
                alt={`Mã VietQR cho ${acceptedCode || quote.code}`}
                className="mt-3 w-full max-w-[230px] rounded-xl border border-[#202020]/10 bg-white p-2"
              />
            )}
            <div className="mt-3 space-y-1 text-xs text-[#202020]/80 dark:text-white/80">
              <div className="font-bold">{quote.bankCode} — {quote.accountNumber}</div>
              <div>{quote.accountName}</div>
              <div className="font-semibold text-[#00552B] dark:text-[#C6A667]">
                Nội dung CK: ROAR {acceptedCode || quote.code}
              </div>
              <div className="font-bold text-sm">{fmtVnd(quote.totalVnd)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default B2bQuoteAcceptPage;

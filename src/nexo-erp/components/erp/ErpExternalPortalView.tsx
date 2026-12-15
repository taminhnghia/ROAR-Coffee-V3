import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Landmark,
  Printer,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';
import {
  buildPrintableHtmlDocument,
  buildVietQrImageUrl,
  DEFAULT_NEXO_PRINT_BRAND,
  executeIframePrint,
} from '../../utils/erpPrintConfig';
import type { ErpPortalDocumentPayload } from '../../utils/erpPortalShare';

interface ErpExternalPortalViewProps {
  payload: ErpPortalDocumentPayload;
  onExitPreview?: () => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

export const ErpExternalPortalView: React.FC<ErpExternalPortalViewProps> = ({
  payload,
  onExitPreview,
}) => {
  const ackStorageKey = `nexo_portal_ack_${payload.code}`;
  const [ackInfo, setAckInfo] = useState<{ at: string; note: string } | null>(() => {
    try {
      const raw = window.localStorage.getItem(ackStorageKey);
      return raw ? (JSON.parse(raw) as { at: string; note: string }) : null;
    } catch {
      return null;
    }
  });
  const [ackNote, setAckNote] = useState('');
  const [copiedBank, setCopiedBank] = useState(false);

  const showVietQr =
    payload.brand.showVietQr &&
    payload.remainingVnd > 0 &&
    payload.docType !== 'po' &&
    Boolean(payload.brand.bankAccountNo);

  const vietQrUrl = useMemo(() => {
    if (!showVietQr) return '';
    return buildVietQrImageUrl(
      payload.brand,
      payload.remainingVnd,
      `TT ${payload.code}`
    );
  }, [payload, showVietQr]);

  const handleConfirmAck = () => {
    const record = {
      at: new Date().toISOString(),
      note: ackNote.trim() || 'Đã kiểm tra thông tin đơn hàng & xác nhận chính xác.',
    };
    setAckInfo(record);
    try {
      window.localStorage.setItem(ackStorageKey, JSON.stringify(record));
    } catch {
      // ignore
    }
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(payload.brand.bankAccountNo || '');
      setCopiedBank(true);
      window.setTimeout(() => setCopiedBank(false), 1800);
    } catch {
      // ignore
    }
  };

  const handlePrintPortal = () => {
    const rows = payload.lines
      .map(
        (l, idx) => `<tr>
          <td>${idx + 1}</td>
          <td><strong>${l.sku}</strong> — ${l.name}</td>
          <td>${l.unit}</td>
          <td class="num">${l.qty.toLocaleString('vi-VN')}${l.bonusQty ? ` (+${l.bonusQty})` : ''}</td>
          <td class="num">${fmtVnd(l.unitPriceVnd)}</td>
          <td class="num"><strong>${fmtVnd(l.lineTotalVnd)}</strong></td>
        </tr>`
      )
      .join('');
    const body = `
      <h1>${payload.title}</h1>
      <div class="info-grid">
        <div class="info-row"><span class="info-label">Mã chứng từ:</span><span class="info-val">${payload.code}</span></div>
        <div class="info-row"><span class="info-label">${payload.partnerRoleLabel}:</span><span class="info-val">${payload.partnerName}</span></div>
        <div class="info-row"><span class="info-label">Ngày lập:</span><span class="info-val">${payload.date}</span></div>
        <div class="info-row"><span class="info-label">Hạn thanh toán / giao:</span><span class="info-val">${payload.dueDate || '—'}</span></div>
      </div>
      <table>
        <thead>
          <tr><th>STT</th><th>Nội dung / Sản phẩm</th><th>ĐVT</th><th class="num">SL</th><th class="num">Đơn giá</th><th class="num">Thành tiền</th></tr>
        </thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr class="total-row"><td colspan="5">TỔNG GIÁ TRỊ / CÒN PHẢI THANH TOÁN</td><td class="num">${fmtVnd(payload.totalVnd)} / ${fmtVnd(payload.remainingVnd)}</td></tr>
        </tfoot>
      </table>`;
    const html = buildPrintableHtmlDocument(
      `Portal_${payload.code}`,
      body,
      'A4',
      {
        ...DEFAULT_NEXO_PRINT_BRAND,
        ...payload.brand,
      },
      'portrait',
      'standard',
      {
        vietQrAmountVnd: showVietQr ? payload.remainingVnd : 0,
        vietQrMemo: `TT ${payload.code}`,
      }
    );
    executeIframePrint(html);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Clean Top Portal Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/nexo-logo.png"
              alt="Logo"
              className="h-8 w-8 rounded-lg object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {payload.brand.companyName}
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                Cổng Tra cứu Chứng từ Đối tác · MST {payload.brand.taxCode}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onExitPreview && (
              <button
                type="button"
                onClick={onExitPreview}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Về NEXO ERP
              </button>
            )}
            <button
              type="button"
              onClick={handlePrintPortal}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              <Printer className="h-3.5 w-3.5" />
              In / Lưu PDF
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-5">
        {/* Document Hero & Progress */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {payload.code}
                </span>
                <span>·</span>
                <span>Ngày lập {payload.date}</span>
                {payload.dueDate && (
                  <>
                    <span>·</span>
                    <span>Hạn {payload.dueDate}</span>
                  </>
                )}
              </div>
              <h1 className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                {payload.title}
              </h1>
              <p className="mt-1 text-xs font-medium text-sky-700 dark:text-sky-400">
                Trạng thái hiện tại: {payload.statusLabel}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-[11px] text-slate-500">
                {payload.remainingVnd > 0 ? 'Còn lại cần thanh toán' : 'Tổng giá trị chứng từ'}
              </div>
              <div className="mt-0.5 font-mono-num text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {fmtVnd(payload.remainingVnd > 0 ? payload.remainingVnd : payload.totalVnd)}
              </div>
              {payload.paidVnd > 0 && (
                <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 font-mono-num">
                  Đã thanh toán: {fmtVnd(payload.paidVnd)} / {fmtVnd(payload.totalVnd)}
                </div>
              )}
            </div>
          </div>

          {/* Progress Track */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {payload.stageLabels.map((lbl, idx) => {
              const done = idx <= payload.stageIndex;
              return (
                <div
                  key={lbl}
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    done
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50/60 text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span className="font-mono-num">{idx + 1}.</span>
                    <span className="truncate">{lbl}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Partner Metadata */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs pt-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-[11px] text-slate-500">{payload.partnerRoleLabel}</div>
              <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                {payload.partnerName}
              </div>
              {payload.partnerPhone && (
                <div className="text-[11px] text-slate-500">{payload.partnerPhone}</div>
              )}
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Kho / Điểm giao nhận</div>
              <div className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                {payload.warehouseName || 'Theo thỏa thuận chứng từ'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Đầu mối phụ trách</div>
              <div className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                {payload.ownerName || payload.brand.companyName}
              </div>
              <div className="text-[11px] text-slate-500">{payload.brand.phone}</div>
            </div>
          </div>
        </section>

        {/* Line Items + Dynamic VietQR */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section
            className={`${
              showVietQr ? 'lg:col-span-8' : 'lg:col-span-12'
            } rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900`}
          >
            <div className="border-b border-slate-200 px-5 py-3 text-xs font-bold text-slate-900 dark:border-slate-800 dark:text-white">
              Chi tiết hàng hóa & khoản mục ({payload.lines.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Sản phẩm / Khoản mục</th>
                    <th className="px-3 py-2.5 text-right">SL</th>
                    <th className="px-3 py-2.5 text-right">Đơn giá</th>
                    <th className="px-4 py-2.5 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payload.lines.map((l, idx) => (
                    <tr key={`${l.sku}_${idx}`}>
                      <td className="px-4 py-3">
                        <div className="font-mono-num text-[11px] text-slate-500">{l.sku}</div>
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {l.name}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums whitespace-nowrap">
                        {l.qty.toLocaleString('vi-VN')} {l.unit}
                        {l.bonusQty && l.bonusQty > 0 ? (
                          <div className="text-[10px] text-emerald-600">
                            +{l.bonusQty} KM
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums whitespace-nowrap">
                        {fmtVnd(l.unitPriceVnd)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num font-semibold tabular-nums whitespace-nowrap">
                        {fmtVnd(l.lineTotalVnd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 text-xs space-y-1.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Tạm tính</span>
                <span className="font-mono-num tabular-nums">{fmtVnd(payload.subtotalVnd)}</span>
              </div>
              {payload.discountVnd > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Chiết khấu thương mại</span>
                  <span className="font-mono-num tabular-nums">-{fmtVnd(payload.discountVnd)}</span>
                </div>
              )}
              {payload.taxVnd > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Thuế GTGT</span>
                  <span className="font-mono-num tabular-nums">{fmtVnd(payload.taxVnd)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                <span>TỔNG CỘNG</span>
                <span className="font-mono-num tabular-nums">{fmtVnd(payload.totalVnd)}</span>
              </div>
            </div>
            {payload.note && (
              <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                <strong className="text-slate-800 dark:text-slate-100">Ghi chú: </strong>
                {payload.note}
              </div>
            )}
          </section>

          {showVietQr && (
            <aside className="lg:col-span-4 rounded-2xl border border-sky-200 bg-white p-5 space-y-3.5 dark:border-sky-900/60 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-900 dark:text-sky-300">
                <Landmark className="h-4 w-4 text-sky-600" />
                Thanh toán nhanh qua VietQR 24/7
              </div>
              <div className="flex justify-center rounded-xl border border-slate-200 bg-white p-3">
                <img
                  src={vietQrUrl}
                  alt="Mã VietQR thanh toán"
                  className="h-52 w-52 object-contain"
                />
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Ngân hàng:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {payload.brand.bankName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Số tài khoản:</span>
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    className="inline-flex items-center gap-1 font-mono-num font-bold text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                  >
                    {payload.brand.bankAccountNo}
                    {copiedBank ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Chủ TK:</span>
                  <span className="font-semibold text-right text-slate-900 dark:text-white">
                    {payload.brand.bankAccountName}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Số tiền:</span>
                  <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                    {fmtVnd(payload.remainingVnd)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Nội dung CK:</span>
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                    TT {payload.code}
                  </span>
                </div>
              </div>
            </aside>
          )}
        </div>

        {/* Partner Confirmation Banner */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          {ackInfo ? (
            <div className="flex items-start gap-3 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
              <div>
                <div className="font-bold text-sm">
                  Đối tác đã xác nhận thông tin chứng từ {payload.code}
                </div>
                <div className="mt-0.5 text-slate-600 dark:text-slate-300">
                  Thời điểm: {new Date(ackInfo.at).toLocaleString('vi-VN')} · Ghi chú: {ackInfo.note}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-xs">
                <ShieldCheck className="h-4.5 w-4.5 text-slate-500 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Xác nhận đã kiểm tra chứng từ này
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Bấm xác nhận sau khi đối chiếu số lượng, đơn giá và điều khoản thanh toán.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={ackNote}
                  onChange={(e) => setAckNote(e.target.value)}
                  placeholder="Ghi chú xác nhận (tùy chọn)..."
                  className="h-9 w-56 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={handleConfirmAck}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Xác nhận chứng từ
                </button>
              </div>
            </div>
          )}
        </section>

        <footer className="pb-6 text-center text-[11px] text-slate-400">
          {payload.brand.companyName} · {payload.brand.address} · Liên kết được tạo lúc{' '}
          {new Date(payload.sharedAt).toLocaleString('vi-VN')}
        </footer>
      </main>
    </div>
  );
};

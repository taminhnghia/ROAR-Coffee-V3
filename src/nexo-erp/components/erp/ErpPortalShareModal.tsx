import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Link2,
  QrCode,
  Share2,
  X,
} from 'lucide-react';
import {
  buildPortalShareUrl,
  type ErpPortalDocumentPayload,
} from '../../utils/erpPortalShare';
import { buildCompactQrSvg } from '../../utils/erpPrintConfig';
import { ErpExternalPortalView } from './ErpExternalPortalView';

interface ErpPortalShareModalProps {
  payload: ErpPortalDocumentPayload | null;
  onClose: () => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

export const ErpPortalShareModal: React.FC<ErpPortalShareModalProps> = ({
  payload,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [previewFull, setPreviewFull] = useState(false);

  const shareUrl = useMemo(
    () => (payload ? buildPortalShareUrl(payload) : ''),
    [payload]
  );

  const qrSvg = useMemo(
    () => (shareUrl ? buildCompactQrSvg(shareUrl, 128) : ''),
    [shareUrl]
  );

  if (!payload) return null;

  if (previewFull) {
    return (
      <div className="fixed inset-0 z-[95] overflow-y-auto bg-slate-50 dark:bg-slate-950">
        <ErpExternalPortalView
          payload={payload}
          onExitPreview={() => setPreviewFull(false)}
        />
      </div>
    );
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback select
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Share2 className="h-4 w-4 text-sky-600 shrink-0" />
            <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
              Chia sẻ Cổng Tra cứu Đối tác — {payload.code}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chia sẻ Portal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900 dark:text-white">
                {payload.partnerName}
              </span>
              <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                {fmtVnd(payload.totalVnd)}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {payload.title} · Trạng thái: {payload.statusLabel}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
              Liên kết Portal gửi Zalo / Email cho {payload.partnerRoleLabel} (không cần đăng nhập ERP)
            </label>
            <div className="flex items-center gap-1.5">
              <div className="flex h-9 flex-1 items-center gap-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950">
                <Link2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                  className="w-full bg-transparent font-mono-num text-[11px] text-slate-700 focus:outline-none dark:text-slate-300"
                />
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Đã chép' : 'Sao chép'}
              </button>
            </div>
          </div>

          {/* QR preview + Action */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
            <div className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5">
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`}
                alt={`Mã QR truy cập Portal ${payload.code}`}
                className="h-28 w-28 object-contain"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <QrCode className="h-3.5 w-3.5 text-sky-600" />
                Trải nghiệm xem trực tiếp trên điện thoại
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Đối tác có thể theo dõi tiến độ giao hàng, quét mã VietQR chuyển khoản đúng số tiền & nội dung, và tải bản PDF chứng từ.
              </p>
              <button
                type="button"
                onClick={() => setPreviewFull(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 text-xs font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
              >
                <Eye className="h-3.5 w-3.5" />
                Xem thử giao diện Khách hàng
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

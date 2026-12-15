import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Eraser,
  FileSignature,
  Link2,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { AdaptiveLogo } from '../components/AdaptiveLogo';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { NEW_CORPORATE_GIFT_BOXES } from '../data/corporateGiftBoxes';
import type { ESignProposalRecord } from '../lib/staticEnterpriseRuntime';

interface DraftLineItem {
  id: string;
  sku: string;
  name: string;
  unit: string;
  qty: number;
  unitPriceVnd: number;
}

export const ProposalSignPage: React.FC = () => {
  const { code } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const { lang, t, localePath } = useI18n();
  const { apiFetch, formatPrice, showToast } = useStore();

  // ---- VIEW MODE: Specific Proposal (/de-xuat/:code) ----
  const [proposal, setProposal] = useState<ESignProposalRecord | null>(null);
  const [loadingProp, setLoadingProp] = useState(Boolean(code));
  const [propError, setPropError] = useState('');

  // Signature Pad state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [signerName, setSignerName] = useState('');
  const [signerTitle, setSignerTitle] = useState('');
  const [signerTaxId, setSignerTaxId] = useState('');
  const [signing, setSigning] = useState(false);

  // ---- BUILDER MODE (/bao-gia-dien-tu) ----
  const [recentProposals, setRecentProposals] = useState<ESignProposalRecord[]>([]);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [title, setTitle] = useState(
    t('Báo Giá Cung Ứng Cà Phê & Quà Tặng Doanh Nghiệp ROAR', 'ROAR Coffee & Corporate Gifting Proposal')
  );
  const [clientCompany, setClientCompany] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientTaxId, setClientTaxId] = useState('');
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [discountVnd, setDiscountVnd] = useState(0);
  const [notes, setNotes] = useState(
    t(
      'Báo giá đã bao gồm tư vấn đóng gói logo ROAR Coffee & hỗ trợ xuất hóa đơn VAT. Giao hàng toàn quốc trong 2–4 ngày làm việc sau khi ký xác nhận.',
      'Pricing includes ROAR Coffee branded packaging & VAT invoice support. Nationwide dispatch within 2–4 business days after e-signature.'
    )
  );
  const [items, setItems] = useState<DraftLineItem[]>([
    {
      id: 'init-1',
      sku: NEW_CORPORATE_GIFT_BOXES[0].sku,
      name: NEW_CORPORATE_GIFT_BOXES[0].nameVi,
      unit: 'Hộp',
      qty: 10,
      unitPriceVnd: NEW_CORPORATE_GIFT_BOXES[0].priceVnd,
    },
  ]);
  const [creating, setCreating] = useState(false);

  // Load proposal if viewing /:code, or load builder data
  useEffect(() => {
    if (code) {
      setLoadingProp(true);
      setPropError('');
      apiFetch(`/api/proposals/${encodeURIComponent(code)}`)
        .then(async (res) => {
          const d = await res.json().catch(() => ({}));
          if (!res.ok || !d.proposal) {
            setPropError(d.error || t('Không tìm thấy báo giá này.', 'Proposal not found.'));
            setProposal(null);
          } else {
            setProposal(d.proposal);
            setSignerName(d.proposal.client_name || '');
            setSignerTaxId(d.proposal.client_tax_id || '');
          }
        })
        .catch(() => setPropError(t('Lỗi tải dữ liệu báo giá.', 'Failed to load proposal.')))
        .finally(() => setLoadingProp(false));
      return;
    }

    // Builder mode: read optional prefill from Corporate Gifts / Multi-Address builder
    try {
      const rawPrefill = window.sessionStorage.getItem('roar_proposal_prefill');
      if (rawPrefill) {
        const pre = JSON.parse(rawPrefill);
        if (pre.title) setTitle(String(pre.title));
        if (pre.clientCompany) setClientCompany(String(pre.clientCompany));
        if (pre.clientName) setClientName(String(pre.clientName));
        if (pre.clientEmail) setClientEmail(String(pre.clientEmail));
        if (pre.clientPhone) setClientPhone(String(pre.clientPhone));
        if (typeof pre.discountVnd === 'number') setDiscountVnd(Math.max(0, pre.discountVnd));
        if (pre.notes) setNotes(String(pre.notes));
        if (Array.isArray(pre.items) && pre.items.length > 0) {
          setItems(
            pre.items.map((it: any, idx: number) => ({
              id: `pre-${idx}-${Date.now()}`,
              sku: String(it.sku || ''),
              name: String(it.name || ''),
              unit: String(it.unit || 'Hộp'),
              qty: Math.max(1, Number(it.qty || 1)),
              unitPriceVnd: Math.max(0, Number(it.unitPriceVnd || 0)),
            }))
          );
        }
        window.sessionStorage.removeItem('roar_proposal_prefill');
      }
    } catch {
      // ignore
    }

    apiFetch('/api/proposals')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.proposals) setRecentProposals(d.proposals);
      })
      .catch(() => {});

    fetchProductsWithFallback()
      .then((list) => {
        if (Array.isArray(list)) setCatalog(list.filter((p) => p.status !== 'draft'));
      })
      .catch(() => {});
  }, [code]);

  // Signature pad pointer handlers
  const getCanvasPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleSigDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pos = getCanvasPos(e);
    ctx.strokeStyle = '#003D25';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setHasStroke(true);
  };

  const handleSigMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getCanvasPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const handleSigUp = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const handleSubmitSignature = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposal || !canvasRef.current) return;
    if (!signerName.trim() || !hasStroke) {
      showToast(t('Vui lòng nhập họ tên và ký chữ ký lên khung.', 'Please enter your name and draw your signature.'));
      return;
    }
    setSigning(true);
    try {
      const signatureDataUrl = canvasRef.current.toDataURL('image/png');
      const res = await apiFetch(`/api/proposals/${encodeURIComponent(proposal.code)}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signerName: signerName.trim(),
          signerTitle: signerTitle.trim(),
          clientTaxId: signerTaxId.trim(),
          signatureDataUrl,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể ký xác nhận lúc này.', 'Unable to complete signature.'));
        return;
      }
      setProposal(d.proposal);
      showToast(t('Đã ký xác nhận điện tử thành công! Đề xuất đã được khóa dấu thời gian.', 'Proposal electronically signed and locked!'));
    } finally {
      setSigning(false);
    }
  };

  const copyProposalLink = async (propCode: string) => {
    const url = `${window.location.origin}/de-xuat/${propCode}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(t(`Đã sao chép link ký báo giá: ${url}`, `Copied proposal link: ${url}`));
    } catch {
      showToast(url);
    }
  };

  // ---- RENDER SPECIFIC PROPOSAL VIEW (/de-xuat/:code) ----
  if (code) {
    if (loadingProp) {
      return (
        <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[#202020]/65 dark:text-[#F1EFEA]/65">
          {t('Đang tải hồ sơ báo giá điện tử...', 'Loading E-Sign proposal...')}
        </div>
      );
    }

    if (propError || !proposal) {
      return (
        <div className="max-w-lg mx-auto px-6 py-16 text-center space-y-4">
          <h1 className="text-xl font-bold">{propError || t('Không tìm thấy báo giá', 'Proposal not found')}</h1>
          <Link
            to={localePath('/bao-gia-dien-tu')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold"
          >
            <FileSignature className="w-4 h-4" />
            <span>{t('Tạo Báo Giá Điện Tử Mới', 'Create New E-Sign Proposal')}</span>
          </Link>
        </div>
      );
    }

    const isSigned = proposal.status === 'signed';

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Top Action Strip (hidden on print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link
            to={localePath('/bao-gia-dien-tu')}
            className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
          >
            ← {t('Quay lại Trình tạo Báo giá', 'Back to Proposal Builder')}
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copyProposalLink(proposal.code)}
              className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{t('Chép link gửi đối tác', 'Copy Share Link')}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('In / Lưu PDF', 'Print / Save PDF')}</span>
            </button>
          </div>
        </div>

        {/* Branded Formal Proposal Sheet */}
        <article className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/15 dark:border-[#C6A667]/30 overflow-hidden shadow-md">
          {/* Letterhead */}
          <div className="bg-[#003D25] text-[#F8F5EF] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#C6A667]">
            <div className="space-y-2">
              <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="xs" />
              <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987]">
                ROAR COFFEE VIETNAM · COMMERCIAL E-SIGN PROPOSAL
              </p>
              <h1 className="text-xl sm:text-2xl font-bold text-white">{proposal.title}</h1>
            </div>
            <div className="text-left sm:text-right space-y-1 shrink-0 font-mono text-xs">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  isSigned
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                    : 'bg-[#C6A667]/20 text-[#F3D79B] border border-[#C6A667]/40'
                }`}
              >
                {isSigned ? <CheckCircle2 className="w-3.5 h-3.5" /> : <FileSignature className="w-3.5 h-3.5" />}
                <span>{isSigned ? t('ĐÃ KÝ XÁC NHẬN ĐIỆN TỬ', 'ELECTRONICALLY SIGNED') : t('CHỜ KÝ XÁC NHẬN', 'AWAITING E-SIGNATURE')}</span>
              </span>
              <p className="text-[#E6C987] font-bold pt-1">{proposal.code}</p>
              {proposal.valid_until && (
                <p className="text-white/70 text-[11px]">
                  {t('Hiệu lực đến:', 'Valid until:')} {proposal.valid_until}
                </p>
              )}
            </div>
          </div>

          {/* Client & Party Details */}
          <div className="p-6 sm:p-8 space-y-6 text-xs sm:text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
              <div className="space-y-1">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold">
                  {t('BÊN ĐỀ XUẤT / CUNG ỨNG', 'ISSUER / SUPPLIER')}
                </p>
                <p className="font-bold">ROAR COFFEE VIETNAM</p>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  roarcoffee.vn · b2b@roarcoffee.vn
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold">
                  {t('BÊN NHẬN BÁO GIÁ / ĐỐI TÁC', 'CLIENT / RECIPIENT')}
                </p>
                <p className="font-bold">{proposal.client_company || proposal.client_name || t('Quý Đối Tác', 'Valued Partner')}</p>
                <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">
                  {[proposal.client_name, proposal.client_phone, proposal.client_email].filter(Boolean).join(' · ') || '—'}
                </p>
                {proposal.client_tax_id && (
                  <p className="text-xs font-mono text-[#202020]/70 dark:text-[#F1EFEA]/70">
                    MST / Tax ID: {proposal.client_tax_id}
                  </p>
                )}
              </div>
            </div>

            {/* Itemized Table */}
            <div className="overflow-x-auto rounded-xl border border-[#202020]/12 dark:border-white/12">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#003D25]/8 dark:bg-white/5 text-[11px] font-mono uppercase text-[#003D25] dark:text-[#E6C987]">
                    <th className="p-3">#</th>
                    <th className="p-3">{t('Hạng mục / SKU', 'Item / SKU')}</th>
                    <th className="p-3 text-center">{t('ĐVT', 'Unit')}</th>
                    <th className="p-3 text-right">{t('SL', 'Qty')}</th>
                    <th className="p-3 text-right">{t('Đơn giá', 'Unit Price')}</th>
                    <th className="p-3 text-right">{t('Thành tiền', 'Total')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]/10 dark:divide-white/10">
                  {(proposal.items || []).map((it, idx) => (
                    <tr key={`${it.sku}-${idx}`}>
                      <td className="p-3 font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60">{idx + 1}</td>
                      <td className="p-3">
                        <p className="font-semibold">{it.name}</p>
                        {it.sku && <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">{it.sku}</p>}
                      </td>
                      <td className="p-3 text-center">{it.unit}</td>
                      <td className="p-3 text-right font-mono tabular-nums">{it.qty}</td>
                      <td className="p-3 text-right font-mono tabular-nums">{formatPrice(it.unitPriceVnd)}</td>
                      <td className="p-3 text-right font-mono font-bold tabular-nums">{formatPrice(it.lineTotalVnd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Summary */}
            <div className="flex flex-col items-end space-y-1.5 text-sm">
              <div className="w-full sm:w-80 flex justify-between">
                <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Tạm tính:', 'Subtotal:')}</span>
                <span className="font-mono font-semibold tabular-nums">{formatPrice(proposal.subtotal_vnd)}</span>
              </div>
              {proposal.discount_vnd > 0 && (
                <div className="w-full sm:w-80 flex justify-between text-emerald-700 dark:text-emerald-300">
                  <span>{t('Chiết khấu ưu đãi:', 'Corporate Discount:')}</span>
                  <span className="font-mono font-semibold tabular-nums">-{formatPrice(proposal.discount_vnd)}</span>
                </div>
              )}
              <div className="w-full sm:w-80 flex justify-between pt-2 border-t border-[#202020]/15 dark:border-white/15 text-base font-bold text-[#00552B] dark:text-[#E6C987]">
                <span>{t('TỔNG GIÁ TRỊ ĐỀ XUẤT:', 'GRAND TOTAL:')}</span>
                <span className="font-mono tabular-nums">{formatPrice(proposal.total_vnd)}</span>
              </div>
            </div>

            {proposal.notes && (
              <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 text-xs leading-relaxed">
                <p className="font-bold mb-1">{t('Điều khoản & Ghi chú thương mại:', 'Commercial Terms & Notes:')}</p>
                <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80 whitespace-pre-line">{proposal.notes}</p>
              </div>
            )}

            {/* E-Signature Block */}
            {isSigned ? (
              <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="space-y-1.5">
                  <p className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{t('CHỨNG THỰC KÝ XÁC NHẬN ĐIỆN TỬ', 'VERIFIED E-SIGNATURE RECORD')}</span>
                  </p>
                  <p className="text-sm font-bold">{proposal.signer_name}</p>
                  {proposal.signer_title && <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">{proposal.signer_title}</p>}
                  <p className="text-[11px] font-mono text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {t('Thời gian ký:', 'Signed at:')} {proposal.signed_at} UTC
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-emerald-500/30 p-3 flex flex-col items-center justify-center">
                  {proposal.signature_data_url && (
                    <img
                      src={proposal.signature_data_url}
                      alt="Electronic Signature"
                      className="max-h-28 object-contain"
                    />
                  )}
                  <span className="text-[10px] font-mono text-emerald-700 mt-1">{proposal.code} · SIGNED</span>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitSignature}
                className="p-5 rounded-2xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/30 dark:border-[#C6A667]/35 space-y-4 print:hidden"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-1.5">
                      <FileSignature className="w-4 h-4" />
                      <span>{t('Ký Xác Nhận Điện Tử Trực Tuyến', 'Sign Proposal Electronically Online')}</span>
                    </h2>
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
                      {t('Dùng chuột hoặc ngón tay ký trực tiếp vào khung bên dưới để xác nhận đồng ý báo giá.', 'Draw your signature below using mouse or touch to approve this proposal.')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearSignature}
                    className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>{t('Xóa ký lại', 'Clear')}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <input
                    type="text"
                    required
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder={t('Họ và tên người đại diện ký *', 'Signer Full Name *')}
                    className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C]"
                  />
                  <input
                    type="text"
                    value={signerTitle}
                    onChange={(e) => setSignerTitle(e.target.value)}
                    placeholder={t('Chức vụ (VD: Giám đốc / Thu mua)', 'Title (e.g. Procurement Lead)')}
                    className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C]"
                  />
                  <input
                    type="text"
                    value={signerTaxId}
                    onChange={(e) => setSignerTaxId(e.target.value)}
                    placeholder={t('Mã số thuế xuất VAT (tuỳ chọn)', 'Company Tax ID (optional)')}
                    className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono"
                  />
                </div>

                <div className="rounded-xl border-2 border-dashed border-[#00552B]/35 bg-white overflow-hidden relative">
                  <canvas
                    ref={canvasRef}
                    width={760}
                    height={190}
                    onPointerDown={handleSigDown}
                    onPointerMove={handleSigMove}
                    onPointerUp={handleSigUp}
                    onPointerLeave={handleSigUp}
                    className="w-full h-44 touch-none cursor-crosshair block"
                  />
                  {!hasStroke && (
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-[#202020]/35 font-mono">
                      {t('Ký chữ ký của bạn tại đây...', 'Sign your signature here...')}
                    </span>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={signing}
                    className="px-6 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#E6C987]" />
                    <span>{signing ? t('Đang xác thực...', 'Signing...') : t('Xác Nhận & Ký Điện Tử Ngay', 'Approve & E-Sign Proposal')}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </article>
      </div>
    );
  }

  // ---- RENDER PROPOSAL CREATOR MODE (/bao-gia-dien-tu) ----
  const subtotalVnd = items.reduce((s, it) => s + it.qty * it.unitPriceVnd, 0);
  const grandTotalVnd = Math.max(0, subtotalVnd - Math.max(0, discountVnd));

  const addLineItem = () => {
    setItems((prev) => [
      ...prev,
      { id: `li-${Date.now()}`, sku: '', name: '', unit: 'Hộp', qty: 1, unitPriceVnd: 250000 },
    ]);
  };

  const handleQuickAddCatalog = (sku: string) => {
    const corp = NEW_CORPORATE_GIFT_BOXES.find((b) => b.sku === sku);
    if (corp) {
      setItems((prev) => [
        ...prev,
        { id: `li-${Date.now()}`, sku: corp.sku, name: lang === 'vi' ? corp.nameVi : corp.nameEn, unit: 'Hộp', qty: 10, unitPriceVnd: corp.priceVnd },
      ]);
      return;
    }
    const prod = catalog.find((p) => p.sku === sku);
    if (prod) {
      setItems((prev) => [
        ...prev,
        { id: `li-${Date.now()}`, sku: prod.sku, name: lang === 'vi' ? prod.name_vi : prod.name_en, unit: 'SP', qty: 10, unitPriceVnd: Number(prod.price_vnd || 0) },
      ]);
    }
  };

  const handleCreateProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter((it) => it.name.trim());
    if (!title.trim() || validItems.length === 0) {
      showToast(t('Nhập tiêu đề và ít nhất 1 sản phẩm báo giá.', 'Enter title and at least 1 line item.'));
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch('/api/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          clientCompany: clientCompany.trim(),
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          clientPhone: clientPhone.trim(),
          clientTaxId: clientTaxId.trim(),
          validUntil,
          discountVnd,
          notes: notes.trim(),
          items: validItems,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.proposal) {
        showToast(d.error || t('Không thể tạo link báo giá.', 'Unable to create proposal.'));
        return;
      }
      showToast(t(`Đã tạo Link Báo Giá Ký Điện Tử ${d.proposal.code}!`, `Created E-Sign Proposal ${d.proposal.code}!`));
      navigate(localePath(`/de-xuat/${d.proposal.code}`));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/35 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-3">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
              E-SIGN COMMERCIAL PROPOSAL
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t('Tạo Link Báo Giá / Đề Xuất Ký Xác Nhận Điện Tử Online', 'Create Online E-Sign Quote & Proposal Link')}
          </h1>
          <p className="text-xs sm:text-sm text-[#F8F5EF]/80">
            {t(
              'Lập báo giá chuyên nghiệp có đóng dấu ROAR COFFEE, gửi 1 đường link duy nhất cho đối tác xem chi tiết & ký xác nhận trực tuyến ngay trên điện thoại hoặc máy tính.',
              'Build itemized B2B proposals with ROAR COFFEE letterhead and share a single link for clients to review and sign electronically.'
            )}
          </p>
        </div>
        <Link
          to={localePath('/de-xuat/PROP-ROAR-DEMO')}
          className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D5B77B] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
        >
          <FileSignature className="w-4 h-4" />
          <span>{t('Xem mẫu Báo giá Ký thử', 'Open Sample E-Sign Link')}</span>
        </Link>
      </div>

      <form
        onSubmit={handleCreateProposal}
        className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5 text-xs shadow-sm"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">{t('Tiêu đề Báo giá / Đề xuất *', 'Proposal Title *')}</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">{t('Hiệu lực báo giá đến', 'Valid Until')}</label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input
            type="text"
            value={clientCompany}
            onChange={(e) => setClientCompany(e.target.value)}
            placeholder={t('Tên Công ty đối tác', 'Client Company')}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          />
          <input
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder={t('Người đại diện nhận báo giá', 'Client Contact Name')}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          />
          <input
            type="tel"
            value={clientPhone}
            onChange={(e) => setClientPhone(e.target.value)}
            placeholder={t('Số điện thoại', 'Phone')}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          />
          <input
            type="email"
            value={clientEmail}
            onChange={(e) => setClientEmail(e.target.value)}
            placeholder={t('Email đối tác', 'Client Email')}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          />
          <input
            type="text"
            value={clientTaxId}
            onChange={(e) => setClientTaxId(e.target.value)}
            placeholder={t('Mã số thuế (VAT)', 'Tax ID')}
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
          />
        </div>

        {/* Line Items Builder */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-sm">{t('Danh mục sản phẩm / dịch vụ báo giá', 'Proposal Line Items')}</span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    handleQuickAddCatalog(e.target.value);
                    e.target.value = '';
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-semibold"
              >
                <option value="">+ {t('Thêm nhanh từ danh mục ROAR...', 'Quick-add from ROAR catalog...')}</option>
                <optgroup label={t('Hộp Quà Doanh Nghiệp Mới', 'New Corporate Gift Boxes')}>
                  {NEW_CORPORATE_GIFT_BOXES.map((b) => (
                    <option key={b.sku} value={b.sku}>
                      [{b.sku}] {b.nameVi} ({formatPrice(b.priceVnd)})
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t('Sản phẩm Cửa hàng ROAR', 'ROAR Store Products')}>
                  {catalog.slice(0, 35).map((p) => (
                    <option key={p.sku} value={p.sku}>
                      [{p.sku}] {p.name_vi} ({formatPrice(p.price_vnd)})
                    </option>
                  ))}
                </optgroup>
              </select>
              <button
                type="button"
                onClick={addLineItem}
                className="px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('Thêm dòng trống', 'Add Line')}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {items.map((it) => (
              <div
                key={it.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 items-center"
              >
                <input
                  type="text"
                  value={it.sku}
                  onChange={(e) => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, sku: e.target.value } : x)))}
                  placeholder="SKU"
                  className="sm:col-span-2 px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono"
                />
                <input
                  type="text"
                  required
                  value={it.name}
                  onChange={(e) => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, name: e.target.value } : x)))}
                  placeholder={t('Tên sản phẩm / Hộp quà *', 'Item description *')}
                  className="sm:col-span-4 px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C]"
                />
                <input
                  type="text"
                  value={it.unit}
                  onChange={(e) => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, unit: e.target.value } : x)))}
                  placeholder={t('ĐVT', 'Unit')}
                  className="sm:col-span-1 px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-center"
                />
                <input
                  type="number"
                  min={1}
                  value={it.qty}
                  onChange={(e) => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x)))}
                  className="sm:col-span-1 px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-center"
                />
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={it.unitPriceVnd}
                  onChange={(e) => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, unitPriceVnd: Math.max(0, Number(e.target.value) || 0) } : x)))}
                  className="sm:col-span-2 px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right"
                />
                <div className="sm:col-span-2 flex items-center justify-between gap-1 font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                  <span className="truncate">{formatPrice(it.qty * it.unitPriceVnd)}</span>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                      className="p-1 text-[#202020]/45 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">{t('Điều khoản thanh toán & ghi chú', 'Terms & Notes')}</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">{t('Chiết khấu ưu đãi (VNĐ)', 'Discount (VND)')}</label>
            <input
              type="number"
              min={0}
              step={10000}
              value={discountVnd}
              onChange={(e) => setDiscountVnd(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right font-bold"
            />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#003D25] text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono text-[#E6C987]">
              {t('Tạm tính:', 'Subtotal:')} {formatPrice(subtotalVnd)} {discountVnd > 0 ? `· -${formatPrice(discountVnd)}` : ''}
            </p>
            <p className="text-lg font-bold font-mono tabular-nums">
              {t('Tổng giá trị đề xuất:', 'Proposal Total:')} {formatPrice(grandTotalVnd)}
            </p>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D5B77B] text-[#111111] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Link2 className="w-4 h-4" />
            <span>{creating ? t('Đang xuất link...', 'Generating...') : t('Tạo Link Báo Giá Ký Điện Tử', 'Generate E-Sign Proposal Link')}</span>
          </button>
        </div>
      </form>

      {/* Recent Proposals List */}
      {recentProposals.length > 0 && (
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-[#202020]/10 dark:border-white/10 font-bold text-sm">
            {t(`Báo giá & Đề xuất đã tạo (${recentProposals.length})`, `Recent E-Sign Proposals (${recentProposals.length})`)}
          </div>
          <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
            {recentProposals.map((p) => (
              <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#00552B] dark:text-[#E6C987]">{p.code}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.status === 'signed'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {p.status === 'signed' ? t('Đã ký xác nhận', 'Signed') : t('Chờ ký', 'Pending')}
                    </span>
                  </div>
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {p.client_company || p.client_name || '—'} · {formatPrice(p.total_vnd)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyProposalLink(p.code)}
                    className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> {t('Chép link', 'Copy')}
                  </button>
                  <Link
                    to={localePath(`/de-xuat/${p.code}`)}
                    className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold"
                  >
                    {t('Mở & Ký', 'Open & Sign')}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

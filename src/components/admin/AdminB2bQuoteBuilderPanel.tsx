import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, FileText, Plus, Printer, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { AdaptiveLogo } from '../AdaptiveLogo';

interface AdminB2bQuoteBuilderPanelProps {
  products: any[];
  inquiries: any[];
  showToast: (msg: string) => void;
}

interface QuoteLine {
  id: string;
  productName: string;
  sku: string;
  unitPriceVnd: number;
  qtyKg: number;
  discountPct: number;
}

function fmtVnd(n: number): string {
  return `${Math.round(n).toLocaleString('vi-VN')}₫`;
}

export const AdminB2bQuoteBuilderPanel: React.FC<AdminB2bQuoteBuilderPanelProps> = ({
  products,
  inquiries,
  showToast,
}) => {
  const { t } = useI18n();
  const [quoteNo, setQuoteNo] = useState(
    () => `BG-ROAR-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-01`
  );
  const [selectedLeadId, setSelectedLeadId] = useState<string>('');
  const [partnerCompany, setPartnerCompany] = useState('CÔNG TY / QUÁN ĐỐI TÁC HORECA');
  const [partnerContact, setPartnerContact] = useState('Anh/Chị Quản Lý');
  const [partnerPhone, setPartnerPhone] = useState('0909 123 456');
  const [partnerEmail, setPartnerEmail] = useState('partner@cafe.vn');
  const [vatPct, setVatPct] = useState<0 | 8 | 10>(8);
  const [paymentTerm, setPaymentTerm] = useState('Đặt cọc 30% xác nhận rang mới · Thanh toán 70% khi nhận hàng');
  const [validDays, setValidDays] = useState(15);
  const [copiedZalo, setCopiedZalo] = useState(false);
  const [qrUrl, setQrUrl] = useState('');

  const [lines, setLines] = useState<QuoteLine[]>(() => {
    const initial = products.slice(0, 3);
    if (initial.length > 0) {
      return initial.map((p, idx) => ({
        id: `ql-${idx}`,
        productName: String(p.name_vi || p.name || 'Hạt rang mộc ROAR'),
        sku: String(p.sku || `ROAR-0${idx + 1}`),
        unitPriceVnd: Number(p.price_vnd || p.price || 240000),
        qtyKg: idx === 0 ? 20 : 10,
        discountPct: idx === 0 ? 18 : 15,
      }));
    }
    return [
      { id: 'ql-1', productName: 'ROAR Robusta Honey S18 (1kg)', sku: 'ROAR-RBH-1KG', unitPriceVnd: 235000, qtyKg: 20, discountPct: 18 },
      { id: 'ql-2', productName: 'ROAR Arabica Cầu Đất Washed (1kg)', sku: 'ROAR-ARC-1KG', unitPriceVnd: 340000, qtyKg: 10, discountPct: 15 },
    ];
  });

  const handleSelectLead = (id: string) => {
    setSelectedLeadId(id);
    const lead = inquiries.find((i) => String(i.id) === id);
    if (!lead) return;
    setPartnerCompany(lead.company_name || lead.full_name || 'Đối tác B2B');
    setPartnerContact(lead.full_name || lead.contact_name || 'Quý đối tác');
    setPartnerPhone(lead.phone || '');
    setPartnerEmail(lead.email || '');
  };

  const totals = useMemo(() => {
    const computedLines = lines.map((l) => {
      const netUnit = Math.round(l.unitPriceVnd * (1 - l.discountPct / 100));
      const subtotal = netUnit * l.qtyKg;
      return { ...l, netUnit, subtotal };
    });
    const subtotalBeforeVat = computedLines.reduce((s, l) => s + l.subtotal, 0);
    const vatAmount = Math.round((subtotalBeforeVat * vatPct) / 100);
    const grandTotal = subtotalBeforeVat + vatAmount;
    const totalKg = computedLines.reduce((s, l) => s + l.qtyKg, 0);
    return { computedLines, subtotalBeforeVat, vatAmount, grandTotal, totalKg };
  }, [lines, vatPct]);

  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const target = `${origin}/bao-gia-si?quote=${encodeURIComponent(quoteNo)}`;
    QRCode.toDataURL(target, { width: 160, margin: 1, color: { dark: '#003D25', light: '#FFFFFF' } })
      .then(setQrUrl)
      .catch(() => {});
  }, [quoteNo]);

  const addProductLine = () => {
    const pick = products[lines.length % Math.max(1, products.length)];
    setLines((prev) => [
      ...prev,
      {
        id: `ql-${Date.now()}`,
        productName: String(pick?.name_vi || pick?.name || 'ROAR Espresso House Blend (1kg)'),
        sku: String(pick?.sku || 'ROAR-ESP-1KG'),
        unitPriceVnd: Number(pick?.price_vnd || pick?.price || 260000),
        qtyKg: 10,
        discountPct: 15,
      },
    ]);
  };

  const handleCopyZaloQuote = () => {
    const text = [
      `📄 BÁO GIÁ CUNG ỨNG HẠT RANG MỘC ROAR COFFEE® (${quoteNo})`,
      `Kính gửi: ${partnerCompany} (${partnerContact})`,
      '---',
      ...totals.computedLines.map(
        (l, idx) =>
          `${idx + 1}. ${l.productName} | ${l.qtyKg} kg × ${fmtVnd(l.netUnit)} (-${l.discountPct}%) = ${fmtVnd(l.subtotal)}`
      ),
      '---',
      `Tạm tính (${totals.totalKg} kg): ${fmtVnd(totals.subtotalBeforeVat)}`,
      vatPct > 0 ? `Thuế VAT (${vatPct}%): ${fmtVnd(totals.vatAmount)}` : 'Giá chưa bao gồm VAT',
      `TỔNG CỘNG: ${fmtVnd(totals.grandTotal)}`,
      `Điều khoản: ${paymentTerm}`,
      `Hiệu lực báo giá: ${validDays} ngày · Hotline HORECA ROAR: 0904 313 192`,
    ].join('\n');
    navigator.clipboard?.writeText(text);
    setCopiedZalo(true);
    setTimeout(() => setCopiedZalo(false), 1800);
    showToast(t('Đã sao chép Báo giá B2B — sẵn sàng dán gửi Zalo / Email khách!', 'Copied B2B Quotation for Zalo/Email!'));
  };

  return (
    <div className="space-y-5">
      {/* Controls (Hidden on Print) */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              {t('Xưởng Soạn Báo Giá & Đề Xuất Cung Ứng B2B Chuẩn In A4', 'Instant A4 B2B Quotation & Supply Proposal Builder')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('Chọn Lead B2B & dòng hạt từ kho ROAR — dựng ngay phiếu báo giá A4 có VAT & QR để in PDF hoặc gửi Zalo trong 30 giây.', 'Pick a B2B lead and ROAR catalog products to generate a print-ready A4 quotation PDF or Zalo text.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyZaloQuote}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#2C4238] text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {copiedZalo ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedZalo ? 'Đã chép Zalo!' : 'Chép gửi Zalo'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-[#C6A667]" />
              In / Xuất PDF A4
            </button>
          </div>
        </div>

        {/* Partner & Terms Config */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Nạp nhanh từ B2B Leads</label>
            <select
              value={selectedLeadId}
              onChange={(e) => handleSelectLead(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-semibold"
            >
              <option value="">-- Tự nhập thông tin khách --</option>
              {inquiries.slice(0, 30).map((lead) => (
                <option key={lead.id} value={String(lead.id)}>
                  {lead.company_name || lead.full_name} · {lead.phone || lead.email}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Số Báo Giá</label>
            <input
              value={quoteNo}
              onChange={(e) => setQuoteNo(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Tên Quán / Công Ty</label>
            <input
              value={partnerCompany}
              onChange={(e) => setPartnerCompany(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-semibold"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Người liên hệ & SĐT</label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                value={partnerContact}
                onChange={(e) => setPartnerContact(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2 py-2"
              />
              <input
                value={partnerPhone}
                onChange={(e) => setPartnerPhone(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2 py-2 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Thuế VAT</label>
            <select
              value={vatPct}
              onChange={(e) => setVatPct(Number(e.target.value) as 0 | 8 | 10)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-mono font-bold"
            >
              <option value={0}>0% (Chưa gồm VAT)</option>
              <option value={8}>8% VAT (Ưu đãi)</option>
              <option value={10}>10% VAT</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Điều khoản thanh toán & giao nhận</label>
            <input
              value={paymentTerm}
              onChange={(e) => setPaymentTerm(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Hiệu lực (ngày)</label>
            <input
              type="number"
              min={3}
              max={60}
              value={validDays}
              onChange={(e) => setValidDays(Math.max(3, Number(e.target.value) || 15))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-mono"
            />
          </div>
        </div>

        {/* Editable Line Items */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#2C4238]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">Danh mục sản phẩm báo giá</span>
            <button
              type="button"
              onClick={addProductLine}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#00552B] dark:text-[#C6A667] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm dòng sản phẩm
            </button>
          </div>
          <div className="space-y-2">
            {lines.map((line) => (
              <div key={line.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                <input
                  value={line.productName}
                  onChange={(e) =>
                    setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, productName: e.target.value } : x)))
                  }
                  className="col-span-5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-1.5 font-semibold"
                />
                <input
                  type="number"
                  step={5000}
                  value={line.unitPriceVnd}
                  onChange={(e) =>
                    setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, unitPriceVnd: Number(e.target.value) || 0 } : x)))
                  }
                  className="col-span-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2 py-1.5 font-mono text-right"
                  title="Đơn giá gốc/kg"
                />
                <input
                  type="number"
                  min={1}
                  value={line.qtyKg}
                  onChange={(e) =>
                    setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, qtyKg: Math.max(1, Number(e.target.value) || 1) } : x)))
                  }
                  className="col-span-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2 py-1.5 font-mono text-right"
                  title="Số lượng (kg)"
                />
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={line.discountPct}
                  onChange={(e) =>
                    setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, discountPct: Math.max(0, Math.min(50, Number(e.target.value) || 0)) } : x)))
                  }
                  className="col-span-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2 py-1.5 font-mono text-right"
                  title="Chiết khấu (%)"
                />
                <button
                  type="button"
                  onClick={() => setLines((prev) => prev.filter((x) => x.id !== line.id))}
                  className="col-span-1 text-rose-500 p-1 flex justify-center cursor-pointer"
                  aria-label="Remove quote line"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live A4 Printable Quotation Sheet */}
      <div className="bg-white text-[#111111] rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10 max-w-[820px] mx-auto space-y-6 print:border-0 print:shadow-none print:p-0">
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#003D25] pb-5">
          <div className="space-y-1.5">
            <AdaptiveLogo surface="light" className="h-7 w-auto" />
            <div className="text-xs text-slate-600">
              Xưởng Rang Mộc ROAR COFFEE® · TP. Thủ Đức, TP.HCM
              <br />
              Hotline / Zalo HORECA: 0904 313 192 · roarcoffee.vn
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-xl font-extrabold text-[#003D25] tracking-tight">BẢNG BÁO GIÁ CUNG ỨNG B2B</h2>
            <p className="text-xs font-mono font-bold text-slate-700 mt-1">Số: {quoteNo}</p>
            <p className="text-xs text-slate-500">Ngày lập: {new Date().toLocaleDateString('vi-VN')}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#F8F5EF] rounded-xl p-4">
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#00552B]">Kính gửi Quý đối tác</div>
            <div className="text-sm font-extrabold">{partnerCompany}</div>
            <div>Người liên hệ: <strong>{partnerContact}</strong></div>
            <div>SĐT: <span className="font-mono">{partnerPhone}</span> {partnerEmail ? `· ${partnerEmail}` : ''}</div>
          </div>
          <div className="space-y-1 sm:text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#00552B]">Cam kết chất lượng xưởng ROAR</div>
            <div>100% Hạt chín rang mộc không tẩm độn</div>
            <div>Hỗ trợ xuất hóa đơn VAT điện tử & phiếu COA từng lô</div>
            <div>Hiệu lực báo giá: <strong>{validDays} ngày</strong> kể từ ngày lập</div>
          </div>
        </div>

        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#003D25] text-white">
              <th className="py-2.5 px-3">STT</th>
              <th className="py-2.5 px-3">Sản phẩm & Quy cách</th>
              <th className="py-2.5 px-3 text-right">SL (kg)</th>
              <th className="py-2.5 px-3 text-right">Đơn giá gốc</th>
              <th className="py-2.5 px-3 text-right">CK%</th>
              <th className="py-2.5 px-3 text-right">Đơn giá sau CK</th>
              <th className="py-2.5 px-3 text-right">Thành tiền</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {totals.computedLines.map((line, i) => (
              <tr key={line.id}>
                <td className="py-2.5 px-3 font-mono">{i + 1}</td>
                <td className="py-2.5 px-3 font-bold">
                  {line.productName}
                  <div className="text-[10px] font-mono text-slate-500 font-normal">{line.sku}</div>
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">{line.qtyKg}</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500">{fmtVnd(line.unitPriceVnd)}</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 font-bold">-{line.discountPct}%</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{fmtVnd(line.netUnit)}</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-extrabold text-[#003D25]">{fmtVnd(line.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-2">
          <div className="flex items-center gap-3 text-xs max-w-md">
            {qrUrl && <img src={qrUrl} alt="ROAR Quote QR" className="w-20 h-20 border border-slate-200 rounded p-1 shrink-0" />}
            <div className="space-y-1 text-slate-600">
              <div className="font-bold text-[#003D25]">Điều khoản thanh toán & giao hàng:</div>
              <div>{paymentTerm}</div>
              <div>Quét mã QR để xem trực tiếp bảng giá sỉ & đặt mẫu thử trực tuyến.</div>
            </div>
          </div>

          <div className="w-full sm:w-64 space-y-1.5 text-xs font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-600">Tổng sản lượng:</span>
              <strong>{totals.totalKg} kg</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Tạm tính:</span>
              <strong>{fmtVnd(totals.subtotalBeforeVat)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Thuế VAT ({vatPct}%):</span>
              <strong>{fmtVnd(totals.vatAmount)}</strong>
            </div>
            <div className="flex justify-between pt-2 border-t-2 border-[#003D25] text-sm font-extrabold text-[#003D25]">
              <span>TỔNG CỘNG:</span>
              <span>{fmtVnd(totals.grandTotal)}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 pt-6 text-center text-xs border-t border-slate-200">
          <div>
            <div className="font-bold uppercase">Xác nhận của Quý Đối Tác</div>
            <div className="text-slate-400 mt-1">(Ký, ghi rõ họ tên)</div>
            <div className="h-14" />
          </div>
          <div>
            <div className="font-bold uppercase text-[#003D25]">Đại diện ROAR COFFEE® HORECA</div>
            <div className="text-slate-400 mt-1">(Ký, xác nhận báo giá)</div>
            <div className="h-14" />
          </div>
        </div>
      </div>
    </div>
  );
};

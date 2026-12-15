import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  FileText,
  Percent,
  Plus,
  Printer,
  RotateCcw,
} from 'lucide-react';
import type { ErpSalesOrder, ErpSuiteState } from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { printSalesQuotationDocument } from '../../utils/erpPrintDocuments';

export type SalesProTabId = 'quotations' | 'pricelists' | 'returns' | 'commissions';

interface ErpSalesProTabsProps {
  subTab: SalesProTabId;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  isManager: boolean;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const CHANNEL_TEXT: Record<ErpSalesOrder['channel'] | 'all', string> = {
  all: 'Tất cả kênh',
  distributor_gt: 'Đại lý GT',
  supermarket_mt: 'Siêu thị MT',
  retail_store: 'Cửa hàng lẻ',
  fnb_b2b: 'Khách sỉ F&B',
};

export const ErpSalesProTabs: React.FC<ErpSalesProTabsProps> = ({
  subTab,
  state,
  onStateChange,
  isManager,
}) => {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const quotations = state.salesQuotations || [];
  const pricelists = state.salesPricelists || [];
  const returns = state.salesReturns || [];
  const rules = state.salesCommissionRules || [];
  const warehouses = state.warehouses || [];
  const salesOrders = state.salesOrders || [];
  const debtEntries = state.debtEntries || [];

  // New Quotation Form
  const [qCustomer, setQCustomer] = useState('');
  const [qPhone, setQPhone] = useState('');
  const [qChannel, setQChannel] = useState<ErpSalesOrder['channel']>('distributor_gt');
  const [qWh, setQWh] = useState('wh_dc_hcm');
  const [qSku, setQSku] = useState('FMCG-TRA-DAO-24');
  const [qName, setQName] = useState('Thùng Trà Đào Cam Sả Đóng lon (24 lon)');
  const [qQty, setQQty] = useState(20);
  const [qPrice, setQPrice] = useState(265000);
  const [qNote, setQNote] = useState('');

  // New Sales Pricelist Form
  const [plName, setPlName] = useState('');
  const [plChannel, setPlChannel] = useState<ErpSalesOrder['channel'] | 'all'>('distributor_gt');
  const [plSku, setPlSku] = useState('FMCG-TRA-DAO-24');
  const [plProduct, setPlProduct] = useState('Thùng Trà Đào Cam Sả Đóng lon (24 lon)');
  const [plMinQty, setPlMinQty] = useState(10);
  const [plPrice, setPlPrice] = useState(258000);
  const [plDiscount, setPlDiscount] = useState(5);
  const [plBuyForBonus, setPlBuyForBonus] = useState(20);
  const [plBonusQty, setPlBonusQty] = useState(1);

  // Sales Return Form
  const [srSoCode, setSrSoCode] = useState(salesOrders[0]?.code || 'SO-2026-001');
  const [srCustomer, setSrCustomer] = useState(salesOrders[0]?.customerName || 'Chuỗi Café Sài Gòn');
  const [srWh, setSrWh] = useState('wh_dc_hcm');
  const [srSku, setSrSku] = useState('FMCG-TRA-DAO-24');
  const [srProduct, setSrProduct] = useState('Thùng Trà Đào Cam Sả Đóng lon (24 lon)');
  const [srQty, setSrQty] = useState(2);
  const [srPrice, setSrPrice] = useState(260000);
  const [srDisposition, setSrDisposition] = useState<'restock' | 'scrap'>('restock');
  const [srReason, setSrReason] = useState<'customer_change' | 'damaged' | 'near_expiry' | 'wrong_delivery'>('damaged');

  // Commission Rule Form
  const [cRep, setCRep] = useState('');
  const [cPct, setCPct] = useState(2.5);
  const [cTarget, setCTarget] = useState(100_000_000);
  const [cBonus, setCBonus] = useState(1.0);

  const callApi = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setFeedback({ kind: 'err', text: errorText || 'Thao tác không thành công.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      setFeedback({ kind: 'ok', text: successMsg });
      return true;
    } catch {
      setFeedback({ kind: 'err', text: 'Không thể kết nối máy chủ ERP.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Commission calculated strictly on COLLECTED AR 131 linked to each salesRep's SOs
  const commissionReport = useMemo(() => {
    const arBySo = new Map<string, { total: number; collected: number }>();
    for (const d of debtEntries) {
      if (d.type !== 'receivable') continue;
      arBySo.set(d.sourceDocCode, {
        total: d.totalAmountVnd,
        collected: d.paidAmountVnd,
      });
    }

    const repAgg = new Map<string, { orderCount: number; invoicedVnd: number; collectedVnd: number }>();
    for (const so of salesOrders) {
      const rep = so.salesRep || 'Kinh doanh';
      const cur = repAgg.get(rep) || { orderCount: 0, invoicedVnd: 0, collectedVnd: 0 };
      const ar = arBySo.get(so.code);
      cur.orderCount += 1;
      cur.invoicedVnd += so.totalVnd;
      cur.collectedVnd += ar ? ar.collected : so.paymentStatus === 'paid' ? so.totalVnd : 0;
      repAgg.set(rep, cur);
    }

    const repNames = new Set([...rules.map((r) => r.salesRep), ...repAgg.keys()]);
    return Array.from(repNames).map((rep) => {
      const rule = rules.find((r) => r.salesRep === rep) || {
        id: 'default',
        salesRep: rep,
        channel: 'all' as const,
        commissionPct: 2.0,
        monthlyTargetVnd: 100_000_000,
        bonusOverTargetPct: 1.0,
        active: true,
      };
      const agg = repAgg.get(rep) || { orderCount: 0, invoicedVnd: 0, collectedVnd: 0 };
      const baseCom = Math.round((agg.collectedVnd * rule.commissionPct) / 100);
      const overTarget = Math.max(0, agg.collectedVnd - rule.monthlyTargetVnd);
      const bonusCom = Math.round((overTarget * rule.bonusOverTargetPct) / 100);
      const targetPct = rule.monthlyTargetVnd > 0 ? Math.round((agg.collectedVnd / rule.monthlyTargetVnd) * 100) : 0;
      return {
        salesRep: rep,
        rule,
        ...agg,
        baseCom,
        bonusCom,
        totalCom: baseCom + bonusCom,
        targetPct,
      };
    });
  }, [salesOrders, debtEntries, rules]);

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] font-medium underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {subTab === 'quotations' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                '/api/erp/sales/quotations',
                'POST',
                {
                  customerName: qCustomer,
                  customerPhone: qPhone,
                  channel: qChannel,
                  warehouseId: qWh,
                  autoApplyPricelist: true,
                  note: qNote,
                  lines: [{ sku: qSku, productName: qName, unit: 'thùng', qty: qQty, unitPriceVnd: qPrice }],
                },
                `Đã lập Báo giá cho ${qCustomer} (tự áp dụng Bảng giá tầng & hàng KM nếu đủ mốc).`
              );
              if (ok) {
                setQCustomer('');
                setQPhone('');
                setQNote('');
              }
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileText className="h-4 w-4 text-slate-500" />
              Lập Báo giá nhanh (Quotation)
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-slate-500">Khách hàng / Đại lý</label>
                <input value={qCustomer} onChange={(e) => setQCustomer(e.target.value)} placeholder="VD: Hệ thống MiniMart An Khang" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Kênh bán</label>
                  <select value={qChannel} onChange={(e) => setQChannel(e.target.value as ErpSalesOrder['channel'])} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                    <option value="distributor_gt">Đại lý GT</option>
                    <option value="supermarket_mt">Siêu thị MT</option>
                    <option value="fnb_b2b">Sỉ F&B / Horeca</option>
                    <option value="retail_store">Cửa hàng bán lẻ</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Điện thoại</label>
                  <input value={qPhone} onChange={(e) => setQPhone(e.target.value)} placeholder="090x..." className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Kho dự kiến giao</label>
                <select value={qWh} onChange={(e) => setQWh(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Mã SKU</label>
                  <input value={qSku} onChange={(e) => setQSku(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" required />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Số lượng</label>
                  <input type="number" min={1} value={qQty} onChange={(e) => setQQty(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Đơn giá</label>
                  <input type="number" min={1000} step={1000} value={qPrice} onChange={(e) => setQPrice(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Tên sản phẩm</label>
                <input value={qName} onChange={(e) => setQName(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Điều khoản báo giá</label>
                <input value={qNote} onChange={(e) => setQNote(e.target.value)} placeholder="Miễn phí giao nội thành, công nợ 15 ngày..." className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tạo Báo giá (Tự áp Bảng giá & KM)
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
              Danh sách Báo giá → Chuyển Đơn hàng SO 1 chạm ({quotations.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Mã BG / Hiệu lực</th>
                    <th className="py-2 px-2 font-medium">Khách hàng & Kênh</th>
                    <th className="py-2 px-2 text-right font-medium">Tổng báo giá</th>
                    <th className="py-2 px-2 font-medium">Trạng thái</th>
                    <th className="py-2 pl-2 text-right font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {quotations.map((q) => (
                    <tr key={q.id}>
                      <td className="py-2.5 pr-2">
                        <div className="font-mono font-semibold text-slate-900 dark:text-white">{q.code}</div>
                        <div className="text-[11px] text-slate-500">Hạn: {q.validUntil}</div>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="font-medium text-slate-900 dark:text-white">{q.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          {CHANNEL_TEXT[q.channel]} · {q.lines.length} dòng ({q.lines.reduce((s, l) => s + l.bonusQty, 0)} tặng KM)
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        <div>{fmtVnd(q.totalVnd)}</div>
                        {q.discountVnd > 0 && (
                          <div className="text-[10px] font-normal text-emerald-600">CK -{fmtVnd(q.discountVnd)}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-[11px]">
                        {q.status === 'converted' ? (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Đã chốt → {q.convertedSoCode}
                          </span>
                        ) : (
                          <span className="font-semibold text-blue-700 dark:text-blue-400">Đã gửi khách</span>
                        )}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => printSalesQuotationDocument(q)}
                            className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <Printer className="h-3 w-3" /> In PDF
                          </button>
                          {q.status !== 'converted' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                callApi(
                                  `/api/erp/sales/quotations/${q.id}/convert`,
                                  'POST',
                                  {},
                                  `Đã chuyển Báo giá ${q.code} thành đơn SO, giữ kho & tạo công nợ 131.`
                                )
                              }
                              className="inline-flex h-7 items-center gap-1 rounded bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer"
                            >
                              Chốt SO <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'pricelists' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                '/api/erp/sales/pricelists',
                'POST',
                {
                  name: plName,
                  channel: plChannel,
                  sku: plSku,
                  productName: plProduct,
                  minQty: plMinQty,
                  tierUnitPriceVnd: plPrice,
                  discountPct: plDiscount,
                  buyQtyForBonus: plBuyForBonus,
                  bonusQty: plBonusQty,
                },
                'Đã thêm Bảng giá đa tầng & Chính sách thương mại.'
              );
              if (ok) setPlName('');
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Percent className="h-4 w-4 text-slate-500" />
              Thiết lập Bảng giá tầng & Khuyến mãi B2B
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-slate-500">Tên chương trình / Bảng giá</label>
                <input value={plName} onChange={(e) => setPlName(e.target.value)} placeholder="VD: Bậc Đại lý Vàng — Mua 15 thùng CK 6%" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Kênh áp dụng</label>
                  <select value={plChannel} onChange={(e) => setPlChannel(e.target.value as typeof plChannel)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                    <option value="all">Tất cả kênh</option>
                    <option value="distributor_gt">Đại lý GT</option>
                    <option value="supermarket_mt">Siêu thị MT</option>
                    <option value="fnb_b2b">Sỉ F&B / Horeca</option>
                    <option value="retail_store">Cửa hàng lẻ</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Mã SKU</label>
                  <input value={plSku} onChange={(e) => setPlSku(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" required />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Tên sản phẩm</label>
                <input value={plProduct} onChange={(e) => setPlProduct(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Từ SL</label>
                  <input type="number" min={1} value={plMinQty} onChange={(e) => setPlMinQty(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Giá bậc (đ)</label>
                  <input type="number" min={1000} step={1000} value={plPrice} onChange={(e) => setPlPrice(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">CK %</label>
                  <input type="number" min={0} max={60} value={plDiscount} onChange={(e) => setPlDiscount(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">Mua X (để tặng KM)</label>
                  <input type="number" min={0} value={plBuyForBonus} onChange={(e) => setPlBuyForBonus(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Tặng Y (0đ)</label>
                  <input type="number" min={0} value={plBonusQty} onChange={(e) => setPlBonusQty(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
            </div>
            <button
              type="submit"
              disabled={busy || !isManager}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Lưu Chính sách giá {!isManager ? '(Cần Quản lý)' : ''}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
              Bảng giá đa tầng & Trade Promotion đang áp dụng ({pricelists.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Chính sách / Kênh</th>
                    <th className="py-2 px-2 font-medium">SKU</th>
                    <th className="py-2 px-2 text-right font-medium">Bậc SL & Giá</th>
                    <th className="py-2 pl-2 text-right font-medium">Hàng tặng KM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {pricelists.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-2">
                        <div className="font-semibold text-slate-900 dark:text-white">{p.name}</div>
                        <div className="text-[11px] text-slate-500">{p.code} · {CHANNEL_TEXT[p.channel]}</div>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-slate-700 dark:text-slate-300">{p.sku}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-900 dark:text-white">≥ {p.minQty} → {fmtVnd(p.tierUnitPriceVnd)}</div>
                        <div className="text-[11px] text-emerald-600">Chiết khấu {p.discountPct}%</div>
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-[11px]">
                        {p.buyQtyForBonus > 0 && p.bonusQty > 0
                          ? `Mua ${p.buyQtyForBonus} tặng ${p.bonusQty}`
                          : 'Không tặng kèm'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'returns' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await callApi(
                '/api/erp/sales/returns',
                'POST',
                {
                  soCode: srSoCode,
                  customerName: srCustomer,
                  warehouseId: srWh,
                  sku: srSku,
                  productName: srProduct,
                  returnQty: srQty,
                  unitPriceVnd: srPrice,
                  disposition: srDisposition,
                  reason: srReason,
                },
                'Đã tiếp nhận hàng bán bị trả lại, giảm công nợ 131 & định khoản TK 5212/131.'
              );
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <RotateCcw className="h-4 w-4 text-rose-500" />
              Nhận Hàng bán bị trả lại & Credit Note (TK 5212)
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="mb-1 block text-slate-500">Số đơn SO gốc</label>
                <input value={srSoCode} onChange={(e) => setSrSoCode(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Khách hàng</label>
                <input value={srCustomer} onChange={(e) => setSrCustomer(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Kho nhận lại</label>
                <select value={srWh} onChange={(e) => setSrWh(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Mã SKU</label>
                <input value={srSku} onChange={(e) => setSrSku(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-slate-500">Tên sản phẩm</label>
                <input value={srProduct} onChange={(e) => setSrProduct(e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div>
                <label className="mb-1 block text-slate-500">SL trả & Giá bán</label>
                <div className="flex gap-1.5">
                  <input type="number" min={1} value={srQty} onChange={(e) => setSrQty(Number(e.target.value))} className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                  <input type="number" min={1000} step={1000} value={srPrice} onChange={(e) => setSrPrice(Number(e.target.value))} className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Xử lý kho & Lý do</label>
                <div className="flex gap-1.5">
                  <select value={srDisposition} onChange={(e) => setSrDisposition(e.target.value as 'restock' | 'scrap')} className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-1.5 dark:border-slate-700 dark:bg-slate-950">
                    <option value="restock">Nhập lại kho bán (156/632)</option>
                    <option value="scrap">Chuyển khu hủy</option>
                  </select>
                  <select value={srReason} onChange={(e) => setSrReason(e.target.value as typeof srReason)} className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-1.5 dark:border-slate-700 dark:bg-slate-950">
                    <option value="damaged">Móp méo/hỏng</option>
                    <option value="near_expiry">Cận date</option>
                    <option value="wrong_delivery">Giao nhầm</option>
                    <option value="customer_change">Khách đổi mã</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={busy || !isManager}
                className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer"
              >
                Ghi nhận Trả hàng & Xuất Credit Note 5212/131
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
              Lịch sử Khách trả hàng & Hóa đơn điều chỉnh giảm ({returns.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Mã / SO</th>
                    <th className="py-2 px-2 font-medium">Khách hàng & Sản phẩm</th>
                    <th className="py-2 px-2 font-medium">Hướng xử lý</th>
                    <th className="py-2 pl-2 text-right font-medium">Credit Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {returns.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-2 font-mono">
                        <div className="font-semibold text-slate-900 dark:text-white">{r.code}</div>
                        <div className="text-[11px] text-slate-500">{r.soCode} · {r.date}</div>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="font-medium text-slate-900 dark:text-white">{r.customerName}</div>
                        <div className="text-[11px] text-slate-500">{r.sku} · {r.returnQty} {r.unit}</div>
                      </td>
                      <td className="py-2.5 px-2 text-[11px]">
                        {r.disposition === 'restock' ? 'Nhập lại kho & hoàn 156/632' : 'Chuyển hủy'}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                        -{fmtVnd(r.creditNoteVnd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'commissions' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await callApi(
                '/api/erp/sales/commission-rules',
                'POST',
                {
                  salesRep: cRep,
                  commissionPct: cPct,
                  monthlyTargetVnd: cTarget,
                  bonusOverTargetPct: cBonus,
                },
                `Đã cập nhật chính sách hoa hồng thực thu cho ${cRep}.`
              );
              if (ok) setCRep('');
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Award className="h-4 w-4 text-amber-500" />
              Cấu hình Hoa hồng Sales theo thực thu
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-slate-500">Nhân viên kinh doanh</label>
                <input value={cRep} onChange={(e) => setCRep(e.target.value)} placeholder="VD: Nguyễn Minh Anh" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-500">% Hoa hồng thực thu</label>
                  <input type="number" step={0.1} min={0.1} max={30} value={cPct} onChange={(e) => setCPct(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Thưởng vượt KPI (%)</label>
                  <input type="number" step={0.1} min={0} max={20} value={cBonus} onChange={(e) => setCBonus(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-500">Chỉ tiêu thực thu tháng (đ)</label>
                <input type="number" min={1000000} step={5000000} value={cTarget} onChange={(e) => setCTarget(Number(e.target.value))} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono dark:border-slate-700 dark:bg-slate-950" />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy || !isManager}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer"
            >
              Lưu mức hoa hồng {!isManager ? '(Cần Quản lý)' : ''}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-1 text-sm font-semibold text-slate-900 dark:text-white">
              Bảng tính Hoa hồng Sales theo Thực thu Công nợ AR 131
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              Chỉ tính hoa hồng trên số tiền khách hàng đã thanh toán thực tế — ngăn rủi ro chi hoa hồng cho nợ khó đòi.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Nhân viên Sales</th>
                    <th className="py-2 px-2 text-right font-medium">Doanh số xuất</th>
                    <th className="py-2 px-2 text-right font-medium">Thực thu 131</th>
                    <th className="py-2 px-2 text-right font-medium">Đạt KPI</th>
                    <th className="py-2 pl-2 text-right font-medium">Hoa hồng nhận</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {commissionReport.map((row) => (
                    <tr key={row.salesRep}>
                      <td className="py-2.5 pr-2">
                        <div className="font-semibold text-slate-900 dark:text-white">{row.salesRep}</div>
                        <div className="text-[11px] text-slate-500">
                          {row.orderCount} đơn · Mức {row.rule.commissionPct}% (+{row.rule.bonusOverTargetPct}% vượt mốc)
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">{fmtVnd(row.invoicedVnd)}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {fmtVnd(row.collectedVnd)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {row.targetPct}% / {fmtVnd(row.rule.monthlyTargetVnd)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                        {fmtVnd(row.totalCom)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

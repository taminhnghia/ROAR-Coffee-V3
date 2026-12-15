import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  Gift,
  Megaphone,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  ErpMarketingCampaign,
  ErpMarketingContentItem,
  ErpMarketingLead,
  ErpMarketingTradeProgram,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { ErpSmartProductPicker } from './ErpSmartProductPicker';
import { ErpEmployeeLink } from './ErpEmployeeLink';

export type MarketingSubModuleId =
  | 'marketing_campaigns'
  | 'marketing_trade_promo'
  | 'marketing_content_social'
  | 'marketing_crm_leads';

interface ErpMarketingSuitePanelProps {
  mode: MarketingSubModuleId;
  state: ErpSuiteState | null;
  currentUserName: string;
  onStateUpdated: (next: ErpSuiteState) => void;
}

const fmtVnd = (n: number | undefined) => `${Math.round(Number(n || 0)).toLocaleString('vi-VN')} đ`;

const CHANNEL_LABELS: Record<ErpMarketingCampaign['channel'], string> = {
  facebook_ads: 'Facebook Ads',
  tiktok_ads: 'TikTok Ads / Shop',
  google_ads: 'Google Search / GDN',
  shopee_ads: 'Shopee / Sàn TMĐT',
  zalo_oa: 'Zalo OA / Mini App',
  offline_event: 'Sự kiện / Activation',
  multi_channel: 'Đa kênh (Omnichannel)',
};

const TRADE_TYPE_LABELS: Record<ErpMarketingTradeProgram['programType'], string> = {
  voucher: 'Mã Voucher / Coupon',
  discount_tier: 'Chiết khấu Bậc thang',
  posm_display: 'Trưng bày POSM / Standee',
  sampling: 'Sampling / Dùng thử',
  rebate_npp: 'Thưởng Rebate NPP',
  combo_bundle: 'Combo / Mua tặng kèm',
};

const CONTENT_TYPE_LABELS: Record<ErpMarketingContentItem['contentType'], string> = {
  short_video: 'Video ngắn (Reels/TikTok)',
  livestream: 'Phiên Livestream',
  seo_blog: 'Bài viết SEO / Website',
  social_post: 'Bài đăng Social',
  brand_asset: 'Ấn phẩm Thương hiệu',
  pr_release: 'Bài PR / Báo chí',
};

const LEAD_TYPE_LABELS: Record<ErpMarketingLead['leadType'], string> = {
  b2b_distributor: 'Nhà phân phối / Đại lý GT',
  horeca_cafe: 'Quán Cà phê / HORECA',
  affiliate_ctv: 'Affiliate / KOC / CTV',
  dropship_partner: 'Đối tác Dropshipping',
  retail_vip: 'Khách hàng VIP / Doanh nghiệp',
};

const LEAD_STAGE_LABELS: Record<ErpMarketingLead['stage'], string> = {
  new: 'Mới tiếp nhận',
  contacted: 'Đã liên hệ',
  sampling: 'Đã gửi mẫu thử',
  proposal: 'Đã báo giá / HĐ',
  won: 'Chốt thành công',
  lost: 'Tạm dừng / Mất',
};

export const ErpMarketingSuitePanel: React.FC<ErpMarketingSuitePanelProps> = ({
  mode,
  state,
  currentUserName,
  onStateUpdated,
}) => {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  const campaigns = state?.marketingCampaigns || [];
  const tradePrograms = state?.marketingTradePrograms || [];
  const contents = state?.marketingContents || [];
  const leads = state?.marketingLeads || [];
  const productCatalog = state?.productCatalog || [];

  // Campaign Form
  const [campForm, setCampForm] = useState({
    code: '',
    name: '',
    channel: 'multi_channel' as ErpMarketingCampaign['channel'],
    objective: 'conversions' as ErpMarketingCampaign['objective'],
    budgetVnd: '0',
    spentVnd: '0',
    revenueAttributedVnd: '0',
    leadsCount: '0',
    ordersCount: '0',
    ownerName: currentUserName,
    startDate: today,
    endDate: today,
    status: 'active' as ErpMarketingCampaign['status'],
    utmCode: '',
    notes: '',
  });

  // Trade Promo Form
  const [tradeForm, setTradeForm] = useState({
    code: '',
    name: '',
    programType: 'voucher' as ErpMarketingTradeProgram['programType'],
    targetChannel: 'all' as ErpMarketingTradeProgram['targetChannel'],
    voucherCode: '',
    discountPct: '10',
    budgetVnd: '0',
    usedVnd: '0',
    targetOutlets: '0',
    achievedOutlets: '0',
    linkedSku: '',
    ownerName: currentUserName,
    startDate: today,
    endDate: today,
    status: 'active' as ErpMarketingTradeProgram['status'],
    notes: '',
  });

  // Content Form
  const [contentForm, setContentForm] = useState({
    code: '',
    title: '',
    contentType: 'short_video' as ErpMarketingContentItem['contentType'],
    platform: 'tiktok' as ErpMarketingContentItem['platform'],
    assigneeName: currentUserName,
    publishDate: today,
    viewsCount: '0',
    engagementCount: '0',
    status: 'producing' as ErpMarketingContentItem['status'],
    briefUrl: '',
    notes: '',
  });

  // Lead Form
  const [leadForm, setLeadForm] = useState({
    code: '',
    fullName: '',
    phone: '',
    email: '',
    companyName: '',
    leadType: 'b2b_distributor' as ErpMarketingLead['leadType'],
    sourceChannel: 'Facebook / Zalo OA',
    stage: 'new' as ErpMarketingLead['stage'],
    expectedValueVnd: '0',
    ownerName: currentUserName,
    notes: '',
  });

  const postItem = async (url: string, body: Record<string, unknown>, okMsg: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể lưu dữ liệu Marketing.');
      if (data.state) onStateUpdated(data.state);
      setNotice({ type: 'ok', text: okMsg });
      return true;
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi kết nối.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const deleteItem = async (url: string, okMsg: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(url, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa mục này.');
      if (data.state) onStateUpdated(data.state);
      setNotice({ type: 'ok', text: okMsg });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi xóa dữ liệu.' });
    } finally {
      setBusy(false);
    }
  };

  const kpis = useMemo(() => {
    if (mode === 'marketing_campaigns') {
      const budget = campaigns.reduce((s, c) => s + c.budgetVnd, 0);
      const spent = campaigns.reduce((s, c) => s + c.spentVnd, 0);
      const rev = campaigns.reduce((s, c) => s + c.revenueAttributedVnd, 0);
      const roas = spent > 0 ? (rev / spent).toFixed(2) : '0.00';
      return [
        { label: 'Tổng chiến dịch', value: String(campaigns.length) },
        { label: 'Ngân sách duyệt', value: fmtVnd(budget) },
        { label: 'Đã chi tiêu', value: fmtVnd(spent) },
        { label: 'Doanh thu mang về / ROAS', value: `${fmtVnd(rev)} (${roas}x)` },
      ];
    }
    if (mode === 'marketing_trade_promo') {
      const budget = tradePrograms.reduce((s, p) => s + p.budgetVnd, 0);
      const used = tradePrograms.reduce((s, p) => s + p.usedVnd, 0);
      const outlets = tradePrograms.reduce((s, p) => s + p.achievedOutlets, 0);
      return [
        { label: 'Chương trình Trade/POSM', value: String(tradePrograms.length) },
        { label: 'Ngân sách Trade', value: fmtVnd(budget) },
        { label: 'Đã giải ngân', value: fmtVnd(used) },
        { label: 'Điểm bán đã phủ', value: outlets.toLocaleString('vi-VN') },
      ];
    }
    if (mode === 'marketing_content_social') {
      const views = contents.reduce((s, c) => s + c.viewsCount, 0);
      const eng = contents.reduce((s, c) => s + c.engagementCount, 0);
      const pub = contents.filter((c) => c.status === 'published').length;
      return [
        { label: 'Kế hoạch nội dung', value: String(contents.length) },
        { label: 'Đã xuất bản', value: String(pub) },
        { label: 'Tổng lượt xem (Views)', value: views.toLocaleString('vi-VN') },
        { label: 'Tổng tương tác', value: eng.toLocaleString('vi-VN') },
      ];
    }
    const pipelineVal = leads
      .filter((l) => l.stage !== 'lost')
      .reduce((s, l) => s + l.expectedValueVnd, 0);
    const wonCount = leads.filter((l) => l.stage === 'won').length;
    return [
      { label: 'Tổng Lead / Đối tác', value: String(leads.length) },
      { label: 'Đã chốt thành công', value: String(wonCount) },
      { label: 'Giá trị Pipeline dự kiến', value: fmtVnd(pipelineVal) },
      {
        label: 'Affiliate / Dropship',
        value: String(
          leads.filter((l) => l.leadType === 'affiliate_ctv' || l.leadType === 'dropship_partner')
            .length
        ),
      },
    ];
  }, [mode, campaigns, tradePrograms, contents, leads]);

  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none';
  const labelCls = 'block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1';

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {k.label}
            </div>
            <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-white truncate">
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="underline text-[11px]">
            Đóng
          </button>
        </div>
      )}

      {/* ==================== 1. MARKETING CAMPAIGNS ==================== */}
      {mode === 'marketing_campaigns' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await postItem(
                '/api/erp/marketing/campaigns',
                {
                  ...campForm,
                  budgetVnd: Number(campForm.budgetVnd || 0),
                  spentVnd: Number(campForm.spentVnd || 0),
                  revenueAttributedVnd: Number(campForm.revenueAttributedVnd || 0),
                  leadsCount: Number(campForm.leadsCount || 0),
                  ordersCount: Number(campForm.ordersCount || 0),
                },
                `Đã lưu chiến dịch ${campForm.name}.`
              );
              if (ok) {
                setCampForm((p) => ({ ...p, code: '', name: '', utmCode: '', notes: '' }));
              }
            }}
            className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-rose-600" />
              Tạo Chiến dịch & Ngân sách MKT
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Mã chiến dịch</label>
                <input
                  type="text"
                  placeholder="MKT-2026-01"
                  value={campForm.code}
                  onChange={(e) => setCampForm((p) => ({ ...p, code: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Kênh triển khai</label>
                <select
                  value={campForm.channel}
                  onChange={(e) =>
                    setCampForm((p) => ({
                      ...p,
                      channel: e.target.value as ErpMarketingCampaign['channel'],
                    }))
                  }
                  className={inputCls}
                >
                  {(Object.keys(CHANNEL_LABELS) as ErpMarketingCampaign['channel'][]).map((ch) => (
                    <option key={ch} value={ch}>
                      {CHANNEL_LABELS[ch]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Tên chiến dịch *</label>
              <input
                type="text"
                required
                placeholder="VD: Ra mắt Cà phê Arabica Cầu Đất Q4"
                value={campForm.name}
                onChange={(e) => setCampForm((p) => ({ ...p, name: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className={labelCls}>Ngân sách (đ)</label>
                <input
                  type="number"
                  min={0}
                  value={campForm.budgetVnd}
                  onChange={(e) => setCampForm((p) => ({ ...p, budgetVnd: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Đã chi (đ)</label>
                <input
                  type="number"
                  min={0}
                  value={campForm.spentVnd}
                  onChange={(e) => setCampForm((p) => ({ ...p, spentVnd: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Doanh thu (đ)</label>
                <input
                  type="number"
                  min={0}
                  value={campForm.revenueAttributedVnd}
                  onChange={(e) =>
                    setCampForm((p) => ({ ...p, revenueAttributedVnd: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Từ ngày</label>
                <input
                  type="date"
                  value={campForm.startDate}
                  onChange={(e) => setCampForm((p) => ({ ...p, startDate: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Đến ngày</label>
                <input
                  type="date"
                  value={campForm.endDate}
                  onChange={(e) => setCampForm((p) => ({ ...p, endDate: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Người phụ trách</label>
                <input
                  type="text"
                  value={campForm.ownerName}
                  onChange={(e) => setCampForm((p) => ({ ...p, ownerName: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>UTM / Tracking</label>
                <input
                  type="text"
                  placeholder="utm_campaign=roar_q4"
                  value={campForm.utmCode}
                  onChange={(e) => setCampForm((p) => ({ ...p, utmCode: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Lưu Chiến dịch
            </button>
          </form>

          <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Danh sách Chiến dịch & Hiệu quả ROAS ({campaigns.length})
            </h3>
            {campaigns.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-10 text-center text-xs text-slate-500">
                Chưa có chiến dịch Marketing nào (0). Tạo chiến dịch đầu tiên bên trái.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                      <th className="py-2 pr-2">Chiến dịch / Kênh</th>
                      <th className="py-2 px-2 text-right">Ngân sách</th>
                      <th className="py-2 px-2 text-right">Đã chi</th>
                      <th className="py-2 px-2 text-right">Doanh thu / ROAS</th>
                      <th className="py-2 px-2">Phụ trách</th>
                      <th className="py-2 pl-2 text-right">Xóa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {campaigns.map((c) => {
                      const roas = c.spentVnd > 0 ? (c.revenueAttributedVnd / c.spentVnd).toFixed(2) : '0.00';
                      return (
                        <tr key={c.id}>
                          <td className="py-2.5 pr-2">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              <span className="font-mono text-emerald-700 dark:text-emerald-400 mr-1.5">
                                {c.code}
                              </span>
                              {c.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {CHANNEL_LABELS[c.channel]} · {c.startDate} → {c.endDate}
                              {c.utmCode ? ` · ${c.utmCode}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                            {fmtVnd(c.budgetVnd)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                            {fmtVnd(c.spentVnd)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                            <div className="font-bold text-emerald-700 dark:text-emerald-400">
                              {fmtVnd(c.revenueAttributedVnd)}
                            </div>
                            <div className="text-[10px] text-slate-500">ROAS {roas}x</div>
                          </td>
                          <td className="py-2.5 px-2">
                            <ErpEmployeeLink name={c.ownerName} className="text-xs" />
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                deleteItem(`/api/erp/marketing/campaigns/${c.id}`, 'Đã xóa chiến dịch.')
                              }
                              className="rounded p-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 2. TRADE MARKETING, VOUCHER & POSM ==================== */}
      {mode === 'marketing_trade_promo' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await postItem(
                '/api/erp/marketing/trade-programs',
                {
                  ...tradeForm,
                  discountPct: Number(tradeForm.discountPct || 0),
                  budgetVnd: Number(tradeForm.budgetVnd || 0),
                  usedVnd: Number(tradeForm.usedVnd || 0),
                  targetOutlets: Number(tradeForm.targetOutlets || 0),
                  achievedOutlets: Number(tradeForm.achievedOutlets || 0),
                },
                `Đã lưu chương trình Trade MKT ${tradeForm.name}.`
              );
              if (ok) {
                setTradeForm((p) => ({ ...p, code: '', name: '', voucherCode: '', notes: '' }));
              }
            }}
            className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Gift className="h-4 w-4 text-amber-600" />
              Tạo Chương trình Trade / Voucher / POSM
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Mã chương trình</label>
                <input
                  type="text"
                  placeholder="TRD-2026-01"
                  value={tradeForm.code}
                  onChange={(e) => setTradeForm((p) => ({ ...p, code: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Loại hình Trade</label>
                <select
                  value={tradeForm.programType}
                  onChange={(e) =>
                    setTradeForm((p) => ({
                      ...p,
                      programType: e.target.value as ErpMarketingTradeProgram['programType'],
                    }))
                  }
                  className={inputCls}
                >
                  {(Object.keys(TRADE_TYPE_LABELS) as ErpMarketingTradeProgram['programType'][]).map(
                    (t) => (
                      <option key={t} value={t}>
                        {TRADE_TYPE_LABELS[t]}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Tên chương trình *</label>
              <input
                type="text"
                required
                placeholder="VD: Trưng bày kệ ROAR + Tặng 10% Điều rang muối"
                value={tradeForm.name}
                onChange={(e) => setTradeForm((p) => ({ ...p, name: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Sản phẩm ROAR áp dụng (Tìm nhanh SKU / Viết tắt)</label>
              <ErpSmartProductPicker
                options={productCatalog.map((p) => ({
                  sku: p.sku,
                  productName: p.name,
                  barcode: p.barcode,
                  unit: p.unit,
                  categoryLabel: p.category,
                  priceVnd: p.baseListPriceVnd,
                }))}
                selectedSku={tradeForm.linkedSku}
                placeholder="Gõ mã SKU, viết tắt (drm, cpacd, mc)..."
                onSelect={(prod) => setTradeForm((p) => ({ ...p, linkedSku: prod.sku }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Mã Voucher (nếu có)</label>
                <input
                  type="text"
                  placeholder="ROAR10, TET2026"
                  value={tradeForm.voucherCode}
                  onChange={(e) => setTradeForm((p) => ({ ...p, voucherCode: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Chiết khấu (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={tradeForm.discountPct}
                  onChange={(e) => setTradeForm((p) => ({ ...p, discountPct: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Ngân sách Trade (đ)</label>
                <input
                  type="number"
                  min={0}
                  value={tradeForm.budgetVnd}
                  onChange={(e) => setTradeForm((p) => ({ ...p, budgetVnd: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Mục tiêu Điểm bán</label>
                <input
                  type="number"
                  min={0}
                  value={tradeForm.targetOutlets}
                  onChange={(e) => setTradeForm((p) => ({ ...p, targetOutlets: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Lưu Chương trình Trade MKT
            </button>
          </form>

          <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Chương trình Trade MKT, Voucher & Trưng bày POSM ({tradePrograms.length})
            </h3>
            {tradePrograms.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-10 text-center text-xs text-slate-500">
                Chưa có chương trình Trade Marketing nào (0).
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                      <th className="py-2 pr-2">Chương trình / Loại</th>
                      <th className="py-2 px-2">SKU / Voucher</th>
                      <th className="py-2 px-2 text-right">Ngân sách / Đã dùng</th>
                      <th className="py-2 px-2 text-right">Điểm bán</th>
                      <th className="py-2 px-2">Phụ trách</th>
                      <th className="py-2 pl-2 text-right">Xóa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {tradePrograms.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2.5 pr-2">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            <span className="font-mono text-amber-700 dark:text-amber-400 mr-1.5">
                              {t.code}
                            </span>
                            {t.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {TRADE_TYPE_LABELS[t.programType]} · Kênh: {t.targetChannel.toUpperCase()}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[11px]">
                          {t.linkedSku && <div>SKU: {t.linkedSku}</div>}
                          {t.voucherCode && (
                            <div className="text-emerald-700 dark:text-emerald-400 font-bold">
                              {t.voucherCode} (-{t.discountPct || 0}%)
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          <div>{fmtVnd(t.budgetVnd)}</div>
                          <div className="text-[10px] text-slate-500">Dùng: {fmtVnd(t.usedVnd)}</div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          {t.achievedOutlets} / {t.targetOutlets}
                        </td>
                        <td className="py-2.5 px-2">
                          <ErpEmployeeLink name={t.ownerName} className="text-xs" />
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              deleteItem(`/api/erp/marketing/trade-programs/${t.id}`, 'Đã xóa chương trình Trade.')
                            }
                            className="rounded p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 3. CONTENT, BRAND & LIVESTREAM ==================== */}
      {mode === 'marketing_content_social' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await postItem(
                '/api/erp/marketing/content',
                {
                  ...contentForm,
                  viewsCount: Number(contentForm.viewsCount || 0),
                  engagementCount: Number(contentForm.engagementCount || 0),
                },
                `Đã lưu lịch nội dung "${contentForm.title}".`
              );
              if (ok) {
                setContentForm((p) => ({ ...p, code: '', title: '', briefUrl: '', notes: '' }));
              }
            }}
            className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Film className="h-4 w-4 text-purple-600" />
              Lên Lịch Content / Brand / Livestream
            </h3>
            <div>
              <label className={labelCls}>Tiêu đề nội dung / Phiên Live *</label>
              <input
                type="text"
                required
                placeholder="VD: Mega Live Rang mộc Arabica Cầu Đất 20h"
                value={contentForm.title}
                onChange={(e) => setContentForm((p) => ({ ...p, title: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Định dạng</label>
                <select
                  value={contentForm.contentType}
                  onChange={(e) =>
                    setContentForm((p) => ({
                      ...p,
                      contentType: e.target.value as ErpMarketingContentItem['contentType'],
                    }))
                  }
                  className={inputCls}
                >
                  {(Object.keys(CONTENT_TYPE_LABELS) as ErpMarketingContentItem['contentType'][]).map(
                    (ct) => (
                      <option key={ct} value={ct}>
                        {CONTENT_TYPE_LABELS[ct]}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className={labelCls}>Nền tảng</label>
                <select
                  value={contentForm.platform}
                  onChange={(e) =>
                    setContentForm((p) => ({
                      ...p,
                      platform: e.target.value as ErpMarketingContentItem['platform'],
                    }))
                  }
                  className={inputCls}
                >
                  <option value="tiktok">TikTok</option>
                  <option value="facebook">Facebook</option>
                  <option value="youtube">YouTube</option>
                  <option value="website">Website / SEO</option>
                  <option value="instagram">Instagram</option>
                  <option value="zalo">Zalo OA</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Người thực hiện</label>
                <input
                  type="text"
                  value={contentForm.assigneeName}
                  onChange={(e) => setContentForm((p) => ({ ...p, assigneeName: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Ngày đăng / Phát sóng</label>
                <input
                  type="date"
                  value={contentForm.publishDate}
                  onChange={(e) => setContentForm((p) => ({ ...p, publishDate: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Lượt xem (Views)</label>
                <input
                  type="number"
                  min={0}
                  value={contentForm.viewsCount}
                  onChange={(e) => setContentForm((p) => ({ ...p, viewsCount: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Trạng thái</label>
                <select
                  value={contentForm.status}
                  onChange={(e) =>
                    setContentForm((p) => ({
                      ...p,
                      status: e.target.value as ErpMarketingContentItem['status'],
                    }))
                  }
                  className={inputCls}
                >
                  <option value="brief">Lên Brief</option>
                  <option value="producing">Đang sản xuất</option>
                  <option value="review">Chờ duyệt Brand</option>
                  <option value="scheduled">Đã lên lịch</option>
                  <option value="published">Đã xuất bản</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Lưu Kế hoạch Nội dung
            </button>
          </form>

          <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Lịch Sản xuất Content, Brand & Livestream ({contents.length})
            </h3>
            {contents.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-10 text-center text-xs text-slate-500">
                Chưa có nội dung nào trong lịch sản xuất (0).
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {contents.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        <span className="font-mono text-purple-700 dark:text-purple-400 mr-1.5">
                          {item.code}
                        </span>
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {CONTENT_TYPE_LABELS[item.contentType]} · {item.platform.toUpperCase()} ·
                        Ngày: {item.publishDate} · Thực hiện:{' '}
                        <ErpEmployeeLink name={item.assigneeName} className="text-[11px]" />
                      </div>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-slate-600 dark:text-slate-300">
                        {item.viewsCount.toLocaleString('vi-VN')} views
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {item.status}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          deleteItem(`/api/erp/marketing/content/${item.id}`, 'Đã xóa mục nội dung.')
                        }
                        className="rounded p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 4. CRM LEADS, AFFILIATE & DROPSHIP ==================== */}
      {mode === 'marketing_crm_leads' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await postItem(
                '/api/erp/marketing/leads',
                {
                  ...leadForm,
                  expectedValueVnd: Number(leadForm.expectedValueVnd || 0),
                },
                `Đã thêm khách hàng tiềm năng ${leadForm.fullName}.`
              );
              if (ok) {
                setLeadForm((p) => ({
                  ...p,
                  code: '',
                  fullName: '',
                  phone: '',
                  email: '',
                  companyName: '',
                  expectedValueVnd: '0',
                  notes: '',
                }));
              }
            }}
            className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-sky-600" />
              Thêm Lead B2B / Affiliate / Dropship
            </h3>
            <div>
              <label className={labelCls}>Họ tên khách hàng / Đối tác *</label>
              <input
                type="text"
                required
                placeholder="VD: Nguyễn Minh Khôi"
                value={leadForm.fullName}
                onChange={(e) => setLeadForm((p) => ({ ...p, fullName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Số điện thoại</label>
                <input
                  type="text"
                  placeholder="090x xxx xxx"
                  value={leadForm.phone}
                  onChange={(e) => setLeadForm((p) => ({ ...p, phone: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Công ty / Chuỗi quán</label>
                <input
                  type="text"
                  placeholder="Chuỗi Cafe / NPP..."
                  value={leadForm.companyName}
                  onChange={(e) => setLeadForm((p) => ({ ...p, companyName: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Phân loại đối tác</label>
                <select
                  value={leadForm.leadType}
                  onChange={(e) =>
                    setLeadForm((p) => ({
                      ...p,
                      leadType: e.target.value as ErpMarketingLead['leadType'],
                    }))
                  }
                  className={inputCls}
                >
                  {(Object.keys(LEAD_TYPE_LABELS) as ErpMarketingLead['leadType'][]).map((lt) => (
                    <option key={lt} value={lt}>
                      {LEAD_TYPE_LABELS[lt]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Giai đoạn Phễu</label>
                <select
                  value={leadForm.stage}
                  onChange={(e) =>
                    setLeadForm((p) => ({
                      ...p,
                      stage: e.target.value as ErpMarketingLead['stage'],
                    }))
                  }
                  className={inputCls}
                >
                  {(Object.keys(LEAD_STAGE_LABELS) as ErpMarketingLead['stage'][]).map((st) => (
                    <option key={st} value={st}>
                      {LEAD_STAGE_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Giá trị dự kiến (đ)</label>
                <input
                  type="number"
                  min={0}
                  value={leadForm.expectedValueVnd}
                  onChange={(e) => setLeadForm((p) => ({ ...p, expectedValueVnd: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Người phụ trách</label>
                <input
                  type="text"
                  value={leadForm.ownerName}
                  onChange={(e) => setLeadForm((p) => ({ ...p, ownerName: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Lưu Lead vào CRM
            </button>
          </form>

          <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Phễu Khách hàng CRM, Affiliate & Đối tác Dropshipping ({leads.length})
            </h3>
            {leads.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-10 text-center text-xs text-slate-500">
                Chưa có Lead / Đối tác nào trong phễu CRM (0).
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                      <th className="py-2 pr-2">Khách hàng / Đối tác</th>
                      <th className="py-2 px-2">Loại / Giai đoạn</th>
                      <th className="py-2 px-2 text-right">Giá trị dự kiến</th>
                      <th className="py-2 px-2">Phụ trách</th>
                      <th className="py-2 pl-2 text-right">Xóa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {leads.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2.5 pr-2">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            <span className="font-mono text-sky-700 dark:text-sky-400 mr-1.5">
                              {l.code}
                            </span>
                            {l.fullName}
                            {l.companyName ? ` · ${l.companyName}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {l.phone || '—'} · Nguồn: {l.sourceChannel}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {LEAD_TYPE_LABELS[l.leadType]}
                          </div>
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                            {LEAD_STAGE_LABELS[l.stage]}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold">
                          {fmtVnd(l.expectedValueVnd)}
                        </td>
                        <td className="py-2.5 px-2">
                          <ErpEmployeeLink name={l.ownerName} className="text-xs" />
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              deleteItem(`/api/erp/marketing/leads/${l.id}`, 'Đã xóa Lead.')
                            }
                            className="rounded p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

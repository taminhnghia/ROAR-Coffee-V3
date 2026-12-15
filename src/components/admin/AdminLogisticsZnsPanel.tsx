import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  MessageSquare,
  Package,
  Printer,
  RefreshCw,
  Save,
  Send,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useI18n } from '../../i18n/I18nContext';

type CarrierCode = 'ghn' | 'ghtk' | 'viettelpost';
type ZnsEventKey = 'order_confirmed' | 'roasting' | 'shipped' | 'delivered';

interface CarrierQuoteItem {
  code: CarrierCode;
  name: string;
  shortName: string;
  serviceLabel: string;
  feeVnd: number;
  standardFeeVnd: number;
  eta: string;
  liveApiConnected: boolean;
}

interface WaybillRow {
  id: number;
  order_id: number;
  order_number: string;
  carrier: CarrierCode;
  tracking_code: string;
  recipient_name: string;
  recipient_phone: string;
  destination_address: string;
  province: string;
  district: string;
  weight_grams: number;
  cod_amount_vnd: number;
  shipping_fee_vnd: number;
  service_note: string;
  dispatch_mode: string;
  status: string;
  created_at: string;
}

interface OrderBrief {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  shipping_address: string;
  total_vnd: number;
  order_status: string;
  payment_status: string;
  tracking_code?: string;
  created_at: string;
}

interface ZnsTemplateItem {
  event_key: ZnsEventKey;
  enabled: number;
  template_id: string;
  title_vi: string;
  body_preview: string;
}

interface ZnsLogItem {
  id: number;
  order_number: string;
  event_key: string;
  template_id: string;
  recipient_phone: string;
  recipient_name: string;
  rendered_message: string;
  delivery_mode: string;
  status: string;
  response_note: string;
  created_at: string;
}

const VIETNAM_PROVINCES = [
  'TP. Hồ Chí Minh',
  'Hà Nội',
  'Đà Nẵng',
  'Đắk Lắk',
  'Lâm Đồng',
  'Bình Dương',
  'Đồng Nai',
  'Cần Thơ',
  'Hải Phòng',
  'Khánh Hòa',
  'Gia Lai',
  'Bà Rịa - Vũng Tàu',
];

const CARRIER_LABELS: Record<CarrierCode, string> = {
  ghn: 'GHN Express',
  ghtk: 'GHTK Tiết Kiệm',
  viettelpost: 'Viettel Post',
};

const WAYBILL_STATUS_OPTIONS = [
  { value: 'ready_to_pick', vi: 'Chờ lấy hàng', en: 'Ready to Pick' },
  { value: 'picking', vi: 'Đang lấy hàng', en: 'Picking Up' },
  { value: 'in_transit', vi: 'Đang trung chuyển', en: 'In Transit' },
  { value: 'delivered', vi: 'Giao thành công', en: 'Delivered' },
  { value: 'cancelled', vi: 'Đã hủy vận đơn', en: 'Cancelled' },
];

export const AdminLogisticsZnsPanel: React.FC = () => {
  const { apiFetch, showToast } = useStore();
  const { t } = useI18n();

  const [activeTab, setActiveTab] = useState<'shipping' | 'zns'>('shipping');
  const [loading, setLoading] = useState(true);

  // Shipping state
  const [carrierConnections, setCarrierConnections] = useState({ ghn: false, ghtk: false, viettelpost: false });
  const [waybills, setWaybills] = useState<WaybillRow[]>([]);
  const [orders, setOrders] = useState<OrderBrief[]>([]);

  const [selectedOrderId, setSelectedOrderId] = useState<number>(0);
  const [carrier, setCarrier] = useState<CarrierCode>('ghn');
  const [province, setProvince] = useState('TP. Hồ Chí Minh');
  const [district, setDistrict] = useState('Quận 1');
  const [weightGrams, setWeightGrams] = useState(1000);
  const [codAmountVnd, setCodAmountVnd] = useState(0);
  const [serviceNote, setServiceNote] = useState('Cà phê rang mộc tươi — giữ khô ráo, không đè nặng');
  const [quotes, setQuotes] = useState<CarrierQuoteItem[]>([]);
  const [zoneLabel, setZoneLabel] = useState('');
  const [creatingWaybill, setCreatingWaybill] = useState(false);
  const [printingWaybill, setPrintingWaybill] = useState<WaybillRow | null>(null);

  // Zalo ZNS state
  const [zaloOaConnected, setZaloOaConnected] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [templates, setTemplates] = useState<ZnsTemplateItem[]>([]);
  const [znsLogs, setZnsLogs] = useState<ZnsLogItem[]>([]);
  const [savingZns, setSavingZns] = useState(false);
  const [testEventKey, setTestEventKey] = useState<ZnsEventKey>('roasting');
  const [testPhone, setTestPhone] = useState('');
  const [testOrderId, setTestOrderId] = useState<number>(0);
  const [sendingTest, setSendingTest] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [shipRes, znsRes] = await Promise.all([
        apiFetch('/api/admin/shipping/overview'),
        apiFetch('/api/admin/zns/overview'),
      ]);
      if (shipRes.ok) {
        const sd = await shipRes.json();
        setCarrierConnections(sd.carrierConnections || { ghn: false, ghtk: false, viettelpost: false });
        setWaybills(Array.isArray(sd.waybills) ? sd.waybills : []);
        const ordList: OrderBrief[] = Array.isArray(sd.orders) ? sd.orders : [];
        setOrders(ordList);
        if (ordList.length > 0) {
          setSelectedOrderId((prev) => prev || ordList[0].id);
        }
      }
      if (znsRes.ok) {
        const zd = await znsRes.json();
        setZaloOaConnected(Boolean(zd.zaloOaConnected));
        setWebhookUrl(zd.webhookUrl || '');
        setTemplates(Array.isArray(zd.templates) ? zd.templates : []);
        setZnsLogs(Array.isArray(zd.logs) ? zd.logs : []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Auto-fill COD when selecting an order
  useEffect(() => {
    const ord = orders.find((o) => o.id === selectedOrderId);
    if (!ord) return;
    setCodAmountVnd(ord.payment_status === 'paid' || ord.payment_status === 'paid_wallet' ? 0 : Number(ord.total_vnd || 0));
  }, [selectedOrderId, orders]);

  // Live shipping rate estimator
  useEffect(() => {
    let alive = true;
    const ord = orders.find((o) => o.id === selectedOrderId);
    fetch('/api/shipping/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        province,
        district,
        weightGrams,
        subtotalVnd: ord ? Number(ord.total_vnd || 0) : 0,
        codAmountVnd,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d) return;
        setQuotes(Array.isArray(d.carriers) ? d.carriers : []);
        setZoneLabel(d.zoneLabelVi || '');
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [province, district, weightGrams, codAmountVnd, selectedOrderId, orders]);

  const handleCreateWaybill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId) {
      showToast(t('Vui lòng chọn đơn hàng cần tạo vận đơn.', 'Please choose an order first.'));
      return;
    }
    setCreatingWaybill(true);
    try {
      const res = await apiFetch('/api/admin/shipping/waybills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: selectedOrderId,
          carrier,
          province,
          district,
          weightGrams,
          codAmountVnd,
          serviceNote,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể tạo vận đơn.', 'Failed to create waybill.'));
        return;
      }
      showToast(
        t(
          `Đã tạo vận đơn ${data.waybill?.tracking_code} (${CARRIER_LABELS[carrier]})${data.znsDispatched ? ' & tự động kích hoạt Zalo ZNS!' : '!'}`,
          `Created waybill ${data.waybill?.tracking_code}!`
        )
      );
      await loadAll();
    } finally {
      setCreatingWaybill(false);
    }
  };

  const handleUpdateWaybillStatus = async (wbId: number, nextStatus: string) => {
    const res = await apiFetch(`/api/admin/shipping/waybills/${wbId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setWaybills((prev) => prev.map((w) => (w.id === wbId ? { ...w, status: nextStatus } : w)));
      showToast(t('Đã cập nhật trạng thái vận đơn.', 'Updated waybill status.'));
    }
  };

  const handlePrintWaybill = (wb: WaybillRow) => {
    setPrintingWaybill(wb);
  };

  const handleSaveZnsConfig = async () => {
    setSavingZns(true);
    try {
      const res = await apiFetch('/api/admin/zns/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl, templates }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể lưu cấu hình Zalo ZNS.', 'Failed to save ZNS config.'));
        return;
      }
      showToast(t('Đã lưu cấu hình mẫu tin Zalo ZNS & Webhook!', 'Saved Zalo ZNS templates & webhook!'));
      await loadAll();
    } finally {
      setSavingZns(false);
    }
  };

  const handleDispatchTestZns = async () => {
    setSendingTest(true);
    try {
      const res = await apiFetch('/api/admin/zns/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventKey: testEventKey,
          orderId: testOrderId || undefined,
          customerPhone: testPhone.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Gửi thử ZNS thất bại.', 'ZNS dispatch failed.'));
        return;
      }
      showToast(t('Đã kích hoạt gửi thông báo Zalo ZNS & ghi nhật ký!', 'Dispatched Zalo ZNS notification & logged!'));
      await loadAll();
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="rounded-2xl bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] font-bold">
            ROAR LOGISTICS &amp; AUTOMATION HUB
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            {t('Vận Chuyển GHN / GHTK / Viettel Post & Thông Báo Zalo ZNS', 'Carrier Waybills (GHN/GHTK/VTP) & Zalo ZNS Automation')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t(
              'Tính cước trực tiếp theo tuyến quận/huyện, sinh mã vận đơn in phiếu gửi và tự động đẩy thông báo Zalo ZNS mỗi khi đơn đổi trạng thái.',
              'Quote regional Vietnam shipping fees, generate printable carrier waybills, and auto-trigger Zalo ZNS order updates.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('shipping')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'shipping'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#1E2E27] text-slate-700 dark:text-slate-200 hover:bg-slate-200'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>{t('Vận đơn GHN/GHTK/VTP', 'Carrier Waybills')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('zns')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'zns'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#1E2E27] text-slate-700 dark:text-slate-200 hover:bg-slate-200'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{t('Zalo ZNS Tự động', 'Zalo ZNS Templates')}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="p-2 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#1E2E27] cursor-pointer"
            title={t('Làm mới', 'Refresh')}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* TAB 1: CARRIER SHIPPING & WAYBILL DISPATCH */}
      {activeTab === 'shipping' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Waybill Creator + Live Rate Comparison */}
          <form
            onSubmit={handleCreateWaybill}
            className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Package className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Tạo Vận Đơn & So Sánh Cước', 'Create Waybill & Compare Rates')}</span>
              </h3>
              {zoneLabel && (
                <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] font-semibold">
                  {zoneLabel}
                </span>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Chọn đơn hàng cần đẩy vận đơn', 'Select Order to Dispatch')}
                </label>
                <select
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#121D18]"
                >
                  {orders.length === 0 && <option value={0}>{t('Chưa có đơn hàng hoạt động', 'No active orders')}</option>}
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      #{o.order_number} · {o.customer_name} · {Number(o.total_vnd).toLocaleString('vi-VN')}₫ ({o.order_status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('Tỉnh / Thành phố', 'Province / City')}
                  </label>
                  <select
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#121D18]"
                  >
                    {VIETNAM_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('Quận / Huyện', 'District')}
                  </label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="VD: Quận 1, Thủ Đức..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#121D18]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('Khối lượng gói (gram)', 'Package Weight (grams)')}
                  </label>
                  <input
                    type="number"
                    min={200}
                    max={200000}
                    step={100}
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(Math.max(200, Number(e.target.value) || 500))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#121D18] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('Tiền thu hộ COD (₫)', 'COD Collection (₫)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={codAmountVnd}
                    onChange={(e) => setCodAmountVnd(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#121D18] tabular-nums"
                  />
                </div>
              </div>

              {/* Live 3-Carrier Rate Comparison Selector */}
              <div className="space-y-2 pt-1">
                <label className="block font-semibold text-slate-700 dark:text-slate-300">
                  {t('Chọn hãng vận chuyển (So sánh cước trực tiếp)', 'Choose Carrier (Live Rate Comparison)')}
                </label>
                <div className="space-y-2">
                  {quotes.map((q) => {
                    const selected = carrier === q.code;
                    return (
                      <button
                        key={q.code}
                        type="button"
                        onClick={() => setCarrier(q.code)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          selected
                            ? 'border-[#00552B] bg-[#00552B]/8 dark:border-[#C6A667] dark:bg-[#C6A667]/12'
                            : 'border-slate-200 dark:border-[#2C4238] hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-white">{q.name}</span>
                            {q.liveApiConnected && (
                              <span className="text-[10px] font-mono text-[#00552B] dark:text-[#C6A667] font-bold">
                                API LIVE
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {q.serviceLabel} · Dự kiến {q.eta}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                            {q.standardFeeVnd.toLocaleString('vi-VN')}₫
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {q.feeVnd === 0 ? t('Khách được Freeship', 'Customer Freeship') : t('Cước tiêu chuẩn', 'Standard')}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Ghi chú bàn giao bưu tá', 'Courier Handling Note')}
                </label>
                <input
                  type="text"
                  value={serviceNote}
                  onChange={(e) => setServiceNote(e.target.value)}
                  maxLength={180}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#121D18]"
                />
              </div>

              <button
                type="submit"
                disabled={creatingWaybill || !selectedOrderId}
                className="w-full py-2.5 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Truck className="w-4 h-4" />
                <span>
                  {creatingWaybill
                    ? t('Đang sinh mã vận đơn...', 'Generating waybill...')
                    : t('Tạo Vận Đơn & Đẩy Trạng Thái Giao', 'Create Waybill & Dispatch')}
                </span>
              </button>
            </div>
          </form>

          {/* Created Waybills Ledger */}
          <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {t(`Danh sách Vận đơn đã tạo (${waybills.length})`, `Dispatched Waybills (${waybills.length})`)}
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                GHN: {carrierConnections.ghn ? 'Live API' : 'Chuẩn'} · GHTK: {carrierConnections.ghtk ? 'Live API' : 'Chuẩn'} · VTP: {carrierConnections.viettelpost ? 'Live API' : 'Chuẩn'}
              </span>
            </div>

            {waybills.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-[#2C4238] rounded-xl">
                {t('Chưa có vận đơn nào. Chọn một đơn hàng bên trái để tạo mã vận đơn đầu tiên.', 'No waybills yet. Select an order on the left to generate your first waybill.')}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
                {waybills.map((wb) => (
                  <div
                    key={wb.id}
                    className="rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#121D18] p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                          {wb.tracking_code}
                        </span>
                        <span className="text-[11px] text-slate-500">· {CARRIER_LABELS[wb.carrier] || wb.carrier}</span>
                        <span className="text-[11px] font-mono text-slate-500">· #{wb.order_number}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={wb.status}
                          onChange={(e) => void handleUpdateWaybillStatus(wb.id, e.target.value)}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-[11px] font-semibold"
                        >
                          {WAYBILL_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.vi}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handlePrintWaybill(wb)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white font-semibold text-[11px] transition-colors cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{t('In phiếu', 'Print')}</span>
                        </button>
                      </div>
                    </div>
                    <div className="text-[11.5px] text-slate-700 dark:text-slate-300">
                      <strong>{wb.recipient_name}</strong> ({wb.recipient_phone}) — {wb.destination_address || `${wb.district}, ${wb.province}`}
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>KL: {wb.weight_grams}g</span>
                      <span>Cước: {Number(wb.shipping_fee_vnd).toLocaleString('vi-VN')}₫</span>
                      <span>COD: {Number(wb.cod_amount_vnd).toLocaleString('vi-VN')}₫</span>
                      <span>{String(wb.created_at || '').slice(0, 16)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AUTOMATED ZALO ZNS ORDER STATUS TEMPLATES & LOGS */}
      {activeTab === 'zns' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t('Mẫu Thông Báo Zalo ZNS Tự Động Theo Trạng Thái Đơn', 'Automated Zalo ZNS Event Templates')}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {zaloOaConnected
                    ? t('Đã kết nối Zalo OA Business API trực tiếp từ biến môi trường máy chủ.', 'Connected directly to Zalo OA Business API via server environment.')
                    : t('Hỗ trợ đẩy tự động qua Webhook HTTPS (n8n/Zalo ZNS Gateway) hoặc ZALO_OA_ACCESS_TOKEN trên máy chủ.', 'Supports HTTPS Webhook relay or server-side ZALO_OA_ACCESS_TOKEN.')}
                </p>
              </div>
              <button
                type="button"
                disabled={savingZns}
                onClick={() => void handleSaveZnsConfig()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingZns ? t('Đang lưu...', 'Saving...') : t('Lưu cấu hình ZNS', 'Save ZNS Config')}</span>
              </button>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Webhook HTTPS chuyển tiếp Zalo ZNS (Tùy chọn)', 'Optional HTTPS ZNS Relay Webhook URL')}
              </label>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://your-zns-gateway.example.com/webhook/roar-zns"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#121D18]"
              />
            </div>

            <div className="space-y-3">
              {templates.map((tpl, idx) => (
                <div
                  key={tpl.event_key}
                  className="rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#121D18] p-3.5 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 font-bold text-slate-900 dark:text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(tpl.enabled)}
                        onChange={(e) =>
                          setTemplates((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, enabled: e.target.checked ? 1 : 0 } : item))
                          )
                        }
                        className="accent-[#00552B]"
                      />
                      <span>{tpl.title_vi}</span>
                      <span className="font-mono text-[10.5px] text-[#00552B] dark:text-[#C6A667]">
                        ({tpl.event_key})
                      </span>
                    </label>
                    <input
                      type="text"
                      value={tpl.template_id}
                      onChange={(e) =>
                        setTemplates((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, template_id: e.target.value } : item))
                        )
                      }
                      placeholder="Template ID"
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] font-mono text-[11px] w-48"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={tpl.body_preview}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, body_preview: e.target.value } : item))
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-xs"
                  />
                  <p className="text-[10.5px] text-slate-500">
                    Biến hỗ trợ: <code>{'{{order_number}}'}</code>, <code>{'{{customer_name}}'}</code>, <code>{'{{total_vnd}}'}</code>, <code>{'{{tracking_code}}'}</code>, <code>{'{{carrier_name}}'}</code>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Test Dispatch & Audit Log */}
          <div className="xl:col-span-5 space-y-5">
            <div className="rounded-2xl bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Send className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Gửi thử / Kích hoạt ZNS thủ công', 'Test / Manual ZNS Trigger')}</span>
              </h3>
              <div className="space-y-2.5">
                <select
                  value={testEventKey}
                  onChange={(e) => setTestEventKey(e.target.value as ZnsEventKey)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#121D18]"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.event_key} value={tpl.event_key}>
                      {tpl.title_vi} ({tpl.event_key})
                    </option>
                  ))}
                </select>
                <select
                  value={testOrderId}
                  onChange={(e) => setTestOrderId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#121D18]"
                >
                  <option value={0}>{t('— Hoặc nhập SĐT thử nghiệm bên dưới —', '— Or enter a test phone below —')}</option>
                  {orders.slice(0, 30).map((o) => (
                    <option key={o.id} value={o.id}>
                      #{o.order_number} · {o.customer_name} ({o.customer_phone})
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder={t('SĐT nhận tin ZNS (VD: 0904313192)', 'Recipient phone (e.g. 0904313192)')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#121D18]"
                />
                <button
                  type="button"
                  disabled={sendingTest}
                  onClick={() => void handleDispatchTestZns()}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingTest ? t('Đang gửi...', 'Sending...') : t('Gửi thông báo Zalo ZNS ngay', 'Send ZNS Notification Now')}</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {t(`Nhật ký gửi Zalo ZNS (${znsLogs.length})`, `Zalo ZNS Dispatch Log (${znsLogs.length})`)}
              </h3>
              {znsLogs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('Chưa có lượt gửi ZNS nào.', 'No ZNS dispatches logged yet.')}
                </p>
              ) : (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {znsLogs.map((lg) => (
                    <div
                      key={lg.id}
                      className="rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#121D18] p-3 space-y-1 text-[11.5px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                          {lg.event_key} · #{lg.order_number}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
                          <CheckCircle2 className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" />
                          {lg.status}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{lg.rendered_message}</p>
                      <p className="text-[10.5px] text-slate-500">
                        {lg.recipient_phone} · {lg.response_note}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Inline Printable Waybill Modal (iframe-safe) */}
      {printingWaybill && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          onClick={() => setPrintingWaybill(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white text-slate-900 border-2 border-[#00552B] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-dashed border-slate-300 pb-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] font-bold">
                  ROAR COFFEE® · {CARRIER_LABELS[printingWaybill.carrier] || printingWaybill.carrier}
                </p>
                <p className="font-mono text-xl font-extrabold text-slate-900 mt-0.5">
                  {printingWaybill.tracking_code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintingWaybill(null)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Mã đơn hàng</dt>
                <dd className="font-mono font-bold">#{printingWaybill.order_number}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Người nhận</dt>
                <dd className="font-semibold text-right">{printingWaybill.recipient_name} · {printingWaybill.recipient_phone}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Địa chỉ giao hàng</dt>
                <dd className="font-medium mt-0.5">{printingWaybill.destination_address || `${printingWaybill.district}, ${printingWaybill.province}`}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Khối lượng gói</dt>
                <dd className="font-mono font-semibold">{printingWaybill.weight_grams}g</dd>
              </div>
              <div>
                <dt className="text-slate-500">Ghi chú bưu tá</dt>
                <dd className="mt-0.5">{printingWaybill.service_note || 'Cà phê rang mộc tươi — giữ khô ráo'}</dd>
              </div>
            </dl>
            <div className="rounded-xl bg-[#F5EFE4] p-3 flex items-center justify-between text-xs font-bold text-[#003D25]">
              <span>COD thu hộ: {Number(printingWaybill.cod_amount_vnd).toLocaleString('vi-VN')}₫</span>
              <span>Cước: {Number(printingWaybill.shipping_fee_vnd).toLocaleString('vi-VN')}₫</span>
            </div>
            <div className="flex items-center justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => setPrintingWaybill(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer"
              >
                {t('Đóng', 'Close')}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('In phiếu giao', 'Print Slip')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

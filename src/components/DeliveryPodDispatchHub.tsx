import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eraser, FileSignature, MapPin, Plus, Printer, Truck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';

interface DeliveryPodRecord {
  id: number;
  delivery_code: string;
  order_number: string;
  recipient_company: string;
  recipient_address: string;
  recipient_phone: string;
  route_zone: string;
  driver_name: string;
  scheduled_date: string;
  items_json: string;
  total_cartons: number;
  status: string;
  signer_name: string;
  received_cartons: number;
  pod_notes: string;
  signature_data_url: string;
  signed_at: string;
}

export const DeliveryPodDispatchHub: React.FC<{ adminMode?: boolean; initialCode?: string }> = ({
  adminMode = false,
  initialCode,
}) => {
  const { t } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [deliveries, setDeliveries] = useState<DeliveryPodRecord[]>([]);
  const [selectedCode, setSelectedCode] = useState(initialCode || '');

  // Signature pad
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [signerName, setSignerName] = useState('');
  const [receivedCartons, setReceivedCartons] = useState(1);
  const [podNotes, setPodNotes] = useState('');

  // Admin create dispatch
  const [company, setCompany] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [routeZone, setRouteZone] = useState('Tuyến Trung tâm Q.1 – Q.3');
  const [driverName, setDriverName] = useState('Nguyễn Văn Hùng');
  const [cartons, setCartons] = useState(3);
  const [itemSummary, setItemSummary] = useState('House Espresso Blend 70/30 (1kg) × 20 gói');

  const loadDeliveries = async () => {
    const res = await apiFetch('/api/specialty/deliveries');
    if (res.ok) {
      const d = await res.json();
      const list: DeliveryPodRecord[] = Array.isArray(d.deliveries) ? d.deliveries : [];
      setDeliveries(list);
      if (!selectedCode && list.length > 0) {
        setSelectedCode(list[0].delivery_code);
        setReceivedCartons(list[0].total_cartons || 1);
      }
    }
  };

  useEffect(() => {
    void loadDeliveries();
  }, []);

  const activeDelivery = deliveries.find((d) => d.delivery_code === selectedCode) || deliveries[0] || null;

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const { x, y } = getPointerPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#003D25';
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const handleSignPod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDelivery || !canvasRef.current) return;
    if (!signerName.trim() || !hasStroke) {
      showToast(t('Vui lòng nhập họ tên người nhận và ký xác nhận lên khung.', 'Enter receiver name and sign on the pad.'));
      return;
    }
    const sigUrl = canvasRef.current.toDataURL('image/png');
    const res = await apiFetch(`/api/specialty/deliveries/${encodeURIComponent(activeDelivery.delivery_code)}/pod`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        signer_name: signerName.trim(),
        received_cartons: receivedCartons,
        pod_notes: podNotes.trim(),
        signature_data_url: sigUrl,
      }),
    });
    if (res.ok) {
      clearCanvas();
      setSignerName('');
      setPodNotes('');
      showToast(t(`Đã ký xác nhận giao nhận điện tử POD cho phiếu ${activeDelivery.delivery_code}!`, `Digital POD signed for ${activeDelivery.delivery_code}!`));
      void loadDeliveries();
    }
  };

  const handleCreateDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !address.trim()) return;
    const res = await apiFetch('/api/specialty/deliveries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipient_company: company.trim(),
        recipient_address: address.trim(),
        recipient_phone: phone.trim(),
        route_zone: routeZone.trim(),
        driver_name: driverName.trim(),
        total_cartons: cartons,
        items: [{ sku: 'ROAR-B2B', name: itemSummary.trim(), qty: cartons }],
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setCompany('');
      setAddress('');
      setPhone('');
      setSelectedCode(d.delivery.delivery_code);
      showToast(t(`Đã tạo phiếu xuất giao ${d.delivery.delivery_code}!`, `Created Delivery Note ${d.delivery.delivery_code}!`));
      void loadDeliveries();
    }
  };

  const activeItems = (() => {
    if (!activeDelivery) return [];
    try {
      return JSON.parse(activeDelivery.items_json || '[]');
    } catch {
      return [];
    }
  })();

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/35 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
              DELIVERY DISPATCH & DIGITAL PROOF OF DELIVERY (POD)
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold">
            {t('Điều Phối Giao Hàng & Ký Biên Bản Giao Nhận Điện Tử (Digital POD)', 'B2B Delivery Dispatch & Electronic Proof of Delivery')}
          </h2>
          <p className="text-xs text-[#F8F5EF]/80 max-w-2xl">
            {t(
              'Phân tuyến tài xế, kiểm đếm số thùng nguyên seal van 1 chiều, khách hàng ký xác nhận trực tiếp trên điện thoại và xuất biên bản giao nhận PDF chuẩn kế toán.',
              'Assign delivery routes, verify carton counts, capture receiver touch signatures on mobile, and print accounting-grade POD receipts.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="print:hidden px-4 py-2 rounded-xl bg-[#C6A667] text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" /> {t('In Biên Bản Giao Nhận', 'Print POD Receipt')}
        </button>
      </div>

      {adminMode && (
        <form onSubmit={handleCreateDispatch} className="print:hidden bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-3 text-xs">
          <p className="text-sm font-bold inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Tạo Phiếu Xuất Kho & Điều Phối Giao Hàng Mới', 'Create New B2B Delivery Note')}</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" required value={company} onChange={(e) => setCompany(e.target.value)} placeholder={t('Đơn vị / Quán nhận hàng *', 'Recipient Company / Cafe *')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <input type="text" required value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t('Địa chỉ giao hàng *', 'Delivery Address *')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('SĐT người nhận', 'Recipient Phone')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <input type="text" value={routeZone} onChange={(e) => setRouteZone(e.target.value)} placeholder={t('Tuyến giao', 'Route Zone')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <input type="text" value={driverName} onChange={(e) => setDriverName(e.target.value)} placeholder={t('Tài xế phụ trách', 'Driver Name')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <div className="flex gap-2">
              <input type="text" value={itemSummary} onChange={(e) => setItemSummary(e.target.value)} placeholder={t('Hàng hóa', 'Items')} className="flex-1 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
              <input type="number" min={1} value={cartons} onChange={(e) => setCartons(Math.max(1, Number(e.target.value) || 1))} className="w-16 px-2 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-center" title="Số thùng" />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#00552B] text-white font-bold cursor-pointer">
            {t('Phát Hành Phiếu Giao Hàng', 'Create Dispatch Note')}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Delivery Queue List */}
        <div className="lg:col-span-5 print:hidden space-y-2.5">
          {deliveries.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setSelectedCode(d.delivery_code);
                setReceivedCartons(d.total_cartons || 1);
              }}
              className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1 text-xs ${
                activeDelivery?.id === d.id
                  ? 'border-[#00552B] bg-[#00552B]/8 dark:border-[#C6A667] dark:bg-[#C6A667]/12'
                  : 'border-[#202020]/12 dark:border-white/12 bg-white dark:bg-[#16221C]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-[#00552B] dark:text-[#E6C987]">{d.delivery_code}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    d.status === 'delivered'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {d.status === 'delivered' ? t('Đã ký nhận POD ✓', 'POD Signed ✓') : t('Đang giao hàng', 'In Transit')}
                </span>
              </div>
              <p className="font-bold text-sm">{d.recipient_company}</p>
              <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 inline-flex items-center gap-1">
                <MapPin className="w-3 h-3 shrink-0" /> {d.recipient_address}
              </p>
              <p className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                {d.route_zone} · {d.driver_name} · {d.total_cartons} {t('thùng', 'cartons')}
              </p>
            </button>
          ))}
        </div>

        {/* Active Delivery Note & Signature Pad */}
        {activeDelivery && (
          <div className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 sm:p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-3">
              <div>
                <p className="text-[11px] font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5" /> {activeDelivery.delivery_code}
                </p>
                <h3 className="text-lg font-bold mt-0.5">{activeDelivery.recipient_company}</h3>
                <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{activeDelivery.recipient_address}</p>
              </div>
              <div className="text-right font-mono text-[11px]">
                <p>{t('Ngày giao:', 'Date:')} <strong>{activeDelivery.scheduled_date}</strong></p>
                <p>{t('Tài xế:', 'Driver:')} <strong>{activeDelivery.driver_name}</strong></p>
                <p>{t('Số kiện:', 'Cartons:')} <strong>{activeDelivery.total_cartons}</strong></p>
              </div>
            </div>

            <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 space-y-1.5">
              <p className="font-bold text-[11px] uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                {t('Danh Mục Hàng Hóa Giao Nhận', 'Delivery Manifest')}
              </p>
              {activeItems.map((it: any, idx: number) => (
                <div key={idx} className="flex justify-between py-1 border-b last:border-b-0 border-[#202020]/8 dark:border-white/10">
                  <span className="font-semibold">{it.name}</span>
                  <span className="font-mono font-bold">× {it.qty}</span>
                </div>
              ))}
            </div>

            {activeDelivery.status === 'delivered' ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="space-y-1">
                  <p className="font-mono font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> {t('ĐÃ XÁC NHẬN GIAO NHẬN POD', 'VERIFIED DIGITAL POD')}
                  </p>
                  <p className="font-bold text-sm">{activeDelivery.signer_name}</p>
                  <p>{t('Số thùng thực nhận:', 'Received cartons:')} <strong>{activeDelivery.received_cartons}/{activeDelivery.total_cartons}</strong></p>
                  {activeDelivery.pod_notes && <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">{activeDelivery.pod_notes}</p>}
                  <p className="font-mono text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">{activeDelivery.signed_at}</p>
                </div>
                <div className="bg-white rounded-xl border border-emerald-500/30 p-3 flex flex-col items-center justify-center min-h-[100px]">
                  {activeDelivery.signature_data_url ? (
                    <img src={activeDelivery.signature_data_url} alt="POD Signature" className="max-h-24 object-contain" />
                  ) : (
                    <span className="font-mono text-emerald-700 font-bold text-xs">SIGNED ELECTRONICALLY</span>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSignPod} className="print:hidden space-y-3 pt-1">
                <p className="font-bold inline-flex items-center gap-1.5 text-[#00552B] dark:text-[#E6C987]">
                  <FileSignature className="w-4 h-4" />
                  <span>{t('Khách Hàng Kiểm Đếm & Ký Xác Nhận Trực Tiếp', 'Receiver Inspection & Electronic Signature')}</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input type="text" required value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder={t('Họ tên người nhận hàng *', 'Receiver Full Name *')} className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
                  <input type="number" min={0} value={receivedCartons} onChange={(e) => setReceivedCartons(Math.max(0, Number(e.target.value) || 0))} placeholder={t('Số thùng nhận', 'Cartons')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-center" />
                </div>
                <input type="text" value={podNotes} onChange={(e) => setPodNotes(e.target.value)} placeholder={t('Ghi chú kiểm đếm (VD: Nguyên seal, đủ thùng)...', 'Inspection notes (e.g. Intact seals)...')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Ký tay bằng chuột hoặc ngón tay vào khung bên dưới:', 'Sign inside the box below:')}</span>
                    <button type="button" onClick={clearCanvas} className="text-[11px] font-semibold inline-flex items-center gap-1 text-red-500 cursor-pointer">
                      <Eraser className="w-3 h-3" /> {t('Xóa ký lại', 'Clear')}
                    </button>
                  </div>
                  <canvas
                    ref={canvasRef}
                    width={520}
                    height={140}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={() => {
                      drawingRef.current = false;
                    }}
                    onPointerLeave={() => {
                      drawingRef.current = false;
                    }}
                    className="w-full h-36 rounded-xl border-2 border-dashed border-[#00552B]/35 bg-white touch-none cursor-crosshair"
                  />
                </div>
                <button type="submit" className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold cursor-pointer">
                  {t('Xác Nhận Đã Nhận Hàng & Lưu Biên Bản POD', 'Confirm Receipt & Lock Digital POD')}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

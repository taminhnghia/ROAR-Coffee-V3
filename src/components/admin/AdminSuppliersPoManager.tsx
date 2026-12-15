import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  PackageCheck,
  Plus,
  Star,
  Trash2,
  Truck,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { type Product, useStore } from '../../context/StoreContext';
import { fetchProductsWithFallback } from '../../lib/staticFallback';
import type { PurchaseOrderRecord, SupplierRecord } from '../../lib/staticEnterpriseRuntime';

interface DraftPoLine {
  id: string;
  productId: number | null;
  sku: string;
  name: string;
  qty: number;
  unitCostVnd: number;
}

export const AdminSuppliersPoManager: React.FC = () => {
  const { t } = useI18n();
  const { apiFetch, formatPrice, showToast } = useStore();

  const [tab, setTab] = useState<'po' | 'suppliers'>('po');
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // New Supplier form
  const [supName, setSupName] = useState('');
  const [supCode, setSupCode] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supRegion, setSupRegion] = useState('');
  const [supCategory, setSupCategory] = useState('green_bean');
  const [supTerms, setSupTerms] = useState('Net 15');
  const [supNotes, setSupNotes] = useState('');

  // New PO form
  const [poSupplierId, setPoSupplierId] = useState<string>('');
  const [poExpectedDate, setPoExpectedDate] = useState(() =>
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [poNotes, setPoNotes] = useState('');
  const [poLines, setPoLines] = useState<DraftPoLine[]>([
    { id: 'po-1', productId: null, sku: '', name: '', qty: 50, unitCostVnd: 135000 },
  ]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [supRes, poRes, prodList] = await Promise.all([
        apiFetch('/api/admin/suppliers'),
        apiFetch('/api/admin/purchase-orders'),
        fetchProductsWithFallback().catch(() => []),
      ]);
      if (supRes.ok) {
        const sd = await supRes.json();
        const list = Array.isArray(sd.suppliers) ? sd.suppliers : [];
        setSuppliers(list);
        if (!poSupplierId && list.length > 0) setPoSupplierId(String(list[0].id));
      }
      if (poRes.ok) {
        const pd = await poRes.json();
        setPurchaseOrders(Array.isArray(pd.purchaseOrders) ? pd.purchaseOrders : []);
      }
      if (Array.isArray(prodList)) setProducts(prodList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    const res = await apiFetch('/api/admin/suppliers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: supName.trim(),
        code: supCode.trim(),
        contactName: supContact.trim(),
        phone: supPhone.trim(),
        email: supEmail.trim(),
        region: supRegion.trim(),
        category: supCategory,
        paymentTerms: supTerms.trim(),
        notes: supNotes.trim(),
        rating: 5,
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(d.error || t('Không thể thêm nhà cung cấp.', 'Unable to add supplier.'));
      return;
    }
    setSupName('');
    setSupCode('');
    setSupContact('');
    setSupPhone('');
    setSupEmail('');
    setSupRegion('');
    setSupNotes('');
    showToast(t('Đã thêm nhà cung cấp mới!', 'Supplier created!'));
    void loadAll();
  };

  const handleDeleteSupplier = async (id: number) => {
    const res = await apiFetch(`/api/admin/suppliers/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
      showToast(t('Đã xóa nhà cung cấp.', 'Supplier deleted.'));
    }
  };

  const handlePickProductForLine = (lineId: string, productIdStr: string) => {
    const pid = Number(productIdStr);
    const prod = products.find((p) => p.id === pid);
    if (!prod) return;
    setPoLines((prev) =>
      prev.map((l) =>
        l.id === lineId
          ? {
              ...l,
              productId: prod.id,
              sku: prod.sku,
              name: prod.name_vi,
              unitCostVnd: Math.round(Number(prod.price_vnd || 0) * 0.6),
            }
          : l
      )
    );
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    const sup = suppliers.find((s) => String(s.id) === poSupplierId);
    const validLines = poLines.filter((l) => l.name.trim() && l.qty > 0);
    if (!sup || validLines.length === 0) {
      showToast(t('Chọn nhà cung cấp và nhập ít nhất 1 mặt hàng.', 'Select supplier and add at least 1 line item.'));
      return;
    }
    const res = await apiFetch('/api/admin/purchase-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        supplierId: sup.id,
        supplierName: sup.name,
        expectedDate: poExpectedDate,
        notes: poNotes.trim(),
        items: validLines,
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(d.error || t('Không thể tạo phiếu nhập kho.', 'Unable to create purchase order.'));
      return;
    }
    setPoNotes('');
    setPoLines([{ id: `po-${Date.now()}`, productId: null, sku: '', name: '', qty: 50, unitCostVnd: 135000 }]);
    showToast(t(`Đã lập Phiếu Nhập Kho ${d.purchaseOrder?.po_number}!`, `Created PO ${d.purchaseOrder?.po_number}!`));
    void loadAll();
  };

  const handleReceivePo = async (po: PurchaseOrderRecord) => {
    const res = await apiFetch(`/api/admin/purchase-orders/${po.id}/receive`, { method: 'POST' });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(d.error || t('Không thể xác nhận nhập kho.', 'Failed to receive PO.'));
      return;
    }
    showToast(
      t(
        `Đã xác nhận nhập kho ${po.po_number} & tự động cộng tồn kho sản phẩm!`,
        `Received ${po.po_number} & automatically incremented product inventory!`
      )
    );
    void loadAll();
  };

  const handleDeletePo = async (id: number) => {
    const res = await apiFetch(`/api/admin/purchase-orders/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setPurchaseOrders((prev) => prev.filter((p) => p.id !== id));
      showToast(t('Đã xóa phiếu nhập kho.', 'Purchase order deleted.'));
    }
  };

  const poDraftTotal = poLines.reduce((s, l) => s + Math.max(0, l.qty) * Math.max(0, l.unitCostVnd), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5" />
            <span>{t('Chuỗi Cung Ứng & Kho Vận ROAR', 'Supply Chain & Procurement')}</span>
          </p>
          <h2 className="text-xl font-bold">
            {t('Quản Lý Nhà Cung Cấp & Phiếu Nhập Kho (PO)', 'Suppliers & Purchase Orders (PO)')}
          </h2>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('po')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'po'
                ? 'bg-[#00552B] text-white'
                : 'bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>{t(`Phiếu Nhập Kho (${purchaseOrders.length})`, `Purchase Orders (${purchaseOrders.length})`)}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('suppliers')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'suppliers'
                ? 'bg-[#00552B] text-white'
                : 'bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{t(`Nhà Cung Cấp (${suppliers.length})`, `Suppliers (${suppliers.length})`)}</span>
          </button>
        </div>
      </div>

      {tab === 'po' ? (
        <div className="space-y-5">
          {/* Create PO Form */}
          <form
            onSubmit={handleCreatePo}
            className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4 text-xs"
          >
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Lập Phiếu Nhập Kho (Purchase Order) Mới', 'Create New Purchase Order')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">{t('Nhà cung cấp *', 'Supplier *')}</label>
                <select
                  value={poSupplierId}
                  onChange={(e) => setPoSupplierId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.code}] {s.name} ({s.region})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t('Ngày dự kiến về kho', 'Expected Arrival')}</label>
                <input
                  type="date"
                  value={poExpectedDate}
                  onChange={(e) => setPoExpectedDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t('Ghi chú QC / Lô hàng', 'QC / Batch Notes')}</label>
                <input
                  type="text"
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  placeholder={t('VD: Độ ẩm ≤12%, kèm COA', 'e.g. Moisture ≤12%, COA required')}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
                />
              </div>
            </div>

            <div className="space-y-2">
              {poLines.map((line) => (
                <div
                  key={line.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 items-center"
                >
                  <select
                    value={line.productId || ''}
                    onChange={(e) => handlePickProductForLine(line.id, e.target.value)}
                    className="sm:col-span-3 px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C]"
                  >
                    <option value="">{t('Chọn SP kho để cộng tồn...', 'Link catalog product...')}</option>
                    {products.slice(0, 45).map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.sku}] {p.name_vi}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={line.name}
                    onChange={(e) => setPoLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, name: e.target.value } : x)))}
                    placeholder={t('Tên hàng hóa / nguyên liệu *', 'Item description *')}
                    className="sm:col-span-3 px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C]"
                  />
                  <input
                    type="text"
                    value={line.sku}
                    onChange={(e) => setPoLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, sku: e.target.value } : x)))}
                    placeholder="SKU"
                    className="sm:col-span-2 px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono"
                  />
                  <input
                    type="number"
                    min={1}
                    value={line.qty}
                    onChange={(e) => setPoLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x)))}
                    placeholder="SL"
                    className="sm:col-span-1 px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-center"
                  />
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={line.unitCostVnd}
                    onChange={(e) => setPoLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, unitCostVnd: Math.max(0, Number(e.target.value) || 0) } : x)))}
                    placeholder="Giá nhập"
                    className="sm:col-span-2 px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right"
                  />
                  <div className="sm:col-span-1 flex justify-end">
                    {poLines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPoLines((prev) => prev.filter((x) => x.id !== line.id))}
                        className="p-1 text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  setPoLines((prev) => [
                    ...prev,
                    { id: `po-${Date.now()}`, productId: null, sku: '', name: '', qty: 20, unitCostVnd: 100000 },
                  ])
                }
                className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('Thêm dòng hàng', 'Add Item')}
              </button>
              <div className="flex items-center gap-3">
                <span className="font-mono font-bold text-sm text-[#00552B] dark:text-[#E6C987]">
                  {t('Tổng giá trị PO:', 'PO Total:')} {formatPrice(poDraftTotal)}
                </span>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold cursor-pointer"
                >
                  {t('Lưu Phiếu Nhập Kho', 'Create Purchase Order')}
                </button>
              </div>
            </div>
          </form>

          {/* PO List */}
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden">
            <div className="px-4 py-3 border-b border-[#202020]/10 dark:border-white/10 font-bold text-sm">
              {t('Danh Sách Phiếu Nhập Kho (PO)', 'Purchase Orders')}
            </div>
            {loading ? (
              <div className="p-6 text-center text-xs">{t('Đang tải...', 'Loading...')}</div>
            ) : purchaseOrders.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {t('Chưa có phiếu nhập kho nào.', 'No purchase orders yet.')}
              </div>
            ) : (
              <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
                {purchaseOrders.map((po) => {
                  const isReceived = po.status === 'received';
                  return (
                    <div key={po.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-[#00552B] dark:text-[#E6C987]">{po.po_number}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isReceived
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {isReceived ? t('Đã nhập kho ✓', 'Received ✓') : t('Đang đặt hàng', 'Ordered')}
                          </span>
                          <span className="font-semibold">{po.supplier_name}</span>
                        </div>
                        <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
                          {(po.items || []).map((i) => `${i.name} (×${i.qty})`).join(' · ')}
                        </p>
                        <p className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                          {t('Giá trị:', 'Total:')} <strong className="text-[#00552B] dark:text-[#E6C987]">{formatPrice(po.total_vnd)}</strong>
                          {po.expected_date ? ` · ETA: ${po.expected_date}` : ''}
                          {po.received_at ? ` · Nhập kho: ${po.received_at}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!isReceived ? (
                          <button
                            type="button"
                            onClick={() => void handleReceivePo(po)}
                            className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PackageCheck className="w-3.5 h-3.5 text-[#E6C987]" />
                            <span>{t('Xác nhận Nhập Kho', 'Receive Stock')}</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
                            <CheckCircle2 className="w-4 h-4" /> {t('Đã cộng tồn kho', 'Stocked')}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeletePo(po.id)}
                          className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Create Supplier Form */}
          <form
            onSubmit={handleCreateSupplier}
            className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Thêm Nhà Cung Cấp / Nông Hộ Đối Tác', 'Add Supplier / Partner Farm')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder={t('Tên Nhà cung cấp / HTX *', 'Supplier Name *')}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <input
                type="text"
                value={supCode}
                onChange={(e) => setSupCode(e.target.value.toUpperCase())}
                placeholder={t('Mã NCC (VD: SUP-DL-04)', 'Code (e.g. SUP-DL-04)')}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
              />
              <input
                type="text"
                value={supContact}
                onChange={(e) => setSupContact(e.target.value)}
                placeholder={t('Người liên hệ', 'Contact Person')}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <input
                type="tel"
                value={supPhone}
                onChange={(e) => setSupPhone(e.target.value)}
                placeholder={t('Số điện thoại', 'Phone')}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <input
                type="email"
                value={supEmail}
                onChange={(e) => setSupEmail(e.target.value)}
                placeholder="Email"
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <input
                type="text"
                value={supRegion}
                onChange={(e) => setSupRegion(e.target.value)}
                placeholder={t('Vùng / Tỉnh (Đắk Lắk, Lâm Đồng...)', 'Region (Dak Lak, Lam Dong...)')}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <select
                value={supCategory}
                onChange={(e) => setSupCategory(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              >
                <option value="green_bean">{t('Cà phê nhân xanh', 'Green Coffee Beans')}</option>
                <option value="packaging">{t('Bao bì & Hộp quà', 'Packaging & Gift Boxes')}</option>
                <option value="pepper">{t('Hồ tiêu & Nông sản', 'Pepper & Spices')}</option>
                <option value="equipment">{t('Phin & Dụng cụ pha chế', 'Brewing Gear')}</option>
              </select>
              <input
                type="text"
                value={supTerms}
                onChange={(e) => setSupTerms(e.target.value)}
                placeholder={t('Công nợ (Net 15 / Net 30)', 'Payment Terms (Net 15)')}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={supNotes}
                onChange={(e) => setSupNotes(e.target.value)}
                placeholder={t('Ghi chú năng lực cung ứng / chất lượng...', 'Sourcing capacity & quality notes...')}
                className="flex-1 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold cursor-pointer"
              >
                {t('Lưu Nhà Cung Cấp', 'Save Supplier')}
              </button>
            </div>
          </form>

          {/* Suppliers List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {suppliers.map((s) => (
              <div
                key={s.id}
                className="p-4 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 space-y-1.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#003D25] dark:text-[#E6C987] font-bold">
                      {s.code}
                    </span>
                    <h4 className="font-bold text-sm mt-1">{s.name}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSupplier(s.id)}
                    className="p-1 text-[#202020]/45 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
                  {[s.contact_name, s.phone, s.region].filter(Boolean).join(' · ')}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-[#202020]/8 dark:border-white/10">
                  <span className="font-mono text-[11px] text-[#00552B] dark:text-[#C6A667]">
                    {s.payment_terms} · {s.category}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: s.rating || 5 }, (_, i) => (
                      <Star key={i} className="w-3 h-3 fill-current" />
                    ))}
                  </span>
                </div>
                {s.notes && <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{s.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

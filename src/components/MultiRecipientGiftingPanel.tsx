import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardPaste,
  FileSignature,
  Gift,
  PackagePlus,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { ALL_CORPORATE_GIFT_TIERS } from '../data/corporateGiftBoxes';
import { AdaptiveLogo } from './AdaptiveLogo';

interface RecipientAddonItem {
  productId: number;
  sku: string;
  nameVi: string;
  nameEn: string;
  unitPriceVnd: number;
  qty: number;
}

interface RecipientRow {
  id: string;
  name: string;
  phone: string;
  address: string;
  wish: string;
  qty: number;
  customBoxId?: string;
  addons: RecipientAddonItem[];
}

interface MultiRecipientGiftingPanelProps {
  selectedBoxId?: string;
}

export const MultiRecipientGiftingPanel: React.FC<MultiRecipientGiftingPanelProps> = ({
  selectedBoxId,
}) => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, formatPrice, showToast } = useStore();
  const navigate = useNavigate();

  const [companyName, setCompanyName] = useState(user?.companyName || '');
  const [contactName, setContactName] = useState(user?.fullName || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [giftTierId, setGiftTierId] = useState(selectedBoxId || ALL_CORPORATE_GIFT_TIERS[0].id);
  const [deliveryDate, setDeliveryDate] = useState('');
  const [bulkPasteOpen, setBulkPasteOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState('');

  // Full ROAR product catalog for per-recipient custom add-ons
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [customizingRowId, setCustomizingRowId] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<string>('all');

  const [rows, setRows] = useState<RecipientRow[]>([
    { id: 'r-1', name: '', phone: '', address: '', wish: '', qty: 1, addons: [] },
    { id: 'r-2', name: '', phone: '', address: '', wish: '', qty: 1, addons: [] },
  ]);

  useEffect(() => {
    if (selectedBoxId && ALL_CORPORATE_GIFT_TIERS.some((g) => g.id === selectedBoxId)) {
      setGiftTierId(selectedBoxId);
    }
  }, [selectedBoxId]);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        if (Array.isArray(list)) {
          setCatalogProducts(list.filter((p) => p.status !== 'draft' && p.category !== 'green_bean'));
        }
      })
      .catch(() => {});
  }, []);

  const defaultTier =
    ALL_CORPORATE_GIFT_TIERS.find((g) => g.id === giftTierId) || ALL_CORPORATE_GIFT_TIERS[0];

  const resolveRowTier = (row: RecipientRow) =>
    ALL_CORPORATE_GIFT_TIERS.find((g) => g.id === (row.customBoxId || giftTierId)) || defaultTier;

  const getRowUnitTotal = (row: RecipientRow) => {
    const base = resolveRowTier(row).priceVnd;
    const addonsSum = row.addons.reduce((s, a) => s + a.unitPriceVnd * a.qty, 0);
    return base + addonsSum;
  };

  const validRows = useMemo(
    () => rows.filter((r) => r.name.trim() && (r.address.trim() || r.phone.trim())),
    [rows]
  );

  const totalBoxes = useMemo(
    () => rows.reduce((s, r) => s + Math.max(1, Number(r.qty || 1)), 0),
    [rows]
  );

  const totalAddonsCount = useMemo(
    () => rows.reduce((s, r) => s + r.addons.reduce((x, a) => x + a.qty, 0) * Math.max(1, r.qty), 0),
    [rows]
  );

  const discountPct = totalBoxes >= 50 ? 15 : totalBoxes >= 20 ? 10 : totalBoxes >= 10 ? 5 : 0;

  const grossVnd = useMemo(
    () => rows.reduce((s, r) => s + getRowUnitTotal(r) * Math.max(1, Number(r.qty || 1)), 0),
    [rows, giftTierId]
  );

  const netVnd = Math.round((grossVnd * (100 - discountPct)) / 100);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalogProducts.filter((p) => {
      if (catalogCategory !== 'all' && p.category !== catalogCategory) return false;
      if (!q) return true;
      return (
        p.name_vi.toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [catalogProducts, catalogSearch, catalogCategory]);

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      { id: `r-${Date.now()}-${prev.length}`, name: '', phone: '', address: '', wish: '', qty: 1, addons: [] },
    ]);
  };

  const addProductToRow = (rowId: string, prod: Product) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const existing = row.addons.find((a) => a.productId === prod.id);
        if (existing) {
          return {
            ...row,
            addons: row.addons.map((a) => (a.productId === prod.id ? { ...a, qty: a.qty + 1 } : a)),
          };
        }
        return {
          ...row,
          addons: [
            ...row.addons,
            {
              productId: prod.id,
              sku: prod.sku,
              nameVi: prod.name_vi,
              nameEn: prod.name_en,
              unitPriceVnd: Number(prod.price_vnd || 0),
              qty: 1,
            },
          ],
        };
      })
    );
  };

  const updateAddonQty = (rowId: string, productId: number, delta: number) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        return {
          ...row,
          addons: row.addons
            .map((a) => (a.productId === productId ? { ...a, qty: a.qty + delta } : a))
            .filter((a) => a.qty > 0),
        };
      })
    );
  };

  const handleImportBulk = () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const parsed: RecipientRow[] = lines.slice(0, 80).map((line, i) => {
      const parts = line.split(/[|;\t]/).map((s) => s.trim());
      return {
        id: `imp-${Date.now()}-${i}`,
        name: parts[0] || '',
        phone: parts[1] || '',
        address: parts[2] || '',
        wish: parts[3] || '',
        qty: Math.max(1, Number(parts[4]) || 1),
        addons: [],
      };
    });
    setRows(parsed);
    setBulkText('');
    setBulkPasteOpen(false);
    showToast(t(`Đã nhập ${parsed.length} người nhận từ danh sách!`, `Imported ${parsed.length} recipients!`));
  };

  const handleCreateESignFromOrder = () => {
    const itemsMap = new Map<string, { sku: string; name: string; unit: string; qty: number; unitPriceVnd: number }>();
    for (const r of rows) {
      const tier = resolveRowTier(r);
      const q = Math.max(1, r.qty);
      const existingBox = itemsMap.get(tier.sku);
      if (existingBox) {
        existingBox.qty += q;
      } else {
        itemsMap.set(tier.sku, {
          sku: tier.sku,
          name: lang === 'vi' ? tier.labelVi.replace(/^\[[^\]]+\]\s*/, '') : tier.labelEn.replace(/^\[[^\]]+\]\s*/, ''),
          unit: lang === 'vi' ? 'Hộp' : 'Box',
          qty: q,
          unitPriceVnd: tier.priceVnd,
        });
      }
      for (const addon of r.addons) {
        const key = `ADD-${addon.sku}`;
        const existingAddon = itemsMap.get(key);
        if (existingAddon) {
          existingAddon.qty += addon.qty * q;
        } else {
          itemsMap.set(key, {
            sku: addon.sku,
            name: lang === 'vi' ? addon.nameVi : addon.nameEn,
            unit: lang === 'vi' ? 'SP thêm' : 'Add-on',
            qty: addon.qty * q,
            unitPriceVnd: addon.unitPriceVnd,
          });
        }
      }
    }
    try {
      window.sessionStorage.setItem(
        'roar_proposal_prefill',
        JSON.stringify({
          title: lang === 'vi'
            ? `Đề Xuất Quà Tặng Doanh Nghiệp Đa Địa Chỉ — ${companyName || 'Quý Đối Tác'}`
            : `Multi-Address Corporate Gift Proposal — ${companyName || 'Partner'}`,
          clientCompany: companyName,
          clientName: contactName,
          clientEmail: contactEmail,
          clientPhone: contactPhone,
          discountVnd: grossVnd - netVnd,
          items: Array.from(itemsMap.values()),
          notes: lang === 'vi'
            ? `Đơn quà tặng giao ${rows.length} địa chỉ (${totalBoxes} hộp quà + ${totalAddonsCount} SP thêm từ danh mục ROAR). Kèm thiệp chúc riêng & hóa đơn VAT.`
            : `Corporate gift order to ${rows.length} addresses (${totalBoxes} boxes + ${totalAddonsCount} catalog add-ons). Includes custom cards & VAT invoice.`,
        })
      );
    } catch {
      // ignore
    }
    navigate(localePath('/bao-gia-dien-tu'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validRows.length === 0) {
      showToast(t('Vui lòng nhập ít nhất 1 người nhận có Tên và Địa chỉ/SĐT.', 'Enter at least 1 recipient with Name and Address/Phone.'));
      return;
    }
    setSubmitting(true);
    try {
      const manifest = validRows
        .map((r, i) => {
          const tier = resolveRowTier(r);
          const addonStr = r.addons.length
            ? ` | Thêm SP: ${r.addons.map((a) => `${a.nameVi} (${a.sku}) ×${a.qty}`).join(', ')}`
            : '';
          return `${i + 1}. ${r.name} (${r.phone || '—'}) ×${r.qty} [${tier.sku}]${addonStr} | ĐC: ${r.address || '—'}${r.wish ? ` | Thiệp: "${r.wish}"` : ''}`;
        })
        .join('\n');

      const res = await apiFetch('/api/b2b/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiry_type: 'corporate_gifting',
          company_name: companyName.trim() || contactName.trim() || 'Corporate Gift Order',
          contact_name: contactName.trim(),
          email: contactEmail.trim(),
          phone: contactPhone.trim(),
          product_interest: `${defaultTier.sku} · ${validRows.length} địa chỉ (${totalBoxes} hộp + ${totalAddonsCount} SP tùy biến)`,
          estimated_volume: `${totalBoxes} hộp · ~${netVnd.toLocaleString('vi-VN')}₫`,
          message: `[ĐƠN QUÀ TẶNG NHIỀU ĐỊA CHỈ${deliveryDate ? ` · Ngày giao: ${deliveryDate}` : ''} · Chiết khấu -${discountPct}%]\n${manifest}`,
        }),
      });
      if (res.ok) {
        const ref = `GIFT-${Date.now().toString().slice(-6)}`;
        setSubmittedRef(ref);
        showToast(t(`Đã gửi danh sách ${validRows.length} địa chỉ quà tặng thành công!`, `Submitted ${validRows.length} gift recipients!`));
      } else {
        showToast(t('Không thể gửi danh sách lúc này.', 'Unable to submit right now.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="qua-tang-nhieu-dia-chi"
      className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-[#C6A667]/25 p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <AdaptiveLogo variant="horizontal" surface="auto" darkTone="gold" size="2xs" />
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5" />
              <span>{t('Quà Tặng Doanh Nghiệp · Tùy Biến & Giao Nhiều Địa Chỉ', 'Corporate Custom & Multi-Recipient Gift Dispatch')}</span>
            </p>
          </div>
          <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('1 Đơn Hàng — Gửi Tặng Đối Tác Đến Nhiều Địa Chỉ & Thiệp Riêng', '1 Order — Ship to Multiple Addresses with Personal Gift Cards')}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setBulkPasteOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 cursor-pointer shrink-0"
        >
          <ClipboardPaste className="w-3.5 h-3.5" />
          <span>{t('Dán nhanh từ Excel / Danh sách', 'Paste from Excel / CSV')}</span>
        </button>
      </div>

      {submittedRef ? (
        <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2.5">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-300 mx-auto" />
          <p className="text-sm font-bold">
            {t(`Đã tiếp nhận hồ sơ gửi quà đa địa chỉ (${submittedRef})`, `Multi-recipient gift request received (${submittedRef})`)}
          </p>
          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {t(
              `Đội ngũ Quà tặng Doanh nghiệp ROAR sẽ xác nhận danh sách ${validRows.length} người nhận, sản phẩm tùy biến, thiệp cá nhân hóa & hóa đơn VAT trong 30 phút.`,
              `Our corporate gifting team will confirm your ${validRows.length} recipients, customized items, personal cards, and VAT invoice within 30 minutes.`
            )}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleCreateESignFromOrder}
              className="px-4 py-1.5 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSignature className="w-3.5 h-3.5" />
              <span>{t('Xuất Link Báo Giá Ký Điện Tử', 'Export E-Sign Proposal Link')}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubmittedRef('')}
              className="px-4 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
            >
              {t('Tạo đợt gửi quà mới', 'Create Another Dispatch')}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {bulkPasteOpen && (
            <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/25 space-y-2">
              <p className="font-semibold text-[#00552B] dark:text-[#C6A667]">
                {t('Mỗi dòng 1 người nhận theo mẫu: Tên | SĐT | Địa chỉ | Lời chúc riêng | Số lượng', 'One recipient per line: Name | Phone | Address | Personal Note | Qty')}
              </p>
              <textarea
                rows={4}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'Nguyễn Văn An | 0901234567 | 12 Lê Lợi, Q1, TP.HCM | Chúc quý đối tác thịnh vượng! | 2\nTrần Thị Mai | 0918889999 | 45 Tràng Tiền, Hà Nội | Cảm ơn chị đã đồng hành cùng công ty! | 1'}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] p-2.5 font-mono text-[11px]"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setBulkPasteOpen(false)} className="px-3 py-1.5 rounded-lg border border-[#202020]/15 cursor-pointer">
                  {t('Đóng', 'Close')}
                </button>
                <button type="button" onClick={handleImportBulk} className="px-3.5 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold cursor-pointer">
                  {t('Nạp vào bảng', 'Import Rows')}
                </button>
              </div>
            </div>
          )}

          {/* Default Box + Sender Info Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <select
              value={giftTierId}
              onChange={(e) => setGiftTierId(e.target.value)}
              className="lg:col-span-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-2.5 py-2 font-semibold"
            >
              {ALL_CORPORATE_GIFT_TIERS.map((g) => (
                <option key={g.id} value={g.id}>
                  {lang === 'vi' ? g.labelVi : g.labelEn}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder={t('Tên Công ty / Người gửi *', 'Company / Sender *')}
              className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-2.5 py-2"
            />
            <input
              type="tel"
              required
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder={t('SĐT liên hệ *', 'Contact Phone *')}
              className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-2.5 py-2"
            />
            <input
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              title={t('Ngày mong muốn giao quà', 'Preferred delivery date')}
              className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-2.5 py-2 font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder={t('Họ tên người phụ trách đặt quà *', 'Coordinator Full Name *')}
              className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-2.5 py-2"
            />
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder={t('Email nhận báo giá & hóa đơn VAT *', 'Email for quote & VAT invoice *')}
              className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-2.5 py-2"
            />
          </div>

          {/* Recipient Rows with Per-Row Box Customizer & Catalog Add-on Picker */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                {t(`Danh sách người nhận (${rows.length}) — Có thể tùy biến hộp & thêm SP từng địa chỉ`, `Recipients (${rows.length}) — Customize box & add catalog items per address`)}
              </span>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold hover:border-[#00552B] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('Thêm người nhận', 'Add Recipient')}
              </button>
            </div>

            <div className="space-y-2.5">
              {rows.map((r, idx) => {
                const rowTier = resolveRowTier(r);
                const rowUnitTotal = getRowUnitTotal(r);
                const isCustomOpen = customizingRowId === r.id;

                return (
                  <div
                    key={r.id}
                    className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={r.name}
                        onChange={(e) => setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)))}
                        placeholder={`#${idx + 1} ${t('Tên người nhận', 'Recipient name')}`}
                        className="sm:col-span-2 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-2 py-1.5"
                      />
                      <input
                        type="tel"
                        value={r.phone}
                        onChange={(e) => setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, phone: e.target.value } : x)))}
                        placeholder={t('SĐT nhận', 'Phone')}
                        className="sm:col-span-2 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-2 py-1.5"
                      />
                      <input
                        type="text"
                        value={r.address}
                        onChange={(e) => setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, address: e.target.value } : x)))}
                        placeholder={t('Địa chỉ giao quà chi tiết', 'Full delivery address')}
                        className="sm:col-span-4 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-2 py-1.5"
                      />
                      <input
                        type="text"
                        value={r.wish}
                        onChange={(e) => setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, wish: e.target.value } : x)))}
                        placeholder={t('Lời chúc in trên thiệp', 'Personal card note')}
                        className="sm:col-span-2 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-2 py-1.5"
                      />
                      <div className="sm:col-span-2 flex items-center gap-1.5 justify-end">
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={r.qty}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x) => (x.id === r.id ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x))
                            )
                          }
                          title={t('Số lượng hộp cho người nhận này', 'Quantity for this recipient')}
                          className="w-14 text-center font-mono rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] py-1.5"
                        />
                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setRows((prev) => prev.filter((x) => x.id !== r.id))}
                            className="p-1.5 text-[#202020]/45 hover:text-red-600 cursor-pointer"
                            aria-label="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Per-Recipient Custom Box & Catalog Add-ons Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#202020]/8 dark:border-white/8">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={r.customBoxId || ''}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x) =>
                                x.id === r.id ? { ...x, customBoxId: e.target.value || undefined } : x
                              )
                            )
                          }
                          className="rounded-md border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-2 py-1 text-[11px] font-medium max-w-[260px]"
                        >
                          <option value="">
                            {t(`Dùng hộp mặc định (${defaultTier.sku})`, `Default box (${defaultTier.sku})`)}
                          </option>
                          {ALL_CORPORATE_GIFT_TIERS.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.sku} — {formatPrice(g.priceVnd)}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => setCustomizingRowId(isCustomOpen ? null : r.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                            isCustomOpen
                              ? 'bg-[#00552B] text-white'
                              : 'bg-white dark:bg-[#16221C] border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5'
                          }`}
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          <span>
                            {isCustomOpen
                              ? t('Đóng danh mục SP', 'Close Catalog')
                              : t(`Tùy biến & Thêm SP (${r.addons.length})`, `Customize & Add Products (${r.addons.length})`)}
                          </span>
                        </button>
                      </div>

                      <div className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] font-bold tabular-nums">
                        {rowTier.sku} · {formatPrice(rowUnitTotal)} × {r.qty} = {formatPrice(rowUnitTotal * r.qty)}
                      </div>
                    </div>

                    {/* Selected Add-on Chips */}
                    {r.addons.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {r.addons.map((a) => (
                          <div
                            key={a.productId}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white dark:bg-[#16221C] border border-[#C6A667]/40 text-[11px]"
                          >
                            <span className="font-semibold text-[#003D25] dark:text-[#E6C987]">
                              + {lang === 'vi' ? a.nameVi : a.nameEn}
                            </span>
                            <span className="font-mono text-[10px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                              ({formatPrice(a.unitPriceVnd)})
                            </span>
                            <button
                              type="button"
                              onClick={() => updateAddonQty(r.id, a.productId, -1)}
                              className="w-4 h-4 rounded bg-[#202020]/10 dark:bg-white/10 font-bold leading-none cursor-pointer"
                            >
                              -
                            </button>
                            <span className="font-mono font-bold tabular-nums">{a.qty}</span>
                            <button
                              type="button"
                              onClick={() => updateAddonQty(r.id, a.productId, 1)}
                              className="w-4 h-4 rounded bg-[#00552B] text-white font-bold leading-none cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Inline Catalog Product Picker for this Recipient */}
                    {isCustomOpen && (
                      <div className="rounded-lg bg-white dark:bg-[#16221C] border border-[#00552B]/30 dark:border-[#C6A667]/40 p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#003D25] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            {t('Chọn thêm sản phẩm trong danh mục ROAR để bỏ kèm vào hộp quà', 'Pick additional ROAR catalog products for this recipient')}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCustomizingRowId(null)}
                            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <div className="relative flex-1 min-w-[180px]">
                            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#202020]/45" />
                            <input
                              type="text"
                              value={catalogSearch}
                              onChange={(e) => setCatalogSearch(e.target.value)}
                              placeholder={t('Tìm tên cà phê, tiêu, phin giấy, SKU...', 'Search coffee, pepper, drip bag, SKU...')}
                              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                            />
                          </div>
                          <select
                            value={catalogCategory}
                            onChange={(e) => setCatalogCategory(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-medium"
                          >
                            <option value="all">{t('Tất cả danh mục', 'All Categories')}</option>
                            <option value="roasted">{t('Cà phê Rang Xay', 'Roasted Coffee')}</option>
                            <option value="roasted_beans">{t('Cà phê Hạt Rang', 'Roasted Beans')}</option>
                            <option value="drip_bag">{t('Phin Giấy', 'Drip Bags')}</option>
                            <option value="instant">{t('Hòa Tan', 'Instant Coffee')}</option>
                            <option value="pepper">{t('Tiêu Tây Nguyên', 'Highland Pepper')}</option>
                            <option value="gift_voucher">{t('Gift Voucher', 'Gift Vouchers')}</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-52 overflow-y-auto pr-1">
                          {filteredCatalog.slice(0, 24).map((prod) => (
                            <div
                              key={prod.id}
                              className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[11px] truncate text-[#202020] dark:text-[#F1EFEA]">
                                  {lang === 'vi' ? prod.name_vi : prod.name_en}
                                </p>
                                <p className="text-[10px] font-mono text-[#00552B] dark:text-[#C6A667]">
                                  {prod.sku} · {formatPrice(prod.price_vnd)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => addProductToRow(r.id, prod)}
                                className="px-2 py-1 rounded bg-[#00552B] hover:bg-[#003D25] text-white text-[10px] font-bold shrink-0 cursor-pointer"
                              >
                                + {t('Thêm', 'Add')}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Summary & Submit */}
          <div className="p-4 rounded-xl bg-[#003D25] text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-[#E6C987] font-mono">
                {totalBoxes} {t('hộp quà', 'gift sets')}
                {totalAddonsCount > 0 ? ` + ${totalAddonsCount} ${t('SP tùy biến', 'catalog add-ons')}` : ''}
                {discountPct > 0 ? ` · ${t(`Ưu đãi doanh nghiệp -${discountPct}%`, `Corporate tier -${discountPct}%`)}` : ''}
              </p>
              <p className="text-base font-bold font-mono tabular-nums">
                {t('Ước tính:', 'Est. Total:')} {formatPrice(netVnd)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCreateESignFromOrder}
                className="px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileSignature className="w-3.5 h-3.5 text-[#E6C987]" />
                <span>{t('Tạo Link Báo Giá Ký Online', 'Create E-Sign Quote Link')}</span>
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#C6A667] hover:bg-[#D5B77B] text-[#111111] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? t('Đang gửi...', 'Submitting...') : t('Gửi Đơn Quà Đa Địa Chỉ', 'Submit Multi-Address Order')}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
};

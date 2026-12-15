import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  LogIn,
  MapPin,
  PackagePlus,
  Plus,
  Printer,
  Trash2,
  User,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore, type Product } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';

interface CafeBranch {
  id: number;
  branch_code: string;
  branch_name: string;
  manager_name: string;
  manager_phone: string;
  address: string;
  monthly_quota_kg: number;
  default_grind: string;
  status: string;
  stats: { orders: number; kg: number; vnd: number };
}

interface BranchOrder {
  id: number;
  branch_id: number;
  branch_code: string;
  branch_name: string;
  po_number: string;
  total_kg: number;
  total_vnd: number;
  requested_delivery_date: string;
  notes: string;
  status: string;
  created_at: string;
  items: Array<{
    productId: number;
    sku: string;
    nameVi: string;
    kg: number;
    unitPriceVnd: number;
    lineTotalVnd: number;
    grind: string;
  }>;
}

const GRIND_PRESETS = [
  'Nguyên hạt (Espresso)',
  'Xay vừa (Phin Việt)',
  'Xay mịn (Espresso)',
  'Xay thô (Cold Brew / Pour-Over)',
];

export const MultiBranchCafePage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, showToast, formatPrice } = useStore();

  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState<CafeBranch[]>([]);
  const [orders, setOrders] = useState<BranchOrder[]>([]);
  const [consolidated, setConsolidated] = useState({
    branchCount: 0,
    orderCount: 0,
    totalKgOrdered: 0,
    totalLedgerVnd: 0,
  });
  const [catalog, setCatalog] = useState<Product[]>([]);

  // Add branch form
  const [branchCode, setBranchCode] = useState('');
  const [branchName, setBranchName] = useState('');
  const [managerName, setManagerName] = useState('');
  const [managerPhone, setManagerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [monthlyQuotaKg, setMonthlyQuotaKg] = useState(40);
  const [defaultGrind, setDefaultGrind] = useState(GRIND_PRESETS[0]);
  const [creatingBranch, setCreatingBranch] = useState(false);

  // Branch PO form
  const [poBranchId, setPoBranchId] = useState<number>(0);
  const [poProductId, setPoProductId] = useState<number>(0);
  const [poKg, setPoKg] = useState<number>(10);
  const [poGrind, setPoGrind] = useState<string>(GRIND_PRESETS[0]);
  const [poDeliveryDate, setPoDeliveryDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [poNotes, setPoNotes] = useState('');
  const [submittingPo, setSubmittingPo] = useState(false);

  const canManageBranches = Boolean(user && (user.role === 'admin' || user.role === 'b2b_partner'));

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const prods = await fetchProductsWithFallback();
      const coffeeProds = (prods || []).filter(
        (p) =>
          p.status === 'active' &&
          (p.category === 'roasted_beans' || p.category === 'roasted' || p.category === 'green_bean')
      );
      setCatalog(coffeeProds);
      if (coffeeProds.length > 0) {
        setPoProductId((prev) => prev || coffeeProds[0].id);
      }

      if (canManageBranches) {
        const res = await apiFetch('/api/branches/overview');
        if (res.ok) {
          const data = await res.json();
          const bList: CafeBranch[] = Array.isArray(data.branches) ? data.branches : [];
          setBranches(bList);
          setOrders(Array.isArray(data.orders) ? data.orders : []);
          if (data.consolidated) setConsolidated(data.consolidated);
          if (bList.length > 0) {
            setPoBranchId((prev) => prev || bList[0].id);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedProduct = useMemo(
    () => catalog.find((p) => p.id === poProductId) || null,
    [catalog, poProductId]
  );

  const estimatedUnitPrice = useMemo(() => {
    if (!selectedProduct) return 0;
    let unit = Number(selectedProduct.price_vnd || 0);
    const tiers = selectedProduct.pricing_tiers || [];
    if (tiers.length > 0) {
      const sorted = [...tiers].sort((a, b) => Number(a.minKg || 0) - Number(b.minKg || 0));
      for (const tr of sorted) {
        if (poKg >= Number(tr.minKg || 0) && Number(tr.priceVnd || 0) > 0) {
          unit = Number(tr.priceVnd);
        }
      }
    }
    return unit;
  }, [selectedProduct, poKg]);

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim()) {
      showToast(t('Vui lòng nhập tên chi nhánh.', 'Please enter branch name.'));
      return;
    }
    setCreatingBranch(true);
    try {
      const res = await apiFetch('/api/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchCode,
          branchName,
          managerName,
          managerPhone,
          address,
          monthlyQuotaKg,
          defaultGrind,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể thêm chi nhánh.', 'Unable to add branch.'));
        return;
      }
      setBranchCode('');
      setBranchName('');
      setManagerName('');
      setManagerPhone('');
      setAddress('');
      showToast(t('Đã thêm chi nhánh mới vào hệ thống chuỗi!', 'Added new branch to chain portal!'));
      await loadData();
    } finally {
      setCreatingBranch(false);
    }
  };

  const handleDeleteBranch = async (id: number) => {
    const res = await apiFetch(`/api/branches/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast(t('Đã xóa chi nhánh.', 'Removed branch.'));
      await loadData();
    }
  };

  const handleSubmitBranchPo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poBranchId || !poProductId) {
      showToast(t('Vui lòng chọn chi nhánh và dòng cà phê.', 'Select a branch and coffee line.'));
      return;
    }
    setSubmittingPo(true);
    try {
      const res = await apiFetch(`/api/branches/${poBranchId}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestedDeliveryDate: poDeliveryDate,
          notes: poNotes,
          items: [{ productId: poProductId, kg: poKg, grind: poGrind }],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể gửi phiếu đặt hàng.', 'Failed to submit branch PO.'));
        return;
      }
      setPoNotes('');
      showToast(
        t(
          `Đã tạo phiếu đặt ${data.order?.po_number} và ghi nhận vào bảng công nợ tổng chuỗi!`,
          `Created PO ${data.order?.po_number} in consolidated chain ledger!`
        )
      );
      await loadData();
    } finally {
      setSubmittingPo(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0B120F] text-[#1A1A1A] dark:text-[#F2EFE9] pb-16">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 space-y-8">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#1A1A1A]/10 dark:border-white/10">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#00552B] dark:text-[#C6A667] font-semibold">
              ROAR B2B CHAIN PORTAL · MULTI-BRANCH ORDERING
            </p>
            <h1 className="font-serif text-2xl sm:text-4xl font-bold tracking-tight text-[#141A17] dark:text-white">
              {t('Cổng Đặt Hạt Chuỗi Quán Nhiều Chi Nhánh', 'Multi-Branch Café Chain Ordering Portal')}
            </h1>
            <p className="text-xs sm:text-sm text-[#1A1A1A]/70 dark:text-[#F2EFE9]/70 leading-relaxed">
              {t(
                'Quản lý định mức hạt theo từng điểm bán, gửi phiếu đặt hàng riêng cho quản lý chi nhánh và tổng hợp công nợ tự động về một bảng đối chiếu duy nhất cho chủ chuỗi.',
                'Manage per-store roast quotas, submit individual branch restock POs with live 5-tier wholesale pricing, and consolidate spend into one master ledger.'
              )}
            </p>
          </div>
          {canManageBranches && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-white dark:bg-[#15201B] text-xs font-semibold hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors cursor-pointer self-start lg:self-auto print:hidden"
            >
              <Printer className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('In Bảng Công Nợ Tổng Chuỗi', 'Print Master Chain Ledger')}</span>
            </button>
          )}
        </div>

        {/* Auth Gate for non-manager users */}
        {!canManageBranches ? (
          <div className="rounded-2xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-8 sm:p-12 text-center max-w-xl mx-auto space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] flex items-center justify-center mx-auto">
              <Building2 className="w-6 h-6" />
            </div>
            <h2 className="font-serif text-xl font-bold">
              {t('Chỉ Dành Cho Tài Khoản Quản Lý Chuỗi / Đối Tác B2B', 'Chain Managers & B2B Partners Only')}
            </h2>
            <p className="text-xs sm:text-sm text-[#1A1A1A]/70 dark:text-[#F2EFE9]/70">
              {user
                ? t(
                    'Tài khoản khách hàng cá nhân không có quyền truy cập cổng đặt hàng PO chuỗi đa chi nhánh. Vui lòng sử dụng tài khoản Đối tác B2B hoặc Quản trị viên ROAR.',
                    'Standard customer accounts cannot access the multi-branch B2B PO portal. Please sign in with an authorized B2B Partner or Admin account.'
                  )
                : t(
                    'Dữ liệu chi nhánh, định mức kg và bảng công nợ tổng được bảo vệ riêng tư theo tài khoản Đối tác B2B / Quản trị viên.',
                    'Your branches, monthly quotas, and consolidated PO ledger are restricted to authorized B2B Partner and Admin accounts.'
                  )}
            </p>
            <Link
              to={localePath(user ? '/shop' : '/account')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>{user ? t('Về Cửa hàng', 'Back to Shop') : t('Đăng nhập tài khoản quản lý', 'Sign In as Manager')}</span>
            </Link>
          </div>
        ) : (
          <>
            {/* Consolidated Master KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-4">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#1A1A1A]/55 dark:text-[#F2EFE9]/55">
                  {t('Tổng Chi Nhánh', 'Active Branches')}
                </p>
                <p className="font-serif text-2xl sm:text-3xl font-bold text-[#00552B] dark:text-[#C6A667] mt-1 tabular-nums">
                  {consolidated.branchCount}
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-4">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#1A1A1A]/55 dark:text-[#F2EFE9]/55">
                  {t('Phiếu Đặt Hàng (PO)', 'Branch POs')}
                </p>
                <p className="font-serif text-2xl sm:text-3xl font-bold mt-1 tabular-nums">
                  {consolidated.orderCount}
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-4">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#1A1A1A]/55 dark:text-[#F2EFE9]/55">
                  {t('Sản Lượng Hạt Tổng', 'Total Volume')}
                </p>
                <p className="font-serif text-2xl sm:text-3xl font-bold mt-1 tabular-nums">
                  {consolidated.totalKgOrdered} kg
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-4">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#1A1A1A]/55 dark:text-[#F2EFE9]/55">
                  {t('Công Nợ Tổng Chuỗi', 'Master Chain Ledger')}
                </p>
                <p className="font-serif text-2xl sm:text-3xl font-bold text-[#00552B] dark:text-[#C6A667] mt-1 tabular-nums">
                  {formatPrice(consolidated.totalLedgerVnd)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Add Branch + Quick Branch PO */}
              <div className="lg:col-span-5 space-y-6 print:hidden">
                {/* Submit Branch PO Card */}
                <form
                  onSubmit={handleSubmitBranchPo}
                  className="rounded-2xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 space-y-3.5 text-xs"
                >
                  <h2 className="font-serif text-lg font-bold inline-flex items-center gap-2">
                    <PackagePlus className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                    <span>{t('Tạo Phiếu Đặt Hạt Theo Chi Nhánh', 'Create Branch Restock PO')}</span>
                  </h2>

                  <div>
                    <label className="block font-semibold mb-1">{t('Chi nhánh nhận hàng', 'Destination Branch')}</label>
                    <select
                      value={poBranchId}
                      onChange={(e) => setPoBranchId(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612]"
                    >
                      {branches.length === 0 && (
                        <option value={0}>{t('Vui lòng thêm chi nhánh bên dưới trước', 'Add a branch below first')}</option>
                      )}
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          [{b.branch_code}] {b.branch_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">{t('Dòng cà phê ROAR', 'ROAR Coffee Line')}</label>
                    <select
                      value={poProductId}
                      onChange={(e) => setPoProductId(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612]"
                    >
                      {catalog.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} · {lang === 'vi' ? p.name_vi : p.name_en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">{t('Số lượng (kg)', 'Quantity (kg)')}</label>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={poKg}
                        onChange={(e) => setPoKg(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">{t('Ngày giao mong muốn', 'Requested Delivery')}</label>
                      <input
                        type="date"
                        value={poDeliveryDate}
                        onChange={(e) => setPoDeliveryDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">{t('Mức xay yêu cầu', 'Grind Specification')}</label>
                    <select
                      value={poGrind}
                      onChange={(e) => setPoGrind(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612]"
                    >
                      {GRIND_PRESETS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">{t('Ghi chú giao nhận cho chi nhánh', 'Branch Delivery Notes')}</label>
                    <input
                      type="text"
                      value={poNotes}
                      onChange={(e) => setPoNotes(e.target.value)}
                      placeholder={t('VD: Giao trước 9h sáng cho quản lý ca sáng...', 'e.g. Deliver before 9 AM...')}
                      className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612]"
                    />
                  </div>

                  <div className="rounded-xl bg-[#00552B]/8 dark:bg-[#C6A667]/12 border border-[#00552B]/20 dark:border-[#C6A667]/30 p-3 flex items-center justify-between">
                    <span className="font-medium">
                      {t('Tạm tính theo giá sỉ bậc kg:', 'Estimated Wholesale PO:')}
                    </span>
                    <span className="font-mono text-sm font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {formatPrice(estimatedUnitPrice * poKg)}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingPo || branches.length === 0}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {submittingPo ? t('Đang gửi phiếu đặt...', 'Submitting PO...') : t('Gửi Phiếu Đặt & Cộng Công Nợ Tổng', 'Submit Branch PO')}
                  </button>
                </form>

                {/* Add Branch Form */}
                <form
                  onSubmit={handleCreateBranch}
                  className="rounded-2xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 space-y-3 text-xs"
                >
                  <h2 className="font-serif text-lg font-bold inline-flex items-center gap-2">
                    <Plus className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                    <span>{t('Thêm Chi Nhánh Mới', 'Add New Café Branch')}</span>
                  </h2>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block font-semibold mb-1">{t('Mã CN', 'Code')}</label>
                      <input
                        type="text"
                        value={branchCode}
                        onChange={(e) => setBranchCode(e.target.value)}
                        placeholder="CN01"
                        maxLength={16}
                        className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612] font-mono uppercase"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block font-semibold mb-1">{t('Tên Chi Nhánh *', 'Branch Name *')}</label>
                      <input
                        type="text"
                        required
                        value={branchName}
                        onChange={(e) => setBranchName(e.target.value)}
                        placeholder="VD: Chi nhánh Thảo Điền Q2"
                        maxLength={100}
                        className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold mb-1">{t('Quản lý chi nhánh', 'Branch Manager')}</label>
                      <input
                        type="text"
                        value={managerName}
                        onChange={(e) => setManagerName(e.target.value)}
                        placeholder="Nguyễn Minh Anh"
                        className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">{t('SĐT quản lý', 'Manager Phone')}</label>
                      <input
                        type="tel"
                        value={managerPhone}
                        onChange={(e) => setManagerPhone(e.target.value)}
                        placeholder="090xxxxxxx"
                        className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{t('Địa chỉ giao hàng', 'Store Address')}</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="12 Xuân Thủy, P. Thảo Điền, TP. Thủ Đức"
                      className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold mb-1">{t('Định mức tháng (kg)', 'Monthly Quota (kg)')}</label>
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        value={monthlyQuotaKg}
                        onChange={(e) => setMonthlyQuotaKg(Math.max(1, Number(e.target.value) || 30))}
                        className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">{t('Mức xay mặc định', 'Default Grind')}</label>
                      <select
                        value={defaultGrind}
                        onChange={(e) => setDefaultGrind(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1612]"
                      >
                        {GRIND_PRESETS.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={creatingBranch}
                    className="w-full py-2.5 px-4 rounded-xl border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {creatingBranch ? t('Đang lưu chi nhánh...', 'Saving...') : t('+ Lưu Chi Nhánh Mới', '+ Save New Branch')}
                  </button>
                </form>
              </div>

              {/* Right Column: Branch Directory + Consolidated PO Ledger */}
              <div className="lg:col-span-7 space-y-6">
                {/* Active Branches */}
                <div className="rounded-2xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 space-y-4">
                  <h2 className="font-serif text-lg font-bold inline-flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                    <span>{t(`Danh Sách Chi Nhánh (${branches.length})`, `Registered Branches (${branches.length})`)}</span>
                  </h2>
                  {loading ? (
                    <p className="text-xs opacity-60">{t('Đang tải dữ liệu chuỗi...', 'Loading chain portal...')}</p>
                  ) : branches.length === 0 ? (
                    <p className="text-xs opacity-65 py-6 text-center border border-dashed border-[#1A1A1A]/15 dark:border-white/15 rounded-xl">
                      {t('Chưa có chi nhánh nào. Hãy thêm chi nhánh đầu tiên ở biểu mẫu bên trái.', 'No branches added yet. Create your first store on the left.')}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {branches.map((b) => {
                        const pct = Math.min(100, Math.round((b.stats.kg / Math.max(1, b.monthly_quota_kg)) * 100));
                        return (
                          <div
                            key={b.id}
                            className="rounded-xl border border-[#1A1A1A]/10 dark:border-white/10 bg-[#FAF8F4] dark:bg-[#0E1612] p-3.5 space-y-2 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="font-mono text-[10.5px] font-bold text-[#00552B] dark:text-[#C6A667]">
                                  {b.branch_code}
                                </span>
                                <h3 className="font-bold text-sm">{b.branch_name}</h3>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleDeleteBranch(b.id)}
                                className="text-[#1A1A1A]/40 dark:text-white/40 hover:text-red-500 cursor-pointer print:hidden"
                                title={t('Xóa chi nhánh', 'Remove branch')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {b.manager_name && (
                              <p className="text-[11px] opacity-75 inline-flex items-center gap-1.5">
                                <User className="w-3 h-3 shrink-0" />
                                <span>
                                  {b.manager_name} {b.manager_phone ? `· ${b.manager_phone}` : ''}
                                </span>
                              </p>
                            )}
                            {b.address && (
                              <p className="text-[11px] opacity-70 inline-flex items-start gap-1.5">
                                <MapPin className="w-3 h-3 shrink-0 mt-0.5" />
                                <span>{b.address}</span>
                              </p>
                            )}
                            <div className="pt-1 space-y-1">
                              <div className="flex justify-between text-[10.5px] font-mono">
                                <span>
                                  {t('Đã đặt', 'Ordered')}: {b.stats.kg}/{b.monthly_quota_kg} kg
                                </span>
                                <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
                                  {formatPrice(b.stats.vnd)}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[#1A1A1A]/10 dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#00552B] dark:bg-[#C6A667]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Consolidated PO Ledger */}
                <div className="rounded-2xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 space-y-4">
                  <h2 className="font-serif text-lg font-bold inline-flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                    <span>{t('Bảng Công Nợ & Lịch Sử Phiếu Đặt Chuỗi', 'Consolidated Chain PO Ledger')}</span>
                  </h2>
                  {orders.length === 0 ? (
                    <p className="text-xs opacity-65 py-6 text-center">
                      {t('Chưa có phiếu đặt hàng chi nhánh nào.', 'No branch POs submitted yet.')}
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                      {orders.map((po) => (
                        <div
                          key={po.id}
                          className="rounded-xl border border-[#1A1A1A]/10 dark:border-white/10 bg-[#FAF8F4] dark:bg-[#0E1612] p-3.5 space-y-1.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                                {po.po_number}
                              </span>
                              <span className="font-semibold">
                                [{po.branch_code}] {po.branch_name}
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#00552B] dark:text-[#C6A667]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {formatPrice(po.total_vnd)}
                            </span>
                          </div>
                          <p className="text-[11.5px] opacity-80">
                            {po.items
                              .map((it) => `${it.nameVi} (${it.kg}kg · ${it.grind})`)
                              .join(', ')}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-[10.5px] font-mono opacity-60">
                            <span>{t('Tổng KL', 'Weight')}: {po.total_kg} kg</span>
                            {po.requested_delivery_date && (
                              <span>{t('Giao dự kiến', 'ETA')}: {po.requested_delivery_date}</span>
                            )}
                            <span>{String(po.created_at || '').slice(0, 16)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

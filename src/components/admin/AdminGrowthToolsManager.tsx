import React, { useEffect, useState } from 'react';
import {
  Coins,
  Copy,
  ExternalLink,
  Flame,
  Gift,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import { type Product, useStore } from '../../context/StoreContext';
import {
  POINTS_SOURCE_LABELS,
  ROAR_REFERRAL_POLICY_DEFAULT,
  type PointsLedgerSource,
  type RoarReferralPolicyConfig,
} from '../../lib/referralEcosystem';

interface AdminGrowthToolsManagerProps {
  products: Product[];
}

type SubTab = 'batches' | 'subscriptions' | 'referrals' | 'points' | 'gifts';

export const AdminGrowthToolsManager: React.FC<AdminGrowthToolsManagerProps> = ({ products }) => {
  const { apiFetch, formatPrice, showToast } = useStore();
  const [activeTab, setActiveTab] = useState<SubTab>('batches');
  const [loading, setLoading] = useState(false);

  const [batches, setBatches] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [refStats, setRefStats] = useState<any>(null);
  const [refPolicy, setRefPolicy] = useState<RoarReferralPolicyConfig>(ROAR_REFERRAL_POLICY_DEFAULT);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [ledgerRows, setLedgerRows] = useState<any[]>([]);
  const [ledgerSummary, setLedgerSummary] = useState<any>(null);
  const [ledgerMembers, setLedgerMembers] = useState<any[]>([]);
  const [ledgerSource, setLedgerSource] = useState<'all' | PointsLedgerSource>('all');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [adjustForm, setAdjustForm] = useState<{
    userId: string;
    points: string;
    source: PointsLedgerSource;
    description: string;
  }>({
    userId: '',
    points: '100',
    source: 'admin_adjust',
    description: 'Thưởng sự kiện / điều chỉnh điểm thành viên',
  });

  const [gifts, setGifts] = useState<any[]>([]);

  // New Roast Batch Form
  const [batchForm, setBatchForm] = useState({
    batch_code: '',
    product_slug: products[0]?.slug || 'signature-reserve',
    roast_date: new Date().toISOString().slice(0, 10),
    origin_region: 'Cầu Đất (Lâm Đồng) & Ea H’leo (Đắk Lắk)',
    farm_partner: 'Nông trại liên kết ROAR Highland',
    harvest_crop: 'Vụ mùa 2025/2026',
    altitude_m: '1,500m',
    process_method: 'Honey / Natural',
    moisture_pct: '11.4%',
    roast_level: 'Medium-Dark',
    agtron_score: '50',
    cupping_score: '86.0',
    roaster_master: 'Nguyễn Hoàng Minh (Q-Grader)',
    tasting_notes_vi: 'Socola đen, caramel bơ cháy, hậu ngọt sâu bền',
    tasting_notes_en: 'Dark cocoa, toasted caramel, lingering sweet finish',
  });

  const loadTabData = async (tab: SubTab) => {
    setLoading(true);
    try {
      if (tab === 'batches') {
        const res = await apiFetch('/api/admin/roast-batches');
        if (res.ok) {
          const d = await res.json();
          setBatches(Array.isArray(d?.batches) ? d.batches : []);
        }
      } else if (tab === 'subscriptions') {
        const res = await apiFetch('/api/admin/subscriptions');
        if (res.ok) {
          const d = await res.json();
          setSubscriptions(Array.isArray(d?.subscriptions) ? d.subscriptions : []);
        }
      } else if (tab === 'referrals') {
        const res = await apiFetch('/api/admin/referrals');
        if (res.ok) {
          const d = await res.json();
          setReferrals(Array.isArray(d?.referrals) ? d.referrals : []);
          if (d?.stats) setRefStats(d.stats);
          if (d?.policy) setRefPolicy(d.policy);
        }
      } else if (tab === 'points') {
        const qs = new URLSearchParams();
        if (ledgerSource !== 'all') qs.set('source', ledgerSource);
        if (ledgerSearch.trim()) qs.set('q', ledgerSearch.trim());
        const res = await apiFetch(`/api/admin/points-ledger${qs.toString() ? `?${qs.toString()}` : ''}`);
        if (res.ok) {
          const d = await res.json();
          setLedgerRows(Array.isArray(d?.ledger) ? d.ledger : []);
          if (d?.summary) setLedgerSummary(d.summary);
          if (Array.isArray(d?.members)) {
            setLedgerMembers(d.members);
            setAdjustForm((prev) => ({
              ...prev,
              userId: prev.userId || (d.members[0]?.id ? String(d.members[0].id) : ''),
            }));
          }
        }
      } else if (tab === 'gifts') {
        const res = await apiFetch('/api/admin/gifts/unboxings');
        if (res.ok) {
          const d = await res.json();
          setGifts(Array.isArray(d?.gifts) ? d.gifts : []);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTabData(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, ledgerSource]);

  const handleSaveRefPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      const res = await apiFetch('/api/admin/referral-policy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(refPolicy),
      });
      if (res.ok) {
        const d = await res.json();
        if (d?.policy) setRefPolicy(d.policy);
        showToast('Đã lưu cấu hình hoa hồng F1 / F2 & giới hạn bền vững!');
      } else {
        showToast('Không thể lưu cấu hình chính sách giới thiệu.');
      }
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleUpdateReferralStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/referrals/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast('Đã cập nhật trạng thái liên kết giới thiệu.');
      loadTabData('referrals');
    }
  };

  const handleAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = Number(adjustForm.userId || 0);
    const pts = Math.round(Number(adjustForm.points || 0));
    if (!uid || !pts) {
      showToast('Vui lòng chọn thành viên và nhập số điểm khác 0.');
      return;
    }
    const res = await apiFetch('/api/admin/points-ledger/adjust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: uid,
        points: pts,
        source: adjustForm.source,
        description: adjustForm.description,
      }),
    });
    const d = await res.json().catch(() => null);
    if (!res.ok) {
      showToast(d?.error || 'Không thể điều chỉnh điểm lúc này.');
      return;
    }
    showToast(`Đã ghi nhận ${pts > 0 ? `+${pts}` : pts} điểm (Số dư mới: ${d?.newBalance ?? 0} điểm).`);
    loadTabData('points');
  };

  const generateBatchCode = () => {
    const d = new Date();
    const ym = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
    const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
    setBatchForm((f) => ({ ...f, batch_code: `ROAR-${ym}-${rand}` }));
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchForm.batch_code.trim()) {
      showToast('Vui lòng nhập hoặc tạo mã lô rang.');
      return;
    }
    const res = await apiFetch('/api/admin/roast-batches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...batchForm,
        cupping_score: Number(batchForm.cupping_score || 85),
      }),
    });
    const d = await res.json().catch(() => null);
    if (!res.ok) {
      showToast(d?.error || 'Không thể tạo lô rang mới.');
      return;
    }
    showToast(`Đã tạo hồ sơ mẻ rang ${batchForm.batch_code.toUpperCase()} thành công!`);
    setBatchForm((f) => ({ ...f, batch_code: '' }));
    loadTabData('batches');
  };

  const handleDeleteBatch = async (id: number) => {
    const res = await apiFetch(`/api/admin/roast-batches/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Đã xóa hồ sơ mẻ rang.');
      loadTabData('batches');
    }
  };

  const handleAdminSubUpdate = async (id: number, payload: { status?: string; dispatchNow?: boolean }, msg: string) => {
    const res = await apiFetch(`/api/admin/subscriptions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showToast(msg);
      loadTabData('subscriptions');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-serif font-semibold text-[#202020] dark:text-white">
          Tăng trưởng: Mẻ rang QR · Giao định kỳ · Referral · Thiệp mở quà
        </h2>
        <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-1">
          Quản lý hồ sơ truy xuất mẻ rang trực tiếp, xuất kho gói định kỳ, theo dõi thưởng giới thiệu bạn bè và thiệp sáp vàng.
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#202020]/10 dark:border-[#2E443A] pb-3">
        {[
          { id: 'batches' as SubTab, label: 'Hồ sơ Mẻ Rang (QR)', icon: Flame },
          { id: 'subscriptions' as SubTab, label: 'Gói Giao Định Kỳ', icon: RefreshCw },
          { id: 'referrals' as SubTab, label: 'Giới Thiệu 2 Cấp (F1/F2)', icon: Users },
          { id: 'points' as SubTab, label: 'Lịch Sử Điểm (Mọi Nguồn)', icon: Coins },
          { id: 'gifts' as SubTab, label: 'Thiệp Mở Quà Sáp Vàng', icon: Gift },
        ].map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 border transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#00552B] text-white border-[#00552B]'
                : 'bg-white dark:bg-[#131D19] text-[#202020] dark:text-white border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ROAST BATCHES */}
      {activeTab === 'batches' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateBatch}
            className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#202020] dark:text-white">Tạo hồ sơ mẻ rang mới (hiển thị ngay tại /trace)</h3>
              <button
                type="button"
                onClick={generateBatchCode}
                className="text-xs font-mono text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
              >
                + Sinh mã lô tự động
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Mã lô (VD: ROAR-2611-NEW)"
                value={batchForm.batch_code}
                onChange={(e) => setBatchForm({ ...batchForm, batch_code: e.target.value.toUpperCase() })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs font-mono dark:bg-[#23362E] dark:text-slate-50"
              />
              <select
                value={batchForm.product_slug}
                onChange={(e) => setBatchForm({ ...batchForm, product_slug: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-white dark:bg-[#23362E] text-xs dark:text-slate-50"
              >
                {products.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name_vi}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={batchForm.roast_date}
                onChange={(e) => setBatchForm({ ...batchForm, roast_date: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs dark:bg-[#23362E] dark:text-slate-50"
              />
              <input
                type="text"
                placeholder="Mức rang (VD: Medium-Dark)"
                value={batchForm.roast_level}
                onChange={(e) => setBatchForm({ ...batchForm, roast_level: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs dark:bg-[#23362E] dark:text-slate-50"
              />
              <input
                type="text"
                placeholder="Vùng nguyên liệu"
                value={batchForm.origin_region}
                onChange={(e) => setBatchForm({ ...batchForm, origin_region: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs dark:bg-[#23362E] dark:text-slate-50"
              />
              <input
                type="text"
                placeholder="Nông trại đối tác"
                value={batchForm.farm_partner}
                onChange={(e) => setBatchForm({ ...batchForm, farm_partner: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs dark:bg-[#23362E] dark:text-slate-50"
              />
              <input
                type="text"
                placeholder="Agtron / SCA (VD: 50)"
                value={batchForm.agtron_score}
                onChange={(e) => setBatchForm({ ...batchForm, agtron_score: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs dark:bg-[#23362E] dark:text-slate-50"
              />
              <input
                type="number"
                step="0.1"
                placeholder="Điểm SCA (VD: 86.5)"
                value={batchForm.cupping_score}
                onChange={(e) => setBatchForm({ ...batchForm, cupping_score: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Ghi chú hương vị (VI)"
                value={batchForm.tasting_notes_vi}
                onChange={(e) => setBatchForm({ ...batchForm, tasting_notes_vi: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs dark:bg-[#23362E] dark:text-slate-50"
              />
              <input
                type="text"
                placeholder="Tasting Notes (EN)"
                value={batchForm.tasting_notes_en}
                onChange={(e) => setBatchForm({ ...batchForm, tasting_notes_en: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Lưu hồ sơ mẻ rang
            </button>
          </form>

          <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#202020]/10 dark:border-[#2E443A] text-[#202020]/60 dark:text-white/60 uppercase font-mono">
                <tr>
                  <th className="p-3">Mã lô</th>
                  <th className="p-3">Sản phẩm</th>
                  <th className="p-3">Ngày rang</th>
                  <th className="p-3">Trạng thái tươi</th>
                  <th className="p-3">SCA / Agtron</th>
                  <th className="p-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/10 dark:divide-white/10">
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td className="p-3 font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{b.batch_code}</td>
                    <td className="p-3 font-medium">{b.product_name_vi}</td>
                    <td className="p-3 font-mono tabular-nums">{b.roast_date} ({b.daysSinceRoast}d)</td>
                    <td className="p-3">{b.freshnessLabelVi}</td>
                    <td className="p-3 font-mono tabular-nums">{Number(b.cupping_score).toFixed(1)} / #{b.agtron_score}</td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={`/trace/${b.batch_code}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1"
                        >
                          Xem <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteBatch(b.id)}
                          className="text-red-600 dark:text-red-400 hover:opacity-80 cursor-pointer"
                          title="Xóa mẻ rang"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && batches.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[#202020]/50 dark:text-white/50">
                      Chưa có mẻ rang nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: SUBSCRIPTIONS */}
      {activeTab === 'subscriptions' && (
        <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#202020]/10 dark:border-[#2E443A] text-[#202020]/60 dark:text-white/60 uppercase font-mono">
              <tr>
                <th className="p-3">Khách hàng</th>
                <th className="p-3">Sản phẩm & Độ xay</th>
                <th className="p-3">Chu kỳ</th>
                <th className="p-3">Kỳ giao tới</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/10 dark:divide-white/10">
              {subscriptions.map((s) => (
                <tr key={s.id}>
                  <td className="p-3">
                    <p className="font-semibold">{s.full_name}</p>
                    <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{s.email}</p>
                  </td>
                  <td className="p-3">
                    <p className="font-medium">{s.product_name_vi} ({s.variant_label} × {s.quantity})</p>
                    <p className="text-[11px] text-[#202020]/60 dark:text-white/60">Xay: {s.grind_type} · Đã giao {s.total_deliveries} kỳ</p>
                  </td>
                  <td className="p-3 font-mono tabular-nums">{s.frequency_days} ngày (-{s.discount_pct}%)</td>
                  <td className="p-3 font-mono tabular-nums">{s.next_delivery_date}</td>
                  <td className="p-3 font-mono uppercase">{s.status}</td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleAdminSubUpdate(
                          s.id,
                          { dispatchNow: true },
                          `Đã xuất kho kỳ mới & gửi thông báo cho ${s.full_name}!`
                        )
                      }
                      className="px-2.5 py-1 rounded bg-[#00552B] text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Truck className="w-3 h-3" /> Xuất kho kỳ này
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleAdminSubUpdate(
                          s.id,
                          { status: s.status === 'active' ? 'paused' : 'active' },
                          'Đã cập nhật trạng thái gói định kỳ.'
                        )
                      }
                      className="px-2.5 py-1 rounded border border-[#202020]/15 dark:border-[#3D5B4D] cursor-pointer"
                    >
                      {s.status === 'active' ? 'Tạm dừng' : 'Kích hoạt'}
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && subscriptions.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-[#202020]/50 dark:text-white/50">
                    Chưa có thành viên đăng ký gói giao định kỳ.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: 2-TIER REFERRALS (F1 / F2) & POLICY */}
      {activeTab === 'referrals' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-3.5">
              <p className="text-[#202020]/60 dark:text-white/60">Tổng liên kết F1</p>
              <p className="font-mono font-bold text-lg text-[#00552B] dark:text-[#7CE0A8]">{refStats?.totalLinks ?? referrals.length}</p>
            </div>
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-3.5">
              <p className="text-[#202020]/60 dark:text-white/60">Nhánh F2 kích hoạt</p>
              <p className="font-mono font-bold text-lg text-purple-600 dark:text-purple-300">{refStats?.f2ChainLinks ?? 0}</p>
            </div>
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-3.5">
              <p className="text-[#202020]/60 dark:text-white/60">Tổng điểm HH F1</p>
              <p className="font-mono font-bold text-lg text-amber-700 dark:text-[#FDE68A]">+{Number(refStats?.totalF1Points || 0).toLocaleString('vi-VN')}</p>
            </div>
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-3.5">
              <p className="text-[#202020]/60 dark:text-white/60">Tổng điểm HH F2</p>
              <p className="font-mono font-bold text-lg text-purple-700 dark:text-purple-300">+{Number(refStats?.totalF2Points || 0).toLocaleString('vi-VN')}</p>
            </div>
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-3.5 col-span-2 sm:col-span-1">
              <p className="text-[#202020]/60 dark:text-white/60">Doanh số GMV mời</p>
              <p className="font-mono font-bold text-base text-[#00552B] dark:text-[#C6A667]">{formatPrice(Number(refStats?.totalReferralGmv || 0))}</p>
            </div>
          </div>

          {/* Policy Config Editor */}
          <form
            onSubmit={handleSaveRefPolicy}
            className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#202020] dark:text-white">Cấu Hình Tỷ Lệ Hoa Hồng 2 Cấp (F1 / F2) & Quy Tắc Chống Gian Lận</h3>
                <p className="text-[11px] text-[#202020]/60 dark:text-white/60">
                  Đồng bộ trực tiếp với tài khoản thành viên và bộ tính thưởng đơn hàng (1 điểm = {refPolicy.vndPerPoint}₫ · Không rút tiền mặt trực tiếp).
                </p>
              </div>
              <button
                type="submit"
                disabled={savingPolicy}
                className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingPolicy ? 'Đang lưu...' : 'Lưu chính sách'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">F1 (&lt; 500k) %</span>
                <input
                  type="number"
                  step="0.5"
                  value={refPolicy.f1Brackets.under500kPct}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, f1Brackets: { ...p.f1Brackets, under500kPct: Number(e.target.value) } }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">F1 (500k–2tr) %</span>
                <input
                  type="number"
                  step="0.5"
                  value={refPolicy.f1Brackets.from500kTo2mPct}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, f1Brackets: { ...p.f1Brackets, from500kTo2mPct: Number(e.target.value) } }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">F1 (2tr–5tr) %</span>
                <input
                  type="number"
                  step="0.5"
                  value={refPolicy.f1Brackets.from2mTo5mPct}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, f1Brackets: { ...p.f1Brackets, from2mTo5mPct: Number(e.target.value) } }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">F1 (&gt; 5tr) %</span>
                <input
                  type="number"
                  step="0.5"
                  value={refPolicy.f1Brackets.over5mPct}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, f1Brackets: { ...p.f1Brackets, over5mPct: Number(e.target.value) } }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">F2 Cơ bản %</span>
                <input
                  type="number"
                  step="0.5"
                  value={refPolicy.f2Brackets.basicPct}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, f2Brackets: { ...p.f2Brackets, basicPct: Number(e.target.value) } }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">F2 Active %</span>
                <input
                  type="number"
                  step="0.5"
                  value={refPolicy.f2Brackets.activePct}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, f2Brackets: { ...p.f2Brackets, activePct: Number(e.target.value) } }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">F2 Leader %</span>
                <input
                  type="number"
                  step="0.5"
                  value={refPolicy.f2Brackets.leaderPct}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, f2Brackets: { ...p.f2Brackets, leaderPct: Number(e.target.value) } }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-1">
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">Giới hạn dùng điểm (% đơn)</span>
                <input
                  type="number"
                  value={refPolicy.maxPointRedeemOrderPct}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, maxPointRedeemOrderPct: Number(e.target.value) }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">Hiệu lực điểm (ngày)</span>
                <input
                  type="number"
                  value={refPolicy.pointExpiryDays}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, pointExpiryDays: Number(e.target.value) }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">Thưởng mời bạn (điểm)</span>
                <input
                  type="number"
                  value={refPolicy.signupBonusReferrerPts}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, signupBonusReferrerPts: Number(e.target.value) }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] opacity-70 block">Quà bạn mới (điểm)</span>
                <input
                  type="number"
                  value={refPolicy.signupBonusRefereePts}
                  onChange={(e) => setRefPolicy((p) => ({ ...p, signupBonusRefereePts: Number(e.target.value) }))}
                  className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
                />
              </label>
            </div>
          </form>

          {/* Referrals Table */}
          <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#202020]/10 dark:border-[#2E443A] text-[#202020]/60 dark:text-white/60 uppercase font-mono">
                <tr>
                  <th className="p-3">Tuyến F1 (Người mời)</th>
                  <th className="p-3">Thành viên được mời</th>
                  <th className="p-3">Tuyến trên F2</th>
                  <th className="p-3">Đơn / Doanh số</th>
                  <th className="p-3">Điểm HH F1 / F2</th>
                  <th className="p-3 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/10 dark:divide-white/10">
                {referrals.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3">
                      <p className="font-semibold">{r.referrer_name}</p>
                      <p className="text-[11px] font-mono text-[#202020]/60 dark:text-white/60">{r.referrer_member_code || r.referral_code}</p>
                    </td>
                    <td className="p-3">
                      <p className="font-medium">{r.referee_name}</p>
                      <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{r.referee_email}</p>
                    </td>
                    <td className="p-3 font-mono text-[11px]">
                      {r.parent_f2_member_code ? (
                        <span className="px-2 py-0.5 rounded bg-purple-500/15 text-purple-700 dark:text-purple-300 font-semibold">
                          {r.parent_f2_member_code}
                        </span>
                      ) : (
                        <span className="opacity-45">—</span>
                      )}
                    </td>
                    <td className="p-3 font-mono tabular-nums">
                      <p className="font-semibold">{r.orders_count || 0} đơn</p>
                      <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{formatPrice(Number(r.total_spend_vnd || 0))}</p>
                    </td>
                    <td className="p-3 font-mono tabular-nums">
                      <p className="text-[#00552B] dark:text-[#7CE0A8] font-bold">F1: +{r.f1_commission_points || 0} pts</p>
                      <p className="text-purple-700 dark:text-purple-300 text-[11px]">F2: +{r.f2_commission_points || 0} pts</p>
                    </td>
                    <td className="p-3 text-right">
                      <select
                        value={r.status || 'registered'}
                        onChange={(e) => handleUpdateReferralStatus(r.id, e.target.value)}
                        className="px-2 py-1 rounded border border-[#202020]/15 dark:border-[#3D5B4D] bg-white dark:bg-[#23362E] text-[11px] font-semibold"
                      >
                        <option value="registered">Đã đăng ký</option>
                        <option value="active">Đang hoạt động</option>
                        <option value="rewarded">Đã thưởng</option>
                        <option value="flagged">Nghi vấn / Khóa</option>
                      </select>
                    </td>
                  </tr>
                ))}
                {!loading && referrals.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[#202020]/50 dark:text-white/50">
                      Chưa có lượt giới thiệu thành viên nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: UNIFIED MULTI-SOURCE POINTS LEDGER */}
      {activeTab === 'points' && (
        <div className="space-y-5">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-3.5">
              <p className="text-[#202020]/60 dark:text-white/60">Tổng điểm đã cộng</p>
              <p className="font-mono font-bold text-lg text-[#00552B] dark:text-[#7CE0A8]">
                +{Number(ledgerSummary?.totalEarned || 0).toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-3.5">
              <p className="text-[#202020]/60 dark:text-white/60">Tổng điểm đã đổi / trừ</p>
              <p className="font-mono font-bold text-lg text-rose-600 dark:text-rose-400">
                -{Number(ledgerSummary?.totalRedeemed || 0).toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-3.5">
              <p className="text-[#202020]/60 dark:text-white/60">Điểm Hoa hồng F1 + F2</p>
              <p className="font-mono font-bold text-lg text-amber-700 dark:text-[#FDE68A]">
                +{Number(ledgerSummary?.totalF1F2 || 0).toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-3.5">
              <p className="text-[#202020]/60 dark:text-white/60">Thưởng Game & Điểm danh</p>
              <p className="font-mono font-bold text-lg text-teal-700 dark:text-teal-300">
                +{Number(ledgerSummary?.totalGamesAndCheckin || 0).toLocaleString('vi-VN')}
              </p>
            </div>
          </div>

          {/* Manual Credit / Debit Form */}
          <form
            onSubmit={handleAdjustPoints}
            className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl p-4 space-y-3"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              Cộng / Trừ Điểm Thủ Công (Ghi nhận tức thì vào Sổ Cái Điểm)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
              <select
                value={adjustForm.userId}
                onChange={(e) => setAdjustForm((f) => ({ ...f, userId: e.target.value }))}
                className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-white dark:bg-[#23362E]"
              >
                {ledgerMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.member_code} · {m.points} pts)
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                placeholder="Số điểm (+/-)"
                value={adjustForm.points}
                onChange={(e) => setAdjustForm((f) => ({ ...f, points: e.target.value }))}
                className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] font-mono"
              />
              <select
                value={adjustForm.source}
                onChange={(e) => setAdjustForm((f) => ({ ...f, source: e.target.value as PointsLedgerSource }))}
                className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-white dark:bg-[#23362E]"
              >
                {Object.entries(POINTS_SOURCE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.vi}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Lý do cộng/trừ điểm..."
                value={adjustForm.description}
                onChange={(e) => setAdjustForm((f) => ({ ...f, description: e.target.value }))}
                className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold cursor-pointer"
              >
                Ghi nhận điểm
              </button>
            </div>
          </form>

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all' as const, label: 'Tất cả nguồn' },
                { id: 'order_cashback' as const, label: 'Mua hàng' },
                { id: 'referral_f1' as const, label: 'Hoa hồng F1' },
                { id: 'referral_f2' as const, label: 'Hoa hồng F2' },
                { id: 'referral_signup' as const, label: 'Mời bạn' },
                { id: 'game_reward' as const, label: 'Mini-Game' },
                { id: 'daily_checkin' as const, label: 'Điểm danh' },
                { id: 'wallet_topup' as const, label: 'Nạp Ví' },
                { id: 'redeem_order' as const, label: 'Đổi điểm' },
                { id: 'admin_adjust' as const, label: 'Admin' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setLedgerSource(s.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    ledgerSource === s.id
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 text-[#202020]/80 dark:text-white/80'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  type="text"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') loadTabData('points');
                  }}
                  placeholder="Tìm tên, email, mã đơn..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-white dark:bg-[#131D19] text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => loadTabData('points')}
                className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
              >
                Lọc
              </button>
            </div>
          </div>

          {/* Ledger Table */}
          <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#202020]/10 dark:border-[#2E443A] text-[#202020]/60 dark:text-white/60 uppercase font-mono">
                <tr>
                  <th className="p-3">Thời gian</th>
                  <th className="p-3">Thành viên</th>
                  <th className="p-3">Nguồn điểm</th>
                  <th className="p-3">Chi tiết giao dịch</th>
                  <th className="p-3 text-right">Điểm (+/-)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/10 dark:divide-white/10">
                {ledgerRows.map((row) => {
                  const meta = row.source && POINTS_SOURCE_LABELS[row.source as PointsLedgerSource];
                  return (
                    <tr key={row.id}>
                      <td className="p-3 font-mono text-[11px] whitespace-nowrap">{row.created_at}</td>
                      <td className="p-3">
                        <p className="font-semibold">{row.user_name}</p>
                        <p className="text-[11px] font-mono text-[#202020]/60 dark:text-white/60">{row.member_code}</p>
                      </td>
                      <td className="p-3">
                        {meta ? (
                          <span className={`px-2 py-0.5 rounded text-[10.5px] font-semibold whitespace-nowrap ${meta.badgeClass}`}>
                            {meta.shortVi}
                          </span>
                        ) : (
                          <span className="font-mono text-[10.5px]">{row.source || row.entry_type}</span>
                        )}
                      </td>
                      <td className="p-3">
                        <p className="font-medium">{row.description_vi}</p>
                        {(row.order_number || row.related_member_name) && (
                          <p className="text-[10.5px] font-mono text-[#202020]/55 dark:text-white/55">
                            {row.order_number ? `Đơn #${row.order_number}` : ''}
                            {row.related_member_name ? ` · Liên quan: ${row.related_member_name}` : ''}
                          </p>
                        )}
                      </td>
                      <td className={`p-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${row.points >= 0 ? 'text-[#00552B] dark:text-[#7CE0A8]' : 'text-rose-600 dark:text-rose-400'}`}>
                        {row.points > 0 ? `+${row.points}` : row.points}
                      </td>
                    </tr>
                  );
                })}
                {!loading && ledgerRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-[#202020]/50 dark:text-white/50">
                      Chưa có bản ghi lịch sử điểm nào khớp bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: GIFT UNBOXINGS */}
      {activeTab === 'gifts' && (
        <div className="bg-white dark:bg-[#131D19] border border-[#202020]/12 dark:border-white/12 rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-[#202020]/10 dark:border-[#2E443A] flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-[#202020] dark:text-white">
                Thiệp Mở Quà Sáp Vàng ({gifts.length})
              </p>
              <p className="text-[11px] text-[#202020]/60 dark:text-white/60">
                Tự động đồng bộ từ ROAR Gift Studio, Trung tâm Quản trị Quà tặng &amp; Lịch chúc sinh nhật/ngày lễ.
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadTabData('gifts')}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#00552B]/5 dark:hover:bg-white/5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#202020]/10 dark:border-[#2E443A] text-[#202020]/60 dark:text-white/60 uppercase font-mono">
              <tr>
                <th className="p-3">Người gửi → Người nhận</th>
                <th className="p-3">Lời chúc &amp; Trạng thái</th>
                <th className="p-3">Mã ưu đãi</th>
                <th className="p-3">Lượt mở / Phá sáp / Nhận quà</th>
                <th className="p-3 text-right">Link thiệp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/10 dark:divide-white/10">
              {gifts.map((g) => (
                <tr key={g.id}>
                  <td className="p-3 font-medium">
                    <div>
                      {g.sender_name} → <span className="text-[#00552B] dark:text-[#C6A667]">{g.recipient_name}</span>
                    </div>
                    {g.created_at && (
                      <div className="text-[10px] font-mono text-[#202020]/50 dark:text-white/50 mt-0.5">
                        {String(g.created_at).slice(0, 16).replace('T', ' ')}
                        {g.occasion_code ? ` · ${g.occasion_code}` : ''}
                      </div>
                    )}
                  </td>
                  <td className="p-3 max-w-xs">
                    <div className="truncate font-medium text-[#202020] dark:text-white">
                      {g.message || g.card_title || '—'}
                    </div>
                    <div className="text-[10px] text-[#202020]/55 dark:text-white/55 mt-0.5">
                      {g.status === 'draft'
                        ? 'Bản nháp đã lưu'
                        : g.status === 'scheduled'
                          ? 'Đã lên lịch gửi'
                          : 'Đang hoạt động'}
                      {g.seal_code ? ` · Dấu sáp: ${g.seal_code}` : ''}
                    </div>
                  </td>
                  <td className="p-3 font-mono font-semibold">{g.voucher_code || '—'}</td>
                  <td className="p-3 font-mono tabular-nums">
                    {g.opened_count || 0} mở · {g.seal_broken_count || 0} phá sáp ·{' '}
                    <span className={g.claimed_at ? 'text-[#00552B] dark:text-[#7CE0A3] font-semibold' : ''}>
                      {g.claimed_at ? 'Đã nhận' : 'Chưa nhận'}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const url = `${window.location.origin}/gift/${g.gift_token}`;
                          navigator.clipboard?.writeText(url).catch(() => {});
                          showToast('Đã sao chép link thiệp mở quà!');
                        }}
                        className="text-xs border border-[#202020]/15 dark:border-[#3D5B4D] px-2 py-1 rounded inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                      <a
                        href={`/gift/${g.gift_token}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1"
                      >
                        Mở <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && gifts.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-[#202020]/50 dark:text-white/50">
                    Chưa có thiệp mở quà tương tác nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

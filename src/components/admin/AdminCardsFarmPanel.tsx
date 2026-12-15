import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Newspaper,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sprout,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface OverviewResponse {
  ok: boolean;
  cards: Array<{
    id: number;
    card_number: string;
    card_type: string;
    holder_name: string;
    phone: string;
    email: string;
    tier_name: string;
    neighborhood_area: string;
    status: string;
    issued_at: string;
  }>;
  rsvps: Array<{
    id: number;
    experience_code: string;
    full_name: string;
    phone: string;
    email: string;
    guests_count: number;
    status: string;
    created_at: string;
  }>;
  trees: Array<{
    id: number;
    tree_code: string;
    plot_code: string;
    member_name: string;
    tree_nickname: string;
    water_count: number;
  }>;
  dispatches: Array<{
    id: number;
    plot_code: string;
    season_label: string;
    title_vi: string;
    title_en: string;
    summary_vi: string;
    summary_en: string;
    moisture_note: string;
    created_at: string;
  }>;
  checkins: Array<{
    id: number;
    card_number: string;
    holder_name: string;
    location_name: string;
    points_awarded: number;
    created_at: string;
  }>;
  quotes: Array<{
    id: number;
    quote_code: string;
    company_name: string;
    contact_name: string;
    phone: string;
    budget_per_box: number;
    quantity: number;
    discount_pct: number;
    final_total_vnd: number;
    created_at: string;
  }>;
}

type AdminSubTab = 'cards' | 'rsvps' | 'dispatches' | 'quotes';

export const AdminCardsFarmPanel: React.FC = () => {
  const { apiFetch, showToast } = useStore();
  const [subTab, setSubTab] = useState<AdminSubTab>('cards');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<OverviewResponse | null>(null);

  // New Farm Dispatch form
  const [plotCode, setPlotCode] = useState('cau-dat-arabica');
  const [seasonLabel, setSeasonLabel] = useState('Niên vụ 2025/26 · Bản tin mới');
  const [titleVi, setTitleVi] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [summaryVi, setSummaryVi] = useState('');
  const [summaryEn, setSummaryEn] = useState('');
  const [moistureNote, setMoistureNote] = useState('12.0% moisture · Brix 21.5°');
  const [postingDispatch, setPostingDispatch] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/farm-membership/overview');
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        setData(json);
      } else {
        showToast(json?.error || 'Không thể tải dữ liệu Thẻ & Trang Trại.');
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleToggleCardStatus = async (id: number, currentStatus: string) => {
    const nextStatus = currentStatus === 'active' ? 'suspended' : 'active';
    const res = await apiFetch(`/api/admin/farm-membership/cards/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật trạng thái thẻ thành ${nextStatus}.`);
      loadOverview();
    } else {
      showToast('Không thể cập nhật trạng thái thẻ.');
    }
  };

  const handleUpdateRsvpStatus = async (id: number, status: 'confirmed' | 'attended' | 'cancelled') => {
    const res = await apiFetch(`/api/admin/farm-membership/rsvps/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật lịch đăng ký thành ${status}.`);
      loadOverview();
    } else {
      showToast('Không thể cập nhật trạng thái RSVP.');
    }
  };

  const handleCreateDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (titleVi.trim().length < 4 || summaryVi.trim().length < 8) {
      showToast('Vui lòng nhập tiêu đề và nội dung bản tin trang trại.');
      return;
    }
    setPostingDispatch(true);
    try {
      const res = await apiFetch('/api/admin/farm-membership/dispatches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plotCode,
          seasonLabel: seasonLabel.trim(),
          titleVi: titleVi.trim(),
          titleEn: titleEn.trim() || titleVi.trim(),
          summaryVi: summaryVi.trim(),
          summaryEn: summaryEn.trim() || summaryVi.trim(),
          moistureNote: moistureNote.trim(),
        }),
      });
      if (!res.ok) {
        showToast('Không thể đăng bản tin nông trại.');
        return;
      }
      setTitleVi('');
      setTitleEn('');
      setSummaryVi('');
      setSummaryEn('');
      showToast('Đã xuất bản Bản Tin Trang Trại lên trang Cộng Đồng ROAR!');
      loadOverview();
    } finally {
      setPostingDispatch(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & KPI Cards */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            Quản Trị Thẻ ROAR Club, Trang Trại & Báo Giá Quà Doanh Nghiệp
          </h2>
          <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
            Theo dõi phát hành Thẻ Thành Viên / Hàng Xóm, duyệt lịch Cupping & Farm Tour, đăng Bản Tin Mùa Vụ và quản lý báo giá B2B.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:border-[#00552B] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">Thẻ đã phát hành</p>
          <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] mt-1">{data?.cards.length ?? 0}</p>
        </div>
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">Lịch Cupping / Farm RSVP</p>
          <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] mt-1">{data?.rsvps.length ?? 0}</p>
        </div>
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">Cây đồng hành & Bản tin</p>
          <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] mt-1">
            {data?.trees.length ?? 0} / {data?.dispatches.length ?? 0}
          </p>
        </div>
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">Báo giá Quà Doanh Nghiệp</p>
          <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] mt-1">{data?.quotes.length ?? 0}</p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#202020]/10 dark:border-white/10 pb-3">
        {[
          { id: 'cards' as const, label: `Thẻ Thành Viên & Hàng Xóm (${data?.cards.length ?? 0})`, icon: CreditCard },
          { id: 'rsvps' as const, label: `Đăng Ký Cupping & Tour (${data?.rsvps.length ?? 0})`, icon: Calendar },
          { id: 'dispatches' as const, label: `Bản Tin Trang Trại (${data?.dispatches.length ?? 0})`, icon: Newspaper },
          { id: 'quotes' as const, label: `Báo Giá Quà B2B (${data?.quotes.length ?? 0})`, icon: Building2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#00552B] text-white'
                  : 'bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Member Cards */}
      {subTab === 'cards' && (
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F5EF] dark:bg-[#0D1310] text-[#202020]/65 dark:text-[#F1EFEA]/65 font-mono uppercase text-[10.5px]">
              <tr>
                <th className="px-4 py-3">Số thẻ</th>
                <th className="px-4 py-3">Loại thẻ</th>
                <th className="px-4 py-3">Chủ thẻ</th>
                <th className="px-4 py-3">Khu vực / Hạng</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {(data?.cards || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#202020]/55">
                    Chưa có thẻ nào được phát hành.
                  </td>
                </tr>
              ) : (
                data!.cards.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{c.card_number}</td>
                    <td className="px-4 py-3">{c.card_type === 'roar_neighbor' ? 'Thẻ Hàng Xóm ROAR' : 'ROAR Club'}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{c.holder_name}</div>
                      <div className="text-[11px] opacity-65">{c.phone}</div>
                    </td>
                    <td className="px-4 py-3">{c.neighborhood_area || c.tier_name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10.5px] font-bold ${
                          c.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-red-500/15 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleCardStatus(c.id, c.status)}
                        className="px-2.5 py-1 rounded border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        {c.status === 'active' ? <ShieldAlert className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                        <span>{c.status === 'active' ? 'Tạm khóa' : 'Kích hoạt'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: RSVPs */}
      {subTab === 'rsvps' && (
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F5EF] dark:bg-[#0D1310] text-[#202020]/65 dark:text-[#F1EFEA]/65 font-mono uppercase text-[10.5px]">
              <tr>
                <th className="px-4 py-3">Chương trình</th>
                <th className="px-4 py-3">Thành viên</th>
                <th className="px-4 py-3">Số khách</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Duyệt lịch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {(data?.rsvps || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#202020]/55">
                    Chưa có đăng ký Cupping hoặc Farm Tour.
                  </td>
                </tr>
              ) : (
                data!.rsvps.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono font-semibold">{r.experience_code}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{r.full_name}</div>
                      <div className="text-[11px] opacity-65">
                        {r.phone} {r.email ? `· ${r.email}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono">{r.guests_count}</td>
                    <td className="px-4 py-3 font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{r.status}</td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      {(['confirmed', 'attended', 'cancelled'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleUpdateRsvpStatus(r.id, st)}
                          className={`px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                            r.status === st
                              ? 'bg-[#00552B] text-white border-[#00552B]'
                              : 'border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Live Farm Dispatches */}
      {subTab === 'dispatches' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleCreateDispatch}
            className="lg:col-span-5 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3"
          >
            <h3 className="font-serif text-lg font-bold inline-flex items-center gap-2">
              <Sprout className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>Đăng Bản Tin Nông Trại Mới</span>
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Vùng trồng</label>
                <select
                  value={plotCode}
                  onChange={(e) => setPlotCode(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs"
                >
                  <option value="cau-dat-arabica">Cầu Đất Arabica 1.500m</option>
                  <option value="dak-lak-robusta">Đắk Lắk Fine Robusta</option>
                  <option value="mang-den-bourbon">Măng Đen 1.200m</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Nhãn mùa vụ</label>
                <input
                  type="text"
                  value={seasonLabel}
                  onChange={(e) => setSeasonLabel(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Tiêu đề bản tin (VI) *</label>
              <input
                type="text"
                required
                value={titleVi}
                onChange={(e) => setTitleVi(e.target.value)}
                placeholder="VD: Thu hoạch đợt 3 Arabica Cầu Đất chín đỏ >96%"
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Nội dung chi tiết (VI) *</label>
              <textarea
                rows={3}
                required
                value={summaryVi}
                onChange={(e) => setSummaryVi(e.target.value)}
                placeholder="Cập nhật tình hình sơ chế, độ ẩm phơi giàn và lịch rang..."
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Ghi chú độ ẩm / Brix</label>
              <input
                type="text"
                value={moistureNote}
                onChange={(e) => setMoistureNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={postingDispatch}
              className="w-full py-2.5 rounded-lg bg-[#00552B] text-white text-xs font-bold hover:bg-[#003D25] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{postingDispatch ? 'Đang đăng...' : 'Xuất Bản Bản Tin Lên Trang Trại ROAR'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {(data?.dispatches || []).length === 0 ? (
              <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-8 text-center text-xs opacity-60">
                Chưa có bản tin tùy chỉnh từ Admin. Trang Trại ROAR hiện hiển thị 3 bản tin mùa vụ mặc định.
              </div>
            ) : (
              data!.dispatches.map((d) => (
                <div
                  key={d.id}
                  className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
                    <span>
                      {d.season_label} · {d.plot_code}
                    </span>
                    <span>{d.moisture_note}</span>
                  </div>
                  <h4 className="font-bold text-sm">{d.title_vi}</h4>
                  <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">{d.summary_vi}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Corporate Gift Quotes */}
      {subTab === 'quotes' && (
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F5EF] dark:bg-[#0D1310] text-[#202020]/65 dark:text-[#F1EFEA]/65 font-mono uppercase text-[10.5px]">
              <tr>
                <th className="px-4 py-3">Mã báo giá</th>
                <th className="px-4 py-3">Doanh nghiệp</th>
                <th className="px-4 py-3">Liên hệ</th>
                <th className="px-4 py-3">Quy mô</th>
                <th className="px-4 py-3 text-right">Tổng sau CK</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {(data?.quotes || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#202020]/55">
                    Chưa có yêu cầu báo giá Quà Tặng Doanh Nghiệp nào.
                  </td>
                </tr>
              ) : (
                data!.quotes.map((q) => (
                  <tr key={q.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{q.quote_code}</td>
                    <td className="px-4 py-3 font-semibold">{q.company_name}</td>
                    <td className="px-4 py-3">
                      <div>{q.contact_name}</div>
                      <div className="text-[11px] opacity-65">{q.phone}</div>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {q.quantity} hộp × {Number(q.budget_per_box || 0).toLocaleString('vi-VN')}₫ (-{q.discount_pct}%)
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {Number(q.final_total_vnd || 0).toLocaleString('vi-VN')}₫
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

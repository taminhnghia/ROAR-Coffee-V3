import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Briefcase,
  Calendar,
  Coffee,
  Flame,
  Kanban,
  Megaphone,
  Package,
  Search,
  Sparkles,
  TrendingUp,
  Tv,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { SocialFlowOverviewPayload } from '../../lib/socialflowShared';

interface WarRoomTvModalProps {
  open: boolean;
  onClose: () => void;
  orders: any[];
  inquiries: any[];
  customers: any[];
  socialData: SocialFlowOverviewPayload | null;
}

export const SocialFlowWarRoomTvModal: React.FC<WarRoomTvModalProps> = ({
  open,
  onClose,
  orders,
  inquiries,
  customers,
  socialData,
}) => {
  const [now, setNow] = useState(() => new Date());
  const monthlyGoalVnd = 180_000_000;

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const totalRevenueVnd = useMemo(
    () =>
      (orders || [])
        .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
        .reduce((sum, o) => sum + Number(o.total_vnd || o.total || 0), 0),
    [orders]
  );

  const progressPct = Math.min(100, Math.round((totalRevenueVnd / monthlyGoalVnd) * 100));

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] bg-[#0E1512] text-[#F8F5EF] overflow-y-auto p-5 sm:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Live Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#00552B] border border-[#C6A667]/40 flex items-center justify-center text-[#C6A667]">
              <Tv className="w-6 h-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#C6A667]">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                ROAR COFFEE® · EXECUTIVE WAR ROOM TV
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-white">
                Trung Tâm Điều Hành Doanh Thu, B2B & SocialFlow Thời Gian Thực
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-2xl font-mono font-extrabold text-[#C6A667]">
                {now.toLocaleTimeString('vi-VN', { hour12: false })}
              </div>
              <div className="text-xs text-slate-400">
                {now.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 px-4 py-2 text-xs font-bold text-white"
            >
              <X className="w-4 h-4" />
              Thoát (Esc)
            </button>
          </div>
        </div>

        {/* Monthly Revenue Goal Progress */}
        <div className="rounded-3xl bg-[#003D25] border border-[#C6A667]/30 p-6 space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#C6A667]">
                Tiến độ Doanh thu ROAR (Đơn hàng hợp lệ)
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold text-white mt-1">
                {totalRevenueVnd.toLocaleString('vi-VN')}₫
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-emerald-100">Mục tiêu tháng: {monthlyGoalVnd.toLocaleString('vi-VN')}₫</div>
              <div className="text-2xl font-extrabold text-[#C6A667]">{progressPct}%</div>
            </div>
          </div>
          <div className="w-full h-3.5 rounded-full bg-black/40 overflow-hidden">
            <div className="h-full bg-[#C6A667] transition-all duration-700" style={{ width: `${Math.max(4, progressPct)}%` }} />
          </div>
        </div>

        {/* 4 Big Live KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#16221D] border border-white/10 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Tổng đơn hàng CMS</span>
              <Package className="w-5 h-5 text-[#C6A667]" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-white">{orders.length}</div>
            <div className="mt-1 text-xs text-emerald-300">{customers.length} thành viên ROAR</div>
          </div>

          <div className="rounded-2xl bg-[#16221D] border border-white/10 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Yêu cầu B2B & Đối tác</span>
              <Briefcase className="w-5 h-5 text-[#C6A667]" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-white">{inquiries.length}</div>
            <div className="mt-1 text-xs text-amber-300">
              {inquiries.filter((i) => i.status === 'new').length} yêu cầu mới chưa xử lý
            </div>
          </div>

          <div className="rounded-2xl bg-[#16221D] border border-white/10 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>SocialFlow Reach / ngày</span>
              <TrendingUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-white">
              {(socialData?.kpis.dailyReach || 83100).toLocaleString('vi-VN')}
            </div>
            <div className="mt-1 text-xs text-emerald-300">
              {(socialData?.kpis.totalFollowers || 171800).toLocaleString('vi-VN')} Followers đa kênh
            </div>
          </div>

          <div className="rounded-2xl bg-[#16221D] border border-white/10 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Hot Lead SocialFlow</span>
              <Flame className="w-5 h-5 text-orange-400" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-orange-400">
              {socialData?.kpis.hotLeads ?? 3}
            </div>
            <div className="mt-1 text-xs text-slate-300">
              {socialData?.kpis.scheduledPosts ?? 1} bài đã lên lịch · {socialData?.kpis.pendingPosts ?? 1} chờ duyệt
            </div>
          </div>
        </div>

        {/* Bottom 2 Columns: Active Channels + Recent B2B Inquiries */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-[#16221D] border border-white/10 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Activity className="w-4 h-4 text-[#C6A667]" />
              Kênh SocialFlow đang vận hành
            </div>
            <div className="space-y-2.5">
              {(socialData?.channels || []).slice(0, 6).map((ch) => (
                <div key={ch.id} className="rounded-xl bg-[#0E1512] border border-white/10 p-3 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-white">{ch.name}</div>
                    <div className="text-[11px] text-slate-400">{ch.handle} · {ch.status.toUpperCase()}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-[#C6A667]">
                      {Number(ch.daily_reach || 0).toLocaleString('vi-VN')} reach/ngày
                    </div>
                    <div className="text-[11px] text-emerald-300">{ch.engagement_rate}% tương tác</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#16221D] border border-white/10 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Coffee className="w-4 h-4 text-[#C6A667]" />
              Yêu cầu B2B mới nhất vào ROAR CMS
            </div>
            <div className="space-y-2.5">
              {inquiries.slice(0, 6).map((inq) => (
                <div key={inq.id} className="rounded-xl bg-[#0E1512] border border-white/10 p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{inq.company_name || inq.contact_name}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {inq.contact_name} · {inq.phone} · {inq.estimated_volume || inq.inquiry_type}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#00552B] text-white px-2 py-0.5 text-[10px] font-bold uppercase">
                    {inq.status}
                  </span>
                </div>
              ))}
              {inquiries.length === 0 && (
                <div className="text-xs text-slate-400 py-8 text-center">Chưa có yêu cầu B2B nào.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// GLOBAL ADMIN COMMAND PALETTE (Ctrl+K / ⌘K)
// ============================================================================
export interface CommandPaletteAction {
  id: string;
  group: string;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  run: () => void;
}

interface AdminCommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  products: any[];
  promotions: any[];
  inquiries: any[];
  onJumpSection: (sectionId: string) => void;
  onLaunchSocialFlow: (opts: {
    tab?: 'overview' | 'studio' | 'scheduler' | 'inbox' | 'channels' | 'growth' | 'b2b_kanban';
    productId?: string;
    promoCode?: string;
    topic?: string;
  }) => void;
  onOpenWarRoom: () => void;
}

export const AdminCommandPaletteModal: React.FC<AdminCommandPaletteModalProps> = ({
  open,
  onClose,
  products,
  promotions,
  inquiries,
  onJumpSection,
  onLaunchSocialFlow,
  onOpenWarRoom,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const actions = useMemo<CommandPaletteAction[]>(() => {
    const core: CommandPaletteAction[] = [
      {
        id: 'war-room',
        group: 'Lối tắt SocialFlow & Điều hành',
        label: 'Mở War Room TV (Màn hình trực chiến toàn màn hình)',
        subtitle: 'Doanh thu trực tiếp, Reach đa kênh, Hot Lead & B2B',
        icon: <Tv className="w-4 h-4 text-[#C6A667]" />,
        run: () => {
          onClose();
          onOpenWarRoom();
        },
      },
      {
        id: 'sf-studio',
        group: 'Lối tắt SocialFlow & Điều hành',
        label: 'SocialFlow · AI Content Studio (4 công cụ + Teleprompter + Brand Card)',
        subtitle: 'Sinh chiến dịch đa nền tảng, A/B Hook & tải Brand Card PNG/QR',
        icon: <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />,
        run: () => {
          onClose();
          onLaunchSocialFlow({ tab: 'studio' });
        },
      },
      {
        id: 'sf-growth',
        group: 'Lối tắt SocialFlow & Điều hành',
        label: 'SocialFlow · Lead Hunter, Care Drip & 1-Click Playbook',
        subtitle: 'Quét bình luận tách SĐT B2B, chăm sóc đơn D1→D30+ & tái chế Evergreen',
        icon: <Zap className="w-4 h-4 text-amber-600" />,
        run: () => {
          onClose();
          onLaunchSocialFlow({ tab: 'growth' });
        },
      },
      {
        id: 'sf-kanban',
        group: 'Lối tắt SocialFlow & Điều hành',
        label: 'SocialFlow · B2B Sales Kanban & Tạo Báo Giá Sỉ Nhanh',
        subtitle: '5 chặng bán hàng B2B + Báo giá Zalo/Email có VAT',
        icon: <Kanban className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />,
        run: () => {
          onClose();
          onLaunchSocialFlow({ tab: 'b2b_kanban' });
        },
      },
      {
        id: 'sf-scheduler',
        group: 'Lối tắt SocialFlow & Điều hành',
        label: 'SocialFlow · Lịch đăng, Kiểm duyệt Anti-Spam & Webhook',
        subtitle: 'Duyệt bài, 1-click gắn UTM & xuất bản đa kênh',
        icon: <Calendar className="w-4 h-4 text-sky-600" />,
        run: () => {
          onClose();
          onLaunchSocialFlow({ tab: 'scheduler' });
        },
      },
      {
        id: 'cms-orders',
        group: 'Phân hệ Admin CMS ROAR',
        label: 'Quản lý Đơn hàng',
        subtitle: 'Xử lý đơn, vận chuyển và đối soát',
        icon: <Package className="w-4 h-4" />,
        run: () => {
          onClose();
          onJumpSection('orders');
        },
      },
      {
        id: 'cms-products',
        group: 'Phân hệ Admin CMS ROAR',
        label: 'Sản phẩm & Kho hàng',
        subtitle: `${products.length} sản phẩm ROAR COFFEE®`,
        icon: <Coffee className="w-4 h-4" />,
        run: () => {
          onClose();
          onJumpSection('products');
        },
      },
      {
        id: 'cms-b2b',
        group: 'Phân hệ Admin CMS ROAR',
        label: 'Yêu cầu B2B & Newsletter',
        subtitle: `${inquiries.length} yêu cầu B2B đang quản lý`,
        icon: <Briefcase className="w-4 h-4" />,
        run: () => {
          onClose();
          onJumpSection('b2b');
        },
      },
      {
        id: 'cms-customers',
        group: 'Phân hệ Admin CMS ROAR',
        label: 'Khách hàng, Ví & Điểm thưởng',
        subtitle: 'Tra cứu thành viên & gửi thông báo',
        icon: <Users className="w-4 h-4" />,
        run: () => {
          onClose();
          onJumpSection('customers');
        },
      },
    ];

    const productActions: CommandPaletteAction[] = products.slice(0, 12).map((p) => ({
      id: `prod-${p.id}`,
      group: 'Quảng bá nhanh Sản phẩm trên SocialFlow',
      label: `Quảng bá: ${p.name_vi}`,
      subtitle: `${Number(p.price_vnd || 0).toLocaleString('vi-VN')}₫ → Mở thẳng AI Studio gắn sản phẩm này`,
      icon: <Megaphone className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />,
      run: () => {
        onClose();
        onLaunchSocialFlow({
          tab: 'studio',
          productId: String(p.id),
          topic: `Mẻ rang mới ${p.name_vi} — Khơi bản lĩnh cùng ROAR COFFEE®`,
        });
      },
    }));

    const promoActions: CommandPaletteAction[] = promotions.slice(0, 8).map((pm) => ({
      id: `promo-${pm.id}`,
      group: 'Đẩy nhanh Khuyến mãi / Voucher',
      label: `Chiến dịch Voucher ${pm.code}`,
      subtitle: pm.title_vi || 'Mở AI Studio & Brand Card gắn sẵn mã ưu đãi',
      icon: <Sparkles className="w-4 h-4 text-amber-600" />,
      run: () => {
        onClose();
        onLaunchSocialFlow({
          tab: 'studio',
          promoCode: String(pm.code),
          topic: `Ưu đãi đặc biệt mã ${pm.code}: ${pm.title_vi || 'ROAR COFFEE®'}`,
        });
      },
    }));

    return [...core, ...productActions, ...promoActions];
  }, [products, promotions, inquiries, onClose, onJumpSection, onLaunchSocialFlow, onOpenWarRoom]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 14);
    return actions
      .filter((a) => `${a.label} ${a.subtitle} ${a.group}`.toLowerCase().includes(q))
      .slice(0, 16);
  }, [actions, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-xs flex items-start justify-center pt-16 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nhanh sản phẩm để quảng bá, mở War Room TV, B2B Kanban, AI Studio..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-100 dark:bg-[#22342C] px-2 py-1 text-[11px] font-mono text-slate-500"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[62vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">Không tìm thấy lệnh phù hợp.</div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.run}
                className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-[#22342C] flex items-center justify-between gap-3 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-[#0E1512] flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

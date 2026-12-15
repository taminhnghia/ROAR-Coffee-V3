import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Command,
  FileScan,
  Package,
  Search,
  Sparkles,
  Tv,
  Users,
  X,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import { COMPANY_DEMO_ACCOUNTS } from '../../data/erpCompanyOrgMatrix';
import type { ExecutiveProTabId } from './ErpExecutiveProSuitePanel';

export interface CommandPaletteModuleItem {
  id: ErpSubModuleId;
  label: string;
  desc: string;
}

interface ErpCommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  state: ErpSuiteState | null;
  modules: CommandPaletteModuleItem[];
  onNavigateModule: (id: ErpSubModuleId) => void;
  onOpenExecutivePro: (tab: ExecutiveProTabId) => void;
  onOpenTvWarRoom: () => void;
  onSwitchRole?: (roleId: string) => void;
}

export const ErpCommandPaletteModal: React.FC<ErpCommandPaletteModalProps> = ({
  open,
  onClose,
  state,
  modules,
  onNavigateModule,
  onOpenExecutivePro,
  onOpenTvWarRoom,
  onSwitchRole,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: Array<{
      id: string;
      group: string;
      title: string;
      subtitle: string;
      icon: 'action' | 'module' | 'product' | 'role';
      run: () => void;
    }> = [];

    const quickActions = [
      {
        id: 'act_ai_scan',
        title: 'AI Quét Hóa Đơn & Ủy Nhiệm Chi (Gemini Vision)',
        subtitle: 'Tải ảnh hóa đơn GTGT / phiếu chi để bóc tách tự động vào TK 1331',
        run: () => onOpenExecutivePro('ai_scanner'),
      },
      {
        id: 'act_tv_warroom',
        title: 'Mở Chế Độ Màn Hình TV War Room (16:9 Toàn Màn Hình)',
        subtitle: 'Bảng điều khiển trực tiếp KPI doanh thu, quỹ tiền & cảnh báo tồn kho',
        run: () => onOpenTvWarRoom(),
      },
      {
        id: 'act_forecast',
        title: 'Dự báo Đứt hàng (Days of Cover) & Vốn tồn chậm',
        subtitle: 'Phân tích SKU sắp hết hàng và đặt bù RFQ 1 chạm',
        run: () => onOpenExecutivePro('inventory_forecast'),
      },
      {
        id: 'act_aging',
        title: 'Báo cáo Tuổi nợ Phải thu (AR) & Phải trả (AP)',
        subtitle: 'Phân nhóm 0-30 / 31-60 / 61-90 / >90 ngày quá hạn',
        run: () => onOpenExecutivePro('aging_ar_ap'),
      },
      {
        id: 'act_payroll',
        title: 'Bảng lương Tự động, BHXH & Thuế TNCN 7 bậc',
        subtitle: 'Tính lương toàn công ty, xuất CSV và hạch toán Sổ cái',
        run: () => onOpenExecutivePro('payroll_engine'),
      },
      {
        id: 'act_okr',
        title: 'Cây Mục tiêu OKR Công ty & Phòng ban',
        subtitle: 'Theo dõi tiến độ mục tiêu chiến lược quý',
        run: () => onOpenExecutivePro('okr_tree'),
      },
      {
        id: 'act_pos_cfd',
        title: 'Màn hình Phụ Khách hàng POS (Customer Display)',
        subtitle: 'Hiển thị đơn hàng & mã VietQR thanh toán tại quầy',
        run: () => onOpenExecutivePro('pos_customer_display'),
      },
    ];

    for (const act of quickActions) {
      if (!q || act.title.toLowerCase().includes(q) || act.subtitle.toLowerCase().includes(q)) {
        list.push({ ...act, group: 'Lệnh nhanh AI & Điều hành', icon: 'action' });
      }
    }

    for (const mod of modules) {
      if (
        !q ||
        mod.label.toLowerCase().includes(q) ||
        mod.desc.toLowerCase().includes(q) ||
        mod.id.toLowerCase().includes(q)
      ) {
        list.push({
          id: `mod_${mod.id}`,
          group: 'Phân hệ ROAR ERP',
          title: mod.label,
          subtitle: mod.desc,
          icon: 'module',
          run: () => onNavigateModule(mod.id),
        });
      }
    }

    if (q.length >= 2) {
      for (const prod of (state?.productCatalog || []).slice(0, 120)) {
        if (
          prod.name.toLowerCase().includes(q) ||
          prod.sku.toLowerCase().includes(q)
        ) {
          list.push({
            id: `prod_${prod.id}`,
            group: 'Sản phẩm & SKU',
            title: `${prod.sku} — ${prod.name}`,
            subtitle: `Giá bán: ${Math.round(prod.baseListPriceVnd || 0).toLocaleString('vi-VN')} đ · ĐVT: ${prod.unit}`,
            icon: 'product',
            run: () => onNavigateModule('warehouse_wms'),
          });
          if (list.length > 35) break;
        }
      }

      if (onSwitchRole) {
        for (const acc of COMPANY_DEMO_ACCOUNTS) {
          if (
            acc.fullName.toLowerCase().includes(q) ||
            acc.titleVi.toLowerCase().includes(q) ||
            acc.departmentName.toLowerCase().includes(q)
          ) {
            list.push({
              id: `role_${acc.roleId}`,
              group: 'Chuyển vai trò nhân sự (RBAC)',
              title: `${acc.titleVi} — ${acc.fullName}`,
              subtitle: `${acc.departmentName} (${acc.email})`,
              icon: 'role',
              run: () => onSwitchRole(acc.roleId),
            });
          }
        }
      }
    }

    return list.slice(0, 28);
  }, [query, modules, state, onNavigateModule, onOpenExecutivePro, onOpenTvWarRoom, onSwitchRole]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIdx]) {
        e.preventDefault();
        items[activeIdx].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIdx, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center bg-slate-950/60 px-4 pt-16 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nhanh phân hệ ERP, AI Quét Hóa Đơn, SKU sản phẩm, chức danh nhân sự..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            aria-label="Đóng bảng lệnh"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Không tìm thấy mục nào khớp với &ldquo;{query}&rdquo;.
            </div>
          ) : (
            items.map((item, idx) => {
              const selected = idx === activeIdx;
              const prevGroup = idx > 0 ? items[idx - 1].group : null;
              return (
                <React.Fragment key={item.id}>
                  {item.group !== prevGroup && (
                    <div className="px-2.5 pb-1 pt-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                      selected
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.icon === 'action' &&
                        (item.id === 'act_tv_warroom' ? (
                          <Tv className="h-4 w-4 shrink-0 opacity-85" />
                        ) : item.id === 'act_ai_scan' ? (
                          <FileScan className="h-4 w-4 shrink-0 opacity-85" />
                        ) : (
                          <Sparkles className="h-4 w-4 shrink-0 opacity-85" />
                        ))}
                      {item.icon === 'module' && <Command className="h-4 w-4 shrink-0 opacity-75" />}
                      {item.icon === 'product' && <Package className="h-4 w-4 shrink-0 opacity-75" />}
                      {item.icon === 'role' && <Users className="h-4 w-4 shrink-0 opacity-75" />}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">{item.title}</div>
                        <div
                          className={`truncate text-[11px] ${
                            selected ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {item.subtitle}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-65" />
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
          <span>↑↓ Di chuyển · Enter Mở nhanh · Esc Đóng</span>
          <span className="font-semibold text-indigo-600 dark:text-indigo-400">ROAR ERP Command ⌘K</span>
        </div>
      </div>
    </div>
  );
};

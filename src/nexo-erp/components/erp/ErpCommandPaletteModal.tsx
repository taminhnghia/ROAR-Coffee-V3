import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckSquare,
  Command,
  FileScan,
  FileText,
  HardDriveUpload,
  Package,
  PlusCircle,
  QrCode,
  Search,
  ShoppingCart,
  Sparkles,
  Tv,
  Users,
  Video,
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
  onOpenQuickCreate?: () => void;
  onOpenMeetRoom?: (roomId: string) => void;
  onOpenDriveBackup?: () => void;
  onOpenCustomerFlowHub?: () => void;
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
  onOpenQuickCreate,
  onOpenMeetRoom,
  onOpenDriveBackup,
  onOpenCustomerFlowHub,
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
      icon: 'action' | 'module' | 'product' | 'role' | 'order' | 'approval' | 'minutes' | 'task';
      run: () => void;
    }> = [];

    const pendingApprovalsCount = (state?.approvals || []).filter(
      (a) => a.status === 'pending_l1' || a.status === 'pending_l2' || a.status === 'pending_l3'
    ).length;

    const quickActions = [
      ...(onOpenQuickCreate
        ? [
            {
              id: 'act_quick_create',
              title: 'Tạo nhanh Đơn sỉ / Phiếu mới theo phân hệ hiện tại',
              subtitle: 'Mở form tạo nhanh chứng từ ngay lập tức không cần chuyển trang',
              run: () => onOpenQuickCreate(),
            },
          ]
        : []),
      {
        id: 'act_meet_morning',
        title: 'Vào Họp Giao ban Sáng (ROAR Meet Video)',
        subtitle: 'Tham gia ngay phòng họp trực tuyến, chat nội bộ & phụ đề tiếng Việt',
        run: () => {
          if (onOpenMeetRoom) {
            onOpenMeetRoom('roar_general');
          } else {
            onNavigateModule('discuss');
          }
        },
      },
      {
        id: 'act_discuss_schedule',
        title: 'Mở Thảo luận, Lịch họp & Biên bản cuộc họp',
        subtitle: 'Xem kênh chat, lịch hẹn sắp tới và kho lưu trữ biên bản họp',
        run: () => onNavigateModule('discuss'),
      },
      {
        id: 'act_approvals_hub',
        title:
          pendingApprovalsCount > 0
            ? `Trung tâm Phê duyệt (${pendingApprovalsCount} phiếu đang chờ)`
            : 'Mở Trung tâm Phê duyệt đa cấp',
        subtitle: 'Duyệt nhanh đề xuất chi phí, mua hàng, hợp đồng & tăng lương',
        run: () => onNavigateModule('approvals'),
      },
      ...(onOpenDriveBackup
        ? [
            {
              id: 'act_drive_backup',
              title: 'Sao lưu dữ liệu ERP lên Google Drive',
              subtitle: 'Xuất bản snapshot an toàn JSON lên Drive quản trị',
              run: () => onOpenDriveBackup(),
            },
          ]
        : []),
      ...(onOpenCustomerFlowHub
        ? [
            {
              id: 'act_customer_flows',
              title: 'Trung tâm Web ↔ ERP & CSKH 360° (Tồn kho · Báo giá · RMA · VietQR)',
              subtitle: 'Đồng bộ tồn kho 2 chiều, báo giá VietQR, đổi trả RMA, định kỳ, GHN/GHTK & đối soát QR',
              run: () => onOpenCustomerFlowHub(),
            },
          ]
        : []),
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
        list.push({ ...act, group: 'Tác vụ 1 chạm & Điều hành', icon: 'action' });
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
      let orderHits = 0;
      for (const order of (state?.salesOrders || []).slice(0, 120)) {
        if (
          order.code.toLowerCase().includes(q) ||
          order.customerName.toLowerCase().includes(q) ||
          (order.customerPhone || '').toLowerCase().includes(q)
        ) {
          list.push({
            id: `so_${order.id}`,
            group: 'Đơn hàng Sỉ & B2B',
            title: `${order.code} — ${order.customerName}`,
            subtitle: `${Math.round(order.totalVnd || 0).toLocaleString('vi-VN')} đ · TT: ${order.status} · Kho: ${order.warehouseName}`,
            icon: 'order',
            run: () => onNavigateModule('sales_fmcg'),
          });
          if (++orderHits >= 5) break;
        }
      }

      let approvalHits = 0;
      for (const ap of (state?.approvals || []).slice(0, 120)) {
        if (
          ap.code.toLowerCase().includes(q) ||
          ap.title.toLowerCase().includes(q) ||
          ap.requesterName.toLowerCase().includes(q)
        ) {
          list.push({
            id: `ap_${ap.id}`,
            group: 'Phiếu duyệt',
            title: `${ap.code} — ${ap.title}`,
            subtitle: `${ap.requesterName} · ${Math.round(ap.amountVnd || 0).toLocaleString('vi-VN')} đ · ${ap.status}`,
            icon: 'approval',
            run: () => onNavigateModule('approvals'),
          });
          if (++approvalHits >= 5) break;
        }
      }

      let minuteHits = 0;
      for (const msg of (state?.discussMessages || []).slice(-120).reverse()) {
        const isMinute = (msg.referenceTag || '').toUpperCase().includes('BIEN-BAN-HOP');
        if (!isMinute) continue;
        if (
          msg.content.toLowerCase().includes(q) ||
          (msg.referenceTag || '').toLowerCase().includes(q) ||
          msg.senderName.toLowerCase().includes(q)
        ) {
          const firstLine = msg.content.split('\n')[0]?.slice(0, 88) || 'Biên bản cuộc họp';
          list.push({
            id: `min_${msg.id}`,
            group: 'Biên bản cuộc họp',
            title: `${msg.referenceTag || 'BIÊN BẢN'} — ${firstLine}`,
            subtitle: `${msg.senderName} · ${new Date(msg.createdAt).toLocaleDateString('vi-VN')}`,
            icon: 'minutes',
            run: () => onNavigateModule('discuss'),
          });
          if (++minuteHits >= 4) break;
        }
      }

      let taskHits = 0;
      for (const task of (state?.scheduledActivities || []).slice(0, 120)) {
        if (
          task.summary.toLowerCase().includes(q) ||
          task.assigneeName.toLowerCase().includes(q) ||
          task.recordCode.toLowerCase().includes(q)
        ) {
          list.push({
            id: `task_${task.id}`,
            group: 'Công việc sau họp & Lịch nhắc',
            title: task.summary,
            subtitle: `${task.assigneeName} · Hạn: ${task.dueDate} · ${task.status === 'done' ? 'Hoàn thành' : 'Đang mở'}`,
            icon: 'task',
            run: () => onNavigateModule(task.module || 'discuss'),
          });
          if (++taskHits >= 4) break;
        }
      }

      let prodHits = 0;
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
          if (++prodHits >= 6) break;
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

    return list.slice(0, 34);
  }, [
    query,
    modules,
    state,
    onNavigateModule,
    onOpenExecutivePro,
    onOpenTvWarRoom,
    onSwitchRole,
    onOpenQuickCreate,
    onOpenMeetRoom,
    onOpenDriveBackup,
    onOpenCustomerFlowHub,
  ]);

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
            placeholder="Tìm phân hệ, đơn sỉ SO, phiếu duyệt, biên bản họp, công việc, SKU..."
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
                        ) : item.id === 'act_meet_morning' ? (
                          <Video className="h-4 w-4 shrink-0 opacity-85" />
                        ) : item.id === 'act_quick_create' ? (
                          <PlusCircle className="h-4 w-4 shrink-0 opacity-85" />
                        ) : item.id === 'act_drive_backup' ? (
                          <HardDriveUpload className="h-4 w-4 shrink-0 opacity-85" />
                        ) : item.id === 'act_approvals_hub' ? (
                          <CheckSquare className="h-4 w-4 shrink-0 opacity-85" />
                        ) : item.id === 'act_customer_flows' ? (
                          <QrCode className="h-4 w-4 shrink-0 opacity-85" />
                        ) : (
                          <Sparkles className="h-4 w-4 shrink-0 opacity-85" />
                        ))}
                      {item.icon === 'module' && <Command className="h-4 w-4 shrink-0 opacity-75" />}
                      {item.icon === 'product' && <Package className="h-4 w-4 shrink-0 opacity-75" />}
                      {item.icon === 'role' && <Users className="h-4 w-4 shrink-0 opacity-75" />}
                      {item.icon === 'order' && <ShoppingCart className="h-4 w-4 shrink-0 opacity-75" />}
                      {item.icon === 'approval' && <CheckSquare className="h-4 w-4 shrink-0 opacity-75" />}
                      {item.icon === 'minutes' && <FileText className="h-4 w-4 shrink-0 opacity-75" />}
                      {item.icon === 'task' && <CalendarClock className="h-4 w-4 shrink-0 opacity-75" />}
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

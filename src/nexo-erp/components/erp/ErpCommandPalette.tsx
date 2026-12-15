import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Command, FileText, Plus, Search, X } from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import { ERP_QUICK_CREATE_LABEL } from './ErpQuickCreateModal';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpModuleEntry {
  id: ErpSubModuleId;
  label: string;
  subtitle: string;
  groupLabel: string;
}

interface ErpCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  modules: ErpModuleEntry[];
  state: ErpSuiteState | null;
  onSelectModule: (sub: ErpSubModuleId) => void;
  onOpenQuickCreate: (sub: ErpSubModuleId) => void;
  onOpenRecordDetail: (sub: ErpSubModuleId, target: ErpDetailTarget) => void;
}

interface CommandItem {
  key: string;
  section: 'Tạo mới nhanh' | 'Chuyển phân hệ ERP' | 'Chứng từ trực tiếp';
  title: string;
  meta: string;
  kind: 'create' | 'module' | 'record';
  action: () => void;
}

export const ErpCommandPalette: React.FC<ErpCommandPaletteProps> = ({
  open,
  onClose,
  modules,
  state,
  onSelectModule,
  onOpenQuickCreate,
  onOpenRecordDetail,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIdx(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: CommandItem[] = [];

    // 1. Direct records matching search
    if (state) {
      for (const a of state.approvals || []) {
        if (!q || a.code.toLowerCase().includes(q) || a.title.toLowerCase().includes(q) || a.department.toLowerCase().includes(q)) {
          list.push({
            key: `rec-apr-${a.id}`,
            section: 'Chứng từ trực tiếp',
            title: `${a.code} — ${a.title}`,
            meta: `Phê duyệt · ${a.department}`,
            kind: 'record',
            action: () => onOpenRecordDetail('approvals', { type: 'approval', id: a.id }),
          });
        }
      }
      for (const d of state.esignDocs || []) {
        if (!q || d.code.toLowerCase().includes(q) || d.title.toLowerCase().includes(q) || d.counterpartyName.toLowerCase().includes(q)) {
          list.push({
            key: `rec-esg-${d.id}`,
            section: 'Chứng từ trực tiếp',
            title: `${d.code} — ${d.title}`,
            meta: `Ký điện tử · ${d.counterpartyName}`,
            kind: 'record',
            action: () => onOpenRecordDetail('esign', { type: 'esign', id: d.id }),
          });
        }
      }
      for (const mo of state.manufacturingOrders || []) {
        if (!q || mo.code.toLowerCase().includes(q) || mo.productName.toLowerCase().includes(q)) {
          list.push({
            key: `rec-mo-${mo.id}`,
            section: 'Chứng từ trực tiếp',
            title: `${mo.code} — ${mo.productName}`,
            meta: `Sản xuất MRP · ${mo.assignee}`,
            kind: 'record',
            action: () => onOpenRecordDetail('mrp_qc', { type: 'mo', id: mo.id }),
          });
        }
      }
      for (const r of state.rfqs || []) {
        if (!q || r.code.toLowerCase().includes(q) || r.itemName.toLowerCase().includes(q)) {
          list.push({
            key: `rec-rfq-${r.id}`,
            section: 'Chứng từ trực tiếp',
            title: `${r.code} — ${r.itemName}`,
            meta: `Mua hàng RFQ · ${r.quotes.length} báo giá`,
            kind: 'record',
            action: () => onOpenRecordDetail('procurement_rfq', { type: 'rfq', id: r.id }),
          });
        }
      }
      for (const mr of state.maintenanceRequests || []) {
        if (!q || mr.code.toLowerCase().includes(q) || mr.equipmentName.toLowerCase().includes(q)) {
          list.push({
            key: `rec-mr-${mr.id}`,
            section: 'Chứng từ trực tiếp',
            title: `${mr.code} — ${mr.equipmentName}`,
            meta: `Bảo dưỡng · ${mr.issueSummary.slice(0, 40)}`,
            kind: 'record',
            action: () => onOpenRecordDetail('maintenance', { type: 'maintenance', id: mr.id }),
          });
        }
      }
    }

    // 2. Quick Create Actions
    for (const m of modules) {
      const createLabel = ERP_QUICK_CREATE_LABEL[m.id];
      if (
        !q ||
        createLabel.toLowerCase().includes(q) ||
        m.label.toLowerCase().includes(q) ||
        'tạo mới'.includes(q)
      ) {
        list.push({
          key: `create-${m.id}`,
          section: 'Tạo mới nhanh',
          title: createLabel,
          meta: `Phân hệ ${m.label}`,
          kind: 'create',
          action: () => onOpenQuickCreate(m.id),
        });
      }
    }

    // 3. Switch ERP Modules
    for (const m of modules) {
      if (
        !q ||
        m.label.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        m.groupLabel.toLowerCase().includes(q)
      ) {
        list.push({
          key: `mod-${m.id}`,
          section: 'Chuyển phân hệ ERP',
          title: m.label,
          meta: m.groupLabel,
          kind: 'module',
          action: () => onSelectModule(m.id),
        });
      }
    }

    // Prioritize records when typing a query, otherwise show compact curated list
    if (!q) {
      return [
        ...list.filter((i) => i.kind === 'create').slice(0, 5),
        ...list.filter((i) => i.kind === 'record').slice(0, 5),
        ...list.filter((i) => i.kind === 'module').slice(0, 8),
      ];
    }
    return list.slice(0, 18);
  }, [modules, onOpenQuickCreate, onOpenRecordDetail, onSelectModule, query, state]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((i) => (items.length > 0 ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((i) => (items.length > 0 ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[selectedIdx]) {
        e.preventDefault();
        items[selectedIdx].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [items, onClose, open, selectedIdx]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 backdrop-blur-[1px] pt-14 px-3 sm:pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nhanh chứng từ (PD-, KY-, LSX-, RFQ-), phân hệ hoặc lệnh tạo mới..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng lệnh nhanh"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Không tìm thấy kết quả phù hợp với "{query}".
            </div>
          ) : (
            items.map((item, idx) => {
              const isSelected = idx === selectedIdx;
              const prevSection = idx > 0 ? items[idx - 1].section : null;
              const showHeader = prevSection !== item.section;
              return (
                <React.Fragment key={item.key}>
                  {showHeader && (
                    <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                      {item.section}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => {
                      item.action();
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.kind === 'create' ? (
                        <Plus className="h-3.5 w-3.5 shrink-0 opacity-85" />
                      ) : item.kind === 'record' ? (
                        <FileText className="h-3.5 w-3.5 shrink-0 opacity-85" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-75" />
                      )}
                      <span className="truncate font-medium">{item.title}</span>
                    </div>
                    <span
                      className={`shrink-0 text-[11px] ${
                        isSelected ? 'opacity-80' : 'text-slate-400'
                      }`}
                    >
                      {item.meta}
                    </span>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" />
            Dùng phím ↑ ↓ để chọn · Enter để mở ngay
          </span>
          <span>Esc để đóng</span>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, Loader2, Search, UserCheck, UserPlus, Users, X } from 'lucide-react';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

export interface PartnerDirectoryOption {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  code?: string;
  address?: string;
  companyName?: string;
  tier?: string;
  channel?: 'distributor_gt' | 'supermarket_mt' | 'retail_store' | 'fnb_b2b';
  source: 'erp_customer' | 'erp_vendor' | 'loyalty' | 'web_member' | 'b2b_member' | 'web_customer' | 'b2b_lead';
}

interface RemoteDirectoryResponse extends Record<string, unknown> {
  ok?: boolean;
  members?: Array<PartnerDirectoryOption>;
  webCustomers?: Array<PartnerDirectoryOption>;
  b2bLeads?: Array<PartnerDirectoryOption>;
}

interface ErpPartnerDirectoryPickerProps {
  mode: 'sales' | 'purchase';
  value: string;
  onChangeName: (name: string) => void;
  onSelectPartner: (partner: PartnerDirectoryOption) => void;
  localOptions: PartnerDirectoryOption[];
  placeholder?: string;
}

const SOURCE_META: Record<
  PartnerDirectoryOption['source'],
  { label: string; badgeClass: string }
> = {
  web_member: {
    label: 'Thành viên Web',
    badgeClass: 'bg-[#00552B]/10 text-[#00552B] dark:bg-[#00552B]/30 dark:text-[#C6A667]',
  },
  b2b_member: {
    label: 'Thành viên B2B',
    badgeClass: 'bg-[#C6A667]/20 text-[#7A5E21] dark:bg-[#C6A667]/20 dark:text-[#F3D79B]',
  },
  web_customer: {
    label: 'Khách đặt Web',
    badgeClass: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  },
  b2b_lead: {
    label: 'Đối tác B2B',
    badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  },
  loyalty: {
    label: 'Thành viên Loyalty',
    badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  erp_customer: {
    label: 'Khách hàng ERP',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  erp_vendor: {
    label: 'NCC Hợp đồng',
    badgeClass: 'bg-[#003D25]/12 text-[#003D25] dark:bg-[#C6A667]/20 dark:text-[#C6A667]',
  },
};

export const ErpPartnerDirectoryPicker: React.FC<ErpPartnerDirectoryPickerProps> = ({
  mode,
  value,
  onChangeName,
  onSelectPartner,
  localOptions,
  placeholder,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'members' | 'customers' | 'vendors'>('all');
  const [remoteOptions, setRemoteOptions] = useState<PartnerDirectoryOption[]>([]);
  const [loadedRemote, setLoadedRemote] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickPhone, setQuickPhone] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickNotice, setQuickNotice] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const handleQuickSavePartner = async () => {
    const cleanName = (query.trim() || value.trim()).trim();
    if (cleanName.length < 2 || quickSaving) return;
    setQuickSaving(true);
    setQuickNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/partner-directory/quick-add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          phone: quickPhone.trim(),
          type: mode === 'purchase' ? 'vendor' : 'customer',
        }),
      });
      const { data, errorText } = await safeReadApiJson<{
        ok?: boolean;
        partner?: PartnerDirectoryOption;
        error?: string;
      }>(res);
      if (errorText || !res.ok || !data?.ok || !data.partner) {
        setQuickNotice(errorText || data?.error || 'Không thể lưu vào danh bạ.');
      } else {
        setRemoteOptions((prev) => [data.partner!, ...prev]);
        onSelectPartner(data.partner);
        setQuickPhone('');
        setQuickAddOpen(false);
        setQuickNotice(`Đã lưu "${data.partner.name}" vào danh bạ ERP.`);
        window.setTimeout(() => setOpen(false), 600);
      }
    } catch {
      setQuickNotice('Lỗi kết nối khi lưu vào danh bạ.');
    } finally {
      setQuickSaving(false);
    }
  };

  useEffect(() => {
    let active = true;
    memberAuthFetch('/api/erp/partner-directory')
      .then((res) => safeReadApiJson<RemoteDirectoryResponse>(res))
      .then(({ data }) => {
        if (!active || !data?.ok) return;
        const merged: PartnerDirectoryOption[] = [
          ...(data.members || []),
          ...(data.b2bLeads || []),
          ...(data.webCustomers || []),
        ];
        setRemoteOptions(merged);
        setLoadedRemote(true);
      })
      .catch(() => {
        if (active) setLoadedRemote(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const allOptions = useMemo(() => {
    const map = new Map<string, PartnerDirectoryOption>();
    const push = (opt: PartnerDirectoryOption) => {
      const cleanName = String(opt.name || '').trim();
      if (!cleanName) return;
      const key = `${cleanName.toLowerCase()}__${(opt.phone || '').replace(/\s+/g, '')}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { ...opt, name: cleanName });
      } else {
        map.set(key, {
          ...existing,
          phone: existing.phone || opt.phone,
          email: existing.email || opt.email,
          code: existing.code || opt.code,
          address: existing.address || opt.address,
          companyName: existing.companyName || opt.companyName,
          tier: existing.tier || opt.tier,
        });
      }
    };

    if (mode === 'purchase') {
      localOptions.forEach(push);
      remoteOptions.forEach(push);
    } else {
      localOptions.forEach(push);
      remoteOptions.forEach(push);
    }
    return Array.from(map.values());
  }, [localOptions, remoteOptions, mode]);

  const counts = useMemo(() => {
    const members = allOptions.filter(
      (o) => o.source === 'web_member' || o.source === 'b2b_member' || o.source === 'loyalty'
    ).length;
    const vendors = allOptions.filter((o) => o.source === 'erp_vendor').length;
    const customers = allOptions.filter(
      (o) => o.source === 'erp_customer' || o.source === 'web_customer' || o.source === 'b2b_lead'
    ).length;
    return { all: allOptions.length, members, customers, vendors };
  }, [allOptions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allOptions.filter((o) => {
      if (tab === 'members' && !['web_member', 'b2b_member', 'loyalty'].includes(o.source)) return false;
      if (tab === 'vendors' && o.source !== 'erp_vendor') return false;
      if (tab === 'customers' && !['erp_customer', 'web_customer', 'b2b_lead'].includes(o.source)) return false;
      if (!q) return true;
      const hay = `${o.name} ${o.phone || ''} ${o.email || ''} ${o.code || ''} ${o.companyName || ''} ${o.address || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allOptions, tab, query]);

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={value}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              onChangeName(e.target.value);
              setQuery(e.target.value);
              if (!open) setOpen(true);
            }}
            placeholder={
              placeholder ||
              (mode === 'purchase'
                ? 'Chọn NCC, Khách hàng, Thành viên hoặc nhập mới...'
                : 'Chọn từ danh sách Khách hàng & Thành viên hoặc nhập mới...')
            }
            className="w-full h-9 rounded-lg border border-slate-200 bg-white pl-2.5 pr-16 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#00552B] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChangeName('');
                  setQuery('');
                }}
                title="Xóa tên đang nhập"
                className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setOpen((v) => !v);
              }}
              title="Mở danh bạ Khách hàng & Thành viên"
              className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md bg-[#00552B]/10 text-[#00552B] hover:bg-[#00552B]/20 dark:bg-[#C6A667]/15 dark:text-[#C6A667] text-[10px] font-semibold cursor-pointer"
            >
              <Users className="w-3 h-3" />
              <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 rounded-xl border border-[#00552B]/25 bg-white shadow-xl dark:border-[#C6A667]/30 dark:bg-[#111A16] overflow-hidden">
          {/* Search + Filter Tabs */}
          <div className="p-2 border-b border-slate-200/80 dark:border-slate-800 space-y-1.5 bg-[#F8F5EF]/70 dark:bg-[#0D1511]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo tên, SĐT, email, mã thành viên..."
                className="w-full h-8 rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs focus:outline-none focus:border-[#00552B] dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setTab('all')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                  tab === 'all'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-white text-slate-600 border border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
                }`}
              >
                Tất cả ({counts.all})
              </button>
              {mode === 'purchase' && (
                <button
                  type="button"
                  onClick={() => setTab('vendors')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                    tab === 'vendors'
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white text-slate-600 border border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
                  }`}
                >
                  Nhà cung cấp ({counts.vendors})
                </button>
              )}
              <button
                type="button"
                onClick={() => setTab('customers')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                  tab === 'customers'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-white text-slate-600 border border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
                }`}
              >
                Khách hàng ({counts.customers})
              </button>
              <button
                type="button"
                onClick={() => setTab('members')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                  tab === 'members'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-white text-slate-600 border border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
                }`}
              >
                Thành viên ({counts.members})
              </button>
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-slate-500">
                {loadedRemote
                  ? 'Không tìm thấy trong danh bạ — bạn có thể giữ nguyên tên vừa gõ để tạo mới.'
                  : 'Đang tải danh sách khách hàng & thành viên...'}
              </div>
            ) : (
              filtered.slice(0, 60).map((opt) => {
                const meta = SOURCE_META[opt.source];
                const isSelected = value.trim().toLowerCase() === opt.name.trim().toLowerCase();
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSelectPartner(opt);
                      setQuery('');
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-[#F8F5EF] dark:hover:bg-white/5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#00552B]/6 dark:bg-[#00552B]/20' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {opt.source === 'erp_vendor' ? (
                          <Building2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        ) : (
                          <UserCheck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {opt.name}
                        </span>
                        {opt.tier && (
                          <span className="text-[10px] font-mono text-[#7A5E21] dark:text-[#C6A667] shrink-0">
                            · {opt.tier}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                        {opt.phone && <span className="font-mono-num">{opt.phone}</span>}
                        {opt.code && <span className="font-mono-num">Mã: {opt.code}</span>}
                        {opt.companyName && opt.companyName !== opt.name && (
                          <span className="truncate max-w-[160px]">{opt.companyName}</span>
                        )}
                        {opt.email && <span className="truncate max-w-[160px]">{opt.email}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* 1-Click Quick Save to ERP Directory Footer */}
          <div className="p-2 border-t border-slate-200/80 dark:border-slate-800 bg-[#F8F5EF]/80 dark:bg-[#0D1511] space-y-1.5">
            {quickAddOpen ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  placeholder="SĐT (tùy chọn)"
                  className="h-7 flex-1 min-w-[110px] rounded-md border border-slate-200 bg-white px-2 text-[11px] focus:outline-none focus:border-[#00552B] dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={quickSaving || (query.trim() || value.trim()).length < 2}
                  onClick={handleQuickSavePartner}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-[#00552B] hover:bg-[#003D25] px-2.5 text-[11px] font-semibold text-white disabled:opacity-45 cursor-pointer"
                >
                  {quickSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3" />}
                  <span>Lưu "{(query.trim() || value.trim()).slice(0, 18) || '...'}"</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuickAddOpen(false)}
                  className="text-[10px] text-slate-500 hover:text-slate-800 px-1 cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-500 truncate">
                  {quickNotice || 'Chưa có trong danh sách?'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setQuickNotice(null);
                    setQuickAddOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#00552B]/10 hover:bg-[#00552B]/20 text-[#00552B] dark:bg-[#C6A667]/15 dark:text-[#C6A667] text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>+ Lưu vào danh bạ</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

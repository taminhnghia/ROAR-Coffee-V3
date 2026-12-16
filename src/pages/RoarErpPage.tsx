import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Database,
  Grid2x2,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  Sun,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { ErpModulesConfig, ErpSubModuleId } from '../nexo-erp/types/erpTypes';
import type { PosChainProState } from '../nexo-erp/types/posChainPro';
import {
  clearMemberSession,
  memberAuthFetch,
  setMemberSession,
} from '../nexo-erp/utils/memberAuth';
import { erpResilientFetch } from '../nexo-erp/utils/erpResilientFetch';
import { subscribeErpRealtime } from '../nexo-erp/utils/erpRealtimeClient';
import {
  getActiveDemoRoleId,
  setActiveDemoRoleId,
  subscribeDemoRoleChange,
} from '../nexo-erp/utils/erpRbacContext';
import {
  decodePortalPayload,
  type ErpPortalDocumentPayload,
} from '../nexo-erp/utils/erpPortalShare';
import {
  COMPANY_DEMO_ACCOUNTS,
  COMPANY_DEPARTMENTS,
  DEMO_DEFAULT_PASSWORD_DISPLAY,
  findCompanyAccountByRoleId,
  type CompanyDepartmentId,
} from '../nexo-erp/data/erpCompanyOrgMatrix';
import { ERP_OPEN_ROLE_HOME_EVENT } from '../nexo-erp/data/erpRoleDashboardConfig';
import type { ErpLauncherTarget } from '../nexo-erp/components/ErpAppLauncherModal';
import type { WorkspaceNavTarget } from '../nexo-erp/components/erp/erpInterlinkConfig';
import { ErpPrintPreviewModal } from '../nexo-erp/components/erp/ErpPrintPreviewModal';
import { ErpExternalPortalView } from '../nexo-erp/components/erp/ErpExternalPortalView';

import { lazyNamedWithRetry } from '../lib/lazyWithRetry';

const ErpSuiteWorkspaceView = lazyNamedWithRetry(
  () => import('../nexo-erp/components/ErpSuiteWorkspaceView'),
  'ErpSuiteWorkspaceView'
);

const ErpAppLauncherModal = lazyNamedWithRetry(
  () => import('../nexo-erp/components/ErpAppLauncherModal'),
  'ErpAppLauncherModal'
);

const PosFnbChainProPanel = lazyNamedWithRetry(
  () => import('../nexo-erp/components/PosFnbChainProPanel'),
  'PosFnbChainProPanel'
);

interface ErpSessionUser {
  sub: string;
  userId: string;
  username: string;
  role: 'manager' | 'staff';
  fullName: string;
  email: string;
  isSuperAdmin: boolean;
  activeRoleId?: string;
}

interface RoarBridgeSummary {
  roarStorefront: {
    totalProducts: number;
    activeProducts: number;
    lowStockProducts: number;
    totalOrders: number;
    paidOrders: number;
    totalRevenueVnd: number;
    totalUsers: number;
    b2bPartners: number;
    b2bInquiries: number;
  };
  erpSuite: {
    catalogItems: number;
    stockLots: number;
    salesOrders: number;
    warehouses: number;
    employees: number;
    cashVaults: number;
    boms: number;
    manufacturingOrders: number;
  };
}

const DEFAULT_MODULES_CONFIG: ErpModulesConfig = {
  preset: 'all',
  disabledModules: [],
  updatedAt: new Date().toISOString(),
};

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const fmtApprovalLimit = (vnd: number) => {
  if (!vnd || vnd <= 0) return 'Đề xuất';
  if (vnd >= 1_000_000_000) return `${(vnd / 1_000_000_000).toFixed(1)} tỷ đ`;
  return `${Math.round(vnd / 1_000_000).toLocaleString('vi-VN')} tr đ`;
};

export function RoarErpPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user: roarUser } = useStore();

  const [checkingSession, setCheckingSession] = useState(true);
  const [erpUser, setErpUser] = useState<ErpSessionUser | null>(null);
  const [activeRoleId, setLocalActiveRoleId] = useState<string>(() => {
    const saved = getActiveDemoRoleId();
    return saved && findCompanyAccountByRoleId(saved) ? saved : 'ceo';
  });

  const [loginIdentifier, setLoginIdentifier] = useState('admin@roarcoffee.vn');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [deptFilter, setDeptFilter] = useState<'all' | CompanyDepartmentId>('all');
  const [accountSearch, setAccountSearch] = useState('');

  const [activeSurface, setActiveSurface] = useState<'erp' | 'accounts' | 'pos'>('erp');
  const [activeSubModule, setActiveSubModule] = useState<ErpSubModuleId>('enterprise_suite');
  const [defaultRoleHomeOpen, setDefaultRoleHomeOpen] = useState<boolean>(true);
  const [modulesConfig, setModulesConfig] = useState<ErpModulesConfig>(DEFAULT_MODULES_CONFIG);
  const [launcherOpen, setLauncherOpen] = useState(false);

  const [bridgeOpen, setBridgeOpen] = useState(false);
  const [bridgeSummary, setBridgeSummary] = useState<RoarBridgeSummary | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [erpReloadKey, setErpReloadKey] = useState(0);

  const [posState, setPosState] = useState<PosChainProState | null>(null);
  const [posLoading, setPosLoading] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    return subscribeDemoRoleChange(() => {
      const next = getActiveDemoRoleId();
      if (next && findCompanyAccountByRoleId(next)) {
        setLocalActiveRoleId(next);
      } else {
        setLocalActiveRoleId('ceo');
      }
    });
  }, []);

  const activeAccountSpec = useMemo(
    () => findCompanyAccountByRoleId(activeRoleId) || COMPANY_DEMO_ACCOUNTS[0],
    [activeRoleId]
  );

  const filteredCompanyAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    return COMPANY_DEMO_ACCOUNTS.filter((acc) => {
      if (deptFilter !== 'all' && acc.departmentId !== deptFilter) return false;
      if (!q) return true;
      return (
        acc.fullName.toLowerCase().includes(q) ||
        acc.titleVi.toLowerCase().includes(q) ||
        acc.titleEn.toLowerCase().includes(q) ||
        acc.employeeCode.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        acc.departmentName.toLowerCase().includes(q)
      );
    });
  }, [deptFilter, accountSearch]);

  const portalPayload = useMemo<ErpPortalDocumentPayload | null>(() => {
    try {
      const params = new URLSearchParams(location.search);
      const raw = params.get('erp_portal') || params.get('portal');
      return raw ? decodePortalPayload(raw) : null;
    } catch {
      return null;
    }
  }, [location.search]);

  const toggleDarkMode = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next);
        try {
          localStorage.setItem('roar_theme', next ? 'dark' : 'light');
        } catch {
          // ignore storage errors
        }
      }
      return next;
    });
  }, []);

  const loadBridgeSummary = useCallback(async () => {
    try {
      const res = await memberAuthFetch('/api/erp/roar-bridge/summary');
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        roarStorefront?: RoarBridgeSummary['roarStorefront'];
        erpSuite?: RoarBridgeSummary['erpSuite'];
      };
      if (data.ok && data.roarStorefront && data.erpSuite) {
        setBridgeSummary({
          roarStorefront: data.roarStorefront,
          erpSuite: data.erpSuite,
        });
      }
    } catch {
      // ignore non-blocking bridge stats error
    }
  }, []);

  const loadModulesConfig = useCallback(async () => {
    try {
      const res = await memberAuthFetch('/api/erp/modules-config');
      if (!res.ok) return;
      const data = (await res.json()) as { config?: ErpModulesConfig };
      if (data.config) setModulesConfig(data.config);
    } catch {
      // fallback to default config
    }
  }, []);

  const loadPosState = useCallback(async () => {
    setPosLoading(true);
    try {
      const res = await memberAuthFetch('/api/pos-chain-pro/state');
      if (!res.ok) return;
      const data = (await res.json()) as { state?: PosChainProState };
      if (data.state) setPosState(data.state);
    } finally {
      setPosLoading(false);
    }
  }, []);

  const checkSession = useCallback(async () => {
    setCheckingSession(true);
    try {
      const res = await memberAuthFetch('/api/erp/auth/session');
      const data = (await res.json()) as {
        authenticated?: boolean;
        user?: ErpSessionUser | null;
      };
      if (data.authenticated && data.user) {
        setErpUser(data.user);
        const existingRole = getActiveDemoRoleId();
        const validExisting = existingRole && findCompanyAccountByRoleId(existingRole) ? existingRole : null;
        const resolvedRole =
          validExisting ||
          (data.user.activeRoleId && findCompanyAccountByRoleId(data.user.activeRoleId)
            ? data.user.activeRoleId
            : 'ceo');
        setActiveDemoRoleId(resolvedRole);
        setLocalActiveRoleId(resolvedRole);
      } else {
        setErpUser(null);
      }
    } catch {
      setErpUser(null);
    } finally {
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession, roarUser?.id]);

  useEffect(() => {
    if (!erpUser) return;
    loadModulesConfig();
    loadBridgeSummary();
    const unsubscribe = subscribeErpRealtime({
      onEvent: (ev) => {
        if (ev.type === 'order:web_to_erp' || ev.type === 'order:erp_to_web' || ev.type === 'bridge:synced') {
          void loadBridgeSummary();
        }
      },
    });
    return unsubscribe;
  }, [erpUser, loadModulesConfig, loadBridgeSummary]);

  useEffect(() => {
    if (erpUser && activeSurface === 'pos' && !posState) {
      loadPosState();
    }
  }, [erpUser, activeSurface, posState, loadPosState]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await erpResilientFetch('/api/erp/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: loginIdentifier.trim(),
          password: loginPassword,
        }),
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        setLoginError('Máy chủ ROAR ERP đang khởi động lại, vui lòng thử lại sau vài giây.');
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        user?: ErpSessionUser;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token || !data.user) {
        setLoginError(data.error || 'Đăng nhập thất bại. Kiểm tra lại email và mật khẩu.');
        return;
      }
      const roleId =
        data.user.activeRoleId && findCompanyAccountByRoleId(data.user.activeRoleId)
          ? data.user.activeRoleId
          : 'ceo';
      setMemberSession(data.token, {
        id: data.user.userId,
        username: data.user.username,
        fullName: data.user.fullName,
        email: data.user.email,
        phone: '',
        role: data.user.role,
        isSuperAdmin: data.user.isSuperAdmin,
        squadCode: 'ROAR-HQ',
        language: 'vi',
        theme: isDark ? 'dark' : 'light',
        voiceReminderEnabled: false,
      });
      setActiveDemoRoleId(roleId);
      setLocalActiveRoleId(roleId);
      setErpUser(data.user);
      setActiveSurface('erp');
      setDefaultRoleHomeOpen(true);
      setLoginPassword('');
    } catch {
      setLoginError('Không thể kết nối máy chủ ROAR ERP. Vui lòng thử lại sau vài giây.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleOpenAccountWorkspace = async (roleId: string) => {
    const validRole = findCompanyAccountByRoleId(roleId) ? roleId : 'ceo';
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await erpResilientFetch('/api/erp/auth/company-session', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId: validRole }),
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        setLoginError('Máy chủ ROAR ERP đang khởi động lại, vui lòng thử lại sau vài giây.');
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        user?: ErpSessionUser;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token || !data.user) {
        setLoginError(data.error || 'Không thể mở bàn làm việc cho tài khoản này.');
        return;
      }
      setMemberSession(data.token, {
        id: data.user.userId,
        username: data.user.username,
        fullName: data.user.fullName,
        email: data.user.email,
        phone: '',
        role: data.user.role,
        isSuperAdmin: data.user.isSuperAdmin,
        squadCode: 'ROAR-HQ',
        language: 'vi',
        theme: isDark ? 'dark' : 'light',
        voiceReminderEnabled: false,
      });
      setActiveDemoRoleId(validRole);
      setLocalActiveRoleId(validRole);
      setErpUser(data.user);
      setActiveSurface('erp');
      setDefaultRoleHomeOpen(true);
      setErpReloadKey((k) => k + 1);
      window.setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent(ERP_OPEN_ROLE_HOME_EVENT, { detail: { roleId: validRole } })
        );
      }, 60);
    } catch {
      setLoginError('Không thể khởi tạo phiên làm việc ERP.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSyncRoarToErp = async () => {
    setSyncBusy(true);
    setSyncNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/roar-bridge/sync', {
        method: 'POST',
      });
      const data = (await res.json()) as {
        ok?: boolean;
        report?: { productsSynced: number; lotsSynced: number; ordersSynced: number };
        summary?: RoarBridgeSummary;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setSyncNotice(data.error || 'Chỉ tài khoản cấp Quản lý (Manager/CEO) mới có quyền đồng bộ Storefront → ERP.');
        return;
      }
      if (data.summary) setBridgeSummary(data.summary);
      const r = data.report;
      setSyncNotice(
        `Đã đồng bộ ${r?.productsSynced ?? 0} sản phẩm, ${r?.lotsSynced ?? 0} lô kho mới và ${r?.ordersSynced ?? 0} đơn hàng từ ROAR Storefront vào ERP.`
      );
      setErpReloadKey((k) => k + 1);
    } catch {
      setSyncNotice('Lỗi kết nối khi đồng bộ ROAR Coffee → ERP.');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleLogoutErp = async () => {
    await clearMemberSession();
    setActiveDemoRoleId(null);
    setErpUser(null);
  };

  const handleLauncherSelect = (target: ErpLauncherTarget) => {
    setLauncherOpen(false);
    if (target.erpSubModule) {
      setActiveSurface('erp');
      setDefaultRoleHomeOpen(false);
      setActiveSubModule(target.erpSubModule);
      return;
    }
    switch (target.tab) {
      case 'pos':
        setActiveSurface('pos');
        break;
      case 'orders':
        setActiveSurface('erp');
        setDefaultRoleHomeOpen(false);
        setActiveSubModule('sales_fmcg');
        break;
      case 'inventory':
        setActiveSurface('erp');
        setDefaultRoleHomeOpen(false);
        setActiveSubModule('warehouse_wms');
        break;
      case 'reports':
        setActiveSurface('erp');
        setDefaultRoleHomeOpen(false);
        setActiveSubModule('enterprise_suite');
        break;
      case 'settings':
        setActiveSurface('erp');
        setDefaultRoleHomeOpen(false);
        setActiveSubModule('power_governance');
        break;
      case 'games':
        navigate('/play');
        break;
      case 'dashboard':
      default:
        setActiveSurface('erp');
        setDefaultRoleHomeOpen(true);
        window.dispatchEvent(new CustomEvent(ERP_OPEN_ROLE_HOME_EVENT));
        break;
    }
  };

  const handleNavigateWorkspaceTab = (tab: WorkspaceNavTarget) => {
    if (tab === 'pos') {
      setActiveSurface('pos');
      return;
    }
    if (tab === 'orders') {
      setActiveSurface('erp');
      setDefaultRoleHomeOpen(false);
      setActiveSubModule('sales_fmcg');
      return;
    }
    if (tab === 'inventory') {
      setActiveSurface('erp');
      setDefaultRoleHomeOpen(false);
      setActiveSubModule('warehouse_wms');
      return;
    }
    if (tab === 'reports') {
      setActiveSurface('erp');
      setDefaultRoleHomeOpen(false);
      setActiveSubModule('enterprise_suite');
      return;
    }
    if (tab === 'operations') {
      setActiveSurface('erp');
      setDefaultRoleHomeOpen(false);
      setActiveSubModule('store_ops');
      return;
    }
    if (tab === 'settings') {
      setActiveSurface('erp');
      setDefaultRoleHomeOpen(false);
      setActiveSubModule('power_governance');
      return;
    }
    setActiveSurface('erp');
    setDefaultRoleHomeOpen(true);
    window.dispatchEvent(new CustomEvent(ERP_OPEN_ROLE_HOME_EVENT));
  };

  const renderAccountsDirectory = (compactForLogin: boolean) => (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Bàn làm việc 34 Tài khoản Công ty ROAR COFFEE®
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Chọn bất kỳ tài khoản phòng ban nào để mở ngay Bàn làm việc riêng (KPI, phân hệ được cấp quyền, hạn mức duyệt &amp; sơ đồ tổ chức).
          </p>
        </div>
        <div className="relative shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={accountSearch}
            onChange={(e) => setAccountSearch(e.target.value)}
            placeholder="Tìm chức danh, mã NV, tên..."
            className="h-9 w-full sm:w-60 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00552B]"
          />
        </div>
      </div>

      {/* Department Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setDeptFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            deptFilter === 'all'
              ? 'bg-[#00552B] text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          Tất cả ({COMPANY_DEMO_ACCOUNTS.length})
        </button>
        {COMPANY_DEPARTMENTS.map((dept) => {
          const count = COMPANY_DEMO_ACCOUNTS.filter((a) => a.departmentId === dept.id).length;
          return (
            <button
              key={dept.id}
              type="button"
              onClick={() => setDeptFilter(dept.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                deptFilter === dept.id
                  ? 'bg-[#00552B] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {dept.shortName} ({count})
            </button>
          );
        })}
      </div>

      {/* 34-Account Cards Grid */}
      <div
        className={`grid grid-cols-1 ${
          compactForLogin ? 'sm:grid-cols-2 max-h-[460px] overflow-y-auto pr-1' : 'md:grid-cols-2 xl:grid-cols-3'
        } gap-3`}
      >
        {filteredCompanyAccounts.map((acc) => {
          const isCurrent = Boolean(erpUser) && activeAccountSpec.roleId === acc.roleId;
          const moduleSummary = (acc.allowedModules as string[]).includes('ALL')
            ? 'Toàn bộ phân hệ ERP'
            : `${acc.allowedModules.length} phân hệ chuyên môn`;

          return (
            <div
              key={acc.roleId}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                isCurrent
                  ? 'border-[#00552B] bg-[#00552B]/[0.04] dark:border-[#C6A667] dark:bg-[#C6A667]/[0.06]'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#00552B]/60 dark:hover:border-[#C6A667]/60'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667]">
                        {acc.employeeCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{acc.departmentName}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {acc.titleVi}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {acc.fullName} · <span className="font-mono text-[11px]">{acc.email}</span>
                    </p>
                  </div>
                  {isCurrent && (
                    <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap shrink-0">
                      Đang mở
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {acc.description}
                </p>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 pt-1 tabular-nums">
                  <span>{moduleSummary}</span>
                  <span aria-hidden="true">·</span>
                  <span>Duyệt: {fmtApprovalLimit(acc.approvalLimitVnd)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{acc.canViewCostAndMargin ? 'Xem giá vốn' : 'Ẩn giá vốn'}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400 truncate">
                  Báo cáo: {acc.reportsTo}
                </span>
                <button
                  type="button"
                  disabled={loginBusy}
                  onClick={() => handleOpenAccountWorkspace(acc.roleId)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-60 ${
                    isCurrent
                      ? 'bg-[#C6A667] text-[#1A1A1A] hover:bg-[#B49455]'
                      : 'bg-[#00552B] text-white hover:bg-[#003D25]'
                  }`}
                >
                  <span>{isCurrent ? 'Vào Bàn làm việc' : 'Mở Bàn làm việc'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (portalPayload) {
    return (
      <ErpExternalPortalView
        payload={portalPayload}
        onExitPreview={() => navigate('/erp', { replace: true })}
      />
    );
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0B120F] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-[#00552B] dark:text-[#C6A667]">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Đang kết nối hệ thống ROAR COFFEE® Enterprise ERP...</span>
        </div>
      </div>
    );
  }

  if (!erpUser) {
    return (
      <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0B120F] text-[#202020] dark:text-slate-100 flex flex-col">
        <header className="border-b border-[#202020]/10 dark:border-white/10 bg-white/95 dark:bg-[#111A16]/95 backdrop-blur px-6 py-4 flex items-center justify-between gap-6">
          <Link
            to="/"
            className="text-base font-bold tracking-tight text-[#00552B] dark:text-[#C6A667] whitespace-nowrap shrink-0"
          >
            ROAR COFFEE® ERP
          </Link>
          <div className="flex items-center gap-4 text-xs font-medium text-[#202020]/70 dark:text-slate-300">
            <Link to="/" className="hover:text-[#00552B] dark:hover:text-[#C6A667] whitespace-nowrap shrink-0">
              Cửa hàng Storefront
            </Link>
            <Link to="/admin" className="hover:text-[#00552B] dark:hover:text-[#C6A667] whitespace-nowrap shrink-0">
              Quản trị CMS
            </Link>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section className="lg:col-span-4 bg-white dark:bg-[#131E19] border border-[#202020]/10 dark:border-white/10 rounded-xl p-6 space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
                Hệ điều hành doanh nghiệp hợp nhất
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-[#202020] dark:text-white">
                Đăng nhập ROAR ERP
              </h1>
              <p className="text-sm text-[#202020]/70 dark:text-slate-400 leading-relaxed">
                Đăng nhập bằng tài khoản quản trị ROAR CMS hoặc chọn trực tiếp 1 trong 34 tài khoản phòng ban bên cạnh để mở bàn làm việc ngay.
              </p>
            </div>

            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#202020]/80 dark:text-slate-300">
                  Email hoặc tên đăng nhập
                </label>
                <input
                  type="text"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="admin@roarcoffee.vn"
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF]/60 dark:bg-[#0D1612] focus:outline-none focus:ring-2 focus:ring-[#00552B]/40"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#202020]/80 dark:text-slate-300">
                  Mật khẩu
                </label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Nhập mật khẩu tài khoản công ty"
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF]/60 dark:bg-[#0D1612] focus:outline-none focus:ring-2 focus:ring-[#00552B]/40"
                />
              </div>

              {loginError && (
                <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-lg px-3 py-2">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loginBusy}
                className="w-full py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loginBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                <span>Đăng nhập hệ thống ERP</span>
              </button>
            </form>

            <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 text-xs text-[#202020]/65 dark:text-slate-400 space-y-1">
              <p className="font-medium text-[#202020]/85 dark:text-slate-200">Tài khoản đồng bộ:</p>
              <p>ROAR Admin: <span className="font-mono">admin@roarcoffee.vn</span></p>
              <p>34 tài khoản phòng ban (mật khẩu mẫu): <span className="font-mono">{DEMO_DEFAULT_PASSWORD_DISPLAY}</span></p>
            </div>
          </section>

          <section className="lg:col-span-8 bg-white dark:bg-[#131E19] border border-[#202020]/10 dark:border-white/10 rounded-xl p-6">
            {renderAccountsDirectory(true)}
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Unified ROAR COFFEE Enterprise ERP Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-3 lg:px-5 h-11 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveSurface('erp');
              setDefaultRoleHomeOpen(true);
              window.dispatchEvent(
                new CustomEvent(ERP_OPEN_ROLE_HOME_EVENT, {
                  detail: { roleId: activeAccountSpec.roleId },
                })
              );
            }}
            className="flex items-center gap-2 text-base font-bold tracking-tight text-[#00552B] dark:text-[#C6A667] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span>ROAR COFFEE® ERP</span>
          </button>
        </div>

        <nav className="hidden lg:flex items-center gap-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setActiveSurface('erp');
              setDefaultRoleHomeOpen(true);
              window.dispatchEvent(
                new CustomEvent(ERP_OPEN_ROLE_HOME_EVENT, {
                  detail: { roleId: activeAccountSpec.roleId },
                })
              );
            }}
            className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
              activeSurface === 'erp'
                ? 'bg-[#00552B] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Bàn làm việc</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSurface('accounts')}
            className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
              activeSurface === 'accounts'
                ? 'bg-[#00552B] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>34 Tài khoản</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSurface('pos')}
            className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
              activeSurface === 'pos'
                ? 'bg-[#00552B] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            <span>POS F&amp;B</span>
          </button>
          <button
            type="button"
            onClick={() => setLauncherOpen(true)}
            className="px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Grid2x2 className="w-3.5 h-3.5" />
            <span>App Launcher</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setBridgeOpen((v) => !v);
              loadBridgeSummary();
            }}
            className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
              bridgeOpen
                ? 'bg-[#C6A667]/20 text-[#7A5E21] dark:text-[#C6A667]'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Đồng bộ ROAR</span>
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {/* Direct 34-Account Workspace Quick Switcher */}
          <div className="hidden sm:flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
            <select
              aria-label="Đổi bàn làm việc của 34 tài khoản công ty"
              value={activeAccountSpec.roleId}
              disabled={loginBusy}
              onChange={(e) => handleOpenAccountWorkspace(e.target.value)}
              className="h-8 max-w-[210px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#00552B]"
            >
              {COMPANY_DEMO_ACCOUNTS.map((acc) => (
                <option key={acc.roleId} value={acc.roleId}>
                  {acc.employeeCode} · {acc.titleVi}
                </option>
              ))}
            </select>
          </div>

          <Link
            to="/admin"
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Store className="w-3.5 h-3.5" />
            <span>CMS</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Web</span>
          </Link>
          <button
            type="button"
            onClick={toggleDarkMode}
            title="Đổi giao diện Sáng/Tối"
            className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleLogoutErp}
            title={`Đăng xuất (${erpUser.fullName})`}
            className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Quick Surface Strip */}
      <div className="lg:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={() => {
            setActiveSurface('erp');
            setDefaultRoleHomeOpen(true);
            window.dispatchEvent(
              new CustomEvent(ERP_OPEN_ROLE_HOME_EVENT, {
                detail: { roleId: activeAccountSpec.roleId },
              })
            );
          }}
          className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
            activeSurface === 'erp'
              ? 'bg-[#00552B] text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          Bàn làm việc
        </button>
        <button
          type="button"
          onClick={() => setActiveSurface('accounts')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
            activeSurface === 'accounts'
              ? 'bg-[#00552B] text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          34 Tài khoản
        </button>
        <button
          type="button"
          onClick={() => setActiveSurface('pos')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
            activeSurface === 'pos'
              ? 'bg-[#00552B] text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          POS F&amp;B
        </button>
        <button
          type="button"
          onClick={() => setLauncherOpen(true)}
          className="px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          App Launcher
        </button>
        <button
          type="button"
          onClick={() => {
            setBridgeOpen((v) => !v);
            loadBridgeSummary();
          }}
          className="px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          Đồng bộ ROAR
        </button>
      </div>

      {/* Collapsible Live ROAR Storefront <-> ERP Data Bridge Bar */}
      {bridgeOpen && (
        <section className="border-b border-slate-200 dark:border-slate-800 bg-[#F8F5EF] dark:bg-[#111A16] px-4 lg:px-6 py-4">
          <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                <Database className="w-3.5 h-3.5" />
                <span>Cầu nối dữ liệu trực tiếp ROAR Storefront (SQLite) ↔ ROAR Enterprise ERP</span>
              </div>
              {bridgeSummary ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>
                    Storefront: <strong className="text-slate-900 dark:text-white">{bridgeSummary.roarStorefront.totalProducts}</strong> sản phẩm
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Đơn Online: <strong className="text-slate-900 dark:text-white">{bridgeSummary.roarStorefront.totalOrders}</strong> ({fmtVnd(bridgeSummary.roarStorefront.totalRevenueVnd)})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    ERP Master: <strong className="text-slate-900 dark:text-white">{bridgeSummary.erpSuite.catalogItems}</strong> SKU · <strong className="text-slate-900 dark:text-white">{bridgeSummary.erpSuite.salesOrders}</strong> đơn bán SO · <strong className="text-slate-900 dark:text-white">{bridgeSummary.erpSuite.warehouses}</strong> kho
                  </span>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Đang tải thống kê đồng bộ giữa Storefront và ERP...</p>
              )}
              {syncNotice && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{syncNotice}</span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={syncBusy}
                onClick={handleSyncRoarToErp}
                className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                <span>{syncBusy ? 'Đang đồng bộ...' : 'Đồng bộ sản phẩm & đơn ROAR → ERP'}</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Main ERP / 34 Accounts / POS Surface */}
      <main className="flex-1 max-w-[1680px] w-full mx-auto px-2.5 sm:px-4 py-2">
        {activeSurface === 'accounts' ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            {renderAccountsDirectory(false)}
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="py-20 flex items-center justify-center gap-2.5 text-sm text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-[#00552B] dark:text-[#C6A667]" />
                <span>Đang tải phân hệ ROAR Enterprise ERP...</span>
              </div>
            }
          >
            {activeSurface === 'pos' ? (
              posLoading && !posState ? (
                <div className="py-20 flex items-center justify-center gap-2.5 text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-[#00552B]" />
                  <span>Đang tải dữ liệu POS Chuỗi F&amp;B...</span>
                </div>
              ) : posState ? (
                <PosFnbChainProPanel
                  lang="vi"
                  state={posState}
                  onStateChange={setPosState}
                  onRefresh={loadPosState}
                />
              ) : (
                <div className="py-16 text-center space-y-3">
                  <p className="text-sm text-slate-500">Không tải được dữ liệu POS Chuỗi F&amp;B.</p>
                  <button
                    type="button"
                    onClick={loadPosState}
                    className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              )
            ) : (
              <ErpSuiteWorkspaceView
                key={`${erpReloadKey}-${activeAccountSpec.roleId}`}
                activeSubModule={activeSubModule}
                onSelectSubModule={(sub) => {
                  setDefaultRoleHomeOpen(false);
                  setActiveSubModule(sub);
                }}
                modulesConfig={modulesConfig}
                onOpenAppLauncher={() => setLauncherOpen(true)}
                isManager={true}
                currentUserName={activeAccountSpec.fullName}
                onNavigateWorkspaceTab={handleNavigateWorkspaceTab}
                defaultRoleHomeOpen={defaultRoleHomeOpen}
              />
            )}
          </Suspense>
        )}
      </main>

      {/* Global ERP App Launcher & Print Preview Modals */}
      <Suspense fallback={null}>
        {launcherOpen && (
          <ErpAppLauncherModal
            open={launcherOpen}
            onClose={() => setLauncherOpen(false)}
            onSelectTarget={handleLauncherSelect}
            config={modulesConfig}
            onConfigUpdated={setModulesConfig}
            canConfigure={erpUser.role === 'manager' || erpUser.isSuperAdmin}
          />
        )}
      </Suspense>
      <ErpPrintPreviewModal />
    </div>
  );
}

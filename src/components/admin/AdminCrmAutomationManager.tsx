import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Cloud,
  CloudOff,
  Edit3,
  Gift,
  HeartHandshake,
  Link2,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { AdminSmartRestockRadar } from './AdminSmartRestockRadar';
import {
  CRM_TRIGGER_OPTIONS,
  getDefaultCrmRules,
  type CrmRuleRecord,
  type CrmRunRecord,
} from '../../lib/crmCatalog';
import {
  canSyncCrmToFirestore,
  deleteCrmRuleFromFirestore,
  loadCrmFromFirestore,
  logCrmRunToFirestore,
  syncAllRulesToFirestore,
  upsertCrmRuleToFirestore,
} from '../../lib/crmCloudService';
import { signInWithGoogleSmart, subscribeFirebaseAuth } from '../../lib/firebaseClient';

const EMPTY_NEW_RULE: Omit<CrmRuleRecord, 'id' | 'rule_key' | 'last_run_at' | 'total_sent'> = {
  name_vi: '',
  name_en: '',
  trigger_type: 'repurchase_reminder_21d',
  days_threshold: 21,
  voucher_code: 'ROARCARE10',
  bonus_points: 15,
  title_vi: '',
  title_en: '',
  message_vi: '',
  message_en: '',
  link_url: '/promotions',
  active: 1,
};

export const AdminCrmAutomationManager: React.FC = () => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast, user } = useStore();

  const [rules, setRules] = useState<CrmRuleRecord[]>([]);
  const [runs, setRuns] = useState<CrmRunRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState<number | 'all' | 'reset' | 'sync' | null>(null);
  const [editingRule, setEditingRule] = useState<CrmRuleRecord | null>(null);
  const [creatingModalOpen, setCreatingModalOpen] = useState(false);
  const [newRuleForm, setNewRuleForm] = useState({ ...EMPTY_NEW_RULE });
  const [savingRule, setSavingRule] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [cloudReady, setCloudReady] = useState<boolean>(() => canSyncCrmToFirestore());
  const [cloudSyncedAt, setCloudSyncedAt] = useState<string | null>(null);
  const [crmView, setCrmView] = useState<'workflows' | 'restock_radar'>('workflows');

  useEffect(() => {
    const unsub = subscribeFirebaseAuth(() => {
      setCloudReady(canSyncCrmToFirestore());
    });
    return unsub;
  }, []);

  const triggerLabelMap = useMemo(() => {
    const map = new Map<string, { vi: string; en: string }>();
    for (const opt of CRM_TRIGGER_OPTIONS) {
      map.set(opt.value, { vi: opt.labelVi, en: opt.labelEn });
    }
    return map;
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/crm/rules');
      let loadedRules: CrmRuleRecord[] = [];
      let loadedRuns: CrmRunRecord[] = [];
      if (res.ok) {
        const d = await res.json();
        loadedRules = Array.isArray(d.rules) ? d.rules : [];
        loadedRuns = Array.isArray(d.runs) ? d.runs : [];
        if (d.cloudSynced) {
          setCloudSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
        }
      }

      // If Firestore Admin session is active, ensure Cloud & Local stay mirrored for Vercel Production
      if (canSyncCrmToFirestore()) {
        setCloudReady(true);
        try {
          const cloud = await loadCrmFromFirestore();
          if (cloud.synced) {
            setCloudSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
            if (loadedRules.length === 0 && cloud.rules.length > 0) {
              loadedRules = cloud.rules;
            }
            if (loadedRuns.length === 0 && cloud.runs.length > 0) {
              loadedRuns = cloud.runs;
            }
          }
        } catch {
          // keep API result
        }
      }

      if (loadedRules.length === 0) {
        loadedRules = getDefaultCrmRules().map((r) => ({ ...r, eligibleCount: 0 }));
      }
      setRules(loadedRules);
      setRuns(loadedRuns);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConnectCloudAndSync = async () => {
    setRunningId('sync');
    try {
      if (!canSyncCrmToFirestore()) {
        const authRes = await signInWithGoogleSmart();
        if (authRes.error) {
          showToast(authRes.error);
          return;
        }
        if (authRes.redirected) return;
      }
      if (!canSyncCrmToFirestore()) {
        showToast(
          t(
            'Vui lòng đăng nhập tài khoản Google Admin (roarcoffee.vn@gmail.com hoặc taminhnghia.com@gmail.com) để đồng bộ Cloud Production.',
            'Please sign in with an authorized Google Admin account (roarcoffee.vn@gmail.com or taminhnghia.com@gmail.com) to sync to Cloud Production.'
          )
        );
        return;
      }
      setCloudReady(true);
      const count = await syncAllRulesToFirestore(rules.length > 0 ? rules : getDefaultCrmRules());
      setCloudSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
      showToast(
        t(
          `Đã đồng bộ ${count} kịch bản CSKH lên Cloud Firestore — luôn giữ nguyên khi deploy Production Vercel!`,
          `Synced ${count} CRM workflows to Cloud Firestore — persisted permanently across Vercel Production!`
        )
      );
      await loadData();
    } finally {
      setRunningId(null);
    }
  };

  const handleToggleActive = async (rule: CrmRuleRecord) => {
    const nextActive = !rule.active;
    const res = await apiFetch(`/api/admin/crm/rules/${rule.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: nextActive }),
    });
    if (res.ok) {
      if (canSyncCrmToFirestore()) {
        await upsertCrmRuleToFirestore({ ...rule, active: nextActive ? 1 : 0 });
        setCloudSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
      }
      showToast(
        rule.active
          ? t('Đã tạm dừng kịch bản CSKH', 'Paused CRM rule')
          : t('Đã bật kịch bản CSKH', 'Activated CRM rule')
      );
      await loadData();
    }
  };

  const handleRunRule = async (rule: CrmRuleRecord) => {
    setRunningId(rule.id);
    try {
      const res = await apiFetch(`/api/admin/crm/rules/${rule.id}/run`, { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        if (canSyncCrmToFirestore()) {
          const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
          await Promise.allSettled([
            upsertCrmRuleToFirestore({
              ...rule,
              last_run_at: nowStr,
              total_sent: Number(rule.total_sent || 0) + Number(d.sentCount || 0),
            }),
            logCrmRunToFirestore({
              rule_key: rule.rule_key,
              rule_name: rule.name_vi,
              matched_count: Number(d.matchedCount || 0),
              sent_count: Number(d.sentCount || 0),
              actor_email: user?.email || 'admin@roarcoffee.vn',
              summary_text:
                d.summaryText ||
                `Đã gửi chăm sóc cho ${Number(d.sentCount || 0)}/${Number(d.matchedCount || 0)} thành viên.`,
            }),
          ]);
          setCloudSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
        }
        showToast(
          d.summaryText ||
            t(`Đã gửi chăm sóc cho ${d.sentCount} khách hàng`, `Sent care alerts to ${d.sentCount} members`)
        );
        await loadData();
      }
    } finally {
      setRunningId(null);
    }
  };

  const handleRunAll = async () => {
    setRunningId('all');
    try {
      const res = await apiFetch('/api/admin/crm/run-all', { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(
          t(
            `Đã chạy ${d.rulesRun} kịch bản CSKH đang bật · Gửi thành công tới ${d.totalSent} lượt thành viên!`,
            `Executed ${d.rulesRun} active CRM workflows · Sent ${d.totalSent} care notifications!`
          )
        );
        await loadData();
        if (canSyncCrmToFirestore()) {
          const fresh = await apiFetch('/api/admin/crm/rules');
          if (fresh.ok) {
            const fd = await fresh.json();
            if (Array.isArray(fd.rules)) {
              await syncAllRulesToFirestore(fd.rules);
              setCloudSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
            }
          }
        }
      }
    } finally {
      setRunningId(null);
    }
  };

  const handleResetDefaults = async () => {
    setRunningId('reset');
    try {
      const res = await apiFetch('/api/admin/crm/reset-defaults', { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        const nextRules: CrmRuleRecord[] = Array.isArray(d.rules) ? d.rules : getDefaultCrmRules();
        if (canSyncCrmToFirestore()) {
          await syncAllRulesToFirestore(nextRules);
          setCloudSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
        }
        showToast(
          t(
            'Đã tạo lại đầy đủ 8 kịch bản CSKH Tự động chuẩn ROAR & lưu bền vững cho Production!',
            'Restored all 8 default ROAR CRM workflows & persisted for Production!'
          )
        );
        await loadData();
      }
    } finally {
      setRunningId(null);
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRule(true);
    try {
      const res = await apiFetch('/api/admin/crm/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRuleForm),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.rule) {
        if (canSyncCrmToFirestore()) {
          await upsertCrmRuleToFirestore(d.rule);
          setCloudSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
        }
        showToast(
          t(
            'Đã tạo kịch bản CSKH Tự động mới & lưu đồng bộ!',
            'Created new CRM automation rule & synced!'
          )
        );
        setCreatingModalOpen(false);
        setNewRuleForm({ ...EMPTY_NEW_RULE });
        await loadData();
      } else {
        showToast(d.error || t('Không thể tạo kịch bản CSKH.', 'Could not create CRM rule.'));
      }
    } finally {
      setSavingRule(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRule) return;
    setSavingRule(true);
    try {
      const payload = {
        name_vi: editingRule.name_vi,
        name_en: editingRule.name_en,
        trigger_type: editingRule.trigger_type,
        days_threshold: editingRule.days_threshold,
        voucher_code: editingRule.voucher_code,
        bonus_points: editingRule.bonus_points,
        title_vi: editingRule.title_vi,
        title_en: editingRule.title_en,
        message_vi: editingRule.message_vi,
        message_en: editingRule.message_en,
        link_url: editingRule.link_url,
        active: Boolean(editingRule.active),
      };
      const res = await apiFetch(`/api/admin/crm/rules/${editingRule.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        if (canSyncCrmToFirestore()) {
          await upsertCrmRuleToFirestore(editingRule);
          setCloudSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
        }
        showToast(t('Đã lưu cấu hình kịch bản CSKH tự động', 'Saved CRM automation rule'));
        setEditingRule(null);
        await loadData();
      }
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteRule = async (rule: CrmRuleRecord) => {
    const res = await apiFetch(`/api/admin/crm/rules/${rule.id}`, { method: 'DELETE' });
    if (res.ok) {
      if (canSyncCrmToFirestore()) {
        await deleteCrmRuleFromFirestore(rule.rule_key);
        setCloudSyncedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
      }
      setConfirmDeleteId(null);
      showToast(t('Đã xóa kịch bản CSKH', 'Deleted CRM automation rule'));
      await loadData();
    }
  };

  const activeCount = rules.filter((r) => Number(r.active) === 1).length;
  const totalEligible = rules.reduce((sum, r) => sum + Number(r.eligibleCount || 0), 0);
  const totalSentAll = rules.reduce((sum, r) => sum + Number(r.total_sent || 0), 0);

  return (
    <div className="space-y-4">
      {/* Sub-mode switcher: Workflows vs Smart Restock Radar */}
      <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-2">
        <button
          type="button"
          onClick={() => setCrmView('workflows')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition ${
            crmView === 'workflows'
              ? 'bg-[#00552B] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2E27]'
          }`}
        >
          <HeartHandshake className="w-4 h-4 text-[#C6A667]" />
          {t('Kịch bản CSKH Tự Động', 'Automated CRM Workflows')}
        </button>
        <button
          type="button"
          onClick={() => setCrmView('restock_radar')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition ${
            crmView === 'restock_radar'
              ? 'bg-[#00552B] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2E27]'
          }`}
        >
          <Repeat className="w-4 h-4 text-[#C6A667]" />
          {t('Radar Nhắc Mua Lại Thông Minh', 'Smart Restock & Re-Order Radar')}
        </button>
      </div>

      {crmView === 'restock_radar' ? (
        <AdminSmartRestockRadar />
      ) : (
        <>
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-[#00552B] dark:text-[#6EE7A8]" />
              {t('Chăm Sóc Khách Hàng Tự Động (CRM Automation)', 'Automated Customer Care Workflows (CRM)')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(
                'Tự động lọc khách theo chu kỳ mua 21–30 ngày, sinh nhật, gói định kỳ, VIP & thành viên mới — tự gửi thông báo, voucher & điểm thưởng (chống gửi trùng 7 ngày) và đồng bộ bền vững lên Vercel Production.',
                'Automatically target new members, 21-day repurchase cycles, 30-day win-backs, birthday club, subscribers & VIP tiers with alerts, vouchers & loyalty points — persisted permanently for Vercel Production.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setNewRuleForm({ ...EMPTY_NEW_RULE });
                setCreatingModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 dark:bg-[#C6A667] hover:opacity-90 text-white dark:text-[#111111] text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Tạo kịch bản mới', 'New Workflow')}</span>
            </button>

            <button
              type="button"
              disabled={runningId !== null}
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#1E2E27] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {runningId === 'reset'
                  ? t('Đang khôi phục...', 'Restoring...')
                  : t('Tạo lại 8 mẫu chuẩn', 'Restore 8 Defaults')}
              </span>
            </button>

            <button
              type="button"
              disabled={runningId !== null}
              onClick={handleRunAll}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Zap className="w-4 h-4 text-[#C6A667]" />
              <span>
                {runningId === 'all'
                  ? t('Đang chạy toàn bộ...', 'Running All...')
                  : t('Chạy tất cả đang bật', 'Run All Active')}
              </span>
            </button>

            <button
              type="button"
              onClick={loadData}
              aria-label={t('Làm mới', 'Refresh')}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            </button>
          </div>
        </div>

        {/* KPI + Production Persistence Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-[#23352D]">
          <div className="rounded-lg bg-slate-50 dark:bg-[#111D18] border border-slate-200/70 dark:border-[#24382F] px-3.5 py-2.5">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('Kịch bản đang bật', 'Active Workflows')}</p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {activeCount} <span className="text-xs font-medium text-slate-400">/ {rules.length}</span>
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-[#111D18] border border-slate-200/70 dark:border-[#24382F] px-3.5 py-2.5">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('Lượt khách phù hợp', 'Eligible Audience')}</p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-[#00552B] dark:text-[#6EE7A8]">
              {totalEligible}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-[#111D18] border border-slate-200/70 dark:border-[#24382F] px-3.5 py-2.5">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('Tổng lượt đã CSKH', 'Total Dispatched')}</p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-amber-700 dark:text-[#C6A667]">
              {totalSentAll}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-[#111D18] border border-slate-200/70 dark:border-[#24382F] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                {cloudReady ? (
                  <Cloud className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <CloudOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                )}
                <span className="truncate">{t('Lưu Vercel Production', 'Vercel Cloud Sync')}</span>
              </p>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                {cloudReady
                  ? cloudSyncedAt
                    ? t(`Đã đồng bộ ${cloudSyncedAt}`, `Synced ${cloudSyncedAt}`)
                    : t('Firestore sẵn sàng', 'Firestore Ready')
                  : t('Snapshot + Local', 'Snapshot + Local')}
              </p>
            </div>
            <button
              type="button"
              disabled={runningId !== null}
              onClick={handleConnectCloudAndSync}
              className="px-2.5 py-1.5 rounded-lg bg-[#00552B]/10 hover:bg-[#00552B]/20 dark:bg-[#6EE7A8]/15 dark:hover:bg-[#6EE7A8]/25 text-[#00552B] dark:text-[#6EE7A8] text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-50"
            >
              {runningId === 'sync'
                ? '...'
                : cloudReady
                  ? t('Đồng bộ', 'Sync')
                  : t('Bật Cloud', 'Enable')}
            </button>
          </div>
        </div>
      </div>

      {/* Rules Grid + Run Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-3">
          {loading ? (
            <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-10 text-center text-xs text-slate-400">
              {t('Đang tải kịch bản CSKH...', 'Loading CRM workflows...')}
            </div>
          ) : (
            rules.map((r) => {
              const triggerMeta = triggerLabelMap.get(String(r.trigger_type));
              return (
                <div
                  key={`${r.rule_key}-${r.id}`}
                  className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            r.active
                              ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                              : 'bg-slate-100 dark:bg-[#22342C] text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {r.active ? t('Đang bật', 'Active') : t('Tạm dừng', 'Paused')}
                        </span>
                        {triggerMeta && (
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            {lang === 'en' ? triggerMeta.en : triggerMeta.vi}
                          </span>
                        )}
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="font-mono text-[11px] font-semibold text-[#00552B] dark:text-[#6EE7A8] tabular-nums">
                          <Users className="w-3 h-3 inline mr-1" />
                          {r.eligibleCount ?? 0} {t('khách phù hợp', 'eligible')}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {t('Đã gửi:', 'Sent:')} {r.total_sent}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        {lang === 'en' ? r.name_en : r.name_vi}
                      </h3>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        {lang === 'en' ? r.message_en : r.message_vi}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(r)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {r.active ? t('Tắt', 'Pause') : t('Bật', 'Enable')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRule({ ...r })}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t('Sửa', 'Edit')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={runningId !== null}
                        onClick={() => handleRunRule(r)}
                        className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{runningId === r.id ? t('Đang chạy...', 'Running...') : t('Chạy ngay', 'Run Now')}</span>
                      </button>
                      {confirmDeleteId === r.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteRule(r)}
                            className="px-2 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                          >
                            {t('Xác nhận xóa', 'Confirm')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-500 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(r.id)}
                          aria-label={t('Xóa kịch bản', 'Delete workflow')}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:border-rose-400 text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-[#23352D] text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {t(`Chu kỳ: ${r.days_threshold} ngày`, `Cycle: ${r.days_threshold}d`)}
                    </span>
                    {r.voucher_code && (
                      <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-bold">
                        <Gift className="w-3 h-3" />
                        Voucher: {r.voucher_code}
                      </span>
                    )}
                    {r.bonus_points > 0 && (
                      <span className="inline-flex items-center gap-1 text-[#00552B] dark:text-[#6EE7A8] font-bold">
                        <Sparkles className="w-3 h-3" />
                        +{r.bonus_points} {t('điểm thưởng', 'pts')}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Link2 className="w-3 h-3" />
                      {r.link_url || '/promotions'}
                    </span>
                    {r.last_run_at && (
                      <span className="ml-auto text-slate-400">
                        {t('Chạy lần cuối:', 'Last run:')} {r.last_run_at}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Execution Runs Log */}
        <div className="xl:col-span-4 bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-hidden text-xs">
          <div className="p-4 border-b border-slate-100 dark:border-[#23352D] flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
              {t('Lịch sử thực thi CSKH Tự động', 'Automation Run History')}
            </h3>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">{runs.length}</span>
          </div>
          {runs.length === 0 ? (
            <div className="p-8 text-center text-slate-500 dark:text-slate-400">
              {t(
                'Chưa có lượt chạy nào. Bấm "Chạy ngay" trên bất kỳ kịch bản nào để chăm sóc khách hàng.',
                'No automation runs yet.'
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#263A31] max-h-[640px] overflow-y-auto">
              {runs.map((run) => (
                <div key={`${run.id}-${run.run_id || ''}`} className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-900 dark:text-slate-50 line-clamp-1">{run.rule_name}</p>
                    <span className="font-mono font-bold text-[#00552B] dark:text-[#6EE7A8] shrink-0 tabular-nums">
                      {run.sent_count}/{run.matched_count}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{run.summary_text}</p>
                  <p className="text-[10px] font-mono text-slate-400">
                    {run.created_at} · {run.actor_email}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create New Rule Modal */}
      {creatingModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRule}
            className="bg-white dark:bg-[#16221D] rounded-2xl border border-slate-200 dark:border-[#2C4238] max-w-xl w-full p-5 space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#23352D] pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                {t('Tạo kịch bản CSKH Tự động mới', 'Create New CRM Automation Rule')}
              </h3>
              <button
                type="button"
                onClick={() => setCreatingModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t('Tên kịch bản (VI) *', 'Workflow Name (VI) *')}
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  placeholder="VD: Tri ân khách mua dòng Specialty"
                  value={newRuleForm.name_vi}
                  onChange={(e) => setNewRuleForm({ ...newRuleForm, name_vi: e.target.value })}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t('Tên kịch bản (EN)', 'Workflow Name (EN)')}
                </label>
                <input
                  type="text"
                  maxLength={140}
                  placeholder="e.g. Specialty Buyers Appreciation"
                  value={newRuleForm.name_en}
                  onChange={(e) => setNewRuleForm({ ...newRuleForm, name_en: e.target.value })}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Điều kiện lọc khách hàng (Trigger)', 'Customer Target Trigger')}
              </label>
              <select
                value={newRuleForm.trigger_type}
                onChange={(e) => setNewRuleForm({ ...newRuleForm, trigger_type: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              >
                {CRM_TRIGGER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {lang === 'en' ? opt.labelEn : opt.labelVi}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t('Ngưỡng ngày', 'Days Threshold')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={newRuleForm.days_threshold}
                  onChange={(e) => setNewRuleForm({ ...newRuleForm, days_threshold: Number(e.target.value) })}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 font-mono dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t('Mã Voucher đính kèm', 'Attached Voucher')}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={newRuleForm.voucher_code}
                  onChange={(e) => setNewRuleForm({ ...newRuleForm, voucher_code: e.target.value.toUpperCase() })}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 font-mono uppercase dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t('Cộng điểm thưởng', 'Bonus Points')}
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={newRuleForm.bonus_points}
                  onChange={(e) => setNewRuleForm({ ...newRuleForm, bonus_points: Number(e.target.value) })}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 font-mono dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Đường dẫn đích khi khách bấm thông báo', 'Destination Link URL')}
              </label>
              <input
                type="text"
                maxLength={160}
                value={newRuleForm.link_url}
                onChange={(e) => setNewRuleForm({ ...newRuleForm, link_url: e.target.value })}
                placeholder="/promotions"
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 font-mono dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Tiêu đề thông báo gửi khách (VI) *', 'Customer Alert Title (VI) *')}
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={newRuleForm.title_vi}
                onChange={(e) => setNewRuleForm({ ...newRuleForm, title_vi: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Nội dung chăm sóc (VI) *', 'Care Message (VI) *')}
              </label>
              <textarea
                rows={3}
                required
                maxLength={800}
                value={newRuleForm.message_vi}
                onChange={(e) => setNewRuleForm({ ...newRuleForm, message_vi: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Tiêu đề (EN)', 'Customer Alert Title (EN)')}
              </label>
              <input
                type="text"
                maxLength={160}
                value={newRuleForm.title_en}
                onChange={(e) => setNewRuleForm({ ...newRuleForm, title_en: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Nội dung (EN)', 'Care Message (EN)')}
              </label>
              <textarea
                rows={2}
                maxLength={800}
                value={newRuleForm.message_en}
                onChange={(e) => setNewRuleForm({ ...newRuleForm, message_en: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreatingModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] font-semibold cursor-pointer"
              >
                {t('Hủy', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={savingRule}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {savingRule ? t('Đang tạo...', 'Creating...') : t('Tạo & Lưu Production', 'Create & Persist')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Rule Modal */}
      {editingRule && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white dark:bg-[#16221D] rounded-2xl border border-slate-200 dark:border-[#2C4238] max-w-xl w-full p-5 space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#23352D] pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                {t('Tùy chỉnh kịch bản CSKH Tự động', 'Edit CRM Automation Rule')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t('Tên kịch bản (VI)', 'Workflow Name (VI)')}
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={editingRule.name_vi}
                  onChange={(e) => setEditingRule({ ...editingRule, name_vi: e.target.value })}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t('Tên kịch bản (EN)', 'Workflow Name (EN)')}
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={editingRule.name_en}
                  onChange={(e) => setEditingRule({ ...editingRule, name_en: e.target.value })}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Điều kiện lọc khách hàng (Trigger)', 'Customer Target Trigger')}
              </label>
              <select
                value={editingRule.trigger_type}
                onChange={(e) => setEditingRule({ ...editingRule, trigger_type: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              >
                {CRM_TRIGGER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {lang === 'en' ? opt.labelEn : opt.labelVi}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t('Ngưỡng ngày', 'Days Threshold')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={editingRule.days_threshold}
                  onChange={(e) => setEditingRule({ ...editingRule, days_threshold: Number(e.target.value) })}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 font-mono dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t('Mã Voucher đính kèm', 'Attached Voucher')}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={editingRule.voucher_code}
                  onChange={(e) => setEditingRule({ ...editingRule, voucher_code: e.target.value.toUpperCase() })}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 font-mono uppercase dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t('Cộng điểm thưởng', 'Bonus Points')}
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={editingRule.bonus_points}
                  onChange={(e) => setEditingRule({ ...editingRule, bonus_points: Number(e.target.value) })}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 font-mono dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Đường dẫn đích', 'Destination Link URL')}
              </label>
              <input
                type="text"
                maxLength={160}
                value={editingRule.link_url}
                onChange={(e) => setEditingRule({ ...editingRule, link_url: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 font-mono dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Tiêu đề thông báo gửi khách (VI)', 'Customer Alert Title (VI)')}
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={editingRule.title_vi}
                onChange={(e) => setEditingRule({ ...editingRule, title_vi: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Nội dung chăm sóc (VI)', 'Care Message (VI)')}
              </label>
              <textarea
                rows={3}
                required
                maxLength={800}
                value={editingRule.message_vi}
                onChange={(e) => setEditingRule({ ...editingRule, message_vi: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Tiêu đề (EN)', 'Customer Alert Title (EN)')}
              </label>
              <input
                type="text"
                maxLength={160}
                value={editingRule.title_en}
                onChange={(e) => setEditingRule({ ...editingRule, title_en: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Nội dung (EN)', 'Care Message (EN)')}
              </label>
              <textarea
                rows={2}
                maxLength={800}
                value={editingRule.message_en}
                onChange={(e) => setEditingRule({ ...editingRule, message_en: e.target.value })}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] font-semibold cursor-pointer"
              >
                {t('Hủy', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={savingRule}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                {savingRule ? t('Đang lưu...', 'Saving...') : t('Lưu thay đổi', 'Save Changes')}
              </button>
            </div>
          </form>
        </div>
      )}
        </>
      )}
    </div>
  );
};

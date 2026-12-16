import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  Gamepad2,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import {
  isFirebaseAdminUser,
  signInWithGoogleSmart,
  subscribeFirebaseAuth,
} from '../../lib/firebaseClient';
import {
  getProductionVaultCloudMeta,
  pushProductionVaultToFirestore,
  syncAllOldCloudDataIntoLocalServer,
  unwrapVaultPayload,
  unwrapVaultSummary,
  type ProductionVaultCloudMeta,
  type ProductionVaultMergeStats,
  type ProductionVaultPayload,
  type ProductionVaultSummary,
} from '../../lib/productionVaultCloud';

interface AdminProductionVaultPanelProps {
  onMerged?: () => void;
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount || 0))}đ`;
}

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN');
}

export const AdminProductionVaultPanel: React.FC<AdminProductionVaultPanelProps> = ({ onMerged }) => {
  const { t } = useI18n();
  const { apiFetch } = useStore();
  const [summary, setSummary] = useState<ProductionVaultSummary | null>(null);
  const [cloudMeta, setCloudMeta] = useState<ProductionVaultCloudMeta | null>(null);
  const [firebaseAdminEmail, setFirebaseAdminEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<'push' | 'pull' | 'import' | 'auth' | null>(null);
  const [progressText, setProgressText] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [lastMergeStats, setLastMergeStats] = useState<ProductionVaultMergeStats | null>(null);

  const loadLocalSummary = useCallback(async () => {
    try {
      const res = await apiFetch('/api/admin/production-vault/summary');
      if (res.ok) {
        const data = await res.json();
        const parsed = unwrapVaultSummary(data);
        if (parsed) setSummary(parsed);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  const loadCloudMeta = useCallback(async () => {
    const meta = await getProductionVaultCloudMeta();
    setCloudMeta(meta);
  }, []);

  useEffect(() => {
    void loadLocalSummary();
    const unsub = subscribeFirebaseAuth((fbUser) => {
      if (isFirebaseAdminUser(fbUser) && fbUser?.email) {
        setFirebaseAdminEmail(fbUser.email);
        void loadCloudMeta();
      } else {
        setFirebaseAdminEmail(null);
        setCloudMeta(null);
      }
    });
    return () => unsub();
  }, [loadLocalSummary, loadCloudMeta]);

  const handleConnectFirebaseAdmin = async () => {
    setBusyAction('auth');
    setNotice(null);
    try {
      const res = await signInWithGoogleSmart();
      if (res.error) {
        setNotice({ type: 'error', text: res.error });
      } else if (res.user && !isFirebaseAdminUser(res.user)) {
        setNotice({
          type: 'error',
          text: t(
            'Tài khoản Google này không nằm trong danh sách Quản trị viên Cloud Vault (roarcoffee.vn@gmail.com hoặc taminhnghia.com@gmail.com).',
            'This Google account is not authorized as a Cloud Vault administrator (roarcoffee.vn@gmail.com or taminhnghia.com@gmail.com).'
          ),
        });
      } else if (res.user) {
        setFirebaseAdminEmail(res.user.email || null);
        await loadCloudMeta();
        setNotice({
          type: 'success',
          text: t('Đã kết nối Cloud Vault thành công.', 'Connected to Cloud Vault.'),
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handlePushToCloud = async () => {
    setBusyAction('push');
    setNotice(null);
    setProgressText(t('Đang trích xuất toàn bộ dữ liệu vận hành Production...', 'Exporting live operational data...'));
    try {
      const res = await apiFetch('/api/admin/production-vault/export');
      if (!res.ok) {
        throw new Error(t('Không thể xuất dữ liệu Production từ máy chủ.', 'Failed to export production data.'));
      }
      const raw = await res.json();
      const vault = unwrapVaultPayload(raw);
      if (!vault) {
        throw new Error(t('Dữ liệu xuất Production Vault không hợp lệ.', 'Invalid Production Vault export payload.'));
      }
      const pushRes = await pushProductionVaultToFirestore(vault, (msg) => setProgressText(msg), {
        allowSmallerOverwrite: false,
      });
      if (!pushRes.ok) {
        if (pushRes.cloudMeta) {
          setCloudMeta(pushRes.cloudMeta);
        }
        throw new Error(pushRes.error || t('Đồng bộ Cloud Vault thất bại.', 'Cloud Vault sync failed.'));
      }
      await loadCloudMeta();
      setNotice({
        type: 'success',
        text: t(
          `Đã đồng bộ an toàn ${pushRes.recordCount} bản ghi (${pushRes.shardCount} gói dữ liệu) lên Cloud Vault.`,
          `Safely synced ${pushRes.recordCount} operational records (${pushRes.shardCount} shards) to Cloud Vault.`
        ),
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : t('Đồng bộ thất bại.', 'Sync failed.'),
      });
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const runAdditiveMerge = async (payload: ProductionVaultPayload, sourceLabel: string) => {
    setProgressText(t('Đang gộp không ghi đè vào cơ sở dữ liệu hiện tại...', 'Running non-destructive additive merge...'));
    const res = await apiFetch('/api/admin/production-vault/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || t('Gộp dữ liệu thất bại.', 'Merge failed.'));
    }
    setLastMergeStats(data.stats as ProductionVaultMergeStats);
    if (data.summary) {
      setSummary(data.summary as ProductionVaultSummary);
    } else {
      await loadLocalSummary();
    }
    onMerged?.();
    setNotice({
      type: 'success',
      text: t(
        `Đã khôi phục & gộp an toàn từ ${sourceLabel}. Toàn bộ tài khoản, đơn hàng, số dư ví và tiến độ 53+ game đều được bảo toàn.`,
        `Safely restored & merged from ${sourceLabel}. All member accounts, orders, wallet balances, and 53+ game saves are preserved.`
      ),
    });
  };

  const handlePullAndMergeFromCloud = async () => {
    setBusyAction('pull');
    setNotice(null);
    setProgressText(
      t(
        'Đang tải & gộp toàn bộ dữ liệu cũ từ Cloud (Production Vault + Đơn hàng/Thành viên/Ví trực tuyến)...',
        'Downloading & merging all live Cloud data (Production Vault + Live Orders/Members/Wallet)...'
      )
    );
    try {
      const result = await syncAllOldCloudDataIntoLocalServer(apiFetch, (msg) => setProgressText(msg));
      if (!result.ok) {
        throw new Error(result.error || t('Không thể tải dữ liệu từ Cloud.', 'Failed to pull from Cloud.'));
      }
      setLastMergeStats(result.stats);
      if (result.summary) {
        setSummary(result.summary);
      } else {
        await loadLocalSummary();
      }
      await loadCloudMeta();
      onMerged?.();
      const sources: string[] = [];
      if (result.vaultMerged) sources.push('Production Vault');
      if (result.liveCollectionsMerged) sources.push('Cloud Firestore Live');
      setNotice({
        type: 'success',
        text: t(
          `Đã khôi phục & gộp an toàn từ ${sources.join(' + ')} (${firebaseAdminEmail || 'roarcoffee.vn@gmail.com'}). Toàn bộ thành viên, đơn hàng, số dư ví, công thức & tiến độ game cũ đều được bảo toàn 100%.`,
          `Safely restored & merged from ${sources.join(' + ')}. All member accounts, orders, wallet balances, saved recipes, and game progress are 100% preserved.`
        ),
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : t('Khôi phục thất bại.', 'Restore failed.'),
      });
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const handleDownloadJsonBackup = async () => {
    try {
      const res = await apiFetch('/api/admin/production-vault/export');
      if (!res.ok) throw new Error('Export failed');
      const raw = await res.json();
      const payload = unwrapVaultPayload(raw) || raw;
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `roar-production-vault-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      setNotice({
        type: 'error',
        text: t('Không thể tải file backup lúc này.', 'Unable to download backup right now.'),
      });
    }
  };

  const handleImportJsonFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setBusyAction('import');
    setNotice(null);
    setProgressText(t('Đang kiểm tra file sao lưu Production...', 'Validating backup file...'));
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as ProductionVaultPayload;
      if (!parsed || parsed.format !== 'roar_production_vault_v1' || !parsed.domains) {
        throw new Error(
          t(
            'File JSON không đúng định dạng ROAR Production Vault v1.',
            'JSON file is not a valid ROAR Production Vault v1 archive.'
          )
        );
      }
      await runAdditiveMerge(parsed, file.name);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : t('Đọc file sao lưu thất bại.', 'Failed to import backup file.'),
      });
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const localCounts = summary?.counts;
  const cloudCounts = cloudMeta?.counts;
  const cloudHasMoreData = Boolean(
    cloudMeta?.exists &&
      cloudCounts &&
      localCounts &&
      (cloudCounts.users > localCounts.users ||
        cloudCounts.orders > localCounts.orders ||
        cloudCounts.walletTransactions > localCounts.walletTransactions ||
        cloudCounts.gameProgressRows > localCounts.gameProgressRows)
  );

  return (
    <div className="bg-white dark:bg-[#16221D] p-4 sm:p-6 rounded-xl border border-emerald-200 dark:border-[#2C4238] space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600/15 text-[#00552B] dark:text-[#6EE7A8] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                {t(
                  'Két An Toàn Dữ Liệu Production (Cập nhật code không mất Data)',
                  'Production Data Vault (Zero-Loss Safe Updates)'
                )}
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <HardDrive className="w-3 h-3" />
                {summary?.storageMode === 'external_volume'
                  ? t('Ổ cứng độc lập (Persistent Volume)', 'Persistent External Volume')
                  : t('Cloud Vault + Additive Merge', 'Cloud Vault + Additive Merge')}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {t(
                'Bảo vệ trọn vẹn tài khoản thành viên, đơn hàng, số dư & lịch sử nạp Ví ROAR, điểm thưởng, voucher và tiến độ chơi liên tục của 53+ mini-game. Khi gộp dữ liệu sau mỗi bản cập nhật mới, hệ thống chỉ cộng dồn tiến trình cao nhất — tuyệt đối không ghi đè hay xóa dữ liệu khách hàng.',
                'Protects member accounts, orders, ROAR Wallet balances & top-up ledgers, loyalty points, vouchers, and continuous progress across all 53+ mini-games. Post-update merges are strictly additive — preserving the highest game levels and exact financial ledgers.'
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadLocalSummary();
            if (firebaseAdminEmail) void loadCloudMeta();
          }}
          className="self-start px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('Làm mới', 'Refresh')}
        </button>
      </div>

      {/* Post-deploy recovery banner if Cloud Vault holds newer/larger production data */}
      {cloudHasMoreData && cloudCounts && localCounts && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 dark:text-amber-100 leading-relaxed">
              <p className="font-bold">
                {t(
                  'Phát hiện bản sao lưu Cloud Vault có nhiều dữ liệu khách hàng hơn máy chủ hiện tại',
                  'Cloud Vault holds more live customer records than this freshly deployed instance'
                )}
              </p>
              <p className="mt-0.5 text-amber-800/90 dark:text-amber-200/90">
                {t(
                  `Cloud đang giữ ${cloudCounts.users} thành viên, ${cloudCounts.orders} đơn hàng, ${cloudCounts.walletTransactions} giao dịch ví, ${cloudCounts.gameProgressRows} tiến độ game (cập nhật lúc ${formatDateTime(cloudMeta?.exportedAt || '')}). Nhấn nút bên cạnh để gộp lại ngay lập tức.`,
                  `Cloud holds ${cloudCounts.users} members, ${cloudCounts.orders} orders, ${cloudCounts.walletTransactions} wallet entries, and ${cloudCounts.gameProgressRows} game saves (updated ${formatDateTime(cloudMeta?.exportedAt || '')}). Click to restore & merge safely.`
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handlePullAndMergeFromCloud}
            className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <CloudDownload className="w-4 h-4" />
            {t('Khôi phục & Gộp từ Cloud', 'Restore & Merge from Cloud')}
          </button>
        </div>
      )}

      {/* Live Operational KPIs */}
      {localCounts && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <Users className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
              {t('THÀNH VIÊN & ĐĂNG KÝ', 'MEMBERS & SUBS')}
            </div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {localCounts.users}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(`${localCounts.coffeeSubscriptions} gói định kỳ · ${localCounts.newsletterSubscribers} bản tin`, `${localCounts.coffeeSubscriptions} subs · ${localCounts.newsletterSubscribers} newsletter`)}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <ShoppingBag className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
              {t('ĐƠN HÀNG & VOUCHER', 'ORDERS & VOUCHERS')}
            </div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {localCounts.orders}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(`${localCounts.promotions} mã ưu đãi · ${localCounts.giftVoucherDispatches} thẻ quà`, `${localCounts.promotions} promos · ${localCounts.giftVoucherDispatches} gift cards`)}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <Wallet className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
              {t('SỔ CÁI VÍ ROAR & ĐIỂM', 'ROAR WALLET & POINTS')}
            </div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#00552B] dark:text-[#6EE7A8]">
              {formatVnd(localCounts.totalWalletBalanceVnd)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(
                `${localCounts.walletTransactions} GD ví · ${localCounts.pendingTopups} chờ duyệt · ${localCounts.pointsLedger} GD điểm`,
                `${localCounts.walletTransactions} wallet tx · ${localCounts.pendingTopups} pending · ${localCounts.pointsLedger} pts tx`
              )}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <Gamepad2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
              {t('TIẾN ĐỘ 53+ MINI-GAME', '53+ MINI-GAME SAVES')}
            </div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {localCounts.gameProgressRows}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(
                `${localCounts.uniqueGamesTracked} game đang chơi · ${localCounts.gamePlays} lượt · ${localCounts.gameRewardClaims} quà đã nhận`,
                `${localCounts.uniqueGamesTracked} active games · ${localCounts.gamePlays} plays · ${localCounts.gameRewardClaims} claims`
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cloud Vault Connection Bar */}
      <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Cloud className={`w-4 h-4 mt-0.5 shrink-0 ${firebaseAdminEmail ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
          <div className="text-xs leading-relaxed">
            {firebaseAdminEmail ? (
              <>
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  {t(`Cloud Vault đã sẵn sàng (${firebaseAdminEmail})`, `Cloud Vault connected (${firebaseAdminEmail})`)}
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  {cloudMeta?.exists
                    ? t(
                        `Bản sao lưu Cloud gần nhất: ${formatDateTime(cloudMeta.exportedAt)} · ${cloudMeta.totalRecords} bản ghi (${cloudMeta.totalShards} gói) · Schema v${cloudMeta.schemaVersion}`,
                        `Latest Cloud backup: ${formatDateTime(cloudMeta.exportedAt)} · ${cloudMeta.totalRecords} records (${cloudMeta.totalShards} shards) · Schema v${cloudMeta.schemaVersion}`
                      )
                    : t(
                        'Chưa có bản sao lưu Production nào trên Cloud. Hãy nhấn "Đồng bộ Production lên Cloud" ngay bây giờ.',
                        'No Production backup on Cloud yet. Click "Sync Production to Cloud" to create your first snapshot.'
                      )}
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  {t('Kết nối Cloud Vault (Chỉ dành cho Quản trị viên)', 'Connect Cloud Vault (Admin Only)')}
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  {t(
                    'Xác thực phiên Quản trị viên để lưu trực tiếp toàn bộ dữ liệu khách hàng, ví & 53+ game lên Cloud độc lập với mã nguồn.',
                    'Verify your admin session to store live customer, wallet, and 53+ game data in Cloud independent of code deployments.'
                  )}
                </p>
              </>
            )}
          </div>
        </div>
        {!firebaseAdminEmail && (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleConnectFirebaseAdmin}
            className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Cloud className="w-3.5 h-3.5" />
            {busyAction === 'auth' ? t('Đang xác thực...', 'Connecting...') : t('Kết nối Cloud Admin', 'Connect Cloud Admin')}
          </button>
        )}
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          disabled={busyAction !== null || !firebaseAdminEmail}
          onClick={handlePushToCloud}
          className="px-3.5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
        >
          <CloudUpload className={`w-4 h-4 ${busyAction === 'push' ? 'animate-pulse' : ''}`} />
          {busyAction === 'push' ? t('Đang đẩy lên Cloud...', 'Syncing to Cloud...') : t('Đồng bộ Production lên Cloud', 'Sync Production to Cloud')}
        </button>

        <button
          type="button"
          disabled={busyAction !== null || !firebaseAdminEmail}
          onClick={handlePullAndMergeFromCloud}
          className="px-3.5 py-2.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 text-[#00552B] dark:text-[#6EE7A8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
        >
          <CloudDownload className={`w-4 h-4 ${busyAction === 'pull' ? 'animate-pulse' : ''}`} />
          {busyAction === 'pull' ? t('Đang khôi phục...', 'Restoring...') : t('Khôi phục & Gộp từ Cloud', 'Restore & Merge from Cloud')}
        </button>

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={handleDownloadJsonBackup}
          className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#3E5C4E] hover:border-[#00552B] bg-white dark:bg-[#16221D] text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
        >
          <Download className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
          {t('Tải Full Backup (.json)', 'Download Full Backup (.json)')}
        </button>

        <label className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#3E5C4E] hover:border-[#00552B] bg-slate-50 dark:bg-[#1D2D26] text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
          <Upload className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
          {busyAction === 'import' ? t('Đang gộp file...', 'Merging file...') : t('Gộp từ file (.json)', 'Additive Merge (.json)')}
          <input
            type="file"
            accept="application/json,.json"
            disabled={busyAction !== null}
            onChange={handleImportJsonFile}
            className="hidden"
          />
        </label>
      </div>

      {/* Live Progress / Notice */}
      {progressText && (
        <div className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#1D2D26] text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#00552B] dark:text-[#6EE7A8]" />
          <span>{progressText}</span>
        </div>
      )}

      {notice && (
        <div
          className={`px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-start gap-2 border ${
            notice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
              : notice.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
              : 'bg-slate-50 dark:bg-[#1D2D26] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#2C4238]'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Last Merge Summary */}
      {lastMergeStats && (
        <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60 text-xs text-slate-700 dark:text-slate-200 space-y-1">
          <div className="font-bold text-emerald-800 dark:text-emerald-300">
            {t(`Kết quả gộp an toàn lúc ${formatDateTime(lastMergeStats.mergedAt)}:`, `Additive merge completed at ${formatDateTime(lastMergeStats.mergedAt)}:`)}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px]">
            <span>+{lastMergeStats.usersInserted} TV mới ({lastMergeStats.usersUpdated} cập nhật)</span>
            <span>+{lastMergeStats.ordersMerged} đơn hàng</span>
            <span>+{lastMergeStats.walletTransactionsMerged} GD ví</span>
            <span>+{lastMergeStats.walletTopupRequestsMerged} yêu cầu nạp</span>
            <span>+{lastMergeStats.pointsEntriesMerged} GD điểm</span>
            <span>+{lastMergeStats.gameProgressMerged} tiến độ game</span>
            <span>+{lastMergeStats.promotionsMerged} voucher</span>
          </div>
        </div>
      )}

      {/* Safe-Update Protocol Footer */}
      <div className="pt-2 border-t border-slate-100 dark:border-[#243830] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Database className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
          {t(
            `Quy trình cập nhật chuẩn: 1) Bấm "Đồng bộ Production lên Cloud" trước khi deploy -> 2) Deploy bản code mới -> 3) Bấm "Khôi phục & Gộp từ Cloud" (hoặc gắn biến môi trường ROAR_DATA_DIR vào ổ cứng Persistent Volume để tự giữ data 100%).`,
            `Safe-update workflow: 1) Click "Sync Production to Cloud" before deploying -> 2) Deploy code changes -> 3) Click "Restore & Merge from Cloud" (or point ROAR_DATA_DIR to a mounted persistent disk).`
          )}
        </span>
        {summary && (
          <span className="font-mono text-[10px] text-slate-400">
            Schema v{summary.schemaVersion} · {summary.migrations.length} migrations
          </span>
        )}
      </div>
    </div>
  );
};

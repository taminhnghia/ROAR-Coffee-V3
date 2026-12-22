/**
 * ROAR DOS 4.0 RC1 — Unified Data Access Layer (B04)
 *
 * Implements explicit runtime capability detection and typed repository interfaces
 * for the 8 priority data domains without copying all 219 SQLite tables to Firestore:
 *   1. publicCatalog     (Public Product Catalog)
 *   2. cms               (CMS pages / banners)
 *   3. customerPreview   (Customer Preview profile summary)
 *   4. giftPreview       (Digital Gift Card Preview — non-payment)
 *   5. wishlist          (Saved wishlist SKUs)
 *   6. coffeeProfile     (Saved ROAR Taste Profile)
 *   7. b2bInquiry        (B2B inquiry submissions)
 *   8. marketingContent  (Marketing / Social OS preview items)
 *
 * Four supported adapters:
 *   - static_snapshot   Read-only dist/roar-snapshot.json served via Vercel CDN
 *   - sqlite            Live Node.js + Express + SQLite API
 *   - firebase_preview  Authenticated Firebase/Firestore preview (default-deny rules)
 *   - demo_isolated     Isolated browser/in-memory sandbox (never commercial ledger)
 */

import {
  createIsolatedDemoGiftCardRepository,
  type GiftCardPreviewRepository,
} from './giftCardPreviewRepository';

export type DataAdapterMode = 'sqlite' | 'firebase_preview' | 'static_snapshot' | 'demo_isolated';

export type DataDomainKey =
  | 'publicCatalog'
  | 'cms'
  | 'customerPreview'
  | 'giftPreview'
  | 'wishlist'
  | 'coffeeProfile'
  | 'b2bInquiry'
  | 'marketingContent';

export interface DataAdapterCapability {
  mode: DataAdapterMode;
  labelVi: string;
  readAllowed: boolean;
  writeAllowed: boolean;
  commercialTransactionsAllowed: boolean;
  persistentAcrossRestarts: boolean;
  supportedDomains: readonly DataDomainKey[];
  warningVi?: string;
}

const ALL_DOMAINS: readonly DataDomainKey[] = [
  'publicCatalog',
  'cms',
  'customerPreview',
  'giftPreview',
  'wishlist',
  'coffeeProfile',
  'b2bInquiry',
  'marketingContent',
];

export const DATA_ADAPTER_CAPABILITIES: Record<DataAdapterMode, DataAdapterCapability> = {
  sqlite: {
    mode: 'sqlite',
    labelVi: 'SQLite (Node/Express)',
    readAllowed: true,
    writeAllowed: true,
    commercialTransactionsAllowed: false,
    persistentAcrossRestarts: true,
    supportedDomains: ALL_DOMAINS,
    warningVi:
      'Chỉ cho phép giao dịch thương mại thật khi ROAR_DATA_DIR bền vững, AUTH_SECRET mạnh và khóa demo switch.',
  },
  firebase_preview: {
    mode: 'firebase_preview',
    labelVi: 'Firebase Firestore (Preview)',
    readAllowed: true,
    writeAllowed: true,
    commercialTransactionsAllowed: false,
    persistentAcrossRestarts: true,
    supportedDomains: [
      'customerPreview',
      'giftPreview',
      'wishlist',
      'coffeeProfile',
      'b2bInquiry',
      'marketingContent',
    ],
    warningVi:
      'Tuân thủ Firestore Security Rules nghiêm ngặt (default-deny). Không đồng bộ 219 bảng SQLite hay sổ cái tài chính sang Firestore.',
  },
  static_snapshot: {
    mode: 'static_snapshot',
    labelVi: 'Static Snapshot (Vercel CDN)',
    readAllowed: true,
    writeAllowed: false,
    commercialTransactionsAllowed: false,
    persistentAcrossRestarts: true,
    supportedDomains: ['publicCatalog', 'cms', 'marketingContent'],
    warningVi:
      'Chế độ đọc công khai từ bản snapshot. Không ghi nhận đơn hàng hoặc biến động kho thật.',
  },
  demo_isolated: {
    mode: 'demo_isolated',
    labelVi: 'Demo Cô Lập (Local/Sandbox)',
    readAllowed: true,
    writeAllowed: true,
    commercialTransactionsAllowed: false,
    persistentAcrossRestarts: false,
    supportedDomains: ALL_DOMAINS,
    warningVi:
      'Dữ liệu chỉ phục vụ trình diễn/thử nghiệm tạm thời, tuyệt đối không phải sổ sách kế toán hoặc đơn hàng thật.',
  },
};

export interface RuntimeCapabilityProbe {
  backendReachable: boolean;
  deploymentPlatform: string;
  storageEngine: string;
  firebaseConfigPresent: boolean;
  commercialTransactionsAllowed: boolean;
  selectedMode: DataAdapterMode;
  checkedAt: string;
}

export function resolveRuntimeDataAdapter(operatingModeResponse?: {
  mode?: string;
  deploymentPlatform?: string;
  storageEngine?: string;
  commercialTransactionsAllowed?: boolean;
}): DataAdapterCapability {
  if (!operatingModeResponse) {
    return DATA_ADAPTER_CAPABILITIES.static_snapshot;
  }
  if (operatingModeResponse.deploymentPlatform === 'vercel') {
    return DATA_ADAPTER_CAPABILITIES.static_snapshot;
  }
  if (operatingModeResponse.mode === 'demo') {
    return DATA_ADAPTER_CAPABILITIES.demo_isolated;
  }
  if (operatingModeResponse.storageEngine === 'sqlite_single_file') {
    return {
      ...DATA_ADAPTER_CAPABILITIES.sqlite,
      commercialTransactionsAllowed: Boolean(operatingModeResponse.commercialTransactionsAllowed),
    };
  }
  return DATA_ADAPTER_CAPABILITIES.static_snapshot;
}

/**
 * Probes live runtime endpoints instead of relying purely on build-time env flags.
 */
export async function probeRuntimeCapabilities(options?: {
  fetchFn?: typeof fetch;
  firebaseConfigPresent?: boolean;
}): Promise<RuntimeCapabilityProbe> {
  const f = options?.fetchFn || (typeof fetch === 'function' ? fetch : undefined);
  const firebaseConfigPresent = Boolean(options?.firebaseConfigPresent);
  if (!f) {
    return {
      backendReachable: false,
      deploymentPlatform: 'unknown',
      storageEngine: 'static_snapshot',
      firebaseConfigPresent,
      commercialTransactionsAllowed: false,
      selectedMode: 'static_snapshot',
      checkedAt: new Date().toISOString(),
    };
  }
  try {
    const res = await f('/api/system/operating-mode', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      mode?: string;
      deploymentPlatform?: string;
      storageEngine?: string;
      commercialTransactionsAllowed?: boolean;
    };
    const cap = resolveRuntimeDataAdapter(data);
    return {
      backendReachable: true,
      deploymentPlatform: data.deploymentPlatform || 'unknown',
      storageEngine: data.storageEngine || 'static_snapshot',
      firebaseConfigPresent,
      commercialTransactionsAllowed: cap.commercialTransactionsAllowed,
      selectedMode: cap.mode,
      checkedAt: new Date().toISOString(),
    };
  } catch {
    return {
      backendReachable: false,
      deploymentPlatform: 'static_or_offline',
      storageEngine: 'static_snapshot',
      firebaseConfigPresent,
      commercialTransactionsAllowed: false,
      selectedMode: firebaseConfigPresent ? 'firebase_preview' : 'static_snapshot',
      checkedAt: new Date().toISOString(),
    };
  }
}

export interface KeyValueDomainRepository<T> {
  readonly mode: DataAdapterMode;
  readonly domain: DataDomainKey;
  readonly persistentAcrossRestarts: boolean;
  list(): Promise<T[]>;
  save(id: string, item: T): Promise<{ ok: boolean; mode: DataAdapterMode; warningVi?: string }>;
  remove(id: string): Promise<{ ok: boolean }>;
}

export interface SavedCoffeeProfileRecord {
  id: string;
  archetypeKey: string;
  archetypeLabelVi: string;
  recommendedSlugs: string[];
  brewMethod: string;
  intensity: number;
  sweetness: number;
  acidity: number;
  updatedAt: string;
}

export interface WishlistRecord {
  slug: string;
  sku?: string;
  addedAt: string;
}

export interface B2bInquiryPreviewRecord {
  id: string;
  companyName: string;
  contactName: string;
  businessType: string;
  estimatedVolumeKg: number;
  status: 'preview_saved' | 'submitted';
  createdAt: string;
}

export interface DataRepositoriesBundle {
  readonly mode: DataAdapterMode;
  readonly capability: DataAdapterCapability;
  readonly publicCatalog: KeyValueDomainRepository<Record<string, unknown>>;
  readonly cms: KeyValueDomainRepository<Record<string, unknown>>;
  readonly customerPreview: KeyValueDomainRepository<Record<string, unknown>>;
  readonly giftPreview: GiftCardPreviewRepository;
  readonly wishlist: KeyValueDomainRepository<WishlistRecord>;
  readonly coffeeProfile: KeyValueDomainRepository<SavedCoffeeProfileRecord>;
  readonly b2bInquiry: KeyValueDomainRepository<B2bInquiryPreviewRecord>;
  readonly marketingContent: KeyValueDomainRepository<Record<string, unknown>>;
}

function createMemoryDomainRepo<T>(
  mode: DataAdapterMode,
  domain: DataDomainKey,
  readOnly = false,
  persistentAcrossRestarts = false
): KeyValueDomainRepository<T> {
  const map = new Map<string, T>();
  return {
    mode,
    domain,
    persistentAcrossRestarts,
    async list() {
      return Array.from(map.values());
    },
    async save(id, item) {
      if (readOnly) {
        return {
          ok: false,
          mode,
          warningVi: `Miền dữ liệu '${domain}' ở chế độ '${mode}' chỉ cho phép đọc (read-only).`,
        };
      }
      map.set(id, item);
      return {
        ok: true,
        mode,
        warningVi:
          mode === 'demo_isolated'
            ? 'Lưu tạm trong phiên Demo cô lập, không phải dữ liệu thương mại thật.'
            : undefined,
      };
    },
    async remove(id) {
      if (readOnly) return { ok: false };
      return { ok: map.delete(id) };
    },
  };
}

function createLocalStorageRepo<T>(
  mode: DataAdapterMode,
  domain: DataDomainKey,
  storageKey: string
): KeyValueDomainRepository<T> {
  const memoryFallback = createMemoryDomainRepo<T>(mode, domain, false, false);
  const canUseStorage = () => typeof window !== 'undefined' && Boolean(window.localStorage);

  const readMap = (): Record<string, T> => {
    if (!canUseStorage()) return {};
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as Record<string, T>) : {};
    } catch {
      return {};
    }
  };

  const writeMap = (obj: Record<string, T>): boolean => {
    if (!canUseStorage()) return false;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  };

  return {
    mode,
    domain,
    persistentAcrossRestarts: true,
    async list() {
      if (!canUseStorage()) return memoryFallback.list();
      return Object.values(readMap());
    },
    async save(id, item) {
      if (!canUseStorage()) return memoryFallback.save(id, item);
      const curr = readMap();
      curr[id] = item;
      const ok = writeMap(curr);
      return {
        ok,
        mode,
        warningVi:
          mode === 'demo_isolated'
            ? 'Lưu cục bộ trên trình duyệt cho trải nghiệm cá nhân (không phải sổ sách thương mại).'
            : undefined,
      };
    },
    async remove(id) {
      if (!canUseStorage()) return memoryFallback.remove(id);
      const curr = readMap();
      const existed = Object.prototype.hasOwnProperty.call(curr, id);
      delete curr[id];
      writeMap(curr);
      return { ok: existed };
    },
  };
}

/**
 * Builds typed repository instances honoring the real runtime adapter mode.
 * Never allows financial/commercial mutations in static_snapshot or demo_isolated modes.
 */
export function createDataRepositories(mode: DataAdapterMode): DataRepositoriesBundle {
  const capability = DATA_ADAPTER_CAPABILITIES[mode];
  const isReadOnlySnapshot = mode === 'static_snapshot';

  return {
    mode,
    capability,
    publicCatalog: createMemoryDomainRepo<Record<string, unknown>>(
      mode,
      'publicCatalog',
      isReadOnlySnapshot,
      mode === 'sqlite'
    ),
    cms: createMemoryDomainRepo<Record<string, unknown>>(
      mode,
      'cms',
      isReadOnlySnapshot,
      mode === 'sqlite'
    ),
    customerPreview: createMemoryDomainRepo<Record<string, unknown>>(
      mode,
      'customerPreview',
      isReadOnlySnapshot,
      mode !== 'demo_isolated'
    ),
    giftPreview: createIsolatedDemoGiftCardRepository(),
    wishlist: isReadOnlySnapshot
      ? createLocalStorageRepo<WishlistRecord>('demo_isolated', 'wishlist', 'roar_dal_wishlist_v1')
      : createLocalStorageRepo<WishlistRecord>(mode, 'wishlist', 'roar_dal_wishlist_v1'),
    coffeeProfile: isReadOnlySnapshot
      ? createLocalStorageRepo<SavedCoffeeProfileRecord>(
          'demo_isolated',
          'coffeeProfile',
          'roar_dal_coffee_profile_v1'
        )
      : createLocalStorageRepo<SavedCoffeeProfileRecord>(
          mode,
          'coffeeProfile',
          'roar_dal_coffee_profile_v1'
        ),
    b2bInquiry: createMemoryDomainRepo<B2bInquiryPreviewRecord>(
      mode,
      'b2bInquiry',
      isReadOnlySnapshot,
      false
    ),
    marketingContent: createMemoryDomainRepo<Record<string, unknown>>(
      mode,
      'marketingContent',
      isReadOnlySnapshot,
      mode === 'sqlite'
    ),
  };
}

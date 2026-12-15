export interface OfflinePosQueuedReceipt {
  id: string;
  tempCode: string;
  queuedAt: string;
  warehouseId: string;
  warehouseName: string;
  customerName: string;
  memberId?: string;
  promoId?: string;
  pointsToRedeem: number;
  voucherCode?: string;
  cashVnd: number;
  bankVnd: number;
  totalEstimateVnd: number;
  lines: Array<{
    sku: string;
    productName: string;
    unit: string;
    qty: number;
    unitPriceVnd: number;
  }>;
  lastError?: string;
}

const STORAGE_KEY = 'kova_offline_pos_queue_v1';
const SIM_OFFLINE_KEY = 'kova_offline_pos_sim_v1';
const EVENT_NAME = 'kova-offline-pos-queue-changed';

export function readOfflinePosQueue(): OfflinePosQueuedReceipt[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflinePosQueuedReceipt[]) : [];
  } catch {
    return [];
  }
}

export function writeOfflinePosQueue(items: OfflinePosQueuedReceipt[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 100)));
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueOfflinePosReceipt(
  item: Omit<OfflinePosQueuedReceipt, 'id' | 'tempCode' | 'queuedAt'>
): OfflinePosQueuedReceipt {
  const current = readOfflinePosQueue();
  const created: OfflinePosQueuedReceipt = {
    ...item,
    id: `off_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    tempCode: `OFF-${new Date().toISOString().slice(5, 10).replace('-', '')}-${String(current.length + 1).padStart(3, '0')}`,
    queuedAt: new Date().toISOString(),
  };
  writeOfflinePosQueue([created, ...current]);
  return created;
}

export function removeOfflinePosReceipt(id: string): OfflinePosQueuedReceipt[] {
  const next = readOfflinePosQueue().filter((x) => x.id !== id);
  writeOfflinePosQueue(next);
  return next;
}

export function updateOfflinePosReceiptError(id: string, lastError: string): OfflinePosQueuedReceipt[] {
  const next = readOfflinePosQueue().map((x) => (x.id === id ? { ...x, lastError } : x));
  writeOfflinePosQueue(next);
  return next;
}

export function readOfflineSimMode(): boolean {
  try {
    return window.localStorage.getItem(SIM_OFFLINE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setOfflineSimMode(enabled: boolean): void {
  try {
    window.localStorage.setItem(SIM_OFFLINE_KEY, enabled ? '1' : '0');
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore
  }
}

export function subscribeOfflinePosQueue(cb: () => void): () => void {
  window.addEventListener(EVENT_NAME, cb);
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener(EVENT_NAME, cb);
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

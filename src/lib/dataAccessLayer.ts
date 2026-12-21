/**
 * ROAR DOS 4.0 Alpha 6 — Cloud Preview Data Adapter Layer
 *
 * Explicitly separates the 4 runtime data modes so preview/demo records never
 * masquerade as commercial production transactions:
 * - sqlite: Live Node.js + Express + single-file SQLite (development or persistent-disk server)
 * - firebase_preview: Authenticated Firebase/Firestore preview records (strict rules)
 * - static_snapshot: Read-only dist/roar-snapshot.json served via Vercel CDN
 * - demo_isolated: Client-side isolated preview/demo sandbox (never commercial ledger)
 */

export type DataAdapterMode = 'sqlite' | 'firebase_preview' | 'static_snapshot' | 'demo_isolated';

export interface DataAdapterCapability {
  mode: DataAdapterMode;
  labelVi: string;
  readAllowed: boolean;
  writeAllowed: boolean;
  commercialTransactionsAllowed: boolean;
  persistentAcrossRestarts: boolean;
  warningVi?: string;
}

export const DATA_ADAPTER_CAPABILITIES: Record<DataAdapterMode, DataAdapterCapability> = {
  sqlite: {
    mode: 'sqlite',
    labelVi: 'SQLite (Node/Express)',
    readAllowed: true,
    writeAllowed: true,
    commercialTransactionsAllowed: false,
    persistentAcrossRestarts: true,
    warningVi: 'Chỉ cho phép giao dịch thương mại thật khi ROAR_DATA_DIR bền vững, AUTH_SECRET mạnh và khóa demo switch.',
  },
  firebase_preview: {
    mode: 'firebase_preview',
    labelVi: 'Firebase Firestore (Preview)',
    readAllowed: true,
    writeAllowed: true,
    commercialTransactionsAllowed: false,
    persistentAcrossRestarts: true,
    warningVi: 'Tuân thủ Firestore Security Rules nghiêm ngặt (default-deny). Không lưu công nợ hoặc giao dịch thương mại khi chưa duyệt quy trình.',
  },
  static_snapshot: {
    mode: 'static_snapshot',
    labelVi: 'Static Snapshot (Vercel CDN)',
    readAllowed: true,
    writeAllowed: false,
    commercialTransactionsAllowed: false,
    persistentAcrossRestarts: true,
    warningVi: 'Chế độ đọc công khai từ bản snapshot. Không ghi nhận đơn hàng hoặc biến động kho thật.',
  },
  demo_isolated: {
    mode: 'demo_isolated',
    labelVi: 'Demo Cô Lập (Local/Sandbox)',
    readAllowed: true,
    writeAllowed: true,
    commercialTransactionsAllowed: false,
    persistentAcrossRestarts: false,
    warningVi: 'Dữ liệu chỉ phục vụ trình diễn/thử nghiệm tạm thời, tuyệt đối không phải sổ sách kế toán hoặc đơn hàng thật.',
  },
};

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

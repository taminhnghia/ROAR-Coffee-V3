import {
  connectGoogleWorkspace,
  getWorkspaceAccessToken,
  setWorkspaceAccessToken,
} from '../firebase';
import type { ErpSuiteState } from '../types/erpTypes';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3/files';
const NEXO_BACKUP_FOLDER_NAME = 'ROAR Coffee ERP Backup';

export interface DriveBackupFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

async function driveFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });
  if (res.status === 401) {
    // Access token expired; clear in-memory cache so UI prompts reconnect cleanly
    setWorkspaceAccessToken(null);
    throw new Error('Phiên kết nối Google Drive đã hết hạn. Vui lòng bấm Kết nối lại Google Drive.');
  }
  return res;
}

export async function ensureDriveAccessToken(interactive = true): Promise<string> {
  const existing = getWorkspaceAccessToken();
  if (existing) return existing;
  if (!interactive) {
    throw new Error('Chưa kết nối Google Drive.');
  }
  return connectGoogleWorkspace();
}

export async function ensureNexoBackupFolder(token: string): Promise<{ id: string; name: string }> {
  const escaped = NEXO_BACKUP_FOLDER_NAME.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `name = '${escaped}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await driveFetch(
    `${DRIVE_API_BASE}?q=${q}&fields=files(id,name)&pageSize=5`,
    token
  );
  if (!searchRes.ok) {
    const errText = await searchRes.text().catch(() => '');
    throw new Error(`Không thể đọc thư mục Google Drive (${searchRes.status}). ${errText.slice(0, 120)}`);
  }
  const searchData = (await searchRes.json()) as { files?: Array<{ id: string; name: string }> };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0];
  }

  const createRes = await driveFetch(`${DRIVE_API_BASE}?fields=id,name`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: NEXO_BACKUP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(`Không thể tạo thư mục sao lưu trên Drive (${createRes.status}). ${errText.slice(0, 120)}`);
  }
  return (await createRes.json()) as { id: string; name: string };
}

async function uploadMultipartToFolder(
  token: string,
  folderId: string,
  fileName: string,
  mimeType: string,
  content: string,
  description: string
): Promise<DriveBackupFileItem> {
  const boundary = `nexo_drive_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadata = {
    name: fileName,
    parents: [folderId],
    mimeType,
    description,
  };
  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${mimeType}; charset=UTF-8`,
    '',
    content,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    token,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Tải tệp lên Google Drive thất bại (${res.status}). ${errText.slice(0, 140)}`);
  }
  return (await res.json()) as DriveBackupFileItem;
}

export async function listDriveBackups(token: string): Promise<{
  folderId: string;
  folderName: string;
  files: DriveBackupFileItem[];
}> {
  const folder = await ensureNexoBackupFolder(token);
  const q = encodeURIComponent(`'${folder.id}' in parents and trashed = false`);
  const res = await driveFetch(
    `${DRIVE_API_BASE}?q=${q}&orderBy=modifiedTime desc&pageSize=25&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)`,
    token
  );
  if (!res.ok) {
    throw new Error(`Không thể tải danh sách tệp sao lưu Drive (${res.status}).`);
  }
  const data = (await res.json()) as { files?: DriveBackupFileItem[] };
  return {
    folderId: folder.id,
    folderName: folder.name,
    files: data.files || [],
  };
}

export async function uploadErpJsonBackupToDrive(
  token: string,
  state: ErpSuiteState,
  actorName: string
): Promise<DriveBackupFileItem> {
  const folder = await ensureNexoBackupFolder(token);
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const fileName = `ROAR_Coffee_ERP_Backup_${stamp}.json`;
  const snapshot = {
    schemaVersion: 'nexo-erp-backup-v1',
    exportedAt: new Date().toISOString(),
    exportedBy: actorName,
    summary: {
      salesOrders: (state.salesOrders || []).length,
      purchaseOrders: (state.rfqs || []).length,
      warehouseTransfers: (state.warehouseTransfers || []).length,
      stockLots: (state.stockLots || []).length,
      debtEntries: (state.debtEntries || []).length,
      journalEntries: (state.journalEntries || []).length,
      cashTransactions: (state.cashTransactions || []).length,
    },
    state,
  };
  return uploadMultipartToFolder(
    token,
    folder.id,
    fileName,
    'application/json',
    JSON.stringify(snapshot, null, 2),
    `Bản sao lưu dữ liệu NEXO ERP bởi ${actorName}`
  );
}

export async function uploadPrintableDocumentToDrive(
  token: string,
  docTitle: string,
  fullHtml: string
): Promise<DriveBackupFileItem> {
  const folder = await ensureNexoBackupFolder(token);
  const cleanName = docTitle
    .replace(/[^a-zA-Z0-9_\-\u00C0-\u1EF9 ]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 72);
  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `${cleanName || 'NEXO_ChungTu'}_${stamp}.html`;
  return uploadMultipartToFolder(
    token,
    folder.id,
    fileName,
    'text/html',
    fullHtml,
    `Chứng từ in NEXO ERP: ${docTitle}`
  );
}

export function formatDriveFileSize(rawBytes?: string): string {
  const n = Number(rawBytes || 0);
  if (!Number.isFinite(n) || n <= 0) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

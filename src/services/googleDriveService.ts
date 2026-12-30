export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  size?: number;
  modifiedTime?: string;
  parents?: string[];
}

export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
export const DRIVE_PDF_MIME = 'application/pdf';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const TOKEN_CACHE_KEY = 'pharmacore90_gdrive_token_v1';

interface CachedDriveToken {
  accessToken: string;
  expiresAt: number;
  clientId: string;
}

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GisTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

let gisScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-gis-client="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Google認証スクリプトの読み込みに失敗しました。')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.gisClient = 'true';
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Google認証スクリプトの読み込みに失敗しました。通信環境をご確認ください。'));
    };
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

export function getCachedDriveToken(clientId: string): string | null {
  if (!clientId.trim()) return null;
  try {
    const raw = sessionStorage.getItem(TOKEN_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedDriveToken;
    if (parsed.clientId !== clientId.trim()) return null;
    // 60秒の安全マージン
    if (Date.now() >= parsed.expiresAt - 60_000) {
      sessionStorage.removeItem(TOKEN_CACHE_KEY);
      return null;
    }
    return parsed.accessToken;
  } catch {
    return null;
  }
}

export function clearCachedDriveToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_CACHE_KEY);
  } catch {
    // ignore
  }
}

export async function requestGoogleDriveToken(
  clientId: string,
  forceAccountSelect = false
): Promise<string> {
  const trimmedId = clientId.trim();
  if (!trimmedId) {
    throw new Error('Google OAuth クライアントIDが設定されていません。');
  }

  if (!forceAccountSelect) {
    const cached = getCachedDriveToken(trimmedId);
    if (cached) return cached;
  }

  await loadGoogleIdentityScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth クライアントの初期化に失敗しました。');
  }

  return new Promise<string>((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: trimmedId,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(
              resp.error_description ||
                resp.error ||
                'Googleドライブへのアクセス許可が得られませんでした。'
            )
          );
          return;
        }
        const expiresInSec = Number(resp.expires_in) || 3500;
        const cacheEntry: CachedDriveToken = {
          accessToken: resp.access_token,
          expiresAt: Date.now() + expiresInSec * 1000,
          clientId: trimmedId,
        };
        try {
          sessionStorage.setItem(TOKEN_CACHE_KEY, JSON.stringify(cacheEntry));
        } catch {
          // ignore
        }
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('Googleログイン画面が閉じられました。'));
        } else if (err?.type === 'popup_failed_to_open') {
          reject(new Error('ログイン用ポップアップがブロックされました。Safariのポップアップブロックを許可してください。'));
        } else {
          reject(new Error(err?.message || 'Google認証中にエラーが発生しました。'));
        }
      },
    });

    tokenClient.requestAccessToken({ prompt: forceAccountSelect ? 'select_account' : '' });
  });
}

async function driveGetJson<T>(accessToken: string, url: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401 || res.status === 403) {
    clearCachedDriveToken();
    const errBody = await res.text().catch(() => '');
    if (res.status === 403 && errBody.includes('accessNotConfigured')) {
      throw new Error(
        'Google Cloud プロジェクトで「Google Drive API」がまだ有効化されていません。ガイドの手順2のリンクから「有効にする」を押してください。'
      );
    }
    throw new Error('Googleドライブの認証セッションが切れました。もう一度「Googleドライブに接続」を押してください。');
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive API エラー (${res.status}): ${errText.slice(0, 180)}`);
  }

  return (await res.json()) as T;
}

interface DriveListResponse {
  files?: Array<{
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    modifiedTime?: string;
    parents?: string[];
  }>;
}

function mapDriveFiles(files: DriveListResponse['files']): DriveItem[] {
  return (files || []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    size: f.size ? Number(f.size) : undefined,
    modifiedTime: f.modifiedTime,
    parents: f.parents,
  }));
}

/**
 * GoodNotes の自動バックアップ先フォルダ（「GoodNotes」「Goodnotes」を含むフォルダ）を自動検索する
 */
export async function findGoodNotesRootFolders(accessToken: string): Promise<DriveItem[]> {
  const q =
    "mimeType = 'application/vnd.google-apps.folder' and trashed = false and (name contains 'GoodNotes' or name contains 'Goodnotes')";
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,modifiedTime,parents)',
    orderBy: 'modifiedTime desc',
    pageSize: '20',
  });
  const data = await driveGetJson<DriveListResponse>(
    accessToken,
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`
  );
  return mapDriveFiles(data.files);
}

/**
 * 指定したフォルダ（または 'root'）直下のサブフォルダ＋PDFファイル一覧を取得する
 */
export async function listDriveFolderItems(
  accessToken: string,
  folderId: string
): Promise<DriveItem[]> {
  const safeId = folderId.replace(/'/g, '');
  const q = `'${safeId}' in parents and trashed = false and (mimeType = 'application/vnd.google-apps.folder' or mimeType = 'application/pdf')`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,size,modifiedTime,parents)',
    orderBy: 'folder,modifiedTime desc',
    pageSize: '100',
  });
  const data = await driveGetJson<DriveListResponse>(
    accessToken,
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`
  );
  return mapDriveFiles(data.files);
}

/**
 * 最近更新されたPDF一覧（またはキーワード検索結果）を取得する
 */
export async function listRecentOrSearchedPdfs(
  accessToken: string,
  searchQuery?: string
): Promise<DriveItem[]> {
  const escaped = (searchQuery || '').trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = escaped
    ? `mimeType = 'application/pdf' and trashed = false and name contains '${escaped}'`
    : `mimeType = 'application/pdf' and trashed = false`;

  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,size,modifiedTime,parents)',
    orderBy: 'modifiedTime desc',
    pageSize: '50',
  });
  const data = await driveGetJson<DriveListResponse>(
    accessToken,
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`
  );
  return mapDriveFiles(data.files);
}

/**
 * Google ドライブ上の PDF をブラウザへ直接ダウンロードし File オブジェクトに変換する
 */
export async function downloadDrivePdfAsFile(
  accessToken: string,
  item: Pick<DriveItem, 'id' | 'name'>
): Promise<File> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(item.id)}?alt=media`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401 || res.status === 403) {
    clearCachedDriveToken();
    throw new Error('Googleドライブの認証セッションが切れました。再接続してからお試しください。');
  }
  if (!res.ok) {
    throw new Error(`PDFのダウンロードに失敗しました (${res.status}): ${item.name}`);
  }

  const blob = await res.blob();
  const cleanName = item.name.toLowerCase().endsWith('.pdf') ? item.name : `${item.name}.pdf`;
  return new File([blob], cleanName, { type: 'application/pdf' });
}

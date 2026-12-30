import { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  Folder,
  FileText,
  RefreshCw,
  Search,
  CheckSquare,
  Square,
  ChevronRight,
  Clock,
  ExternalLink,
  Copy,
  CheckCircle2,
  Loader2,
  LogOut,
  AlertCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  DRIVE_FOLDER_MIME,
  clearCachedDriveToken,
  findGoodNotesRootFolders,
  getCachedDriveToken,
  listDriveFolderItems,
  listRecentOrSearchedPdfs,
  requestGoogleDriveToken,
  type DriveItem,
} from '../services/googleDriveService';

interface GoogleDriveBrowserPanelProps {
  googleClientId: string;
  onSaveClientId: (clientId: string) => void;
  selectedDriveItems: DriveItem[];
  onChangeSelectedItems: (items: DriveItem[], accessToken: string) => void;
  onDownloadSingleForPageRange?: (item: DriveItem, accessToken: string) => Promise<void>;
}

type BrowseTab = 'recent' | 'goodnotes' | 'mydrive';

interface Breadcrumb {
  id: string;
  name: string;
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'たった今';
  if (diffMin < 60) return `${diffMin}分前`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}時間前`;
  return date.toLocaleDateString('ja-JP', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function GoogleDriveBrowserPanel({
  googleClientId,
  onSaveClientId,
  selectedDriveItems,
  onChangeSelectedItems,
  onDownloadSingleForPageRange,
}: GoogleDriveBrowserPanelProps) {
  const [draftClientId, setDraftClientId] = useState(googleClientId);
  const [showSetupSteps, setShowSetupSteps] = useState(!googleClientId.trim());
  const [copiedOrigin, setCopiedOrigin] = useState(false);

  const [accessToken, setAccessToken] = useState<string | null>(() =>
    getCachedDriveToken(googleClientId)
  );
  const [connecting, setConnecting] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [downloadingRangeId, setDownloadingRangeId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [browseTab, setBrowseTab] = useState<BrowseTab>('recent');
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>([]);
  const [items, setItems] = useState<DriveItem[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');

  const currentOrigin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://shanggangzhongtai-tech.github.io';

  useEffect(() => {
    setDraftClientId(googleClientId);
    const cached = getCachedDriveToken(googleClientId);
    setAccessToken(cached);
  }, [googleClientId]);

  const loadTabRoot = useCallback(
    async (token: string, tab: BrowseTab, query = '') => {
      setLoadingList(true);
      setErrorMsg(null);
      try {
        if (query.trim()) {
          const found = await listRecentOrSearchedPdfs(token, query.trim());
          setItems(found);
          setBreadcrumbs([{ id: 'search', name: `検索: "${query.trim()}"` }]);
          return;
        }

        if (tab === 'recent') {
          const recent = await listRecentOrSearchedPdfs(token);
          setItems(recent);
          setBreadcrumbs([]);
        } else if (tab === 'goodnotes') {
          const gnFolders = await findGoodNotesRootFolders(token);
          if (gnFolders.length === 1) {
            const children = await listDriveFolderItems(token, gnFolders[0].id);
            setBreadcrumbs([{ id: gnFolders[0].id, name: gnFolders[0].name }]);
            setItems(children);
          } else if (gnFolders.length > 1) {
            setBreadcrumbs([{ id: 'gn-roots', name: 'GoodNotes フォルダ一覧' }]);
            setItems(gnFolders);
          } else {
            // GoodNotes フォルダがまだない場合はマイドライブルートを表示
            const rootItems = await listDriveFolderItems(token, 'root');
            setBreadcrumbs([{ id: 'root', name: 'マイドライブ（GoodNotesフォルダ未検出）' }]);
            setItems(rootItems);
          }
        } else {
          const rootItems = await listDriveFolderItems(token, 'root');
          setBreadcrumbs([{ id: 'root', name: 'マイドライブ' }]);
          setItems(rootItems);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Googleドライブの読み込みに失敗しました。';
        setErrorMsg(msg);
        if (msg.includes('認証セッションが切れました')) {
          setAccessToken(null);
        }
      } finally {
        setLoadingList(false);
      }
    },
    []
  );

  useEffect(() => {
    if (accessToken) {
      void loadTabRoot(accessToken, browseTab, activeSearch);
    }
  }, [accessToken, browseTab, activeSearch, loadTabRoot]);

  const handleConnect = async (forceSelect = false) => {
    setErrorMsg(null);
    const targetClientId = draftClientId.trim() || googleClientId.trim();
    if (!targetClientId) {
      setErrorMsg('Google OAuth クライアントIDを入力してください。');
      return;
    }
    if (targetClientId !== googleClientId) {
      onSaveClientId(targetClientId);
    }

    setConnecting(true);
    try {
      const token = await requestGoogleDriveToken(targetClientId, forceSelect);
      setAccessToken(token);
      setShowSetupSteps(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Googleドライブへの接続に失敗しました。');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    clearCachedDriveToken();
    setAccessToken(null);
    setItems([]);
    onChangeSelectedItems([], '');
  };

  const handleOpenFolder = async (folder: DriveItem) => {
    if (!accessToken) return;
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const children = await listDriveFolderItems(accessToken, folder.id);
      setBreadcrumbs((prev) => [...prev.filter((b) => b.id !== 'gn-roots'), { id: folder.id, name: folder.name }]);
      setItems(children);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'フォルダを開けませんでした。');
    } finally {
      setLoadingList(false);
    }
  };

  const handleBreadcrumbClick = async (idx: number) => {
    if (!accessToken) return;
    const target = breadcrumbs[idx];
    if (!target || target.id === 'search') return;
    if (target.id === 'gn-roots') {
      await loadTabRoot(accessToken, 'goodnotes');
      return;
    }
    setLoadingList(true);
    try {
      const children = await listDriveFolderItems(accessToken, target.id);
      setBreadcrumbs((prev) => prev.slice(0, idx + 1));
      setItems(children);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'フォルダの移動に失敗しました。');
    } finally {
      setLoadingList(false);
    }
  };

  const toggleSelectPdf = (pdf: DriveItem) => {
    if (!accessToken) return;
    const exists = selectedDriveItems.some((i) => i.id === pdf.id);
    const next = exists
      ? selectedDriveItems.filter((i) => i.id !== pdf.id)
      : [...selectedDriveItems, pdf];
    onChangeSelectedItems(next, accessToken);
  };

  const handleCopyOrigin = async () => {
    try {
      await navigator.clipboard.writeText(currentOrigin);
      setCopiedOrigin(true);
      window.setTimeout(() => setCopiedOrigin(false), 2000);
    } catch {
      // ignore
    }
  };

  // =========================================================================
  // STATE A: NOT CONFIGURED OR NOT CONNECTED
  // =========================================================================
  if (!accessToken) {
    return (
      <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/60 via-white to-sky-50/60 p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                GoodNotes × Google ドライブ 自動バックアップ連携
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                GoodNotes で書くだけで自動同期される Google ドライブ内の PDF を、共有操作ゼロでこの画面から直接開いて取り込めます（読み取り専用・安全接続）。
              </p>
            </div>
          </div>
          {googleClientId.trim() && (
            <button
              type="button"
              onClick={() => setShowSetupSteps((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 shrink-0 cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              設定手順
              {showSetupSteps ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          )}
        </div>

        {/* First-time setup guide */}
        {showSetupSteps && (
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 text-xs">
            <div className="font-bold text-slate-900">初回のみ3分セットアップ手順</div>
            <ol className="list-decimal list-inside space-y-2 text-slate-700 leading-relaxed">
              <li>
                <strong>GoodNotes側</strong>：右上の歯車⚙️ →「クラウドとバックアップ」→「<strong>自動バックアップ</strong>」をONにし、保存先「<strong>Google ドライブ</strong>」・ファイル形式「<strong>PDF</strong>」に設定
              </li>
              <li>
                <a
                  href="https://console.cloud.google.com/apis/library/drive.googleapis.com"
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-teal-700 underline inline-flex items-center gap-0.5"
                >
                  Google Cloud Console（Google Drive API）
                  <ExternalLink className="h-3 w-3" />
                </a>{' '}
                を開き、プロジェクトを作成（または選択）して「<strong>有効にする</strong>」を押す
              </li>
              <li>
                <a
                  href="https://console.cloud.google.com/apis/credentials/consent"
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-teal-700 underline inline-flex items-center gap-0.5"
                >
                  OAuth同意画面
                  <ExternalLink className="h-3 w-3" />
                </a>{' '}
                で自分のGoogleアドレスをテストユーザーに追加後、
                <a
                  href="https://console.cloud.google.com/apis/credentials/oauthclient"
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-teal-700 underline inline-flex items-center gap-0.5 ml-1"
                >
                  OAuth クライアント ID 作成
                  <ExternalLink className="h-3 w-3" />
                </a>{' '}
                で「<strong>ウェブ アプリケーション</strong>」を選択
              </li>
              <li>
                「<strong>承認済みの JavaScript 生成元</strong>」に下のURLを追加して作成し、発行された<strong>クライアントID</strong>を下欄に貼り付けます：
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50/70 p-2">
                  <code className="text-[11px] font-mono text-teal-950 truncate flex-1">{currentOrigin}</code>
                  <button
                    type="button"
                    onClick={() => void handleCopyOrigin()}
                    className="inline-flex items-center gap-1 rounded-md bg-teal-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-teal-700 shrink-0 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedOrigin ? 'コピー済' : 'URLコピー'}
                  </button>
                </div>
              </li>
            </ol>
          </div>
        )}

        {/* Client ID input + Connect button */}
        <div className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Google OAuth クライアントID（一度入力するとブラウザに保存されます）
            </label>
            <input
              type="text"
              value={draftClientId}
              onChange={(e) => setDraftClientId(e.target.value)}
              placeholder="1234567890-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <button
            type="button"
            disabled={connecting || !draftClientId.trim()}
            onClick={() => void handleConnect(false)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-teal-700 disabled:opacity-50 transition cursor-pointer"
          >
            {connecting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Google ドライブに接続中...
              </>
            ) : (
              <>
                <Cloud className="h-4 w-4" />
                Google ドライブに接続して GoodNotes の PDF を開く
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // STATE B: CONNECTED — IN-APP GOODNOTES DRIVE BROWSER
  // =========================================================================
  const folders = items.filter((i) => i.mimeType === DRIVE_FOLDER_MIME);
  const pdfs = items.filter((i) => i.mimeType !== DRIVE_FOLDER_MIME);

  return (
    <div className="rounded-2xl border border-teal-200 bg-white shadow-xs overflow-hidden space-y-0">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-teal-50/60 px-3.5 py-2.5">
        <div className="inline-flex rounded-lg border border-teal-200/80 bg-white p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => {
              setActiveSearch('');
              setSearchInput('');
              setBrowseTab('recent');
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition cursor-pointer ${
              browseTab === 'recent' && !activeSearch
                ? 'bg-teal-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="h-3 w-3" />
            最近同期されたPDF
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSearch('');
              setSearchInput('');
              setBrowseTab('goodnotes');
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition cursor-pointer ${
              browseTab === 'goodnotes' && !activeSearch
                ? 'bg-teal-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Folder className="h-3 w-3" />
            GoodNotesフォルダ
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSearch('');
              setSearchInput('');
              setBrowseTab('mydrive');
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition cursor-pointer ${
              browseTab === 'mydrive' && !activeSearch
                ? 'bg-teal-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            マイドライブ
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={loadingList}
            onClick={() => void loadTabRoot(accessToken, browseTab, activeSearch)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="最新の同期状態に更新"
          >
            <RefreshCw className={`h-3 w-3 ${loadingList ? 'animate-spin text-teal-600' : ''}`} />
            更新
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
            title="Googleドライブ接続を解除"
          >
            <LogOut className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Search bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setActiveSearch(searchInput.trim());
        }}
        className="flex items-center gap-2 border-b border-slate-100 px-3.5 py-2 bg-slate-50/50"
      >
        <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="GoodNotesのノート名・科目名でPDFを検索（Enterで検索）..."
          className="flex-1 bg-transparent text-xs text-slate-800 focus:outline-none"
        />
        {activeSearch && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setActiveSearch('');
            }}
            className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            クリア
          </button>
        )}
        <button
          type="submit"
          className="rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-700 cursor-pointer"
        >
          検索
        </button>
      </form>

      {/* Breadcrumbs */}
      {breadcrumbs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 bg-white px-3.5 py-1.5 text-[11px] text-slate-600">
          {breadcrumbs.map((b, idx) => (
            <span key={`${b.id}-${idx}`} className="inline-flex items-center gap-1">
              {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-400" />}
              <button
                type="button"
                onClick={() => void handleBreadcrumbClick(idx)}
                className={`hover:underline cursor-pointer ${
                  idx === breadcrumbs.length - 1 ? 'font-bold text-teal-800' : 'text-slate-600'
                }`}
              >
                {b.name}
              </button>
            </span>
          ))}
        </div>
      )}

      {/* File & Folder list */}
      <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
        {loadingList ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs font-semibold text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
            Google ドライブから GoodNotes の PDF を読み込んでいます...
          </div>
        ) : errorMsg ? (
          <div className="p-4 text-xs text-red-700 bg-red-50 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <p>{errorMsg}</p>
              <button
                type="button"
                onClick={() => void handleConnect(true)}
                className="rounded-lg bg-red-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
              >
                再接続する
              </button>
            </div>
          </div>
        ) : folders.length === 0 && pdfs.length === 0 ? (
          <div className="py-9 px-4 text-center text-xs text-slate-500">
            このフォルダ内に PDF が見つかりませんでした。GoodNotes の自動バックアップ形式が「PDF」になっているかご確認ください。
          </div>
        ) : (
          <>
            {folders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => void handleOpenFolder(folder)}
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-slate-50 transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Folder className="h-4 w-4 text-amber-500 fill-amber-100 shrink-0" />
                  <span className="text-xs font-bold text-slate-800 truncate">{folder.name}</span>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
              </button>
            ))}

            {pdfs.map((pdf) => {
              const checked = selectedDriveItems.some((i) => i.id === pdf.id);
              return (
                <div
                  key={pdf.id}
                  onClick={() => toggleSelectPdf(pdf)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 cursor-pointer transition ${
                    checked ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {checked ? (
                      <CheckSquare className="h-4 w-4 text-teal-600 shrink-0" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-300 shrink-0" />
                    )}
                    <FileText className="h-4 w-4 text-rose-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate">{pdf.name}</div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-2">
                        {pdf.modifiedTime && <span>更新: {formatRelativeTime(pdf.modifiedTime)}</span>}
                        {pdf.size ? <span>・ {formatBytes(pdf.size)}</span> : null}
                      </div>
                    </div>
                  </div>

                  {onDownloadSingleForPageRange && (
                    <button
                      type="button"
                      disabled={downloadingRangeId === pdf.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDownloadingRangeId(pdf.id);
                        void onDownloadSingleForPageRange(pdf, accessToken).finally(() =>
                          setDownloadingRangeId(null)
                        );
                      }}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:border-teal-400 hover:text-teal-700 shrink-0 cursor-pointer"
                      title="教科書PDFなどの一部ページ範囲だけ指定して読み込む"
                    >
                      {downloadingRangeId === pdf.id ? '読込中...' : 'ページ指定'}
                    </button>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* Selected status footer */}
      {selectedDriveItems.length > 0 && (
        <div className="flex items-center justify-between gap-2 border-t border-teal-200 bg-teal-50 px-3.5 py-2 text-xs">
          <span className="font-bold text-teal-900 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
            {selectedDriveItems.length}件の GoodNotes PDF を選択中
          </span>
          <button
            type="button"
            onClick={() => onChangeSelectedItems([], accessToken)}
            className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
          >
            選択クリア
          </button>
        </div>
      )}
    </div>
  );
}

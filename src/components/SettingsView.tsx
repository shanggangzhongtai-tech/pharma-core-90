import { useRef, useState } from 'react';
import {
  KeyRound,
  Save,
  Download,
  Upload,
  RotateCcw,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
  Compass,
  Trash2,
  Eraser,
  AlertTriangle,
  Cloud,
} from 'lucide-react';
import type { AppSettings } from '../types/pharma';
import {
  DEFAULT_SETTINGS,
  clearAllDataCompletely,
  clearAttemptsOnly,
  exportAllData,
  importAllData,
  resetToSampleData,
} from '../db/database';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onDataReloaded: () => Promise<void>;
}

export function SettingsView({ settings, onUpdateSettings, onDataReloaded }: SettingsViewProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmClearModal, setConfirmClearModal] = useState(false);
  const [alsoClearSettings, setAlsoClearSettings] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(draft);
    setStatusMsg('設定を保存しました。');
  };

  const handleExport = async () => {
    const json = await exportAllData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pharmacore90-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('全学習データのJSONバックアップをダウンロードしました。');
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importAllData(text);
      await onDataReloaded();
      setStatusMsg(`バックアップを復元しました（${res.unitCount}単元・${res.questionCount}問）。`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'インポートに失敗しました。');
    }
  };

  const handleCompleteReset = async () => {
    await clearAllDataCompletely(alsoClearSettings);
    if (alsoClearSettings) {
      onUpdateSettings(DEFAULT_SETTINGS);
      setDraft(DEFAULT_SETTINGS);
    }
    await onDataReloaded();
    setConfirmClearModal(false);
    setAlsoClearSettings(false);
    setStatusMsg(
      '完全初期化が完了しました。サンプルデータも含めすべて空（0件）になったため、ご自身のGoodNotes / PDF教材から真っさらな状態で始められます。'
    );
  };

  const handleClearAttemptsOnly = async () => {
    if (!window.confirm('登録済みの教材・本質・問題は残したまま、テスト成績と正答率履歴だけを初期化しますか？')) {
      return;
    }
    await clearAttemptsOnly();
    await onDataReloaded();
    setStatusMsg('テスト成績・正答率履歴を初期化しました。');
  };

  const handleResetToSample = async () => {
    if (!window.confirm('現在のデータを消去し、体験用の初期薬学サンプルデータ（8単元・16問）へ戻しますか？')) {
      return;
    }
    await resetToSampleData();
    await onDataReloaded();
    setStatusMsg('初期の薬学サンプルデータ（8単元・16問）へリセットしました。');
  };

  return (
    <div className="max-w-3xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">設定・AI連携 ＆ 初期化・データ管理</h1>
        <p className="text-sm text-slate-600 mt-1">
          Gemini API連携（GoodNotesの手書き・図表PDF解析）や、アプリの完全初期化・成績リセット・バックアップを行えます。
        </p>
      </div>

      {statusMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs sm:text-sm font-semibold text-teal-800">
          <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
          <span>{statusMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Gemini API Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900">Gemini API 自動解析・問題生成設定</h2>
          </div>

          <div className="rounded-xl border border-sky-100 bg-sky-50/70 p-3.5 flex items-start gap-2.5 text-xs text-sky-900">
            <ShieldCheck className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              APIキーはこのブラウザのローカルストレージにのみ保存され、外部サーバーへ流出することはありません。
              設定すると、GoodNotesから取り込んだ手書きスライド・図表・化学構造式PDFもマルチモーダルで高精度に解析できます。
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Gemini API Key（Google AI Studio で取得）
              </label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={draft.geminiApiKey}
                  onChange={(e) => setDraft({ ...draft, geminiApiKey: e.target.value })}
                  placeholder="AIzaSy..."
                  className="w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-11 py-2.5 text-sm font-mono text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">使用モデル</label>
              <select
                value={draft.geminiModel}
                onChange={(e) => setDraft({ ...draft, geminiModel: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800"
              >
                <option value="gemini-2.5-flash">gemini-2.5-flash（推奨：高速・GoodNotes画像＆長文PDFに最適）</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro（難関の複合実践問題・深い横断分析向け）</option>
                <option value="gemini-2.0-flash">gemini-2.0-flash（軽量・高速）</option>
              </select>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                <Cloud className="h-4 w-4 text-teal-600" />
                Google OAuth クライアントID（GoodNotes × Google ドライブ自動連携用）
              </label>
              <input
                type="text"
                value={draft.googleClientId}
                onChange={(e) => setDraft({ ...draft, googleClientId: e.target.value })}
                placeholder="1234567890-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                教材画面の「Googleドライブ自動連携」タブにある3分セットアップ手順からも設定できます。
              </p>
            </div>
          </div>
        </section>

        {/* Learning Rule Settings */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900">学習目標 ＆ 本質ファースト設定</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                国家試験 目標正答率（%）
              </label>
              <input
                type="number"
                min={65}
                max={100}
                value={draft.targetScore}
                onChange={(e) =>
                  setDraft({ ...draft, targetScore: Math.min(100, Math.max(65, Number(e.target.value) || 90)) })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-900"
              />
              <p className="text-[11px] text-slate-500 mt-1">推奨：90%（圧倒的余裕をもって合格圏へ）</p>
            </div>

            <div className="flex items-center">
              <label className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 cursor-pointer w-full">
                <input
                  type="checkbox"
                  checked={draft.requireEssenceBeforeTest}
                  onChange={(e) => setDraft({ ...draft, requireEssenceBeforeTest: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                <div>
                  <div className="text-xs font-bold text-teal-900">出題前に「本質確認」を必須にする</div>
                  <div className="text-[11px] text-teal-800/80 mt-0.5">
                    すべての対象単元の本質（なぜ・何のために学ぶか）を確認してから問題を開始します。
                  </div>
                </div>
              </label>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition cursor-pointer"
            >
              <Save className="h-4 w-4" />
              設定を保存する
            </button>
          </div>
        </section>
      </form>

      {/* Initialization / Reset Section */}
      <section className="rounded-2xl border border-rose-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <RotateCcw className="h-5 w-5 text-rose-600" />
          <h2 className="text-base font-bold text-slate-900">アプリの初期化・データリセット</h2>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          サンプルデータを全部消して自分のPDFだけでゼロから始めたい場合は「<strong>完全初期化</strong>」を、登録教材を残してスコアだけやり直したい場合は「<strong>テスト成績のみ初期化</strong>」をお使いください。
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setConfirmClearModal(true)}
            className="flex flex-col items-start gap-1.5 rounded-xl border-2 border-rose-200 bg-rose-50/70 p-4 text-left hover:border-rose-400 hover:bg-rose-50 transition cursor-pointer"
          >
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-700">
              <Trash2 className="h-4 w-4" />
              完全初期化（0件にする）
            </div>
            <p className="text-[11px] text-rose-900/80 leading-relaxed">
              サンプルも含め全単元・全問題・履歴を完全消去し、真っさらな状態から自分の教材だけで始めます。
            </p>
          </button>

          <button
            type="button"
            onClick={handleClearAttemptsOnly}
            className="flex flex-col items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-left hover:border-amber-400 hover:bg-amber-50 transition cursor-pointer"
          >
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800">
              <Eraser className="h-4 w-4" />
              テスト成績のみ初期化
            </div>
            <p className="text-[11px] text-amber-900/80 leading-relaxed">
              取り込んだPDF・単元・本質・問題は残し、受験履歴と正答率だけを0からやり直します。
            </p>
          </button>

          <button
            type="button"
            onClick={handleResetToSample}
            className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left hover:border-teal-300 hover:bg-teal-50/40 transition cursor-pointer"
          >
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
              <RotateCcw className="h-4 w-4 text-teal-600" />
              初期サンプルへ戻す
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              初期同梱の薬学横断サンプルデータ（8単元・16問）を入れ直して動作を試せる状態にします。
            </p>
          </button>
        </div>
      </section>

      {/* Data Backup & Restore */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-slate-900">ローカルデータのバックアップ・端末間移行</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          初期化前の退避や、iPad（GoodNotes利用）とPCの間で学習データを引き継ぐ場合はJSONバックアップをご利用ください。
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <Download className="h-4 w-4 text-teal-600" />
            全データをJSONエクスポート
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <Upload className="h-4 w-4 text-indigo-600" />
            JSONバックアップから復元
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => void handleImport(e.target.files?.[0])}
          />
        </div>
      </section>

      {/* Complete Reset Confirmation Modal */}
      {confirmClearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4 animate-fade-in">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">本当に完全初期化しますか？</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  登録済みのすべてのPDF単元・本質カード・教科横断リンク・テスト問題・成績履歴が完全に削除され、真っさらな0件の状態になります（元に戻すには事前のJSONバックアップが必要です）。
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={alsoClearSettings}
                onChange={(e) => setAlsoClearSettings(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-rose-600"
              />
              Gemini APIキー・目標スコアなどの設定も一緒に初期化する
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClearModal(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleCompleteReset}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                すべて削除して完全初期化
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

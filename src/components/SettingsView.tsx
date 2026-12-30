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
} from 'lucide-react';
import type { AppSettings } from '../types/pharma';
import { exportAllData, importAllData, resetToSampleData } from '../db/database';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onDataReloaded: () => Promise<void>;
}

export function SettingsView({ settings, onUpdateSettings, onDataReloaded }: SettingsViewProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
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

  const handleReset = async () => {
    if (!window.confirm('現在のデータをすべて消去し、初期の薬学サンプルデータに戻しますか？')) return;
    await resetToSampleData();
    await onDataReloaded();
    setStatusMsg('初期の薬学サンプルデータへリセットしました。');
  };

  return (
    <div className="max-w-3xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">設定 ＆ AI連携・データ管理</h1>
        <p className="text-sm text-slate-600 mt-1">
          Gemini APIキーを設定すると、アップロードした授業PDF全文から本質ブリーフィング・教科横断リンク・国試レベル問題を自動生成できます。
        </p>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs sm:text-sm font-semibold text-teal-800">
          <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
          {statusMsg}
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
              APIキーはこのブラウザのローカルストレージにのみ保存され、開発者サーバー等へ送信されることはありません。
              未設定のままでもローカル自動解析＆サンプルデータで全機能を利用できます。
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
                <option value="gemini-2.5-flash">gemini-2.5-flash（推奨：高速・高精度・長文PDFに最適）</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro（難関の複合実践問題・深い横断分析向け）</option>
                <option value="gemini-2.0-flash">gemini-2.0-flash（軽量・高速）</option>
              </select>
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

      {/* Data Backup & Reset */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-slate-900">ローカルデータのバックアップ・復元</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          取り込んだPDF単元・本質カード・教科横断リンク・問題バンク・成績履歴はすべてブラウザ内のIndexedDBに自動保存されています。
          端末移行や安全のためJSON形式でバックアップできます。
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

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            初期サンプルデータへリセット
          </button>
        </div>
      </section>
    </div>
  );
}

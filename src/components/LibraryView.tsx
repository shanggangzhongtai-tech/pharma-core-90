import { useMemo, useRef, useState } from 'react';
import {
  FileUp,
  FileText,
  Sparkles,
  Trash2,
  Play,
  FolderOpen,
  Search,
  ChevronDown,
  ChevronUp,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Eye,
  Tablet,
  Image as ImageIcon,
  Layers,
  X,
} from 'lucide-react';
import {
  EXAM_TERM_LABELS,
  SEMESTER_LABELS,
  SUBJECT_LIST,
  formatExamBucketKey,
  formatExamBucketLabel,
  type AppSettings,
  type EssenceBrief,
  type ExamTerm,
  type Grade,
  type Question,
  type Semester,
  type StudyUnit,
  type SubjectId,
} from '../types/pharma';
import { extractPdfContent, inspectPdfPageCount } from '../services/pdfService';
import { analyzePdfToStudyUnit, type AnalyzedUnitPayload } from '../services/aiGeneratorService';
import { SubjectBadge } from './SubjectBadge';
import { EssenceCard } from './EssenceCard';

interface LibraryViewProps {
  units: StudyUnit[];
  questions: Question[];
  settings: AppSettings;
  onUnitAdded: (payload: AnalyzedUnitPayload) => Promise<void>;
  onUnitDeleted: (unitId: string) => Promise<void>;
  onUpdateEssence: (unitId: string, updated: EssenceBrief) => Promise<void>;
  onStartExamForUnits: (title: string, unitIds: string[], mode: 'regular_exam' | 'unit_drill') => void;
}

export function LibraryView({
  units,
  questions,
  settings,
  onUnitAdded,
  onUnitDeleted,
  onUpdateEssence,
  onStartExamForUnits,
}: LibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Upload state (supports multiple PDFs from GoodNotes / Files app)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [detectedPageCount, setDetectedPageCount] = useState<number | null>(null);
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(1);
  const [usePageRange, setUsePageRange] = useState<boolean>(false);
  const [captureHandwritingImages, setCaptureHandwritingImages] = useState<boolean>(true);
  const [showGoodNotesGuide, setShowGoodNotesGuide] = useState<boolean>(false);

  const [manualText, setManualText] = useState('');
  const [inputMode, setInputMode] = useState<'pdf' | 'text'>('pdf');
  const [grade, setGrade] = useState<Grade>(2);
  const [semester, setSemester] = useState<Semester>('first');
  const [examTerm, setExamTerm] = useState<ExamTerm>('midterm');
  const [subject, setSubject] = useState<SubjectId>('pharmacology');
  const [customTitle, setCustomTitle] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Filter & expand state
  const [filterSubject, setFilterSubject] = useState<SubjectId | 'all'>('all');
  const [filterGrade, setFilterGrade] = useState<Grade | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedUnitId, setExpandedUnitId] = useState<string | null>(null);
  const [previewTextUnitId, setPreviewTextUnitId] = useState<string | null>(null);

  const questionCountByUnit = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of questions) {
      map.set(q.unitId, (map.get(q.unitId) || 0) + 1);
    }
    return map;
  }, [questions]);

  const handleFilesPicked = async (fileList: FileList | File[] | null | undefined) => {
    if (!fileList || fileList.length === 0) return;
    const arr = Array.from(fileList);
    setSelectedFiles(arr);
    setErrorMsg(null);
    setSuccessNotice(null);

    if (arr.length === 1) {
      const file = arr[0];
      if (!customTitle) {
        setCustomTitle(file.name.replace(/\.(pdf|txt|md)$/i, ''));
      }
      try {
        const count = await inspectPdfPageCount(file);
        setDetectedPageCount(count);
        setStartPage(1);
        setEndPage(count);
        // 40ページ超の分厚い教科書PDFならページ範囲指定を提案表示
        setUsePageRange(count > 40);
      } catch {
        setDetectedPageCount(null);
        setUsePageRange(false);
      }
    } else {
      setDetectedPageCount(null);
      setUsePageRange(false);
      setCustomTitle('');
    }
  };

  const removeSelectedFile = (idx: number) => {
    const next = selectedFiles.filter((_, i) => i !== idx);
    setSelectedFiles(next);
    if (next.length === 0) {
      setDetectedPageCount(null);
      setUsePageRange(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleIngest = async () => {
    setErrorMsg(null);
    setSuccessNotice(null);

    if (inputMode === 'pdf' && selectedFiles.length === 0) {
      setErrorMsg('GoodNotesから書き出したPDFファイル（または.txt/.md）を選択してください。');
      return;
    }
    if (inputMode === 'text' && manualText.trim().length < 20) {
      setErrorMsg('教材・ノートのテキストを20文字以上入力してください。');
      return;
    }

    try {
      if (inputMode === 'text') {
        const fileName = customTitle.trim() ? `${customTitle.trim()}.txt` : '授業ノート.txt';
        setProcessingStatus(
          settings.geminiApiKey.trim()
            ? 'Gemini AIで「本質ブリーフィング・教科横断リンク・国試レベル問題」を生成中...'
            : 'テキストを解析し、本質ブリーフィング・教科横断リンク・確認問題を生成中...'
        );
        const payload = await analyzePdfToStudyUnit({
          fileName,
          pageCount: Math.max(1, Math.ceil(manualText.trim().length / 1500)),
          extractedText: manualText.trim(),
          subject,
          grade,
          semester,
          examTerm,
          customTitle: customTitle.trim() || undefined,
          existingUnits: units,
          settings,
        });
        await onUnitAdded(payload);
        setManualText('');
        setCustomTitle('');
        setExpandedUnitId(payload.unit.id);
        setSuccessNotice(
          payload.usedAi
            ? `「${payload.unit.title}」を登録し、本質カード・教科横断リンク(${payload.links.length}件)・国試問題(${payload.questions.length}問)をAI生成しました！`
            : payload.notice || `「${payload.unit.title}」を登録しました。`
        );
        return;
      }

      // PDF 1件または複数件を一括取り込み
      const totalFiles = selectedFiles.length;
      const workingExistingUnits = [...units];
      const addedTitles: string[] = [];
      let totalQuestionsAdded = 0;
      let totalLinksAdded = 0;
      let anyScannedWithoutAi = false;
      let lastAddedUnitId: string | null = null;
      let lastNotice: string | undefined;

      for (let i = 0; i < totalFiles; i++) {
        const file = selectedFiles[i];
        const prefix = totalFiles > 1 ? `[${i + 1}/${totalFiles}件目: ${file.name}] ` : '';

        setProcessingStatus(`${prefix}PDFからテキスト・注釈を抽出しています...`);
        const extracted = await extractPdfContent(file, {
          startPage: totalFiles === 1 && usePageRange ? startPage : undefined,
          endPage: totalFiles === 1 && usePageRange ? endPage : undefined,
          capturePageImages: captureHandwritingImages && Boolean(settings.geminiApiKey.trim()),
          maxImages: 10,
          onProgress: (cur, tot, stage) => {
            setProcessingStatus(`${prefix}${stage || 'PDF解析中'} (${cur} / ${tot})...`);
          },
        });

        if (extracted.isLikelyScanned && !settings.geminiApiKey.trim()) {
          anyScannedWithoutAi = true;
        }

        const rangeSuffix =
          totalFiles === 1 && usePageRange
            ? ` (p.${extracted.extractedPageRange.start}-${extracted.extractedPageRange.end})`
            : '';

        const resolvedCustomTitle =
          totalFiles === 1 && customTitle.trim()
            ? `${customTitle.trim()}${usePageRange && !customTitle.includes('p.') ? rangeSuffix : ''}`
            : `${file.name.replace(/\.(pdf|txt|md)$/i, '')}${rangeSuffix}`;

        setProcessingStatus(
          settings.geminiApiKey.trim()
            ? `${prefix}Gemini AIで本質・教科横断・国試問題を生成中${
                extracted.pageImages.length > 0
                  ? `（GoodNotes手書き・図表 ${extracted.pageImages.length}ページを画像解析）`
                  : ''
              }...`
            : `${prefix}教材を解析し、本質ブリーフィング・確認問題を生成中...`
        );

        const payload = await analyzePdfToStudyUnit({
          fileName: file.name,
          pageCount: extracted.extractedPageRange.end - extracted.extractedPageRange.start + 1,
          extractedText: extracted.extractedText,
          pdfDataUrl: extracted.pdfDataUrl,
          pageImages: extracted.pageImages,
          isLikelyScanned: extracted.isLikelyScanned,
          subject,
          grade,
          semester,
          examTerm,
          customTitle: resolvedCustomTitle,
          existingUnits: workingExistingUnits,
          settings,
        });

        await onUnitAdded(payload);
        workingExistingUnits.unshift(payload.unit);
        addedTitles.push(payload.unit.title);
        totalQuestionsAdded += payload.questions.length;
        totalLinksAdded += payload.links.length;
        lastAddedUnitId = payload.unit.id;
        lastNotice = payload.notice;
      }

      setSelectedFiles([]);
      setDetectedPageCount(null);
      setUsePageRange(false);
      setCustomTitle('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (lastAddedUnitId) setExpandedUnitId(lastAddedUnitId);

      if (anyScannedWithoutAi) {
        setSuccessNotice(
          `${addedTitles.length}件のPDFを取り込みましたが、手書き・スキャン画像中心のPDFでした。設定画面でGemini APIキーを登録すると、GoodNotesの手書きメモや化学構造式・図表も画像として高精度に読み取れます。`
        );
      } else if (totalFiles > 1) {
        setSuccessNotice(
          `GoodNotes / PDFファイル ${addedTitles.length}件を一括登録しました（計 ${totalQuestionsAdded}問・横断リンク ${totalLinksAdded}件を生成）。`
        );
      } else {
        setSuccessNotice(
          settings.geminiApiKey.trim()
            ? `「${addedTitles[0]}」を登録し、本質カード・教科横断リンク(${totalLinksAdded}件)・国試問題(${totalQuestionsAdded}問)を生成しました！`
            : lastNotice || `「${addedTitles[0]}」を登録しました。`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '取り込み中にエラーが発生しました。');
    } finally {
      setProcessingStatus(null);
    }
  };

  // Group units by Grade -> Semester -> ExamTerm
  const groupedBuckets = useMemo(() => {
    const filtered = units.filter((u) => {
      if (filterSubject !== 'all' && u.subject !== filterSubject) return false;
      if (filterGrade !== 'all' && u.grade !== filterGrade) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${u.title} ${u.summary} ${u.keywords.join(' ')} ${u.sourceFileName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const map = new Map<
      string,
      {
        key: string;
        grade: Grade;
        semester: Semester;
        examTerm: ExamTerm;
        label: string;
        units: StudyUnit[];
      }
    >();

    for (const u of filtered) {
      const key = formatExamBucketKey(u.grade, u.semester, u.examTerm);
      if (!map.has(key)) {
        map.set(key, {
          key,
          grade: u.grade,
          semester: u.semester,
          examTerm: u.examTerm,
          label: formatExamBucketLabel(u.grade, u.semester, u.examTerm),
          units: [],
        });
      }
      map.get(key)!.units.push(u);
    }

    const semOrder: Record<Semester, number> = { first: 1, second: 2, full: 3 };
    const termOrder: Record<ExamTerm, number> = { midterm: 1, final: 2, other: 3 };

    return Array.from(map.values()).sort((a, b) => {
      if (a.grade !== b.grade) return a.grade - b.grade;
      if (a.semester !== b.semester) return semOrder[a.semester] - semOrder[b.semester];
      return termOrder[a.examTerm] - termOrder[b.examTerm];
    });
  }, [units, filterSubject, filterGrade, searchQuery]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">教材PDF読み込み ＆ 定期試験別ライブラリ</h1>
          <p className="text-sm text-slate-600 mt-1">
            GoodNotesの教科書・授業スライドPDFを「学年 × 前期/後期 × 中間/期末」で仕分け登録し、本質カードと試験問題を自動構築します。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGoodNotesGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100 transition cursor-pointer"
          >
            <Tablet className="h-4 w-4 text-indigo-600" />
            GoodNotesからの読み込み手順
            {showGoodNotesGuide ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <div className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800">
            <Sparkles className="h-4 w-4 text-teal-600" />
            {settings.geminiApiKey.trim()
              ? `AI解析ON (${settings.geminiModel})`
              : 'ローカル解析モード'}
          </div>
        </div>
      </div>

      {/* GoodNotes Integration Step-by-Step Guide */}
      {showGoodNotesGuide && (
        <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/70 p-5 shadow-xs space-y-4 animate-fade-in">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-indigo-950 flex items-center gap-2">
                <Tablet className="h-5 w-5 text-indigo-600" />
                GoodNotes（iPad / iPhone / Mac）から教科書・授業スライドPDFを読み込む方法
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                手書きメモやハイライト付きのスライド・分厚い教科書PDFもそのまま取り込めます。
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGoodNotesGuide(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-indigo-100 bg-white p-3.5 space-y-1.5">
              <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                1
              </div>
              <div className="font-bold text-slate-900">GoodNotesでPDF書き出し</div>
              <p className="text-slate-600 leading-relaxed">
                対象のノートを開き、右上の<strong>共有アイコン（↑）</strong> →「<strong>すべてを書き出す</strong>」または「<strong>このページを書き出す</strong>」→ 形式「<strong>PDF</strong>」を選択。
                <br />
                ※データ形式は「<strong>編集可能（テキスト検索対応）</strong>」がおすすめ！そのまま「<strong>“ファイル”に保存</strong>」します。
              </p>
            </div>

            <div className="rounded-xl border border-indigo-100 bg-white p-3.5 space-y-1.5">
              <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                2
              </div>
              <div className="font-bold text-slate-900">このアプリへ読み込み（Split View対応）</div>
              <p className="text-slate-600 leading-relaxed">
                下の枠をタップして「ファイル」アプリから保存したPDFを選択（<strong>複数PDFの同時選択OK</strong>）。
                <br />
                iPadなら <strong>Split View</strong> で「ファイル」アプリと並べて、PDFをそのまま下の枠へドラッグ＆ドロップするのも最速です！
              </p>
            </div>

            <div className="rounded-xl border border-indigo-100 bg-white p-3.5 space-y-1.5">
              <div className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                3
              </div>
              <div className="font-bold text-slate-900">分厚い教科書＆手書きメモのコツ</div>
              <p className="text-slate-600 leading-relaxed">
                ページ数の多い教科書PDFは、選択後に表示される<strong>「ページ範囲指定（例：p.45〜p.72）」</strong>で試験範囲だけ切り出せます。
                <br />
                手書き書き込みや化学構造式・スキャンPDFは、下の<strong>「GoodNotes手書き・図表スライドも画像解析」</strong>をON＋Gemini API連携で高精度に読取ります。
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-white/90 border border-teal-200/70 px-3.5 py-2.5 text-[11px] text-teal-900">
            <strong>💡 iPadホーム画面への追加：</strong>
            Safariの共有ボタン（↑）→「ホーム画面に追加」をしておくと、GoodNotesの隣にアプリとして配置でき、毎回ワンタップで開けます。
          </div>
        </section>
      )}

      {/* Upload / Ingest Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileUp className="h-5 w-5 text-teal-600" />
            GoodNotes / 教科書・授業PDFを取り込む
          </h2>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setInputMode('pdf')}
              className={`rounded-md px-3 py-1.5 transition cursor-pointer ${
                inputMode === 'pdf' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              GoodNotes / PDFから
            </button>
            <button
              type="button"
              onClick={() => setInputMode('text')}
              className={`rounded-md px-3 py-1.5 transition cursor-pointer ${
                inputMode === 'text' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              テキスト貼り付け
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: File dropzone or text area */}
          <div className="lg:col-span-6 space-y-3">
            {inputMode === 'pdf' ? (
              <>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    void handleFilesPicked(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center cursor-pointer transition min-h-[185px] ${
                    isDragging
                      ? 'border-teal-500 bg-teal-50/70'
                      : selectedFiles.length > 0
                      ? 'border-teal-400 bg-teal-50/30'
                      : 'border-slate-300 bg-slate-50/70 hover:border-teal-400 hover:bg-teal-50/20'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="application/pdf,.pdf,text/plain,.txt,.md"
                    className="hidden"
                    onChange={(e) => void handleFilesPicked(e.target.files)}
                  />
                  {selectedFiles.length > 0 ? (
                    <div className="w-full space-y-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-700 mx-auto">
                        {selectedFiles.length > 1 ? <Layers className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                      </div>
                      <p className="text-sm font-bold text-slate-900">
                        {selectedFiles.length === 1
                          ? selectedFiles[0].name
                          : `${selectedFiles.length}件のPDFファイルを選択中`}
                      </p>
                      <p className="text-xs text-slate-500">
                        {selectedFiles.length === 1
                          ? `${(selectedFiles[0].size / 1024).toFixed(1)} KB${
                              detectedPageCount ? ` ・ 全 ${detectedPageCount} ページ` : ''
                            } ・ タップして変更`
                          : 'タップして別のファイルを選び直す'}
                      </p>
                      {selectedFiles.length > 1 && (
                        <div
                          className="flex flex-wrap justify-center gap-1.5 pt-1 max-h-24 overflow-y-auto"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {selectedFiles.map((f, idx) => (
                            <span
                              key={`${f.name}-${idx}`}
                              className="inline-flex items-center gap-1 rounded-full bg-white border border-teal-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              <span className="max-w-[140px] truncate">{f.name}</span>
                              <button
                                type="button"
                                onClick={() => removeSelectedFile(idx)}
                                className="text-slate-400 hover:text-red-500 cursor-pointer"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-200/70 text-slate-600 mb-3">
                        <FileUp className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-bold text-slate-800">
                        GoodNotesで書き出したPDFをタップ選択 or ドロップ
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        複数スライドの一括選択OK ・ 教科書PDFのページ範囲切り出し対応
                      </p>
                    </>
                  )}
                </div>

                {/* Page range selector for large textbook PDFs */}
                {selectedFiles.length === 1 && detectedPageCount && detectedPageCount > 1 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2">
                    <label className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={usePageRange}
                          onChange={(e) => setUsePageRange(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-teal-600"
                        />
                        読み込むページ範囲を指定する（全 {detectedPageCount} ページ）
                      </span>
                      <span className="text-[11px] font-normal text-slate-500">教科書PDFに便利</span>
                    </label>

                    {usePageRange && (
                      <div className="flex items-center gap-2 pt-1 text-xs">
                        <span className="text-slate-600 font-medium">開始</span>
                        <input
                          type="number"
                          min={1}
                          max={detectedPageCount}
                          value={startPage}
                          onChange={(e) => {
                            const v = Math.max(1, Math.min(detectedPageCount, Number(e.target.value) || 1));
                            setStartPage(v);
                            if (v > endPage) setEndPage(v);
                          }}
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center font-bold text-slate-900"
                        />
                        <span className="text-slate-500">〜 終了</span>
                        <input
                          type="number"
                          min={startPage}
                          max={detectedPageCount}
                          value={endPage}
                          onChange={(e) => {
                            const v = Math.max(startPage, Math.min(detectedPageCount, Number(e.target.value) || startPage));
                            setEndPage(v);
                          }}
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center font-bold text-slate-900"
                        />
                        <span className="text-slate-500">ページ（{endPage - startPage + 1}p）</span>
                      </div>
                    )}
                  </div>
                )}

                {/* GoodNotes Handwriting & Diagram Multimodal Toggle */}
                <label className="flex items-start gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={captureHandwritingImages}
                    onChange={(e) => setCaptureHandwritingImages(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  <div className="text-xs">
                    <div className="font-bold text-indigo-950 flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5 text-indigo-600" />
                      GoodNotes 手書きメモ・化学構造式・図表も画像解析する
                    </div>
                    <p className="text-[11px] text-indigo-900/75 mt-0.5">
                      スライドを画像としてAI（Gemini）へ直接渡すため、手書き注釈やスキャン教科書も正確に読み取れます。
                    </p>
                  </div>
                </label>
              </>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  授業レジュメや教科書の要点テキストを貼り付け
                </label>
                <textarea
                  rows={9}
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder="例：β遮断薬は交感神経β受容体を競合的に遮断する。プロプラノロールは非選択的β遮断薬であり、気管支β2遮断により喘息発作を誘発するため気管支喘息患者には禁忌である..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/50 p-3 text-sm text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
            )}
          </div>

          {/* Right: Metadata (Grade / Semester / Exam Term / Subject) */}
          <div className="lg:col-span-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                単元タイトル（空欄または複数PDF時はファイル名・内容から自動設定）
              </label>
              <input
                type="text"
                disabled={selectedFiles.length > 1}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={
                  selectedFiles.length > 1
                    ? '複数PDFは各ファイル名から自動設定されます'
                    : '例：抗不整脈薬のVaughan Williams分類と心電図'
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Grade */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">学年</label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(Number(e.target.value) as Grade)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-teal-500 focus:outline-none"
                >
                  {[1, 2, 3, 4, 5, 6].map((g) => (
                    <option key={g} value={g}>
                      {g}年生
                    </option>
                  ))}
                </select>
              </div>

              {/* Semester */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">学期</label>
                <div className="grid grid-cols-3 gap-1">
                  {(['first', 'second', 'full'] as Semester[]).map((sem) => (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => setSemester(sem)}
                      className={`rounded-lg border py-2 text-xs font-bold transition cursor-pointer ${
                        semester === sem
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300'
                      }`}
                    >
                      {SEMESTER_LABELS[sem]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Exam term */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">試験区分</label>
                <div className="grid grid-cols-2 gap-1">
                  {(['midterm', 'final'] as ExamTerm[]).map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setExamTerm(term)}
                      className={`rounded-lg border py-2 text-xs font-bold transition cursor-pointer ${
                        examTerm === term
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'
                      }`}
                    >
                      {EXAM_TERM_LABELS[term].replace('試験', '')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Subject selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">国試9科目分類</label>
              <div className="flex flex-wrap gap-1.5">
                {SUBJECT_LIST.map((s) => {
                  const active = subject === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSubject(s.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                          : `${s.bgClass} ${s.textClass} ${s.borderClass} hover:opacity-80`
                      }`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={Boolean(processingStatus)}
              onClick={handleIngest}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:from-teal-700 hover:to-sky-700 disabled:opacity-60 transition cursor-pointer"
            >
              {processingStatus ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {processingStatus}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {selectedFiles.length > 1
                    ? `${selectedFiles.length}件のPDFを一括取り込み＆問題生成`
                    : '取り込んで「本質・教科横断・定期試験問題」を作成'}
                </>
              )}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successNotice && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs sm:text-sm text-teal-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-teal-600" />
            <span>{successNotice}</span>
          </div>
        )}
      </section>

      {/* Filters */}
      <section className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="単元名・キーワード・ファイル名で検索..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none"
          />
        </div>

        <select
          value={filterGrade}
          onChange={(e) => setFilterGrade(e.target.value === 'all' ? 'all' : (Number(e.target.value) as Grade))}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
        >
          <option value="all">すべての学年</option>
          {[1, 2, 3, 4, 5, 6].map((g) => (
            <option key={g} value={g}>
              {g}年生
            </option>
          ))}
        </select>

        <select
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value as SubjectId | 'all')}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
        >
          <option value="all">すべての科目</option>
          {SUBJECT_LIST.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </section>

      {/* Grouped Regular Exam Buckets */}
      <div className="space-y-5">
        {groupedBuckets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
            <p className="text-sm font-bold text-slate-700">
              {units.length === 0
                ? 'まだ教材が登録されていません（初期化済み・真っさらな状態です）'
                : '検索条件に一致する教材・単元がありません'}
            </p>
            <p className="text-xs text-slate-500">
              上のパネルから GoodNotes で書き出した教科書・授業スライドPDFを取り込んで、最初の単元を登録しましょう！
            </p>
          </div>
        ) : (
          groupedBuckets.map((bucket) => {
            const bucketUnitIds = bucket.units.map((u) => u.id);
            const bucketQuestionCount = bucketUnitIds.reduce(
              (sum, id) => sum + (questionCountByUnit.get(id) || 0),
              0
            );

            return (
              <div
                key={bucket.key}
                className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden"
              >
                {/* Bucket Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                      <FolderOpen className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{bucket.label}</h3>
                      <p className="text-xs text-slate-500">
                        {bucket.units.length}単元・計 {bucketQuestionCount}問のテスト問題を収録
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={bucketQuestionCount === 0}
                    onClick={() => onStartExamForUnits(`${bucket.label} 対策テスト`, bucketUnitIds, 'regular_exam')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-40 transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    この定期試験のテストを開始（本質確認つき）
                  </button>
                </div>

                {/* Units inside bucket */}
                <div className="divide-y divide-slate-100">
                  {bucket.units.map((unit) => {
                    const qCount = questionCountByUnit.get(unit.id) || 0;
                    const isExpanded = expandedUnitId === unit.id;
                    const isTextOpen = previewTextUnitId === unit.id;

                    return (
                      <div key={unit.id} className="p-4 sm:p-5">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1.5 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <SubjectBadge subject={unit.subject} size="xs" />
                              <span className="text-xs text-slate-500 flex items-center gap-1">
                                <FileText className="h-3.5 w-3.5" />
                                {unit.sourceFileName}（{unit.pageCount}p）
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                問題 {qCount}問
                              </span>
                            </div>
                            <h4 className="text-base font-bold text-slate-900">{unit.title}</h4>
                            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                              <span className="font-bold text-teal-700">【本質】</span>
                              {unit.essence.whyWeLearn}
                            </p>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {unit.keywords.map((kw, i) => (
                                <span
                                  key={i}
                                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600"
                                >
                                  #{kw}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap sm:flex-col items-stretch sm:items-end gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={qCount === 0}
                              onClick={() => onStartExamForUnits(`${unit.title} 単元演習`, [unit.id], 'unit_drill')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-40 transition cursor-pointer"
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                              本質確認 → 演習
                            </button>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setExpandedUnitId(isExpanded ? null : unit.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-700 transition cursor-pointer"
                              >
                                <BookOpen className="h-3.5 w-3.5" />
                                本質詳細
                                {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewTextUnitId(isTextOpen ? null : unit.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                                title="抽出テキストを表示"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                資料
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`「${unit.title}」と関連する問題・リンクを削除しますか？`)) {
                                    void onUnitDeleted(unit.id);
                                  }
                                }}
                                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
                                title="単元を削除"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-4 animate-fade-in">
                            <EssenceCard unit={unit} editable onSaveEssence={onUpdateEssence} />
                          </div>
                        )}

                        {isTextOpen && (
                          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 animate-fade-in">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-bold text-slate-700">
                                抽出されたPDFテキスト（{unit.sourceFileName}）
                              </span>
                              {unit.pdfDataUrl && (
                                <a
                                  href={unit.pdfDataUrl}
                                  download={unit.sourceFileName}
                                  className="text-xs font-semibold text-teal-700 hover:underline"
                                >
                                  元PDFをダウンロード
                                </a>
                              )}
                            </div>
                            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">
                              {unit.extractedText}
                            </pre>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

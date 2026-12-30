import { useEffect, useMemo, useRef, useState } from 'react';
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
  ClipboardPaste,
  Zap,
  Cloud,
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
import {
  extractPdfContent,
  inspectPdfPageCount,
  type PdfPageImage,
} from '../services/pdfService';
import { analyzePdfToStudyUnit, type AnalyzedUnitPayload } from '../services/aiGeneratorService';
import { downloadDrivePdfAsFile, type DriveItem } from '../services/googleDriveService';
import { SubjectBadge } from './SubjectBadge';
import { EssenceCard } from './EssenceCard';
import { GoogleDriveBrowserPanel } from './GoogleDriveBrowserPanel';

interface LibraryViewProps {
  units: StudyUnit[];
  questions: Question[];
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  incomingImportMode?: string | null;
  onClearIncomingImport?: () => void;
  onUnitAdded: (payload: AnalyzedUnitPayload) => Promise<void>;
  onUnitDeleted: (unitId: string) => Promise<void>;
  onUpdateEssence: (unitId: string, updated: EssenceBrief) => Promise<void>;
  onStartExamForUnits: (title: string, unitIds: string[], mode: 'regular_exam' | 'unit_drill') => void;
}

interface PastedImageItem {
  id: string;
  previewUrl: string;
  base64Data: string;
  label: string;
}

async function blobToJpegBase64(blob: Blob, maxWidth = 1200): Promise<{ previewUrl: string; base64Data: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(blob);
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objUrl);
          reject(new Error('画像処理に失敗しました'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        URL.revokeObjectURL(objUrl);
        resolve({
          previewUrl: dataUrl,
          base64Data: dataUrl.split(',')[1] || '',
        });
      } catch (err) {
        URL.revokeObjectURL(objUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error('画像の読み込みに失敗しました'));
    };
    img.src = objUrl;
  });
}

function tryDecodeBase64Pdf(rawText: string): File | null {
  // Base64 of "%PDF-" always starts with "JVBERi"
  // Also allow optional prefix like "FILENAME:xxx.pdf|JVBERi..."
  let fileName = `GoodNotes共有_${new Date().toLocaleTimeString('ja-JP', {
    hour: '2-digit',
    minute: '2-digit',
  }).replace(':', '')}.pdf`;
  let body = rawText.trim();

  if (body.startsWith('FILENAME:')) {
    const sepIdx = body.indexOf('|');
    if (sepIdx > 9) {
      const candidateName = body.slice(9, sepIdx).trim();
      if (candidateName) {
        fileName = candidateName.toLowerCase().endsWith('.pdf') ? candidateName : `${candidateName}.pdf`;
      }
      body = body.slice(sepIdx + 1).trim();
    }
  }

  // Strip data URL header if present
  if (body.startsWith('data:application/pdf;base64,')) {
    body = body.slice('data:application/pdf;base64,'.length);
  }

  // Remove whitespace/linebreaks (iOS Shortcuts Base64 encode adds line breaks every 76 chars by default!)
  const cleaned = body.replace(/\s+/g, '');
  if (!cleaned.startsWith('JVBERi')) {
    return null;
  }

  try {
    const binary = atob(cleaned);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], fileName, { type: 'application/pdf' });
  } catch {
    return null;
  }
}

export function LibraryView({
  units,
  questions,
  settings,
  onUpdateSettings,
  incomingImportMode,
  onClearIncomingImport,
  onUnitAdded,
  onUnitDeleted,
  onUpdateEssence,
  onStartExamForUnits,
}: LibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Upload state (supports multiple PDFs from GoodNotes / Files app)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [detectedPageCount, setDetectedPageCount] = useState<number | null>(null);
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(1);
  const [usePageRange, setUsePageRange] = useState<boolean>(false);
  const [captureHandwritingImages, setCaptureHandwritingImages] = useState<boolean>(true);
  const [showGoodNotesGuide, setShowGoodNotesGuide] = useState<boolean>(false);

  // Google Drive GoodNotes Auto-Backup state
  const [selectedDriveItems, setSelectedDriveItems] = useState<DriveItem[]>([]);
  const [driveAccessToken, setDriveAccessToken] = useState<string>('');

  // Input mode: default to Google Drive Auto-Sync unless opened from Share Shortcut
  const [inputMode, setInputMode] = useState<'gdrive' | 'pdf' | 'direct'>(() =>
    incomingImportMode === 'clipboard' || incomingImportMode === 'pdf' ? 'direct' : 'gdrive'
  );
  const [manualText, setManualText] = useState('');
  const [pastedImages, setPastedImages] = useState<PastedImageItem[]>([]);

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

  useEffect(() => {
    if (incomingImportMode === 'clipboard' || incomingImportMode === 'pdf') {
      setInputMode('direct');
    }
  }, [incomingImportMode]);

  const questionCountByUnit = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of questions) {
      map.set(q.unitId, (map.get(q.unitId) || 0) + 1);
    }
    return map;
  }, [questions]);

  // Read clipboard (Full PDF via Base64 / native PDF blob / images / text) via one tap
  const handleReadFromClipboard = async () => {
    setErrorMsg(null);
    try {
      let gotSomething = false;
      let restoredPdfFile: File | null = null;

      const clip = navigator.clipboard;
      if (clip && typeof clip.read === 'function') {
        try {
          const items = await clip.read();
          const newImages: PastedImageItem[] = [];
          const textChunks: string[] = [];

          for (const item of items) {
            if (item.types.includes('application/pdf') || item.types.includes('web application/pdf')) {
              const pdfType = item.types.includes('application/pdf') ? 'application/pdf' : 'web application/pdf';
              const pdfBlob = await item.getType(pdfType);
              restoredPdfFile = new File([pdfBlob], 'GoodNotes共有資料.pdf', { type: 'application/pdf' });
              gotSomething = true;
              break;
            }
            const imageType = item.types.find((t) => t.startsWith('image/'));
            if (imageType) {
              const blob = await item.getType(imageType);
              const converted = await blobToJpegBase64(blob);
              newImages.push({
                id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                previewUrl: converted.previewUrl,
                base64Data: converted.base64Data,
                label: `GoodNotes画像 ${pastedImages.length + newImages.length + 1}`,
              });
              gotSomething = true;
            }
            if (item.types.includes('text/plain')) {
              const blob = await item.getType('text/plain');
              const txt = (await blob.text()).trim();
              if (txt) {
                const maybePdf = tryDecodeBase64Pdf(txt);
                if (maybePdf) {
                  restoredPdfFile = maybePdf;
                  gotSomething = true;
                  break;
                }
                textChunks.push(txt);
                gotSomething = true;
              }
            }
          }

          if (!restoredPdfFile) {
            if (newImages.length > 0) {
              setPastedImages((prev) => [...prev, ...newImages].slice(0, 10));
            }
            if (textChunks.length > 0) {
              setManualText((prev) => (prev ? `${prev}\n\n${textChunks.join('\n')}` : textChunks.join('\n')));
            }
          }
        } catch {
          // Fallback to readText
          if (typeof clip.readText === 'function') {
            const text = await clip.readText();
            if (text.trim()) {
              const maybePdf = tryDecodeBase64Pdf(text);
              if (maybePdf) {
                restoredPdfFile = maybePdf;
              } else {
                setManualText((prev) => (prev ? `${prev}\n\n${text.trim()}` : text.trim()));
              }
              gotSomething = true;
            }
          }
        }
      } else if (clip && typeof clip.readText === 'function') {
        const text = await clip.readText();
        if (text.trim()) {
          const maybePdf = tryDecodeBase64Pdf(text);
          if (maybePdf) {
            restoredPdfFile = maybePdf;
          } else {
            setManualText((prev) => (prev ? `${prev}\n\n${text.trim()}` : text.trim()));
          }
          gotSomething = true;
        }
      }

      if (restoredPdfFile) {
        onClearIncomingImport?.();
        setInputMode('pdf');
        await handleFilesPicked([restoredPdfFile]);
        setSuccessNotice(
          `GoodNotesからPDFファイル本体（${(restoredPdfFile.size / 1024).toFixed(0)} KB）を直接受け取りました！科目と試験区分を選んで取り込みボタンを押してください。`
        );
        return;
      }

      if (gotSomething) {
        onClearIncomingImport?.();
        setSuccessNotice(
          'GoodNotes / クリップボードから内容を読み込みました！科目と試験区分を確認して下のボタンを押してください。'
        );
      } else {
        setErrorMsg(
          'クリップボードが空です。GoodNotesの共有メニューからショートカットで送信するか、なげなわコピーしてからもう一度タップしてください。'
        );
      }
    } catch {
      setErrorMsg(
        'iPadの「ペーストを許可」ポップアップで「ペーストを許可」をタップしてください（または下の入力欄を長押し→ペーストしてください）。'
      );
    }
  };

  // Support native Cmd+V / iPad Paste directly inside the direct area (handles Base64 PDF, images & text!)
  const handlePasteEvent = async (e: React.ClipboardEvent) => {
    const pastedTxt = e.clipboardData?.getData('text/plain') || '';
    if (pastedTxt) {
      const maybePdf = tryDecodeBase64Pdf(pastedTxt);
      if (maybePdf) {
        e.preventDefault();
        onClearIncomingImport?.();
        setInputMode('pdf');
        await handleFilesPicked([maybePdf]);
        setSuccessNotice(
          `GoodNotesからPDFファイル本体（${(maybePdf.size / 1024).toFixed(0)} KB）を直接受け取りました！`
        );
        return;
      }
    }
    const items = Array.from(e.clipboardData?.items || []);
    const imageItems = items.filter((item) => item.type.startsWith('image/'));
    if (imageItems.length > 0) {
      e.preventDefault();
      const added: PastedImageItem[] = [];
      for (const item of imageItems) {
        const blob = item.getAsFile();
        if (!blob) continue;
        const converted = await blobToJpegBase64(blob);
        added.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          previewUrl: converted.previewUrl,
          base64Data: converted.base64Data,
          label: `貼付スライド ${pastedImages.length + added.length + 1}`,
        });
      }
      if (added.length > 0) {
        setPastedImages((prev) => [...prev, ...added].slice(0, 10));
        setSuccessNotice(`GoodNotesのスライド・手書き画像を ${added.length}枚 貼り付けました！`);
      }
    }
  };

  const handleExtraImagesPicked = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: PastedImageItem[] = [];
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/')) continue;
      const converted = await blobToJpegBase64(f);
      added.push({
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        previewUrl: converted.previewUrl,
        base64Data: converted.base64Data,
        label: f.name,
      });
    }
    if (added.length > 0) {
      setPastedImages((prev) => [...prev, ...added].slice(0, 10));
    }
  };

  const handleFilesPicked = async (fileList: FileList | File[] | null | undefined) => {
    if (!fileList || fileList.length === 0) return;
    const arr = Array.from(fileList);

    // If user drops image files directly onto dropzone, accept them in direct mode!
    const onlyImages = arr.every((f) => f.type.startsWith('image/'));
    if (onlyImages) {
      setInputMode('direct');
      const added: PastedImageItem[] = [];
      for (const f of arr) {
        const converted = await blobToJpegBase64(f);
        added.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          previewUrl: converted.previewUrl,
          base64Data: converted.base64Data,
          label: f.name,
        });
      }
      setPastedImages((prev) => [...prev, ...added].slice(0, 10));
      setSuccessNotice(`スライド画像を ${added.length}枚 取り込みました！`);
      return;
    }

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

    if (inputMode === 'gdrive' && selectedDriveItems.length === 0) {
      setErrorMsg('Google ドライブ一覧から取り込みたい GoodNotes の PDF にチェックを入れてください。');
      return;
    }
    if (inputMode === 'pdf' && selectedFiles.length === 0) {
      setErrorMsg('PDFファイル（または.txt/.md）を選択してください。');
      return;
    }
    if (inputMode === 'direct' && manualText.trim().length < 15 && pastedImages.length === 0) {
      setErrorMsg('GoodNotesからコピーしたテキスト、またはなげなわ／スクショ画像を1つ以上貼り付けてください。');
      return;
    }

    try {
      if (inputMode === 'direct') {
        const pageImages: PdfPageImage[] = pastedImages.map((img, i) => ({
          pageNum: i + 1,
          mimeType: 'image/jpeg',
          base64Data: img.base64Data,
        }));
        const fileName = customTitle.trim()
          ? `${customTitle.trim()} (GoodNotes直接)`
          : pastedImages.length > 0
          ? `GoodNotesスライド画像 (${pastedImages.length}枚)`
          : 'GoodNotes直接取り込み';

        const textBody =
          manualText.trim() ||
          `GoodNotesから直接貼り付けられたスライド・手書きノート画像（${pastedImages.length}枚）。画像内の文字・図表・化学構造式・手書きメモから本質と問題を作成。`;

        setProcessingStatus(
          settings.geminiApiKey.trim()
            ? `Gemini AIでGoodNotes内容${
                pageImages.length > 0 ? `（画像${pageImages.length}枚含む）` : ''
              }を解析し、本質・教科横断・問題を生成中...`
            : 'GoodNotes取り込み内容を解析し、本質ブリーフィング・確認問題を生成中...'
        );

        const payload = await analyzePdfToStudyUnit({
          fileName,
          pageCount: Math.max(1, pageImages.length, Math.ceil(textBody.length / 1500)),
          extractedText: textBody,
          pageImages,
          isLikelyScanned: pageImages.length > 0 && manualText.trim().length < 20,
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
        setPastedImages([]);
        setCustomTitle('');
        onClearIncomingImport?.();
        setExpandedUnitId(payload.unit.id);
        setSuccessNotice(
          payload.usedAi
            ? `「${payload.unit.title}」を登録し、本質カード・教科横断リンク(${payload.links.length}件)・国試問題(${payload.questions.length}問)をAI生成しました！`
            : pageImages.length > 0 && !settings.geminiApiKey.trim()
            ? '画像を登録しました（※手書き・スライド画像の中身を自動読取するには設定画面でGemini APIキーを登録してください）。'
            : payload.notice || `「${payload.unit.title}」を登録しました。`
        );
        return;
      }

      // Google Drive 選択PDF の場合はまず直接ブラウザメモリへダウンロードして File 配列化する
      let targetPdfFiles: File[] = selectedFiles;
      if (inputMode === 'gdrive') {
        const downloaded: File[] = [];
        for (let i = 0; i < selectedDriveItems.length; i++) {
          const item = selectedDriveItems[i];
          setProcessingStatus(
            `Google ドライブから「${item.name}」をダウンロード中 (${i + 1}/${selectedDriveItems.length})...`
          );
          const file = await downloadDrivePdfAsFile(driveAccessToken, item);
          downloaded.push(file);
        }
        targetPdfFiles = downloaded;
      }

      // PDF 1件または複数件を一括取り込み
      const totalFiles = targetPdfFiles.length;
      const workingExistingUnits = [...units];
      const addedTitles: string[] = [];
      let totalQuestionsAdded = 0;
      let totalLinksAdded = 0;
      let anyScannedWithoutAi = false;
      let lastAddedUnitId: string | null = null;
      let lastNotice: string | undefined;

      for (let i = 0; i < totalFiles; i++) {
        const file = targetPdfFiles[i];
        const prefix = totalFiles > 1 ? `[${i + 1}/${totalFiles}件目: ${file.name}] ` : '';

        setProcessingStatus(`${prefix}PDFからテキスト・注釈を抽出しています...`);
        const extracted = await extractPdfContent(file, {
          startPage: inputMode === 'pdf' && totalFiles === 1 && usePageRange ? startPage : undefined,
          endPage: inputMode === 'pdf' && totalFiles === 1 && usePageRange ? endPage : undefined,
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
          inputMode === 'pdf' && totalFiles === 1 && usePageRange
            ? ` (p.${extracted.extractedPageRange.start}-${extracted.extractedPageRange.end})`
            : '';

        const resolvedCustomTitle =
          totalFiles === 1 && customTitle.trim()
            ? `${customTitle.trim()}${
                inputMode === 'pdf' && usePageRange && !customTitle.includes('p.') ? rangeSuffix : ''
              }`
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
      setSelectedDriveItems([]);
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
          `PDFファイル ${addedTitles.length}件を一括登録しました（計 ${totalQuestionsAdded}問・横断リンク ${totalLinksAdded}件を生成）。`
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
      {/* Incoming GoodNotes Shortcut One-Tap Receive Banner */}
      {(incomingImportMode === 'clipboard' || incomingImportMode === 'pdf') && (
        <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-teal-600 to-sky-600 p-4 sm:p-5 text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-3">
            <Zap className="h-6 w-6 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm sm:text-base font-extrabold">
                GoodNotes の共有から PDF データが届きました！
              </div>
              <p className="text-xs text-white/90 mt-0.5">
                下のボタンを押して「ペーストを許可」をタップすると、PDFファイル本体がそのまま読み込まれます。
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleReadFromClipboard()}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-amber-200 transition cursor-pointer shrink-0"
          >
            <ClipboardPaste className="h-4 w-4" />
            PDFをワンタップで受け取る
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">教材PDF読み込み ＆ 定期試験別ライブラリ</h1>
          <p className="text-sm text-slate-600 mt-1">
            GoodNotesからの直接受け取り（ショートカット / なげなわコピー）やPDF取り込みで、定期試験別の本質カードと問題を構築します。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGoodNotesGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100 transition cursor-pointer"
          >
            <Tablet className="h-4 w-4 text-indigo-600" />
            GoodNotes自動連携の使い方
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

      {/* GoodNotes Auto-Sync Overview Guide */}
      {showGoodNotesGuide && (
        <section className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/80 via-white to-sky-50/70 p-5 shadow-xs space-y-3 animate-fade-in">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-teal-950 flex items-center gap-2">
                <Cloud className="h-5 w-5 text-teal-600" />
                共有ボタンすら不要！GoodNotes × Google ドライブ全自動連携の流れ
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                一度つなげば、GoodNotesで勉強・書き込みをするだけで自動的にこのアプリの一覧へ最新PDFが並ぶようになります。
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
            <div className="rounded-xl border border-teal-100 bg-white p-3.5 space-y-1">
              <div className="font-bold text-teal-800">① GoodNotesで自動バックアップON</div>
              <p className="text-slate-600 leading-relaxed">
                GoodNotes右上の歯車⚙️ →「クラウドとバックアップ」→「自動バックアップ」をON（保存先：<strong>Google ドライブ</strong>、ファイル形式：<strong>PDF</strong>）。
              </p>
            </div>
            <div className="rounded-xl border border-teal-100 bg-white p-3.5 space-y-1">
              <div className="font-bold text-teal-800">② アプリ内でGoogleドライブ接続</div>
              <p className="text-slate-600 leading-relaxed">
                下の「<strong>Googleドライブ連携</strong>」タブの案内に沿って初回だけ接続すると、GoodNotesのフォルダ階層や「最近同期されたPDF」がそのまま表示されます。
              </p>
            </div>
            <div className="rounded-xl border border-teal-100 bg-white p-3.5 space-y-1">
              <div className="font-bold text-teal-800">③ チェックしてワンタップ問題化</div>
              <p className="text-slate-600 leading-relaxed">
                取り込みたい授業スライドPDFにチェック（複数まとめてOK）→ 試験区分を選んでボタンを押すだけで、本質カード・横断マップ・問題が完成します！
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Upload / Ingest Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileUp className="h-5 w-5 text-teal-600" />
            GoodNotes / 教科書・授業資料を取り込む
          </h2>
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setInputMode('gdrive')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition cursor-pointer ${
                inputMode === 'gdrive' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Cloud className="h-3.5 w-3.5" />
              Googleドライブ連携（GoodNotes自動同期）
            </button>
            <button
              type="button"
              onClick={() => setInputMode('pdf')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition cursor-pointer ${
                inputMode === 'pdf' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              PDFファイル選択
            </button>
            <button
              type="button"
              onClick={() => setInputMode('direct')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition cursor-pointer ${
                inputMode === 'direct' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              なげなわ画像・貼付
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Google Drive Auto-Sync OR Direct Paste OR File Dropzone */}
          <div className="lg:col-span-6 space-y-3">
            {inputMode === 'gdrive' ? (
              <>
                <GoogleDriveBrowserPanel
                  googleClientId={settings.googleClientId}
                  onSaveClientId={(clientId) =>
                    onUpdateSettings({ ...settings, googleClientId: clientId })
                  }
                  selectedDriveItems={selectedDriveItems}
                  onChangeSelectedItems={(items, token) => {
                    setSelectedDriveItems(items);
                    setDriveAccessToken(token);
                    if (items.length === 1) {
                      setCustomTitle(items[0].name.replace(/\.pdf$/i, ''));
                    } else if (items.length > 1) {
                      setCustomTitle('');
                    }
                  }}
                  onDownloadSingleForPageRange={async (item, token) => {
                    setErrorMsg(null);
                    try {
                      const file = await downloadDrivePdfAsFile(token, item);
                      setSelectedDriveItems([]);
                      setInputMode('pdf');
                      await handleFilesPicked([file]);
                      setUsePageRange(true);
                      setSuccessNotice(
                        `「${item.name}」を読み込みました。下で開始〜終了ページを指定して取り込めます。`
                      );
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : 'PDFの取得に失敗しました。');
                    }
                  }}
                />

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
            ) : inputMode === 'direct' ? (
              <div className="space-y-3" onPaste={(e) => void handlePasteEvent(e)}>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleReadFromClipboard()}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-indigo-700 transition cursor-pointer"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                    GoodNotesからコピーした内容・画像を貼り付け
                  </button>
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                  >
                    <ImageIcon className="h-4 w-4 text-teal-600" />
                    スクショ選択
                  </button>
                  <input
                    ref={imageInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleExtraImagesPicked(e.target.files)}
                  />
                </div>

                {/* Pasted GoodNotes images preview */}
                {pastedImages.length > 0 && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-indigo-900">
                      <span>貼り付け済みスライド・手書き画像（{pastedImages.length} / 10枚）</span>
                      <button
                        type="button"
                        onClick={() => setPastedImages([])}
                        className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                      >
                        すべてクリア
                      </button>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {pastedImages.map((img) => (
                        <div
                          key={img.id}
                          className="relative group rounded-lg overflow-hidden border border-indigo-200 bg-white aspect-[4/3]"
                        >
                          <img src={img.previewUrl} alt={img.label} className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setPastedImages((prev) => prev.filter((p) => p.id !== img.id))}
                            className="absolute top-1 right-1 rounded-full bg-slate-900/75 p-0.5 text-white hover:bg-rose-600 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    抽出テキスト / 授業メモ（この欄で直接ペースト・画像貼付もOK）
                  </label>
                  <textarea
                    rows={pastedImages.length > 0 ? 4 : 7}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="GoodNotesの共有ショートカットで送られたPDFテキストや、コピーした授業テキスト・重要メモがここに入ります。スライド画像だけを貼り付けた場合は空欄のままでOK！"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/50 p-3 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
            ) : (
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
                    accept="application/pdf,.pdf,image/*,text/plain,.txt,.md"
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
                        教科書・授業PDFをタップ選択 or ドロップ
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        複数PDFの一括選択OK ・ ページ範囲指定対応 ・ 画像ドロップも可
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
            )}
          </div>

          {/* Right: Metadata (Grade / Semester / Exam Term / Subject) */}
          <div className="lg:col-span-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                単元タイトル（空欄または複数PDF時は内容・ファイル名から自動設定）
              </label>
              <input
                type="text"
                disabled={
                  (inputMode === 'pdf' && selectedFiles.length > 1) ||
                  (inputMode === 'gdrive' && selectedDriveItems.length > 1)
                }
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={
                  (inputMode === 'pdf' && selectedFiles.length > 1) ||
                  (inputMode === 'gdrive' && selectedDriveItems.length > 1)
                    ? '複数PDFは各ノート・ファイル名から自動設定されます'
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
                  {inputMode === 'gdrive' && selectedDriveItems.length > 1
                    ? `Googleドライブの ${selectedDriveItems.length}件 を一括取り込み＆問題生成`
                    : inputMode === 'pdf' && selectedFiles.length > 1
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
              上の「GoodNotes直接受け取り」または「PDFファイルから」最初の単元を取り込んでスタートしましょう！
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
                                抽出されたテキスト（{unit.sourceFileName}）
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

import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfPageImage {
  pageNum: number;
  mimeType: 'image/jpeg';
  base64Data: string;
}

export interface PdfExtractionResult {
  fileName: string;
  pageCount: number;
  extractedPageRange: { start: number; end: number };
  extractedText: string;
  pdfDataUrl?: string;
  pageImages: PdfPageImage[];
  isLikelyScanned: boolean;
}

export interface PdfExtractOptions {
  startPage?: number;
  endPage?: number;
  capturePageImages?: boolean;
  maxImages?: number;
  onProgress?: (currentPage: number, totalPages: number, stage?: string) => void;
}

const MAX_STORED_PDF_BYTES = 4 * 1024 * 1024; // 4MBまでプレビュー用に保存

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました。'));
    reader.readAsDataURL(file);
  });
}

export async function inspectPdfPageCount(file: File): Promise<number> {
  if (
    file.type === 'text/plain' ||
    file.name.toLowerCase().endsWith('.txt') ||
    file.name.toLowerCase().endsWith('.md')
  ) {
    const text = await file.text();
    return Math.max(1, Math.ceil(text.length / 1500));
  }
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  return pdf.numPages;
}

async function renderPageToJpegBase64(
  page: pdfjsLib.PDFPageProxy,
  maxWidth = 1080
): Promise<string | null> {
  try {
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(1.8, Math.max(0.7, maxWidth / baseViewport.width));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    const base64 = dataUrl.split(',')[1];
    canvas.width = 0;
    canvas.height = 0;
    return base64 || null;
  } catch {
    return null;
  }
}

function selectSamplePageNumbers(start: number, end: number, maxCount: number): Set<number> {
  const total = end - start + 1;
  const result = new Set<number>();
  if (total <= maxCount) {
    for (let p = start; p <= end; p++) result.add(p);
    return result;
  }
  for (let i = 0; i < maxCount; i++) {
    const p = start + Math.round((i * (total - 1)) / (maxCount - 1));
    result.add(p);
  }
  return result;
}

export async function extractPdfContent(
  file: File,
  options: PdfExtractOptions = {}
): Promise<PdfExtractionResult> {
  const { onProgress } = options;

  // テキスト系ファイルも柔軟に受け付ける
  if (
    file.type === 'text/plain' ||
    file.name.toLowerCase().endsWith('.txt') ||
    file.name.toLowerCase().endsWith('.md')
  ) {
    const text = await file.text();
    const pages = Math.max(1, Math.ceil(text.length / 1500));
    return {
      fileName: file.name,
      pageCount: pages,
      extractedPageRange: { start: 1, end: pages },
      extractedText: text.trim(),
      pageImages: [],
      isLikelyScanned: false,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  const startPage = Math.max(1, Math.min(pageCount, options.startPage || 1));
  const endPage = Math.max(startPage, Math.min(pageCount, options.endPage || pageCount));
  const rangeTotal = endPage - startPage + 1;

  const pageTexts: string[] = [];
  let totalRawChars = 0;

  for (let pageNum = startPage; pageNum <= endPage; pageNum++) {
    onProgress?.(pageNum - startPage + 1, rangeTotal, 'テキスト・注釈を抽出中');
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const strings = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter((s) => s.trim().length > 0);
    let pageText = strings.join(' ').replace(/\s+/g, ' ').trim();

    // GoodNotes のテキストボックス・コメント注釈も拾う
    try {
      const annotations = await page.getAnnotations();
      const noteTexts = annotations
        .map((a) => {
          const content =
            typeof a?.contentsObj?.str === 'string'
              ? a.contentsObj.str
              : typeof a?.contents === 'string'
              ? a.contents
              : '';
          return content.trim();
        })
        .filter((s) => s.length > 0);
      if (noteTexts.length > 0) {
        pageText = `${pageText}\n[注釈・メモ] ${noteTexts.join(' / ')}`.trim();
      }
    } catch {
      // 注釈取得失敗は無視して継続
    }

    totalRawChars += pageText.length;
    if (pageText) {
      pageTexts.push(`【p.${pageNum}】\n${pageText}`);
    }
  }

  const avgCharsPerPage = totalRawChars / Math.max(1, rangeTotal);
  const isLikelyScanned = avgCharsPerPage < 35;

  // GoodNotesの手書き・スライド画像・スキャン教科書対応：必要時にページ画像を軽量JPEG化
  const pageImages: PdfPageImage[] = [];
  const shouldCaptureImages = options.capturePageImages || isLikelyScanned;
  if (shouldCaptureImages) {
    const maxImages = options.maxImages ?? 10;
    const samplePages = selectSamplePageNumbers(startPage, endPage, maxImages);
    let captured = 0;
    for (let pageNum = startPage; pageNum <= endPage; pageNum++) {
      if (!samplePages.has(pageNum)) continue;
      captured += 1;
      onProgress?.(captured, samplePages.size, 'GoodNotes手書き・図表スライドを画像解析用にレンダリング中');
      const page = await pdf.getPage(pageNum);
      const base64Data = await renderPageToJpegBase64(page);
      if (base64Data) {
        pageImages.push({ pageNum, mimeType: 'image/jpeg', base64Data });
      }
    }
  }

  let pdfDataUrl: string | undefined;
  if (file.size <= MAX_STORED_PDF_BYTES) {
    try {
      pdfDataUrl = await readFileAsDataUrl(file);
    } catch {
      pdfDataUrl = undefined;
    }
  }

  const extractedText = pageTexts.join('\n\n').trim();
  return {
    fileName: file.name,
    pageCount,
    extractedPageRange: { start: startPage, end: endPage },
    extractedText:
      extractedText ||
      `（p.${startPage}〜p.${endPage} は画像・手書き中心のPDFです。Gemini APIキーを設定すると手書きメモ・図表・化学構造式も含めて自動で読み取って本質カードと問題を作成できます。）`,
    pdfDataUrl,
    pageImages,
    isLikelyScanned,
  };
}

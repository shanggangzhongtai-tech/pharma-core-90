import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  fileName: string;
  pageCount: number;
  extractedText: string;
  pdfDataUrl?: string;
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

export async function extractPdfContent(
  file: File,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<PdfExtractionResult> {
  // テキスト系ファイルも柔軟に受け付ける
  if (file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt') || file.name.toLowerCase().endsWith('.md')) {
    const text = await file.text();
    return {
      fileName: file.name,
      pageCount: Math.max(1, Math.ceil(text.length / 1500)),
      extractedText: text.trim(),
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  const pageTexts: string[] = [];
  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    onProgress?.(pageNum, pageCount);
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const strings = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter((s) => s.trim().length > 0);
    const pageText = strings.join(' ').replace(/\s+/g, ' ').trim();
    if (pageText) {
      pageTexts.push(`【p.${pageNum}】\n${pageText}`);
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
    extractedText:
      extractedText ||
      '（このPDFは画像ベースのためテキストを自動抽出できませんでした。下のテキスト欄に重要ポイントを入力するか、OCR済みPDFをご利用ください。）',
    pdfDataUrl,
  };
}

import {
  cleanPastedLine,
  looksLikeKoreanPronunciation,
  parseSmartCustomEntry,
  splitMixedSingleLine,
} from '@/lib/japaneseAssist';

export const OCR_READY_STORAGE_KEY = 'wakachi:ocrReady';

export interface OcrProgress {
  status: string;
  progress: number;
}

export interface OcrCandidatePair {
  id: string;
  jp: string;
  ko: string;
  koPron: string;
  hasInlineFurigana: boolean;
}

export interface OcrPairParseResult {
  pairs: OcrCandidatePair[];
  ignoredLines: string[];
  rawText: string;
}

interface TesseractLoggerMessage {
  status?: string;
  progress?: number;
}

interface TesseractWorkerLike {
  recognize(image: Blob | File | string): Promise<{ data: { text: string } }>;
  terminate(): Promise<unknown>;
}

let cachedWorkerPromise: Promise<TesseractWorkerLike> | null = null;
let activeProgressHandler: ((progress: OcrProgress) => void) | null = null;

export function isOcrModelReady(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    return window.localStorage.getItem(OCR_READY_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOcrModelReady(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(OCR_READY_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

/**
 * Normalizes raw OCR text by trimming lines, collapsing extra spaces, and dropping empty lines.
 */
export function normalizeOcrText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

const OCR_KANA_PATTERN = /[\u3040-\u309f\u30a0-\u30ff]/;
const OCR_KANJI_PATTERN = /[\u4e00-\u9faf]/;
const OCR_HANGUL_PATTERN = /[가-힣]/;
const OCR_FURIGANA_PATTERN = /[\u4e00-\u9faf]+\s*[（(][\u3040-\u30ff]+[）)]/;
const OCR_SENTENCE_PUNCT_PATTERN = /[。？！?!.]/;

function countChars(text: string, pattern: RegExp): number {
  const global = new RegExp(pattern.source, 'g');
  return (text.match(global) ?? []).length;
}

function classifyOcrLine(line: string): 'jp' | 'ko' | 'noise' {
  const hasJa = OCR_KANA_PATTERN.test(line) || OCR_KANJI_PATTERN.test(line);
  const hasKo = OCR_HANGUL_PATTERN.test(line);

  if (!hasJa && !hasKo) {
    return 'noise';
  }

  // Filter single-character stray fragments (e.g. cut-off vertical edge chars).
  const compactLength = line.replace(/\s+/g, '').length;
  if (compactLength <= 1 && !OCR_SENTENCE_PUNCT_PATTERN.test(line)) {
    return 'noise';
  }

  if (OCR_FURIGANA_PATTERN.test(line)) {
    return 'jp';
  }
  if (hasJa && !hasKo) {
    return 'jp';
  }
  if (hasKo && !hasJa) {
    return 'ko';
  }

  const jaCount = countChars(line, /[\u3040-\u30ff\u4e00-\u9faf]/);
  const koCount = countChars(line, OCR_HANGUL_PATTERN);
  return jaCount >= koCount ? 'jp' : 'ko';
}

/**
 * Extracts paired Japanese/Korean phrase candidates from multi-line or noisy OCR text.
 * Unmatched page numbers, headings, and stray fragments are collected in `ignoredLines`.
 */
export function parseOcrCandidatePairs(raw: string): OcrPairParseResult {
  const rawText = normalizeOcrText(raw);
  if (!rawText) {
    return { pairs: [], ignoredLines: [], rawText: '' };
  }

  const expandedLines: string[] = [];
  for (const line of rawText.split('\n')) {
    const cleaned = cleanPastedLine(line).trim();
    if (!cleaned) continue;
    for (const part of splitMixedSingleLine(cleaned)) {
      const trimmed = part.trim();
      if (trimmed) {
        expandedLines.push(trimmed);
      }
    }
  }

  const classified: Array<{ kind: 'jp' | 'ko'; text: string }> = [];
  const ignoredLines: string[] = [];

  for (const line of expandedLines) {
    const kind = classifyOcrLine(line);
    if (kind === 'noise') {
      ignoredLines.push(line);
    } else {
      classified.push({ kind, text: line });
    }
  }

  const pairs: OcrCandidatePair[] = [];
  let i = 0;

  while (i < classified.length) {
    const current = classified[i];
    const next = classified[i + 1];

    if (!next) {
      ignoredLines.push(current.text);
      i += 1;
      continue;
    }

    // 3-line textbook layout: ko -> koPron -> jp
    const third = classified[i + 2];
    if (
      current.kind === 'ko' &&
      next.kind === 'ko' &&
      third?.kind === 'jp' &&
      looksLikeKoreanPronunciation(next.text)
    ) {
      const smart = parseSmartCustomEntry(`${third.text}\n${current.text}`);
      pairs.push({
        id: `ocr-pair-${pairs.length + 1}`,
        jp: smart.jp,
        ko: smart.ko,
        koPron: smart.hasInlineFurigana ? smart.koPron : next.text,
        hasInlineFurigana: smart.hasInlineFurigana,
      });
      i += 3;
      continue;
    }

    // Heading/label before a jp + ko pair (e.g. "동물원/수족관에서" -> jp -> "사진을 찍어도 될까요?").
    if (
      current.kind === 'ko' &&
      next.kind === 'jp' &&
      third?.kind === 'ko' &&
      !OCR_SENTENCE_PUNCT_PATTERN.test(current.text) &&
      OCR_SENTENCE_PUNCT_PATTERN.test(third.text)
    ) {
      ignoredLines.push(current.text);
      i += 1;
      continue;
    }

    // Consecutive same-language lines: treat earlier one as heading/noise and advance.
    if (current.kind === next.kind) {
      ignoredLines.push(current.text);
      i += 1;
      continue;
    }

    // Standard 2-line pair: jp + ko or ko + jp
    const jpLine = current.kind === 'jp' ? current.text : next.text;
    const koLine = current.kind === 'ko' ? current.text : next.text;
    const smart = parseSmartCustomEntry(`${jpLine}\n${koLine}`);

    let koPron = smart.koPron;
    let consumed = 2;

    // Optional trailing pronunciation line after jp + ko (only when no inline furigana).
    if (
      current.kind === 'jp' &&
      next.kind === 'ko' &&
      third?.kind === 'ko' &&
      !smart.hasInlineFurigana &&
      looksLikeKoreanPronunciation(third.text)
    ) {
      const fourth = classified[i + 3];
      if (!fourth || fourth.kind !== 'jp') {
        koPron = third.text;
        consumed = 3;
      }
    }

    pairs.push({
      id: `ocr-pair-${pairs.length + 1}`,
      jp: smart.jp,
      ko: smart.ko,
      koPron,
      hasInlineFurigana: smart.hasInlineFurigana,
    });
    i += consumed;
  }

  return { pairs, ignoredLines, rawText };
}

function mapOcrStatus(status: string | undefined): string {
  if (!status) return '글자 인식 준비 중...';
  const lower = status.toLowerCase();
  if (lower.includes('loading tesseract')) return '인식 엔진 불러오는 중...';
  if (lower.includes('loading language')) return '일본어/한국어 데이터 내려받는 중...';
  if (lower.includes('initializing')) return '인식기 준비 중...';
  if (lower.includes('recognizing')) return '글자 읽는 중...';
  return '처리 중...';
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException('OCR canceled', 'AbortError');
  }
}

/**
 * Downscales oversized photos to keep on-device OCR fast and memory-safe.
 */
export async function preprocessImageForOcr(
  file: File | Blob,
  maxDimension = 1200
): Promise<Blob | File> {
  if (
    typeof document === 'undefined' ||
    typeof createImageBitmap !== 'function'
  ) {
    return file;
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    if (width <= 0 || height <= 0) {
      return file;
    }

    const largest = Math.max(width, height);
    const scale = largest > maxDimension ? maxDimension / largest : 1;
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return file;
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((next) => resolve(next), 'image/png');
    });
    return blob ?? file;
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}

async function getOrCreateWorker(): Promise<TesseractWorkerLike> {
  if (!cachedWorkerPromise) {
    cachedWorkerPromise = (async () => {
      const tesseract = await import('tesseract.js');
      const worker = await tesseract.createWorker(['jpn', 'kor'], 1, {
        logger: (message: TesseractLoggerMessage) => {
          if (!activeProgressHandler) return;
          const progress =
            typeof message.progress === 'number' && Number.isFinite(message.progress)
              ? Math.max(0, Math.min(1, message.progress))
              : 0;
          activeProgressHandler({
            status: mapOcrStatus(message.status),
            progress,
          });
        },
      });
      markOcrModelReady();
      return worker as TesseractWorkerLike;
    })().catch((error) => {
      cachedWorkerPromise = null;
      throw error;
    });
  }
  return cachedWorkerPromise;
}

/**
 * Warms the local OCR worker ONLY after the user has previously downloaded the model.
 */
export function warmOcrWorker(): void {
  if (!isOcrModelReady()) {
    return;
  }
  void getOrCreateWorker().catch(() => {
    // Best-effort cache warm; errors are surfaced when the user triggers OCR.
  });
}

export async function extractTextFromImage(
  file: File | Blob,
  options?: {
    onProgress?: (progress: OcrProgress) => void;
    signal?: AbortSignal;
  }
): Promise<string> {
  const { onProgress, signal } = options ?? {};
  throwIfAborted(signal);

  onProgress?.({ status: '이미지 정리 중...', progress: 0.05 });
  const prepared = await preprocessImageForOcr(file);
  throwIfAborted(signal);

  activeProgressHandler = onProgress ?? null;
  try {
    const worker = await getOrCreateWorker();
    throwIfAborted(signal);
    onProgress?.({ status: '글자 읽는 중...', progress: 0.65 });
    const result = await worker.recognize(prepared);
    throwIfAborted(signal);
    onProgress?.({ status: '완료', progress: 1 });
    return normalizeOcrText(result.data.text);
  } finally {
    if (activeProgressHandler === (onProgress ?? null)) {
      activeProgressHandler = null;
    }
  }
}

export async function terminateOcrWorker(): Promise<void> {
  const current = cachedWorkerPromise;
  cachedWorkerPromise = null;
  activeProgressHandler = null;
  if (!current) return;
  try {
    const worker = await current;
    await worker.terminate();
  } catch {
    // Ignore termination errors.
  }
}

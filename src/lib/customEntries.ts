import { parseInlineFuriganaToken } from '@/lib/japaneseAssist';
import {
  mirrorToIndexedDb,
  readFromIndexedDb,
  requestPersistentStorage,
} from '@/lib/notebookSafety';
import type { Chunk, PhraseWithCategory } from '@/types/phrase';

export const CUSTOM_ENTRIES_STORAGE_KEY = 'wakachi:customEntries';
export const NOTEBOOK_BACKUP_SCHEMA = 'wakachi-notebook-v1';
export const EMPTY_CUSTOM_ENTRIES: CustomEntry[] = [];

export interface CustomEntry {
  id: string;
  ko: string;
  jp: string;
  koPron: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomEntryInput {
  ko: string;
  jp: string;
  koPron?: string;
  note?: string;
}

export interface NotebookBackupPayload {
  schema: typeof NOTEBOOK_BACKUP_SCHEMA;
  exportedAt: string;
  bookmarks: string[];
  entries: CustomEntry[];
}

function isValidCustomEntryRecord(value: unknown): value is CustomEntry {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const obj = value as Partial<CustomEntry>;
  return (
    typeof obj.id === 'string' &&
    obj.id.trim().length > 0 &&
    typeof obj.ko === 'string' &&
    obj.ko.trim().length > 0 &&
    typeof obj.jp === 'string' &&
    obj.jp.trim().length > 0
  );
}

function normalizeCustomEntry(record: CustomEntry): CustomEntry {
  const fallbackIso = new Date().toISOString();
  const createdAt =
    typeof record.createdAt === 'string' && record.createdAt.trim().length > 0
      ? record.createdAt
      : fallbackIso;
  const updatedAt =
    typeof record.updatedAt === 'string' && record.updatedAt.trim().length > 0
      ? record.updatedAt
      : createdAt;

  return {
    id: record.id.trim(),
    ko: record.ko.trim(),
    jp: record.jp.trim(),
    koPron: typeof record.koPron === 'string' ? record.koPron.trim() : '',
    note: typeof record.note === 'string' ? record.note.trim() : '',
    createdAt,
    updatedAt,
  };
}

/**
 * Safely parses stored custom notebook entries JSON into validated, unique items.
 */
export function parseCustomEntries(raw: string | null): CustomEntry[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    const seen = new Set<string>();
    const result: CustomEntry[] = [];
    for (const item of parsed) {
      if (!isValidCustomEntryRecord(item)) {
        continue;
      }
      const normalized = normalizeCustomEntry(item);
      if (seen.has(normalized.id)) {
        continue;
      }
      seen.add(normalized.id);
      result.push(normalized);
    }
    return result;
  } catch {
    return [];
  }
}

/**
 * Creates a normalized CustomEntry record from user form input.
 */
export function createCustomEntryRecord(
  input: CustomEntryInput,
  nowIso = new Date().toISOString(),
  id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
): CustomEntry {
  return {
    id: id.trim(),
    ko: input.ko.trim(),
    jp: input.jp.trim(),
    koPron: (input.koPron ?? '').trim(),
    note: (input.note ?? '').trim(),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Converts user-entered spaced Japanese (with optional [쉼] pause tokens) and pronunciation
 * into Wakachi chunks.
 */
export function buildChunksFromCustomEntry(entry: Pick<CustomEntry, 'jp' | 'koPron'>): Chunk[] {
  const rawTokens = entry.jp
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);

  const chunks: Chunk[] = [];
  for (const token of rawTokens) {
    if (token === '[쉼]') {
      if (chunks.length > 0) {
        chunks[chunks.length - 1].pauseAfter = true;
      }
      continue;
    }
    const parsed = parseInlineFuriganaToken(token);
    chunks.push({
      jp: parsed.jp,
      kana: parsed.kana,
      koPron: '',
      ...(parsed.hasFurigana ? { speechText: parsed.kana } : {}),
    });
  }

  if (chunks.length === 0) {
    chunks.push({
      jp: entry.jp.trim(),
      kana: entry.jp.trim(),
      koPron: '',
    });
  }

  // Never allow pauseAfter on the final chunk.
  delete chunks[chunks.length - 1].pauseAfter;

  const pronParts = entry.koPron
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0 && part !== '[쉼]');

  if (pronParts.length === chunks.length) {
    for (let i = 0; i < chunks.length; i += 1) {
      chunks[i].koPron = pronParts[i] ?? '';
    }
  } else if (pronParts.length > 0) {
    chunks[0].koPron = pronParts.join(' ');
  }

  return chunks;
}

/**
 * Adapts a custom entry to PhraseWithCategory so BigTextModal and ChunkDisplay can reuse it.
 */
export function customEntryToPhrase(entry: CustomEntry): PhraseWithCategory {
  return {
    id: entry.id,
    category: 'basics',
    situation: entry.note || '직접 추가',
    ko: entry.ko,
    chunks: buildChunksFromCustomEntry(entry),
    tip: entry.note,
    keywords: [],
    politeness: 'polite',
    essential: false,
    showToStaff: true,
    tripTypes: ['casual', 'business'],
    addedAt: entry.createdAt.slice(0, 10),
  };
}

/**
 * Builds a versioned JSON backup object containing bookmarks and custom entries.
 */
export function buildNotebookBackup(
  bookmarks: string[],
  entries: CustomEntry[],
  exportedAt = new Date().toISOString()
): NotebookBackupPayload {
  return {
    schema: NOTEBOOK_BACKUP_SCHEMA,
    exportedAt,
    bookmarks: [...bookmarks],
    entries: [...entries],
  };
}

/**
 * Validates and parses a notebook backup JSON string.
 */
export function parseNotebookBackup(
  raw: string
): { ok: true; data: NotebookBackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: '올바른 JSON 파일이 아닙니다.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: '백업 파일 형식을 읽을 수 없습니다.' };
  }

  const obj = parsed as Partial<NotebookBackupPayload>;
  if (obj.schema !== NOTEBOOK_BACKUP_SCHEMA) {
    return { ok: false, error: '지원하지 않는 Wakachi 백업 버전입니다.' };
  }

  if (!Array.isArray(obj.bookmarks) || !Array.isArray(obj.entries)) {
    return { ok: false, error: '백업 파일에 북마크 또는 단어 목록이 없습니다.' };
  }

  const bookmarks = obj.bookmarks
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());

  const entries = parseCustomEntries(JSON.stringify(obj.entries));

  return {
    ok: true,
    data: {
      schema: NOTEBOOK_BACKUP_SCHEMA,
      exportedAt:
        typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      bookmarks,
      entries,
    },
  };
}

function contentDedupeKey(entry: Pick<CustomEntry, 'ko' | 'jp'>): string {
  const koKey = entry.ko.trim().toLowerCase();
  const jpClean = parseInlineFuriganaToken(entry.jp.trim()).jp;
  const jpKey = jpClean.replaceAll('[쉼]', '').replace(/\s+/g, '');
  return `${koKey}::${jpKey}`;
}

/**
 * Merges incoming custom entries without overwriting or duplicating existing items.
 */
export function mergeCustomEntries(
  existing: CustomEntry[],
  incoming: CustomEntry[]
): { merged: CustomEntry[]; addedCount: number } {
  const seenIds = new Set(existing.map((e) => e.id));
  const seenKeys = new Set(existing.map((e) => contentDedupeKey(e)));
  const merged = [...existing];
  let addedCount = 0;

  for (const item of incoming) {
    if (!isValidCustomEntryRecord(item)) {
      continue;
    }
    const normalized = normalizeCustomEntry(item);
    const key = contentDedupeKey(normalized);
    if (seenIds.has(normalized.id) || seenKeys.has(key)) {
      continue;
    }
    seenIds.add(normalized.id);
    seenKeys.add(key);
    merged.push(normalized);
    addedCount += 1;
  }

  return { merged, addedCount };
}

const customEntryListeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedEntries: CustomEntry[] = EMPTY_CUSTOM_ENTRIES;

function notifyCustomEntryListeners() {
  for (const listener of customEntryListeners) {
    listener();
  }
}

export function subscribeCustomEntries(callback: () => void): () => void {
  customEntryListeners.add(callback);
  window.addEventListener('storage', callback);
  return () => {
    customEntryListeners.delete(callback);
    window.removeEventListener('storage', callback);
  };
}

export function readCustomEntriesSnapshot(): CustomEntry[] {
  if (typeof window === 'undefined') {
    return EMPTY_CUSTOM_ENTRIES;
  }
  try {
    const raw = window.localStorage.getItem(CUSTOM_ENTRIES_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedEntries;
    }
    cachedRaw = raw;
    const parsed = parseCustomEntries(raw);
    cachedEntries = parsed.length === 0 ? EMPTY_CUSTOM_ENTRIES : parsed;
    return cachedEntries;
  } catch {
    return EMPTY_CUSTOM_ENTRIES;
  }
}

function writeCustomEntries(next: CustomEntry[]) {
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(CUSTOM_ENTRIES_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedEntries = next.length === 0 ? EMPTY_CUSTOM_ENTRIES : next;
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
  void mirrorToIndexedDb('customEntries', next);
  if (next.length > 0) {
    void requestPersistentStorage();
  }
  notifyCustomEntryListeners();
}

export function addCustomEntry(input: CustomEntryInput): CustomEntry {
  const created = createCustomEntryRecord(input);
  writeCustomEntries([created, ...readCustomEntriesSnapshot()]);
  return created;
}

export function updateCustomEntry(id: string, input: CustomEntryInput): void {
  const nowIso = new Date().toISOString();
  const next = readCustomEntriesSnapshot().map((entry) =>
    entry.id === id
      ? {
          ...entry,
          ko: input.ko.trim(),
          jp: input.jp.trim(),
          koPron: (input.koPron ?? '').trim(),
          note: (input.note ?? '').trim(),
          updatedAt: nowIso,
        }
      : entry
  );
  writeCustomEntries(next);
}

export function deleteCustomEntry(id: string): void {
  writeCustomEntries(readCustomEntriesSnapshot().filter((entry) => entry.id !== id));
}

export function clearCustomEntries(): void {
  writeCustomEntries([]);
}

export function mergeImportedCustomEntries(incoming: CustomEntry[]): number {
  const { merged, addedCount } = mergeCustomEntries(readCustomEntriesSnapshot(), incoming);
  if (addedCount > 0) {
    writeCustomEntries(merged);
  }
  return addedCount;
}

/**
 * Seeds IndexedDB when localStorage has entries, or auto-recovers entries from IndexedDB
 * when localStorage is empty (e.g., after browser storage eviction).
 */
export async function syncOrRecoverCustomEntriesFromIndexedDb(): Promise<number> {
  if (typeof window === 'undefined') {
    return 0;
  }
  const current = readCustomEntriesSnapshot();
  const mirrored = await readFromIndexedDb('customEntries');
  if (current.length > 0) {
    if (!Array.isArray(mirrored) || mirrored.length === 0) {
      await mirrorToIndexedDb('customEntries', current);
    }
    void requestPersistentStorage();
    return 0;
  }
  if (!Array.isArray(mirrored) || mirrored.length === 0) {
    return 0;
  }
  const recovered = parseCustomEntries(JSON.stringify(mirrored));
  if (recovered.length === 0) {
    return 0;
  }
  return mergeImportedCustomEntries(recovered);
}

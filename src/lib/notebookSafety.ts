export const NOTEBOOK_IDB_NAME = 'wakachi-notebook-db';
export const NOTEBOOK_IDB_STORE = 'kv';
export const NOTEBOOK_IDB_VERSION = 1;
export const BACKUP_META_STORAGE_KEY = 'wakachi:backupMeta';

export type NotebookMirrorKey = 'customEntries' | 'bookmarks';

export interface BackupEntryShape {
  id: string;
  ko: string;
  jp: string;
  koPron: string;
  note: string;
  updatedAt: string;
}

export interface BackupMeta {
  exportedAt: string;
  fingerprint: string;
  entryCount: number;
  bookmarkCount: number;
}

export interface BackupReminderStatus {
  needsBackup: boolean;
  reason: 'never' | 'changed' | 'up-to-date';
  deltaEntries: number;
}

let persistRequested = false;

export function isIndexedDbSupported(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window;
}

function openNotebookDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbSupported()) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(NOTEBOOK_IDB_NAME, NOTEBOOK_IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(NOTEBOOK_IDB_STORE)) {
          db.createObjectStore(NOTEBOOK_IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function mirrorToIndexedDb(key: NotebookMirrorKey, value: unknown): Promise<void> {
  const db = await openNotebookDb();
  if (!db) {
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(NOTEBOOK_IDB_STORE, 'readwrite');
      tx.objectStore(NOTEBOOK_IDB_STORE).put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function readFromIndexedDb(key: NotebookMirrorKey): Promise<unknown | null> {
  const db = await openNotebookDb();
  if (!db) {
    return null;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(NOTEBOOK_IDB_STORE, 'readonly');
      const request = tx.objectStore(NOTEBOOK_IDB_STORE).get(key);
      request.onsuccess = () => {
        db.close();
        resolve(request.result ?? null);
      };
      request.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (persistRequested || typeof navigator === 'undefined') {
    return false;
  }
  const persistFn = navigator.storage?.persist;
  if (typeof persistFn !== 'function') {
    return false;
  }
  persistRequested = true;
  try {
    return await persistFn.call(navigator.storage);
  } catch {
    return false;
  }
}

export function computeNotebookFingerprint(
  entries: readonly BackupEntryShape[],
  bookmarks: readonly string[]
): string {
  const payload = JSON.stringify({
    e: entries.map((entry) => [
      entry.id,
      entry.ko,
      entry.jp,
      entry.koPron,
      entry.note,
      entry.updatedAt,
    ]),
    b: bookmarks,
  });

  // FNV-1a 32-bit hash (deterministic, fast, zero external deps).
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `e${entries.length}-b${bookmarks.length}-${hex}`;
}

export function parseBackupMeta(raw: string | null): BackupMeta | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<BackupMeta>;
    if (
      typeof parsed.exportedAt !== 'string' ||
      parsed.exportedAt.trim().length === 0 ||
      typeof parsed.fingerprint !== 'string' ||
      parsed.fingerprint.trim().length === 0 ||
      typeof parsed.entryCount !== 'number' ||
      !Number.isFinite(parsed.entryCount) ||
      parsed.entryCount < 0 ||
      typeof parsed.bookmarkCount !== 'number' ||
      !Number.isFinite(parsed.bookmarkCount) ||
      parsed.bookmarkCount < 0
    ) {
      return null;
    }
    return {
      exportedAt: parsed.exportedAt,
      fingerprint: parsed.fingerprint,
      entryCount: parsed.entryCount,
      bookmarkCount: parsed.bookmarkCount,
    };
  } catch {
    return null;
  }
}

export function evaluateBackupReminder(
  entries: readonly BackupEntryShape[],
  bookmarks: readonly string[],
  meta: BackupMeta | null
): BackupReminderStatus {
  if (entries.length === 0) {
    return { needsBackup: false, reason: 'up-to-date', deltaEntries: 0 };
  }
  if (!meta) {
    return { needsBackup: true, reason: 'never', deltaEntries: entries.length };
  }
  const currentFingerprint = computeNotebookFingerprint(entries, bookmarks);
  if (meta.fingerprint === currentFingerprint) {
    return { needsBackup: false, reason: 'up-to-date', deltaEntries: 0 };
  }
  return {
    needsBackup: true,
    reason: 'changed',
    deltaEntries: Math.max(0, entries.length - meta.entryCount),
  };
}

const backupMetaListeners = new Set<() => void>();
let cachedMetaRaw: string | null = null;
let cachedMetaValue: BackupMeta | null = null;

function notifyBackupMetaListeners() {
  for (const listener of backupMetaListeners) {
    listener();
  }
}

export function subscribeBackupMeta(callback: () => void): () => void {
  backupMetaListeners.add(callback);
  window.addEventListener('storage', callback);
  return () => {
    backupMetaListeners.delete(callback);
    window.removeEventListener('storage', callback);
  };
}

export function readBackupMetaSnapshot(): BackupMeta | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(BACKUP_META_STORAGE_KEY);
    if (raw === cachedMetaRaw) {
      return cachedMetaValue;
    }
    cachedMetaRaw = raw;
    cachedMetaValue = parseBackupMeta(raw);
    return cachedMetaValue;
  } catch {
    return null;
  }
}

export function recordBackupExport(
  entries: readonly BackupEntryShape[],
  bookmarks: readonly string[],
  exportedAt = new Date().toISOString()
): BackupMeta {
  const meta: BackupMeta = {
    exportedAt,
    fingerprint: computeNotebookFingerprint(entries, bookmarks),
    entryCount: entries.length,
    bookmarkCount: bookmarks.length,
  };
  try {
    const raw = JSON.stringify(meta);
    window.localStorage.setItem(BACKUP_META_STORAGE_KEY, raw);
    cachedMetaRaw = raw;
    cachedMetaValue = meta;
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
  notifyBackupMetaListeners();
  return meta;
}

export interface ShareableNavigator {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  canShare?: (data?: ShareData) => boolean;
  share?: (data?: ShareData) => Promise<void>;
}

export type BackupShareResult = 'shared' | 'cancelled' | 'unsupported';

export function isIosDevice(
  nav: ShareableNavigator | undefined = typeof navigator === 'undefined' ? undefined : navigator
): boolean {
  if (!nav) {
    return false;
  }
  const ua = nav.userAgent ?? '';
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return true;
  }
  // iPadOS 13+ Safari reports platform "MacIntel" with touch points > 1.
  return nav.platform === 'MacIntel' && (nav.maxTouchPoints ?? 0) > 1;
}

export async function tryShareBackupOnIos(
  jsonText: string,
  filename: string,
  nav: ShareableNavigator | undefined = typeof navigator === 'undefined' ? undefined : navigator
): Promise<BackupShareResult> {
  if (
    !isIosDevice(nav) ||
    typeof File === 'undefined' ||
    typeof nav?.canShare !== 'function' ||
    typeof nav?.share !== 'function'
  ) {
    return 'unsupported';
  }

  let shareFile: File | null = null;
  for (const type of ['application/json', 'text/plain']) {
    const candidate = new File([jsonText], filename, { type });
    try {
      if (nav.canShare({ files: [candidate] })) {
        shareFile = candidate;
        break;
      }
    } catch {
      // Try next MIME type if the browser rejects this one.
    }
  }

  if (!shareFile) {
    return 'unsupported';
  }

  try {
    await nav.share({ files: [shareFile], title: filename });
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

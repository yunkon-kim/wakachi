import {
  mirrorToIndexedDb,
  readFromIndexedDb,
  requestPersistentStorage,
} from '@/lib/notebookSafety';
import type { PhraseWithCategory } from '@/types/phrase';

export const BOOKMARKS_STORAGE_KEY = 'wakachi:bookmarks';
export const EMPTY_BOOKMARKS: string[] = [];

/**
 * Parses a stored JSON bookmark ID list into unique non-empty strings.
 */
export function parseBookmarkIds(raw: string | null): string[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string') {
        const trimmed = item.trim();
        if (trimmed.length > 0 && !seen.has(trimmed)) {
          seen.add(trimmed);
          result.push(trimmed);
        }
      }
    }
    return result;
  } catch {
    return [];
  }
}

/**
 * Toggles a phrase ID in the bookmark list (newly added IDs appear first).
 */
export function toggleBookmarkId(ids: string[], phraseId: string): string[] {
  if (ids.includes(phraseId)) {
    return ids.filter((id) => id !== phraseId);
  }
  return [phraseId, ...ids];
}

/**
 * Merges incoming bookmark IDs into existing IDs without duplicating or removing existing entries.
 */
export function mergeBookmarkIds(
  existing: string[],
  incoming: string[]
): { merged: string[]; addedCount: number } {
  const seen = new Set(existing);
  const merged = [...existing];
  let addedCount = 0;

  for (const rawId of incoming) {
    const id = rawId.trim();
    if (!id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    merged.push(id);
    addedCount += 1;
  }

  return { merged, addedCount };
}

/**
 * Returns bookmarked phrases in bookmark order, ignoring stale or unknown IDs.
 */
export function selectBookmarkedPhrases(
  phrases: PhraseWithCategory[],
  bookmarkIds: string[]
): PhraseWithCategory[] {
  if (bookmarkIds.length === 0) {
    return [];
  }
  const byId = new Map<string, PhraseWithCategory>();
  for (const phrase of phrases) {
    byId.set(phrase.id, phrase);
  }
  const selected: PhraseWithCategory[] = [];
  for (const id of bookmarkIds) {
    const match = byId.get(id);
    if (match) {
      selected.push(match);
    }
  }
  return selected;
}

const bookmarkListeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedIds: string[] = EMPTY_BOOKMARKS;

function notifyBookmarkListeners() {
  for (const listener of bookmarkListeners) {
    listener();
  }
}

export function subscribeBookmarks(callback: () => void): () => void {
  bookmarkListeners.add(callback);
  window.addEventListener('storage', callback);
  return () => {
    bookmarkListeners.delete(callback);
    window.removeEventListener('storage', callback);
  };
}

export function readBookmarksSnapshot(): string[] {
  if (typeof window === 'undefined') {
    return EMPTY_BOOKMARKS;
  }
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedIds;
    }
    cachedRaw = raw;
    const parsed = parseBookmarkIds(raw);
    cachedIds = parsed.length === 0 ? EMPTY_BOOKMARKS : parsed;
    return cachedIds;
  } catch {
    return EMPTY_BOOKMARKS;
  }
}

function writeBookmarks(next: string[]) {
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedIds = next.length === 0 ? EMPTY_BOOKMARKS : next;
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
  void mirrorToIndexedDb('bookmarks', next);
  if (next.length > 0) {
    void requestPersistentStorage();
  }
  notifyBookmarkListeners();
}

export function toggleBookmark(phraseId: string): void {
  writeBookmarks(toggleBookmarkId(readBookmarksSnapshot(), phraseId));
}

export function clearBookmarks(): void {
  writeBookmarks([]);
}

export function mergeBookmarks(incomingIds: string[]): number {
  const { merged, addedCount } = mergeBookmarkIds(readBookmarksSnapshot(), incomingIds);
  if (addedCount > 0) {
    writeBookmarks(merged);
  }
  return addedCount;
}

/**
 * Seeds IndexedDB when localStorage has bookmarks, or auto-recovers bookmarks from IndexedDB
 * when localStorage is empty.
 */
export async function syncOrRecoverBookmarksFromIndexedDb(): Promise<number> {
  if (typeof window === 'undefined') {
    return 0;
  }
  const current = readBookmarksSnapshot();
  const mirrored = await readFromIndexedDb('bookmarks');
  if (current.length > 0) {
    if (!Array.isArray(mirrored) || mirrored.length === 0) {
      await mirrorToIndexedDb('bookmarks', current);
    }
    void requestPersistentStorage();
    return 0;
  }
  if (!Array.isArray(mirrored) || mirrored.length === 0) {
    return 0;
  }
  const recovered = parseBookmarkIds(JSON.stringify(mirrored));
  if (recovered.length === 0) {
    return 0;
  }
  return mergeBookmarks(recovered);
}

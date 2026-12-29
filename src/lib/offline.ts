export interface CacheManifest {
  version: string;
  dataVersion: string;
  phraseCount: number;
  categoryCount: number;
  assets: string[];
}

export interface OfflineMeta {
  version: string;
  dataVersion: string;
  phraseCount: number;
  categoryCount: number;
  assetCount: number;
  savedAt: string;
}

export type OfflineState = 'unsupported' | 'not-saved' | 'saved' | 'update-available';

export const OFFLINE_CACHE_PREFIX = 'wakachi-offline-';
export const OFFLINE_META_STORAGE_KEY = 'wakachi:offlineMeta';

export function isWakachiCacheName(name: string): boolean {
  return name.startsWith(OFFLINE_CACHE_PREFIX);
}

export function getCacheNameForVersion(version: string): string {
  return `${OFFLINE_CACHE_PREFIX}${version}`;
}

export function parseCacheManifest(input: unknown): CacheManifest | null {
  if (!input || typeof input !== 'object') {
    return null;
  }
  const obj = input as Record<string, unknown>;
  if (
    typeof obj.version !== 'string' ||
    obj.version.trim().length === 0 ||
    typeof obj.dataVersion !== 'string' ||
    obj.dataVersion.trim().length === 0 ||
    typeof obj.phraseCount !== 'number' ||
    typeof obj.categoryCount !== 'number' ||
    !Array.isArray(obj.assets) ||
    obj.assets.length === 0 ||
    !obj.assets.every((asset) => typeof asset === 'string' && asset.trim().length > 0)
  ) {
    return null;
  }

  return {
    version: obj.version,
    dataVersion: obj.dataVersion,
    phraseCount: obj.phraseCount,
    categoryCount: obj.categoryCount,
    assets: obj.assets,
  };
}

export function resolveOfflineState(
  supported: boolean,
  savedMeta: OfflineMeta | null,
  remoteVersion: string | null
): OfflineState {
  if (!supported) {
    return 'unsupported';
  }
  if (!savedMeta) {
    return 'not-saved';
  }
  if (remoteVersion && remoteVersion !== savedMeta.version) {
    return 'update-available';
  }
  return 'saved';
}

export function isOfflineStorageSupported(): boolean {
  return typeof window !== 'undefined' && 'caches' in window && 'serviceWorker' in navigator;
}

const offlineListeners = new Set<() => void>();
let cachedMetaRaw: string | null = null;
let cachedMetaValue: OfflineMeta | null = null;

function notifyOfflineListeners() {
  for (const listener of offlineListeners) {
    listener();
  }
}

export function subscribeOfflineMeta(callback: () => void): () => void {
  offlineListeners.add(callback);
  window.addEventListener('storage', callback);
  return () => {
    offlineListeners.delete(callback);
    window.removeEventListener('storage', callback);
  };
}

export function readOfflineMetaSnapshot(): OfflineMeta | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(OFFLINE_META_STORAGE_KEY);
    if (raw === cachedMetaRaw) {
      return cachedMetaValue;
    }
    cachedMetaRaw = raw;
    if (!raw) {
      cachedMetaValue = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<OfflineMeta>;
    if (
      typeof parsed.version !== 'string' ||
      typeof parsed.dataVersion !== 'string' ||
      typeof parsed.phraseCount !== 'number' ||
      typeof parsed.categoryCount !== 'number' ||
      typeof parsed.assetCount !== 'number' ||
      typeof parsed.savedAt !== 'string'
    ) {
      cachedMetaValue = null;
      return null;
    }
    cachedMetaValue = {
      version: parsed.version,
      dataVersion: parsed.dataVersion,
      phraseCount: parsed.phraseCount,
      categoryCount: parsed.categoryCount,
      assetCount: parsed.assetCount,
      savedAt: parsed.savedAt,
    };
    return cachedMetaValue;
  } catch {
    return null;
  }
}

export function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

export function readOnlineStatusSnapshot(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

export async function fetchCacheManifest(): Promise<CacheManifest> {
  const response = await fetch('./cache-manifest.json', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`매니페스트를 불러오지 못했습니다. (HTTP ${response.status})`);
  }
  const parsed = parseCacheManifest(await response.json());
  if (!parsed) {
    throw new Error('캐시 매니페스트 형식이 올바르지 않습니다.');
  }
  return parsed;
}

export async function saveOfflineBundle(): Promise<OfflineMeta> {
  if (!isOfflineStorageSupported()) {
    throw new Error('이 브라우저는 오프라인 저장(Service Worker / Cache API)을 지원하지 않습니다.');
  }

  const manifest = await fetchCacheManifest();
  const cacheName = getCacheNameForVersion(manifest.version);
  const cache = await caches.open(cacheName);

  try {
    for (const asset of manifest.assets) {
      const request = new Request(asset);
      const response = await fetch(request, { cache: 'reload' });
      if (!response.ok) {
        throw new Error(`파일 캐싱 실패: ${asset} (HTTP ${response.status})`);
      }
      await cache.put(request, response);
    }
  } catch (err) {
    await caches.delete(cacheName);
    throw err;
  }

  const existingNames = await caches.keys();
  for (const name of existingNames) {
    if (isWakachiCacheName(name) && name !== cacheName) {
      await caches.delete(name);
    }
  }

  await navigator.serviceWorker.register('./sw.js', { scope: './' });
  await navigator.serviceWorker.ready;

  const meta: OfflineMeta = {
    version: manifest.version,
    dataVersion: manifest.dataVersion,
    phraseCount: manifest.phraseCount,
    categoryCount: manifest.categoryCount,
    assetCount: manifest.assets.length,
    savedAt: new Date().toISOString(),
  };

  try {
    const raw = JSON.stringify(meta);
    window.localStorage.setItem(OFFLINE_META_STORAGE_KEY, raw);
    cachedMetaRaw = raw;
    cachedMetaValue = meta;
  } catch {
    // Ignore storage quota errors while keeping cache valid.
  }

  notifyOfflineListeners();
  return meta;
}

export async function clearOfflineBundle(): Promise<void> {
  if (isOfflineStorageSupported()) {
    const names = await caches.keys();
    for (const name of names) {
      if (isWakachiCacheName(name)) {
        await caches.delete(name);
      }
    }

    const registrations = await navigator.serviceWorker.getRegistrations();
    for (const registration of registrations) {
      const scriptUrl =
        registration.active?.scriptURL ??
        registration.waiting?.scriptURL ??
        registration.installing?.scriptURL ??
        '';
      if (scriptUrl.endsWith('/sw.js')) {
        await registration.unregister();
      }
    }
  }

  try {
    window.localStorage.removeItem(OFFLINE_META_STORAGE_KEY);
    cachedMetaRaw = null;
    cachedMetaValue = null;
  } catch {
    // Ignore storage errors.
  }

  notifyOfflineListeners();
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getCacheNameForVersion,
  isWakachiCacheName,
  parseCacheManifest,
  resolveOfflineState,
  saveOfflineBundle,
  type OfflineMeta,
} from '@/lib/offline';

const sampleMeta: OfflineMeta = {
  version: 'abc123def456',
  dataVersion: '2be5309636a3',
  phraseCount: 22,
  categoryCount: 7,
  assetCount: 8,
  savedAt: '2026-12-29T07:00:00.000Z',
};

describe('offline helpers', () => {
  it('creates and recognizes Wakachi offline cache names', () => {
    const name = getCacheNameForVersion('abc123def456');
    expect(name).toBe('wakachi-offline-abc123def456');
    expect(isWakachiCacheName(name)).toBe(true);
    expect(isWakachiCacheName('other-cache-v1')).toBe(false);
  });

  it('validates cache manifest payloads safely', () => {
    expect(
      parseCacheManifest({
        version: 'abc123def456',
        dataVersion: '2be5309636a3',
        phraseCount: 22,
        categoryCount: 7,
        assets: ['./', './data/dataset.json'],
      })
    ).toEqual({
      version: 'abc123def456',
      dataVersion: '2be5309636a3',
      phraseCount: 22,
      categoryCount: 7,
      assets: ['./', './data/dataset.json'],
    });

    expect(parseCacheManifest(null)).toBeNull();
    expect(parseCacheManifest({ version: 'abc', assets: [] })).toBeNull();
    expect(parseCacheManifest({ version: '', dataVersion: 'x', assets: ['./'] })).toBeNull();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves offline UI state accurately', () => {
    expect(resolveOfflineState(false, null, null)).toBe('unsupported');
    expect(resolveOfflineState(true, null, 'abc123def456')).toBe('not-saved');
    expect(resolveOfflineState(true, sampleMeta, null)).toBe('saved');
    expect(resolveOfflineState(true, sampleMeta, 'abc123def456')).toBe('saved');
    expect(resolveOfflineState(true, sampleMeta, 'new999version')).toBe('update-available');
  });

  it('deletes the partial cache when downloading an asset fails midway', async () => {
    const deleteCache = vi.fn().mockResolvedValue(true);
    const putCache = vi.fn().mockResolvedValue(undefined);
    const openCache = vi.fn().mockResolvedValue({ put: putCache });

    vi.stubGlobal('window', {
      caches: {},
    });
    vi.stubGlobal(
      'Request',
      class FakeRequest {
        url: string;
        constructor(url: string) {
          this.url = url;
        }
      }
    );
    vi.stubGlobal('caches', {
      open: openCache,
      delete: deleteCache,
      keys: vi.fn().mockResolvedValue([]),
    });
    vi.stubGlobal('navigator', {
      serviceWorker: {
        register: vi.fn(),
        ready: Promise.resolve(),
      },
    });
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            version: 'partial123',
            dataVersion: 'data123',
            phraseCount: 1,
            categoryCount: 1,
            assets: ['./', './missing.js'],
          }),
        })
        .mockResolvedValueOnce({ ok: true, status: 200 })
        .mockResolvedValueOnce({ ok: false, status: 404 })
    );

    await expect(saveOfflineBundle()).rejects.toThrow('HTTP 404');
    expect(openCache).toHaveBeenCalledWith('wakachi-offline-partial123');
    expect(putCache).toHaveBeenCalledTimes(1);
    expect(deleteCache).toHaveBeenCalledWith('wakachi-offline-partial123');
  });
});

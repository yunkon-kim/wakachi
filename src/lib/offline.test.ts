import { describe, expect, it } from 'vitest';
import {
  getCacheNameForVersion,
  isWakachiCacheName,
  parseCacheManifest,
  resolveOfflineState,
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

  it('resolves offline UI state accurately', () => {
    expect(resolveOfflineState(false, null, null)).toBe('unsupported');
    expect(resolveOfflineState(true, null, 'abc123def456')).toBe('not-saved');
    expect(resolveOfflineState(true, sampleMeta, null)).toBe('saved');
    expect(resolveOfflineState(true, sampleMeta, 'abc123def456')).toBe('saved');
    expect(resolveOfflineState(true, sampleMeta, 'new999version')).toBe('update-available');
  });
});

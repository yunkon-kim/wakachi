import { describe, expect, it, vi } from 'vitest';
import {
  type BackupEntryShape,
  computeNotebookFingerprint,
  evaluateBackupReminder,
  isIndexedDbSupported,
  isIosDevice,
  parseBackupMeta,
  tryShareBackupOnIos,
} from '@/lib/notebookSafety';

const SAMPLE_ENTRIES: BackupEntryShape[] = [
  {
    id: 'c1',
    ko: '물 주세요',
    jp: 'お水を ください。',
    koPron: '오미즈오 쿠다사이',
    note: '식당',
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
];

describe('notebookSafety helpers', () => {
  it('returns false for IndexedDB in Node/SSR environment', () => {
    expect(isIndexedDbSupported()).toBe(false);
  });

  it('produces deterministic fingerprints sensitive to content changes', () => {
    const base = computeNotebookFingerprint(SAMPLE_ENTRIES, ['basics-excuse-me']);
    expect(base).toBe(computeNotebookFingerprint(SAMPLE_ENTRIES, ['basics-excuse-me']));
    expect(base).not.toBe(computeNotebookFingerprint(SAMPLE_ENTRIES, []));
    expect(base).not.toBe(
      computeNotebookFingerprint(
        [{ ...SAMPLE_ENTRIES[0], koPron: '오미즈오쿠다사이' }],
        ['basics-excuse-me']
      )
    );
  });

  it('validates stored BackupMeta JSON strictly', () => {
    expect(parseBackupMeta(null)).toBeNull();
    expect(parseBackupMeta('{broken')).toBeNull();
    expect(parseBackupMeta(JSON.stringify({ exportedAt: '2026-12-30' }))).toBeNull();

    const valid = {
      exportedAt: '2026-12-30T00:00:00.000Z',
      fingerprint: 'e1-b0-12345678',
      entryCount: 1,
      bookmarkCount: 0,
    };
    expect(parseBackupMeta(JSON.stringify(valid))).toEqual(valid);
  });

  it('evaluates backup reminder status across all states', () => {
    // 1. No custom entries
    expect(evaluateBackupReminder([], ['basics-excuse-me'], null)).toEqual({
      needsBackup: false,
      reason: 'up-to-date',
      deltaEntries: 0,
    });

    // 2. Entries exist, never backed up
    expect(evaluateBackupReminder(SAMPLE_ENTRIES, [], null)).toEqual({
      needsBackup: true,
      reason: 'never',
      deltaEntries: 1,
    });

    const syncedMeta = {
      exportedAt: '2026-12-30T00:00:00.000Z',
      fingerprint: computeNotebookFingerprint(SAMPLE_ENTRIES, []),
      entryCount: 1,
      bookmarkCount: 0,
    };

    // 3. Up-to-date with last backup
    expect(evaluateBackupReminder(SAMPLE_ENTRIES, [], syncedMeta)).toEqual({
      needsBackup: false,
      reason: 'up-to-date',
      deltaEntries: 0,
    });

    // 4. New entry added after backup
    const added = [
      ...SAMPLE_ENTRIES,
      {
        id: 'c2',
        ko: '계산해 주세요',
        jp: 'お会計を お願いします。',
        koPron: '오카이케이오 오네가이시마스',
        note: '식당',
        updatedAt: '2026-12-30T00:05:00.000Z',
      },
    ];
    expect(evaluateBackupReminder(added, [], syncedMeta)).toEqual({
      needsBackup: true,
      reason: 'changed',
      deltaEntries: 1,
    });

    // 5. Existing entry edited after backup (deltaEntries 0)
    const edited = [{ ...SAMPLE_ENTRIES[0], note: '출장' }];
    expect(evaluateBackupReminder(edited, [], syncedMeta)).toEqual({
      needsBackup: true,
      reason: 'changed',
      deltaEntries: 0,
    });
  });

  it('detects iOS and iPadOS devices while excluding macOS and Android', () => {
    expect(
      isIosDevice({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })
    ).toBe(true);
    expect(isIosDevice({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)' })).toBe(true);
    expect(
      isIosDevice({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        platform: 'MacIntel',
        maxTouchPoints: 5,
      })
    ).toBe(true);
    expect(
      isIosDevice({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        platform: 'MacIntel',
        maxTouchPoints: 0,
      })
    ).toBe(false);
    expect(
      isIosDevice({ userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S921N)' })
    ).toBe(false);
    expect(
      isIosDevice({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0' })
    ).toBe(false);
  });

  it('skips Web Share on non-iOS devices so direct download stays active', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);

    const result = await tryShareBackupOnIos('{}', 'backup.json', {
      userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S921N)',
      canShare,
      share,
    });

    expect(result).toBe('unsupported');
    expect(canShare).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });

  it('shares JSON file on iOS when supported and falls back to text/plain if needed', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShareJson = vi.fn().mockReturnValue(true);
    const iosUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';

    const jsonResult = await tryShareBackupOnIos('{"ok":true}', 'wakachi-backup.json', {
      userAgent: iosUa,
      canShare: canShareJson,
      share,
    });
    expect(jsonResult).toBe('shared');
    expect(share).toHaveBeenCalledTimes(1);
    const sharedJsonFile = share.mock.calls[0]?.[0]?.files?.[0] as File;
    expect(sharedJsonFile.name).toBe('wakachi-backup.json');
    expect(sharedJsonFile.type).toBe('application/json');

    const sharePlain = vi.fn().mockResolvedValue(undefined);
    const canSharePlainOnly = vi.fn((data?: ShareData) => {
      const file = data?.files?.[0];
      return file?.type === 'text/plain';
    });

    const plainResult = await tryShareBackupOnIos('{"ok":true}', 'wakachi-backup.json', {
      userAgent: iosUa,
      canShare: canSharePlainOnly,
      share: sharePlain,
    });
    expect(plainResult).toBe('shared');
    const sharedPlainFile = sharePlain.mock.calls[0]?.[0]?.files?.[0] as File;
    expect(sharedPlainFile.name).toBe('wakachi-backup.json');
    expect(sharedPlainFile.type).toBe('text/plain');
  });

  it('maps AbortError to cancelled and other errors to unsupported', async () => {
    const iosUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';
    const abortError = new Error('User cancelled');
    abortError.name = 'AbortError';

    const cancelled = await tryShareBackupOnIos('{}', 'backup.json', {
      userAgent: iosUa,
      canShare: () => true,
      share: () => Promise.reject(abortError),
    });
    expect(cancelled).toBe('cancelled');

    const failed = await tryShareBackupOnIos('{}', 'backup.json', {
      userAgent: iosUa,
      canShare: () => true,
      share: () => Promise.reject(new Error('Share unavailable')),
    });
    expect(failed).toBe('unsupported');
  });
});

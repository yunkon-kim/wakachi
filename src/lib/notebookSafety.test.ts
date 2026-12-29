import { describe, expect, it } from 'vitest';
import {
  type BackupEntryShape,
  computeNotebookFingerprint,
  evaluateBackupReminder,
  isIndexedDbSupported,
  parseBackupMeta,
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
});

import { describe, expect, it } from 'vitest';
import {
  buildChunksFromCustomEntry,
  buildNotebookBackup,
  createCustomEntryRecord,
  mergeCustomEntries,
  NOTEBOOK_BACKUP_SCHEMA,
  parseCustomEntries,
  parseNotebookBackup,
} from '@/lib/customEntries';

describe('customEntries helpers', () => {
  it('parses valid entries, trims fields, ignores invalid items, and deduplicates ids', () => {
    const raw = JSON.stringify([
      {
        id: 'c1',
        ko: '  물 한 잔 주세요.  ',
        jp: '  お水を ください。  ',
        koPron: '  오미즈오 쿠다사이 ',
        note: ' 식당 ',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
      },
      { id: 'c1', ko: '중복', jp: '重複' },
      { id: '', ko: '빈 아이디', jp: '無効' },
      { id: 'c2', ko: '일본어 없음', jp: '   ' },
      'invalid',
    ]);

    const parsed = parseCustomEntries(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      id: 'c1',
      ko: '물 한 잔 주세요.',
      jp: 'お水を ください。',
      koPron: '오미즈오 쿠다사이',
      note: '식당',
    });

    expect(parseCustomEntries('{broken json')).toEqual([]);
    expect(parseCustomEntries(null)).toEqual([]);
  });

  it('splits spaced Japanese into chunks and aligns pronunciation when token counts match', () => {
    expect(
      buildChunksFromCustomEntry({
        jp: 'お水を もう一杯 ください。',
        koPron: '오미즈오 모-잇파이 쿠다사이',
      })
    ).toEqual([
      { jp: 'お水を', kana: 'お水を', koPron: '오미즈오' },
      { jp: 'もう一杯', kana: 'もう一杯', koPron: '모-잇파이' },
      { jp: 'ください。', kana: 'ください。', koPron: '쿠다사이' },
    ]);

    expect(
      buildChunksFromCustomEntry({
        jp: 'お水を ください。',
        koPron: '오미즈오쿠다사이',
      })
    ).toEqual([
      { jp: 'お水を', kana: 'お水を', koPron: '오미즈오쿠다사이' },
      { jp: 'ください。', kana: 'ください。', koPron: '' },
    ]);

    expect(buildChunksFromCustomEntry({ jp: '乾杯！', koPron: '' })).toEqual([
      { jp: '乾杯！', kana: '乾杯！', koPron: '' },
    ]);
  });

  it('parses [쉼] tokens into pauseAfter without marking the final chunk', () => {
    expect(
      buildChunksFromCustomEntry({
        jp: '[쉼] お水を [쉼] [쉼] ください。 [쉼]',
        koPron: '오미즈오 [쉼] 쿠다사이',
      })
    ).toEqual([
      { jp: 'お水を', kana: 'お水を', koPron: '오미즈오', pauseAfter: true },
      { jp: 'ください。', kana: 'ください。', koPron: '쿠다사이' },
    ]);
  });

  it('parses inline kanji(kana) furigana into jp, kana, and speechText while deduping', () => {
    expect(
      buildChunksFromCustomEntry({
        jp: 'お水(みず)を ください。',
        koPron: '오미즈오 쿠다사이',
      })
    ).toEqual([
      { jp: 'お水を', kana: 'おみずを', koPron: '오미즈오', speechText: 'おみずを' },
      { jp: 'ください。', kana: 'ください。', koPron: '쿠다사이' },
    ]);

    const existing = [
      createCustomEntryRecord(
        { ko: '물 주세요', jp: 'お水を ください。', koPron: '' },
        '2026-12-30T00:00:00.000Z',
        'c1'
      ),
    ];
    const incoming = [
      createCustomEntryRecord(
        { ko: '물 주세요', jp: 'お水(みず)を ください。', koPron: '' },
        '2026-12-30T00:01:00.000Z',
        'c2'
      ),
    ];
    expect(mergeCustomEntries(existing, incoming).addedCount).toBe(0);
  });

  it('round-trips notebook backups and rejects malformed or unknown schemas', () => {
    const entry = createCustomEntryRecord(
      { ko: '영수증 주세요', jp: '領収書を ください。', koPron: '료-슈-쇼오 쿠다사이', note: '출장' },
      '2026-12-29T12:00:00.000Z',
      'custom-1'
    );
    const backup = buildNotebookBackup(['basics-excuse-me'], [entry], '2026-12-29T12:05:00.000Z');
    const parsed = parseNotebookBackup(JSON.stringify(backup));

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.schema).toBe(NOTEBOOK_BACKUP_SCHEMA);
      expect(parsed.data.bookmarks).toEqual(['basics-excuse-me']);
      expect(parsed.data.entries).toEqual([entry]);
    }

    expect(parseNotebookBackup('not-json').ok).toBe(false);
    expect(parseNotebookBackup(JSON.stringify({ schema: 'other-v1', bookmarks: [], entries: [] })).ok).toBe(
      false
    );
    expect(parseNotebookBackup(JSON.stringify({ schema: NOTEBOOK_BACKUP_SCHEMA })).ok).toBe(false);
  });

  it('merges entries non-destructively while deduplicating by id and content', () => {
    const existing = [
      createCustomEntryRecord(
        { ko: '물 주세요', jp: 'お水を ください。', koPron: '오미즈오 쿠다사이' },
        '2026-12-29T00:00:00.000Z',
        'c1'
      ),
    ];
    const incoming = [
      createCustomEntryRecord(
        { ko: '물 주세요', jp: 'お水をください。', koPron: '' },
        '2026-12-29T01:00:00.000Z',
        'c-dup-content'
      ),
      createCustomEntryRecord(
        { ko: '다른 문장', jp: 'こんにちは。', koPron: '콘니치와' },
        '2026-12-29T01:00:00.000Z',
        'c1'
      ),
      createCustomEntryRecord(
        { ko: '고맙습니다', jp: 'ありがとう ございます。', koPron: '아리가토- 고자이마스' },
        '2026-12-29T01:00:00.000Z',
        'c2'
      ),
    ];

    const result = mergeCustomEntries(existing, incoming);
    expect(result.addedCount).toBe(1);
    expect(result.merged.map((e) => e.id)).toEqual(['c1', 'c2']);
  });
});

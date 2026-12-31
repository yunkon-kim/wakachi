import { describe, expect, it } from 'vitest';
import { CHEATSHEET_TABS } from '@/lib/cheatsheet';

const KANJI_PATTERN = /[\u4e00-\u9faf\u3400-\u4dbf々]/;

describe('cheatsheet data', () => {
  it('has unique ids, pure kana readings, and no forbidden punctuation', () => {
    const seenIds = new Set<string>();
    expect(CHEATSHEET_TABS).toHaveLength(4);

    for (const tab of CHEATSHEET_TABS) {
      expect(tab.label.trim().length).toBeGreaterThan(0);
      expect(tab.tip.trim().length).toBeGreaterThan(0);
      expect(tab.tip).not.toContain('\u00b7');
      expect(tab.tip).not.toContain('\u2014');

      for (const section of tab.sections) {
        expect(section.items.length).toBeGreaterThan(0);
        for (const item of section.items) {
          expect(seenIds.has(item.id)).toBe(false);
          seenIds.add(item.id);
          expect(item.ko.trim().length).toBeGreaterThan(0);
          expect(item.jp.trim().length).toBeGreaterThan(0);
          expect(item.kana.trim().length).toBeGreaterThan(0);
          expect(item.koPron.trim().length).toBeGreaterThan(0);
          expect(KANJI_PATTERN.test(item.kana)).toBe(false);
          expect(item.koPron).not.toContain('\u00b7');
          expect(item.koPron).not.toContain('\u2014');
        }
      }
    }
  });

  it('includes special calendar date readings in the days tab', () => {
    const daysTab = CHEATSHEET_TABS.find((tab) => tab.id === 'days');
    expect(daysTab).toBeDefined();
    const itemIds = daysTab?.sections.flatMap((section) => section.items.map((item) => item.id));
    expect(itemIds).toEqual(
      expect.arrayContaining([
        'date-1',
        'date-2',
        'date-3',
        'date-4',
        'date-5',
        'date-6',
        'date-7',
        'date-8',
        'date-9',
        'date-10',
        'date-14',
        'date-20',
        'date-24',
      ])
    );
  });

  it('marks irregular minute readings and exception badges accurately', () => {
    const timeTab = CHEATSHEET_TABS.find((tab) => tab.id === 'time');
    const timeItems = timeTab?.sections.flatMap((section) => section.items) ?? [];
    for (const id of ['min-1', 'min-3', 'min-4', 'min-6', 'min-8', 'min-10']) {
      expect(timeItems.find((item) => item.id === id)?.note).toBe('불규칙');
    }
    expect(timeItems.find((item) => item.id === 'min-5')?.note).toBeUndefined();

    const peopleTab = CHEATSHEET_TABS.find((tab) => tab.id === 'people');
    const count10 = peopleTab?.sections
      .flatMap((section) => section.items)
      .find((item) => item.id === 'count-10');
    expect(count10?.note).toBe('つ 없음');

    const daysTab = CHEATSHEET_TABS.find((tab) => tab.id === 'days');
    const date1 = daysTab?.sections
      .flatMap((section) => section.items)
      .find((item) => item.id === 'date-1');
    expect(date1?.note).toBe('か 없음');
  });
});

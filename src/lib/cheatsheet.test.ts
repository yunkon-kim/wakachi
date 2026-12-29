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
});

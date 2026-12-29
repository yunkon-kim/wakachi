import { describe, expect, it } from 'vitest';
import {
  mergeBookmarkIds,
  parseBookmarkIds,
  selectBookmarkedPhrases,
  toggleBookmarkId,
} from '@/lib/bookmarks';
import type { PhraseWithCategory } from '@/types/phrase';

const fixtures: PhraseWithCategory[] = [
  {
    id: 'rest-korean-menu',
    category: 'restaurant',
    situation: '주문하기',
    ko: '한국어 메뉴가 있나요?',
    chunks: [{ jp: '韓国語の', kana: 'かんこくごの', koPron: '칸코쿠고노' }],
    tip: '팁 1',
    keywords: ['메뉴'],
    politeness: 'polite',
    essential: true,
    showToStaff: true,
    tripTypes: ['casual', 'business'],
    addedAt: '2026-12-29',
  },
  {
    id: 'biz-receipt-please',
    category: 'business',
    situation: '출장 경비/결제',
    ko: '영수증 부탁드립니다.',
    chunks: [{ jp: '領収書を', kana: 'りょうしゅうしょを', koPron: '료슈쇼오' }],
    tip: '팁 2',
    keywords: ['영수증'],
    politeness: 'polite',
    essential: true,
    showToStaff: true,
    tripTypes: ['business'],
    addedAt: '2026-12-29',
  },
];

describe('bookmark helpers', () => {
  it('parses valid unique IDs and safely handles invalid input', () => {
    expect(parseBookmarkIds(null)).toEqual([]);
    expect(parseBookmarkIds('not-json')).toEqual([]);
    expect(parseBookmarkIds('{"a":1}')).toEqual([]);
    expect(
      parseBookmarkIds(JSON.stringify(['a', '', 'b', 'a', 123, '  ', 'c']))
    ).toEqual(['a', 'b', 'c']);
  });

  it('toggles IDs immutably with newest additions first', () => {
    const initial = ['rest-korean-menu'];
    const added = toggleBookmarkId(initial, 'biz-receipt-please');
    expect(added).toEqual(['biz-receipt-please', 'rest-korean-menu']);
    expect(initial).toEqual(['rest-korean-menu']);

    const removed = toggleBookmarkId(added, 'rest-korean-menu');
    expect(removed).toEqual(['biz-receipt-please']);
  });

  it('selects phrases in bookmark order and ignores unknown IDs', () => {
    const selected = selectBookmarkedPhrases(fixtures, [
      'unknown-id',
      'biz-receipt-please',
      'rest-korean-menu',
    ]);
    expect(selected.map((p) => p.id)).toEqual(['biz-receipt-please', 'rest-korean-menu']);
  });

  it('merges incoming bookmark IDs without duplicating or removing existing ones', () => {
    const result = mergeBookmarkIds(['a', 'b'], ['b', '  c  ', '', 'a', 'd']);
    expect(result).toEqual({
      merged: ['a', 'b', 'c', 'd'],
      addedCount: 2,
    });
  });
});

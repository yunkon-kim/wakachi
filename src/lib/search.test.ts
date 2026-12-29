import { describe, expect, it } from 'vitest';
import type { PhraseWithCategory } from '@/types/phrase';
import {
  extractChosung,
  filterByTripType,
  isChosungQuery,
  searchPhrases,
} from '@/lib/search';

const fixtures: PhraseWithCategory[] = [
  {
    id: 'rest-korean-menu',
    category: 'restaurant',
    situation: '주문하기',
    ko: '한국어 메뉴가 있나요?',
    chunks: [
      { jp: '韓国語の', kana: 'かんこくごの', koPron: '칸코쿠고노', gloss: '한국어' },
      { jp: 'メニューは', kana: 'めにゅーは', koPron: '메뉴와', gloss: '메뉴는' },
      { jp: 'ありますか？', kana: 'ありますか？', koPron: '아리마스카', gloss: '있나요?' },
    ],
    tip: '영어 메뉴는 英語の(에이고노)로 바꿉니다.',
    keywords: ['메뉴', '메뉴판', '한국어'],
    politeness: 'polite',
    essential: true,
    showToStaff: true,
    tripTypes: ['casual', 'business'],
    addedAt: '2026-12-29',
  },
  {
    id: 'shop-tax-free',
    category: 'shopping',
    situation: '면세/결제',
    ko: '면세 처리가 되나요?',
    chunks: [
      { jp: '免税は', kana: 'めんぜいは', koPron: '멘제이와', gloss: '면세는' },
      { jp: 'できますか？', kana: 'できますか？', koPron: '데키마스카', gloss: '가능한가요?' },
    ],
    tip: '여권 원본이 필요합니다.',
    keywords: ['면세', '택스프리'],
    politeness: 'polite',
    essential: true,
    showToStaff: true,
    tripTypes: ['casual'],
    addedAt: '2026-12-29',
  },
  {
    id: 'biz-receipt-please',
    category: 'business',
    situation: '출장 경비/결제',
    ko: '영수증(경비 처리용) 부탁드립니다.',
    chunks: [
      { jp: '領収書を', kana: 'りょうしゅうしょを', koPron: '료슈쇼오', gloss: '영수증을' },
      { jp: 'お願い', kana: 'おねがい', koPron: '오네가이', gloss: '부탁' },
      { jp: 'できますか？', kana: 'できますか？', koPron: '데키마스카', gloss: '드릴 수 있을까요?' },
    ],
    tip: '일반 레시토 대신 領収書(료슈쇼)로 요청하세요.',
    keywords: ['영수증', '경비', '료슈쇼', '출장'],
    politeness: 'polite',
    essential: true,
    showToStaff: true,
    tripTypes: ['business'],
    addedAt: '2026-12-29',
  },
];

describe('search helpers', () => {
  it('extracts Korean chosung accurately', () => {
    expect(extractChosung('영수증')).toBe('ㅇㅅㅈ');
    expect(extractChosung('출장 경비')).toBe('ㅊㅈ ㄱㅂ');
    expect(extractChosung('IC카드')).toBe('ICㅋㄷ');
  });

  it('detects chosung-only queries', () => {
    expect(isChosungQuery('ㅇㅅㅈ')).toBe(true);
    expect(isChosungQuery('ㅊㅈ')).toBe(true);
    expect(isChosungQuery('영수증')).toBe(false);
    expect(isChosungQuery('')).toBe(false);
  });

  it('filters by trip type', () => {
    expect(filterByTripType(fixtures, 'all')).toHaveLength(3);
    expect(filterByTripType(fixtures, 'casual').map((p) => p.id)).toEqual([
      'rest-korean-menu',
      'shop-tax-free',
    ]);
    expect(filterByTripType(fixtures, 'business').map((p) => p.id)).toEqual([
      'rest-korean-menu',
      'biz-receipt-please',
    ]);
  });

  it('matches Korean meaning, pronunciation, Japanese text, and chosung', () => {
    expect(searchPhrases(fixtures, '한국어', 'all')[0]?.id).toBe('rest-korean-menu');
    expect(searchPhrases(fixtures, '료슈쇼오', 'all')[0]?.id).toBe('biz-receipt-please');
    expect(searchPhrases(fixtures, '領収書', 'all')[0]?.id).toBe('biz-receipt-please');
    expect(searchPhrases(fixtures, 'ㅇㅅㅈ', 'business')[0]?.id).toBe('biz-receipt-please');
    expect(searchPhrases(fixtures, 'ㅁㄴ', 'casual')[0]?.id).toBe('rest-korean-menu');
  });

  it('respects tripFilter isolation and returns empty for unmatched queries', () => {
    expect(searchPhrases(fixtures, '영수증', 'casual')).toEqual([]);
    expect(searchPhrases(fixtures, '면세', 'business')).toEqual([]);
    expect(searchPhrases(fixtures, '없는표현1234', 'all')).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import type { PhraseWithCategory } from '@/types/phrase';
import {
  extractChosung,
  filterByTripType,
  findMatchingSwapIndex,
  isChosungQuery,
  searchCustomEntries,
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

  it('matches swap options, swap chosung, listening replies, and detects matching swap index', () => {
    const extended: PhraseWithCategory[] = [
      ...fixtures,
      {
        id: 'rest-no-ingredient',
        category: 'restaurant',
        situation: '재료/알레르기',
        ko: '고수는 빼 주세요.',
        chunks: [
          {
            jp: 'パクチーは',
            kana: 'ぱくちーは',
            koPron: '파쿠치와',
            gloss: '고수는',
            swapBaseLabel: '고수',
            swaps: [
              {
                label: '와사비',
                jp: 'わさびは',
                kana: 'わさびは',
                koPron: '와사비와',
                gloss: '와사비는',
                ko: '와사비는 빼 주세요.',
              },
              {
                label: '얼음',
                jp: '氷は',
                kana: 'こおりは',
                koPron: '코리와',
                gloss: '얼음은',
                ko: '얼음은 빼 주세요.',
              },
            ],
          },
          { jp: '抜いて', kana: 'ぬいて', koPron: '누이테', gloss: '빼고' },
          { jp: 'ください。', kana: 'ください。', koPron: '쿠다사이', gloss: '주세요' },
        ],
        tip: '재료를 바꿔 쓸 수 있습니다.',
        keywords: ['고수', '제외'],
        politeness: 'polite',
        essential: false,
        showToStaff: true,
        tripTypes: ['casual', 'business'],
        addedAt: '2026-12-29',
      },
      {
        id: 'listen-eat-in-or-out',
        category: 'listening',
        situation: '카페/식당 질문',
        ko: '매장에서 드시고 가시나요?',
        chunks: [
          { jp: '店内で', kana: 'てんないで', koPron: '텐나이데', gloss: '매장 안에서' },
          { jp: 'お召し上がりですか？', kana: 'おめしあがりですか？', koPron: '오메시아가리데스카', gloss: '드시나요?' },
        ],
        tip: '소비세가 다릅니다.',
        replies: [
          {
            label: '포장',
            ko: '포장으로 부탁드립니다.',
            chunks: [
              { jp: '持ち帰りで', kana: 'もちかえりで', koPron: '모치카에리데', gloss: '포장으로' },
              { jp: 'お願いします。', kana: 'おねがいします。', koPron: '오네가이시마스', gloss: '부탁드립니다' },
            ],
          },
        ],
        keywords: ['매장', '카페'],
        politeness: 'polite',
        essential: true,
        showToStaff: false,
        tripTypes: ['casual', 'business'],
        role: 'listen',
        addedAt: '2026-12-29',
      },
    ];

    const swapPhrase = extended[3];
    expect(searchPhrases(extended, '와사비', 'all')[0]?.id).toBe('rest-no-ingredient');
    expect(searchPhrases(extended, 'ㅇㅅㅂ', 'all')[0]?.id).toBe('rest-no-ingredient');
    expect(searchPhrases(extended, 'こおりは', 'all')[0]?.id).toBe('rest-no-ingredient');
    expect(findMatchingSwapIndex(swapPhrase, '고수')).toBeNull();
    expect(findMatchingSwapIndex(swapPhrase, '와사비')).toBe(0);
    expect(findMatchingSwapIndex(swapPhrase, '얼음')).toBe(1);
    expect(findMatchingSwapIndex(swapPhrase, '없는단어')).toBeNull();

    expect(searchPhrases(extended, '모치카에리데', 'all')[0]?.id).toBe('listen-eat-in-or-out');
    expect(searchPhrases(extended, '포장', 'all')[0]?.id).toBe('listen-eat-in-or-out');
  });

  it('matches hyphenated long-vowel koPron with or without hyphens', () => {
    const hyphenFixtures: PhraseWithCategory[] = [
      {
        ...fixtures[2],
        chunks: [
          { jp: '領収書を', kana: 'りょうしゅうしょを', koPron: '료-슈-쇼오', gloss: '영수증을' },
          { jp: 'お願い', kana: 'おねがい', koPron: '오네가이', gloss: '부탁' },
          { jp: 'できますか？', kana: 'できますか？', koPron: '데키마스카', gloss: '드릴 수 있을까요?' },
        ],
      },
    ];

    expect(searchPhrases(hyphenFixtures, '료슈쇼오', 'all')[0]?.id).toBe('biz-receipt-please');
    expect(searchPhrases(hyphenFixtures, '료-슈-쇼', 'all')[0]?.id).toBe('biz-receipt-please');
    expect(searchPhrases(hyphenFixtures, 'ㄹㅅㅅ', 'all')[0]?.id).toBe('biz-receipt-please');
  });

  it('searches custom notebook entries by meaning, Japanese, pronunciation, note, and chosung', () => {
    const entries = [
      {
        id: 'c1',
        ko: '얼음 빼고 주세요.',
        jp: '氷 抜きで ください。',
        koPron: '코-리 누키데 쿠다사이',
        note: '카페',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
      },
      {
        id: 'c2',
        ko: '영수증 부탁드립니다.',
        jp: '領収書を お願いします。',
        koPron: '료-슈-쇼오 오네가이시마스',
        note: '출장',
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
      },
    ];

    expect(searchCustomEntries(entries, '')).toEqual([]);
    expect(searchCustomEntries(entries, '얼음')[0]?.id).toBe('c1');
    expect(searchCustomEntries(entries, '氷抜き')[0]?.id).toBe('c1');
    expect(searchCustomEntries(entries, '코리')[0]?.id).toBe('c1');
    expect(searchCustomEntries(entries, '카페')[0]?.id).toBe('c1');
    expect(searchCustomEntries(entries, 'ㅇㅇ')[0]?.id).toBe('c1');
    expect(searchCustomEntries(entries, '료슈쇼오')[0]?.id).toBe('c2');
  });

  it('searches custom notebook entries with inline furigana by plain kanji or kana', () => {
    const entries = [
      {
        id: 'c3',
        ko: '물 주세요.',
        jp: 'お水(みず)を ください。',
        koPron: '오미즈오 쿠다사이',
        note: '식당',
        createdAt: '2026-12-30T00:00:00.000Z',
        updatedAt: '2026-12-30T00:00:00.000Z',
      },
    ];

    expect(searchCustomEntries(entries, 'お水を')[0]?.id).toBe('c3');
    expect(searchCustomEntries(entries, 'おみず')[0]?.id).toBe('c3');
    expect(searchCustomEntries(entries, 'お水(みず)')[0]?.id).toBe('c3');
  });
});

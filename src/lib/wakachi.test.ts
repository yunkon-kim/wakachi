import { describe, expect, it } from 'vitest';
import type { Chunk, Phrase } from '@/types/phrase';
import {
  findSwappableChunkIndex,
  getChunkSpeechText,
  hasSwaps,
  joinKoreanPronunciation,
  joinPlainJapanese,
  joinSpacedJapanese,
  joinSpeechJapanese,
  joinSpokenJapanese,
  joinSpokenPronunciation,
  needsFurigana,
  resolvePhraseWithSwap,
} from '@/lib/wakachi';

const sampleChunks: Chunk[] = [
  { jp: '韓国語の', kana: 'かんこくごの', koPron: '칸코쿠고노', gloss: '한국어' },
  {
    jp: 'メニューは',
    kana: 'めにゅーは',
    koPron: '메뉴와',
    gloss: '메뉴는',
    pauseAfter: true,
  },
  { jp: 'ありますか？', kana: 'ありますか？', koPron: '아리마스카', gloss: '있나요?' },
];

describe('wakachi helpers', () => {
  it('joins plain Japanese without spaces', () => {
    expect(joinPlainJapanese(sampleChunks)).toBe('韓国語のメニューはありますか？');
  });

  it('joins spaced Japanese with single spaces between chunks', () => {
    expect(joinSpacedJapanese(sampleChunks)).toBe('韓国語の メニューは ありますか？');
  });

  it('joins Korean pronunciations with single spaces', () => {
    expect(joinKoreanPronunciation(sampleChunks)).toBe('칸코쿠고노 메뉴와 아리마스카');
  });

  it('joins spoken Japanese and pronunciation with pause token only at breath pauses', () => {
    expect(joinSpokenJapanese(sampleChunks)).toBe('韓国語のメニューは [쉼] ありますか？');
    expect(joinSpokenPronunciation(sampleChunks)).toBe('칸코쿠고노 메뉴와 [쉼] 아리마스카');
  });

  it('builds TTS speech text using speechText overrides and pause commas', () => {
    expect(
      joinSpeechJapanese([
        { jp: 'ICカードで', kana: 'あいしーかーどで', koPron: '아이시-카-도데', pauseAfter: true },
        { jp: '払います。', kana: 'はらいます。', koPron: '하라이마스', speechText: 'はらいます。' },
      ])
    ).toBe('ICカードで、はらいます。');

    expect(
      joinSpeechJapanese([
        { jp: '恐れ入りますが、', kana: 'おそれいりますが、', koPron: '오소레이리마스가', pauseAfter: true },
        { jp: '確認します。', kana: 'かくにんします。', koPron: '카쿠닌시마스' },
      ])
    ).toBe('恐れ入りますが、確認します。');
  });

  it('prefers chunk speechText over jp when generating single-chunk speech', () => {
    expect(getChunkSpeechText({ jp: '払います。', speechText: 'はらいます。' })).toBe('はらいます。');
    expect(getChunkSpeechText({ jp: 'お水を' })).toBe('お水を');
  });

  it('enables furigana only for chunks containing kanji with distinct kana reading', () => {
    expect(needsFurigana(sampleChunks[0])).toBe(true);
    expect(needsFurigana(sampleChunks[1])).toBe(false);
    expect(needsFurigana(sampleChunks[2])).toBe(false);
    expect(needsFurigana({ jp: '二人', kana: 'ふたり', koPron: '후타리' })).toBe(true);
  });

  it('finds swappable chunks and resolves swaps while preserving pauseAfter', () => {
    const swappablePhrase: Phrase = {
      id: 'rest-no-ingredient',
      situation: '재료/알레르기',
      ko: '고수는 빼 주세요.',
      chunks: [
        {
          jp: 'パクチーは',
          kana: 'ぱくちーは',
          koPron: '파쿠치와',
          gloss: '고수는',
          pauseAfter: true,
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
          ],
        },
        { jp: '抜いて', kana: 'ぬいて', koPron: '누이테', gloss: '빼고' },
        { jp: 'ください。', kana: 'ください。', koPron: '쿠다사이', gloss: '주세요' },
      ],
      tip: '재료 이름만 바꿔 말할 수 있습니다.',
      keywords: ['고수', '와사비'],
      politeness: 'polite',
      essential: false,
      showToStaff: true,
      tripTypes: ['casual', 'business'],
      addedAt: '2026-12-29',
    };

    expect(findSwappableChunkIndex(sampleChunks)).toBe(-1);
    expect(findSwappableChunkIndex(swappablePhrase.chunks)).toBe(0);
    expect(hasSwaps(swappablePhrase)).toBe(true);

    expect(resolvePhraseWithSwap(swappablePhrase, null)).toBe(swappablePhrase);
    expect(resolvePhraseWithSwap(swappablePhrase, 5)).toBe(swappablePhrase);

    const resolved = resolvePhraseWithSwap(swappablePhrase, 0);
    expect(resolved.ko).toBe('와사비는 빼 주세요.');
    expect(resolved.chunks[0].jp).toBe('わさびは');
    expect(resolved.chunks[0].koPron).toBe('와사비와');
    expect(resolved.chunks[0].pauseAfter).toBe(true);
    expect(resolved.chunks[0].swapBaseLabel).toBe('고수');
    expect(joinPlainJapanese(resolved.chunks)).toBe('わさびは抜いてください。');
  });
});

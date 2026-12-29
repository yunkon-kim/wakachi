import { describe, expect, it } from 'vitest';
import type { Chunk } from '@/types/phrase';
import {
  joinKoreanPronunciation,
  joinPlainJapanese,
  joinSpacedJapanese,
  joinSpokenJapanese,
  joinSpokenPronunciation,
  needsFurigana,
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

  it('joins spoken Japanese and pronunciation with slash only at breath pauses', () => {
    expect(joinSpokenJapanese(sampleChunks)).toBe('韓国語のメニューは / ありますか？');
    expect(joinSpokenPronunciation(sampleChunks)).toBe('칸코쿠고노 메뉴와 / 아리마스카');
  });

  it('enables furigana only for chunks containing kanji with distinct kana reading', () => {
    expect(needsFurigana(sampleChunks[0])).toBe(true);
    expect(needsFurigana(sampleChunks[1])).toBe(false);
    expect(needsFurigana(sampleChunks[2])).toBe(false);
    expect(needsFurigana({ jp: '二人', kana: 'ふたり', koPron: '후타리' })).toBe(true);
  });
});

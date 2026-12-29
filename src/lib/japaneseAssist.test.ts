import { describe, expect, it } from 'vitest';
import {
  autoSpaceJapanese,
  kanaToKoreanPronunciation,
  toggleCustomPauseBetween,
} from '@/lib/japaneseAssist';

describe('autoSpaceJapanese', () => {
  it('splits pasted Japanese into Bunsetsu-style chunks', () => {
    expect(autoSpaceJapanese('お水をもう一杯ください。')).toContain('お水を');
    expect(autoSpaceJapanese('お水をもう一杯ください。')).toContain('ください。');
    expect(autoSpaceJapanese('この電車は新宿に行きますか？')).toBe(
      'この 電車は 新宿に 行きますか？'
    );
    expect(autoSpaceJapanese('少し待ってください。')).toBe('少し 待って ください。');
    expect(autoSpaceJapanese('領収書をお願いします。')).toBe('領収書を お願いします。');
  });

  it('preserves existing [쉼] pause markers while spacing each clause', () => {
    expect(autoSpaceJapanese('この電車は [쉼] 新宿に行きますか？')).toBe(
      'この 電車は [쉼] 新宿に 行きますか？'
    );
  });
});

describe('kanaToKoreanPronunciation', () => {
  it('converts pure hiragana with Wakachi long-vowel hyphens and particles', () => {
    expect(kanaToKoreanPronunciation('おみずを もう いっぱい ください。')).toEqual({
      text: '오미즈오 모- 잇파이 쿠다사이',
      hasKanji: false,
    });
    expect(kanaToKoreanPronunciation('ありがとう ございます。')).toEqual({
      text: '아리가토- 고자이마스',
      hasKanji: false,
    });
    expect(kanaToKoreanPronunciation('ありがとうございます。')).toEqual({
      text: '아리가토-고자이마스',
      hasKanji: false,
    });
  });

  it('converts katakana with long vowels and preserves [쉼] tokens', () => {
    expect(kanaToKoreanPronunciation('コーヒーを [쉼] ください。')).toEqual({
      text: '코-히-오 [쉼] 쿠다사이',
      hasKanji: false,
    });
  });

  it('flags kanji when mixed text is provided', () => {
    const result = kanaToKoreanPronunciation('領収書を お願いします。');
    expect(result.hasKanji).toBe(true);
    expect(result.text).toContain('이시마스');
  });
});

describe('toggleCustomPauseBetween', () => {
  it('adds and removes [쉼] between chunks while keeping aligned pronunciation synced', () => {
    const added = toggleCustomPauseBetween(
      'お水を もう一杯 ください。',
      '오미즈오 모-잇파이 쿠다사이',
      0
    );
    expect(added).toEqual({
      jp: 'お水を [쉼] もう一杯 ください。',
      koPron: '오미즈오 [쉼] 모-잇파이 쿠다사이',
    });

    const removed = toggleCustomPauseBetween(added.jp, added.koPron, 0);
    expect(removed).toEqual({
      jp: 'お水を もう一杯 ください。',
      koPron: '오미즈오 모-잇파이 쿠다사이',
    });
  });

  it('keeps koPron untouched when token counts differ', () => {
    const result = toggleCustomPauseBetween('お水を ください。', '오미즈오쿠다사이', 0);
    expect(result).toEqual({
      jp: 'お水を [쉼] ください。',
      koPron: '오미즈오쿠다사이',
    });
  });
});

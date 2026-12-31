import { describe, expect, it } from 'vitest';
import {
  autoSpaceJapanese,
  cleanPastedLine,
  kanaToKoreanPronunciation,
  parseInlineFuriganaToken,
  parseSmartCustomEntry,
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
      text: '오미즈오 모- 잇빠이 쿠다사이',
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

  it('applies native-like fortis, ei long vowels, bilabial m, and question endings', () => {
    expect(kanaToKoreanPronunciation('ちょっと まって ゆっくり').text).toBe('촛또 맛떼 윳꾸리');
    expect(kanaToKoreanPronunciation('ろっぴゃくえん').text).toBe('롯뺘쿠엔');
    expect(kanaToKoreanPronunciation('めんぜいは ありますか？').text).toBe('멘제-와 아리마스까');
    expect(kanaToKoreanPronunciation('どこですか？').text).toBe('도코데스까');
    expect(kanaToKoreanPronunciation('かんぱい さんばい なんめいさまですか？').text).toBe(
      '캄파이 삼바이 남메-사마데스까'
    );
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

describe('inline furigana parsing', () => {
  it('parses half-width and full-width kanji(kana) annotations cleanly', () => {
    expect(parseInlineFuriganaToken('領収書(りょうしゅうしょ)を')).toEqual({
      jp: '領収書を',
      kana: 'りょうしゅうしょを',
      hasFurigana: true,
    });
    expect(parseInlineFuriganaToken('お水（みず）を')).toEqual({
      jp: 'お水を',
      kana: 'おみずを',
      hasFurigana: true,
    });
    expect(parseInlineFuriganaToken('1日(ついたち)')).toEqual({
      jp: '1日',
      kana: 'ついたち',
      hasFurigana: true,
    });
    expect(parseInlineFuriganaToken('普通(plain)')).toEqual({
      jp: '普通(plain)',
      kana: '普通(plain)',
      hasFurigana: false,
    });
  });

  it('preserves inline furigana during auto-spacing and converts readings to koPron', () => {
    expect(autoSpaceJapanese('領収書(りょうしゅうしょ)をお願(ねが)いします。')).toBe(
      '領収書(りょうしゅうしょ)を お願(ねが)いします。'
    );
    expect(kanaToKoreanPronunciation('領収書(りょうしゅうしょ)を お願(ねが)いします。')).toEqual({
      text: '료-슈-쇼오 오네가이시마스',
      hasKanji: false,
    });
  });
});

describe('cleanPastedLine', () => {
  it('strips leading checklist and bullet markers copied from notes apps', () => {
    expect(cleanPastedLine('- [ ] 領収書(りょうしゅうしょ)をお願いします。')).toBe(
      '領収書(りょうしゅうしょ)をお願いします。'
    );
    expect(cleanPastedLine('- [x] 물 한 잔 주세요')).toBe('물 한 잔 주세요');
    expect(cleanPastedLine('\u2610 お水を ください。')).toBe('お水を ください。');
    expect(cleanPastedLine('\u2022 계산해 주세요')).toBe('계산해 주세요');
    expect(cleanPastedLine('- 안녕하세요')).toBe('안녕하세요');
    expect(cleanPastedLine('1. お願いします。')).toBe('お願いします。');
    expect(cleanPastedLine('2) ありがとう\nございます。')).toBe('ありがとう ございます。');
  });

  it('preserves normal numbers at the start of Japanese phrases', () => {
    expect(cleanPastedLine('1日(ついたち)')).toBe('1日(ついたち)');
    expect(cleanPastedLine('3泊4日 滞在する 予定です。')).toBe('3泊4日 滞在する 予定です。');
  });
});

describe('parseSmartCustomEntry', () => {
  it('parses furigana Japanese + Korean meaning and keeps furigana JP in koPron', () => {
    expect(
      parseSmartCustomEntry(
        'しつこく聞（き）かれるのは嫌（いや）です。\n자꾸 질문을 받는 건 싫어요.'
      )
    ).toEqual({
      ko: '자꾸 질문을 받는 건 싫어요.',
      jp: 'しつこく聞（き）かれるのは嫌（いや）です。',
      koPron: 'しつこく聞（き）かれるのは嫌（いや）です。',
      hasInlineFurigana: true,
      recognizedLines: 2,
    });
  });

  it('handles reversed order (Korean first, Japanese second)', () => {
    expect(
      parseSmartCustomEntry(
        '자꾸 질문을 받는 건 싫어요.\nしつこく聞（き）かれるのは嫌（いや）です。'
      )
    ).toEqual({
      ko: '자꾸 질문을 받는 건 싫어요.',
      jp: 'しつこく聞（き）かれるのは嫌（いや）です。',
      koPron: 'しつこく聞（き）かれるのは嫌（いや）です。',
      hasInlineFurigana: true,
      recognizedLines: 2,
    });
  });

  it('strips leading checklist and numbering markers', () => {
    expect(
      parseSmartCustomEntry(
        '- [ ] しつこく聞（き）かれるのは嫌（いや）です。\n1. 자꾸 질문을 받는 건 싫어요.'
      )
    ).toEqual({
      ko: '자꾸 질문을 받는 건 싫어요.',
      jp: 'しつこく聞（き）かれるのは嫌（いや）です。',
      koPron: 'しつこく聞（き）かれるのは嫌（いや）です。',
      hasInlineFurigana: true,
      recognizedLines: 2,
    });
  });

  it('splits collapsed single-line mixed paste (iOS Safari)', () => {
    expect(
      parseSmartCustomEntry('しつこく聞（き）かれるのは嫌（いや）です。 자꾸 질문을 받는 건 싫어요.')
    ).toEqual({
      ko: '자꾸 질문을 받는 건 싫어요.',
      jp: 'しつこく聞（き）かれるのは嫌（いや）です。',
      koPron: 'しつこく聞（き）かれるのは嫌（いや）です。',
      hasInlineFurigana: true,
      recognizedLines: 2,
    });
  });

  it('auto-fills Korean pronunciation for pure kana Japanese without furigana', () => {
    expect(parseSmartCustomEntry('ありがとう ございます。\n감사합니다.')).toEqual({
      ko: '감사합니다.',
      jp: 'ありがとう ございます。',
      koPron: '아리가토- 고자이마스',
      hasInlineFurigana: false,
      recognizedLines: 2,
    });
  });

  it('recognizes explicit 3-line paste with pronunciation line', () => {
    expect(
      parseSmartCustomEntry('ありがとうございます。\n아리가토- 고자이마스\n감사합니다.')
    ).toEqual({
      ko: '감사합니다.',
      jp: 'ありがとうございます。',
      koPron: '아리가토- 고자이마스',
      hasInlineFurigana: false,
      recognizedLines: 3,
    });
  });
});

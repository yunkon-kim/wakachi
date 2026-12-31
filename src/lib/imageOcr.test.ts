import { describe, expect, it } from 'vitest';
import { normalizeOcrText, parseOcrCandidatePairs } from '@/lib/imageOcr';
import { parseSmartCustomEntry } from '@/lib/japaneseAssist';

describe('imageOcr helpers', () => {
  it('normalizes OCR line breaks, repeated whitespace, and empty lines', () => {
    const raw =
      '\r\n  しつこく聞（き）かれるのは   嫌（いや）です。  \r\n\n\t자꾸   질문을 받는 건 싫어요.\n  \n';
    expect(normalizeOcrText(raw)).toBe(
      'しつこく聞（き）かれるのは 嫌（いや）です。\n자꾸 질문을 받는 건 싫어요.'
    );
  });

  it('integrates normalized OCR text with parseSmartCustomEntry', () => {
    const normalized = normalizeOcrText(
      '  자꾸 질문을 받는 건 싫어요. \n\n しつこく聞（き）かれるのは嫌（いや）です。  '
    );
    expect(parseSmartCustomEntry(normalized)).toEqual({
      ko: '자꾸 질문을 받는 건 싫어요.',
      jp: 'しつこく聞（き）かれるのは嫌（いや）です。',
      koPron: 'しつこく聞（き）かれるのは嫌（いや）です。',
      hasInlineFurigana: true,
      recognizedLines: 2,
    });
  });

  it('returns empty string for whitespace-only OCR output', () => {
    expect(normalizeOcrText('   \n\t\r\n  ')).toBe('');
  });

  it('extracts a single clean jp + ko pair with no ignored lines', () => {
    const result = parseOcrCandidatePairs(
      'これを一（ひと）つお願（ねが）いします。\n이거 하나 부탁드립니다.'
    );
    expect(result.ignoredLines).toEqual([]);
    expect(result.pairs).toEqual([
      {
        id: 'ocr-pair-1',
        jp: 'これを一（ひと）つお願（ねが）いします。',
        ko: '이거 하나 부탁드립니다.',
        koPron: 'これを一（ひと）つお願（ねが）いします。',
        hasInlineFurigana: true,
      },
    ]);
  });

  it('extracts multiple pairs and separates page numbers, headings, and stray noise', () => {
    const raw = [
      '152',
      '동물원/수족관에서',
      '写真（しゃしん）を撮（と）ってもいいですか。',
      '사진을 찍어도 될까요?',
      'Trac05-05',
      '駅',
      'お会計（かいけい）をお願（ねが）いします。',
      '계산 부탁드립니다.',
    ].join('\n');

    const result = parseOcrCandidatePairs(raw);
    expect(result.pairs).toHaveLength(2);
    expect(result.pairs[0].ko).toBe('사진을 찍어도 될까요?');
    expect(result.pairs[0].jp).toBe('写真（しゃしん）を撮（と）ってもいいですか。');
    expect(result.pairs[1].ko).toBe('계산 부탁드립니다.');
    expect(result.pairs[1].jp).toBe('お会計（かいけい）をお願（ねが）いします。');
    expect(result.ignoredLines).toEqual(['152', 'Trac05-05', '駅', '동물원/수족관에서']);
  });

  it('pairs 3-line textbook format (ko -> koPron -> jp)', () => {
    const raw = '만져도 되나요?\n사왓떼모 이이데스까\n触っても いいですか。';
    const result = parseOcrCandidatePairs(raw);
    expect(result.ignoredLines).toEqual([]);
    expect(result.pairs).toEqual([
      {
        id: 'ocr-pair-1',
        jp: '触っても いいですか。',
        ko: '만져도 되나요?',
        koPron: '사왓떼모 이이데스까',
        hasInlineFurigana: false,
      },
    ]);
  });

  it('returns no pairs for single-language OCR text so the UI can fall back to raw text', () => {
    const raw = 'おはようございます。\nこんにちは。';
    const result = parseOcrCandidatePairs(raw);
    expect(result.pairs).toEqual([]);
    expect(result.ignoredLines).toEqual(['おはようございます。', 'こんにちは。']);
  });
});

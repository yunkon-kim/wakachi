import type { Chunk } from '@/types/phrase';

const KANJI_PATTERN = /[\u4e00-\u9faf\u3400-\u4dbf々]/;

/**
 * Joins chunk Japanese text without spaces (standard Japanese orthography).
 */
export function joinPlainJapanese(chunks: Chunk[]): string {
  return chunks.map((chunk) => chunk.jp).join('');
}

/**
 * Joins chunk Japanese text with spaces (wakachigaki reading form).
 */
export function joinSpacedJapanese(chunks: Chunk[]): string {
  return chunks.map((chunk) => chunk.jp).join(' ');
}

/**
 * Joins chunk Korean pronunciations with spaces.
 */
export function joinKoreanPronunciation(chunks: Chunk[]): string {
  return chunks.map((chunk) => chunk.koPron).join(' ');
}

/**
 * Joins chunk Japanese text marking only natural spoken breath pauses with " / ".
 */
export function joinSpokenJapanese(chunks: Chunk[]): string {
  let result = '';
  for (let i = 0; i < chunks.length; i += 1) {
    result += chunks[i].jp;
    if (chunks[i].pauseAfter && i < chunks.length - 1) {
      result += ' / ';
    }
  }
  return result;
}

/**
 * Joins chunk Korean pronunciations marking natural spoken breath pauses with " / ".
 */
export function joinSpokenPronunciation(chunks: Chunk[]): string {
  let result = '';
  for (let i = 0; i < chunks.length; i += 1) {
    result += chunks[i].koPron;
    if (i < chunks.length - 1) {
      result += chunks[i].pauseAfter ? ' / ' : ' ';
    }
  }
  return result;
}

/**
 * Returns true when a chunk contains kanji and its reading differs from display text.
 */
export function needsFurigana(chunk: Chunk): boolean {
  return chunk.jp !== chunk.kana && KANJI_PATTERN.test(chunk.jp);
}

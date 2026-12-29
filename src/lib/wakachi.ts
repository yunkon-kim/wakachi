import { TIP_PAUSE_TOKEN } from '@/lib/tipFormat';
import type { Chunk, Phrase } from '@/types/phrase';

const KANJI_PATTERN = /[\u4e00-\u9faf\u3400-\u4dbf々]/;

/**
 * Returns the text to feed into TTS for a single chunk, preferring speechText over jp.
 */
export function getChunkSpeechText(chunk: Pick<Chunk, 'jp' | 'speechText'>): string {
  return chunk.speechText ?? chunk.jp;
}

/**
 * Joins chunk Japanese text without spaces (standard Japanese orthography).
 */
export function joinPlainJapanese(chunks: Chunk[]): string {
  return chunks.map((chunk) => chunk.jp).join('');
}

/**
 * Joins chunk Japanese text specifically for TTS speech synthesis:
 * uses chunk.speechText when provided and inserts a Japanese comma at breath pauses
 * (when not already punctuated) to prevent cross-clause rendaku/misreads.
 */
export function joinSpeechJapanese(chunks: Chunk[]): string {
  let result = '';
  for (let i = 0; i < chunks.length; i += 1) {
    const part = chunks[i].speechText ?? chunks[i].jp;
    result += part;
    if (chunks[i].pauseAfter && i < chunks.length - 1 && !/[、。？！?!]$/.test(part)) {
      result += '、';
    }
  }
  return result;
}

/**
 * Joins chunk Japanese text with spaces (wakachigaki reading form).
 */
export function joinSpacedJapanese(chunks: Chunk[]): string {
  return chunks.map((chunk) => chunk.jp).join(' ');
}

/**
 * Joins chunk Korean pronunciations with spaces, omitting empty entries.
 */
export function joinKoreanPronunciation(chunks: Chunk[]): string {
  return chunks
    .map((chunk) => chunk.koPron)
    .filter((pron) => pron.length > 0)
    .join(' ');
}

/**
 * Joins chunk Japanese text marking only natural spoken breath pauses with " [쉼] ".
 */
export function joinSpokenJapanese(chunks: Chunk[]): string {
  let result = '';
  for (let i = 0; i < chunks.length; i += 1) {
    result += chunks[i].jp;
    if (chunks[i].pauseAfter && i < chunks.length - 1) {
      result += TIP_PAUSE_TOKEN;
    }
  }
  return result;
}

/**
 * Joins chunk Korean pronunciations marking natural spoken breath pauses with " [쉼] ".
 */
export function joinSpokenPronunciation(chunks: Chunk[]): string {
  let result = '';
  for (let i = 0; i < chunks.length; i += 1) {
    result += chunks[i].koPron;
    if (i < chunks.length - 1) {
      result += chunks[i].pauseAfter ? TIP_PAUSE_TOKEN : ' ';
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

/**
 * Returns the index of the first chunk that defines swap options, or -1 if none exists.
 */
export function findSwappableChunkIndex(chunks: Chunk[]): number {
  return chunks.findIndex((chunk) => Boolean(chunk.swaps && chunk.swaps.length > 0));
}

/**
 * Returns true when a phrase includes at least one swappable chunk.
 */
export function hasSwaps(phrase: Phrase): boolean {
  return findSwappableChunkIndex(phrase.chunks) !== -1;
}

/**
 * Returns a resolved phrase with the selected swap option applied, or the original phrase
 * when swapIndex is null or out of range.
 */
export function resolvePhraseWithSwap<T extends Phrase>(phrase: T, swapIndex: number | null): T {
  if (swapIndex === null || swapIndex < 0) {
    return phrase;
  }
  const swappableIndex = findSwappableChunkIndex(phrase.chunks);
  if (swappableIndex === -1) {
    return phrase;
  }
  const targetChunk = phrase.chunks[swappableIndex];
  const swap = targetChunk.swaps?.[swapIndex];
  if (!swap) {
    return phrase;
  }
  const nextChunks = phrase.chunks.map((chunk, idx) => {
    if (idx !== swappableIndex) {
      return chunk;
    }
    return {
      ...chunk,
      jp: swap.jp,
      kana: swap.kana,
      koPron: swap.koPron,
      speechText: swap.speechText,
      gloss: swap.gloss ?? chunk.gloss,
    };
  });
  return {
    ...phrase,
    ko: swap.ko,
    chunks: nextChunks,
  };
}

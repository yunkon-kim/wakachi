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

export interface SwapChipOption {
  label: string;
  swapIndex: number | null;
}

const WEEKDAY_ORDER = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'];
const TIME_OF_DAY_ORDER = ['아침', '낮', '저녁', '밤'];
const NUMERIC_UNIT_PATTERN = /^(\d+)\s*([^\d\s]+)$/;
const STAY_NIGHTS_PATTERN = /^(\d+)박\s*(\d+)일$/;
const STAY_WEEKS_PATTERN = /^(\d+)주일$/;

function tryNaturalSortKeys(labels: string[]): number[] | null {
  if (labels.length < 2) {
    return null;
  }

  // 1. Numeric + identical unit (e.g. 1명~10명, 1개~10개, 1장~10장)
  const numericMatches = labels.map((label) => NUMERIC_UNIT_PATTERN.exec(label.trim()));
  if (numericMatches.every((match) => match !== null)) {
    const firstUnit = numericMatches[0][2];
    if (numericMatches.every((match) => match[2] === firstUnit)) {
      return numericMatches.map((match) => Number.parseInt(match[1], 10));
    }
  }

  // 2. Stay durations (e.g. 1박 2일..5박 6일, 1주일)
  const stayKeys = labels.map((label) => {
    const trimmed = label.trim();
    const nightsMatch = STAY_NIGHTS_PATTERN.exec(trimmed);
    if (nightsMatch) {
      return Number.parseInt(nightsMatch[1], 10);
    }
    const weeksMatch = STAY_WEEKS_PATTERN.exec(trimmed);
    if (weeksMatch) {
      return Number.parseInt(weeksMatch[1], 10) * 7;
    }
    return null;
  });
  if (stayKeys.every((key) => key !== null)) {
    return stayKeys;
  }

  // 3. Weekdays
  const weekdayKeys = labels.map((label) => WEEKDAY_ORDER.indexOf(label.trim()));
  if (weekdayKeys.every((idx) => idx !== -1)) {
    return weekdayKeys;
  }

  // 4. Time of day
  const timeKeys = labels.map((label) => TIME_OF_DAY_ORDER.indexOf(label.trim()));
  if (timeKeys.every((idx) => idx !== -1)) {
    return timeKeys;
  }

  return null;
}

/**
 * Returns swap chip options sorted naturally when all labels share a known progression
 * (numeric+unit, stay duration, weekday, time of day), preserving the default base item's
 * swapIndex as null.
 */
export function getOrderedSwapChips(
  chunk: Pick<Chunk, 'swapBaseLabel' | 'swaps'>
): SwapChipOption[] {
  if (!chunk.swapBaseLabel || !chunk.swaps || chunk.swaps.length === 0) {
    return [];
  }

  const items: SwapChipOption[] = [
    { label: chunk.swapBaseLabel, swapIndex: null },
    ...chunk.swaps.map((swap, idx) => ({ label: swap.label, swapIndex: idx })),
  ];

  const sortKeys = tryNaturalSortKeys(items.map((item) => item.label));
  if (!sortKeys) {
    return items;
  }

  return items
    .map((item, idx) => ({ item, key: sortKeys[idx], originalIdx: idx }))
    .sort((a, b) => a.key - b.key || a.originalIdx - b.originalIdx)
    .map((entry) => entry.item);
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

import { buildChunksFromCustomEntry, type CustomEntry } from '@/lib/customEntries';
import {
  findSwappableChunkIndex,
  joinKoreanPronunciation,
  joinPlainJapanese,
  joinSpacedJapanese,
} from '@/lib/wakachi';
import type { ChunkSwap, Phrase, PhraseWithCategory, TripFilter } from '@/types/phrase';

const CHOSUNG_LIST = [
  'ㄱ',
  'ㄲ',
  'ㄴ',
  'ㄷ',
  'ㄸ',
  'ㄹ',
  'ㅁ',
  'ㅂ',
  'ㅃ',
  'ㅅ',
  'ㅆ',
  'ㅇ',
  'ㅈ',
  'ㅉ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
];

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
const CHOSUNG_INTERVAL = 588;
const CHOSUNG_QUERY_PATTERN = /^[ㄱ-ㅎ]+$/;

/**
 * Extracts Korean initial consonants (chosung) from Hangul syllables,
 * keeping non-Hangul characters intact.
 */
export function extractChosung(text: string): string {
  let result = '';
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code >= HANGUL_START && code <= HANGUL_END) {
      const index = Math.floor((code - HANGUL_START) / CHOSUNG_INTERVAL);
      result += CHOSUNG_LIST[index] ?? char;
    } else {
      result += char;
    }
  }
  return result;
}

/**
 * Returns true when a query (with spaces removed) consists solely of Korean chosung jamo.
 */
export function isChosungQuery(query: string): boolean {
  const compact = query.trim().replace(/\s+/g, '');
  return compact.length > 0 && CHOSUNG_QUERY_PATTERN.test(compact);
}

/**
 * Filters phrases by trip context ('all', 'casual', or 'business').
 */
export function filterByTripType(
  phrases: PhraseWithCategory[],
  tripFilter: TripFilter
): PhraseWithCategory[] {
  if (tripFilter === 'all') {
    return phrases;
  }
  return phrases.filter((phrase) => phrase.tripTypes.includes(tripFilter));
}

function normalize(value: string): string {
  return value.toLowerCase().trim();
}

function compact(value: string): string {
  return normalize(value).replace(/[\s-]+/g, '');
}

function scoreSwapOption(
  swap: ChunkSwap,
  rawQuery: string,
  compactQuery: string,
  chosungMode: boolean
): number {
  let score = 0;
  const labelNorm = normalize(swap.label);
  const labelCompact = compact(swap.label);
  const koNorm = normalize(swap.ko);
  const koCompact = compact(swap.ko);
  const jpNorm = normalize(swap.jp);
  const kanaCompact = compact(swap.kana);
  const pronNorm = normalize(swap.koPron);
  const pronCompact = compact(swap.koPron);

  if (labelNorm === rawQuery || labelCompact === compactQuery) score += 85;
  else if (labelNorm.includes(rawQuery) || labelCompact.includes(compactQuery)) score += 65;

  if (koNorm.includes(rawQuery) || koCompact.includes(compactQuery)) score += 65;
  if (jpNorm.includes(rawQuery) || kanaCompact.includes(compactQuery)) score += 65;
  if (pronNorm.includes(rawQuery) || pronCompact.includes(compactQuery)) score += 65;

  if (chosungMode) {
    const labelChosung = compact(extractChosung(swap.label));
    const koChosung = compact(extractChosung(swap.ko));
    const pronChosung = compact(extractChosung(swap.koPron));

    if (labelChosung.includes(compactQuery)) score += 50;
    else if (koChosung.includes(compactQuery) || pronChosung.includes(compactQuery)) score += 50;
  }

  return score;
}

function scorePhrase(
  phrase: PhraseWithCategory,
  rawQuery: string,
  compactQuery: string,
  chosungMode: boolean
): number {
  let score = 0;

  const koNorm = normalize(phrase.ko);
  const koCompact = compact(phrase.ko);
  const situationNorm = normalize(phrase.situation);
  const tipNorm = normalize(phrase.tip);
  const koPronSpaced = normalize(joinKoreanPronunciation(phrase.chunks));
  const koPronCompact = compact(koPronSpaced);
  const jpPlain = normalize(joinPlainJapanese(phrase.chunks));
  const jpSpaced = normalize(joinSpacedJapanese(phrase.chunks));
  const kanaCompact = compact(phrase.chunks.map((c) => c.kana).join(''));
  const keywordsNorm = phrase.keywords.map((kw) => normalize(kw));

  if (koNorm === rawQuery) score += 120;
  else if (koNorm.includes(rawQuery) || koCompact.includes(compactQuery)) score += 90;

  if (keywordsNorm.some((kw) => kw === rawQuery || compact(kw) === compactQuery)) {
    score += 80;
  } else if (keywordsNorm.some((kw) => kw.includes(rawQuery) || compact(kw).includes(compactQuery))) {
    score += 65;
  }

  if (situationNorm.includes(rawQuery)) score += 50;

  if (koPronSpaced.includes(rawQuery) || koPronCompact.includes(compactQuery)) score += 55;

  if (
    jpPlain.includes(rawQuery) ||
    jpSpaced.includes(rawQuery) ||
    kanaCompact.includes(compactQuery)
  ) {
    score += 60;
  }

  const swapChunkIndex = findSwappableChunkIndex(phrase.chunks);
  if (swapChunkIndex !== -1) {
    const swappableChunk = phrase.chunks[swapChunkIndex];
    const baseLabel = swappableChunk.swapBaseLabel;
    if (baseLabel) {
      const baseLabelNorm = normalize(baseLabel);
      const baseLabelCompact = compact(baseLabel);
      if (baseLabelNorm === rawQuery || baseLabelCompact === compactQuery) score += 85;
      else if (baseLabelNorm.includes(rawQuery) || baseLabelCompact.includes(compactQuery)) {
        score += 65;
      }
      if (chosungMode && compact(extractChosung(baseLabel)).includes(compactQuery)) {
        score += 50;
      }
    }

    let bestSwapScore = 0;
    for (const swap of swappableChunk.swaps ?? []) {
      const candidateScore = scoreSwapOption(swap, rawQuery, compactQuery, chosungMode);
      if (candidateScore > bestSwapScore) {
        bestSwapScore = candidateScore;
      }
    }
    score += bestSwapScore;
  }

  if (phrase.replies && phrase.replies.length > 0) {
    let bestReplyScore = 0;
    for (const reply of phrase.replies) {
      let rScore = 0;
      const rLabelNorm = normalize(reply.label);
      const rKoNorm = normalize(reply.ko);
      const rKoCompact = compact(reply.ko);
      const rJpPlain = normalize(joinPlainJapanese(reply.chunks));
      const rKanaCompact = compact(reply.chunks.map((c) => c.kana).join(''));
      const rPronSpaced = normalize(joinKoreanPronunciation(reply.chunks));
      const rPronCompact = compact(rPronSpaced);

      if (rLabelNorm === rawQuery || compact(rLabelNorm) === compactQuery) rScore += 60;
      else if (rLabelNorm.includes(rawQuery) || compact(rLabelNorm).includes(compactQuery)) {
        rScore += 45;
      }
      if (rKoNorm.includes(rawQuery) || rKoCompact.includes(compactQuery)) rScore += 45;
      if (rJpPlain.includes(rawQuery) || rKanaCompact.includes(compactQuery)) rScore += 45;
      if (rPronSpaced.includes(rawQuery) || rPronCompact.includes(compactQuery)) rScore += 45;
      if (chosungMode) {
        if (
          compact(extractChosung(reply.label)).includes(compactQuery) ||
          compact(extractChosung(reply.ko)).includes(compactQuery)
        ) {
          rScore += 35;
        }
      }
      if (rScore > bestReplyScore) {
        bestReplyScore = rScore;
      }
    }
    score += bestReplyScore;
  }

  if (chosungMode) {
    const koChosung = compact(extractChosung(phrase.ko));
    const pronChosung = compact(extractChosung(koPronSpaced));
    const situationChosung = compact(extractChosung(phrase.situation));
    const kwChosungs = phrase.keywords.map((kw) => compact(extractChosung(kw)));

    if (kwChosungs.some((kc) => kc.includes(compactQuery))) score += 55;
    if (koChosung.includes(compactQuery)) score += 50;
    if (situationChosung.includes(compactQuery)) score += 40;
    if (pronChosung.includes(compactQuery)) score += 35;
  }

  if (tipNorm.includes(rawQuery)) score += 15;

  return score;
}

/**
 * Returns the index of the swap option that best matches the search query,
 * or null when the query is empty, matches the base chunk directly, or matches no swap.
 */
export function findMatchingSwapIndex(phrase: Phrase, query: string): number | null {
  const rawQuery = normalize(query);
  if (!rawQuery) {
    return null;
  }
  const swapChunkIndex = findSwappableChunkIndex(phrase.chunks);
  if (swapChunkIndex === -1) {
    return null;
  }

  const compactQuery = compact(rawQuery);
  const chosungMode = isChosungQuery(rawQuery);
  const swappableChunk = phrase.chunks[swapChunkIndex];
  const swaps = swappableChunk.swaps ?? [];

  const baseLabel = swappableChunk.swapBaseLabel ?? '';
  const baseLabelNorm = normalize(baseLabel);
  const baseJpNorm = normalize(swappableChunk.jp);
  const baseKanaCompact = compact(swappableChunk.kana);
  const basePronCompact = compact(swappableChunk.koPron);
  const baseKoNorm = normalize(phrase.ko);
  const baseKoCompact = compact(phrase.ko);

  const directBaseMatch =
    (baseLabelNorm.length > 0 &&
      (baseLabelNorm === rawQuery ||
        baseLabelNorm.includes(rawQuery) ||
        compact(baseLabelNorm).includes(compactQuery))) ||
    baseJpNorm.includes(rawQuery) ||
    baseKanaCompact.includes(compactQuery) ||
    basePronCompact.includes(compactQuery) ||
    baseKoNorm.includes(rawQuery) ||
    baseKoCompact.includes(compactQuery) ||
    (chosungMode &&
      baseLabel.length > 0 &&
      compact(extractChosung(baseLabel)).includes(compactQuery));

  if (directBaseMatch) {
    return null;
  }

  let bestIndex: number | null = null;
  let bestScore = 0;

  for (let i = 0; i < swaps.length; i += 1) {
    const candidateScore = scoreSwapOption(swaps[i], rawQuery, compactQuery, chosungMode);
    if (candidateScore > bestScore) {
      bestScore = candidateScore;
      bestIndex = i;
    }
  }

  return bestScore > 0 ? bestIndex : null;
}

/**
 * Searches phrases by Korean meaning, chosung, pronunciation, keywords, Japanese text, or tip.
 */
export function searchPhrases(
  phrases: PhraseWithCategory[],
  query: string,
  tripFilter: TripFilter
): PhraseWithCategory[] {
  const scoped = filterByTripType(phrases, tripFilter);
  const rawQuery = normalize(query);
  if (!rawQuery) {
    return scoped;
  }

  const compactQuery = compact(rawQuery);
  const chosungMode = isChosungQuery(rawQuery);

  return scoped
    .map((phrase, index) => ({
      phrase,
      index,
      score: scorePhrase(phrase, rawQuery, compactQuery, chosungMode),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.phrase.essential !== b.phrase.essential) return a.phrase.essential ? -1 : 1;
      return a.index - b.index;
    })
    .map((entry) => entry.phrase);
}

/**
 * Searches user-added custom notebook entries by Korean meaning, Japanese text,
 * pronunciation (hyphen-insensitive), note, or Korean chosung.
 */
export function searchCustomEntries(entries: CustomEntry[], query: string): CustomEntry[] {
  const rawQuery = normalize(query);
  if (!rawQuery || entries.length === 0) {
    return [];
  }

  const compactQuery = compact(rawQuery);
  const chosungMode = isChosungQuery(rawQuery);

  return entries
    .map((entry, index) => {
      let score = 0;
      const koNorm = normalize(entry.ko);
      const koCompact = compact(entry.ko);
      const chunks = buildChunksFromCustomEntry(entry);
      const jpPlainNorm = normalize(joinPlainJapanese(chunks));
      const jpPlainCompact = compact(jpPlainNorm);
      const kanaCompact = compact(chunks.map((c) => c.kana).join(''));
      const jpNorm = normalize(entry.jp);
      const jpCompact = compact(entry.jp);
      const pronNorm = normalize(entry.koPron);
      const pronCompact = compact(entry.koPron);
      const noteNorm = normalize(entry.note);
      const noteCompact = compact(entry.note);

      if (koNorm === rawQuery) score += 120;
      else if (koNorm.includes(rawQuery) || koCompact.includes(compactQuery)) score += 90;

      if (
        jpNorm.includes(rawQuery) ||
        jpCompact.includes(compactQuery) ||
        jpPlainNorm.includes(rawQuery) ||
        jpPlainCompact.includes(compactQuery) ||
        kanaCompact.includes(compactQuery)
      ) {
        score += 70;
      }
      if (pronCompact.length > 0 && (pronNorm.includes(rawQuery) || pronCompact.includes(compactQuery))) {
        score += 65;
      }
      if (noteCompact.length > 0 && (noteNorm.includes(rawQuery) || noteCompact.includes(compactQuery))) {
        score += 45;
      }

      if (chosungMode) {
        if (compact(extractChosung(entry.ko)).includes(compactQuery)) score += 55;
        if (pronCompact.length > 0 && compact(extractChosung(entry.koPron)).includes(compactQuery)) {
          score += 45;
        }
        if (noteCompact.length > 0 && compact(extractChosung(entry.note)).includes(compactQuery)) {
          score += 35;
        }
      }

      return { entry, index, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.index - b.index;
    })
    .map((item) => item.entry);
}

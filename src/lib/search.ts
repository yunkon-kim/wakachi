import {
  joinKoreanPronunciation,
  joinPlainJapanese,
  joinSpacedJapanese,
} from '@/lib/wakachi';
import type { PhraseWithCategory, TripFilter } from '@/types/phrase';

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
  return normalize(value).replace(/\s+/g, '');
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

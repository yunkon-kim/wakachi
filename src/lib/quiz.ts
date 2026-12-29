import { buildChunksFromCustomEntry, type CustomEntry } from '@/lib/customEntries';
import {
  joinKoreanPronunciation,
  joinPlainJapanese,
  joinSpacedJapanese,
  joinSpeechJapanese,
} from '@/lib/wakachi';
import type { Chunk, PhraseWithCategory } from '@/types/phrase';

export type QuizMode =
  | 'flashcard'
  | 'choice-listen-to-ko'
  | 'choice-ko-to-jp'
  | 'choice-jp-to-ko';

export interface QuizItem {
  id: string;
  ko: string;
  chunks: Chunk[];
  jpPlain: string;
  jpSpeech: string;
  jpSpaced: string;
  koPron: string;
  label: string;
  isCustom?: boolean;
}

export interface QuizChoiceOption {
  id: string;
  primaryText: string;
  secondaryText?: string;
  isCorrect: boolean;
}

export function phraseToQuizItem(phrase: PhraseWithCategory, categoryLabel: string): QuizItem {
  return {
    id: phrase.id,
    ko: phrase.ko,
    chunks: phrase.chunks,
    jpPlain: joinPlainJapanese(phrase.chunks),
    jpSpeech: joinSpeechJapanese(phrase.chunks),
    jpSpaced: joinSpacedJapanese(phrase.chunks),
    koPron: joinKoreanPronunciation(phrase.chunks),
    label: categoryLabel,
  };
}

export function customEntryToQuizItem(entry: CustomEntry): QuizItem {
  const chunks = buildChunksFromCustomEntry(entry);
  return {
    id: entry.id,
    ko: entry.ko,
    chunks,
    jpPlain: joinPlainJapanese(chunks),
    jpSpeech: joinSpeechJapanese(chunks),
    jpSpaced: joinSpacedJapanese(chunks),
    koPron: joinKoreanPronunciation(chunks),
    label: entry.note || '직접 추가',
    isCustom: true,
  };
}

/**
 * Returns a shuffled shallow copy using Fisher-Yates.
 */
export function shuffleItems<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Selects up to `limit` shuffled quiz items (or all items when limit is 'all').
 */
export function selectQuizQuestions(
  items: QuizItem[],
  limit: number | 'all',
  rng: () => number = Math.random
): QuizItem[] {
  const shuffled = shuffleItems(items, rng);
  if (limit === 'all' || limit >= shuffled.length) {
    return shuffled;
  }
  return shuffled.slice(0, Math.max(1, limit));
}

/**
 * Builds multiple-choice options with 1 correct answer and unique distractors,
 * supplementing from `fallbackPool` when `primaryPool` has fewer than `choiceCount` items.
 */
export function buildChoiceOptions(
  target: QuizItem,
  primaryPool: QuizItem[],
  fallbackPool: QuizItem[],
  direction: 'ko-to-jp' | 'jp-to-ko',
  choiceCount = 4,
  rng: () => number = Math.random
): QuizChoiceOption[] {
  const usedIds = new Set<string>([target.id]);
  const usedKo = new Set<string>([target.ko.trim()]);
  const usedJp = new Set<string>([target.jpPlain.trim()]);

  const distractors: QuizItem[] = [];

  const collectFrom = (pool: QuizItem[]) => {
    for (const candidate of shuffleItems(pool, rng)) {
      if (distractors.length >= choiceCount - 1) {
        return;
      }
      if (
        usedIds.has(candidate.id) ||
        usedKo.has(candidate.ko.trim()) ||
        usedJp.has(candidate.jpPlain.trim())
      ) {
        continue;
      }
      usedIds.add(candidate.id);
      usedKo.add(candidate.ko.trim());
      usedJp.add(candidate.jpPlain.trim());
      distractors.push(candidate);
    }
  };

  collectFrom(primaryPool);
  if (distractors.length < choiceCount - 1) {
    collectFrom(fallbackPool);
  }

  const toOption = (item: QuizItem, isCorrect: boolean): QuizChoiceOption => {
    if (direction === 'ko-to-jp') {
      return {
        id: item.id,
        primaryText: item.jpSpaced,
        secondaryText: item.koPron || undefined,
        isCorrect,
      };
    }
    return {
      id: item.id,
      primaryText: item.ko,
      isCorrect,
    };
  };

  return shuffleItems(
    [toOption(target, true), ...distractors.map((item) => toOption(item, false))],
    rng
  );
}

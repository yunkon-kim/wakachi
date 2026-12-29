import { describe, expect, it } from 'vitest';
import {
  buildChoiceOptions,
  type QuizItem,
  selectQuizQuestions,
  shuffleItems,
} from '@/lib/quiz';

function makeItem(index: number): QuizItem {
  return {
    id: `item-${index}`,
    ko: `뜻 ${index}`,
    chunks: [{ jp: `日本語${index}`, kana: `日本語${index}`, koPron: `발음 ${index}` }],
    jpPlain: `日本語${index}`,
    jpSpeech: `日本語${index}`,
    jpSpaced: `日本語${index}`,
    koPron: `발음 ${index}`,
    label: '테스트',
  };
}

const deterministicRng = () => 0.42;

describe('quiz helpers', () => {
  it('shuffles without mutating original array', () => {
    const items = [makeItem(1), makeItem(2), makeItem(3)];
    const shuffled = shuffleItems(items, deterministicRng);
    expect(shuffled).toHaveLength(3);
    expect(items.map((i) => i.id)).toEqual(['item-1', 'item-2', 'item-3']);
    expect(new Set(shuffled.map((i) => i.id))).toEqual(new Set(['item-1', 'item-2', 'item-3']));
  });

  it('caps question count when limit is specified', () => {
    const items = [makeItem(1), makeItem(2), makeItem(3), makeItem(4), makeItem(5)];
    expect(selectQuizQuestions(items, 3, deterministicRng)).toHaveLength(3);
    expect(selectQuizQuestions(items, 'all', deterministicRng)).toHaveLength(5);
    expect(selectQuizQuestions(items, 20, deterministicRng)).toHaveLength(5);
  });

  it('supplements distractors from fallbackPool when primaryPool has fewer than 4 items', () => {
    const target = makeItem(1);
    const primaryPool = [target];
    const fallbackPool = [makeItem(2), makeItem(3), makeItem(4), makeItem(5)];

    const koToJp = buildChoiceOptions(target, primaryPool, fallbackPool, 'ko-to-jp', 4, deterministicRng);
    expect(koToJp).toHaveLength(4);
    expect(koToJp.filter((o) => o.isCorrect)).toHaveLength(1);
    expect(new Set(koToJp.map((o) => o.id)).size).toBe(4);
    expect(koToJp.find((o) => o.isCorrect)?.primaryText).toBe('日本語1');
    expect(koToJp.find((o) => o.isCorrect)?.secondaryText).toBe('발음 1');

    const jpToKo = buildChoiceOptions(target, primaryPool, fallbackPool, 'jp-to-ko', 4, deterministicRng);
    expect(jpToKo).toHaveLength(4);
    expect(jpToKo.filter((o) => o.isCorrect)).toHaveLength(1);
    expect(jpToKo.find((o) => o.isCorrect)?.primaryText).toBe('뜻 1');
    expect(jpToKo.find((o) => o.isCorrect)?.secondaryText).toBeUndefined();
  });

  it('builds 4 Korean meaning choices for listening quiz mode', () => {
    const target = makeItem(1);
    const pool = [makeItem(1), makeItem(2), makeItem(3), makeItem(4), makeItem(5)];
    const listenOptions = buildChoiceOptions(target, pool, pool, 'jp-to-ko', 4, deterministicRng);
    expect(listenOptions).toHaveLength(4);
    expect(listenOptions.filter((o) => o.isCorrect)).toHaveLength(1);
    expect(new Set(listenOptions.map((o) => o.primaryText)).size).toBe(4);
    expect(listenOptions.find((o) => o.isCorrect)?.primaryText).toBe('뜻 1');
    expect(listenOptions.find((o) => o.isCorrect)?.secondaryText).toBeUndefined();
  });
});

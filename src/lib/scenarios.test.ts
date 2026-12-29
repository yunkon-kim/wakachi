import { describe, expect, it } from 'vitest';
import dataset from '@/data/generated/dataset.json';
import {
  filterScenariosByTrip,
  resolveScenarioSteps,
  SCENARIO_COURSES,
} from '@/lib/scenarios';
import type { PhraseWithCategory } from '@/types/phrase';

const phrases = dataset.phrases as PhraseWithCategory[];

describe('scenario courses', () => {
  it('has unique course ids and resolves every step phraseId against the real dataset', () => {
    const ids = new Set<string>();
    for (const course of SCENARIO_COURSES) {
      expect(ids.has(course.id)).toBe(false);
      ids.add(course.id);
      expect(course.steps.length).toBeGreaterThan(0);

      const resolved = resolveScenarioSteps(course, phrases);
      expect(resolved.length).toBe(course.steps.length);
      for (const step of resolved) {
        expect(step.cue.trim().length).toBeGreaterThan(0);
        expect(step.phrase.id.length).toBeGreaterThan(0);
      }
    }
  });

  it('filters courses accurately by trip type', () => {
    expect(filterScenariosByTrip(SCENARIO_COURSES, 'all')).toHaveLength(5);
    expect(filterScenariosByTrip(SCENARIO_COURSES, 'casual').map((c) => c.id)).toEqual([
      'convenience-store',
      'restaurant-flow',
      'airport-to-city',
    ]);
    expect(filterScenariosByTrip(SCENARIO_COURSES, 'business')).toHaveLength(5);
  });
});

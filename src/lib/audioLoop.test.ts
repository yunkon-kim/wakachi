import { describe, expect, it } from 'vitest';
import {
  buildSequentialOrder,
  buildShuffledOrder,
  getAudioLoopPassRates,
  getAudioLoopRate,
  getNextAudioLoopStep,
} from '@/lib/audioLoop';

describe('audioLoop helpers', () => {
  it('resolves pass rates for all 6 speed modes', () => {
    expect(getAudioLoopPassRates('slow')).toEqual([0.72]);
    expect(getAudioLoopPassRates('normal')).toEqual([1.0]);
    expect(getAudioLoopPassRates('fast')).toEqual([1.22]);
    expect(getAudioLoopPassRates('slow-then-normal')).toEqual([0.72, 1.0]);
    expect(getAudioLoopPassRates('normal-then-fast')).toEqual([1.0, 1.22]);
    expect(getAudioLoopPassRates('slow-normal-fast')).toEqual([0.72, 1.0, 1.22]);

    expect(getAudioLoopRate('normal', 0)).toBe(1.0);
    expect(getAudioLoopRate('normal', 1)).toBe(1.0);
    expect(getAudioLoopRate('slow', 0)).toBe(0.72);
    expect(getAudioLoopRate('fast', 0)).toBe(1.22);
    expect(getAudioLoopRate('slow-then-normal', 0)).toBe(0.72);
    expect(getAudioLoopRate('slow-then-normal', 1)).toBe(1.0);
    expect(getAudioLoopRate('normal-then-fast', 0)).toBe(1.0);
    expect(getAudioLoopRate('normal-then-fast', 1)).toBe(1.22);
    expect(getAudioLoopRate('slow-normal-fast', 0)).toBe(0.72);
    expect(getAudioLoopRate('slow-normal-fast', 1)).toBe(1.0);
    expect(getAudioLoopRate('slow-normal-fast', 2)).toBe(1.22);
  });

  it('advances normally and stops at end when repeatAll is false', () => {
    expect(
      getNextAudioLoopStep({
        currentIndex: 0,
        total: 2,
        speed: 'normal',
        subPass: 0,
        repeatAll: false,
      })
    ).toEqual({
      nextIndex: 1,
      nextSubPass: 0,
      done: false,
      isSecondPassOfSameItem: false,
      wrappedRound: false,
    });

    expect(
      getNextAudioLoopStep({
        currentIndex: 1,
        total: 2,
        speed: 'normal',
        subPass: 0,
        repeatAll: false,
      })
    ).toEqual({
      nextIndex: 1,
      nextSubPass: 0,
      done: true,
      isSecondPassOfSameItem: false,
      wrappedRound: false,
    });
  });

  it('plays slow then normal on the same item before advancing', () => {
    expect(
      getNextAudioLoopStep({
        currentIndex: 0,
        total: 2,
        speed: 'slow-then-normal',
        subPass: 0,
        repeatAll: false,
      })
    ).toEqual({
      nextIndex: 0,
      nextSubPass: 1,
      done: false,
      isSecondPassOfSameItem: true,
      wrappedRound: false,
    });

    expect(
      getNextAudioLoopStep({
        currentIndex: 0,
        total: 2,
        speed: 'slow-then-normal',
        subPass: 1,
        repeatAll: false,
      })
    ).toEqual({
      nextIndex: 1,
      nextSubPass: 0,
      done: false,
      isSecondPassOfSameItem: false,
      wrappedRound: false,
    });
  });

  it('plays all 3 passes in slow-normal-fast mode before advancing', () => {
    expect(
      getNextAudioLoopStep({
        currentIndex: 0,
        total: 2,
        speed: 'slow-normal-fast',
        subPass: 0,
        repeatAll: false,
      })
    ).toEqual({
      nextIndex: 0,
      nextSubPass: 1,
      done: false,
      isSecondPassOfSameItem: true,
      wrappedRound: false,
    });

    expect(
      getNextAudioLoopStep({
        currentIndex: 0,
        total: 2,
        speed: 'slow-normal-fast',
        subPass: 1,
        repeatAll: false,
      })
    ).toEqual({
      nextIndex: 0,
      nextSubPass: 2,
      done: false,
      isSecondPassOfSameItem: true,
      wrappedRound: false,
    });

    expect(
      getNextAudioLoopStep({
        currentIndex: 0,
        total: 2,
        speed: 'slow-normal-fast',
        subPass: 2,
        repeatAll: false,
      })
    ).toEqual({
      nextIndex: 1,
      nextSubPass: 0,
      done: false,
      isSecondPassOfSameItem: false,
      wrappedRound: false,
    });
  });

  it('wraps around with wrappedRound true when repeatAll is true', () => {
    expect(
      getNextAudioLoopStep({
        currentIndex: 1,
        total: 2,
        speed: 'slow',
        subPass: 0,
        repeatAll: true,
      })
    ).toEqual({
      nextIndex: 0,
      nextSubPass: 0,
      done: false,
      isSecondPassOfSameItem: false,
      wrappedRound: true,
    });
  });

  it('returns done immediately for an empty list', () => {
    expect(
      getNextAudioLoopStep({
        currentIndex: 0,
        total: 0,
        speed: 'normal',
        subPass: 0,
        repeatAll: true,
      })
    ).toEqual({
      nextIndex: 0,
      nextSubPass: 0,
      done: true,
      isSecondPassOfSameItem: false,
      wrappedRound: false,
    });
  });

  it('builds sequential and shuffled orders with pinning and repeat avoidance', () => {
    expect(buildSequentialOrder(0)).toEqual([]);
    expect(buildSequentialOrder(4)).toEqual([0, 1, 2, 3]);

    const pinned = buildShuffledOrder(5, {
      pinnedFirstIndex: 2,
      randomFn: () => 0.4,
    });
    expect(pinned[0]).toBe(2);
    expect([...pinned].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);

    // With randomFn always returning 0.99, Fisher-Yates leaves the array as [0, 1, 2, 3].
    // avoidFirstIndex: 0 should swap index 0 out so it does not repeat immediately.
    const avoided = buildShuffledOrder(4, {
      avoidFirstIndex: 0,
      randomFn: () => 0.99,
    });
    expect(avoided[0]).not.toBe(0);
    expect([...avoided].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  });
});

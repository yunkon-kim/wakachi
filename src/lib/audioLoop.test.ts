import { describe, expect, it } from 'vitest';
import { getAudioLoopRate, getNextAudioLoopStep } from '@/lib/audioLoop';

describe('audioLoop helpers', () => {
  it('resolves playback rate per speed mode and pass', () => {
    expect(getAudioLoopRate('normal', 0)).toBe(1.0);
    expect(getAudioLoopRate('normal', 1)).toBe(1.0);
    expect(getAudioLoopRate('slow', 0)).toBe(0.72);
    expect(getAudioLoopRate('slow', 1)).toBe(0.72);
    expect(getAudioLoopRate('slow-then-normal', 0)).toBe(0.72);
    expect(getAudioLoopRate('slow-then-normal', 1)).toBe(1.0);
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
    });
  });

  it('wraps around to the first item when repeatAll is true', () => {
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
    });
  });
});

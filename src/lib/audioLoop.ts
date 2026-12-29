export type AudioLoopSpeed = 'normal' | 'slow' | 'slow-then-normal';
export const AUDIO_LOOP_GAP_MS_OPTIONS = [1500, 2500, 4000] as const;
export type AudioLoopGapMs = (typeof AUDIO_LOOP_GAP_MS_OPTIONS)[number];

export interface AudioLoopItem {
  id: string;
  ko: string;
  jpSpaced: string;
  jpSpeech: string;
  koPron: string;
}

export function getAudioLoopRate(speed: AudioLoopSpeed, subPass: 0 | 1): number {
  if (speed === 'slow') {
    return 0.72;
  }
  if (speed === 'normal') {
    return 1.0;
  }
  return subPass === 0 ? 0.72 : 1.0;
}

export function getNextAudioLoopStep(params: {
  currentIndex: number;
  total: number;
  speed: AudioLoopSpeed;
  subPass: 0 | 1;
  repeatAll: boolean;
}): {
  nextIndex: number;
  nextSubPass: 0 | 1;
  done: boolean;
  isSecondPassOfSameItem: boolean;
} {
  const { currentIndex, total, speed, subPass, repeatAll } = params;
  if (total <= 0) {
    return {
      nextIndex: 0,
      nextSubPass: 0,
      done: true,
      isSecondPassOfSameItem: false,
    };
  }

  if (speed === 'slow-then-normal' && subPass === 0) {
    return {
      nextIndex: currentIndex,
      nextSubPass: 1,
      done: false,
      isSecondPassOfSameItem: true,
    };
  }

  if (currentIndex + 1 < total) {
    return {
      nextIndex: currentIndex + 1,
      nextSubPass: 0,
      done: false,
      isSecondPassOfSameItem: false,
    };
  }

  if (repeatAll) {
    return {
      nextIndex: 0,
      nextSubPass: 0,
      done: false,
      isSecondPassOfSameItem: false,
    };
  }

  return {
    nextIndex: currentIndex,
    nextSubPass: 0,
    done: true,
    isSecondPassOfSameItem: false,
  };
}

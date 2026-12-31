export const AUDIO_LOOP_SPEED_OPTIONS = [
  'slow',
  'normal',
  'fast',
  'slow-then-normal',
  'normal-then-fast',
  'slow-normal-fast',
] as const;

export type AudioLoopSpeed = (typeof AUDIO_LOOP_SPEED_OPTIONS)[number];
export const AUDIO_LOOP_GAP_MS_OPTIONS = [1500, 2500, 4000] as const;
export type AudioLoopGapMs = (typeof AUDIO_LOOP_GAP_MS_OPTIONS)[number];

export const AUDIO_LOOP_PREFS_STORAGE_KEY = 'wakachi:audioLoopPrefs';

export interface AudioLoopPreferences {
  speed: AudioLoopSpeed;
  gapMs: AudioLoopGapMs;
  repeatAll: boolean;
  shuffle: boolean;
}

export const DEFAULT_AUDIO_LOOP_PREFS: AudioLoopPreferences = {
  speed: 'slow-then-normal',
  gapMs: 2500,
  repeatAll: false,
  shuffle: false,
};

export interface AudioLoopItem {
  id: string;
  ko: string;
  jpSpaced: string;
  jpSpeech: string;
  koPron: string;
}

const SPEED_PASS_RATES: Record<AudioLoopSpeed, readonly number[]> = {
  slow: [0.72],
  normal: [1.0],
  fast: [1.22],
  'slow-then-normal': [0.72, 1.0],
  'normal-then-fast': [1.0, 1.22],
  'slow-normal-fast': [0.72, 1.0, 1.22],
};

function isValidSpeed(value: unknown): value is AudioLoopSpeed {
  return (
    typeof value === 'string' &&
    (AUDIO_LOOP_SPEED_OPTIONS as readonly string[]).includes(value)
  );
}

function isValidGapMs(value: unknown): value is AudioLoopGapMs {
  return (
    typeof value === 'number' &&
    (AUDIO_LOOP_GAP_MS_OPTIONS as readonly number[]).includes(value)
  );
}

export function readAudioLoopPrefs(): AudioLoopPreferences {
  if (typeof window === 'undefined') {
    return DEFAULT_AUDIO_LOOP_PREFS;
  }
  try {
    const raw = window.localStorage.getItem(AUDIO_LOOP_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_AUDIO_LOOP_PREFS;
    const parsed = JSON.parse(raw) as Partial<AudioLoopPreferences>;
    return {
      speed: isValidSpeed(parsed.speed) ? parsed.speed : DEFAULT_AUDIO_LOOP_PREFS.speed,
      gapMs: isValidGapMs(parsed.gapMs) ? parsed.gapMs : DEFAULT_AUDIO_LOOP_PREFS.gapMs,
      repeatAll:
        typeof parsed.repeatAll === 'boolean'
          ? parsed.repeatAll
          : DEFAULT_AUDIO_LOOP_PREFS.repeatAll,
      shuffle:
        typeof parsed.shuffle === 'boolean'
          ? parsed.shuffle
          : DEFAULT_AUDIO_LOOP_PREFS.shuffle,
    };
  } catch {
    return DEFAULT_AUDIO_LOOP_PREFS;
  }
}

export function writeAudioLoopPrefs(prefs: AudioLoopPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_LOOP_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function getAudioLoopPassRates(speed: AudioLoopSpeed): readonly number[] {
  return SPEED_PASS_RATES[speed];
}

export function getAudioLoopRate(speed: AudioLoopSpeed, subPass: number): number {
  const rates = getAudioLoopPassRates(speed);
  return rates[subPass] ?? rates[rates.length - 1];
}

export function getNextAudioLoopStep(params: {
  currentIndex: number;
  total: number;
  speed: AudioLoopSpeed;
  subPass: number;
  repeatAll: boolean;
}): {
  nextIndex: number;
  nextSubPass: number;
  done: boolean;
  isSecondPassOfSameItem: boolean;
  wrappedRound: boolean;
} {
  const { currentIndex, total, speed, subPass, repeatAll } = params;
  if (total <= 0) {
    return {
      nextIndex: 0,
      nextSubPass: 0,
      done: true,
      isSecondPassOfSameItem: false,
      wrappedRound: false,
    };
  }

  const passCount = getAudioLoopPassRates(speed).length;
  if (subPass + 1 < passCount) {
    return {
      nextIndex: currentIndex,
      nextSubPass: subPass + 1,
      done: false,
      isSecondPassOfSameItem: true,
      wrappedRound: false,
    };
  }

  if (currentIndex + 1 < total) {
    return {
      nextIndex: currentIndex + 1,
      nextSubPass: 0,
      done: false,
      isSecondPassOfSameItem: false,
      wrappedRound: false,
    };
  }

  if (repeatAll) {
    return {
      nextIndex: 0,
      nextSubPass: 0,
      done: false,
      isSecondPassOfSameItem: false,
      wrappedRound: true,
    };
  }

  return {
    nextIndex: currentIndex,
    nextSubPass: 0,
    done: true,
    isSecondPassOfSameItem: false,
    wrappedRound: false,
  };
}

export function buildSequentialOrder(length: number): number[] {
  if (length <= 0) return [];
  return Array.from({ length }, (_, index) => index);
}

export function buildShuffledOrder(
  length: number,
  options?: {
    pinnedFirstIndex?: number;
    avoidFirstIndex?: number;
    randomFn?: () => number;
  }
): number[] {
  if (length <= 0) return [];
  const randomFn = options?.randomFn ?? Math.random;
  const pinned =
    options?.pinnedFirstIndex !== undefined &&
    options.pinnedFirstIndex >= 0 &&
    options.pinnedFirstIndex < length
      ? options.pinnedFirstIndex
      : undefined;

  const pool =
    pinned !== undefined
      ? Array.from({ length }, (_, index) => index).filter((index) => index !== pinned)
      : Array.from({ length }, (_, index) => index);

  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  if (pinned !== undefined) {
    return [pinned, ...pool];
  }

  if (
    pool.length >= 2 &&
    options?.avoidFirstIndex !== undefined &&
    pool[0] === options.avoidFirstIndex
  ) {
    const swapIdx = 1 + Math.min(pool.length - 2, Math.floor(randomFn() * (pool.length - 1)));
    [pool[0], pool[swapIdx]] = [pool[swapIdx], pool[0]];
  }

  return pool;
}

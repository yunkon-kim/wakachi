'use client';

import {
  Headphones,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  AUDIO_LOOP_GAP_MS_OPTIONS,
  AUDIO_LOOP_SPEED_OPTIONS,
  type AudioLoopGapMs,
  type AudioLoopItem,
  type AudioLoopPreferences,
  type AudioLoopSpeed,
  buildSequentialOrder,
  buildShuffledOrder,
  getAudioLoopPassRates,
  getAudioLoopRate,
  getNextAudioLoopStep,
  readAudioLoopPrefs,
  writeAudioLoopPrefs,
} from '@/lib/audioLoop';
import { readSpeechStateSnapshot, speakJapanese, stopSpeech } from '@/lib/speech';
import { cn } from '@/lib/utils';
import { requestScreenWakeLock, type WakeLockSentinelLike } from '@/lib/wakeLock';

export const AUDIO_LOOP_OWNER_ID = 'audio-loop';

const SPEED_LABELS: Record<AudioLoopSpeed, string> = {
  slow: '천천히',
  normal: '보통',
  fast: '빠르게',
  'slow-then-normal': '천천히 › 보통',
  'normal-then-fast': '보통 › 빠르게',
  'slow-normal-fast': '천천히 › 보통 › 빠르게',
};

function formatGapLabel(ms: AudioLoopGapMs): string {
  const seconds = ms / 1000;
  return Number.isInteger(seconds) ? `${seconds}초` : `${seconds.toFixed(1)}초`;
}

function getPlayingStatusLabel(speed: AudioLoopSpeed, subPass: number): string {
  const rates = getAudioLoopPassRates(speed);
  const rate = rates[subPass] ?? rates[0];
  if (rates.length === 1) {
    if (rate < 0.9) return '천천히 재생 중';
    if (rate > 1.1) return '빠르게 재생 중';
    return '재생 중';
  }
  if (rate < 0.9) return '천천히 재생 중';
  if (rate > 1.1) return '빠르게 재생 중';
  return '보통 속도 재생 중';
}

export interface AudioLoopBarProps {
  title: string;
  items: AudioLoopItem[];
  pronunciationFirst: boolean;
  speechError: string | null;
  onClose: () => void;
}

type LoopStatus = 'idle' | 'playing' | 'waiting' | 'paused' | 'done';

export function AudioLoopBar({
  title,
  items,
  pronunciationFirst,
  speechError,
  onClose,
}: AudioLoopBarProps) {
  const [initialPrefs] = useState<AudioLoopPreferences>(() => readAudioLoopPrefs());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [subPass, setSubPass] = useState(0);
  const [status, setStatus] = useState<LoopStatus>('idle');
  const [speed, setSpeed] = useState<AudioLoopSpeed>(initialPrefs.speed);
  const [gapMs, setGapMs] = useState<AudioLoopGapMs>(initialPrefs.gapMs);
  const [repeatAll, setRepeatAll] = useState(initialPrefs.repeatAll);
  const [shuffle, setShuffle] = useState(initialPrefs.shuffle);
  const [playOrder, setPlayOrder] = useState<number[]>(() =>
    initialPrefs.shuffle ? buildShuffledOrder(items.length) : buildSequentialOrder(items.length)
  );

  const playTokenRef = useRef(0);
  const gapTimerRef = useRef<number | null>(null);
  const itemsRef = useRef(items);
  const playOrderRef = useRef(playOrder);
  const currentIndexRef = useRef(currentIndex);
  const speedRef = useRef(speed);
  const gapMsRef = useRef(gapMs);
  const repeatAllRef = useRef(repeatAll);
  const shuffleRef = useRef(shuffle);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    playOrderRef.current = playOrder;
  }, [playOrder]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    gapMsRef.current = gapMs;
  }, [gapMs]);

  useEffect(() => {
    repeatAllRef.current = repeatAll;
  }, [repeatAll]);

  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);

  const isRunning = status === 'playing' || status === 'waiting';

  useEffect(() => {
    if (!isRunning) return;

    let active = true;
    let sentinel: WakeLockSentinelLike | null = null;

    async function acquire() {
      const next = await requestScreenWakeLock();
      if (!active) {
        if (next) {
          await next.release().catch(() => {});
        }
        return;
      }
      sentinel = next;
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    }

    void acquire();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [isRunning]);

  function persistPrefs(patch: Partial<AudioLoopPreferences>) {
    writeAudioLoopPrefs({
      speed: patch.speed ?? speedRef.current,
      gapMs: patch.gapMs ?? gapMsRef.current,
      repeatAll: patch.repeatAll ?? repeatAllRef.current,
      shuffle: patch.shuffle ?? shuffleRef.current,
    });
  }

  function clearGapTimer() {
    if (gapTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(gapTimerRef.current);
      gapTimerRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      playTokenRef.current += 1;
      if (gapTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(gapTimerRef.current);
        gapTimerRef.current = null;
      }
      stopSpeech();
    };
  }, []);

  function playAt(orderPos: number, pass: number) {
    const list = itemsRef.current;
    const order = playOrderRef.current;
    const itemIndex = order[orderPos] ?? orderPos;
    const item = list[itemIndex];
    if (!item) {
      setStatus('done');
      return;
    }

    clearGapTimer();
    const token = playTokenRef.current + 1;
    playTokenRef.current = token;

    currentIndexRef.current = orderPos;
    setCurrentIndex(orderPos);
    setSubPass(pass);
    setStatus('playing');

    const rate = getAudioLoopRate(speedRef.current, pass);
    const speechKey = `audio-loop:${item.id}:${orderPos}:${pass}:${token}`;

    speakJapanese(speechKey, AUDIO_LOOP_OWNER_ID, item.jpSpeech, rate, {
      forceRestart: true,
      onComplete: () => {
        if (playTokenRef.current !== token) {
          return;
        }
        const liveOrderPos = currentIndexRef.current;
        const liveItemIndex = playOrderRef.current[liveOrderPos] ?? liveOrderPos;
        const next = getNextAudioLoopStep({
          currentIndex: liveOrderPos,
          total: itemsRef.current.length,
          speed: speedRef.current,
          subPass: pass,
          repeatAll: repeatAllRef.current,
        });
        if (next.done) {
          setStatus('done');
          return;
        }
        setStatus('waiting');
        const waitMs = next.isSecondPassOfSameItem ? 700 : gapMsRef.current;
        gapTimerRef.current = window.setTimeout(() => {
          gapTimerRef.current = null;
          if (playTokenRef.current !== token) {
            return;
          }
          if (readSpeechStateSnapshot().activeKey !== null) {
            setStatus('paused');
            return;
          }
          if (next.wrappedRound && shuffleRef.current && itemsRef.current.length >= 2) {
            const reshuffled = buildShuffledOrder(itemsRef.current.length, {
              avoidFirstIndex: liveItemIndex,
            });
            playOrderRef.current = reshuffled;
            setPlayOrder(reshuffled);
          }
          playAt(next.nextIndex, next.nextSubPass);
        }, waitMs);
      },
      onStop: () => {
        if (playTokenRef.current !== token) {
          return;
        }
        clearGapTimer();
        setStatus('paused');
      },
    });
  }

  function handlePause() {
    playTokenRef.current += 1;
    clearGapTimer();
    stopSpeech();
    setStatus('paused');
  }

  function handleTogglePlay() {
    if (status === 'playing' || status === 'waiting') {
      handlePause();
      return;
    }
    if (status === 'done') {
      if (shuffleRef.current && itemsRef.current.length >= 2) {
        const lastItemIdx = playOrderRef.current[currentIndex] ?? currentIndex;
        const reshuffled = buildShuffledOrder(itemsRef.current.length, {
          avoidFirstIndex: lastItemIdx,
        });
        playOrderRef.current = reshuffled;
        setPlayOrder(reshuffled);
      }
      playAt(0, 0);
      return;
    }
    playAt(currentIndex, subPass);
  }

  function handlePrev() {
    if (items.length === 0) return;
    const target = currentIndex > 0 ? currentIndex - 1 : items.length - 1;
    if (status === 'playing' || status === 'waiting') {
      playAt(target, 0);
    } else {
      clearGapTimer();
      currentIndexRef.current = target;
      setCurrentIndex(target);
      setSubPass(0);
      setStatus('paused');
    }
  }

  function handleNext() {
    if (items.length === 0) return;
    const target = currentIndex + 1 < items.length ? currentIndex + 1 : 0;
    if (status === 'playing' || status === 'waiting') {
      playAt(target, 0);
    } else {
      clearGapTimer();
      currentIndexRef.current = target;
      setCurrentIndex(target);
      setSubPass(0);
      setStatus('paused');
    }
  }

  function handleChangeSpeed(next: AudioLoopSpeed) {
    speedRef.current = next;
    setSpeed(next);
    setSubPass(0);
    persistPrefs({ speed: next });
  }

  function handleCycleGap() {
    const idx = AUDIO_LOOP_GAP_MS_OPTIONS.indexOf(gapMs);
    const next = AUDIO_LOOP_GAP_MS_OPTIONS[(idx + 1) % AUDIO_LOOP_GAP_MS_OPTIONS.length];
    gapMsRef.current = next;
    setGapMs(next);
    persistPrefs({ gapMs: next });
  }

  function handleToggleRepeat() {
    const next = !repeatAll;
    repeatAllRef.current = next;
    setRepeatAll(next);
    persistPrefs({ repeatAll: next });
  }

  function handleToggleShuffle() {
    const next = !shuffle;
    shuffleRef.current = next;
    setShuffle(next);

    const activeItemIndex = playOrderRef.current[currentIndex] ?? currentIndex;
    if (next) {
      const nextOrder = buildShuffledOrder(itemsRef.current.length, {
        pinnedFirstIndex: activeItemIndex,
      });
      playOrderRef.current = nextOrder;
      currentIndexRef.current = 0;
      setPlayOrder(nextOrder);
      setCurrentIndex(0);
    } else {
      const nextOrder = buildSequentialOrder(itemsRef.current.length);
      playOrderRef.current = nextOrder;
      currentIndexRef.current = activeItemIndex;
      setPlayOrder(nextOrder);
      setCurrentIndex(activeItemIndex);
    }
    persistPrefs({ shuffle: next });
  }

  function handleClose() {
    playTokenRef.current += 1;
    clearGapTimer();
    stopSpeech();
    onClose();
  }

  const activeItemIndex = playOrder[currentIndex] ?? currentIndex;
  const currentItem = items[activeItemIndex] ?? null;
  if (!currentItem) {
    return null;
  }

  const statusLabel =
    status === 'playing'
      ? getPlayingStatusLabel(speed, subPass)
      : status === 'waiting'
        ? '따라 말해 보세요...'
        : status === 'done'
          ? '완료'
          : status === 'paused'
            ? '일시정지'
            : '대기 중';

  return (
    <aside
      aria-label="연속 듣기 플레이어"
      className="fixed inset-x-2.5 bottom-16 z-40 mx-auto max-w-2xl rounded-xl border border-neutral-200 bg-white/95 p-3 shadow-lg backdrop-blur-sm dark:border-neutral-800 dark:bg-neutral-900/95 sm:inset-x-3 sm:p-3.5 md:bottom-4"
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-brand">
              <Headphones className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{title}</span>
            </span>
            <span className="font-medium text-neutral-500 dark:text-neutral-400">
              {currentIndex + 1} / {items.length}
            </span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs font-medium',
                status === 'waiting'
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                  : status === 'playing'
                    ? 'bg-brand-soft text-brand'
                    : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'
              )}
            >
              {statusLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="연속 듣기 닫기"
            className="inline-flex h-8 w-8 shrink-0 touch-manipulation items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-0.5 rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-950">
          <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
            {currentItem.ko}
          </p>
          {pronunciationFirst && currentItem.koPron ? (
            <>
              <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                {currentItem.koPron}
              </p>
              <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                {currentItem.jpSpaced}
              </p>
            </>
          ) : (
            <>
              <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                {currentItem.jpSpaced}
              </p>
              {currentItem.koPron && (
                <p className="truncate text-xs text-neutral-600 dark:text-neutral-300">
                  {currentItem.koPron}
                </p>
              )}
            </>
          )}
        </div>

        {speechError && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
            {speechError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="icon" onClick={handlePrev} aria-label="이전 표현">
              <SkipBack className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button size="sm" onClick={handleTogglePlay} aria-label={isRunning ? '일시정지' : '재생'}>
              {isRunning ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  일시정지
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  {status === 'done' ? '처음부터' : '재생'}
                </>
              )}
            </Button>
            <Button variant="outline" size="icon" onClick={handleNext} aria-label="다음 표현">
              <SkipForward className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            <select
              aria-label="재생 속도 선택"
              value={speed}
              onChange={(event) => handleChangeSpeed(event.target.value as AudioLoopSpeed)}
              className="min-h-8 touch-manipulation rounded-lg border border-neutral-200 bg-white px-1 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-border dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800 sm:px-2"
            >
              {AUDIO_LOOP_SPEED_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {SPEED_LABELS[option]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleCycleGap}
              title="표현 간격 변경"
              aria-label={`표현 간격 ${formatGapLabel(gapMs)} 변경`}
              className="min-h-8 touch-manipulation rounded-lg border border-neutral-200 bg-white px-1.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800 sm:px-2.5"
            >
              {formatGapLabel(gapMs)}
            </button>
            <button
              type="button"
              aria-pressed={shuffle}
              onClick={handleToggleShuffle}
              className={cn(
                'inline-flex min-h-8 touch-manipulation items-center gap-0.5 rounded-lg border px-1.5 py-1 text-xs font-medium transition-colors sm:gap-1 sm:px-2.5',
                shuffle
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800'
              )}
            >
              <Shuffle className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              랜덤
            </button>
            <button
              type="button"
              aria-pressed={repeatAll}
              onClick={handleToggleRepeat}
              className={cn(
                'inline-flex min-h-8 touch-manipulation items-center gap-0.5 rounded-lg border px-1.5 py-1 text-xs font-medium transition-colors sm:gap-1 sm:px-2.5',
                repeatAll
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800'
              )}
            >
              <Repeat className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              반복
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

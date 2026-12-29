'use client';

import { Check, Copy, ExternalLink, Square, Volume2, X } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ChunkDisplay } from '@/components/ChunkDisplay';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  buildExternalBrowserUrl,
  INITIAL_SPEECH_STATE,
  isSpeechSupported,
  readSpeechStateSnapshot,
  speakJapanese,
  stopSpeech,
  subscribeSpeech,
  type InAppBrowserInfo,
} from '@/lib/speech';
import { cn } from '@/lib/utils';
import {
  findSwappableChunkIndex,
  joinKoreanPronunciation,
  joinSpeechJapanese,
  resolvePhraseWithSwap,
} from '@/lib/wakachi';
import { requestScreenWakeLock, type WakeLockSentinelLike } from '@/lib/wakeLock';
import type { PhraseWithCategory } from '@/types/phrase';

export interface BigTextModalProps {
  phrase: PhraseWithCategory | null;
  initialSwapIndex?: number | null;
  inAppInfo?: InAppBrowserInfo;
  onClose: () => void;
}

export function BigTextModal({
  phrase,
  initialSwapIndex = null,
  inAppInfo,
  onClose,
}: BigTextModalProps) {
  useEffect(() => {
    if (!phrase) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        stopSpeech();
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [phrase, onClose]);

  useEffect(() => {
    if (!phrase) return;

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
  }, [phrase]);

  if (!phrase) {
    return null;
  }

  return (
    <BigTextDialog
      key={`${phrase.id}:${initialSwapIndex ?? 'base'}`}
      phrase={phrase}
      initialSwapIndex={initialSwapIndex}
      inAppInfo={inAppInfo}
      onClose={onClose}
    />
  );
}

interface BigTextDialogProps {
  phrase: PhraseWithCategory;
  initialSwapIndex: number | null;
  inAppInfo?: InAppBrowserInfo;
  onClose: () => void;
}

function BigTextDialog({ phrase, initialSwapIndex, inAppInfo, onClose }: BigTextDialogProps) {
  const [showSpacing, setShowSpacing] = useState(false);
  const [showPause, setShowPause] = useState(false);
  const [showFurigana, setShowFurigana] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [selectedSwapIndex, setSelectedSwapIndex] = useState<number | null>(initialSwapIndex);
  const speechSupported = useSyncExternalStore(subscribeSpeech, isSpeechSupported, () => false);
  const speechState = useSyncExternalStore(
    subscribeSpeech,
    readSpeechStateSnapshot,
    () => INITIAL_SPEECH_STATE
  );

  const swapChunkIndex = findSwappableChunkIndex(phrase.chunks);
  const swappableChunk = swapChunkIndex !== -1 ? phrase.chunks[swapChunkIndex] : null;
  const swapOptions = swappableChunk?.swaps ?? [];
  const hasSwapControls = swappableChunk !== null && swapOptions.length > 0;
  const isSwapped = selectedSwapIndex !== null && Boolean(swapOptions[selectedSwapIndex]);
  const effectivePhrase = resolvePhraseWithSwap(phrase, selectedSwapIndex);

  const speechKey = `${phrase.id}:modal`;
  const isSpeaking = speechState.activeKey === speechKey;
  const speechError = speechState.errorOwner === phrase.id ? speechState.errorMessage : null;
  const speechHint = speechState.hintOwner === phrase.id ? speechState.hintMessage : null;

  async function handleCopyPageUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setCopiedUrl(false);
    }
  }

  function handleOpenExternalBrowser() {
    if (!inAppInfo) return;
    const externalUrl = buildExternalBrowserUrl(window.location.href, inAppInfo);
    if (externalUrl) {
      window.location.href = externalUrl;
    }
  }

  function handleClose() {
    stopSpeech();
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={effectivePhrase.ko}
      data-safe-area="fullscreen"
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-white p-5 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50 sm:p-8"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{phrase.situation}</Badge>
          {phrase.politeness === 'formal' && <Badge variant="business">비즈니스 격식</Badge>}
        </div>

        <Button variant="secondary" size="sm" onClick={handleClose} aria-label="닫기">
          <X className="h-4 w-4" aria-hidden="true" />
          닫기
        </Button>
      </div>

      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center py-8 text-center">
        <ChunkDisplay
          chunks={effectivePhrase.chunks}
          showSpacing={showSpacing}
          showPause={showPause}
          showFurigana={showFurigana}
          showPronunciation={false}
          showGloss={false}
          large
          swappableChunkIndex={swapChunkIndex}
          isSwapped={isSwapped}
        />
      </div>

      <div className="mx-auto w-full max-w-4xl space-y-4 border-t border-neutral-200 pt-5 dark:border-neutral-800">
        {hasSwapControls && swappableChunk && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              aria-pressed={selectedSwapIndex === null}
              onClick={() => setSelectedSwapIndex(null)}
              className={cn(
                'min-h-9 touch-manipulation rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                selectedSwapIndex === null
                  ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                  : 'border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
              )}
            >
              {swappableChunk.swapBaseLabel}
            </button>
            {swapOptions.map((swap, idx) => {
              const active = selectedSwapIndex === idx;
              return (
                <button
                  key={swap.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedSwapIndex(idx)}
                  className={cn(
                    'min-h-9 touch-manipulation rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                      : 'border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                  )}
                >
                  {swap.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setShowSpacing((prev) => !prev)}
            className={cn(
              'min-h-10 touch-manipulation rounded-full px-4 py-2 text-sm font-medium transition-colors',
              showSpacing
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'
            )}
          >
            의미 띄어쓰기
          </button>
          <button
            type="button"
            onClick={() => setShowPause((prev) => !prev)}
            className={cn(
              'min-h-10 touch-manipulation rounded-full px-4 py-2 text-sm font-medium transition-colors',
              showPause
                ? 'bg-amber-600 text-white dark:bg-amber-500 dark:text-neutral-950'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'
            )}
          >
            말하기 쉼
          </button>
          <button
            type="button"
            onClick={() => setShowFurigana((prev) => !prev)}
            className={cn(
              'min-h-10 touch-manipulation rounded-full px-4 py-2 text-sm font-medium transition-colors',
              showFurigana
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'
            )}
          >
            한자 읽기
          </button>
          {speechSupported && (
            <button
              type="button"
              onClick={() =>
                speakJapanese(speechKey, phrase.id, joinSpeechJapanese(effectivePhrase.chunks), 0.92)
              }
              className={cn(
                'inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors',
                isSpeaking
                  ? 'bg-brand text-brand-foreground'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'
              )}
            >
              {isSpeaking ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  중지
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  음성 듣기
                </>
              )}
            </button>
          )}
        </div>

        {!speechError && speechHint && (
          <p className="mx-auto max-w-xl rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-center text-xs leading-relaxed text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
            {speechHint}
          </p>
        )}

        {speechError && (
          <div className="mx-auto max-w-xl space-y-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
            <p>{speechError}</p>
            {inAppInfo?.isInApp && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {inAppInfo.canOpenExternal && (
                  <button
                    type="button"
                    onClick={handleOpenExternalBrowser}
                    className="inline-flex min-h-8 touch-manipulation items-center gap-1 rounded-md bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    {inAppInfo.isKakaoTalk ? '외부 브라우저로 열기' : 'Chrome으로 열기'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyPageUrl}
                  className="inline-flex min-h-8 touch-manipulation items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-950 transition-colors hover:bg-amber-100 dark:border-amber-800 dark:bg-neutral-900 dark:text-amber-200 dark:hover:bg-neutral-800"
                >
                  {copiedUrl ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      복사됨
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      주소 복사
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="space-y-1 text-center">
          <p className="text-base font-semibold text-neutral-950 dark:text-neutral-50 sm:text-lg">
            {effectivePhrase.ko}
          </p>
          <p className="text-sm text-neutral-600 dark:text-neutral-300 sm:text-base">
            {joinKoreanPronunciation(effectivePhrase.chunks)}
          </p>
        </div>
      </div>
    </div>
  );
}

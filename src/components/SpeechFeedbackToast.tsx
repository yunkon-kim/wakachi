'use client';

import { AlertCircle, Check, Copy, ExternalLink, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import {
  buildExternalBrowserUrl,
  clearSpeechFeedback,
  type InAppBrowserInfo,
  type SpeechState,
} from '@/lib/speech';
import { cn } from '@/lib/utils';

export interface SpeechFeedbackToastProps {
  speechState: SpeechState;
  inAppInfo: InAppBrowserInfo;
  skipOwnerId?: string;
}

export function SpeechFeedbackToast({
  speechState,
  inAppInfo,
  skipOwnerId,
}: SpeechFeedbackToastProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  const errorMessage =
    speechState.errorMessage && speechState.errorOwner !== skipOwnerId
      ? speechState.errorMessage
      : null;
  const hintMessage =
    !errorMessage && speechState.hintMessage && speechState.hintOwner !== skipOwnerId
      ? speechState.hintMessage
      : null;

  const message = errorMessage ?? hintMessage;
  if (!message) {
    return null;
  }

  const isError = Boolean(errorMessage);

  function handleOpenExternalBrowser() {
    const externalUrl = buildExternalBrowserUrl(window.location.href, inAppInfo);
    if (externalUrl) {
      window.location.href = externalUrl;
    }
  }

  async function handleCopyPageUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setCopiedUrl(false);
    }
  }

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className="pointer-events-none fixed inset-x-3 bottom-16 z-60 mx-auto max-w-lg md:bottom-4"
    >
      <div
        className={cn(
          'pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed shadow-lg backdrop-blur-sm',
          isError
            ? 'border-amber-200 bg-amber-50/95 text-amber-950 dark:border-amber-900 dark:bg-amber-950/95 dark:text-amber-200'
            : 'border-neutral-200 bg-white/95 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900/95 dark:text-neutral-200'
        )}
      >
        {isError ? (
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
        ) : (
          <Volume2
            className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500 dark:text-neutral-400"
            aria-hidden="true"
          />
        )}

        <div className="min-w-0 flex-1 space-y-2">
          <p>{message}</p>
          {isError && inAppInfo.isInApp && (
            <div className="flex flex-wrap items-center gap-1.5">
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

        <button
          type="button"
          onClick={clearSpeechFeedback}
          aria-label="안내 닫기"
          className={cn(
            'inline-flex h-7 w-7 shrink-0 touch-manipulation items-center justify-center rounded-md transition-colors',
            isError
              ? 'text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/60'
              : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
          )}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

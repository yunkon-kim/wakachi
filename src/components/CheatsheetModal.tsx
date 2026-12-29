'use client';

import { Hash, Lightbulb, Volume2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TipText } from '@/components/TipText';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CHEATSHEET_TABS, type CheatsheetTabId } from '@/lib/cheatsheet';
import { speakJapanese, type SpeechState, stopSpeech } from '@/lib/speech';
import { cn } from '@/lib/utils';
import { needsFurigana } from '@/lib/wakachi';

export interface CheatsheetModalProps {
  open: boolean;
  showSpacing: boolean;
  showPause: boolean;
  showFurigana: boolean;
  showPronunciation: boolean;
  pronunciationFirst?: boolean;
  speechSupported: boolean;
  activeSpeechKey: string | null;
  speechState: SpeechState;
  onClose: () => void;
}

export function CheatsheetModal({
  open,
  showSpacing,
  showPause,
  showFurigana,
  showPronunciation,
  pronunciationFirst = false,
  speechSupported,
  activeSpeechKey,
  speechState,
  onClose,
}: CheatsheetModalProps) {
  const [activeTabId, setActiveTabId] = useState<CheatsheetTabId>('people');

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        stopSpeech();
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const activeTab = CHEATSHEET_TABS.find((tab) => tab.id === activeTabId) ?? CHEATSHEET_TABS[0];
  const speechError = speechState.errorOwner === 'cheatsheet' ? speechState.errorMessage : null;
  const speechHint = speechState.hintOwner === 'cheatsheet' ? speechState.hintMessage : null;

  function handleClose() {
    stopSpeech();
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="숫자, 가격, 시간, 날짜, 요일 치트시트"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-neutral-200 bg-white p-5 text-neutral-950 shadow-lg dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Hash className="h-5 w-5 text-neutral-700 dark:text-neutral-300" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-semibold leading-tight">숫자 / 가격 / 시간표</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {speechSupported
                  ? '항목을 탭하면 바로 일본어 발음을 들을 수 있습니다.'
                  : '현지에서 자주 헷갈리는 수 세기와 불규칙 발음 모음입니다.'}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={handleClose} aria-label="닫기">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="space-y-4">
          <div
            role="tablist"
            aria-label="치트시트 분류"
            className="grid grid-cols-4 gap-1 rounded-lg border border-neutral-200 bg-neutral-100 p-1 dark:border-neutral-800 dark:bg-neutral-950"
          >
            {CHEATSHEET_TABS.map((tab) => {
              const active = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTabId(tab.id)}
                  className={cn(
                    'min-h-9 touch-manipulation whitespace-nowrap rounded-md px-1 py-1.5 text-xs font-medium transition-colors sm:px-2 sm:text-sm',
                    active
                      ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-800 dark:text-neutral-50'
                      : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100'
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {!speechError && speechHint && (
            <p className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
              {speechHint}
            </p>
          )}
          {speechError && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
              {speechError}
            </p>
          )}

          {activeTab.sections.map((section) => (
            <div key={section.title} className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                {section.title}
              </h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {section.items.map((item) => {
                  const speechKey = `cheat:${item.id}`;
                  const isPlaying = activeSpeechKey === speechKey;
                  const showRuby = showFurigana && needsFurigana({ jp: item.jp, kana: item.kana, koPron: item.koPron });

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (speechSupported) {
                          speakJapanese(speechKey, 'cheatsheet', item.kana, 0.92);
                        }
                      }}
                      className={cn(
                        'flex min-h-16 touch-manipulation flex-col items-start justify-between rounded-lg border px-3 py-2.5 text-left transition-colors',
                        isPlaying
                          ? 'border-brand bg-brand text-brand-foreground'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-950 hover:border-neutral-400 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 dark:hover:border-neutral-600 dark:hover:bg-neutral-800'
                      )}
                    >
                      <div className="flex w-full items-start justify-between gap-1">
                        <span
                          className={cn(
                            'text-xs font-medium',
                            isPlaying
                              ? 'text-brand-foreground/80'
                              : 'text-neutral-500 dark:text-neutral-400'
                          )}
                        >
                          {item.ko}
                        </span>
                        <div className="flex items-center gap-1">
                          {item.note && !isPlaying && (
                            <Badge variant="essential" className="px-1.5 py-0 text-xs">
                              {item.note}
                            </Badge>
                          )}
                          {speechSupported && (
                            <Volume2
                              className={cn(
                                'h-3.5 w-3.5 shrink-0',
                                isPlaying
                                  ? 'text-brand-foreground'
                                  : 'text-neutral-400 dark:text-neutral-500'
                              )}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </div>

                      <div className="mt-1 space-y-0.5">
                        {pronunciationFirst && showPronunciation ? (
                          <>
                            <p className="text-lg font-semibold leading-snug">{item.koPron}</p>
                            <p
                              className={cn(
                                'text-xs font-medium',
                                isPlaying
                                  ? 'text-brand-foreground/80'
                                  : 'text-neutral-500 dark:text-neutral-400'
                              )}
                            >
                              {showRuby ? (
                                <ruby>
                                  {item.jp}
                                  <rt className="text-xs font-normal">{item.kana}</rt>
                                </ruby>
                              ) : (
                                item.jp
                              )}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-lg font-semibold leading-snug">
                              {showRuby ? (
                                <ruby>
                                  {item.jp}
                                  <rt
                                    className={cn(
                                      'text-xs font-normal',
                                      isPlaying
                                        ? 'text-brand-foreground/80'
                                        : 'text-neutral-500 dark:text-neutral-400'
                                    )}
                                  >
                                    {item.kana}
                                  </rt>
                                </ruby>
                              ) : (
                                item.jp
                              )}
                            </p>
                            {showPronunciation && (
                              <p
                                className={cn(
                                  'text-xs font-medium',
                                  isPlaying
                                    ? 'text-brand-foreground/80'
                                    : 'text-neutral-600 dark:text-neutral-300'
                                )}
                              >
                                {item.koPron}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex items-start gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-3 text-xs leading-relaxed text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
            <Lightbulb
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <p>
              <TipText text={activeTab.tip} showSpacing={showSpacing} showPause={showPause} />
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

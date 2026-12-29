'use client';

import {
  Check,
  GraduationCap,
  RotateCcw,
  Square,
  Volume1,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ChunkDisplay } from '@/components/ChunkDisplay';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  buildChoiceOptions,
  type QuizChoiceOption,
  type QuizItem,
  type QuizMode,
  selectQuizQuestions,
} from '@/lib/quiz';
import { speakJapanese, stopSpeech } from '@/lib/speech';
import type { TextScale } from '@/lib/textScale';
import { cn } from '@/lib/utils';
import { getChunkSpeechText } from '@/lib/wakachi';

export interface QuizModalProps {
  open: boolean;
  title: string;
  items: QuizItem[];
  fallbackPool: QuizItem[];
  showSpacing: boolean;
  showFurigana: boolean;
  showPronunciation: boolean;
  pronunciationFirst?: boolean;
  textScale: TextScale;
  speechSupported: boolean;
  activeSpeechKey: string | null;
  speechError: string | null;
  speechHint: string | null;
  onClose: () => void;
}

const MODE_OPTIONS: Array<{ id: QuizMode; title: string; description: string }> = [
  {
    id: 'flashcard',
    title: '말해 보기 (플래시카드)',
    description: '한국어 뜻을 보고 먼저 말해 본 뒤 일본어와 발음을 확인합니다.',
  },
  {
    id: 'choice-listen-to-ko',
    title: '듣고 뜻 맞히기 (리스닝)',
    description: '일본어 글자 없이 음성만 듣고 알맞은 한국어 뜻을 고릅니다.',
  },
  {
    id: 'choice-ko-to-jp',
    title: '4지선다 (뜻 -> 일본어)',
    description: '한국어 뜻을 보고 알맞은 일본어 표현을 고릅니다.',
  },
  {
    id: 'choice-jp-to-ko',
    title: '4지선다 (일본어 -> 뜻)',
    description: '일본어 표현을 보고 알맞은 한국어 뜻을 고릅니다.',
  },
];

export function QuizModal({
  open,
  title,
  items,
  fallbackPool,
  showSpacing,
  showFurigana,
  showPronunciation,
  pronunciationFirst = false,
  textScale,
  speechSupported,
  activeSpeechKey,
  speechError,
  speechHint,
  onClose,
}: QuizModalProps) {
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

  if (!open || items.length === 0) {
    return null;
  }

  return (
    <QuizDialog
      key={`${title}:${items.length}:${open ? 'open' : 'closed'}`}
      title={title}
      items={items}
      fallbackPool={fallbackPool}
      showSpacing={showSpacing}
      showFurigana={showFurigana}
      showPronunciation={showPronunciation}
      pronunciationFirst={pronunciationFirst}
      textScale={textScale}
      speechSupported={speechSupported}
      activeSpeechKey={activeSpeechKey}
      speechError={speechError}
      speechHint={speechHint}
      onClose={onClose}
    />
  );
}

interface QuizDialogProps {
  title: string;
  items: QuizItem[];
  fallbackPool: QuizItem[];
  showSpacing: boolean;
  showFurigana: boolean;
  showPronunciation: boolean;
  pronunciationFirst: boolean;
  textScale: TextScale;
  speechSupported: boolean;
  activeSpeechKey: string | null;
  speechError: string | null;
  speechHint: string | null;
  onClose: () => void;
}

type QuizPhase = 'setup' | 'active' | 'summary';

function QuizDialog({
  title,
  items,
  fallbackPool,
  showSpacing,
  showFurigana,
  showPronunciation,
  pronunciationFirst,
  textScale,
  speechSupported,
  activeSpeechKey,
  speechError,
  speechHint,
  onClose,
}: QuizDialogProps) {
  const [phase, setPhase] = useState<QuizPhase>('setup');
  const [quizMode, setQuizMode] = useState<QuizMode>('flashcard');
  const [autoPlayAudio, setAutoPlayAudio] = useState(true);
  const [limit, setLimit] = useState<number | 'all'>(items.length > 10 ? 10 : 'all');

  const [questions, setQuestions] = useState<QuizItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [optionsByQuestion, setOptionsByQuestion] = useState<QuizChoiceOption[][]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedItems, setMissedItems] = useState<QuizItem[]>([]);

  const currentItem = questions[currentIndex] ?? null;
  const currentOptions = optionsByQuestion[currentIndex] ?? [];

  function handleClose() {
    stopSpeech();
    onClose();
  }

  function startSession(sourceItems: QuizItem[], sessionMode: QuizMode, sessionLimit: number | 'all') {
    stopSpeech();
    const selected = selectQuizQuestions(sourceItems, sessionLimit);
    const nextOptions =
      sessionMode === 'flashcard'
        ? []
        : selected.map((question) =>
            buildChoiceOptions(
              question,
              items,
              fallbackPool,
              sessionMode === 'choice-ko-to-jp' ? 'ko-to-jp' : 'jp-to-ko',
              4
            )
          );

    setQuizMode(sessionMode);
    setQuestions(selected);
    setOptionsByQuestion(nextOptions);
    setCurrentIndex(0);
    setRevealed(false);
    setSelectedChoiceId(null);
    setCorrectCount(0);
    setMissedItems([]);
    setPhase('active');

    if (
      sessionMode === 'choice-listen-to-ko' &&
      speechSupported &&
      autoPlayAudio &&
      selected[0]
    ) {
      speakJapanese(
        `quiz:${selected[0].id}:normal`,
        'quiz',
        selected[0].jpSpeech,
        1.0,
        { forceRestart: true }
      );
    }
  }

  function handleRevealFlashcard() {
    setRevealed(true);
    if (speechSupported && autoPlayAudio && currentItem) {
      speakJapanese(
        `quiz:${currentItem.id}:normal`,
        'quiz',
        currentItem.jpSpeech,
        0.95,
        { forceRestart: true }
      );
    }
  }

  function advanceAfterAnswer(isCorrect: boolean, item: QuizItem) {
    stopSpeech();
    if (isCorrect) {
      setCorrectCount((prev) => prev + 1);
    } else {
      setMissedItems((prev) => [...prev, item]);
    }

    if (currentIndex + 1 >= questions.length) {
      setPhase('summary');
      return;
    }

    setCurrentIndex((prev) => prev + 1);
    setRevealed(false);
    setSelectedChoiceId(null);
  }

  function handleSelectChoice(option: QuizChoiceOption) {
    if (selectedChoiceId !== null || !currentItem) {
      return;
    }
    setSelectedChoiceId(option.id);
    if (option.isCorrect) {
      setCorrectCount((prev) => prev + 1);
    } else {
      setMissedItems((prev) => [...prev, currentItem]);
    }
  }

  function handleNextFromChoice() {
    stopSpeech();
    if (currentIndex + 1 >= questions.length) {
      setPhase('summary');
      return;
    }
    const nextIndex = currentIndex + 1;
    const nextItem = questions[nextIndex];
    setCurrentIndex(nextIndex);
    setSelectedChoiceId(null);

    if (quizMode === 'choice-listen-to-ko' && speechSupported && autoPlayAudio && nextItem) {
      speakJapanese(
        `quiz:${nextItem.id}:normal`,
        'quiz',
        nextItem.jpSpeech,
        1.0,
        { forceRestart: true }
      );
    }
  }

  const progressPercent =
    questions.length > 0 ? Math.round(((currentIndex + 1) / questions.length) * 100) : 0;
  const scorePercent =
    questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} 시험`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-neutral-200 bg-white p-5 text-neutral-950 shadow-lg dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-neutral-700 dark:text-neutral-300" aria-hidden="true" />
            <h2 className="text-lg font-semibold">
              {phase === 'active' ? `${currentIndex + 1} / ${questions.length}` : title}
            </h2>
          </div>
          <Button variant="ghost" size="icon" onClick={handleClose} aria-label="닫기">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {phase === 'setup' && (
          <div className="space-y-5">
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              총 <strong className="font-semibold text-neutral-950 dark:text-neutral-50">{items.length}개</strong> 표현으로 가볍게 복습합니다.
            </p>

            <div className="space-y-2">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">시험 방식</p>
              <div className="space-y-2">
                {MODE_OPTIONS.map((option) => {
                  const active = quizMode === option.id;
                  const disabled = option.id === 'choice-listen-to-ko' && !speechSupported;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => setQuizMode(option.id)}
                      className={cn(
                        'w-full rounded-lg border px-3.5 py-3 text-left transition-colors disabled:opacity-50',
                        active
                          ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                          : 'border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-100 dark:hover:bg-neutral-800'
                      )}
                    >
                      <p className="text-sm font-semibold">{option.title}</p>
                      <p
                        className={cn(
                          'mt-0.5 text-xs',
                          active
                            ? 'text-neutral-200 dark:text-neutral-700'
                            : 'text-neutral-500 dark:text-neutral-400'
                        )}
                      >
                        {option.description}
                        {disabled && ' (이 브라우저에서는 음성 재생을 지원하지 않습니다.)'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {speechSupported && (quizMode === 'flashcard' || quizMode === 'choice-listen-to-ko') && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  {quizMode === 'flashcard'
                    ? '정답 확인 시 음성 자동 재생'
                    : '문제 표시 시 음성 자동 재생'}
                </p>
                <button
                  type="button"
                  aria-pressed={autoPlayAudio}
                  onClick={() => setAutoPlayAudio((prev) => !prev)}
                  className={cn(
                    'min-h-8 shrink-0 touch-manipulation rounded-full px-3 py-1 text-xs font-medium transition-colors',
                    autoPlayAudio
                      ? 'bg-brand text-brand-foreground'
                      : 'border border-neutral-300 bg-white text-neutral-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300'
                  )}
                >
                  {autoPlayAudio ? '켜짐' : '꺼짐'}
                </button>
              </div>
            )}

            {items.length > 5 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">문제 수</p>
                <div className="flex flex-wrap gap-2">
                  {[5, 10]
                    .filter((count) => count < items.length)
                    .map((count) => (
                      <button
                        key={count}
                        type="button"
                        aria-pressed={limit === count}
                        onClick={() => setLimit(count)}
                        className={cn(
                          'min-h-9 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                          limit === count
                            ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                            : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800'
                        )}
                      >
                        {count}문제
                      </button>
                    ))}
                  <button
                    type="button"
                    aria-pressed={limit === 'all'}
                    onClick={() => setLimit('all')}
                    className={cn(
                      'min-h-9 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                      limit === 'all'
                        ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                        : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800'
                    )}
                  >
                    전체 ({items.length}문제)
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
              <Button variant="ghost" onClick={handleClose}>
                닫기
              </Button>
              <Button onClick={() => startSession(items, quizMode, limit)}>시험 시작</Button>
            </div>
          </div>
        )}

        {phase === 'active' && currentItem && (
          <div className="space-y-5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
              <div
                className="h-full rounded-full bg-brand transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="space-y-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">{currentItem.label}</Badge>
                  {speechSupported &&
                    (quizMode === 'flashcard' || quizMode === 'choice-listen-to-ko') && (
                      <button
                        type="button"
                        aria-pressed={autoPlayAudio}
                        onClick={() => setAutoPlayAudio((prev) => !prev)}
                        className={cn(
                          'min-h-7 touch-manipulation rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
                          autoPlayAudio
                            ? 'border-brand-border bg-brand-soft text-brand'
                            : 'border-neutral-200 bg-white text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400'
                        )}
                      >
                        자동 듣기 {autoPlayAudio ? 'ON' : 'OFF'}
                      </button>
                    )}
                </div>
                {speechSupported &&
                  quizMode !== 'choice-listen-to-ko' &&
                  (quizMode === 'choice-jp-to-ko' || revealed || selectedChoiceId !== null) && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant={activeSpeechKey === `quiz:${currentItem.id}:normal` ? 'default' : 'outline'}
                        size="sm"
                        onClick={() =>
                          speakJapanese(
                            `quiz:${currentItem.id}:normal`,
                            'quiz',
                            currentItem.jpSpeech,
                            1.0
                          )
                        }
                      >
                        {activeSpeechKey === `quiz:${currentItem.id}:normal` ? (
                          <>
                            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            중지
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-4 w-4" aria-hidden="true" />
                            듣기
                          </>
                        )}
                      </Button>
                      <Button
                        variant={activeSpeechKey === `quiz:${currentItem.id}:slow` ? 'default' : 'outline'}
                        size="sm"
                        onClick={() =>
                          speakJapanese(
                            `quiz:${currentItem.id}:slow`,
                            'quiz',
                            currentItem.jpSpeech,
                            0.72
                          )
                        }
                      >
                        {activeSpeechKey === `quiz:${currentItem.id}:slow` ? (
                          <>
                            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            중지
                          </>
                        ) : (
                          <>
                            <Volume1 className="h-4 w-4" aria-hidden="true" />
                            천천히
                          </>
                        )}
                      </Button>
                    </div>
                  )}
              </div>

              {quizMode === 'choice-listen-to-ko' ? (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
                    음성을 듣고 알맞은 한국어 뜻을 고르세요.
                  </p>
                  {speechSupported && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="lg"
                        onClick={() =>
                          speakJapanese(
                            `quiz:${currentItem.id}:normal`,
                            'quiz',
                            currentItem.jpSpeech,
                            1.0
                          )
                        }
                      >
                        {activeSpeechKey === `quiz:${currentItem.id}:normal` ? (
                          <>
                            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                            중지
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-4 w-4" aria-hidden="true" />
                            다시 듣기
                          </>
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        size="lg"
                        onClick={() =>
                          speakJapanese(
                            `quiz:${currentItem.id}:slow`,
                            'quiz',
                            currentItem.jpSpeech,
                            0.72
                          )
                        }
                      >
                        {activeSpeechKey === `quiz:${currentItem.id}:slow` ? (
                          <>
                            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                            중지
                          </>
                        ) : (
                          <>
                            <Volume1 className="h-4 w-4" aria-hidden="true" />
                            천천히 듣기
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                  {selectedChoiceId !== null && (
                    <div className="border-t border-neutral-200 pt-4 dark:border-neutral-800">
                      <ChunkDisplay
                        chunks={currentItem.chunks}
                        showSpacing={showSpacing}
                        showPause
                        showFurigana={showFurigana}
                        showPronunciation={showPronunciation}
                        showGloss={false}
                        pronunciationFirst={pronunciationFirst}
                        textScale={textScale}
                        activeChunkIndex={
                          activeSpeechKey?.startsWith(`quiz:${currentItem.id}:chunk:`)
                            ? Number.parseInt(
                                activeSpeechKey.slice(`quiz:${currentItem.id}:chunk:`.length),
                                10
                              )
                            : null
                        }
                        onChunkSpeak={
                          speechSupported
                            ? (chunk, idx) =>
                                speakJapanese(
                                  `quiz:${currentItem.id}:chunk:${idx}`,
                                  'quiz',
                                  getChunkSpeechText(chunk),
                                  0.92
                                )
                            : undefined
                        }
                      />
                    </div>
                  )}
                </div>
              ) : quizMode === 'choice-jp-to-ko' ? (
                <ChunkDisplay
                  chunks={currentItem.chunks}
                  showSpacing={showSpacing}
                  showPause={false}
                  showFurigana={showFurigana}
                  showPronunciation={false}
                  showGloss={false}
                  textScale={textScale}
                  activeChunkIndex={
                    activeSpeechKey?.startsWith(`quiz:${currentItem.id}:chunk:`)
                      ? Number.parseInt(
                          activeSpeechKey.slice(`quiz:${currentItem.id}:chunk:`.length),
                          10
                        )
                      : null
                  }
                  onChunkSpeak={
                    speechSupported
                      ? (chunk, idx) =>
                          speakJapanese(
                            `quiz:${currentItem.id}:chunk:${idx}`,
                            'quiz',
                            getChunkSpeechText(chunk),
                            0.92
                          )
                      : undefined
                  }
                />
              ) : (
                <p className="text-xl font-semibold text-neutral-950 dark:text-neutral-50 sm:text-2xl">
                  {currentItem.ko}
                </p>
              )}

              {quizMode === 'flashcard' && revealed && (
                <div className="border-t border-neutral-200 pt-4 dark:border-neutral-800">
                  <ChunkDisplay
                    chunks={currentItem.chunks}
                    showSpacing={showSpacing}
                    showPause
                    showFurigana={showFurigana}
                    showPronunciation={showPronunciation}
                    showGloss={false}
                    pronunciationFirst={pronunciationFirst}
                    textScale={textScale}
                    activeChunkIndex={
                      activeSpeechKey?.startsWith(`quiz:${currentItem.id}:chunk:`)
                        ? Number.parseInt(
                            activeSpeechKey.slice(`quiz:${currentItem.id}:chunk:`.length),
                            10
                          )
                        : null
                    }
                    onChunkSpeak={
                      speechSupported
                        ? (chunk, idx) =>
                            speakJapanese(
                              `quiz:${currentItem.id}:chunk:${idx}`,
                              'quiz',
                              getChunkSpeechText(chunk),
                              0.92
                            )
                        : undefined
                    }
                  />
                </div>
              )}

              {!speechError && speechHint && (
                <p className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
                  {speechHint}
                </p>
              )}
              {speechError && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                  {speechError}
                </p>
              )}
            </div>

            {quizMode === 'flashcard' ? (
              revealed ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    variant="outline"
                    className="min-h-12"
                    onClick={() => advanceAfterAnswer(false, currentItem)}
                  >
                    다시 보기
                  </Button>
                  <Button
                    className="min-h-12"
                    onClick={() => advanceAfterAnswer(true, currentItem)}
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    알아요
                  </Button>
                </div>
              ) : (
                <Button className="min-h-12 w-full" onClick={handleRevealFlashcard}>
                  정답 확인하기
                </Button>
              )
            ) : (
              <div className="space-y-3">
                <div className="space-y-2">
                  {currentOptions.map((option) => {
                    const isSelected = selectedChoiceId === option.id;
                    const answered = selectedChoiceId !== null;
                    const swapOptionHierarchy =
                      quizMode === 'choice-ko-to-jp' &&
                      pronunciationFirst &&
                      showPronunciation &&
                      Boolean(option.secondaryText);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={answered}
                        onClick={() => handleSelectChoice(option)}
                        className={cn(
                          'min-h-12 w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors',
                          answered && option.isCorrect
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : answered && isSelected && !option.isCorrect
                              ? 'border-red-400 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200'
                              : 'border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50 disabled:opacity-70 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-100 dark:hover:bg-neutral-800'
                        )}
                      >
                        {swapOptionHierarchy ? (
                          <>
                            <p className="text-sm font-semibold">{option.secondaryText}</p>
                            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                              {option.primaryText}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-sm font-semibold">{option.primaryText}</p>
                            {option.secondaryText && showPronunciation && (
                              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                                {option.secondaryText}
                              </p>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedChoiceId !== null && (
                  <div className="flex justify-end">
                    <Button onClick={handleNextFromChoice}>
                      {currentIndex + 1 >= questions.length ? '결과 보기' : '다음 문제'}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {phase === 'summary' && (
          <div className="space-y-5">
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5 text-center dark:border-neutral-800 dark:bg-neutral-950">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">시험 결과</p>
              <p className="mt-1 text-3xl font-bold text-neutral-950 dark:text-neutral-50">
                {correctCount} / {questions.length}
              </p>
              <p className="mt-1 text-sm font-medium text-neutral-600 dark:text-neutral-300">
                정답률 {scorePercent}%
              </p>
            </div>

            {missedItems.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  다시 보면 좋은 표현 ({missedItems.length}개)
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {missedItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <div className="space-y-0.5">
                        {pronunciationFirst && item.koPron ? (
                          <>
                            <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                              {item.koPron}
                            </p>
                            <p className="text-xs text-neutral-600 dark:text-neutral-400">
                              {item.jpSpaced}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                              {item.jpSpaced}
                            </p>
                            {item.koPron && (
                              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                                {item.koPron}
                              </p>
                            )}
                          </>
                        )}
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">{item.ko}</p>
                      </div>
                      {speechSupported && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`${item.ko} 듣기`}
                          onClick={() =>
                            speakJapanese(`quiz-review:${item.id}`, 'quiz', item.jpSpeech, 0.92)
                          }
                        >
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
              <Button variant="ghost" onClick={() => setPhase('setup')}>
                설정으로
              </Button>
              <Button variant="outline" onClick={() => startSession(items, quizMode, limit)}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                전체 다시 풀기
              </Button>
              {missedItems.length > 0 && (
                <Button onClick={() => startSession(missedItems, quizMode, 'all')}>
                  틀린 {missedItems.length}개만 다시 풀기
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

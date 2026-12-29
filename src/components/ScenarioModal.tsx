'use client';

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  GraduationCap,
  RotateCcw,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { PhraseCard } from '@/components/PhraseCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { phraseToQuizItem, type QuizItem } from '@/lib/quiz';
import {
  filterScenariosByTrip,
  resolveScenarioSteps,
  SCENARIO_COURSES,
  type ScenarioCourse,
} from '@/lib/scenarios';
import { type InAppBrowserInfo, type SpeechState, stopSpeech } from '@/lib/speech';
import type { TextScale } from '@/lib/textScale';
import type { CategoryId, PhraseWithCategory, TripFilter } from '@/types/phrase';

export interface ScenarioModalProps {
  open: boolean;
  tripFilter: TripFilter;
  phrases: PhraseWithCategory[];
  categoryLabelMap: Map<CategoryId, string>;
  showSpacing: boolean;
  showPause: boolean;
  showFurigana: boolean;
  showPronunciation: boolean;
  showGloss: boolean;
  pronunciationFirst?: boolean;
  textScale: TextScale;
  bookmarkSet: Set<string>;
  speechSupported: boolean;
  activeSpeechKey: string | null;
  speechState: SpeechState;
  inAppInfo: InAppBrowserInfo;
  onToggleBookmark: (phraseId: string) => void;
  onShowBigText: (phrase: PhraseWithCategory, swapIndex: number | null) => void;
  onStartQuiz: (title: string, items: QuizItem[]) => void;
  onClose: () => void;
}

export function ScenarioModal(props: ScenarioModalProps) {
  useEffect(() => {
    if (!props.open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        stopSpeech();
        props.onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [props]);

  if (!props.open) {
    return null;
  }

  return <ScenarioDialog key={`${props.open ? 'open' : 'closed'}:${props.tripFilter}`} {...props} />;
}

function ScenarioDialog({
  tripFilter,
  phrases,
  categoryLabelMap,
  showSpacing,
  showPause,
  showFurigana,
  showPronunciation,
  showGloss,
  pronunciationFirst = false,
  textScale,
  bookmarkSet,
  speechSupported,
  activeSpeechKey,
  speechState,
  inAppInfo,
  onToggleBookmark,
  onShowBigText,
  onStartQuiz,
  onClose,
}: ScenarioModalProps) {
  const [selectedCourse, setSelectedCourse] = useState<ScenarioCourse | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [completed, setCompleted] = useState(false);

  const courses = filterScenariosByTrip(SCENARIO_COURSES, tripFilter);
  const resolvedSteps = selectedCourse ? resolveScenarioSteps(selectedCourse, phrases) : [];
  const currentStep = resolvedSteps[stepIndex] ?? null;

  function handleClose() {
    stopSpeech();
    onClose();
  }

  function handleSelectCourse(course: ScenarioCourse) {
    stopSpeech();
    setSelectedCourse(course);
    setStepIndex(0);
    setCompleted(false);
  }

  function handleBackToList() {
    stopSpeech();
    setSelectedCourse(null);
    setStepIndex(0);
    setCompleted(false);
  }

  function handlePrevStep() {
    stopSpeech();
    setStepIndex((prev) => Math.max(0, prev - 1));
  }

  function handleNextStep() {
    stopSpeech();
    if (stepIndex + 1 >= resolvedSteps.length) {
      setCompleted(true);
      return;
    }
    setStepIndex((prev) => prev + 1);
  }

  function handleQuizFromCourse() {
    if (!selectedCourse || resolvedSteps.length === 0) return;
    const quizItems = resolvedSteps.map((step) =>
      phraseToQuizItem(
        step.phrase,
        categoryLabelMap.get(step.phrase.category) ?? step.phrase.category
      )
    );
    const title = selectedCourse.title;
    stopSpeech();
    onClose();
    onStartQuiz(title, quizItems);
  }

  const progressPercent =
    resolvedSteps.length > 0 ? Math.round(((stepIndex + 1) / resolvedSteps.length) * 100) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="상황별 미니 코스"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-neutral-200 bg-white p-5 text-neutral-950 shadow-lg dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {selectedCourse ? (
              <Button variant="ghost" size="sm" onClick={handleBackToList}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                코스 목록
              </Button>
            ) : (
              <>
                <Compass className="h-5 w-5 shrink-0 text-neutral-700 dark:text-neutral-300" aria-hidden="true" />
                <h2 className="truncate text-lg font-semibold">상황별 미니 코스</h2>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {selectedCourse && !completed && (
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                {stepIndex + 1} / {resolvedSteps.length}
              </span>
            )}
            <Button variant="ghost" size="icon" onClick={handleClose} aria-label="닫기">
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {!selectedCourse && (
          <div className="space-y-3">
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              실제 장면 순서대로 이어서 말하고 들으며 1분 만에 핵심 흐름을 익혀 보세요.
            </p>
            <div className="space-y-2">
              {courses.map((course) => {
                const isBusinessOnly =
                  course.tripTypes.includes('business') && !course.tripTypes.includes('casual');
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => handleSelectCourse(course)}
                    className="flex w-full items-start justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 text-left transition-colors hover:border-neutral-400 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-neutral-600 dark:hover:bg-neutral-800"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                          {course.title}
                        </span>
                        {isBusinessOnly && <Badge variant="business">출장</Badge>}
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400">
                        {course.subtitle}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      {course.steps.length}단계
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {selectedCourse && !completed && currentStep && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
                  {selectedCourse.title}
                </h3>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                <div
                  className="h-full rounded-full bg-neutral-900 transition-all dark:bg-neutral-100"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
                상황 {stepIndex + 1}: {currentStep.cue}
              </p>
            </div>

            <PhraseCard
              key={currentStep.phrase.id}
              phrase={currentStep.phrase}
              categoryLabel={categoryLabelMap.get(currentStep.phrase.category) ?? currentStep.phrase.category}
              showSpacing={showSpacing}
              showPause={showPause}
              showFurigana={showFurigana}
              showPronunciation={showPronunciation}
              showGloss={showGloss}
              pronunciationFirst={pronunciationFirst}
              textScale={textScale}
              isBookmarked={bookmarkSet.has(currentStep.phrase.id)}
              speechSupported={speechSupported}
              activeSpeechKey={activeSpeechKey}
              speechError={
                speechState.errorOwner === currentStep.phrase.id ? speechState.errorMessage : null
              }
              speechHint={
                speechState.hintOwner === currentStep.phrase.id ? speechState.hintMessage : null
              }
              inAppInfo={inAppInfo}
              onToggleBookmark={onToggleBookmark}
              onShowBigText={onShowBigText}
            />

            <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
              <Button variant="outline" onClick={handlePrevStep} disabled={stepIndex === 0}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                이전
              </Button>
              <Button onClick={handleNextStep}>
                {stepIndex + 1 >= resolvedSteps.length ? '완료' : '다음 단계'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}

        {selectedCourse && completed && (
          <div className="space-y-5 py-4 text-center">
            <CheckCircle2
              className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">
                &ldquo;{selectedCourse.title}&rdquo; 코스를 마쳤습니다.
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                방금 연습한 {resolvedSteps.length}개 표현으로 바로 시험을 보고 기억을 점검해 보세요.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button onClick={handleQuizFromCourse}>
                <GraduationCap className="h-4 w-4" aria-hidden="true" />이 코스로 시험 보기
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setStepIndex(0);
                  setCompleted(false);
                }}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                다시 연습하기
              </Button>
              <Button variant="ghost" onClick={handleBackToList}>
                다른 코스 보기
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  GraduationCap,
  Headphones,
  Maximize2,
  Pencil,
  Plus,
  Rabbit,
  SlidersHorizontal,
  Square,
  Trash2,
  Turtle,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { type ChangeEvent, type ReactNode, useRef, useState, useSyncExternalStore } from 'react';
import { ChunkDisplay } from '@/components/ChunkDisplay';
import { PhraseCard } from '@/components/PhraseCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { type AudioLoopItem } from '@/lib/audioLoop';
import {
  buildChunksFromCustomEntry,
  buildNotebookBackup,
  type CustomEntry,
  customEntryToPhrase,
} from '@/lib/customEntries';
import {
  evaluateBackupReminder,
  readBackupMetaSnapshot,
  recordBackupExport,
  subscribeBackupMeta,
} from '@/lib/notebookSafety';
import { customEntryToQuizItem, phraseToQuizItem, type QuizItem } from '@/lib/quiz';
import {
  buildExternalBrowserUrl,
  speakJapanese,
  type InAppBrowserInfo,
  type SpeechState,
} from '@/lib/speech';
import type { TextScale } from '@/lib/textScale';
import { cn } from '@/lib/utils';
import {
  getChunkSpeechText,
  joinKoreanPronunciation,
  joinPlainJapanese,
  joinSpacedJapanese,
  joinSpeechJapanese,
} from '@/lib/wakachi';
import type { CategoryId, PhraseWithCategory } from '@/types/phrase';

type SavedSourceFilter = 'all' | 'custom' | 'bookmarks';

export interface SavedNotebookViewProps {
  tripFilterControl: ReactNode;
  customEntries: CustomEntry[];
  allBookmarkedPhrases: PhraseWithCategory[];
  scopedBookmarkedPhrases: PhraseWithCategory[];
  bookmarkIds: string[];
  categoryLabelMap: Map<CategoryId, string>;
  showSpacing: boolean;
  showPause: boolean;
  showFurigana: boolean;
  showPronunciation: boolean;
  showGloss: boolean;
  pronunciationFirst?: boolean;
  textScale: TextScale;
  speechSupported: boolean;
  activeSpeechKey: string | null;
  speechState: SpeechState;
  inAppInfo: InAppBrowserInfo;
  optionsOpen: boolean;
  onToggleOptions: () => void;
  displayOptionsPanel: ReactNode;
  onToggleBookmark: (phraseId: string) => void;
  onClearBookmarks: () => void;
  onShowBigText: (phrase: PhraseWithCategory, swapIndex: number | null) => void;
  onStartQuiz: (title: string, items: QuizItem[]) => void;
  onStartAudioLoop?: (title: string, items: AudioLoopItem[]) => void;
  onOpenAddEntry: () => void;
  onEditEntry: (entry: CustomEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onImportBackupText: (raw: string) => { ok: boolean; message: string };
  onResetTripFilter: () => void;
  onGoToStudy: () => void;
}

export function SavedNotebookView({
  tripFilterControl,
  customEntries,
  allBookmarkedPhrases,
  scopedBookmarkedPhrases,
  bookmarkIds,
  categoryLabelMap,
  showSpacing,
  showPause,
  showFurigana,
  showPronunciation,
  showGloss,
  pronunciationFirst = false,
  textScale,
  speechSupported,
  activeSpeechKey,
  speechState,
  inAppInfo,
  optionsOpen,
  onToggleOptions,
  displayOptionsPanel,
  onToggleBookmark,
  onClearBookmarks,
  onShowBigText,
  onStartQuiz,
  onStartAudioLoop,
  onOpenAddEntry,
  onEditEntry,
  onDeleteEntry,
  onImportBackupText,
  onResetTripFilter,
  onGoToStudy,
}: SavedNotebookViewProps) {
  const [sourceFilter, setSourceFilter] = useState<SavedSourceFilter>('all');
  const [confirmClearBookmarks, setConfirmClearBookmarks] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupMeta = useSyncExternalStore(
    subscribeBackupMeta,
    readBackupMetaSnapshot,
    () => null
  );
  const backupStatus = evaluateBackupReminder(customEntries, bookmarkIds, backupMeta);

  const visibleCustomEntries = sourceFilter === 'bookmarks' ? [] : customEntries;
  const visibleBookmarks = sourceFilter === 'custom' ? [] : scopedBookmarkedPhrases;
  const totalAll = customEntries.length + scopedBookmarkedPhrases.length;
  const totalVisible = visibleCustomEntries.length + visibleBookmarks.length;

  function buildVisibleQuizItems(): QuizItem[] {
    return [
      ...visibleCustomEntries.map((entry) => customEntryToQuizItem(entry)),
      ...visibleBookmarks.map((phrase) =>
        phraseToQuizItem(phrase, categoryLabelMap.get(phrase.category) ?? phrase.category)
      ),
    ];
  }

  function buildVisibleAudioLoopItems(): AudioLoopItem[] {
    return [
      ...visibleCustomEntries.map((entry) => {
        const chunks = buildChunksFromCustomEntry(entry);
        return {
          id: entry.id,
          ko: entry.ko,
          jpSpaced: joinSpacedJapanese(chunks),
          jpSpeech: joinSpeechJapanese(chunks),
          koPron: joinKoreanPronunciation(chunks),
        };
      }),
      ...visibleBookmarks.map((phrase) => ({
        id: phrase.id,
        ko: phrase.ko,
        jpSpaced: joinSpacedJapanese(phrase.chunks),
        jpSpeech: joinSpeechJapanese(phrase.chunks),
        koPron: joinKoreanPronunciation(phrase.chunks),
      })),
    ];
  }

  function handleExportBackup() {
    const payload = buildNotebookBackup(bookmarkIds, customEntries);
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], {
      type: 'application/octet-stream',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wakachi-notebook-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Delay revocation so mobile browsers (especially iOS Safari) finish saving from prompts.
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 10_000);
    recordBackupExport(customEntries, bookmarkIds);
    setStatusMessage({
      kind: 'ok',
      text: `백업 파일을 저장했습니다 (직접 추가 ${customEntries.length}개, 북마크 ${bookmarkIds.length}개).`,
    });
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = onImportBackupText(text);
      setStatusMessage({ kind: result.ok ? 'ok' : 'error', text: result.message });
    } catch {
      setStatusMessage({ kind: 'error', text: '파일을 읽지 못했습니다.' });
    }
  }

  const quizTitle =
    sourceFilter === 'custom'
      ? '직접 추가한 표현'
      : sourceFilter === 'bookmarks'
        ? '북마크한 표현'
        : '내 표현';

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={sourceFilter === 'all'}
            onClick={() => setSourceFilter('all')}
            className={cn(
              'min-h-9 touch-manipulation rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
              sourceFilter === 'all'
                ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
            )}
          >
            전체 ({totalAll})
          </button>
          <button
            type="button"
            aria-pressed={sourceFilter === 'custom'}
            onClick={() => setSourceFilter('custom')}
            className={cn(
              'min-h-9 touch-manipulation rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
              sourceFilter === 'custom'
                ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
            )}
          >
            직접 추가 ({customEntries.length})
          </button>
          <button
            type="button"
            aria-pressed={sourceFilter === 'bookmarks'}
            onClick={() => setSourceFilter('bookmarks')}
            className={cn(
              'min-h-9 touch-manipulation rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
              sourceFilter === 'bookmarks'
                ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
            )}
          >
            북마크 ({scopedBookmarkedPhrases.length})
          </button>
          {sourceFilter !== 'custom' && tripFilterControl}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" onClick={onOpenAddEntry}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            직접 추가
          </Button>
          {totalVisible > 0 && (
            <>
              {speechSupported && onStartAudioLoop && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onStartAudioLoop(quizTitle, buildVisibleAudioLoopItems())}
                >
                  <Headphones className="h-4 w-4" aria-hidden="true" />
                  연속 듣기
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => onStartQuiz(quizTitle, buildVisibleQuizItems())}
              >
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
                시험 보기
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleExportBackup}
            disabled={customEntries.length === 0 && bookmarkIds.length === 0}
            title={backupStatus.needsBackup ? '백업하지 않은 새 표현이 있습니다' : undefined}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            백업
            {backupStatus.needsBackup && (
              <span
                aria-label="백업 권장"
                className="h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400"
              />
            )}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            복원
          </Button>
          <button
            type="button"
            aria-expanded={optionsOpen}
            onClick={onToggleOptions}
            className={cn(
              'inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
              optionsOpen
                ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>보기 설정</span>
            {optionsOpen ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {displayOptionsPanel}

      {statusMessage && (
        <div
          role="status"
          className={cn(
            'flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs',
            statusMessage.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
              : 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200'
          )}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            aria-label="알림 닫기"
            onClick={() => setStatusMessage(null)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {customEntries.length > 0 && (
        <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
          내가 추가한 표현은 지금 쓰는 앱(브라우저)에만 보관됩니다. 가끔 &apos;백업&apos;을 눌러 두면 폰을 바꾸거나 기록이 지워져도 안전합니다.
        </p>
      )}

      {sourceFilter !== 'custom' && scopedBookmarkedPhrases.length > 0 && (
        <div className="flex items-center justify-end gap-1.5">
          {confirmClearBookmarks ? (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">북마크를 모두 비울까요?</span>
              <Button
                variant="outline"
                size="sm"
                className="text-red-700 hover:bg-red-50 hover:text-red-800 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                onClick={() => {
                  onClearBookmarks();
                  setConfirmClearBookmarks(false);
                }}
              >
                확인
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmClearBookmarks(false)}>
                취소
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirmClearBookmarks(true)}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              북마크 비우기
            </Button>
          )}
        </div>
      )}

      {totalVisible > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleCustomEntries.map((entry) => (
            <CustomEntryCard
              key={entry.id}
              entry={entry}
              showSpacing={showSpacing}
              showPause={showPause}
              showFurigana={showFurigana}
              showPronunciation={showPronunciation}
              pronunciationFirst={pronunciationFirst}
              textScale={textScale}
              speechSupported={speechSupported}
              activeSpeechKey={activeSpeechKey}
              speechError={speechState.errorOwner === entry.id ? speechState.errorMessage : null}
              speechHint={speechState.hintOwner === entry.id ? speechState.hintMessage : null}
              inAppInfo={inAppInfo}
              onEdit={() => onEditEntry(entry)}
              onDelete={() => onDeleteEntry(entry.id)}
              onShowBigText={() => onShowBigText(customEntryToPhrase(entry), null)}
            />
          ))}

          {visibleBookmarks.map((phrase) => (
            <PhraseCard
              key={phrase.id}
              phrase={phrase}
              categoryLabel={categoryLabelMap.get(phrase.category) ?? phrase.category}
              showSpacing={showSpacing}
              showPause={showPause}
              showFurigana={showFurigana}
              showPronunciation={showPronunciation}
              showGloss={showGloss}
              pronunciationFirst={pronunciationFirst}
              isBookmarked
              textScale={textScale}
              speechSupported={speechSupported}
              activeSpeechKey={activeSpeechKey}
              speechError={speechState.errorOwner === phrase.id ? speechState.errorMessage : null}
              speechHint={speechState.hintOwner === phrase.id ? speechState.hintMessage : null}
              inAppInfo={inAppInfo}
              onToggleBookmark={onToggleBookmark}
              onShowBigText={onShowBigText}
            />
          ))}
        </div>
      ) : sourceFilter === 'bookmarks' && allBookmarkedPhrases.length > 0 ? (
        <div className="space-y-3 rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center dark:border-neutral-700 dark:bg-neutral-900">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            현재 여행 유형에는 북마크한 표현이 없습니다.
          </p>
          <Button variant="outline" size="sm" onClick={onResetTripFilter}>
            전체 여행 모드에서 북마크 {allBookmarkedPhrases.length}개 보기
          </Button>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center dark:border-neutral-700 dark:bg-neutral-900">
          <Bookmark className="mx-auto h-6 w-6 text-neutral-400 dark:text-neutral-500" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
              {sourceFilter === 'custom'
                ? '아직 직접 추가한 표현이 없습니다.'
                : '아직 모아 둔 표현이 없습니다.'}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              직접 표현이나 단어를 적거나 학습 모드에서 북마크해 나만의 표현집을 만들어 보세요.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button size="sm" onClick={onOpenAddEntry}>
              <Plus className="h-4 w-4" aria-hidden="true" />첫 표현 직접 추가하기
            </Button>
            <Button variant="outline" size="sm" onClick={onGoToStudy}>
              학습 모드에서 북마크하기
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export interface CustomEntryCardProps {
  entry: CustomEntry;
  showSpacing: boolean;
  showPause?: boolean;
  showFurigana?: boolean;
  showPronunciation: boolean;
  pronunciationFirst?: boolean;
  textScale: TextScale;
  speechSupported: boolean;
  activeSpeechKey: string | null;
  speechError: string | null;
  speechHint: string | null;
  inAppInfo?: InAppBrowserInfo;
  onEdit: () => void;
  onDelete: () => void;
  onShowBigText: () => void;
}

export function CustomEntryCard({
  entry,
  showSpacing,
  showPause = true,
  showFurigana = true,
  showPronunciation,
  pronunciationFirst = false,
  textScale,
  speechSupported,
  activeSpeechKey,
  speechError,
  speechHint,
  inAppInfo,
  onEdit,
  onDelete,
  onShowBigText,
}: CustomEntryCardProps) {
  const [copied, setCopied] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const chunks = buildChunksFromCustomEntry(entry);
  const plainJapanese = joinPlainJapanese(chunks);
  const speechJapanese = joinSpeechJapanese(chunks);
  const isScaled = textScale === 'large';
  const normalSpeechKey = `${entry.id}:normal`;
  const slowSpeechKey = `${entry.id}:slow`;
  const fastSpeechKey = `${entry.id}:fast`;
  const chunkSpeechPrefix = `${entry.id}:chunk:`;
  const activeChunkIndex =
    activeSpeechKey && activeSpeechKey.startsWith(chunkSpeechPrefix)
      ? Number.parseInt(activeSpeechKey.slice(chunkSpeechPrefix.length), 10)
      : null;
  const isSpeakingNormal = activeSpeechKey === normalSpeechKey;
  const isSpeakingSlow = activeSpeechKey === slowSpeechKey;
  const isSpeakingFast = activeSpeechKey === fastSpeechKey;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(plainJapanese);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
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

  function handleOpenExternalBrowser() {
    if (!inAppInfo) return;
    const externalUrl = buildExternalBrowserUrl(window.location.href, inAppInfo);
    if (externalUrl) {
      window.location.href = externalUrl;
    }
  }

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="casual">직접 추가</Badge>
            {entry.note && <Badge variant="outline">{entry.note}</Badge>}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {confirmDelete ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  onClick={onDelete}
                >
                  삭제
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  취소
                </Button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  aria-label="표현 수정"
                  onClick={onEdit}
                  className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="표현 삭제"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-neutral-500 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>

        <h3
          className={cn(
            'font-semibold text-neutral-950 dark:text-neutral-50',
            isScaled ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
          )}
        >
          {entry.ko}
        </h3>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <ChunkDisplay
          chunks={chunks}
          showSpacing={showSpacing}
          showPause={showPause}
          showFurigana={showFurigana}
          showPronunciation={showPronunciation}
          showGloss={false}
          pronunciationFirst={pronunciationFirst}
          textScale={textScale}
          activeChunkIndex={Number.isNaN(activeChunkIndex) ? null : activeChunkIndex}
          onChunkSpeak={
            speechSupported
              ? (chunk, idx) =>
                  speakJapanese(
                    `${chunkSpeechPrefix}${idx}`,
                    entry.id,
                    getChunkSpeechText(chunk),
                    0.92
                  )
              : undefined
          }
        />

        <div className="space-y-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
          {!speechError && speechHint && (
            <p className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs leading-relaxed text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
              {speechHint}
            </p>
          )}
          {speechError && (
            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
              <p>{speechError}</p>
              {inAppInfo?.isInApp && (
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
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {speechSupported && (
                <>
                  <Button
                    variant={isSpeakingNormal ? 'default' : 'outline'}
                    size="sm"
                    className="px-2.5 sm:px-3"
                    aria-pressed={isSpeakingNormal}
                    onClick={() => speakJapanese(normalSpeechKey, entry.id, speechJapanese, 1.0)}
                  >
                    {isSpeakingNormal ? (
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
                    variant={isSpeakingSlow ? 'default' : 'outline'}
                    size="sm"
                    className="px-2.5 sm:px-3"
                    aria-pressed={isSpeakingSlow}
                    onClick={() => speakJapanese(slowSpeechKey, entry.id, speechJapanese, 0.72)}
                  >
                    {isSpeakingSlow ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        중지
                      </>
                    ) : (
                      <>
                        <Turtle className="h-4 w-4" aria-hidden="true" />
                        천천히
                      </>
                    )}
                  </Button>
                  <Button
                    variant={isSpeakingFast ? 'default' : 'outline'}
                    size="sm"
                    className="px-2.5 sm:px-3"
                    aria-pressed={isSpeakingFast}
                    onClick={() => speakJapanese(fastSpeechKey, entry.id, speechJapanese, 1.22)}
                  >
                    {isSpeakingFast ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        중지
                      </>
                    ) : (
                      <>
                        <Rabbit className="h-4 w-4" aria-hidden="true" />
                        빠르게
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button variant="ghost" size="sm" onClick={handleCopy}>
                {copied ? (
                  <>
                    <Check
                      className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    복사됨
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    복사
                  </>
                )}
              </Button>
              <Button variant="outline" size="sm" onClick={onShowBigText}>
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
                큰 글씨
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

'use client';

import {
  Bookmark,
  Briefcase,
  Check,
  Copy,
  Ear,
  ExternalLink,
  Lightbulb,
  Maximize2,
  Plane,
  Rabbit,
  Repeat2,
  Square,
  Turtle,
  Volume2,
} from 'lucide-react';
import { Fragment, useState } from 'react';
import { ChunkDisplay } from '@/components/ChunkDisplay';
import { InlinePauseBadge, TipText } from '@/components/TipText';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  buildExternalBrowserUrl,
  speakJapanese,
  type InAppBrowserInfo,
} from '@/lib/speech';
import type { TextScale } from '@/lib/textScale';
import { cn } from '@/lib/utils';
import {
  findSwappableChunkIndex,
  getChunkSpeechText,
  getOrderedSwapChips,
  joinKoreanPronunciation,
  joinPlainJapanese,
  joinSpeechJapanese,
  joinSpokenPronunciation,
  needsFurigana,
  resolvePhraseWithSwap,
} from '@/lib/wakachi';
import type { PhraseWithCategory } from '@/types/phrase';

export interface PhraseCardProps {
  phrase: PhraseWithCategory;
  categoryLabel: string;
  showSpacing: boolean;
  showPause: boolean;
  showFurigana: boolean;
  showPronunciation: boolean;
  showGloss: boolean;
  pronunciationFirst?: boolean;
  textScale: TextScale;
  isBookmarked: boolean;
  speechSupported: boolean;
  activeSpeechKey: string | null;
  speechError: string | null;
  speechHint?: string | null;
  inAppInfo?: InAppBrowserInfo;
  initialSwapIndex?: number | null;
  onToggleBookmark: (phraseId: string) => void;
  onShowBigText: (phrase: PhraseWithCategory, swapIndex: number | null) => void;
}

export function PhraseCard({
  phrase,
  categoryLabel,
  showSpacing,
  showPause,
  showFurigana,
  showPronunciation,
  showGloss,
  pronunciationFirst = false,
  textScale,
  isBookmarked,
  speechSupported,
  activeSpeechKey,
  speechError,
  speechHint = null,
  inAppInfo,
  initialSwapIndex = null,
  onToggleBookmark,
  onShowBigText,
}: PhraseCardProps) {
  const [copied, setCopied] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [selectedSwapIndex, setSelectedSwapIndex] = useState<number | null>(initialSwapIndex);
  const [selectedReplyIndex, setSelectedReplyIndex] = useState(0);

  const isListening = phrase.role === 'listen';
  const isScaled = textScale === 'large';
  const isBusinessOnly =
    phrase.tripTypes.includes('business') && !phrase.tripTypes.includes('casual');
  const isCasualOnly =
    phrase.tripTypes.includes('casual') && !phrase.tripTypes.includes('business');

  const swapChunkIndex = findSwappableChunkIndex(phrase.chunks);
  const swappableChunk = swapChunkIndex !== -1 ? phrase.chunks[swapChunkIndex] : null;
  const swapOptions = swappableChunk?.swaps ?? [];
  const swapChips = swappableChunk ? getOrderedSwapChips(swappableChunk) : [];
  const hasSwapControls = swapChips.length > 0;
  const isSwapped = selectedSwapIndex !== null && Boolean(swapOptions[selectedSwapIndex]);

  const effectivePhrase = resolvePhraseWithSwap(phrase, selectedSwapIndex);
  const plainJapanese = joinPlainJapanese(effectivePhrase.chunks);
  const speechJapanese = joinSpeechJapanese(effectivePhrase.chunks);

  const replies = phrase.replies ?? [];
  const hasReplies = isListening && replies.length > 0;
  const safeReplyIndex = selectedReplyIndex < replies.length ? selectedReplyIndex : 0;
  const activeReply = hasReplies ? replies[safeReplyIndex] : null;
  const replySpeechKey = `${phrase.id}:reply:${safeReplyIndex}`;
  const replySlowSpeechKey = `${phrase.id}:reply:${safeReplyIndex}:slow`;
  const replyFastSpeechKey = `${phrase.id}:reply:${safeReplyIndex}:fast`;
  const isSpeakingReply = activeSpeechKey === replySpeechKey;
  const isSpeakingReplySlow = activeSpeechKey === replySlowSpeechKey;
  const isSpeakingReplyFast = activeSpeechKey === replyFastSpeechKey;

  const normalSpeechKey = `${phrase.id}:normal`;
  const slowSpeechKey = `${phrase.id}:slow`;
  const fastSpeechKey = `${phrase.id}:fast`;
  const chunkSpeechPrefix = `${phrase.id}:chunk:`;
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

  const speechFeedback = (
    <>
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
    </>
  );

  const renderQuestionActions = (listenLabel: string, showBigTextButton: boolean) => {
    const audioButtonClass = 'px-2.5 sm:px-3';
    const actionButtonClass = hasReplies ? 'px-2.5 sm:px-3.5' : undefined;
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {speechSupported && (
            <>
              <Button
                variant={isSpeakingNormal ? 'default' : 'outline'}
                size="sm"
                className={audioButtonClass}
                aria-pressed={isSpeakingNormal}
                onClick={() => speakJapanese(normalSpeechKey, phrase.id, speechJapanese, 1.0)}
              >
                {isSpeakingNormal ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    중지
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    {listenLabel}
                  </>
                )}
              </Button>
              <Button
                variant={isSpeakingSlow ? 'default' : 'outline'}
                size="sm"
                className={audioButtonClass}
                aria-pressed={isSpeakingSlow}
                onClick={() => speakJapanese(slowSpeechKey, phrase.id, speechJapanese, 0.72)}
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
                className={audioButtonClass}
                aria-pressed={isSpeakingFast}
                onClick={() => speakJapanese(fastSpeechKey, phrase.id, speechJapanese, 1.22)}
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
          <Button variant="ghost" size="sm" className={actionButtonClass} onClick={handleCopy}>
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
          {showBigTextButton && (
            <Button
              variant={phrase.showToStaff ? 'default' : 'outline'}
              size="sm"
              onClick={() => onShowBigText(phrase, selectedSwapIndex)}
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
              큰 글씨
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{categoryLabel}</Badge>
            <span className="text-xs text-neutral-600 dark:text-neutral-300">
              {phrase.situation}
            </span>
            {isListening && (
              <Badge variant="default">
                <Ear className="h-3 w-3" aria-hidden="true" />
                듣기
              </Badge>
            )}
            {phrase.politeness === 'formal' && <Badge variant="business">비즈니스 격식</Badge>}
            {isBusinessOnly && phrase.politeness !== 'formal' && (
              <Badge variant="business">
                <Briefcase className="h-3 w-3" aria-hidden="true" />
                출장
              </Badge>
            )}
            {isCasualOnly && (
              <Badge variant="casual">
                <Plane className="h-3 w-3" aria-hidden="true" />
                여행
              </Badge>
            )}
            {phrase.essential && <Badge variant="essential">필수</Badge>}
          </div>

          <button
            type="button"
            aria-pressed={isBookmarked}
            aria-label={isBookmarked ? '내 표현에서 제거' : '내 표현에 추가'}
            onClick={() => onToggleBookmark(phrase.id)}
            className={cn(
              'inline-flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-lg border transition-colors',
              isBookmarked
                ? 'border-amber-200 bg-amber-50 text-amber-600 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-400 dark:hover:bg-amber-950'
                : 'border-transparent text-neutral-400 hover:border-neutral-200 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-500 dark:hover:border-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
            )}
          >
            <Bookmark
              className={cn('h-4 w-4', isBookmarked && 'fill-current')}
              aria-hidden="true"
            />
          </button>
        </div>

        {isListening && (
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">
            <Ear className="h-3.5 w-3.5" aria-hidden="true" />
            직원이 이렇게 물어요
          </p>
        )}

        <h3
          className={cn(
            'font-semibold text-neutral-950 dark:text-neutral-50',
            isScaled ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
          )}
        >
          {effectivePhrase.ko}
        </h3>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="space-y-3.5">
          <ChunkDisplay
            chunks={effectivePhrase.chunks}
            showSpacing={showSpacing}
            showPause={showPause}
            showFurigana={showFurigana}
            showPronunciation={showPronunciation}
            showGloss={showGloss}
            pronunciationFirst={pronunciationFirst}
            textScale={textScale}
            swappableChunkIndex={swapChunkIndex}
            isSwapped={isSwapped}
            activeChunkIndex={Number.isNaN(activeChunkIndex) ? null : activeChunkIndex}
            onChunkSpeak={
              speechSupported
                ? (chunk, idx) =>
                    speakJapanese(
                      `${chunkSpeechPrefix}${idx}`,
                      phrase.id,
                      getChunkSpeechText(chunk),
                      0.92
                    )
                : undefined
            }
          />

          {hasReplies && renderQuestionActions('질문 듣기', false)}

          {hasSwapControls && swappableChunk && (
            <div className="space-y-2 rounded-lg border border-neutral-200 bg-neutral-50/70 p-2.5 dark:border-neutral-800 dark:bg-neutral-950/70">
              <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400">
                <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>단어 바꾸기</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {swapChips.map((chip) => {
                  const active = selectedSwapIndex === chip.swapIndex;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedSwapIndex(chip.swapIndex)}
                      className={cn(
                        'min-h-9 touch-manipulation rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                        active
                          ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                          : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                      )}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {hasReplies && activeReply && (
            <div className="space-y-2.5 rounded-lg border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  이렇게 대답하세요
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {replies.map((reply, idx) => {
                  const active = safeReplyIndex === idx;
                  return (
                    <button
                      key={reply.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedReplyIndex(idx)}
                      className={cn(
                        'min-h-9 touch-manipulation rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                        active
                          ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                          : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                      )}
                    >
                      {reply.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2.5 border-t border-neutral-200 pt-2.5 dark:border-neutral-800">
                <div className="space-y-1.5">
                  <p
                    className={cn(
                      'font-medium text-neutral-700 dark:text-neutral-300',
                      isScaled ? 'text-base' : 'text-sm'
                    )}
                  >
                    {activeReply.ko}
                  </p>
                  {pronunciationFirst && showPronunciation ? (
                    <>
                      <p
                        className={cn(
                          'font-semibold text-neutral-950 dark:text-neutral-50',
                          isScaled ? 'text-lg leading-relaxed' : 'text-base leading-relaxed'
                        )}
                      >
                        <TipText
                          text={
                            showPause
                              ? joinSpokenPronunciation(activeReply.chunks)
                              : joinKoreanPronunciation(activeReply.chunks)
                          }
                          showSpacing={true}
                          showPause={showPause}
                        />
                      </p>
                      <p
                        className={cn(
                          'pt-0.5 font-normal text-neutral-600 dark:text-neutral-400',
                          isScaled ? 'text-base leading-relaxed' : 'text-sm leading-relaxed'
                        )}
                      >
                        {activeReply.chunks.map((chunk, idx) => {
                          const hasPause =
                            showPause && chunk.pauseAfter && idx < activeReply.chunks.length - 1;
                          const hasSpaceAfter =
                            showSpacing && !hasPause && idx < activeReply.chunks.length - 1;
                          return (
                            <Fragment key={idx}>
                              {showFurigana && needsFurigana(chunk) ? (
                                <ruby>
                                  {chunk.jp}
                                  <rt className="text-xs font-normal text-neutral-500 dark:text-neutral-400">
                                    {chunk.kana}
                                  </rt>
                                </ruby>
                              ) : (
                                <span>{chunk.jp}</span>
                              )}
                              {hasPause && <InlinePauseBadge />}
                              {hasSpaceAfter && ' '}
                            </Fragment>
                          );
                        })}
                      </p>
                    </>
                  ) : (
                    <>
                      <p
                        className={cn(
                          'pt-0.5 font-semibold text-neutral-950 dark:text-neutral-50',
                          isScaled ? 'text-lg leading-relaxed' : 'text-base leading-relaxed'
                        )}
                      >
                        {activeReply.chunks.map((chunk, idx) => {
                          const hasPause =
                            showPause && chunk.pauseAfter && idx < activeReply.chunks.length - 1;
                          const hasSpaceAfter =
                            showSpacing && !hasPause && idx < activeReply.chunks.length - 1;
                          return (
                            <Fragment key={idx}>
                              {showFurigana && needsFurigana(chunk) ? (
                                <ruby>
                                  {chunk.jp}
                                  <rt className="text-xs font-normal text-neutral-600 dark:text-neutral-400">
                                    {chunk.kana}
                                  </rt>
                                </ruby>
                              ) : (
                                <span>{chunk.jp}</span>
                              )}
                              {hasPause && <InlinePauseBadge />}
                              {hasSpaceAfter && ' '}
                            </Fragment>
                          );
                        })}
                      </p>
                      {showPronunciation && (
                        <p
                          className={cn(
                            'font-medium text-neutral-700 dark:text-neutral-300',
                            isScaled ? 'text-sm' : 'text-xs'
                          )}
                        >
                          <TipText
                            text={
                              showPause
                                ? joinSpokenPronunciation(activeReply.chunks)
                                : joinKoreanPronunciation(activeReply.chunks)
                            }
                            showSpacing={true}
                            showPause={showPause}
                          />
                        </p>
                      )}
                    </>
                  )}
                </div>

                {speechSupported && (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <Button
                      variant={isSpeakingReply ? 'default' : 'outline'}
                      size="sm"
                      className="px-2.5 sm:px-3"
                      aria-pressed={isSpeakingReply}
                      onClick={() =>
                        speakJapanese(
                          replySpeechKey,
                          phrase.id,
                          joinSpeechJapanese(activeReply.chunks),
                          0.95
                        )
                      }
                    >
                      {isSpeakingReply ? (
                        <>
                          <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          중지
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                          대답 듣기
                        </>
                      )}
                    </Button>
                    <Button
                      variant={isSpeakingReplySlow ? 'default' : 'outline'}
                      size="sm"
                      className="px-2.5 sm:px-3"
                      aria-pressed={isSpeakingReplySlow}
                      onClick={() =>
                        speakJapanese(
                          replySlowSpeechKey,
                          phrase.id,
                          joinSpeechJapanese(activeReply.chunks),
                          0.72
                        )
                      }
                    >
                      {isSpeakingReplySlow ? (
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
                      variant={isSpeakingReplyFast ? 'default' : 'outline'}
                      size="sm"
                      className="px-2.5 sm:px-3"
                      aria-pressed={isSpeakingReplyFast}
                      onClick={() =>
                        speakJapanese(
                          replyFastSpeechKey,
                          phrase.id,
                          joinSpeechJapanese(activeReply.chunks),
                          1.22
                        )
                      }
                    >
                      {isSpeakingReplyFast ? (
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
                  </div>
                )}
              </div>
            </div>
          )}

          {hasReplies && (speechError || speechHint) && (
            <div className="space-y-2">{speechFeedback}</div>
          )}

          <div
            className={cn(
              'flex items-start gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-3 leading-relaxed text-neutral-800 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-200',
              isScaled ? 'text-base' : 'text-sm'
            )}
          >
            <Lightbulb
              className="mt-1 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <p>
              {isListening && !hasReplies && (
                <strong className="font-semibold text-neutral-950 dark:text-neutral-50">
                  추천 대답:{' '}
                </strong>
              )}
              <TipText text={phrase.tip} showSpacing={showSpacing} showPause={showPause} />
            </p>
          </div>
        </div>

        {!hasReplies && (
          <div className="space-y-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
            {speechFeedback}
            {renderQuestionActions('듣기', !isListening)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

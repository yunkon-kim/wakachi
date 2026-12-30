import { Fragment } from 'react';
import { InlinePauseBadge, TipText } from '@/components/TipText';
import type { TextScale } from '@/lib/textScale';
import { cn } from '@/lib/utils';
import {
  joinKoreanPronunciation,
  joinSpokenPronunciation,
  needsFurigana,
} from '@/lib/wakachi';
import type { Chunk } from '@/types/phrase';

export interface ChunkDisplayProps {
  chunks: Chunk[];
  showSpacing: boolean;
  showPause?: boolean;
  showFurigana: boolean;
  showPronunciation: boolean;
  showGloss: boolean;
  pronunciationFirst?: boolean;
  textScale?: TextScale;
  large?: boolean;
  swappableChunkIndex?: number;
  isSwapped?: boolean;
  activeChunkIndex?: number | null;
  onChunkSpeak?: (chunk: Chunk, index: number) => void;
}

export function ChunkDisplay({
  chunks,
  showSpacing,
  showPause = true,
  showFurigana,
  showPronunciation,
  showGloss,
  pronunciationFirst = false,
  textScale = 'normal',
  large = false,
  swappableChunkIndex = -1,
  isSwapped = false,
  activeChunkIndex = null,
  onChunkSpeak,
}: ChunkDisplayProps) {
  const isScaled = textScale === 'large';

  if (!showSpacing) {
    const pronText = showPause ? joinSpokenPronunciation(chunks) : joinKoreanPronunciation(chunks);
    const japaneseLine = (
      <p
        className={cn(
          pronunciationFirst && showPronunciation && pronText.length > 0
            ? cn(
                'font-normal text-neutral-500 dark:text-neutral-400',
                large ? 'text-base sm:text-lg' : isScaled ? 'text-base' : 'text-sm'
              )
            : cn(
                'font-semibold text-neutral-950 dark:text-neutral-50',
                large
                  ? 'text-3xl leading-snug sm:text-5xl md:text-6xl'
                  : isScaled
                    ? 'text-2xl leading-relaxed sm:text-3xl'
                    : 'text-xl leading-relaxed sm:text-2xl'
              )
        )}
      >
        {chunks.map((chunk, idx) => {
          const hasPause = showPause && chunk.pauseAfter && idx < chunks.length - 1;
          const isSwappable = idx === swappableChunkIndex;
          const highlightClass = isSwappable
            ? 'underline decoration-dashed decoration-neutral-400 underline-offset-4 dark:decoration-neutral-500'
            : undefined;
          return (
            <Fragment key={idx}>
              {showFurigana && needsFurigana(chunk) ? (
                <ruby className={highlightClass}>
                  {chunk.jp}
                  <rt
                    className={cn(
                      'font-normal text-neutral-600 dark:text-neutral-400',
                      large ? 'text-sm sm:text-base' : isScaled ? 'text-sm' : 'text-xs'
                    )}
                  >
                    {chunk.kana}
                  </rt>
                </ruby>
              ) : (
                <span className={highlightClass}>{chunk.jp}</span>
              )}
              {hasPause &&
                (large ? (
                  <span
                    aria-label="잠깐 쉬어 읽기"
                    title="말할 때 잠깐 쉬는 부분"
                    className="mx-2 inline-block h-6 w-0.5 rounded-full bg-amber-500 align-middle dark:bg-amber-400"
                  />
                ) : (
                  <InlinePauseBadge />
                ))}
            </Fragment>
          );
        })}
      </p>
    );

    const pronunciationLine = showPronunciation && pronText.length > 0 && (
      <p
        className={cn(
          pronunciationFirst
            ? cn(
                'font-semibold leading-relaxed text-neutral-950 dark:text-neutral-50',
                large
                  ? 'text-2xl leading-snug sm:text-4xl md:text-5xl'
                  : isScaled
                    ? 'text-2xl sm:text-3xl'
                    : 'text-xl sm:text-2xl'
              )
            : cn(
                'text-neutral-700 dark:text-neutral-300',
                large ? 'text-base sm:text-lg' : isScaled ? 'text-base' : 'text-sm'
              )
        )}
      >
        <TipText text={pronText} showSpacing={true} showPause={showPause} />
      </p>
    );

    return (
      <div className="space-y-2">
        {pronunciationFirst && showPronunciation && pronText.length > 0 ? (
          <>
            {pronunciationLine}
            {japaneseLine}
          </>
        ) : (
          <>
            {japaneseLine}
            {pronunciationLine}
          </>
        )}
      </div>
    );
  }

  const anyChunkHasFurigana = showFurigana && chunks.some((item) => needsFurigana(item));
  const showChunkGloss = showGloss && chunks.length >= 2;
  const anyChunkHasGloss = showChunkGloss && chunks.some((item) => Boolean(item.gloss));
  const rtSizeClass = large ? 'text-xs sm:text-sm' : isScaled ? 'text-sm' : 'text-xs';

  return (
    <div className="flex flex-wrap items-stretch gap-1.5">
      {chunks.map((chunk, idx) => {
        const hasPause = showPause && chunk.pauseAfter && idx < chunks.length - 1;
        const isSwappable = idx === swappableChunkIndex;
        const isActiveChunk = activeChunkIndex === idx;
        const isPronPrimary = pronunciationFirst && showPronunciation && Boolean(chunk.koPron);

        const chunkClassName = cn(
          'flex flex-col items-center rounded-lg border transition-colors',
          isActiveChunk
            ? 'border-brand bg-brand-soft'
            : isSwappable
              ? isSwapped
                ? 'border-neutral-900 bg-neutral-100 dark:border-neutral-200 dark:bg-neutral-800'
                : 'border-dashed border-neutral-400 bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-950'
              : 'border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950',
          large ? 'px-4 py-3' : isScaled ? 'px-3.5 py-2.5' : 'px-3 py-2',
          onChunkSpeak &&
            !isActiveChunk &&
            'cursor-pointer touch-manipulation text-center hover:border-neutral-400 hover:bg-neutral-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring dark:hover:border-neutral-600 dark:hover:bg-neutral-900',
          onChunkSpeak &&
            isActiveChunk &&
            'cursor-pointer touch-manipulation text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring'
        );

        const japaneseContent = (
          <span
            className={cn(
              isPronPrimary
                ? cn(
                    'mt-1.5 font-normal text-neutral-600 dark:text-neutral-400',
                    large ? 'text-base sm:text-lg' : isScaled ? 'text-base' : 'text-sm'
                  )
                : cn(
                    'font-semibold text-neutral-950 dark:text-neutral-50',
                    large
                      ? 'text-2xl leading-snug sm:text-4xl md:text-5xl'
                      : isScaled
                        ? 'text-2xl leading-relaxed sm:text-3xl'
                        : 'text-lg leading-relaxed sm:text-xl'
                  )
            )}
          >
            {anyChunkHasFurigana ? (
              <ruby>
                {chunk.jp}
                {needsFurigana(chunk) ? (
                  <rt
                    className={cn(
                      'font-normal leading-tight text-neutral-600 dark:text-neutral-400',
                      rtSizeClass
                    )}
                  >
                    {chunk.kana}
                  </rt>
                ) : (
                  <rt
                    aria-hidden="true"
                    className={cn('invisible select-none font-normal leading-tight', rtSizeClass)}
                  >
                    {'\u3000'}
                  </rt>
                )}
              </ruby>
            ) : (
              chunk.jp
            )}
          </span>
        );

        const pronContent = showPronunciation && chunk.koPron && (
          <span
            className={cn(
              isPronPrimary
                ? cn(
                    'font-semibold text-neutral-950 dark:text-neutral-50',
                    large
                      ? 'text-2xl leading-snug sm:text-4xl md:text-5xl'
                      : isScaled
                        ? 'text-2xl leading-snug sm:text-3xl'
                        : 'text-lg leading-snug sm:text-xl'
                  )
                : cn(
                    'mt-1 font-medium text-neutral-800 dark:text-neutral-200',
                    large ? 'text-sm' : isScaled ? 'text-base' : 'text-sm'
                  )
            )}
          >
            {chunk.koPron}
          </span>
        );

        const glossContent = anyChunkHasGloss && (
          <span
            className={cn(
              isPronPrimary
                ? cn(
                    'mb-1.5 w-full border-b pb-1 text-center font-medium leading-tight',
                    isActiveChunk
                      ? 'border-brand-border text-brand'
                      : 'border-neutral-200 text-neutral-600 dark:border-neutral-800 dark:text-neutral-300'
                  )
                : cn(
                    'mt-1.5 w-full border-t pt-1 text-center font-medium leading-tight',
                    isActiveChunk
                      ? 'border-brand-border text-brand'
                      : 'border-neutral-200 text-neutral-500 dark:border-neutral-800 dark:text-neutral-400'
                  ),
              isScaled ? 'text-sm' : 'text-xs',
              !chunk.gloss && 'invisible select-none'
            )}
          >
            {chunk.gloss || '\u00A0'}
          </span>
        );

        const innerContent = (
          <>
            {isPronPrimary ? (
              <>
                {glossContent}
                {pronContent}
                {japaneseContent}
              </>
            ) : (
              <>
                {japaneseContent}
                {pronContent}
                {glossContent}
              </>
            )}
          </>
        );

        return (
          <Fragment key={idx}>
            {onChunkSpeak ? (
              <button
                type="button"
                aria-pressed={isActiveChunk}
                aria-label={`${chunk.koPron || chunk.jp} 부분 발음 듣기`}
                title="눌러서 이 부분만 듣기"
                onClick={() => onChunkSpeak(chunk, idx)}
                className={chunkClassName}
              >
                {innerContent}
              </button>
            ) : (
              <div className={chunkClassName}>{innerContent}</div>
            )}

            {hasPause && (
              <div
                aria-label="잠깐 쉬어 읽기"
                title="말할 때 잠깐 쉬는 부분"
                className="flex flex-col items-center justify-center px-1"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'w-0.5 rounded-full bg-amber-500 dark:bg-amber-400',
                    large ? 'h-10' : isScaled ? 'h-8' : 'h-6'
                  )}
                />
                {!large && (
                  <span className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                    쉼
                  </span>
                )}
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

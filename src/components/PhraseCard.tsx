'use client';

import {
  Bookmark,
  Briefcase,
  Check,
  Copy,
  Ear,
  Lightbulb,
  Maximize2,
  Plane,
  Square,
  Volume1,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { ChunkDisplay } from '@/components/ChunkDisplay';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { speakJapanese } from '@/lib/speech';
import type { TextScale } from '@/lib/textScale';
import { cn } from '@/lib/utils';
import { joinPlainJapanese } from '@/lib/wakachi';
import type { PhraseWithCategory } from '@/types/phrase';

export interface PhraseCardProps {
  phrase: PhraseWithCategory;
  categoryLabel: string;
  showSpacing: boolean;
  showPause: boolean;
  showFurigana: boolean;
  showPronunciation: boolean;
  showGloss: boolean;
  textScale: TextScale;
  isBookmarked: boolean;
  speechSupported: boolean;
  activeSpeechKey: string | null;
  speechError: string | null;
  onToggleBookmark: (phraseId: string) => void;
  onShowBigText: (phrase: PhraseWithCategory) => void;
}

export function PhraseCard({
  phrase,
  categoryLabel,
  showSpacing,
  showPause,
  showFurigana,
  showPronunciation,
  showGloss,
  textScale,
  isBookmarked,
  speechSupported,
  activeSpeechKey,
  speechError,
  onToggleBookmark,
  onShowBigText,
}: PhraseCardProps) {
  const [copied, setCopied] = useState(false);

  const isListening = phrase.role === 'listen';
  const isScaled = textScale === 'large';
  const isBusinessOnly =
    phrase.tripTypes.includes('business') && !phrase.tripTypes.includes('casual');
  const isCasualOnly =
    phrase.tripTypes.includes('casual') && !phrase.tripTypes.includes('business');

  const plainJapanese = joinPlainJapanese(phrase.chunks);
  const normalSpeechKey = `${phrase.id}:normal`;
  const slowSpeechKey = `${phrase.id}:slow`;
  const isSpeakingNormal = activeSpeechKey === normalSpeechKey;
  const isSpeakingSlow = activeSpeechKey === slowSpeechKey;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(plainJapanese);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{categoryLabel}</Badge>
            <span className="text-xs text-neutral-600 dark:text-neutral-300">
              {phrase.situation}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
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
          {phrase.ko}
        </h3>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="space-y-4">
          <ChunkDisplay
            chunks={phrase.chunks}
            showSpacing={showSpacing}
            showPause={showPause}
            showFurigana={showFurigana}
            showPronunciation={showPronunciation}
            showGloss={showGloss}
            textScale={textScale}
          />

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
              {isListening && (
                <strong className="font-semibold text-neutral-950 dark:text-neutral-50">
                  추천 대답:{' '}
                </strong>
              )}
              {phrase.tip}
            </p>
          </div>
        </div>

        <div className="space-y-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
          {speechSupported && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={isSpeakingNormal ? 'default' : 'outline'}
                size="sm"
                aria-pressed={isSpeakingNormal}
                onClick={() => speakJapanese(normalSpeechKey, phrase.id, plainJapanese, 1.0)}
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
                aria-pressed={isSpeakingSlow}
                onClick={() => speakJapanese(slowSpeechKey, phrase.id, plainJapanese, 0.72)}
              >
                {isSpeakingSlow ? (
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

          {speechError && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
              {speechError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={isBookmarked}
              aria-label={isBookmarked ? '내 표현에서 제거' : '내 표현에 추가'}
              onClick={() => onToggleBookmark(phrase.id)}
            >
              <Bookmark
                className={
                  isBookmarked
                    ? 'h-4 w-4 fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400'
                    : 'h-4 w-4'
                }
                aria-hidden="true"
              />
              {isBookmarked ? '북마크됨' : '북마크'}
            </Button>

            <div className="flex flex-wrap items-center gap-2">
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
              {!isListening && (
                <Button
                  variant={phrase.showToStaff ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => onShowBigText(phrase)}
                >
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  큰 글씨 보기
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

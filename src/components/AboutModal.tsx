'use client';

import { Coffee, ExternalLink, MessageSquarePlus, ShieldCheck, X } from 'lucide-react';
import { useEffect } from 'react';
import { GITHUB_REPO_URL, GitHubIcon } from '@/components/GitHubIcon';
import { Button } from '@/components/ui/button';
import { buildPhraseRequestFormUrl } from '@/lib/githubIssue';
import type { TripFilter } from '@/types/phrase';
import packageJson from '../../package.json';

export interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  datasetVersion: string;
  phraseCount: number;
  categoryCount: number;
  tripFilter: TripFilter;
}

const sponsorUrl = process.env.NEXT_PUBLIC_BMC_URL?.trim();
const appVersion = packageJson.version;

export function AboutModal({
  open,
  onClose,
  datasetVersion,
  phraseCount,
  categoryCount,
  tripFilter,
}: AboutModalProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Wakachi 정보 및 라이선스"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="max-h-[85dvh] w-full max-w-md space-y-5 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900 sm:max-h-[90vh] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">
              Wakachi (와카치)
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              띄어쓰기로 읽는 여행 일본어 / v{appVersion} (데이터 v{datasetVersion},{' '}
              {categoryCount}개 카테고리, {phraseCount}개 표현)
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="닫기">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <blockquote className="space-y-1.5 rounded-r-lg border-l-2 border-brand bg-brand-soft/70 py-2.5 pr-3.5 pl-3.5 text-xs leading-relaxed text-neutral-800 dark:bg-brand-soft/40 dark:text-neutral-200">
          <p>서툰 한국어로 먼저 인사하던 여행객이 더 반갑게 느껴졌던 기억에서 시작했습니다.</p>
          <p>
            의미 단위로 띄어 쓴 짧은 일본어 한마디가 여행과 출장을 조금 더 편하고 친근하게 만들어
            주길 바랍니다.
          </p>
          <p>
            요즘 일본어를 공부하는 아내를 위해 출장 표현과 내 표현 수첩도 함께 담았습니다.
          </p>
        </blockquote>

        <div className="space-y-2.5 rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-xs dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex items-center gap-1.5 font-semibold text-neutral-950 dark:text-neutral-50">
            <ShieldCheck className="h-4 w-4 text-neutral-700 dark:text-neutral-300" aria-hidden="true" />
            이중 라이선스 안내
          </div>
          <div className="space-y-1.5 text-neutral-600 dark:text-neutral-400">
            <p className="flex items-center justify-between gap-2">
              <span>
                소스 코드 (<code className="font-mono">src/</code>, 빌드 설정 등)
              </span>
              <a
                href="https://github.com/yunkon-kim/wakachi/blob/main/LICENSE"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-medium text-neutral-900 hover:underline dark:text-neutral-100"
              >
                MIT <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </p>
            <p className="flex items-center justify-between gap-2">
              <span>
                콘텐츠 및 데이터 (<code className="font-mono">data/</code>, 표현집, 팁)
              </span>
              <a
                href="https://github.com/yunkon-kim/wakachi/blob/main/data/LICENSE"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-medium text-neutral-900 hover:underline dark:text-neutral-100"
              >
                CC BY-NC-ND 4.0 <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </p>
          </div>
          <p className="border-t border-neutral-200 pt-2 text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
            Copyright (c) 2026 Yunkon Kim
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <a
            href={buildPhraseRequestFormUrl({ tripFilter })}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
            표현 추가 요청하기
          </a>

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            <GitHubIcon className="h-3.5 w-3.5 shrink-0" />
            GitHub 저장소
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>

          {sponsorUrl && (
            <a
              href={sponsorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
              커피 한 잔 응원하기
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

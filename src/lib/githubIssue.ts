import type { TripFilter } from '@/types/phrase';

const GITHUB_NEW_ISSUE_BASE = 'https://github.com/yunkon-kim/wakachi/issues/new';

const TRIP_TYPE_LABELS: Record<TripFilter, string> = {
  all: '공통 (일반 여행/비즈니스 출장)',
  casual: '일반 여행',
  business: '비즈니스 출장',
};

export interface PhraseRequestParams {
  query?: string;
  tripFilter?: TripFilter;
  category?: string;
}

/**
 * Builds a pre-filled GitHub Issue URL for requesting a missing travel phrase.
 */
export function buildPhraseRequestIssueUrl({
  query = '',
  tripFilter = 'all',
  category,
}: PhraseRequestParams = {}): string {
  const trimmed = query.trim();
  const params = new URLSearchParams();
  params.set('template', 'phrase-request.yml');
  params.set('labels', 'phrase-request');
  params.set('title', trimmed ? `[표현 요청] ${trimmed}` : '[표현 요청] ');
  if (trimmed) {
    params.set('phrase', trimmed);
  }
  params.set('trip_type', TRIP_TYPE_LABELS[tripFilter]);
  if (category) {
    params.set('category', category);
  }
  return `${GITHUB_NEW_ISSUE_BASE}?${params.toString()}`;
}

import type { TripFilter } from '@/types/phrase';

const GITHUB_NEW_ISSUE_BASE = 'https://github.com/yunkon-kim/wakachi/issues/new';
const GOOGLE_FORM_BASE =
  'https://docs.google.com/forms/d/e/1FAIpQLSfQAA3h23Rvcb20_W_405EtjlNrXEbRww4FKhO3FoUJTADB0A/viewform';
const GOOGLE_FORM_ENTRY_PHRASE = 'entry.1259898882';
const GOOGLE_FORM_ENTRY_TRIP_TYPE = 'entry.292570898';

const TRIP_TYPE_LABELS: Record<TripFilter, string> = {
  all: '공통 (일반 여행/비즈니스 출장)',
  casual: '일반 여행',
  business: '비즈니스 출장',
};

const GOOGLE_FORM_TRIP_LABELS: Record<TripFilter, string> = {
  all: '둘 다',
  casual: '일반 여행',
  business: '비즈니스 출장',
};

export interface PhraseRequestParams {
  query?: string;
  tripFilter?: TripFilter;
  category?: string;
}

/**
 * Builds a pre-filled login-free Google Form URL for requesting a missing travel phrase.
 */
export function buildPhraseRequestFormUrl({
  query = '',
  tripFilter = 'all',
}: PhraseRequestParams = {}): string {
  const trimmed = query.trim();
  const params = new URLSearchParams();
  params.set('usp', 'pp_url');
  if (trimmed) {
    params.set(GOOGLE_FORM_ENTRY_PHRASE, trimmed);
  }
  params.set(GOOGLE_FORM_ENTRY_TRIP_TYPE, GOOGLE_FORM_TRIP_LABELS[tripFilter]);
  return `${GOOGLE_FORM_BASE}?${params.toString()}`;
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

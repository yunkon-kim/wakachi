import { describe, expect, it } from 'vitest';
import { buildPhraseRequestIssueUrl } from '@/lib/githubIssue';

describe('buildPhraseRequestIssueUrl', () => {
  it('encodes Korean query and business trip context into GitHub Issue URL', () => {
    const url = new URL(
      buildPhraseRequestIssueUrl({ query: '명함 좀 주시겠어요', tripFilter: 'business' })
    );
    expect(url.origin + url.pathname).toBe('https://github.com/yunkon-kim/wakachi/issues/new');
    expect(url.searchParams.get('template')).toBe('phrase-request.yml');
    expect(url.searchParams.get('labels')).toBe('phrase-request');
    expect(url.searchParams.get('title')).toBe('[표현 요청] 명함 좀 주시겠어요');
    expect(url.searchParams.get('phrase')).toBe('명함 좀 주시겠어요');
    expect(url.searchParams.get('trip_type')).toBe('비즈니스 출장');
  });

  it('handles empty query safely', () => {
    const url = new URL(buildPhraseRequestIssueUrl({ tripFilter: 'casual' }));
    expect(url.searchParams.get('phrase')).toBeNull();
    expect(url.searchParams.get('trip_type')).toBe('일반 여행');
  });
});

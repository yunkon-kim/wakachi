import { describe, expect, it } from 'vitest';
import { buildPhraseRequestFormUrl, buildPhraseRequestIssueUrl } from '@/lib/githubIssue';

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

describe('buildPhraseRequestFormUrl', () => {
  it('encodes Korean query and trip type into pre-filled Google Form URL', () => {
    const url = new URL(
      buildPhraseRequestFormUrl({ query: '  알레르기가 있어요  ', tripFilter: 'business' })
    );
    expect(url.origin + url.pathname).toBe(
      'https://docs.google.com/forms/d/e/1FAIpQLSfQAA3h23Rvcb20_W_405EtjlNrXEbRww4FKhO3FoUJTADB0A/viewform'
    );
    expect(url.searchParams.get('usp')).toBe('pp_url');
    expect(url.searchParams.get('entry.1259898882')).toBe('알레르기가 있어요');
    expect(url.searchParams.get('entry.292570898')).toBe('비즈니스 출장');
  });

  it('omits phrase param when query is empty and maps all/casual labels', () => {
    const allUrl = new URL(buildPhraseRequestFormUrl({ tripFilter: 'all' }));
    expect(allUrl.searchParams.get('entry.1259898882')).toBeNull();
    expect(allUrl.searchParams.get('entry.292570898')).toBe('둘 다');

    const casualUrl = new URL(buildPhraseRequestFormUrl({ tripFilter: 'casual' }));
    expect(casualUrl.searchParams.get('entry.292570898')).toBe('일반 여행');
  });
});

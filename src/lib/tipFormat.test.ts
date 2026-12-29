import { describe, expect, it } from 'vitest';
import { parseTipSegments } from '@/lib/tipFormat';

const SAMPLE_TIP =
  '화면 공유 확인은 画面は [쉼] 見えて いますか？(가멘와 [쉼] 미에테 이마스카)라고 합니다.';

describe('parseTipSegments', () => {
  it('keeps Japanese spacing and emits pause tokens when both toggles are on', () => {
    const segments = parseTipSegments(SAMPLE_TIP, { showSpacing: true, showPause: true });
    expect(segments).toEqual([
      { type: 'text', value: '화면 공유 확인은 画面は' },
      { type: 'pause' },
      { type: 'text', value: '見えて いますか？(가멘와' },
      { type: 'pause' },
      { type: 'text', value: '미에테 이마스카)라고 합니다.' },
    ]);
  });

  it('collapses only Japanese inter-character spaces when showSpacing is off and showPause is on', () => {
    const segments = parseTipSegments(SAMPLE_TIP, { showSpacing: false, showPause: true });
    expect(segments).toEqual([
      { type: 'text', value: '화면 공유 확인은 画面は' },
      { type: 'pause' },
      { type: 'text', value: '見えていますか？(가멘와' },
      { type: 'pause' },
      { type: 'text', value: '미에테 이마스카)라고 합니다.' },
    ]);
  });

  it('replaces pause tokens with single spaces when showPause is off and showSpacing is on', () => {
    const segments = parseTipSegments(SAMPLE_TIP, { showSpacing: true, showPause: false });
    expect(segments).toEqual([
      {
        type: 'text',
        value: '화면 공유 확인은 画面は 見えて いますか？(가멘와 미에테 이마스카)라고 합니다.',
      },
    ]);
  });

  it('collapses both pause markers and Japanese spaces when both toggles are off', () => {
    const segments = parseTipSegments(SAMPLE_TIP, { showSpacing: false, showPause: false });
    expect(segments).toEqual([
      {
        type: 'text',
        value: '화면 공유 확인은 画面は見えていますか？(가멘와 미에테 이마스카)라고 합니다.',
      },
    ]);
  });

  it('leaves compact and spaced slashes untouched as plain text', () => {
    const slashes = '경찰 110, 구급/소방 119와 요일(月/火/水/木/金) 및 A / B를 확인하세요.';
    expect(parseTipSegments(slashes, { showSpacing: true, showPause: true })).toEqual([
      { type: 'text', value: slashes },
    ]);
    expect(parseTipSegments(slashes, { showSpacing: false, showPause: true })).toEqual([
      { type: 'text', value: slashes },
    ]);
  });
});

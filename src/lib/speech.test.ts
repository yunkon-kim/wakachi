import { describe, expect, it } from 'vitest';
import { pickJapaneseVoiceIndex, sanitizeJapaneseForSpeech } from '@/lib/speech';

describe('speech helpers', () => {
  it('prefers local ja-JP voice, then remote ja-JP, then any ja voice', () => {
    expect(
      pickJapaneseVoiceIndex([
        { lang: 'en-US', localService: true },
        { lang: 'ja-JP', localService: false },
        { lang: 'ja-JP', localService: true },
      ])
    ).toBe(2);

    expect(
      pickJapaneseVoiceIndex([
        { lang: 'en-US', localService: true },
        { lang: 'ja', localService: true },
        { lang: 'ja-JP', localService: false },
      ])
    ).toBe(2);

    expect(
      pickJapaneseVoiceIndex([
        { lang: 'ko-KR', localService: true },
        { lang: 'ja', localService: false },
      ])
    ).toBe(1);

    expect(pickJapaneseVoiceIndex([{ lang: 'en-US', localService: true }])).toBe(-1);
  });

  it('replaces placeholder shapes before speech synthesis', () => {
    expect(sanitizeJapaneseForSpeech('○○の △△と 申します。')).toBe('の と 申します。');
    expect(sanitizeJapaneseForSpeech('韓国語のメニューはありますか？')).toBe(
      '韓国語のメニューはありますか？'
    );
  });
});

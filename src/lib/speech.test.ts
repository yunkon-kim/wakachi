import { describe, expect, it } from 'vitest';
import {
  buildExternalBrowserUrl,
  buildKakaoExternalBrowserUrl,
  buildSpeechErrorMessage,
  detectInAppBrowser,
  pickJapaneseVoiceIndex,
  sanitizeJapaneseForSpeech,
  shouldShowPostPlaybackVolumeHint,
} from '@/lib/speech';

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

  it('detects KakaoTalk and other common in-app browsers with platform flags', () => {
    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 KAKAOTALK 10.5.0'
      )
    ).toEqual({
      isInApp: true,
      appName: '카카오톡',
      isKakaoTalk: true,
      platform: 'ios',
      canOpenExternal: true,
    });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 KAKAOTALK/10.5.0'
      )
    ).toEqual({
      isInApp: true,
      appName: '카카오톡',
      isKakaoTalk: true,
      platform: 'android',
      canOpenExternal: true,
    });

    expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14) NAVER(inapp; search; 1000)')).toEqual({
      isInApp: true,
      appName: '네이버',
      isKakaoTalk: false,
      platform: 'android',
      canOpenExternal: true,
    });

    expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14) Line/14.0.0')).toEqual({
      isInApp: true,
      appName: '라인',
      isKakaoTalk: false,
      platform: 'android',
      canOpenExternal: true,
    });

    expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14) FBAN/EMA Messenger')).toEqual({
      isInApp: true,
      appName: '페이스북/메신저',
      isKakaoTalk: false,
      platform: 'android',
      canOpenExternal: true,
    });

    expect(detectInAppBrowser('Mozilla/5.0 (Linux; Android 14) Band/10.0')).toEqual({
      isInApp: true,
      appName: '밴드',
      isKakaoTalk: false,
      platform: 'android',
      canOpenExternal: true,
    });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Instagram 320.0.0.0'
      )
    ).toEqual({
      isInApp: true,
      appName: '인스타그램',
      isKakaoTalk: false,
      platform: 'ios',
      canOpenExternal: false,
    });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Line/14.0.0'
      )
    ).toEqual({
      isInApp: true,
      appName: '라인',
      isKakaoTalk: false,
      platform: 'ios',
      canOpenExternal: false,
    });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile/15E148 Safari/604.1'
      )
    ).toEqual({
      isInApp: false,
      appName: null,
      isKakaoTalk: false,
      platform: 'ios',
      canOpenExternal: false,
    });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36'
      )
    ).toEqual({
      isInApp: false,
      appName: null,
      isKakaoTalk: false,
      platform: 'android',
      canOpenExternal: false,
    });
  });

  it('builds external browser launch links for KakaoTalk and Android in-app browsers', () => {
    const targetUrl = 'https://yunkon-kim.github.io/wakachi/?v=1';
    expect(buildKakaoExternalBrowserUrl(targetUrl)).toBe(
      'kakaotalk://web/openExternal?url=https%3A%2F%2Fyunkon-kim.github.io%2Fwakachi%2F%3Fv%3D1'
    );

    expect(
      buildExternalBrowserUrl(targetUrl, {
        isInApp: true,
        appName: '카카오톡',
        isKakaoTalk: true,
        platform: 'ios',
        canOpenExternal: true,
      })
    ).toBe('kakaotalk://web/openExternal?url=https%3A%2F%2Fyunkon-kim.github.io%2Fwakachi%2F%3Fv%3D1');

    expect(
      buildExternalBrowserUrl(targetUrl, {
        isInApp: true,
        appName: '라인',
        isKakaoTalk: false,
        platform: 'android',
        canOpenExternal: true,
      })
    ).toBe(
      'intent://yunkon-kim.github.io/wakachi/?v=1#Intent;scheme=https;package=com.android.chrome;end'
    );

    expect(
      buildExternalBrowserUrl(targetUrl, {
        isInApp: true,
        appName: '라인',
        isKakaoTalk: false,
        platform: 'ios',
        canOpenExternal: false,
      })
    ).toBeNull();

    expect(
      buildExternalBrowserUrl(targetUrl, {
        isInApp: false,
        appName: null,
        isKakaoTalk: false,
        platform: 'android',
        canOpenExternal: false,
      })
    ).toBeNull();

    expect(
      buildExternalBrowserUrl('javascript:alert(1)', {
        isInApp: true,
        appName: '라인',
        isKakaoTalk: false,
        platform: 'android',
        canOpenExternal: true,
      })
    ).toBeNull();
  });

  it('builds contextual speech error messages per browser environment', () => {
    const kakaoMsg = buildSpeechErrorMessage(
      { isInApp: true, appName: '카카오톡', isKakaoTalk: true, platform: 'ios', canOpenExternal: true },
      'no-voice'
    );
    expect(kakaoMsg).toContain('카카오톡');
    expect(kakaoMsg).toContain('Chrome 또는 Safari');

    const androidMsg = buildSpeechErrorMessage(
      { isInApp: true, appName: '라인', isKakaoTalk: false, platform: 'android', canOpenExternal: true },
      'playback-failed'
    );
    expect(androidMsg).toContain('라인');
    expect(androidMsg).toContain('Chrome에서 열어 주세요');

    const iosInAppMsg = buildSpeechErrorMessage(
      { isInApp: true, appName: '인스타그램', isKakaoTalk: false, platform: 'ios', canOpenExternal: false },
      'playback-failed'
    );
    expect(iosInAppMsg).toContain('인스타그램');
    expect(iosInAppMsg).toContain('Safari로 열기');

    const noVoiceMsg = buildSpeechErrorMessage(
      { isInApp: false, appName: null, isKakaoTalk: false, platform: 'other', canOpenExternal: false },
      'no-voice'
    );
    expect(noVoiceMsg).toContain('처음 눌렀다면');

    const failMsg = buildSpeechErrorMessage(
      { isInApp: false, appName: null, isKakaoTalk: false, platform: 'other', canOpenExternal: false },
      'playback-failed'
    );
    expect(failMsg).toContain('무음 스위치');
  });

  it('shows post-playback volume hint on first play or rapid same-phrase replay', () => {
    expect(
      shouldShowPostPlaybackVolumeHint({
        hasShownOnce: false,
        lastCompletedKey: null,
        lastCompletedAt: 0,
        currentKey: 'p1:normal',
        now: 1000,
      })
    ).toBe(true);

    expect(
      shouldShowPostPlaybackVolumeHint({
        hasShownOnce: true,
        lastCompletedKey: 'p1:normal',
        lastCompletedAt: 1000,
        currentKey: 'p2:normal',
        now: 2500,
      })
    ).toBe(false);

    expect(
      shouldShowPostPlaybackVolumeHint({
        hasShownOnce: true,
        lastCompletedKey: 'p1:normal',
        lastCompletedAt: 1000,
        currentKey: 'p1:normal',
        now: 9000,
      })
    ).toBe(true);

    expect(
      shouldShowPostPlaybackVolumeHint({
        hasShownOnce: true,
        lastCompletedKey: 'p1:normal',
        lastCompletedAt: 1000,
        currentKey: 'p1:normal',
        now: 9001,
      })
    ).toBe(false);
  });

  it('prioritizes enhanced and premium voices ahead of compact within local ja-JP', () => {
    expect(
      pickJapaneseVoiceIndex([
        {
          lang: 'ja-JP',
          localService: true,
          name: 'Kyoko',
          voiceURI: 'com.apple.voice.compact.ja-JP.Kyoko',
        },
        {
          lang: 'ja-JP',
          localService: true,
          name: 'Kyoko',
          voiceURI: 'com.apple.voice.enhanced.ja-JP.Kyoko',
        },
      ])
    ).toBe(1);

    expect(
      pickJapaneseVoiceIndex([
        {
          lang: 'ja-JP',
          localService: true,
          name: 'Kyoko',
          voiceURI: 'com.apple.voice.enhanced.ja-JP.Kyoko',
        },
        {
          lang: 'ja-JP',
          localService: true,
          name: 'Kyoko',
          voiceURI: 'com.apple.voice.premium.ja-JP.Kyoko',
        },
      ])
    ).toBe(1);
  });
});

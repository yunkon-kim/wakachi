export interface VoiceLike {
  lang: string;
  localService?: boolean;
  name?: string;
  voiceURI?: string;
}

export type MobilePlatform = 'android' | 'ios' | 'other';

export interface InAppBrowserInfo {
  isInApp: boolean;
  appName: string | null;
  isKakaoTalk: boolean;
  platform: MobilePlatform;
  canOpenExternal: boolean;
}

export type SpeechErrorKind = 'in-app' | 'no-voice' | 'playback-failed';

export interface SpeechState {
  activeKey: string | null;
  errorOwner: string | null;
  errorKind: SpeechErrorKind | null;
  errorMessage: string | null;
  hintOwner: string | null;
  hintMessage: string | null;
}

export interface SpeakJapaneseOptions {
  forceRestart?: boolean;
  onComplete?: () => void;
  onStop?: () => void;
}

export const VOLUME_HINT_CHECK =
  '소리가 안 들리면 기기 미디어 음량과 무음 스위치(iPhone 측면 버튼)를 확인해 주세요.';

export const DEFAULT_IN_APP_BROWSER_INFO: InAppBrowserInfo = {
  isInApp: false,
  appName: null,
  isKakaoTalk: false,
  platform: 'other',
  canOpenExternal: false,
};

export const INITIAL_SPEECH_STATE: SpeechState = {
  activeKey: null,
  errorOwner: null,
  errorKind: null,
  errorMessage: null,
  hintOwner: null,
  hintMessage: null,
};

/**
 * Shows the post-playback volume/silent-switch tip on the first play of a session
 * or whenever the user re-taps the same phrase within 8 seconds.
 */
export function shouldShowPostPlaybackVolumeHint(params: {
  hasShownOnce: boolean;
  lastCompletedKey: string | null;
  lastCompletedAt: number;
  currentKey: string;
  now: number;
}): boolean {
  if (!params.hasShownOnce) {
    return true;
  }
  return (
    params.lastCompletedKey === params.currentKey &&
    params.now - params.lastCompletedAt <= 8000
  );
}

/**
 * Detects common mobile in-app browsers where Web Speech API and PWA storage may be restricted.
 */
export function detectInAppBrowser(userAgent: string): InAppBrowserInfo {
  const platform: MobilePlatform = /android/i.test(userAgent)
    ? 'android'
    : /iphone|ipad|ipod/i.test(userAgent)
      ? 'ios'
      : 'other';

  let appName: string | null = null;
  let isKakaoTalk = false;

  if (/kakaotalk/i.test(userAgent)) {
    appName = '카카오톡';
    isKakaoTalk = true;
  } else if (/line\//i.test(userAgent)) {
    appName = '라인';
  } else if (/naver/i.test(userAgent)) {
    appName = '네이버';
  } else if (/instagram/i.test(userAgent)) {
    appName = '인스타그램';
  } else if (/fban|fbav|messenger/i.test(userAgent)) {
    appName = '페이스북/메신저';
  } else if (/band\//i.test(userAgent)) {
    appName = '밴드';
  } else if (/threads/i.test(userAgent)) {
    appName = '스레드';
  }

  const isInApp = appName !== null;
  const canOpenExternal = isKakaoTalk || (isInApp && platform === 'android');

  if (!isInApp) {
    return {
      isInApp: false,
      appName: null,
      isKakaoTalk: false,
      platform,
      canOpenExternal: false,
    };
  }

  return {
    isInApp: true,
    appName,
    isKakaoTalk,
    platform,
    canOpenExternal,
  };
}

let cachedUserAgent: string | null = null;
let cachedInAppInfo: InAppBrowserInfo = DEFAULT_IN_APP_BROWSER_INFO;

export function readInAppBrowserSnapshot(): InAppBrowserInfo {
  if (typeof navigator === 'undefined') {
    return DEFAULT_IN_APP_BROWSER_INFO;
  }
  const ua = navigator.userAgent || '';
  if (ua !== cachedUserAgent) {
    cachedUserAgent = ua;
    cachedInAppInfo = detectInAppBrowser(ua);
  }
  return cachedInAppInfo;
}

/**
 * Builds KakaoTalk's external browser launch deep link for the given page URL.
 */
export function buildKakaoExternalBrowserUrl(url: string): string {
  return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
}

/**
 * Builds a platform-appropriate external browser launch URL when supported.
 * KakaoTalk supports both Android and iOS; other Android in-app browsers use Chrome intent://.
 */
export function buildExternalBrowserUrl(url: string, inApp: InAppBrowserInfo): string | null {
  if (inApp.isKakaoTalk) {
    return buildKakaoExternalBrowserUrl(url);
  }
  if (inApp.isInApp && inApp.platform === 'android') {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return null;
      }
      const scheme = parsed.protocol.replace(':', '');
      const target = url.replace(/^https?:\/\//i, '');
      return `intent://${target}#Intent;scheme=${scheme};package=com.android.chrome;end`;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Builds a concise, actionable Korean error message tailored to the browser environment.
 */
export function buildSpeechErrorMessage(
  inApp: InAppBrowserInfo,
  reason: 'no-voice' | 'playback-failed'
): string {
  if (inApp.isKakaoTalk) {
    return '카카오톡 내 브라우저에서는 음성 재생이 제한됩니다. 아래 버튼이나 우측 메뉴에서 Chrome 또는 Safari로 열어 주세요.';
  }
  if (inApp.isInApp && inApp.platform === 'android') {
    return `${inApp.appName ?? '앱'} 내 브라우저에서는 음성 재생이 제한될 수 있습니다. 아래 버튼으로 Chrome에서 열어 주세요.`;
  }
  if (inApp.isInApp) {
    return `${inApp.appName ?? '앱'} 내 브라우저에서는 음성 재생이 제한될 수 있습니다. 우측 메뉴에서 'Safari로 열기'를 누르거나 주소를 복사해 Safari에서 열어 주세요.`;
  }
  if (reason === 'no-voice') {
    return '이 기기나 브라우저에서 일본어 음성을 찾지 못했습니다. 처음 눌렀다면 잠시 뒤 한 번 더 눌러 보시거나, Safari / Chrome / 삼성 인터넷에서 열어 주세요.';
  }
  return '음성 재생에 실패했습니다. 기기 음량과 무음 스위치(iPhone 측면 버튼)를 확인한 뒤 다시 눌러 주세요.';
}

function getVoiceQualityRank(voice: VoiceLike): number {
  const haystack = `${voice.voiceURI ?? ''} ${voice.name ?? ''}`.toLowerCase();
  if (haystack.includes('premium')) {
    return 3;
  }
  if (haystack.includes('enhanced') || haystack.includes('natural')) {
    return 2;
  }
  if (haystack.includes('compact') || haystack.includes('super-compact')) {
    return 0;
  }
  return 1;
}

/**
 * Picks the best Japanese voice index: prefers local ja-JP, then remote ja-JP, then any ja*,
 * and prefers higher-quality voices (premium > enhanced/natural > standard > compact) within
 * each tier.
 */
export function pickJapaneseVoiceIndex(voices: VoiceLike[]): number {
  let bestIdx = -1;
  let bestTier = -1;
  let bestQuality = -1;

  for (let i = 0; i < voices.length; i += 1) {
    const lang = voices[i].lang.toLowerCase().replace('_', '-');
    let tier = -1;
    if (lang === 'ja-jp') {
      tier = voices[i].localService ? 3 : 2;
    } else if (lang.startsWith('ja')) {
      tier = 1;
    }
    if (tier < 0) {
      continue;
    }
    const quality = getVoiceQualityRank(voices[i]);
    if (tier > bestTier || (tier === bestTier && quality > bestQuality)) {
      bestIdx = i;
      bestTier = tier;
      bestQuality = quality;
    }
  }

  return bestIdx;
}

/**
 * Replaces placeholder symbols so speech synthesis reads template phrases naturally.
 */
export function sanitizeJapaneseForSpeech(text: string): string {
  return text.replace(/[○△□]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const speechListeners = new Set<() => void>();
let speechState: SpeechState = INITIAL_SPEECH_STATE;
let startWatchdogTimer: number | null = null;
let hintClearTimer: number | null = null;
let pendingVoicesRetryCleanup: (() => void) | null = null;
let activeCallbacks: {
  key: string;
  onComplete?: () => void;
  onStop?: () => void;
} | null = null;
let hasShownVolumeHint = false;
let lastCompletedKey: string | null = null;
let lastCompletedAt = 0;

function clearStartWatchdog() {
  if (startWatchdogTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(startWatchdogTimer);
    startWatchdogTimer = null;
  }
}

function clearHintTimer() {
  if (hintClearTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(hintClearTimer);
    hintClearTimer = null;
  }
}

function clearVoicesRetry() {
  if (pendingVoicesRetryCleanup) {
    pendingVoicesRetryCleanup();
    pendingVoicesRetryCleanup = null;
  }
}

function notifySpeechListeners() {
  for (const listener of speechListeners) {
    listener();
  }
}

function updateSpeechState(next: SpeechState) {
  speechState = next;
  notifySpeechListeners();
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function hasJapaneseVoice(): boolean {
  if (!isSpeechSupported()) {
    return false;
  }
  return pickJapaneseVoiceIndex(window.speechSynthesis.getVoices()) >= 0;
}

export function subscribeSpeech(callback: () => void): () => void {
  speechListeners.add(callback);
  const handleVoicesChanged = () => {
    callback();
  };
  if (isSpeechSupported()) {
    // Pre-warm voice list so the first tap has voices ready on Chrome/Android/Safari.
    window.speechSynthesis.getVoices();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', handleVoicesChanged);
    }
  }
  return () => {
    speechListeners.delete(callback);
    if (isSpeechSupported() && typeof window.speechSynthesis.removeEventListener === 'function') {
      window.speechSynthesis.removeEventListener('voiceschanged', handleVoicesChanged);
    }
  };
}

export function readSpeechStateSnapshot(): SpeechState {
  return speechState;
}

export function clearSpeechFeedback(): void {
  clearHintTimer();
  if (
    speechState.errorOwner === null &&
    speechState.errorMessage === null &&
    speechState.hintOwner === null &&
    speechState.hintMessage === null
  ) {
    return;
  }
  updateSpeechState({
    ...speechState,
    errorOwner: null,
    errorKind: null,
    errorMessage: null,
    hintOwner: null,
    hintMessage: null,
  });
}

export function stopSpeech(): void {
  clearStartWatchdog();
  clearHintTimer();
  clearVoicesRetry();
  const prevCallbacks = activeCallbacks;
  activeCallbacks = null;
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
  if (
    speechState.activeKey !== null ||
    speechState.errorMessage !== null ||
    speechState.errorKind !== null ||
    speechState.hintMessage !== null
  ) {
    updateSpeechState(INITIAL_SPEECH_STATE);
  }
  prevCallbacks?.onStop?.();
}

export function speakJapanese(
  speechKey: string,
  ownerId: string,
  text: string,
  rate = 1.0,
  options?: SpeakJapaneseOptions
): void {
  if (!isSpeechSupported()) {
    return;
  }

  if (speechState.activeKey === speechKey && !options?.forceRestart) {
    stopSpeech();
    return;
  }

  clearStartWatchdog();
  clearHintTimer();
  clearVoicesRetry();
  const prevCallbacks = activeCallbacks;
  activeCallbacks = null;
  prevCallbacks?.onStop?.();

  const inAppInfo = readInAppBrowserSnapshot();
  const sanitizedText = sanitizeJapaneseForSpeech(text);
  const voices = window.speechSynthesis.getVoices();
  const voiceIdx = pickJapaneseVoiceIndex(voices);

  if (voices.length > 0 && voiceIdx === -1) {
    updateSpeechState({
      activeKey: null,
      errorOwner: ownerId,
      errorKind: inAppInfo.isInApp ? 'in-app' : 'no-voice',
      errorMessage: buildSpeechErrorMessage(inAppInfo, 'no-voice'),
      hintOwner: null,
      hintMessage: null,
    });
    options?.onStop?.();
    return;
  }

  activeCallbacks =
    options?.onComplete || options?.onStop
      ? {
          key: speechKey,
          onComplete: options.onComplete,
          onStop: options.onStop,
        }
      : null;

  // Avoid calling cancel() when idle, which can swallow the first utterance on Chromium.
  if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
    window.speechSynthesis.cancel();
  }

  let started = false;
  let retried = false;

  const createUtterance = (selectedVoice: SpeechSynthesisVoice | null) => {
    const utterance = new SpeechSynthesisUtterance(sanitizedText);
    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang || 'ja-JP';
    } else {
      utterance.lang = 'ja-JP';
    }
    utterance.rate = rate;

    utterance.onstart = () => {
      started = true;
      clearStartWatchdog();
      clearVoicesRetry();
      if (speechState.activeKey === speechKey) {
        updateSpeechState({
          activeKey: speechKey,
          errorOwner: null,
          errorKind: null,
          errorMessage: null,
          hintOwner: null,
          hintMessage: null,
        });
      }
    };

    utterance.onend = () => {
      clearStartWatchdog();
      clearVoicesRetry();
      if (speechState.activeKey !== speechKey) {
        return;
      }
      const now = Date.now();
      const keepHint = shouldShowPostPlaybackVolumeHint({
        hasShownOnce: hasShownVolumeHint,
        lastCompletedKey,
        lastCompletedAt,
        currentKey: speechKey,
        now,
      });
      lastCompletedKey = speechKey;
      lastCompletedAt = now;

      if (keepHint) {
        hasShownVolumeHint = true;
        updateSpeechState({
          activeKey: null,
          errorOwner: null,
          errorKind: null,
          errorMessage: null,
          hintOwner: ownerId,
          hintMessage: VOLUME_HINT_CHECK,
        });
        hintClearTimer = window.setTimeout(() => {
          hintClearTimer = null;
          if (speechState.activeKey === null && speechState.hintOwner === ownerId) {
            updateSpeechState(INITIAL_SPEECH_STATE);
          }
        }, 4500);
        if (activeCallbacks?.key === speechKey) {
          const cb = activeCallbacks;
          activeCallbacks = null;
          cb.onComplete?.();
        }
        return;
      }

      updateSpeechState(INITIAL_SPEECH_STATE);
      if (activeCallbacks?.key === speechKey) {
        const cb = activeCallbacks;
        activeCallbacks = null;
        cb.onComplete?.();
      }
    };

    utterance.onerror = (event) => {
      clearStartWatchdog();
      if (retried && (event.error === 'canceled' || event.error === 'interrupted')) {
        return;
      }
      clearVoicesRetry();
      if (speechState.activeKey !== speechKey) {
        return;
      }
      const cb = activeCallbacks?.key === speechKey ? activeCallbacks : null;
      if (cb) {
        activeCallbacks = null;
      }
      if (event.error === 'canceled' || event.error === 'interrupted') {
        updateSpeechState(INITIAL_SPEECH_STATE);
        cb?.onStop?.();
        return;
      }
      updateSpeechState({
        activeKey: null,
        errorOwner: ownerId,
        errorKind: inAppInfo.isInApp ? 'in-app' : 'playback-failed',
        errorMessage: buildSpeechErrorMessage(inAppInfo, 'playback-failed'),
        hintOwner: null,
        hintMessage: null,
      });
      cb?.onStop?.();
    };

    return utterance;
  };

  updateSpeechState({
    activeKey: speechKey,
    errorOwner: null,
    errorKind: null,
    errorMessage: null,
    hintOwner: null,
    hintMessage: null,
  });

  if (voiceIdx === -1) {
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      const handleColdVoicesChanged = () => {
        if (started || retried || speechState.activeKey !== speechKey) {
          clearVoicesRetry();
          return;
        }
        const loadedVoices = window.speechSynthesis.getVoices();
        const loadedIdx = pickJapaneseVoiceIndex(loadedVoices);
        clearVoicesRetry();
        if (loadedIdx >= 0) {
          retried = true;
          window.speechSynthesis.cancel();
          const retryUtterance = createUtterance(loadedVoices[loadedIdx]);
          window.speechSynthesis.speak(retryUtterance);
        }
      };
      window.speechSynthesis.addEventListener('voiceschanged', handleColdVoicesChanged);
      pendingVoicesRetryCleanup = () => {
        window.speechSynthesis.removeEventListener('voiceschanged', handleColdVoicesChanged);
      };
    }

    const watchdogDelay = inAppInfo.isInApp ? 1200 : 2500;
    startWatchdogTimer = window.setTimeout(() => {
      startWatchdogTimer = null;
      clearVoicesRetry();
      if (!started && speechState.activeKey === speechKey && !window.speechSynthesis.speaking) {
        const cb = activeCallbacks?.key === speechKey ? activeCallbacks : null;
        if (cb) {
          activeCallbacks = null;
        }
        window.speechSynthesis.cancel();
        updateSpeechState({
          activeKey: null,
          errorOwner: ownerId,
          errorKind: inAppInfo.isInApp ? 'in-app' : 'no-voice',
          errorMessage: buildSpeechErrorMessage(inAppInfo, 'no-voice'),
          hintOwner: null,
          hintMessage: null,
        });
        cb?.onStop?.();
      }
    }, watchdogDelay);
  }

  const initialUtterance = createUtterance(voiceIdx >= 0 ? voices[voiceIdx] : null);
  window.speechSynthesis.speak(initialUtterance);
}

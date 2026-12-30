export interface VoiceLike {
  lang: string;
  localService?: boolean;
  name?: string;
  voiceURI?: string;
}

export interface VoiceOption {
  id: string;
  label: string;
  localService: boolean;
}

export const VOICE_PREF_STORAGE_KEY = 'wakachi:voicePref';
export const VOICE_PREF_AUTO = 'auto';
export const VOICE_PREF_CYCLE = 'cycle';
export const EMPTY_VOICE_OPTIONS: VoiceOption[] = [];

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

export const VOLUME_HINT_PLAYING =
  '재생 중입니다. 소리가 안 들리면 기기 미디어 음량과 무음 스위치(iPhone 측면 버튼)를 확인해 주세요.';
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

/**
 * Picks the best Japanese voice index: prefers local ja-JP, then any ja-JP, then any ja*.
 */
export function pickJapaneseVoiceIndex(voices: VoiceLike[]): number {
  let remoteJaJp = -1;
  let anyJa = -1;

  for (let i = 0; i < voices.length; i += 1) {
    const lang = voices[i].lang.toLowerCase().replace('_', '-');
    if (lang === 'ja-jp') {
      if (voices[i].localService) {
        return i;
      }
      if (remoteJaJp === -1) {
        remoteJaJp = i;
      }
    } else if (lang.startsWith('ja') && anyJa === -1) {
      anyJa = i;
    }
  }

  return remoteJaJp !== -1 ? remoteJaJp : anyJa;
}

/**
 * Returns a stable identifier for a browser speech synthesis voice.
 */
export function getVoiceIdentifier(voice: VoiceLike): string {
  return voice.voiceURI?.trim() || voice.name?.trim() || '';
}

/**
 * Formats a browser speech voice name cleanly for compact mobile UI selectors.
 */
export function formatVoiceLabel(voice: VoiceLike): string {
  const raw = voice.name?.trim() || voice.voiceURI?.trim() || voice.lang || '일본어 음성';
  return raw
    .replace(/\s*\(Japanese\s*\(Japan\)\)\s*$/i, '')
    .replace(/\s*-\s*Japanese\s*\(Japan\)\s*$/i, '')
    .replace(/\s*\(ja[-_]JP\)\s*$/i, '')
    .replace(/\s*Japanese\s*\(Japan\)\s*$/i, '')
    .trim();
}

/**
 * Filters and orders all available Japanese voices (local ja-JP -> remote ja-JP -> other ja*),
 * deduplicating by stable voice identifier.
 */
export function listJapaneseVoices<T extends VoiceLike>(voices: T[]): T[] {
  const localJaJp: T[] = [];
  const remoteJaJp: T[] = [];
  const otherJa: T[] = [];
  const seen = new Set<string>();

  for (const voice of voices) {
    const lang = voice.lang.toLowerCase().replace('_', '-');
    if (!lang.startsWith('ja')) {
      continue;
    }
    const id = getVoiceIdentifier(voice);
    if (id && seen.has(id)) {
      continue;
    }
    if (id) {
      seen.add(id);
    }
    if (lang === 'ja-jp') {
      if (voice.localService) {
        localJaJp.push(voice);
      } else {
        remoteJaJp.push(voice);
      }
    } else {
      otherJa.push(voice);
    }
  }

  return [...localJaJp, ...remoteJaJp, ...otherJa];
}

/**
 * Resolves the index in the original `voices` array to use for a given preference
 * (`auto`, `cycle`, or a specific voice identifier) and returns the next cycle cursor.
 */
export function resolveJapaneseVoiceIndex(
  voices: VoiceLike[],
  preference: string,
  cycleCursor: number
): { index: number; nextCycleCursor: number } {
  const jaVoices = listJapaneseVoices(voices);
  if (jaVoices.length === 0) {
    return { index: -1, nextCycleCursor: 0 };
  }

  if (preference === VOICE_PREF_CYCLE) {
    const safeCursor = ((cycleCursor % jaVoices.length) + jaVoices.length) % jaVoices.length;
    const chosen = jaVoices[safeCursor];
    const index = voices.indexOf(chosen);
    return {
      index: index >= 0 ? index : pickJapaneseVoiceIndex(voices),
      nextCycleCursor: (safeCursor + 1) % jaVoices.length,
    };
  }

  if (preference && preference !== VOICE_PREF_AUTO) {
    const matchIdx = voices.findIndex((voice) => {
      const lang = voice.lang.toLowerCase().replace('_', '-');
      return lang.startsWith('ja') && getVoiceIdentifier(voice) === preference;
    });
    if (matchIdx >= 0) {
      return { index: matchIdx, nextCycleCursor: 0 };
    }
  }

  return { index: pickJapaneseVoiceIndex(voices), nextCycleCursor: 0 };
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
let voiceCycleCursor = 0;
let cachedVoicePrefRaw: string | null = null;
let cachedVoicePrefValue = VOICE_PREF_AUTO;
let cachedVoiceOptionsSig = '';
let cachedVoiceOptions: VoiceOption[] = EMPTY_VOICE_OPTIONS;

export function readVoicePreferenceSnapshot(): string {
  if (typeof window === 'undefined') {
    return VOICE_PREF_AUTO;
  }
  try {
    const raw = window.localStorage.getItem(VOICE_PREF_STORAGE_KEY);
    if (raw === cachedVoicePrefRaw) {
      return cachedVoicePrefValue;
    }
    cachedVoicePrefRaw = raw;
    cachedVoicePrefValue = raw && raw.trim().length > 0 ? raw.trim() : VOICE_PREF_AUTO;
    return cachedVoicePrefValue;
  } catch {
    return VOICE_PREF_AUTO;
  }
}

export function setVoicePreference(next: string): void {
  const normalized = next.trim().length > 0 ? next.trim() : VOICE_PREF_AUTO;
  voiceCycleCursor = 0;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(VOICE_PREF_STORAGE_KEY, normalized);
      cachedVoicePrefRaw = normalized;
    }
  } catch {
    // Ignore storage errors.
  }
  cachedVoicePrefValue = normalized;
  notifySpeechListeners();
}

export function readJapaneseVoicesSnapshot(): VoiceOption[] {
  if (!isSpeechSupported()) {
    return EMPTY_VOICE_OPTIONS;
  }
  const jaVoices = listJapaneseVoices(window.speechSynthesis.getVoices());
  if (jaVoices.length === 0) {
    return EMPTY_VOICE_OPTIONS;
  }
  const sig = jaVoices
    .map((v) => `${getVoiceIdentifier(v)}|${v.localService ? 1 : 0}`)
    .join(';;');
  if (sig === cachedVoiceOptionsSig) {
    return cachedVoiceOptions;
  }
  cachedVoiceOptionsSig = sig;
  cachedVoiceOptions = jaVoices.map((voice) => ({
    id: getVoiceIdentifier(voice),
    label: formatVoiceLabel(voice),
    localService: Boolean(voice.localService),
  }));
  return cachedVoiceOptions;
}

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
  const voicePref = readVoicePreferenceSnapshot();
  const resolvedVoice = resolveJapaneseVoiceIndex(voices, voicePref, voiceCycleCursor);
  const voiceIdx = resolvedVoice.index;
  if (voiceIdx >= 0 && voicePref === VOICE_PREF_CYCLE) {
    voiceCycleCursor = resolvedVoice.nextCycleCursor;
  }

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
          hintOwner: ownerId,
          hintMessage: VOLUME_HINT_PLAYING,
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
        const loadedPref = readVoicePreferenceSnapshot();
        const loadedResolved = resolveJapaneseVoiceIndex(
          loadedVoices,
          loadedPref,
          voiceCycleCursor
        );
        const loadedIdx = loadedResolved.index;
        clearVoicesRetry();
        if (loadedIdx >= 0) {
          if (loadedPref === VOICE_PREF_CYCLE) {
            voiceCycleCursor = loadedResolved.nextCycleCursor;
          }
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

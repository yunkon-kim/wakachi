export interface VoiceLike {
  lang: string;
  localService?: boolean;
  name?: string;
}

export interface SpeechState {
  activeKey: string | null;
  errorOwner: string | null;
  errorMessage: string | null;
}

export const INITIAL_SPEECH_STATE: SpeechState = {
  activeKey: null,
  errorOwner: null,
  errorMessage: null,
};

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
 * Replaces placeholder symbols so speech synthesis reads template phrases naturally.
 */
export function sanitizeJapaneseForSpeech(text: string): string {
  return text.replace(/[○△□]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const speechListeners = new Set<() => void>();
let speechState: SpeechState = INITIAL_SPEECH_STATE;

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
  if (isSpeechSupported() && typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', handleVoicesChanged);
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
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
  if (speechState.activeKey !== null || speechState.errorMessage !== null) {
    updateSpeechState(INITIAL_SPEECH_STATE);
  }
}

export function speakJapanese(
  speechKey: string,
  ownerId: string,
  text: string,
  rate = 1.0
): void {
  if (!isSpeechSupported()) {
    return;
  }

  if (speechState.activeKey === speechKey) {
    stopSpeech();
    return;
  }

  const voices = window.speechSynthesis.getVoices();
  const voiceIdx = pickJapaneseVoiceIndex(voices);
  if (voiceIdx === -1) {
    updateSpeechState({
      activeKey: null,
      errorOwner: ownerId,
      errorMessage:
        '이 기기나 브라우저에 일본어 음성(TTS)이 설치되어 있지 않습니다. 스마트폰(iOS/Android)이나 macOS/Windows 브라우저에서 바로 재생됩니다.',
    });
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(sanitizeJapaneseForSpeech(text));
  utterance.voice = voices[voiceIdx];
  utterance.lang = voices[voiceIdx].lang || 'ja-JP';
  utterance.rate = rate;

  updateSpeechState({
    activeKey: speechKey,
    errorOwner: null,
    errorMessage: null,
  });

  utterance.onend = () => {
    if (speechState.activeKey === speechKey) {
      updateSpeechState(INITIAL_SPEECH_STATE);
    }
  };

  utterance.onerror = (event) => {
    if (speechState.activeKey !== speechKey) {
      return;
    }
    if (event.error === 'canceled' || event.error === 'interrupted') {
      updateSpeechState(INITIAL_SPEECH_STATE);
      return;
    }
    updateSpeechState({
      activeKey: null,
      errorOwner: ownerId,
      errorMessage: '음성 재생에 실패했습니다. 기기 음량과 브라우저 오디오 권한을 확인해 주세요.',
    });
  };

  window.speechSynthesis.speak(utterance);
}

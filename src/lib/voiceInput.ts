export type VoiceInputLang = 'ko-KR' | 'ja-JP' | 'en-US';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type WindowWithSpeechRecognition = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as WindowWithSpeechRecognition;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isVoiceInputSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function mapVoiceErrorMessage(errorCode: string): string | null {
  switch (errorCode) {
    case 'aborted':
      return null;
    case 'not-allowed':
    case 'service-not-allowed':
      return '마이크 권한이 허용되지 않았습니다. 브라우저 주소창 설정에서 마이크를 허용해 주세요.';
    case 'no-speech':
      return '음성이 감지되지 않았습니다. 마이크 가까이에서 다시 말씀해 주세요.';
    case 'network':
      return '음성 인식에 인터넷 연결이 필요합니다. 연결 상태를 확인해 주세요.';
    case 'audio-capture':
      return '사용 가능한 마이크를 찾을 수 없습니다.';
    default:
      return '음성 인식을 시작하지 못했습니다. 잠시 후 다시 시도해 주세요.';
  }
}

export interface StartVoiceInputOptions {
  lang: VoiceInputLang;
  onResult: (transcript: string, isFinal: boolean) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}

export function startVoiceInput(options: StartVoiceInputOptions): { stop: () => void } | null {
  const Ctor = getSpeechRecognitionConstructor();
  if (!Ctor) {
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = options.lang;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let transcript = '';
    let isFinal = false;
    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      if (result && result.length > 0) {
        transcript += result[0].transcript;
      }
      if (result?.isFinal) {
        isFinal = true;
      }
    }
    options.onResult(transcript.trim(), isFinal);
  };

  recognition.onerror = (event) => {
    const message = mapVoiceErrorMessage(event.error);
    if (message) {
      options.onError(message);
    }
  };

  recognition.onend = () => {
    options.onEnd();
  };

  try {
    recognition.start();
  } catch {
    options.onError('음성 인식을 시작하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors if recognition already ended.
      }
    },
  };
}

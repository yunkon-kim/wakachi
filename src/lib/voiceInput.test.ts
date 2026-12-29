import { describe, expect, it } from 'vitest';
import { isVoiceInputSupported, mapVoiceErrorMessage } from '@/lib/voiceInput';

describe('voiceInput helpers', () => {
  it('returns false when window SpeechRecognition is unavailable (SSR / Node)', () => {
    expect(isVoiceInputSupported()).toBe(false);
  });

  it('maps recognition error codes to clear Korean messages', () => {
    expect(mapVoiceErrorMessage('aborted')).toBeNull();
    expect(mapVoiceErrorMessage('not-allowed')).toContain('마이크 권한');
    expect(mapVoiceErrorMessage('service-not-allowed')).toContain('마이크 권한');
    expect(mapVoiceErrorMessage('no-speech')).toContain('음성이 감지되지');
    expect(mapVoiceErrorMessage('network')).toContain('인터넷 연결');
    expect(mapVoiceErrorMessage('audio-capture')).toContain('마이크를 찾을 수');
    expect(mapVoiceErrorMessage('unknown-error')).toContain('다시 시도');
  });
});

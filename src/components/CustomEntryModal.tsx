'use client';

import { Mic, Scissors, Sparkles, Square, Volume2, X } from 'lucide-react';
import {
  type ClipboardEvent,
  type FormEvent,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { ChunkDisplay } from '@/components/ChunkDisplay';
import { Button } from '@/components/ui/button';
import {
  buildChunksFromCustomEntry,
  type CustomEntry,
  type CustomEntryInput,
} from '@/lib/customEntries';
import {
  autoSpaceJapanese,
  cleanPastedLine,
  kanaToKoreanPronunciation,
  parseSmartCustomEntry,
  QUICK_NOTE_PRESETS,
  toggleCustomPauseBetween,
} from '@/lib/japaneseAssist';
import { speakJapanese, stopSpeech } from '@/lib/speech';
import { cn } from '@/lib/utils';
import { isVoiceInputSupported, startVoiceInput, type VoiceInputLang } from '@/lib/voiceInput';
import { joinSpeechJapanese } from '@/lib/wakachi';

const PREVIEW_SPEECH_KEY = 'custom-entry-preview';
const PREVIEW_OWNER_KEY = 'custom-entry-modal';
const FORM_ID = 'custom-entry-form';
const STORAGE_KEY_ENTRY_TAB = 'wakachi:customEntryTab';
const EXAMPLE_PREVIEW_CHUNKS = buildChunksFromCustomEntry({
  jp: 'お水(みず)を ください。',
  koPron: '오미즈오 쿠다사이',
});

type EntryTab = 'direct' | 'smart';

function readInitialEntryTab(isEditing: boolean): EntryTab {
  if (isEditing || typeof window === 'undefined') {
    return 'direct';
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_ENTRY_TAB);
    return saved === 'smart' ? 'smart' : 'direct';
  } catch {
    return 'direct';
  }
}

function writePreferredEntryTab(tab: EntryTab) {
  try {
    window.localStorage.setItem(STORAGE_KEY_ENTRY_TAB, tab);
  } catch {
    // Ignore storage errors.
  }
}

function subscribeNoop() {
  return () => {};
}

export interface CustomEntryModalProps {
  open: boolean;
  editingEntry: CustomEntry | null;
  speechSupported?: boolean;
  activeSpeechKey?: string | null;
  isOnline?: boolean;
  onClose: () => void;
  onSave: (input: CustomEntryInput, editingId: string | null) => void;
}

export function CustomEntryModal({
  open,
  editingEntry,
  speechSupported = false,
  activeSpeechKey = null,
  isOnline = true,
  onClose,
  onSave,
}: CustomEntryModalProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        stopSpeech();
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <CustomEntryDialog
      key={`${editingEntry?.id ?? 'new'}:${open ? 'open' : 'closed'}`}
      editingEntry={editingEntry}
      speechSupported={speechSupported}
      activeSpeechKey={activeSpeechKey}
      isOnline={isOnline}
      onClose={() => {
        stopSpeech();
        onClose();
      }}
      onSave={onSave}
    />
  );
}

interface CustomEntryDialogProps {
  editingEntry: CustomEntry | null;
  speechSupported: boolean;
  activeSpeechKey: string | null;
  isOnline: boolean;
  onClose: () => void;
  onSave: (input: CustomEntryInput, editingId: string | null) => void;
}

function CustomEntryDialog({
  editingEntry,
  speechSupported,
  activeSpeechKey,
  isOnline,
  onClose,
  onSave,
}: CustomEntryDialogProps) {
  const [activeTab, setActiveTab] = useState<EntryTab>(() =>
    readInitialEntryTab(Boolean(editingEntry))
  );
  const [ko, setKo] = useState(editingEntry?.ko ?? '');
  const [jp, setJp] = useState(editingEntry?.jp ?? '');
  const [koPron, setKoPron] = useState(editingEntry?.koPron ?? '');
  const [smartText, setSmartText] = useState(() =>
    editingEntry ? [editingEntry.jp.trim(), editingEntry.ko.trim()].filter(Boolean).join('\n') : ''
  );
  const [note, setNote] = useState(editingEntry?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [pronNotice, setPronNotice] = useState<string | null>(null);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [listeningField, setListeningField] = useState<'ko' | 'jp' | null>(null);
  const [savedCount, setSavedCount] = useState(0);

  const voiceSessionRef = useRef<{ stop: () => void } | null>(null);
  const koInputRef = useRef<HTMLInputElement | null>(null);
  const smartTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const voiceSupported = useSyncExternalStore(
    subscribeNoop,
    isVoiceInputSupported,
    () => false
  );

  useEffect(() => {
    return () => {
      voiceSessionRef.current?.stop();
      voiceSessionRef.current = null;
    };
  }, []);

  const hasJapanese = jp.trim().length > 0;
  const previewChunks = hasJapanese ? buildChunksFromCustomEntry({ jp, koPron }) : [];
  const isPlayingPreview = activeSpeechKey === PREVIEW_SPEECH_KEY;

  function stopActiveVoice() {
    voiceSessionRef.current?.stop();
    voiceSessionRef.current = null;
    setListeningField(null);
  }

  function handleVoiceToggle(field: 'ko' | 'jp', lang: VoiceInputLang) {
    if (listeningField === field) {
      stopActiveVoice();
      return;
    }

    stopActiveVoice();
    setVoiceNotice(null);

    if (!isOnline) {
      setVoiceNotice('음성 입력은 인터넷 연결이 필요합니다.');
      return;
    }

    setListeningField(field);
    const session = startVoiceInput({
      lang,
      onResult: (transcript) => {
        if (!transcript) return;
        if (field === 'ko') {
          setKo(transcript);
        } else {
          setJp(transcript);
        }
        setError(null);
        setPasteNotice(null);
      },
      onEnd: () => {
        voiceSessionRef.current = null;
        setListeningField(null);
      },
      onError: (message) => {
        setVoiceNotice(message);
        voiceSessionRef.current = null;
        setListeningField(null);
      },
    });

    if (!session) {
      setListeningField(null);
      return;
    }

    voiceSessionRef.current = session;
  }

  function handleAutoSpace() {
    if (!hasJapanese) return;
    const next = autoSpaceJapanese(jp);
    setJp(next);
    setError(null);
  }

  function handleSmartPaste(
    event: ClipboardEvent<HTMLInputElement>,
    currentValue: string,
    setter: (next: string) => void
  ) {
    const pasted = event.clipboardData.getData('text');
    if (!pasted) return;
    const cleaned = cleanPastedLine(pasted);
    if (cleaned === pasted) return;
    event.preventDefault();
    const input = event.currentTarget;
    const start = input.selectionStart ?? currentValue.length;
    const end = input.selectionEnd ?? currentValue.length;
    setter(currentValue.slice(0, start) + cleaned + currentValue.slice(end));
    setPasteNotice('붙여 넣은 앞쪽 목록 기호를 자동으로 정리했습니다.');
    if (error) setError(null);
  }

  function handleSwitchTab(nextTab: EntryTab) {
    if (nextTab === activeTab) return;
    stopActiveVoice();
    if (nextTab === 'smart') {
      // Populate textarea from current fields without overwriting manual koPron edits.
      setSmartText([jp.trim(), ko.trim()].filter(Boolean).join('\n'));
    }
    setActiveTab(nextTab);
    setError(null);
  }

  function handleSmartTextChange(next: string) {
    setSmartText(next);
    if (error) setError(null);
    if (pronNotice) setPronNotice(null);
    if (pasteNotice) setPasteNotice(null);

    if (!next.trim()) {
      setKo('');
      setJp('');
      setKoPron('');
      return;
    }

    const parsed = parseSmartCustomEntry(next);
    setKo(parsed.ko);
    setJp(parsed.jp);
    setKoPron(parsed.koPron);
  }

  function handleClearSmartText() {
    setSmartText('');
    setKo('');
    setJp('');
    setKoPron('');
    setError(null);
    setPronNotice(null);
    setPasteNotice(null);
    smartTextareaRef.current?.focus();
  }

  function handleClearPronunciation() {
    setKoPron('');
    setPronNotice(null);
    setPasteNotice(null);
  }

  function handleAutoFillPronunciation() {
    if (!hasJapanese) return;
    const result = kanaToKoreanPronunciation(jp);
    setKoPron(result.text);
    setPronNotice(
      result.hasKanji
        ? '가나 부분을 자동 변환했습니다. 한자 부분 발음만 가볍게 다듬어 주세요.'
        : null
    );
  }

  function handleTogglePauseAt(chunkIndex: number) {
    const updated = toggleCustomPauseBetween(jp, koPron, chunkIndex);
    setJp(updated.jp);
    setKoPron(updated.koPron);
  }

  function saveCurrentEntry(keepOpen: boolean) {
    if (!ko.trim() || !jp.trim()) {
      setError('한국어 뜻과 일본어를 모두 입력해 주세요.');
      return;
    }
    stopActiveVoice();
    stopSpeech();
    if (!editingEntry) {
      writePreferredEntryTab(activeTab);
    }
    onSave(
      {
        ko: ko.trim(),
        jp: jp.trim(),
        koPron: koPron.trim(),
        note: note.trim(),
      },
      editingEntry?.id ?? null
    );

    if (keepOpen && !editingEntry) {
      setSavedCount((prev) => prev + 1);
      setKo('');
      setJp('');
      setKoPron('');
      setSmartText('');
      setError(null);
      setPronNotice(null);
      setPasteNotice(null);
      setVoiceNotice(null);
      if (activeTab === 'smart') {
        smartTextareaRef.current?.focus();
      } else {
        koInputRef.current?.focus();
      }
    } else {
      onClose();
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveCurrentEntry(false);
  }

  function handleClose() {
    stopActiveVoice();
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingEntry ? '표현 수정' : '표현 직접 추가'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-4"
      onClick={handleClose}
    >
      <div
        className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-950 shadow-lg dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 sm:max-h-[90vh]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="shrink-0 border-b border-neutral-100 px-4 py-3.5 dark:border-neutral-800 sm:px-6 sm:py-4">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold leading-tight">
                  {editingEntry ? '내 표현 수정' : '내 표현 직접 추가'}
                </h2>
                {savedCount > 0 && (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {savedCount}개 저장됨
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                뜻과 일본어만 넣어도 저장되며, 메모장의 체크박스나 번호 같은 목록 기호는 붙여넣기 시
                자동 정리됩니다.
              </p>
            </div>
            <Button variant="ghost" size="icon" onClick={handleClose} aria-label="닫기">
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <form
          id={FORM_ID}
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6"
        >
          <div
            role="tablist"
            aria-label="입력 방식 선택"
            className="grid grid-cols-2 gap-1 rounded-lg border border-neutral-200 bg-neutral-100 p-1 dark:border-neutral-800 dark:bg-neutral-950"
          >
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === 'direct'}
              onClick={() => handleSwitchTab('direct')}
              className={cn(
                'min-h-9 touch-manipulation rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                activeTab === 'direct'
                  ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-800 dark:text-neutral-50'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100'
              )}
            >
              직접 입력
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === 'smart'}
              onClick={() => handleSwitchTab('smart')}
              className={cn(
                'min-h-9 touch-manipulation rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                activeTab === 'smart'
                  ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-800 dark:text-neutral-50'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100'
              )}
            >
              스마트 입력
            </button>
          </div>

          {activeTab === 'smart' ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="custom-entry-smart"
                    className="block text-sm font-medium text-neutral-800 dark:text-neutral-200"
                  >
                    한 번에 붙여넣기
                  </label>
                  <button
                    type="button"
                    disabled={!smartText}
                    onClick={handleClearSmartText}
                    className="inline-flex min-h-7 shrink-0 touch-manipulation items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                    비우기
                  </button>
                </div>
                <textarea
                  ref={smartTextareaRef}
                  id="custom-entry-smart"
                  rows={4}
                  value={smartText}
                  onChange={(event) => handleSmartTextChange(event.target.value)}
                  placeholder={'これを一（ひと）つお願（ねが）いします。\n이거 하나 부탁드립니다.'}
                  className="w-full resize-none rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base leading-relaxed text-neutral-950 placeholder:text-neutral-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-border dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
                <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                  일본어와 한국어 뜻을 순서 상관없이 붙여 넣으면 자동으로 나뉩니다. 한자(히라가나)는
                  발음/읽기에도 그대로 들어갑니다.
                </p>
                <p className="text-xs leading-relaxed text-neutral-400 dark:text-neutral-500">
                  팁: 스마트폰의 텍스트 스캔을 이용해 붙여 넣어 보세요. (예: 사진/갤러리에서 글자
                  길게 누르기)
                </p>
              </div>

              {(ko || jp) && (
                <div className="space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="font-medium text-neutral-500 dark:text-neutral-400">자동 인식 결과</p>
                  <div className="space-y-1.5">
                    <div className="flex items-start gap-2">
                      <span className="w-16 shrink-0 font-medium text-neutral-500 dark:text-neutral-400">
                        한국어 뜻
                      </span>
                      <span
                        className={cn(
                          'min-w-0 flex-1 break-words',
                          ko
                            ? 'text-neutral-900 dark:text-neutral-100'
                            : 'text-neutral-400 dark:text-neutral-500'
                        )}
                      >
                        {ko || '입력 없음'}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-16 shrink-0 font-medium text-neutral-500 dark:text-neutral-400">
                        일본어
                      </span>
                      <span
                        className={cn(
                          'min-w-0 flex-1 break-words',
                          jp
                            ? 'text-neutral-900 dark:text-neutral-100'
                            : 'text-neutral-400 dark:text-neutral-500'
                        )}
                      >
                        {jp || '입력 없음'}
                      </span>
                    </div>
                    <div className="space-y-1.5 border-t border-neutral-200/80 pt-2 dark:border-neutral-800">
                      <div className="flex items-start gap-2">
                        <span className="w-16 shrink-0 font-medium text-neutral-500 dark:text-neutral-400">
                          발음/읽기
                        </span>
                        <span
                          className={cn(
                            'min-w-0 flex-1 break-words',
                            koPron
                              ? 'text-neutral-900 dark:text-neutral-100'
                              : 'text-neutral-400 dark:text-neutral-500'
                          )}
                        >
                          {koPron || '비어 있음'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={koPron.length === 0}
                          onClick={handleClearPronunciation}
                          className="inline-flex min-h-7 shrink-0 touch-manipulation items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                          지우기
                        </button>
                        <button
                          type="button"
                          disabled={!hasJapanese}
                          onClick={handleAutoFillPronunciation}
                          className="inline-flex min-h-7 shrink-0 touch-manipulation items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                          발음 자동 채우기
                        </button>
                      </div>
                      {pronNotice && (
                        <p className="text-xs text-amber-700 dark:text-amber-400">{pronNotice}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="custom-entry-ko"
                    className="block text-sm font-medium text-neutral-800 dark:text-neutral-200"
                  >
                    한국어 뜻 <span className="text-red-600 dark:text-red-400">*</span>
                  </label>

                  {voiceSupported && (
                    <button
                      type="button"
                      onClick={() => handleVoiceToggle('ko', 'ko-KR')}
                      aria-pressed={listeningField === 'ko'}
                      aria-label="한국어 뜻 음성 입력"
                      className={cn(
                        'inline-flex min-h-7 shrink-0 touch-manipulation items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors',
                        listeningField === 'ko'
                          ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300'
                          : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                      )}
                    >
                      {listeningField === 'ko' ? (
                        <>
                          <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                          중지
                        </>
                      ) : (
                        <>
                          <Mic className="h-3 w-3" aria-hidden="true" />
                          음성
                        </>
                      )}
                    </button>
                  )}
                </div>
                <input
                  ref={koInputRef}
                  id="custom-entry-ko"
                  type="text"
                  value={ko}
                  onPaste={(event) => handleSmartPaste(event, ko, setKo)}
                  onChange={(event) => {
                    setKo(event.target.value);
                    if (error) setError(null);
                    if (pasteNotice) setPasteNotice(null);
                  }}
                  placeholder="예: 물 한 잔 더 주세요."
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-neutral-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-border dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="custom-entry-jp"
                    className="block shrink-0 text-sm font-medium text-neutral-800 dark:text-neutral-200"
                  >
                    일본어 <span className="text-red-600 dark:text-red-400">*</span>
                  </label>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!hasJapanese}
                      onClick={handleAutoSpace}
                      className="inline-flex min-h-7 touch-manipulation items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    >
                      <Scissors className="h-3 w-3 shrink-0" aria-hidden="true" />
                      띄어쓰기 적용
                    </button>

                    {voiceSupported && (
                      <button
                        type="button"
                        onClick={() => handleVoiceToggle('jp', 'ja-JP')}
                        aria-pressed={listeningField === 'jp'}
                        aria-label="일본어 음성 입력"
                        className={cn(
                          'inline-flex min-h-7 shrink-0 touch-manipulation items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors',
                          listeningField === 'jp'
                            ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300'
                            : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                        )}
                      >
                        {listeningField === 'jp' ? (
                          <>
                            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                            중지
                          </>
                        ) : (
                          <>
                            <Mic className="h-3 w-3 shrink-0" aria-hidden="true" />
                            음성
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
                <input
                  id="custom-entry-jp"
                  type="text"
                  value={jp}
                  onPaste={(event) => handleSmartPaste(event, jp, setJp)}
                  onChange={(event) => {
                    setJp(event.target.value);
                    if (error) setError(null);
                    if (pasteNotice) setPasteNotice(null);
                  }}
                  placeholder="예: お水(みず)を もう一杯(いっぱい) ください。"
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-neutral-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-border dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
                <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                  스페이스로 띄어 쓰면 상자로 나뉘고, 한자(히라가나)는 위에 한자 읽기(후리가나)로
                  표시됩니다.
                </p>
                {pasteNotice && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">{pasteNotice}</p>
                )}
              </div>

              {voiceNotice && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                  {voiceNotice}
                </p>
              )}
            </>
          )}

          {hasJapanese ? (
            <div className="space-y-2.5 rounded-lg border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  미리 보기
                </p>
                {speechSupported && (
                  <Button
                    type="button"
                    variant={isPlayingPreview ? 'default' : 'outline'}
                    size="sm"
                    onClick={() =>
                      speakJapanese(
                        PREVIEW_SPEECH_KEY,
                        PREVIEW_OWNER_KEY,
                        joinSpeechJapanese(previewChunks),
                        0.95
                      )
                    }
                  >
                    {isPlayingPreview ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        중지
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        들어 보기
                      </>
                    )}
                  </Button>
                )}
              </div>
              <ChunkDisplay
                chunks={previewChunks}
                showSpacing
                showPause
                showFurigana
                showPronunciation={koPron.trim().length > 0}
                showGloss={false}
              />
              {previewChunks.length >= 2 && (
                <div className="space-y-1.5 border-t border-neutral-200/80 pt-2 dark:border-neutral-800">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">쉼 위치</p>
                  <div className="flex flex-wrap gap-1.5">
                    {previewChunks.slice(0, -1).map((chunk, idx) => {
                      const active = Boolean(chunk.pauseAfter);
                      return (
                        <button
                          key={`${chunk.jp}:${idx}`}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleTogglePauseAt(idx)}
                          className={cn(
                            'min-h-7 touch-manipulation rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
                            active
                              ? 'border border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : 'border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800'
                          )}
                        >
                          {chunk.jp} 뒤 {active ? '쉼 해제' : '쉼'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2 rounded-lg border border-dashed border-neutral-200 bg-neutral-50/70 p-3 dark:border-neutral-800 dark:bg-neutral-950/60">
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                미리 보기 예시: <span className="font-mono">お水(みず)を ください。</span>
              </p>
              <ChunkDisplay
                chunks={EXAMPLE_PREVIEW_CHUNKS}
                showSpacing
                showPause={false}
                showFurigana
                showPronunciation
                showGloss={false}
              />
            </div>
          )}

          <div className="space-y-4 border-t border-neutral-100 pt-3 dark:border-neutral-800">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">선택 입력</p>

            {activeTab === 'direct' && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="custom-entry-pron"
                    className="block text-sm font-medium text-neutral-800 dark:text-neutral-200"
                  >
                    발음 / 읽기 <span className="text-xs font-normal text-neutral-500">(선택)</span>
                  </label>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={koPron.length === 0}
                      onClick={handleClearPronunciation}
                      className="inline-flex min-h-7 shrink-0 touch-manipulation items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    >
                      <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                      지우기
                    </button>
                    <button
                      type="button"
                      disabled={!hasJapanese}
                      onClick={handleAutoFillPronunciation}
                      className="inline-flex min-h-7 shrink-0 touch-manipulation items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    >
                      <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                      발음 자동 채우기
                    </button>
                  </div>
                </div>
                <input
                  id="custom-entry-pron"
                  type="text"
                  value={koPron}
                  onPaste={(event) => handleSmartPaste(event, koPron, setKoPron)}
                  onChange={(event) => {
                    setKoPron(event.target.value);
                    if (pronNotice) setPronNotice(null);
                    if (pasteNotice) setPasteNotice(null);
                  }}
                  placeholder="예: 오미즈오 모-잇빠이 쿠다사이 (또는 일본어 읽기)"
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-neutral-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-border dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
                {pronNotice ? (
                  <p className="text-xs text-amber-700 dark:text-amber-400">{pronNotice}</p>
                ) : (
                  <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                    한국어 발음(장음 -)이나 일본어 읽기를 자유롭게 적거나 비워 둘 수 있습니다.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="custom-entry-note"
                className="block text-sm font-medium text-neutral-800 dark:text-neutral-200"
              >
                메모 / 상황 <span className="text-xs font-normal text-neutral-500">(선택)</span>
              </label>
              <input
                id="custom-entry-note"
                type="text"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="예: 식당, 출장 회식, 일본어 과외"
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-neutral-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-border dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {QUICK_NOTE_PRESETS.map((preset) => {
                  const active = note.trim() === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setNote(active ? '' : preset)}
                      className={cn(
                        'min-h-7 touch-manipulation rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
                        active
                          ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                          : 'border border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800'
                      )}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </p>
          )}
        </form>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-neutral-100 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900 sm:px-6">
          {editingEntry ? (
            <>
              <Button type="button" variant="ghost" onClick={handleClose}>
                취소
              </Button>
              <Button type="submit" form={FORM_ID}>
                수정 저장
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => saveCurrentEntry(true)}>
                계속 추가
              </Button>
              <Button type="submit" form={FORM_ID}>
                추가하기
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

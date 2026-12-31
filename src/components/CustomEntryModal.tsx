'use client';

import {
  Camera,
  ImagePlus,
  Loader2,
  Mic,
  RotateCcw,
  Scissors,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  type ChangeEvent,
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
  extractTextFromImage,
  isOcrModelReady,
  type OcrCandidatePair,
  type OcrPairParseResult,
  type OcrProgress,
  parseOcrCandidatePairs,
  warmOcrWorker,
} from '@/lib/imageOcr';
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
  onSaveMany?: (inputs: CustomEntryInput[]) => number;
}

export function CustomEntryModal({
  open,
  editingEntry,
  speechSupported = false,
  activeSpeechKey = null,
  isOnline = true,
  onClose,
  onSave,
  onSaveMany,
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
      onSaveMany={onSaveMany}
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
  onSaveMany?: (inputs: CustomEntryInput[]) => number;
}

function CustomEntryDialog({
  editingEntry,
  speechSupported,
  activeSpeechKey,
  isOnline,
  onClose,
  onSave,
  onSaveMany,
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
  const [pendingOcrImage, setPendingOcrImage] = useState<{
    file: File;
    previewUrl: string;
  } | null>(null);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrProgress | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrBackupText, setOcrBackupText] = useState<string | null>(null);
  const [ocrReview, setOcrReview] = useState<OcrPairParseResult | null>(null);
  const [selectedOcrPairIds, setSelectedOcrPairIds] = useState<string[]>([]);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);
  const [webcamOpen, setWebcamOpen] = useState(false);
  const [webcamStarting, setWebcamStarting] = useState(false);

  const voiceSessionRef = useRef<{ stop: () => void } | null>(null);
  const ocrAbortRef = useRef<AbortController | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const webcamVideoRef = useRef<HTMLVideoElement | null>(null);
  const webcamReqIdRef = useRef(0);
  const mountedRef = useRef(true);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const koInputRef = useRef<HTMLInputElement | null>(null);
  const smartTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const voiceSupported = useSyncExternalStore(
    subscribeNoop,
    isVoiceInputSupported,
    () => false
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      voiceSessionRef.current?.stop();
      voiceSessionRef.current = null;
      ocrAbortRef.current?.abort();
      ocrAbortRef.current = null;
      if (webcamStreamRef.current) {
        for (const track of webcamStreamRef.current.getTracks()) {
          track.stop();
        }
        webcamStreamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!webcamOpen) return;
    const video = webcamVideoRef.current;
    const stream = webcamStreamRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => {
      // Autoplay fallback ignored for muted inline camera preview.
    });
  }, [webcamOpen]);

  useEffect(() => {
    if (!pendingOcrImage) return;
    const url = pendingOcrImage.previewUrl;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [pendingOcrImage]);

  useEffect(() => {
    if (activeTab === 'smart' && isOcrModelReady()) {
      warmOcrWorker();
    }
  }, [activeTab]);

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
    stopWebcam();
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
    setOcrError(null);
    setOcrBackupText(null);
    setOcrReview(null);
    setSelectedOcrPairIds([]);
    setBatchNotice(null);
    smartTextareaRef.current?.focus();
  }

  function applySingleOcrPair(pair: OcrCandidatePair) {
    const combined = [pair.jp, pair.ko].filter(Boolean).join('\n');
    if (smartText.trim().length > 0 && smartText !== combined) {
      setOcrBackupText(smartText);
    }
    setSmartText(combined);
    setKo(pair.ko);
    setJp(pair.jp);
    setKoPron(pair.koPron);
    setError(null);
    setPronNotice(null);
    setPasteNotice(null);
    setOcrReview(null);
    setSelectedOcrPairIds([]);
  }

  function handleToggleOcrPair(id: string) {
    setSelectedOcrPairIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleToggleAllOcrPairs() {
    if (!ocrReview) return;
    const allSelected = selectedOcrPairIds.length === ocrReview.pairs.length;
    setSelectedOcrPairIds(allSelected ? [] : ocrReview.pairs.map((pair) => pair.id));
  }

  function handleApplySelectedOcrPairs() {
    if (!ocrReview) return;
    const selected = ocrReview.pairs.filter((pair) => selectedOcrPairIds.includes(pair.id));
    if (selected.length === 0) return;

    if (selected.length === 1) {
      applySingleOcrPair(selected[0]);
      setBatchNotice(null);
      return;
    }

    if (editingEntry || !onSaveMany) {
      return;
    }

    const added = onSaveMany(
      selected.map((pair) => ({
        ko: pair.ko,
        jp: pair.jp,
        koPron: pair.koPron,
        note: note.trim(),
      }))
    );
    if (added > 0) {
      if (!editingEntry) {
        writePreferredEntryTab(activeTab);
      }
      setSavedCount((prev) => prev + added);
      setBatchNotice(`${added}개 표현을 내 표현에 추가했습니다.`);
    }
    setOcrReview(null);
    setSelectedOcrPairIds([]);
  }

  function handleUseRawOcrText() {
    if (!ocrReview) return;
    const rawText = ocrReview.rawText;
    if (smartText.trim().length > 0 && smartText !== rawText) {
      setOcrBackupText(smartText);
    }
    setOcrReview(null);
    setSelectedOcrPairIds([]);
    setBatchNotice(null);
    handleSmartTextChange(rawText);
  }

  function cancelOcr() {
    ocrAbortRef.current?.abort();
    ocrAbortRef.current = null;
    setOcrRunning(false);
    setOcrProgress(null);
  }

  async function runOcrOnFile(file: File) {
    ocrAbortRef.current?.abort();
    const controller = new AbortController();
    ocrAbortRef.current = controller;

    setOcrRunning(true);
    setOcrError(null);
    setOcrProgress({ status: '이미지 정리 중...', progress: 0.05 });

    try {
      const text = await extractTextFromImage(file, {
        signal: controller.signal,
        onProgress: (next) => {
          if (!controller.signal.aborted) {
            setOcrProgress(next);
          }
        },
      });
      if (controller.signal.aborted) return;

      if (!text) {
        setOcrError(
          '사진에서 글자를 찾지 못했습니다. 글자가 더 선명하게 보이도록 찍거나 확대해 주세요.'
        );
        return;
      }

      setPendingOcrImage(null);
      setBatchNotice(null);
      const parsed = parseOcrCandidatePairs(text);

      // Fast path: 1 clean pair with no surrounding noise fills smart input directly.
      if (parsed.pairs.length === 1 && parsed.ignoredLines.length === 0) {
        applySingleOcrPair(parsed.pairs[0]);
        return;
      }

      // Multi-sentence or noisy capture: let the user pick which candidate pairs to add.
      if (parsed.pairs.length >= 2 || (parsed.pairs.length === 1 && parsed.ignoredLines.length > 0)) {
        setOcrReview(parsed);
        setSelectedOcrPairIds(parsed.pairs.map((pair) => pair.id));
        return;
      }

      // Fallback: no clear JP/KO pairs found, paste raw recognized text for manual editing.
      setOcrReview(null);
      setSelectedOcrPairIds([]);
      if (smartText.trim().length > 0 && smartText !== text) {
        setOcrBackupText(smartText);
      }
      handleSmartTextChange(text);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setOcrError(
        '사진 인식 중 문제가 발생했습니다. 네트워크 연결이나 이미지를 확인해 주세요.'
      );
    } finally {
      if (ocrAbortRef.current === controller) {
        ocrAbortRef.current = null;
      }
      setOcrRunning(false);
      setOcrProgress(null);
    }
  }

  function stopWebcam() {
    webcamReqIdRef.current += 1;
    if (webcamStreamRef.current) {
      for (const track of webcamStreamRef.current.getTracks()) {
        track.stop();
      }
      webcamStreamRef.current = null;
    }
    if (mountedRef.current) {
      if (webcamVideoRef.current) {
        webcamVideoRef.current.srcObject = null;
      }
      setWebcamOpen(false);
      setWebcamStarting(false);
    }
  }

  function handleSelectedOcrFile(file: File) {
    setOcrError(null);
    if (isOcrModelReady()) {
      setPendingOcrImage(null);
      void runOcrOnFile(file);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setPendingOcrImage({ file, previewUrl });
  }

  function handleOcrFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    stopWebcam();
    handleSelectedOcrFile(file);
  }

  async function handleCameraButtonClick() {
    setOcrError(null);

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    if (isCoarsePointer) {
      cameraInputRef.current?.click();
      return;
    }

    if (webcamOpen) {
      stopWebcam();
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setOcrError('이 브라우저에서는 카메라 촬영을 지원하지 않습니다. 사진 선택을 이용해 주세요.');
      return;
    }

    const reqId = webcamReqIdRef.current + 1;
    webcamReqIdRef.current = reqId;
    setWebcamStarting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      if (!mountedRef.current || webcamReqIdRef.current !== reqId) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        return;
      }

      webcamStreamRef.current = stream;
      setWebcamStarting(false);
      setWebcamOpen(true);
    } catch (err) {
      if (!mountedRef.current || webcamReqIdRef.current !== reqId) {
        return;
      }
      setWebcamStarting(false);
      const errorName = err instanceof Error ? err.name : '';
      if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
        setOcrError(
          '카메라 권한이 거부되었습니다. 브라우저 설정에서 허용하거나 사진 선택을 이용해 주세요.'
        );
      } else if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
        setOcrError('연결된 카메라를 찾지 못했습니다. 사진 선택을 이용해 주세요.');
      } else {
        setOcrError(
          '카메라를 열지 못했습니다. 다른 앱에서 사용 중인지 확인하거나 사진 선택을 이용해 주세요.'
        );
      }
    }
  }

  function handleCaptureWebcamFrame() {
    const video = webcamVideoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setOcrError('카메라 화면을 준비 중입니다. 잠시 후 다시 눌러 주세요.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      stopWebcam();
      setOcrError('촬영 이미지를 처리하지 못했습니다. 사진 선택을 이용해 주세요.');
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      stopWebcam();
      if (!blob) {
        setOcrError('촬영 이미지를 저장하지 못했습니다. 다시 시도해 주세요.');
        return;
      }
      const file = new File([blob], 'webcam-capture.png', { type: 'image/png' });
      handleSelectedOcrFile(file);
    }, 'image/png');
  }

  function handleConfirmOcrDownload() {
    if (!pendingOcrImage) return;
    if (!isOnline && !isOcrModelReady()) {
      setOcrError(
        '최초 1회 글자 인식 데이터(약 5MB)를 내려받으려면 인터넷 연결이 필요합니다.'
      );
      return;
    }
    const file = pendingOcrImage.file;
    void runOcrOnFile(file);
  }

  function handleCancelPendingOcr() {
    cancelOcr();
    setPendingOcrImage(null);
    setOcrError(null);
  }

  function handleRestoreOcrBackup() {
    if (ocrBackupText === null) return;
    const restored = ocrBackupText;
    setOcrBackupText(null);
    handleSmartTextChange(restored);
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
      setOcrReview(null);
      setSelectedOcrPairIds([]);
      setBatchNotice(null);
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
    stopWebcam();
    cancelOcr();
    setOcrReview(null);
    setSelectedOcrPairIds([]);
    setBatchNotice(null);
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
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleOcrFileChange}
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={handleOcrFileChange}
                  />
                  <button
                    type="button"
                    disabled={ocrRunning}
                    onClick={() => {
                      stopWebcam();
                      photoInputRef.current?.click();
                    }}
                    className="inline-flex min-h-8 touch-manipulation items-center gap-1.5 rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    <ImagePlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    사진 선택
                  </button>
                  <button
                    type="button"
                    disabled={ocrRunning || webcamStarting}
                    onClick={() => void handleCameraButtonClick()}
                    className="inline-flex min-h-8 touch-manipulation items-center gap-1.5 rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    {webcamStarting ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    {webcamOpen ? '카메라 닫기' : '카메라 촬영'}
                  </button>
                  {ocrBackupText !== null && !ocrRunning && (
                    <button
                      type="button"
                      onClick={handleRestoreOcrBackup}
                      className="inline-flex min-h-8 touch-manipulation items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    >
                      <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                      이전 내용 되돌리기
                    </button>
                  )}
                </div>

                {webcamOpen && (
                  <div className="space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                    <video
                      ref={webcamVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="max-h-56 w-full rounded-md bg-black object-cover"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        글자 인식을 위해 비반전 화면으로 표시됩니다. 선명하게 맞춘 뒤 촬영해
                        주세요.
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleCaptureWebcamFrame}
                          className="inline-flex min-h-8 touch-manipulation items-center gap-1 rounded-md bg-brand px-3 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90"
                        >
                          <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          촬영하기
                        </button>
                        <button
                          type="button"
                          onClick={stopWebcam}
                          className="inline-flex min-h-8 touch-manipulation items-center rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          닫기
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {pendingOcrImage && !ocrRunning && (() => {
                  const needsNetworkForFirstOcr = !isOnline && !isOcrModelReady();
                  return (
                    <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/70 dark:bg-amber-950/40">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pendingOcrImage.previewUrl}
                        alt="선택한 사진 미리보기"
                        className="h-14 w-14 shrink-0 rounded-md border border-amber-200/80 object-cover dark:border-amber-900"
                      />
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="text-xs leading-relaxed text-amber-950 dark:text-amber-200">
                          {needsNetworkForFirstOcr
                            ? '최초 1회 글자 인식 데이터(약 5MB)를 내려받으려면 인터넷 연결이 필요합니다. 연결 후 다시 시도해 주세요.'
                            : '온디바이스 글자 인식을 위해 약 5MB 데이터를 최초 1회 다운로드한 뒤 읽습니다. 이후에는 바로 인식됩니다.'}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={needsNetworkForFirstOcr}
                            onClick={handleConfirmOcrDownload}
                            className="inline-flex min-h-7 touch-manipulation items-center rounded-md bg-brand px-2.5 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                          >
                            확인하고 읽기
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelPendingOcr}
                            className="inline-flex min-h-7 touch-manipulation items-center rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                          >
                            취소
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {ocrRunning && ocrProgress && (
                  <div className="space-y-1.5 rounded-lg border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-neutral-700 dark:text-neutral-200">
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-brand" aria-hidden="true" />
                        {ocrProgress.status}
                      </span>
                      <button
                        type="button"
                        onClick={cancelOcr}
                        className="font-medium text-neutral-600 underline underline-offset-2 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100"
                      >
                        취소
                      </button>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                      <div
                        className="h-full rounded-full bg-brand transition-all duration-200"
                        style={{ width: `${Math.max(5, Math.round(ocrProgress.progress * 100))}%` }}
                      />
                    </div>
                  </div>
                )}

                {ocrError && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                    {ocrError}
                  </p>
                )}

                {batchNotice && (
                  <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {batchNotice}
                  </p>
                )}

                {ocrReview && (
                  <div className="space-y-2.5 rounded-lg border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-neutral-800 dark:text-neutral-200">
                        인식된 표현 {ocrReview.pairs.length}개
                        {ocrReview.ignoredLines.length > 0 && (
                          <span className="ml-1 font-normal text-neutral-500 dark:text-neutral-400">
                            (주변 {ocrReview.ignoredLines.length}줄 제외)
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={handleToggleAllOcrPairs}
                        className="font-medium text-neutral-600 underline underline-offset-2 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100"
                      >
                        {selectedOcrPairIds.length === ocrReview.pairs.length
                          ? '선택 해제'
                          : '전체 선택'}
                      </button>
                    </div>

                    <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                      {ocrReview.pairs.map((pair) => {
                        const checked = selectedOcrPairIds.includes(pair.id);
                        return (
                          <label
                            key={pair.id}
                            className={cn(
                              'flex cursor-pointer items-start gap-2.5 rounded-md border px-2.5 py-2 text-xs transition-colors',
                              checked
                                ? 'border-brand bg-white dark:bg-neutral-900'
                                : 'border-neutral-200 bg-white/60 dark:border-neutral-800 dark:bg-neutral-900/40'
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleOcrPair(pair.id)}
                              className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
                            />
                            <span className="min-w-0 flex-1 space-y-0.5">
                              <span className="block break-words font-medium text-neutral-900 dark:text-neutral-100">
                                {pair.ko}
                              </span>
                              <span className="block break-words text-neutral-700 dark:text-neutral-300">
                                {pair.jp}
                              </span>
                              {pair.koPron && pair.koPron !== pair.jp && (
                                <span className="block break-words text-neutral-500 dark:text-neutral-400">
                                  {pair.koPron}
                                </span>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    {editingEntry && selectedOcrPairIds.length >= 2 && (
                      <p className="text-xs text-amber-700 dark:text-amber-400">
                        수정 중에는 1개만 선택해 입력창에 넣을 수 있습니다.
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={
                          selectedOcrPairIds.length === 0 ||
                          (Boolean(editingEntry) && selectedOcrPairIds.length >= 2)
                        }
                        onClick={handleApplySelectedOcrPairs}
                        className="inline-flex min-h-8 touch-manipulation items-center rounded-md bg-brand px-2.5 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                      >
                        {selectedOcrPairIds.length >= 2
                          ? `선택한 ${selectedOcrPairIds.length}개 한 번에 추가`
                          : '입력창에 넣기'}
                      </button>
                      <button
                        type="button"
                        onClick={handleUseRawOcrText}
                        className="inline-flex min-h-8 touch-manipulation items-center rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      >
                        원문 그대로 붙여넣기
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOcrReview(null);
                          setSelectedOcrPairIds([]);
                        }}
                        className="inline-flex min-h-8 touch-manipulation items-center rounded-md px-2 py-1 text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
                      >
                        닫기
                      </button>
                    </div>
                  </div>
                )}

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
                  팁: 아이폰(라이브 텍스트)이나 갤럭시(텍스트 추출)에서 복사해 붙여 넣으면 가장
                  빠릅니다.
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
                  placeholder="예: 오미즈오 모-잇파이 쿠다사이 (또는 일본어 읽기)"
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

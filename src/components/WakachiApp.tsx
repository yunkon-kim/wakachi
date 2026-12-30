'use client';

import {
  ArrowUp,
  Bookmark,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  CloudDownload,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  GraduationCap,
  HardDrive,
  Hash,
  Headphones,
  Info,
  MessageSquarePlus,
  Moon,
  Plane,
  RefreshCw,
  Repeat2,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AboutModal } from '@/components/AboutModal';
import { AUDIO_LOOP_OWNER_ID, AudioLoopBar } from '@/components/AudioLoopBar';
import { BigTextModal } from '@/components/BigTextModal';
import { CheatsheetModal } from '@/components/CheatsheetModal';
import { CustomEntryModal } from '@/components/CustomEntryModal';
import { GITHUB_REPO_URL, GitHubIcon } from '@/components/GitHubIcon';
import { OfflineModal } from '@/components/OfflineModal';
import { PhraseCard } from '@/components/PhraseCard';
import { QuizModal } from '@/components/QuizModal';
import { CustomEntryCard, SavedNotebookView } from '@/components/SavedNotebookView';
import { ScenarioModal } from '@/components/ScenarioModal';
import { Button } from '@/components/ui/button';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import type { AudioLoopItem } from '@/lib/audioLoop';
import {
  clearBookmarks,
  EMPTY_BOOKMARKS,
  mergeBookmarks,
  readBookmarksSnapshot,
  selectBookmarkedPhrases,
  subscribeBookmarks,
  syncOrRecoverBookmarksFromIndexedDb,
  toggleBookmark,
} from '@/lib/bookmarks';
import {
  addCustomEntry,
  type CustomEntry,
  type CustomEntryInput,
  customEntryToPhrase,
  deleteCustomEntry,
  EMPTY_CUSTOM_ENTRIES,
  mergeImportedCustomEntries,
  parseNotebookBackup,
  readCustomEntriesSnapshot,
  subscribeCustomEntries,
  syncOrRecoverCustomEntriesFromIndexedDb,
  updateCustomEntry,
} from '@/lib/customEntries';
import { buildPhraseRequestFormUrl } from '@/lib/githubIssue';
import {
  fetchCacheManifest,
  isOfflineStorageSupported,
  readOfflineMetaSnapshot,
  readOnlineStatusSnapshot,
  resolveOfflineState,
  subscribeOfflineMeta,
  subscribeOnlineStatus,
} from '@/lib/offline';
import { phraseToQuizItem, type QuizItem } from '@/lib/quiz';
import { filterScenariosByTrip, SCENARIO_COURSES } from '@/lib/scenarios';
import {
  filterByTripType,
  findMatchingSwapIndex,
  searchCustomEntries,
  searchPhrases,
} from '@/lib/search';
import {
  buildExternalBrowserUrl,
  DEFAULT_IN_APP_BROWSER_INFO,
  EMPTY_VOICE_OPTIONS,
  INITIAL_SPEECH_STATE,
  isSpeechSupported,
  readInAppBrowserSnapshot,
  readJapaneseVoicesSnapshot,
  readSpeechStateSnapshot,
  readVoicePreferenceSnapshot,
  setVoicePreference,
  speakJapanese,
  stopSpeech,
  subscribeSpeech,
  VOICE_PREF_AUTO,
  VOICE_PREF_CYCLE,
} from '@/lib/speech';
import {
  readTextScaleSnapshot,
  setTextScale,
  subscribeTextScale,
  type TextScale,
} from '@/lib/textScale';
import { readThemeSnapshot, setThemeMode, subscribeTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import {
  hasSwaps,
  joinKoreanPronunciation,
  joinSpacedJapanese,
  joinSpeechJapanese,
} from '@/lib/wakachi';
import type { CategoryId, PhraseWithCategory, TripFilter, WakachiDataset } from '@/types/phrase';

type AppMode = 'study' | 'search' | 'saved';

interface DisplayPreferences {
  showSpacing: boolean;
  showPause: boolean;
  showFurigana: boolean;
  showPronunciation: boolean;
  showGloss: boolean;
  pronunciationFirst: boolean;
  essentialOnly: boolean;
}

const STORAGE_KEY_TRIP = 'wakachi:tripFilter';
const STORAGE_KEY_PREFS = 'wakachi:displayPrefs';
const SESSION_KEY_AUTO_EXTERNAL = 'wakachi:autoExternalTried';

const DEFAULT_PREFS: DisplayPreferences = {
  showSpacing: true,
  showPause: true,
  showFurigana: true,
  showPronunciation: true,
  showGloss: true,
  pronunciationFirst: false,
  essentialOnly: false,
};

const QUICK_SEARCH_TERMS: Record<TripFilter, string[]> = {
  all: ['화장실', '와사비', '시부야', '영수증', '감기약', '봉투'],
  business: ['영수증', '하이볼', '명함', '천천히', '연락', '와이파이'],
  casual: ['화장실', '와사비', '시부야', '감기약', '면세', '봉투'],
};

const TRIP_TABS: Array<{ id: TripFilter; label: string; ariaLabel: string; icon: typeof Globe }> = [
  { id: 'casual', label: '여행', ariaLabel: '일반 여행', icon: Plane },
  { id: 'business', label: '출장', ariaLabel: '비즈니스 출장', icon: Briefcase },
  { id: 'all', label: '전체', ariaLabel: '전체 여행 유형', icon: Globe },
];

function subscribeScrollTop(callback: () => void): () => void {
  window.addEventListener('scroll', callback, { passive: true });
  return () => window.removeEventListener('scroll', callback);
}

function readShowBackToTopSnapshot(): boolean {
  return typeof window !== 'undefined' && window.scrollY > 360;
}

export interface WakachiAppProps {
  dataset: WakachiDataset;
}

const storageListeners = new Set<() => void>();

function subscribeStorage(callback: () => void) {
  storageListeners.add(callback);
  window.addEventListener('storage', callback);
  return () => {
    storageListeners.delete(callback);
    window.removeEventListener('storage', callback);
  };
}

function readTripFilterSnapshot(): TripFilter {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_TRIP);
    if (saved === 'all' || saved === 'casual' || saved === 'business') {
      return saved;
    }
  } catch {
    // Ignore storage errors.
  }
  return 'casual';
}

function writeTripFilter(next: TripFilter) {
  try {
    window.localStorage.setItem(STORAGE_KEY_TRIP, next);
  } catch {
    // Ignore storage errors.
  }
  for (const listener of storageListeners) {
    listener();
  }
}

let cachedPrefsRaw: string | null = null;
let cachedPrefsValue: DisplayPreferences = DEFAULT_PREFS;

function readPrefsSnapshot(): DisplayPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PREFS);
    if (raw === cachedPrefsRaw) {
      return cachedPrefsValue;
    }
    cachedPrefsRaw = raw;
    if (!raw) {
      cachedPrefsValue = DEFAULT_PREFS;
      return cachedPrefsValue;
    }
    const parsed = JSON.parse(raw) as Partial<DisplayPreferences>;
    cachedPrefsValue = {
      showSpacing: parsed.showSpacing ?? DEFAULT_PREFS.showSpacing,
      showPause: parsed.showPause ?? DEFAULT_PREFS.showPause,
      showFurigana: parsed.showFurigana ?? DEFAULT_PREFS.showFurigana,
      showPronunciation: parsed.showPronunciation ?? DEFAULT_PREFS.showPronunciation,
      showGloss: parsed.showGloss ?? DEFAULT_PREFS.showGloss,
      pronunciationFirst: parsed.pronunciationFirst ?? DEFAULT_PREFS.pronunciationFirst,
      essentialOnly: parsed.essentialOnly ?? DEFAULT_PREFS.essentialOnly,
    };
    return cachedPrefsValue;
  } catch {
    return DEFAULT_PREFS;
  }
}

function writePrefs(next: DisplayPreferences) {
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY_PREFS, raw);
    cachedPrefsRaw = raw;
    cachedPrefsValue = next;
  } catch {
    // Ignore storage errors.
  }
  for (const listener of storageListeners) {
    listener();
  }
}

export function WakachiApp({ dataset }: WakachiAppProps) {
  const tripFilter = useSyncExternalStore(
    subscribeStorage,
    readTripFilterSnapshot,
    () => 'casual' as TripFilter
  );
  const prefs = useSyncExternalStore(
    subscribeStorage,
    readPrefsSnapshot,
    () => DEFAULT_PREFS
  );
  const theme = useSyncExternalStore(subscribeTheme, readThemeSnapshot, () => 'light');
  const textScale = useSyncExternalStore(
    subscribeTextScale,
    readTextScaleSnapshot,
    () => 'normal' as TextScale
  );
  const speechSupported = useSyncExternalStore(subscribeSpeech, isSpeechSupported, () => false);
  const voicePreference = useSyncExternalStore(
    subscribeSpeech,
    readVoicePreferenceSnapshot,
    () => VOICE_PREF_AUTO
  );
  const japaneseVoices = useSyncExternalStore(
    subscribeSpeech,
    readJapaneseVoicesSnapshot,
    () => EMPTY_VOICE_OPTIONS
  );
  const speechState = useSyncExternalStore(
    subscribeSpeech,
    readSpeechStateSnapshot,
    () => INITIAL_SPEECH_STATE
  );
  const inAppInfo = useSyncExternalStore(
    subscribeSpeech,
    readInAppBrowserSnapshot,
    () => DEFAULT_IN_APP_BROWSER_INFO
  );
  const activeSpeechKey = speechState.activeKey;
  const showBackToTop = useSyncExternalStore(
    subscribeScrollTop,
    readShowBackToTopSnapshot,
    () => false
  );
  const bookmarkIds = useSyncExternalStore(
    subscribeBookmarks,
    readBookmarksSnapshot,
    () => EMPTY_BOOKMARKS
  );
  const customEntries = useSyncExternalStore(
    subscribeCustomEntries,
    readCustomEntriesSnapshot,
    () => EMPTY_CUSTOM_ENTRIES
  );
  const [mode, setMode] = useState<AppMode>('study');
  const [selectedCategory, setSelectedCategory] = useState<'all' | CategoryId>('all');
  const [openPanel, setOpenPanel] = useState<'none' | 'categories' | 'options'>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [swapsOnly, setSwapsOnly] = useState(false);
  const [activeBigText, setActiveBigText] = useState<{
    phrase: PhraseWithCategory;
    swapIndex: number | null;
  } | null>(null);
  const [entryModal, setEntryModal] = useState<{
    open: boolean;
    editing: CustomEntry | null;
  }>({ open: false, editing: null });
  const [quizConfig, setQuizConfig] = useState<{
    open: boolean;
    title: string;
    items: QuizItem[];
  }>({ open: false, title: '', items: [] });
  const [audioLoopConfig, setAudioLoopConfig] = useState<{
    id: number;
    title: string;
    items: AudioLoopItem[];
  } | null>(null);
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [scenarioModalOpen, setScenarioModalOpen] = useState(false);
  const [cheatsheetModalOpen, setCheatsheetModalOpen] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [dismissedInAppBanner, setDismissedInAppBanner] = useState(false);
  const [copiedPageUrl, setCopiedPageUrl] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);

  const offlineSupported = useSyncExternalStore(
    subscribeOnlineStatus,
    isOfflineStorageSupported,
    () => true
  );
  const savedMeta = useSyncExternalStore(
    subscribeOfflineMeta,
    readOfflineMetaSnapshot,
    () => null
  );
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    readOnlineStatusSnapshot,
    () => true
  );
  const offlineState = resolveOfflineState(offlineSupported, savedMeta, remoteVersion);

  const anyModalOpen =
    Boolean(activeBigText) ||
    offlineModalOpen ||
    aboutModalOpen ||
    entryModal.open ||
    quizConfig.open ||
    scenarioModalOpen ||
    cheatsheetModalOpen;
  useBodyScrollLock(anyModalOpen);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    let active = true;
    Promise.all([
      syncOrRecoverCustomEntriesFromIndexedDb(),
      syncOrRecoverBookmarksFromIndexedDb(),
    ])
      .then(([recoveredEntries, recoveredBookmarks]) => {
        if (!active || (recoveredEntries === 0 && recoveredBookmarks === 0)) {
          return;
        }
        setRecoveryMessage(
          `기기 보조 저장소에서 표현을 자동 복구했습니다 (직접 추가 ${recoveredEntries}개, 북마크 ${recoveredBookmarks}개).`
        );
      })
      .catch(() => {
        // Ignore recovery errors in restricted browsing modes.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!inAppInfo.canOpenExternal) {
      return;
    }
    try {
      if (window.sessionStorage.getItem(SESSION_KEY_AUTO_EXTERNAL) === '1') {
        return;
      }
      const externalUrl = buildExternalBrowserUrl(window.location.href, inAppInfo);
      if (!externalUrl) {
        return;
      }
      window.sessionStorage.setItem(SESSION_KEY_AUTO_EXTERNAL, '1');
      window.location.href = externalUrl;
    } catch {
      // Ignore storage or navigation restrictions inside embedded webviews.
    }
  }, [inAppInfo]);

  useEffect(() => {
    if (!savedMeta || !isOnline) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const manifest = await fetchCacheManifest();
        if (!cancelled) {
          setRemoteVersion(manifest.version);
        }
      } catch {
        // Silently ignore offline check failures.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [savedMeta, isOnline]);

  const setTripFilter = (next: TripFilter) => writeTripFilter(next);
  const setPrefs = (updater: (prev: DisplayPreferences) => DisplayPreferences) =>
    writePrefs(updater(readPrefsSnapshot()));

  const categoryLabelMap = useMemo(() => {
    const map = new Map<CategoryId, string>();
    for (const cat of dataset.categories) {
      map.set(cat.id, cat.labelKo);
    }
    return map;
  }, [dataset.categories]);

  const tripScopedPhrases = useMemo(
    () => filterByTripType(dataset.phrases, tripFilter),
    [dataset.phrases, tripFilter]
  );

  const visibleCategories = useMemo(() => {
    const counts = new Map<CategoryId, number>();
    for (const phrase of tripScopedPhrases) {
      counts.set(phrase.category, (counts.get(phrase.category) ?? 0) + 1);
    }
    return dataset.categories
      .map((cat) => ({ ...cat, count: counts.get(cat.id) ?? 0 }))
      .filter((cat) => cat.count > 0);
  }, [dataset.categories, tripScopedPhrases]);

  const activeCategory: 'all' | CategoryId =
    selectedCategory === 'all' || visibleCategories.some((cat) => cat.id === selectedCategory)
      ? selectedCategory
      : 'all';

  const handleShowBigText = (phrase: PhraseWithCategory, swapIndex: number | null) => {
    setAudioLoopConfig(null);
    setActiveBigText({ phrase, swapIndex });
  };

  const categoryScopedPhrases = useMemo(() => {
    if (activeCategory === 'all') {
      return tripScopedPhrases;
    }
    return tripScopedPhrases.filter((phrase) => phrase.category === activeCategory);
  }, [tripScopedPhrases, activeCategory]);

  const swappableCount = useMemo(
    () => categoryScopedPhrases.filter((phrase) => hasSwaps(phrase)).length,
    [categoryScopedPhrases]
  );

  const studyPhrases = useMemo(() => {
    return categoryScopedPhrases.filter((phrase) => {
      if (prefs.essentialOnly && !phrase.essential) {
        return false;
      }
      if (swapsOnly && !hasSwaps(phrase)) {
        return false;
      }
      return true;
    });
  }, [categoryScopedPhrases, prefs.essentialOnly, swapsOnly]);

  const featuredSearchPhrases = useMemo(() => {
    const picks: PhraseWithCategory[] = [];
    const usedCategories = new Set<CategoryId>();
    const preferred = [
      ...tripScopedPhrases.filter((p) => p.role === 'listen' && p.replies?.length),
      ...tripScopedPhrases.filter((p) => hasSwaps(p)),
      ...tripScopedPhrases.filter((p) => p.essential),
    ];
    for (const candidate of preferred) {
      if (picks.length >= 4) break;
      if (usedCategories.has(candidate.category)) continue;
      if (picks.some((p) => p.id === candidate.id)) continue;
      picks.push(candidate);
      usedCategories.add(candidate.category);
    }
    if (picks.length < 4) {
      for (const candidate of preferred) {
        if (picks.length >= 4) break;
        if (picks.some((p) => p.id === candidate.id)) continue;
        picks.push(candidate);
      }
    }
    return picks;
  }, [tripScopedPhrases]);

  const searchResults = useMemo(
    () => searchPhrases(dataset.phrases, searchQuery, tripFilter),
    [dataset.phrases, searchQuery, tripFilter]
  );

  const customSearchResults = useMemo(
    () => searchCustomEntries(customEntries, searchQuery),
    [customEntries, searchQuery]
  );

  const totalSearchCount = customSearchResults.length + searchResults.length;

  const allTripSearchResults = useMemo(() => {
    if (tripFilter === 'all' || !searchQuery.trim()) {
      return [];
    }
    return searchPhrases(dataset.phrases, searchQuery, 'all');
  }, [dataset.phrases, searchQuery, tripFilter]);

  const bookmarkSet = useMemo(() => new Set(bookmarkIds), [bookmarkIds]);
  const allBookmarkedPhrases = useMemo(
    () => selectBookmarkedPhrases(dataset.phrases, bookmarkIds),
    [dataset.phrases, bookmarkIds]
  );
  const scopedBookmarkedPhrases = useMemo(
    () => filterByTripType(allBookmarkedPhrases, tripFilter),
    [allBookmarkedPhrases, tripFilter]
  );

  const hasQuery = searchQuery.trim().length > 0;
  const issueUrl = buildPhraseRequestFormUrl({
    query: searchQuery,
    tripFilter,
  });

  const visibleScenarioCount = useMemo(
    () => filterScenariosByTrip(SCENARIO_COURSES, tripFilter).length,
    [tripFilter]
  );

  const fallbackQuizPool = useMemo(
    () =>
      dataset.phrases.map((phrase) =>
        phraseToQuizItem(phrase, categoryLabelMap.get(phrase.category) ?? phrase.category)
      ),
    [dataset.phrases, categoryLabelMap]
  );

  const savedBadgeCount = customEntries.length + scopedBookmarkedPhrases.length;
  const hasAnySavedItem = customEntries.length + allBookmarkedPhrases.length > 0;

  function handleSaveCustomEntry(input: CustomEntryInput, editingId: string | null) {
    if (editingId) {
      updateCustomEntry(editingId, input);
      return;
    }
    addCustomEntry(input);
  }

  function handleImportBackupText(raw: string): { ok: boolean; message: string } {
    const parsed = parseNotebookBackup(raw);
    if (!parsed.ok) {
      return { ok: false, message: parsed.error };
    }
    const addedEntries = mergeImportedCustomEntries(parsed.data.entries);
    const addedBookmarks = mergeBookmarks(parsed.data.bookmarks);
    if (addedEntries === 0 && addedBookmarks === 0) {
      return { ok: true, message: '이미 모두 저장되어 있는 항목입니다.' };
    }
    return {
      ok: true,
      message: `복원 완료: 직접 추가 ${addedEntries}개, 북마크 ${addedBookmarks}개가 병합되었습니다.`,
    };
  }

  function handleStartQuiz(title: string, items: QuizItem[]) {
    if (items.length === 0) return;
    setOpenPanel('none');
    setAudioLoopConfig(null);
    setQuizConfig({ open: true, title, items });
  }

  function handleStartAudioLoop(title: string, items: AudioLoopItem[]) {
    if (items.length === 0) return;
    setOpenPanel('none');
    stopSpeech();
    setAudioLoopConfig({ id: Date.now(), title, items });
  }

  function handleCloseAudioLoop() {
    stopSpeech();
    setAudioLoopConfig(null);
  }

  function togglePref(key: keyof DisplayPreferences) {
    setPrefs((prev) => {
      const nextValue = !prev[key];
      if (key === 'pronunciationFirst' && nextValue) {
        return { ...prev, pronunciationFirst: true, showPronunciation: true, showGloss: true };
      }
      if (key === 'showPronunciation' && !nextValue) {
        return { ...prev, showPronunciation: false, pronunciationFirst: false };
      }
      return { ...prev, [key]: nextValue };
    });
  }

  function handleSelectMode(nextMode: AppMode) {
    setMode(nextMode);
    setOpenPanel('none');
  }

  function handleToggleTheme() {
    setThemeMode(theme === 'dark' ? 'light' : 'dark');
  }

  function handleToggleTextScale() {
    setTextScale(textScale === 'large' ? 'normal' : 'large');
  }

  async function handleCopyPageUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedPageUrl(true);
      window.setTimeout(() => setCopiedPageUrl(false), 1800);
    } catch {
      setCopiedPageUrl(false);
    }
  }

  function handleOpenExternalBrowser() {
    const externalUrl = buildExternalBrowserUrl(window.location.href, inAppInfo);
    if (externalUrl) {
      window.location.href = externalUrl;
    }
  }

  const displayOptionsPanel = openPanel === 'options' && (
    <div className="space-y-2 rounded-lg border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleChip
          active={prefs.showSpacing}
          label="의미 띄어쓰기"
          onClick={() => togglePref('showSpacing')}
        />
        <ToggleChip
          active={prefs.showPause}
          label="말하기 쉼"
          highlight="amber"
          onClick={() => togglePref('showPause')}
        />
        <ToggleChip
          active={prefs.showFurigana}
          label="한자 읽기"
          onClick={() => togglePref('showFurigana')}
        />
        <ToggleChip
          active={prefs.showPronunciation}
          label="한국어 발음"
          onClick={() => togglePref('showPronunciation')}
        />
        <ToggleChip
          active={prefs.showGloss}
          label="단어별 뜻"
          onClick={() => togglePref('showGloss')}
        />
        <ToggleChip
          active={prefs.pronunciationFirst}
          label="발음 중심 보기"
          onClick={() => togglePref('pronunciationFirst')}
        />
      </div>
      {speechSupported && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-2.5 text-xs dark:border-neutral-800">
          <span className="font-medium text-neutral-700 dark:text-neutral-300">일본어 목소리</span>
          {japaneseVoices.length >= 2 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="일본어 목소리 선택"
                value={
                  voicePreference === VOICE_PREF_AUTO ||
                  voicePreference === VOICE_PREF_CYCLE ||
                  japaneseVoices.some((v) => v.id === voicePreference)
                    ? voicePreference
                    : VOICE_PREF_AUTO
                }
                onChange={(event) => setVoicePreference(event.target.value)}
                className="min-h-8 max-w-44 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-xs font-medium text-neutral-800 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-border dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-200"
              >
                <option value={VOICE_PREF_AUTO}>자동 (기본)</option>
                <option value={VOICE_PREF_CYCLE}>
                  번갈아 듣기 ({japaneseVoices.length}개)
                </option>
                {japaneseVoices.map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-pressed={activeSpeechKey === 'voice-preview'}
                onClick={() =>
                  speakJapanese(
                    'voice-preview',
                    'voice-preview',
                    'こんにちは。よろしくお願いします。',
                    0.95,
                    { forceRestart: activeSpeechKey !== 'voice-preview' }
                  )
                }
                className={cn(
                  'inline-flex min-h-8 shrink-0 touch-manipulation items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                  activeSpeechKey === 'voice-preview'
                    ? 'border-brand bg-brand text-brand-foreground'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                )}
              >
                {activeSpeechKey === 'voice-preview' ? (
                  <>
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    중지
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    미리 듣기
                  </>
                )}
              </button>
            </div>
          ) : (
            <p className="text-neutral-500 dark:text-neutral-400">
              현재 기기에는 일본어 음성이 1개만 제공됩니다. iPhone은 설정 &gt; 손쉬운 사용 &gt; 음성
              콘텐츠 &gt; 음성 &gt; 일본어에서 무료 음성을 추가할 수 있습니다.
            </p>
          )}
        </div>
      )}
      {(prefs.showSpacing || prefs.showPause || prefs.showPronunciation || prefs.pronunciationFirst) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-neutral-100 pt-2 text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-300">
          {prefs.pronunciationFirst && (
            <span className="font-medium text-brand">
              발음 중심: 한국어 발음을 크게 표시하고, 상자를 누르면 부분 발음을 들을 수 있습니다.
            </span>
          )}
          {prefs.showSpacing && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-3 w-3 rounded-sm border border-neutral-300 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800"
              />
              상자 간격: 의미 단위 띄어쓰기
            </span>
          )}
          {prefs.showPause && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-3 w-0.5 rounded-full bg-amber-500 dark:bg-amber-400"
              />
              주황 선(쉼): 말할 때 잠깐 숨 고르기
            </span>
          )}
          {prefs.showPronunciation && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-flex h-3.5 items-center justify-center rounded-sm border border-neutral-300 bg-neutral-100 px-1 font-mono text-xs leading-none text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
              >
                -
              </span>
              하이픈(-): 길게 소리 내는 장음
            </span>
          )}
        </div>
      )}
    </div>
  );

  const hasActiveQuickFilter = prefs.essentialOnly || swapsOnly;

  return (
    <div
      className={cn(
        'mx-auto flex min-h-screen max-w-5xl flex-col px-4 pt-4 sm:px-6 md:pt-6',
        audioLoopConfig ? 'pb-56 md:pb-36' : 'pb-24 md:pb-10'
      )}
    >
      <header className="mb-4 border-b border-neutral-200 pb-3 dark:border-neutral-800 md:mb-5">
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <BookOpen className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
              <h1 className="truncate text-lg font-bold tracking-tight text-neutral-950 dark:text-neutral-50 sm:text-xl">
                Wakachi
              </h1>
              <span className="hidden text-xs font-normal text-neutral-500 dark:text-neutral-400 sm:inline">
                와카치
              </span>
            </div>
            <p className="hidden text-xs text-neutral-500 dark:text-neutral-400 sm:block">
              띄어쓰기로 읽는 여행 일본어
            </p>
          </div>

          <div
            role="tablist"
            aria-label="모드 선택"
            className="hidden items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-100 p-1 dark:border-neutral-800 dark:bg-neutral-900 md:inline-flex"
          >
            <button
              role="tab"
              type="button"
              aria-selected={mode === 'study'}
              onClick={() => handleSelectMode('study')}
              className={cn(
                'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                mode === 'study'
                  ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-800 dark:text-neutral-50'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-neutral-100'
              )}
            >
              <BookOpen className={cn('h-3.5 w-3.5 shrink-0', mode === 'study' && 'text-brand')} aria-hidden="true" />
              <span>학습</span>
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={mode === 'search'}
              onClick={() => handleSelectMode('search')}
              className={cn(
                'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                mode === 'search'
                  ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-800 dark:text-neutral-50'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-neutral-100'
              )}
            >
              <Search className={cn('h-3.5 w-3.5 shrink-0', mode === 'search' && 'text-brand')} aria-hidden="true" />
              <span>검색</span>
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={mode === 'saved'}
              onClick={() => handleSelectMode('saved')}
              className={cn(
                'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                mode === 'saved'
                  ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-800 dark:text-neutral-50'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-neutral-100'
              )}
            >
              <Bookmark className={cn('h-3.5 w-3.5 shrink-0', mode === 'saved' && 'text-brand')} aria-hidden="true" />
              <span>내 표현</span>
              {hasAnySavedItem && (
                <span className="rounded-full bg-neutral-200 px-1.5 py-0.5 text-xs leading-none text-neutral-700 dark:bg-neutral-700 dark:text-neutral-100">
                  {savedBadgeCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={handleToggleTextScale}
              aria-pressed={textScale === 'large'}
              aria-label={textScale === 'large' ? '기본 글자 크기로 전환' : '글자 크게 보기'}
              className={cn(
                'inline-flex h-9 items-center justify-center rounded-full border px-2.5 text-xs font-semibold transition-colors sm:h-10 sm:px-3 sm:text-sm',
                textScale === 'large'
                  ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
              )}
            >
              가+
            </button>

            <button
              type="button"
              onClick={() => {
                setAudioLoopConfig(null);
                setOfflineModalOpen(true);
              }}
              aria-label="오프라인 저장 관리"
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors sm:h-10 sm:px-3 sm:text-sm',
                offlineState === 'saved'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-950'
                  : offlineState === 'update-available'
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-950'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
              )}
            >
              {offlineState === 'saved' ? (
                <>
                  <HardDrive className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">저장됨</span>
                </>
              ) : offlineState === 'update-available' ? (
                <>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">업데이트</span>
                </>
              ) : (
                <>
                  <CloudDownload className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">오프라인</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-neutral-50 sm:h-10 sm:w-10"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setAudioLoopConfig(null);
                setAboutModalOpen(true);
              }}
              aria-label="정보 및 라이선스"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-neutral-50 sm:h-10 sm:w-10"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 sm:hidden">
          띄어쓰기로 읽는 여행 일본어
        </p>
      </header>

      {inAppInfo.isInApp && !dismissedInAppBanner && (
        <div
          role="status"
          className="mb-4 flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="leading-relaxed">
            <strong className="font-semibold">{inAppInfo.appName ?? '앱'} 내 브라우저</strong>
            {inAppInfo.canOpenExternal
              ? '에서는 음성 재생과 오프라인 저장이 제한될 수 있습니다. Chrome 또는 Safari로 열어 주세요.'
              : "에서는 음성 재생과 오프라인 저장이 제한될 수 있습니다. 우측 메뉴에서 'Safari로 열기'를 선택하거나 주소를 복사해 Safari에서 열어 주세요."}
          </p>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {inAppInfo.canOpenExternal && (
              <button
                type="button"
                onClick={handleOpenExternalBrowser}
                className="inline-flex min-h-8 touch-manipulation items-center gap-1 rounded-md bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-white"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                {inAppInfo.isKakaoTalk ? '외부 브라우저로 열기' : 'Chrome으로 열기'}
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyPageUrl}
              className="inline-flex min-h-8 touch-manipulation items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-950 transition-colors hover:bg-amber-100 dark:border-amber-800 dark:bg-neutral-900 dark:text-amber-200 dark:hover:bg-neutral-800"
            >
              {copiedPageUrl ? (
                <>
                  <Check
                    className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  복사됨
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  주소 복사
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setDismissedInAppBanner(true)}
              aria-label="브라우저 안내 닫기"
              className="inline-flex h-8 w-8 touch-manipulation items-center justify-center rounded-md text-amber-800 transition-colors hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-950"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 space-y-4">
        {recoveryMessage && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
          >
            <span>{recoveryMessage}</span>
            <button
              type="button"
              aria-label="복구 안내 닫기"
              onClick={() => setRecoveryMessage(null)}
              className="inline-flex h-7 w-7 touch-manipulation items-center justify-center rounded-md hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {mode === 'study' ? (
          <>
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <TripFilterSegment value={tripFilter} onChange={setTripFilter} />

                  <button
                    type="button"
                    aria-expanded={openPanel === 'categories'}
                    onClick={() =>
                      setOpenPanel((prev) => (prev === 'categories' ? 'none' : 'categories'))
                    }
                    className={cn(
                      'inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                      openPanel === 'categories'
                        ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                        : activeCategory !== 'all'
                          ? 'border-neutral-400 bg-neutral-100 text-neutral-950 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-50'
                          : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800'
                    )}
                  >
                    <span className="max-w-44 truncate">
                      {activeCategory === 'all'
                        ? `전체 (${tripScopedPhrases.length})`
                        : `${categoryLabelMap.get(activeCategory) ?? activeCategory} (${
                            visibleCategories.find((c) => c.id === activeCategory)?.count ?? 0
                          })`}
                    </span>
                    {openPanel === 'categories' ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={prefs.essentialOnly}
                    onClick={() => togglePref('essentialOnly')}
                    className={cn(
                      'inline-flex min-h-9 touch-manipulation items-center rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                      prefs.essentialOnly
                        ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                    )}
                  >
                    필수만
                  </button>
                  <button
                    type="button"
                    aria-pressed={swapsOnly}
                    onClick={() => setSwapsOnly((prev) => !prev)}
                    className={cn(
                      'inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                      swapsOnly
                        ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                    )}
                  >
                    <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>단어 바꾸기 ({swappableCount})</span>
                  </button>
                  <button
                    type="button"
                    aria-expanded={openPanel === 'options'}
                    onClick={() =>
                      setOpenPanel((prev) => (prev === 'options' ? 'none' : 'options'))
                    }
                    className={cn(
                      'inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                      openPanel === 'options'
                        ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                    )}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>보기 설정</span>
                    {openPanel === 'options' ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {openPanel === 'categories' && (
                <div className="flex flex-wrap gap-2 rounded-lg border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setOpenPanel('none');
                    }}
                    className={cn(
                      'min-h-9 touch-manipulation rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                      activeCategory === 'all'
                        ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                        : 'border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-200 dark:hover:bg-neutral-800'
                    )}
                  >
                    전체 ({tripScopedPhrases.length})
                  </button>
                  {visibleCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        setOpenPanel('none');
                      }}
                      className={cn(
                        'min-h-9 touch-manipulation rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                        activeCategory === cat.id
                          ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                          : 'border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-200 dark:hover:bg-neutral-800'
                      )}
                    >
                      {cat.labelKo} ({cat.count})
                    </button>
                  ))}
                </div>
              )}

              {displayOptionsPanel}

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpenPanel('none');
                    setAudioLoopConfig(null);
                    setScenarioModalOpen(true);
                  }}
                  className="inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-200 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 sm:text-sm"
                >
                  <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>상황 코스 ({visibleScenarioCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenPanel('none');
                    setAudioLoopConfig(null);
                    setCheatsheetModalOpen(true);
                  }}
                  className="inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-200 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 sm:text-sm"
                >
                  <Hash className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>숫자/가격표</span>
                </button>
                {speechSupported && studyPhrases.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleStartAudioLoop(
                        activeCategory === 'all'
                          ? '현재 학습 표현'
                          : categoryLabelMap.get(activeCategory) ?? activeCategory,
                        studyPhrases.map((phrase) => ({
                          id: phrase.id,
                          ko: phrase.ko,
                          jpSpaced: joinSpacedJapanese(phrase.chunks),
                          jpSpeech: joinSpeechJapanese(phrase.chunks),
                          koPron: joinKoreanPronunciation(phrase.chunks),
                        }))
                      )
                    }
                    className="inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-200 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 sm:text-sm"
                  >
                    <Headphones className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>연속 듣기</span>
                  </button>
                )}
                {studyPhrases.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleStartQuiz(
                        activeCategory === 'all'
                          ? '현재 학습 표현'
                          : categoryLabelMap.get(activeCategory) ?? activeCategory,
                        studyPhrases.map((phrase) =>
                          phraseToQuizItem(
                            phrase,
                            categoryLabelMap.get(phrase.category) ?? phrase.category
                          )
                        )
                      )
                    }
                    className="inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-200 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 sm:text-sm"
                  >
                    <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>시험 보기</span>
                  </button>
                )}
              </div>

              {hasActiveQuickFilter && (
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <span>
                    필터 결과{' '}
                    <strong className="font-semibold text-neutral-950 dark:text-neutral-50">
                      {studyPhrases.length}개
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSwapsOnly(false);
                      setPrefs((prev) => ({ ...prev, essentialOnly: false }));
                    }}
                    className="font-medium text-neutral-700 underline underline-offset-2 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-neutral-50"
                  >
                    초기화
                  </button>
                </div>
              )}
            </div>

            {studyPhrases.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {studyPhrases.map((phrase) => (
                  <PhraseCard
                    key={phrase.id}
                    phrase={phrase}
                    categoryLabel={categoryLabelMap.get(phrase.category) ?? phrase.category}
                    showSpacing={prefs.showSpacing}
                    showPause={prefs.showPause}
                    showFurigana={prefs.showFurigana}
                    showPronunciation={prefs.showPronunciation}
                    showGloss={prefs.showGloss}
                    pronunciationFirst={prefs.pronunciationFirst}
                    isBookmarked={bookmarkSet.has(phrase.id)}
                    textScale={textScale}
                    speechSupported={speechSupported}
                    activeSpeechKey={activeSpeechKey}
                    speechError={
                      speechState.errorOwner === phrase.id ? speechState.errorMessage : null
                    }
                    speechHint={
                      speechState.hintOwner === phrase.id ? speechState.hintMessage : null
                    }
                    inAppInfo={inAppInfo}
                    onToggleBookmark={toggleBookmark}
                    onShowBigText={handleShowBigText}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center dark:border-neutral-700 dark:bg-neutral-900">
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  조건에 맞는 표현이 없습니다.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSwapsOnly(false);
                    setPrefs((prev) => ({ ...prev, essentialOnly: false }));
                  }}
                >
                  필터 초기화
                </Button>
              </div>
            )}
          </>
        ) : mode === 'search' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TripFilterSegment value={tripFilter} onChange={setTripFilter} />
              <button
                type="button"
                aria-expanded={openPanel === 'options'}
                onClick={() => setOpenPanel((prev) => (prev === 'options' ? 'none' : 'options'))}
                className={cn(
                  'inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                  openPanel === 'options'
                    ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>보기 설정</span>
                {openPanel === 'options' ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>

            {displayOptionsPanel}

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-neutral-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="뜻, 초성(ㅇㅅㅈ), 발음(스미마센), 키워드 검색"
                aria-label="표현 검색"
                className="w-full rounded-lg border border-neutral-300 bg-white py-3 pr-12 pl-10 text-base text-neutral-950 placeholder:text-neutral-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-border dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
              {hasQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="검색어 지우기"
                  className="absolute top-1.5 right-1.5 inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {!hasQuery ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    자주 찾는 검색어
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_SEARCH_TERMS[tripFilter].map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setSearchQuery(term)}
                        className="rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-neutral-600 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    바로 써먹는 추천 표현
                  </h2>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {featuredSearchPhrases.map((phrase) => (
                      <PhraseCard
                        key={phrase.id}
                        phrase={phrase}
                        categoryLabel={categoryLabelMap.get(phrase.category) ?? phrase.category}
                        showSpacing={prefs.showSpacing}
                        showPause={prefs.showPause}
                        showFurigana={prefs.showFurigana}
                        showPronunciation={prefs.showPronunciation}
                        showGloss={prefs.showGloss}
                        pronunciationFirst={prefs.pronunciationFirst}
                        isBookmarked={bookmarkSet.has(phrase.id)}
                        textScale={textScale}
                        speechSupported={speechSupported}
                        activeSpeechKey={activeSpeechKey}
                        speechError={
                          speechState.errorOwner === phrase.id ? speechState.errorMessage : null
                        }
                        speechHint={
                          speechState.hintOwner === phrase.id ? speechState.hintMessage : null
                        }
                        inAppInfo={inAppInfo}
                        onToggleBookmark={toggleBookmark}
                        onShowBigText={handleShowBigText}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  검색 결과{' '}
                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                    {totalSearchCount}개
                  </span>
                </p>

                {totalSearchCount > 0 ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {customSearchResults.map((entry) => (
                      <CustomEntryCard
                        key={entry.id}
                        entry={entry}
                        showSpacing={prefs.showSpacing}
                        showPause={prefs.showPause}
                        showFurigana={prefs.showFurigana}
                        showPronunciation={prefs.showPronunciation}
                        pronunciationFirst={prefs.pronunciationFirst}
                        textScale={textScale}
                        speechSupported={speechSupported}
                        activeSpeechKey={activeSpeechKey}
                        speechError={
                          speechState.errorOwner === entry.id ? speechState.errorMessage : null
                        }
                        speechHint={
                          speechState.hintOwner === entry.id ? speechState.hintMessage : null
                        }
                        inAppInfo={inAppInfo}
                        onEdit={() => setEntryModal({ open: true, editing: entry })}
                        onDelete={() => deleteCustomEntry(entry.id)}
                        onShowBigText={() => handleShowBigText(customEntryToPhrase(entry), null)}
                      />
                    ))}
                    {searchResults.map((phrase) => {
                      const matchedSwapIndex = findMatchingSwapIndex(phrase, searchQuery);
                      return (
                        <PhraseCard
                          key={`${phrase.id}:${matchedSwapIndex ?? 'base'}`}
                          phrase={phrase}
                          categoryLabel={categoryLabelMap.get(phrase.category) ?? phrase.category}
                          showSpacing={prefs.showSpacing}
                          showPause={prefs.showPause}
                          showFurigana={prefs.showFurigana}
                          showPronunciation={prefs.showPronunciation}
                          showGloss={prefs.showGloss}
                          pronunciationFirst={prefs.pronunciationFirst}
                          textScale={textScale}
                          isBookmarked={bookmarkSet.has(phrase.id)}
                          speechSupported={speechSupported}
                          activeSpeechKey={activeSpeechKey}
                          speechError={
                            speechState.errorOwner === phrase.id ? speechState.errorMessage : null
                          }
                          speechHint={
                            speechState.hintOwner === phrase.id ? speechState.hintMessage : null
                          }
                          inAppInfo={inAppInfo}
                          initialSwapIndex={matchedSwapIndex}
                          onToggleBookmark={toggleBookmark}
                          onShowBigText={handleShowBigText}
                        />
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-4 rounded-xl border border-dashed border-neutral-300 bg-white p-6 text-center dark:border-neutral-700 dark:bg-neutral-900">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        &ldquo;{searchQuery.trim()}&rdquo;에 대한 결과가 없습니다.
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        다른 키워드나 초성으로 검색하거나 새 표현 추가를 요청해 보세요.
                      </p>
                    </div>

                    {tripFilter !== 'all' && allTripSearchResults.length > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setTripFilter('all')}
                      >
                        전체 여행 모드에서 {allTripSearchResults.length}개 결과 보기
                      </Button>
                    )}
                  </div>
                )}

                <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-100 p-4 dark:border-neutral-800 dark:bg-neutral-900 sm:flex-row sm:items-center">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                      원하는 표현이 없나요?
                    </p>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                      검색어가 자동으로 입력된 요청 폼으로 로그인 없이 바로 제보할 수 있습니다.
                    </p>
                  </div>
                  <a
                    href={issueUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-white"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    이 표현 추가 요청하기
                  </a>
                </div>
              </div>
            )}
          </div>
        ) : (
          <SavedNotebookView
            tripFilterControl={<TripFilterSegment value={tripFilter} onChange={setTripFilter} />}
            customEntries={customEntries}
            allBookmarkedPhrases={allBookmarkedPhrases}
            scopedBookmarkedPhrases={scopedBookmarkedPhrases}
            bookmarkIds={bookmarkIds}
            categoryLabelMap={categoryLabelMap}
            showSpacing={prefs.showSpacing}
            showPause={prefs.showPause}
            showFurigana={prefs.showFurigana}
            showPronunciation={prefs.showPronunciation}
            showGloss={prefs.showGloss}
            pronunciationFirst={prefs.pronunciationFirst}
            textScale={textScale}
            speechSupported={speechSupported}
            activeSpeechKey={activeSpeechKey}
            speechState={speechState}
            inAppInfo={inAppInfo}
            optionsOpen={openPanel === 'options'}
            onToggleOptions={() => setOpenPanel((prev) => (prev === 'options' ? 'none' : 'options'))}
            displayOptionsPanel={displayOptionsPanel}
            onToggleBookmark={toggleBookmark}
            onClearBookmarks={clearBookmarks}
            onShowBigText={handleShowBigText}
            onStartQuiz={handleStartQuiz}
            onStartAudioLoop={handleStartAudioLoop}
            onOpenAddEntry={() => {
              setAudioLoopConfig(null);
              setEntryModal({ open: true, editing: null });
            }}
            onEditEntry={(entry) => {
              setAudioLoopConfig(null);
              setEntryModal({ open: true, editing: entry });
            }}
            onDeleteEntry={deleteCustomEntry}
            onImportBackupText={handleImportBackupText}
            onResetTripFilter={() => setTripFilter('all')}
            onGoToStudy={() => handleSelectMode('study')}
          />
        )}
      </main>

      <footer className="mt-10 border-t border-neutral-200 pt-6 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-neutral-700 dark:text-neutral-300">
              © 2026 Wakachi
            </span>
            <button
              type="button"
              onClick={() => setAboutModalOpen(true)}
              className="hover:text-neutral-950 dark:hover:text-neutral-100"
            >
              정보 / 라이선스
            </button>
            <a
              href="https://github.com/yunkon-kim/wakachi/blob/main/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-neutral-950 dark:hover:text-neutral-100"
            >
              MIT <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href="https://github.com/yunkon-kim/wakachi/blob/main/data/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-neutral-950 dark:hover:text-neutral-100"
            >
              CC BY-NC-ND 4.0 <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={buildPhraseRequestFormUrl({ tripFilter })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-neutral-950 dark:hover:text-neutral-100"
            >
              표현 제보 <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-2.5 py-1 font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
            >
              <GitHubIcon className="h-3.5 w-3.5 shrink-0" />
              <span>GitHub</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>

      <ScenarioModal
        open={scenarioModalOpen}
        tripFilter={tripFilter}
        phrases={dataset.phrases}
        categoryLabelMap={categoryLabelMap}
        showSpacing={prefs.showSpacing}
        showPause={prefs.showPause}
        showFurigana={prefs.showFurigana}
        showPronunciation={prefs.showPronunciation}
        showGloss={prefs.showGloss}
        pronunciationFirst={prefs.pronunciationFirst}
        textScale={textScale}
        bookmarkSet={bookmarkSet}
        speechSupported={speechSupported}
        activeSpeechKey={activeSpeechKey}
        speechState={speechState}
        inAppInfo={inAppInfo}
        onToggleBookmark={toggleBookmark}
        onShowBigText={handleShowBigText}
        onStartQuiz={handleStartQuiz}
        onClose={() => setScenarioModalOpen(false)}
      />

      <CheatsheetModal
        open={cheatsheetModalOpen}
        showSpacing={prefs.showSpacing}
        showPause={prefs.showPause}
        showFurigana={prefs.showFurigana}
        showPronunciation={prefs.showPronunciation}
        pronunciationFirst={prefs.pronunciationFirst}
        speechSupported={speechSupported}
        activeSpeechKey={activeSpeechKey}
        speechState={speechState}
        onClose={() => setCheatsheetModalOpen(false)}
      />

      <BigTextModal
        phrase={activeBigText?.phrase ?? null}
        initialSwapIndex={activeBigText?.swapIndex ?? null}
        inAppInfo={inAppInfo}
        onClose={() => setActiveBigText(null)}
      />

      <CustomEntryModal
        open={entryModal.open}
        editingEntry={entryModal.editing}
        speechSupported={speechSupported}
        activeSpeechKey={activeSpeechKey}
        isOnline={isOnline}
        onClose={() => setEntryModal({ open: false, editing: null })}
        onSave={handleSaveCustomEntry}
      />

      <QuizModal
        open={quizConfig.open}
        title={quizConfig.title}
        items={quizConfig.items}
        fallbackPool={fallbackQuizPool}
        showSpacing={prefs.showSpacing}
        showFurigana={prefs.showFurigana}
        showPronunciation={prefs.showPronunciation}
        pronunciationFirst={prefs.pronunciationFirst}
        textScale={textScale}
        speechSupported={speechSupported}
        activeSpeechKey={activeSpeechKey}
        speechError={speechState.errorOwner === 'quiz' ? speechState.errorMessage : null}
        speechHint={speechState.hintOwner === 'quiz' ? speechState.hintMessage : null}
        onClose={() => setQuizConfig((prev) => ({ ...prev, open: false }))}
      />

      <OfflineModal
        open={offlineModalOpen}
        onClose={() => setOfflineModalOpen(false)}
        offlineState={offlineState}
        savedMeta={savedMeta}
        remoteVersion={remoteVersion}
        isOnline={isOnline}
        onRemoteVersionChange={setRemoteVersion}
      />

      <AboutModal
        open={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
        datasetVersion={dataset.version}
        phraseCount={dataset.phraseCount}
        categoryCount={dataset.categoryCount}
        tripFilter={tripFilter}
      />

      <nav
        aria-label="하단 모드 탭"
        data-safe-area="bottom"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur-sm dark:border-neutral-800 dark:bg-neutral-950/95 md:hidden"
      >
        <div className="grid grid-cols-3">
          <button
            type="button"
            aria-current={mode === 'study' ? 'page' : undefined}
            onClick={() => handleSelectMode('study')}
            className={cn(
              'flex min-h-14 touch-manipulation flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors',
              mode === 'study'
                ? 'text-brand'
                : 'text-neutral-500 dark:text-neutral-400'
            )}
          >
            <BookOpen className="h-5 w-5" aria-hidden="true" />
            <span>학습</span>
          </button>
          <button
            type="button"
            aria-current={mode === 'search' ? 'page' : undefined}
            onClick={() => handleSelectMode('search')}
            className={cn(
              'flex min-h-14 touch-manipulation flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors',
              mode === 'search'
                ? 'text-brand'
                : 'text-neutral-500 dark:text-neutral-400'
            )}
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            <span>검색</span>
          </button>
          <button
            type="button"
            aria-current={mode === 'saved' ? 'page' : undefined}
            onClick={() => handleSelectMode('saved')}
            className={cn(
              'flex min-h-14 touch-manipulation flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors',
              mode === 'saved'
                ? 'text-brand'
                : 'text-neutral-500 dark:text-neutral-400'
            )}
          >
            <span className="relative inline-flex items-center">
              <Bookmark className="h-5 w-5" aria-hidden="true" />
              {hasAnySavedItem && (
                <span
                  className={cn(
                    'ml-1 rounded-full px-1.5 py-0.5 text-xs leading-none',
                    mode === 'saved'
                      ? 'bg-brand text-brand-foreground'
                      : 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                  )}
                >
                  {savedBadgeCount}
                </span>
              )}
            </span>
            <span>내 표현</span>
          </button>
        </div>
      </nav>

      {audioLoopConfig && (
        <AudioLoopBar
          key={audioLoopConfig.id}
          title={audioLoopConfig.title}
          items={audioLoopConfig.items}
          pronunciationFirst={prefs.pronunciationFirst}
          speechError={
            speechState.errorOwner === AUDIO_LOOP_OWNER_ID ? speechState.errorMessage : null
          }
          onClose={handleCloseAudioLoop}
        />
      )}

      {showBackToTop &&
        !audioLoopConfig &&
        !activeBigText &&
        !offlineModalOpen &&
        !aboutModalOpen &&
        !entryModal.open &&
        !quizConfig.open &&
        !scenarioModalOpen &&
        !cheatsheetModalOpen && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="맨 위로 이동"
          className="fixed right-4 bottom-20 z-40 inline-flex h-11 touch-manipulation items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-900 shadow-sm transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 md:bottom-6"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
          <span>맨 위로</span>
        </button>
      )}
    </div>
  );
}

interface TripFilterSegmentProps {
  value: TripFilter;
  onChange: (next: TripFilter) => void;
}

function TripFilterSegment({ value, onChange }: TripFilterSegmentProps) {
  return (
    <div
      role="tablist"
      aria-label="여행 유형 선택"
      className="inline-flex items-center gap-0.5 rounded-lg border border-neutral-200 bg-neutral-100 p-0.5 dark:border-neutral-800 dark:bg-neutral-900"
    >
      {TRIP_TABS.map((tab) => {
        const Icon = tab.icon;
        const active = value === tab.id;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            aria-label={tab.ariaLabel}
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex min-h-8 touch-manipulation items-center justify-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors sm:px-3 sm:text-sm',
              active
                ? 'bg-white text-neutral-950 shadow-sm dark:bg-neutral-800 dark:text-neutral-50'
                : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-neutral-100'
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface ToggleChipProps {
  active: boolean;
  label: string;
  highlight?: 'mono' | 'amber';
  onClick: () => void;
}

function ToggleChip({ active, label, highlight = 'mono', onClick }: ToggleChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'min-h-9 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
        active
          ? highlight === 'amber'
            ? 'bg-amber-600 text-white dark:bg-amber-500 dark:text-neutral-950'
            : 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
          : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'
      )}
    >
      {label}
    </button>
  );
}

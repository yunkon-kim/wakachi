import { TIP_PAUSE_TOKEN } from '@/lib/tipFormat';

export const QUICK_NOTE_PRESETS = ['여행', '출장', '과외', '식당', '쇼핑', '회식'] as const;

const PAUSE_TOKEN_TRIMMED = '[쉼]';
const KANJI_PATTERN = /[\u4e00-\u9faf\u3400-\u4dbf々]/;
const LEADING_LIST_MARKER_PATTERN =
  /^(?:[-*+]\s*\[[ xX\u2713\u2714]\]\s*|\[[ xX\u2713\u2714]\]\s*|[-*+\u2022\u25e6\u25aa\u25ab\u25b8\u2023\u203b\u30fb\u00b7\u2610\u2611\u2713\u2714\u25cb\u25cf\u25ef\u25c9]\s+|\d+[.)]\s+)/;

/**
 * Strips leading checklist/bullet markers copied from notes apps (e.g., "- [ ] ", "1. ")
 * while keeping normal leading numbers like "1日(ついたち)" or "3泊4日" intact.
 */
export function cleanPastedLine(raw: string): string {
  let cleaned = raw.replace(/[\r\n]+/g, ' ').trim();
  for (let i = 0; i < 3; i += 1) {
    const next = cleaned.replace(LEADING_LIST_MARKER_PATTERN, '').trimStart();
    if (next === cleaned) {
      break;
    }
    cleaned = next;
  }
  return cleaned;
}
export const INLINE_FURIGANA_PATTERN =
  /([0-9０-９\u4e00-\u9faf\u3400-\u4dbf々]+)[(（]([\u3040-\u309f\u30a0-\u30ffー]+)[)）]/g;

/**
 * Parses inline Format-1 furigana annotations like "領収書(りょうしゅうしょ)を"
 * or "お水（みず）を" into display kanji (jp) and pure reading (kana).
 */
export function parseInlineFuriganaToken(token: string): {
  jp: string;
  kana: string;
  hasFurigana: boolean;
} {
  INLINE_FURIGANA_PATTERN.lastIndex = 0;
  if (!INLINE_FURIGANA_PATTERN.test(token)) {
    return { jp: token, kana: token, hasFurigana: false };
  }
  INLINE_FURIGANA_PATTERN.lastIndex = 0;
  const jp = token.replace(INLINE_FURIGANA_PATTERN, '$1');
  INLINE_FURIGANA_PATTERN.lastIndex = 0;
  const kana = token.replace(INLINE_FURIGANA_PATTERN, '$2');
  return { jp, kana, hasFurigana: jp !== kana };
}

function autoSpaceSingleClause(clause: string): string {
  const compact = clause.replace(/\s+/g, '');
  if (!compact) {
    return '';
  }

  // Extract inline furigana annotations with their character offsets in the clean string
  // so Intl.Segmenter operates on natural Japanese and annotations stay attached accurately.
  const annotations: Array<{ offset: number; rawParen: string }> = [];
  let clean = '';
  let lastIndex = 0;
  INLINE_FURIGANA_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = INLINE_FURIGANA_PATTERN.exec(compact);
  while (match !== null) {
    const baseText = match[1];
    const readingText = match[2];
    const openParen = match[0].includes('（') ? '（' : '(';
    const closeParen = openParen === '（' ? '）' : ')';
    clean += compact.slice(lastIndex, match.index) + baseText;
    annotations.push({
      offset: clean.length,
      rawParen: `${openParen}${readingText}${closeParen}`,
    });
    lastIndex = match.index + match[0].length;
    match = INLINE_FURIGANA_PATTERN.exec(compact);
  }
  clean += compact.slice(lastIndex);

  const spacedChunks = mergeBunsetsuTokens(segmentClause(clean));
  if (annotations.length === 0) {
    return spacedChunks.join(' ');
  }

  let cursor = 0;
  let annIdx = 0;
  const restored = spacedChunks.map((chunk) => {
    const chunkStart = cursor;
    const chunkEnd = cursor + chunk.length;
    let out = '';
    let localPos = 0;
    while (annIdx < annotations.length && annotations[annIdx].offset <= chunkEnd) {
      const targetLocal = annotations[annIdx].offset - chunkStart;
      out += chunk.slice(localPos, targetLocal) + annotations[annIdx].rawParen;
      localPos = targetLocal;
      annIdx += 1;
    }
    out += chunk.slice(localPos);
    cursor = chunkEnd;
    return out;
  });

  return restored.join(' ');
}
const PUNCTUATION_ONLY_PATTERN = /^[。？！、?!,.]+$/;
const TRAILING_PUNCTUATION_PATTERN = /[。？！、?!.,]+$/;
const DIGITS_ONLY_PATTERN = /^[0-9０-９]+$/;

const TRAILING_MERGE_TOKENS = new Set([
  'は',
  'を',
  'に',
  'で',
  'の',
  'が',
  'へ',
  'と',
  'も',
  'から',
  'まで',
  'だけ',
  'より',
  'か',
  'ね',
  'よ',
  'わ',
  'です',
  'でした',
  'ですか',
  'ます',
  'ました',
  'ません',
  'ませんか',
  'たい',
  'たいです',
  'て',
  'って',
  'た',
  'った',
  'だ',
  'ない',
  'ないです',
  'ましょう',
  'します',
  'しました',
  'しません',
  'できます',
  'できますか',
  'いたします',
  'くださいません',
  'ましょうか',
]);

const LEADING_MERGE_PREFIXES = new Set(['お', 'ご']);

const KEEP_SPLIT_TOKENS = new Set([
  'ください',
  'います',
  'いますか',
  'いません',
  'いただけますか',
  'もらえますか',
  'ございます',
  'ございました',
]);

const COUNTER_TOKENS = new Set([
  '杯',
  '名',
  '人',
  '泊',
  '日',
  '回',
  '個',
  'つ',
  '本',
  '枚',
  '円',
  '分',
  '時',
  '週',
  '週間',
  'ヶ月',
  'か月',
  '番',
  '階',
]);

const TRAILING_KANJI_SUFFIXES = new Set(['書', '駅', '店', '券', '場', '口', '室', '所', '線', '円']);

function segmentClause(clause: string): string[] {
  const compact = clause.replace(/\s+/g, '');
  if (!compact) {
    return [];
  }

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('ja', { granularity: 'word' });
    const raw: string[] = [];
    for (const part of segmenter.segment(compact)) {
      if (part.segment.trim().length > 0) {
        raw.push(part.segment);
      }
    }
    return raw;
  }

  // Fallback for environments without Intl.Segmenter: split on punctuation boundaries.
  return compact.match(/[^。？！、?!,.]+|[。？！、?!,.]+/g) ?? [compact];
}

function mergeBunsetsuTokens(rawTokens: string[]): string[] {
  const merged: string[] = [];
  let i = 0;

  while (i < rawTokens.length) {
    let current = rawTokens[i];
    i += 1;

    // Attach standalone honorific prefix お / ご to the following word.
    while (LEADING_MERGE_PREFIXES.has(current) && i < rawTokens.length) {
      const next = rawTokens[i];
      if (PUNCTUATION_ONLY_PATTERN.test(next)) {
        break;
      }
      current += next;
      i += 1;
    }

    // Attach digits with an immediately following counter (e.g., 2名, 1杯, 3泊).
    if (DIGITS_ONLY_PATTERN.test(current) && i < rawTokens.length && COUNTER_TOKENS.has(rawTokens[i])) {
      current += rawTokens[i];
      i += 1;
    }

    // Attach trailing particles, copulas, verbal suffixes, and punctuation to the current unit.
    while (i < rawTokens.length) {
      const next = rawTokens[i];
      if (PUNCTUATION_ONLY_PATTERN.test(next)) {
        current += next;
        i += 1;
        continue;
      }
      if (KEEP_SPLIT_TOKENS.has(next)) {
        break;
      }
      if (TRAILING_KANJI_SUFFIXES.has(next) && KANJI_PATTERN.test(current)) {
        current += next;
        i += 1;
        continue;
      }
      // Merge suru-verb stem し + polite ending (e.g., お願い + し + ます).
      if (
        next === 'し' &&
        i + 1 < rawTokens.length &&
        /^(ます|ました|ません|ませんか|たい|たいです|て)$/.test(rawTokens[i + 1])
      ) {
        current += next + rawTokens[i + 1];
        i += 2;
        continue;
      }
      if (TRAILING_MERGE_TOKENS.has(next)) {
        current += next;
        i += 1;
        continue;
      }
      // Merge common split verb/polite endings (e.g., くだ + さい, です + か, まし + た).
      if (next === 'さい' && current.endsWith('くだ')) {
        current += next;
        i += 1;
        continue;
      }
      if (
        (next === 'か' || next === 'た' || next === 'ん' || next === 'ね' || next === 'よ') &&
        /(です|ます|まし|ませ|でし|しまし|できまし|できませ|いたしまし)$/.test(current)
      ) {
        current += next;
        i += 1;
        continue;
      }
      if (next === 'て' && current.length > 0) {
        current += next;
        i += 1;
        continue;
      }
      if (
        current === 'お' ||
        current === 'ご'
      ) {
        current += next;
        i += 1;
        continue;
      }
      break;
    }

    if (merged.length > 0 && PUNCTUATION_ONLY_PATTERN.test(current)) {
      merged[merged.length - 1] += current;
    } else {
      merged.push(current);
    }
  }

  return merged;
}

export interface SmartCustomEntryParseResult {
  ko: string;
  jp: string;
  koPron: string;
  hasInlineFurigana: boolean;
  recognizedLines: number;
}

const KANA_CHAR_PATTERN = /[\u3040-\u309f\u30a0-\u30ff]/;
const HANGUL_CHAR_PATTERN = /[가-힣]/;
const PRONUNCIATION_ENDING_PATTERN = /(데스|마스|카|까|사이|타|시타|센|요|네)$/;

function countMatches(text: string, pattern: RegExp): number {
  const globalPattern = new RegExp(pattern.source, 'g');
  return (text.match(globalPattern) ?? []).length;
}

function hasInlineFurigana(text: string): boolean {
  INLINE_FURIGANA_PATTERN.lastIndex = 0;
  return INLINE_FURIGANA_PATTERN.test(text);
}

function splitMixedSingleLine(line: string): string[] {
  const hasJa = KANA_CHAR_PATTERN.test(line) || KANJI_PATTERN.test(line);
  const hasKo = HANGUL_CHAR_PATTERN.test(line);
  if (!hasJa || !hasKo) {
    return [line];
  }

  // Explicit delimiter (e.g. "jp / ko", "jp - ko", "ko: jp")
  const delimMatch = /^(.*?)\s+(?:\/|\||-|：|:)\s+(.*)$/.exec(line);
  if (delimMatch) {
    const left = delimMatch[1].trim();
    const right = delimMatch[2].trim();
    const leftHasJa = KANA_CHAR_PATTERN.test(left) || KANJI_PATTERN.test(left);
    const leftHasKo = HANGUL_CHAR_PATTERN.test(left);
    const rightHasJa = KANA_CHAR_PATTERN.test(right) || KANJI_PATTERN.test(right);
    const rightHasKo = HANGUL_CHAR_PATTERN.test(right);
    if ((leftHasJa && !leftHasKo && rightHasKo) || (leftHasKo && !leftHasJa && rightHasJa)) {
      return [left, right];
    }
  }

  // Japanese sentence ending punctuation followed by Korean
  const jpEndMatch = /^(.*[。？！?!])\s+([가-힣].*)$/.exec(line);
  if (jpEndMatch) {
    return [jpEndMatch[1].trim(), jpEndMatch[2].trim()];
  }

  // Japanese char / furigana paren followed by Korean
  const jpKoMatch = /^(.*[\u3040-\u30ff\u4e00-\u9faf)）])\s+([가-힣].*)$/.exec(line);
  if (jpKoMatch && !HANGUL_CHAR_PATTERN.test(jpKoMatch[1])) {
    return [jpKoMatch[1].trim(), jpKoMatch[2].trim()];
  }

  // Korean followed by Japanese
  const koJpMatch = /^(.*[가-힣][.?!]?)\s+([\u3040-\u30ff\u4e00-\u9faf].*)$/.exec(line);
  if (koJpMatch && !KANA_CHAR_PATTERN.test(koJpMatch[1])) {
    return [koJpMatch[1].trim(), koJpMatch[2].trim()];
  }

  return [line];
}

function classifySmartLine(line: string): 'jp' | 'ko' {
  const hasKana = KANA_CHAR_PATTERN.test(line);
  const hasKanji = KANJI_PATTERN.test(line);
  const hasHangul = HANGUL_CHAR_PATTERN.test(line);
  const hasFurigana = hasInlineFurigana(line);

  if (hasFurigana) {
    return 'jp';
  }
  if ((hasKana || hasKanji) && !hasHangul) {
    return 'jp';
  }
  if (hasHangul && !hasKana && !hasKanji) {
    return 'ko';
  }
  return countMatches(line, /[\u3040-\u30ff\u4e00-\u9faf]/) >= countMatches(line, HANGUL_CHAR_PATTERN)
    ? 'jp'
    : 'ko';
}

function looksLikeKoreanPronunciation(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) {
    return false;
  }
  if (trimmed.includes('-')) {
    return true;
  }
  if (/[.?!。？！]$/.test(trimmed)) {
    return false;
  }
  return PRONUNCIATION_ENDING_PATTERN.test(trimmed);
}

/**
 * Parses a pasted multi-line (or collapsed single-line) phrase note into Korean meaning,
 * Japanese expression, and reading/pronunciation.
 * When the Japanese line contains inline furigana annotations like "聞（き）", koPron
 * keeps the full furigana-annotated Japanese string so users who disable ruby furigana
 * can still view inline readings in the pronunciation field.
 */
export function parseSmartCustomEntry(raw: string): SmartCustomEntryParseResult {
  const cleanedLines = raw
    .split(/\r?\n/)
    .map((line) => cleanPastedLine(line))
    .filter((line) => line.length > 0);

  if (cleanedLines.length === 0) {
    return { ko: '', jp: '', koPron: '', hasInlineFurigana: false, recognizedLines: 0 };
  }

  const lines = cleanedLines.length === 1 ? splitMixedSingleLine(cleanedLines[0]) : cleanedLines;

  const jpLines: string[] = [];
  const koLines: string[] = [];
  for (const line of lines) {
    if (classifySmartLine(line) === 'jp') {
      jpLines.push(line);
    } else {
      koLines.push(line);
    }
  }

  const jp = jpLines[0] ?? '';
  const inlineFurigana = jp.length > 0 && hasInlineFurigana(jp);
  let ko = '';
  let koPron = '';

  if (koLines.length === 1) {
    ko = koLines[0];
  } else if (koLines.length >= 2) {
    const firstIsPron = looksLikeKoreanPronunciation(koLines[0]);
    const secondIsPron = looksLikeKoreanPronunciation(koLines[1]);
    if (secondIsPron && !firstIsPron) {
      ko = koLines[0];
      koPron = koLines[1];
    } else if (firstIsPron && !secondIsPron) {
      ko = koLines[1];
      koPron = koLines[0];
    } else {
      ko = koLines[0];
      koPron = koLines[1];
    }
  }

  if (!koPron && jp) {
    if (inlineFurigana) {
      koPron = jp;
    } else {
      const converted = kanaToKoreanPronunciation(jp);
      if (!converted.hasKanji) {
        koPron = converted.text;
      }
    }
  }

  return {
    ko,
    jp,
    koPron,
    hasInlineFurigana: inlineFurigana,
    recognizedLines: lines.length,
  };
}

/**
 * Automatically inserts Wakachi Bunsetsu spaces into Japanese text while preserving [쉼] markers.
 */
export function autoSpaceJapanese(raw: string): string {
  const trimmed = cleanPastedLine(raw);
  if (!trimmed) {
    return '';
  }

  const clauses = trimmed
    .split(/\s*\[쉼\]\s*/)
    .map((clause) => autoSpaceSingleClause(clause))
    .filter((clause) => clause.length > 0);

  return clauses.join(TIP_PAUSE_TOKEN);
}

const KATAKANA_DIGRAPH_MAP: Record<string, string> = {
  ティ: '티',
  ディ: '디',
  ファ: '파',
  フィ: '피',
  フェ: '페',
  フォ: '포',
  ウィ: '위',
  ウェ: '웨',
  ウォ: '워',
  ヴァ: '바',
  ヴィ: '비',
  ヴェ: '베',
  ヴォ: '보',
  シェ: '셰',
  ジェ: '제',
  チェ: '체',
  ツァ: '차',
  ツィ: '치',
  ツェ: '체',
  ツォ: '초',
};

const HIRA_DIGRAPH_MAP: Record<string, string> = {
  きゃ: '캬',
  きゅ: '큐',
  きょ: '쿄',
  しゃ: '샤',
  しゅ: '슈',
  しょ: '쇼',
  ちゃ: '차',
  ちゅ: '추',
  ちょ: '초',
  にゃ: '냐',
  にゅ: '뉴',
  にょ: '뇨',
  ひゃ: '햐',
  ひゅ: '휴',
  ひょ: '효',
  みゃ: '먀',
  みゅ: '뮤',
  みょ: '묘',
  りゃ: '랴',
  りゅ: '류',
  りょ: '료',
  ぎゃ: '갸',
  ぎゅ: '규',
  ぎょ: '교',
  じゃ: '자',
  じゅ: '주',
  じょ: '조',
  ぢゃ: '자',
  ぢゅ: '주',
  ぢょ: '조',
  びゃ: '뱌',
  びゅ: '뷰',
  びょ: '뵤',
  ぴゃ: '퍄',
  ぴゅ: '퓨',
  ぴょ: '표',
};

const HIRA_SINGLE_MAP: Record<string, string> = {
  あ: '아',
  い: '이',
  う: '우',
  え: '에',
  お: '오',
  か: '카',
  き: '키',
  く: '쿠',
  け: '케',
  こ: '코',
  さ: '사',
  し: '시',
  す: '스',
  せ: '세',
  そ: '소',
  た: '타',
  ち: '치',
  つ: '츠',
  て: '테',
  と: '토',
  な: '나',
  に: '니',
  ぬ: '누',
  ね: '네',
  の: '노',
  は: '하',
  ひ: '히',
  ふ: '후',
  へ: '헤',
  ほ: '호',
  ま: '마',
  み: '미',
  む: '무',
  め: '메',
  も: '모',
  や: '야',
  ゆ: '유',
  よ: '요',
  ら: '라',
  り: '리',
  る: '루',
  れ: '레',
  ろ: '로',
  わ: '와',
  を: '오',
  が: '가',
  ぎ: '기',
  ぐ: '구',
  げ: '게',
  ご: '고',
  ざ: '자',
  じ: '지',
  ず: '즈',
  ぜ: '제',
  ぞ: '조',
  だ: '다',
  ぢ: '지',
  づ: '즈',
  で: '데',
  ど: '도',
  ば: '바',
  び: '비',
  ぶ: '부',
  べ: '베',
  ぼ: '보',
  ぱ: '파',
  ぴ: '피',
  ぷ: '푸',
  ぺ: '페',
  ぽ: '포',
  ぁ: '아',
  ぃ: '이',
  ぅ: '우',
  ぇ: '에',
  ぉ: '오',
  ゃ: '야',
  ゅ: '유',
  ょ: '요',
};

const O_ROW_KANA = new Set([
  'お',
  'こ',
  'そ',
  'と',
  'の',
  'ほ',
  'も',
  'よ',
  'ろ',
  'ご',
  'ぞ',
  'ど',
  'ぼ',
  'ぽ',
  'ょ',
  'ぉ',
]);

const U_ROW_KANA = new Set([
  'う',
  'く',
  'す',
  'つ',
  'ぬ',
  'ふ',
  'む',
  'ゆ',
  'る',
  'ぐ',
  'ず',
  'づ',
  'ぶ',
  'ぷ',
  'ゅ',
  'ぅ',
]);

const I_ROW_KANA = new Set([
  'い',
  'き',
  'し',
  'ち',
  'に',
  'ひ',
  'み',
  'り',
  'ぎ',
  'じ',
  'ぢ',
  'び',
  'ぴ',
  'ぃ',
]);

const E_ROW_KANA = new Set([
  'え',
  'け',
  'げ',
  'せ',
  'ぜ',
  'て',
  'で',
  'ね',
  'へ',
  'べ',
  'ぺ',
  'め',
  'れ',
]);

const SOKUON_FORTIS_SINGLE_MAP: Record<string, string> = {
  か: '까',
  き: '끼',
  く: '꾸',
  け: '께',
  こ: '꼬',
  た: '따',
  て: '떼',
  と: '또',
  ぱ: '빠',
  ぴ: '삐',
  ぷ: '뿌',
  ぺ: '뻬',
  ぽ: '뽀',
};

const SOKUON_FORTIS_DIGRAPH_MAP: Record<string, string> = {
  きゃ: '꺄',
  きゅ: '뀨',
  きょ: '꾜',
  ぴゃ: '뺘',
  ぴゅ: '쀼',
  ぴょ: '뾰',
};

const BILABIAL_AFTER_N = new Set([
  'ぱ',
  'ぴ',
  'ぷ',
  'ぺ',
  'ぽ',
  'ば',
  'び',
  'ぶ',
  'べ',
  'ぼ',
  'ま',
  'み',
  'む',
  'め',
  'も',
]);

function toHiragana(ch: string): string {
  const code = ch.charCodeAt(0);
  if (code >= 0x30a1 && code <= 0x30f6) {
    return String.fromCharCode(code - 0x60);
  }
  return ch;
}

function appendBatchim(result: string, jongIndex: number, fallback: string): string {
  if (result.length === 0) {
    return fallback;
  }
  const lastCode = result.charCodeAt(result.length - 1);
  if (lastCode >= 0xac00 && lastCode <= 0xd7a3) {
    const jong = (lastCode - 0xac00) % 28;
    if (jong === 0) {
      return result.slice(0, -1) + String.fromCharCode(lastCode + jongIndex);
    }
  }
  return result + fallback;
}

function convertKanaToken(rawToken: string): string {
  const token = rawToken.replace(TRAILING_PUNCTUATION_PATTERN, '');
  if (!token) {
    return '';
  }

  let out = '';
  let prevVowelKana = '';
  let afterSokuon = false;
  let i = 0;

  while (i < token.length) {
    const pairRaw = token.slice(i, i + 2);
    if (pairRaw in KATAKANA_DIGRAPH_MAP) {
      out += KATAKANA_DIGRAPH_MAP[pairRaw];
      prevVowelKana = toHiragana(pairRaw[1]);
      afterSokuon = false;
      i += 2;
      continue;
    }

    const chRaw = token[i];
    if (chRaw === 'ー') {
      if (out.length > 0 && !out.endsWith('-')) {
        out += '-';
      }
      prevVowelKana = '';
      afterSokuon = false;
      i += 1;
      continue;
    }

    const ch = toHiragana(chRaw);
    const nextRaw = token[i + 1];
    const nextHira = nextRaw ? toHiragana(nextRaw) : '';
    const pairHira = nextHira ? ch + nextHira : '';

    if (pairHira && pairHira in HIRA_DIGRAPH_MAP) {
      out +=
        afterSokuon && pairHira in SOKUON_FORTIS_DIGRAPH_MAP
          ? SOKUON_FORTIS_DIGRAPH_MAP[pairHira]
          : HIRA_DIGRAPH_MAP[pairHira];
      prevVowelKana = pairHira[1];
      afterSokuon = false;
      i += 2;
      continue;
    }

    if (ch === 'っ') {
      out = appendBatchim(out, 19, '');
      prevVowelKana = '';
      afterSokuon = true;
      i += 1;
      continue;
    }

    if (ch === 'ん') {
      if (nextHira && BILABIAL_AFTER_N.has(nextHira)) {
        out = appendBatchim(out, 16, '음');
      } else {
        out = appendBatchim(out, 4, '은');
      }
      prevVowelKana = '';
      afterSokuon = false;
      i += 1;
      continue;
    }

    // Long vowel marks: o-row + う/お, u-row + う, i-row + い, e-row + い (mark with ASCII '-').
    if (
      prevVowelKana &&
      ((O_ROW_KANA.has(prevVowelKana) && (ch === 'う' || ch === 'お')) ||
        (U_ROW_KANA.has(prevVowelKana) && ch === 'う') ||
        (I_ROW_KANA.has(prevVowelKana) && ch === 'い') ||
        (E_ROW_KANA.has(prevVowelKana) && ch === 'い'))
    ) {
      if (out.length > 0 && !out.endsWith('-')) {
        out += '-';
      }
      prevVowelKana = '';
      afterSokuon = false;
      i += 1;
      continue;
    }

    // Trailing particles は -> 와, へ -> 에.
    if (ch === 'は' && i === token.length - 1 && token.length >= 2 && chRaw === 'は') {
      out += '와';
      prevVowelKana = '';
      afterSokuon = false;
      i += 1;
      continue;
    }
    if (ch === 'へ' && i === token.length - 1 && token.length >= 2 && chRaw === 'へ') {
      out += '에';
      prevVowelKana = '';
      afterSokuon = false;
      i += 1;
      continue;
    }

    if (ch in HIRA_SINGLE_MAP) {
      out +=
        afterSokuon && ch in SOKUON_FORTIS_SINGLE_MAP
          ? SOKUON_FORTIS_SINGLE_MAP[ch]
          : HIRA_SINGLE_MAP[ch];
      prevVowelKana = ch;
      afterSokuon = false;
      i += 1;
      continue;
    }

    // Preserve kanji or non-kana characters so users can manually polish them.
    out += chRaw;
    prevVowelKana = '';
    afterSokuon = false;
    i += 1;
  }

  // Question endings ~ですか / ~ますか are spoken close to ~데스까 / ~마스까.
  if (out.endsWith('데스카') || out.endsWith('마스카')) {
    out = out.slice(0, -1) + '까';
  }

  return out;
}

/**
 * Converts kana segments inside spaced Japanese text into Korean pronunciation with '-' long vowels.
 * Preserves [쉼] markers and reports whether any kanji characters remain.
 */
export function kanaToKoreanPronunciation(input: string): { text: string; hasKanji: boolean } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { text: '', hasKanji: false };
  }

  const resolvedTokens = trimmed
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .map((token) => (token === PAUSE_TOKEN_TRIMMED ? token : parseInlineFuriganaToken(token).kana));
  const hasKanji = resolvedTokens.some(
    (token) => token !== PAUSE_TOKEN_TRIMMED && KANJI_PATTERN.test(token)
  );
  const converted: string[] = [];

  for (const token of resolvedTokens) {
    if (token === PAUSE_TOKEN_TRIMMED) {
      converted.push(PAUSE_TOKEN_TRIMMED);
    } else {
      const pron = convertKanaToken(token);
      if (pron.length > 0) {
        converted.push(pron);
      }
    }
  }

  return {
    text: converted.join(' '),
    hasKanji,
  };
}

/**
 * Toggles a [쉼] pause marker immediately after chunkIndexAfter in the Japanese field.
 * Mirrors the pause marker onto koPron when word counts match.
 */
export function toggleCustomPauseBetween(
  jp: string,
  koPron: string,
  chunkIndexAfter: number
): { jp: string; koPron: string } {
  const tokens = jp
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);

  const chunks: Array<{ text: string; pauseAfter: boolean }> = [];
  for (const token of tokens) {
    if (token === PAUSE_TOKEN_TRIMMED) {
      if (chunks.length > 0) {
        chunks[chunks.length - 1].pauseAfter = true;
      }
      continue;
    }
    chunks.push({ text: token, pauseAfter: false });
  }

  if (chunks.length < 2 || chunkIndexAfter < 0 || chunkIndexAfter >= chunks.length - 1) {
    return { jp, koPron };
  }

  chunks[chunkIndexAfter].pauseAfter = !chunks[chunkIndexAfter].pauseAfter;
  chunks[chunks.length - 1].pauseAfter = false;

  const nextJp = chunks
    .map((chunk, idx) => {
      if (idx === chunks.length - 1) {
        return chunk.text;
      }
      return chunk.text + (chunk.pauseAfter ? TIP_PAUSE_TOKEN : ' ');
    })
    .join('');

  const pronWords = koPron
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0 && token !== PAUSE_TOKEN_TRIMMED);

  let nextPron = koPron;
  if (pronWords.length === chunks.length) {
    nextPron = pronWords
      .map((word, idx) => {
        if (idx === pronWords.length - 1) {
          return word;
        }
        return word + (chunks[idx].pauseAfter ? TIP_PAUSE_TOKEN : ' ');
      })
      .join('');
  }

  return { jp: nextJp, koPron: nextPron };
}

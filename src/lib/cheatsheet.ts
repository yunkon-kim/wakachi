export type CheatsheetTabId = 'people' | 'money' | 'time' | 'days';

export interface CheatsheetItem {
  id: string;
  ko: string;
  jp: string;
  kana: string;
  koPron: string;
  note?: string;
}

export interface CheatsheetSection {
  title: string;
  items: CheatsheetItem[];
}

export interface CheatsheetTab {
  id: CheatsheetTabId;
  label: string;
  tip: string;
  sections: CheatsheetSection[];
}

export const CHEATSHEET_TABS: CheatsheetTab[] = [
  {
    id: 'people',
    label: '인원/개수',
    tip: '식당에서는 인원 뒤에 です(데스), 메뉴 주문에서는 개수 뒤에 ください(쿠다사이)를 붙이면 바로 통합니다.',
    sections: [
      {
        title: '인원 수',
        items: [
          { id: 'people-1', ko: '1명', jp: '一人', kana: 'ひとり', koPron: '히토리', note: '불규칙' },
          { id: 'people-2', ko: '2명', jp: '二人', kana: 'ふたり', koPron: '후타리', note: '불규칙' },
          { id: 'people-3', ko: '3명', jp: '三人', kana: 'さんにん', koPron: '산닌' },
          { id: 'people-4', ko: '4명', jp: '四人', kana: 'よにん', koPron: '요닌', note: '불규칙' },
          { id: 'people-5', ko: '5명', jp: '五人', kana: 'ごにん', koPron: '고닌' },
          { id: 'people-6', ko: '6명', jp: '六人', kana: 'ろくにん', koPron: '로쿠닌' },
          { id: 'people-7', ko: '7명', jp: '七人', kana: 'ななにん', koPron: '나나닌', note: 'なな/しち' },
          { id: 'people-8', ko: '8명', jp: '八人', kana: 'はちにん', koPron: '하치닌' },
          { id: 'people-9', ko: '9명', jp: '九人', kana: 'きゅうにん', koPron: '큐-닌' },
          { id: 'people-10', ko: '10명', jp: '十人', kana: 'じゅうにん', koPron: '주-닌' },
        ],
      },
      {
        title: '개수 / 주문',
        items: [
          { id: 'count-1', ko: '1개', jp: 'ひとつ', kana: 'ひとつ', koPron: '히토츠' },
          { id: 'count-2', ko: '2개', jp: 'ふたつ', kana: 'ふたつ', koPron: '후타츠' },
          { id: 'count-3', ko: '3개', jp: 'みっつ', kana: 'みっつ', koPron: '밋츠' },
          { id: 'count-4', ko: '4개', jp: 'よっつ', kana: 'よっつ', koPron: '욧츠' },
          { id: 'count-5', ko: '5개', jp: 'いつつ', kana: 'いつつ', koPron: '이츠츠' },
          { id: 'count-6', ko: '6개', jp: 'むっつ', kana: 'むっつ', koPron: '뭇츠' },
          { id: 'count-7', ko: '7개', jp: 'ななつ', kana: 'ななつ', koPron: '나나츠' },
          { id: 'count-8', ko: '8개', jp: 'やっつ', kana: 'やっつ', koPron: '얏츠' },
          { id: 'count-9', ko: '9개', jp: 'ここのつ', kana: 'ここのつ', koPron: '코코노츠' },
          { id: 'count-10', ko: '10개', jp: 'とお', kana: 'とお', koPron: '토-', note: 'つ 없음' },
        ],
      },
    ],
  },
  {
    id: 'money',
    label: '금액(엔)',
    tip: '300(산뱌쿠), 600(롯퍄쿠), 800(핫퍄쿠), 3,000(산젠), 8,000(핫센)만 불규칙 발음이라 미리 한 번씩 들어 두면 계산대에서 바로 들립니다.',
    sections: [
      {
        title: '백 단위',
        items: [
          { id: 'yen-100', ko: '100엔', jp: '百円', kana: 'ひゃくえん', koPron: '햐쿠엔' },
          { id: 'yen-200', ko: '200엔', jp: '二百円', kana: 'にひゃくえん', koPron: '니햐쿠엔' },
          { id: 'yen-300', ko: '300엔', jp: '三百円', kana: 'さんびゃくえん', koPron: '산뱌쿠엔', note: '불규칙' },
          { id: 'yen-500', ko: '500엔', jp: '五百円', kana: 'ごひゃくえん', koPron: '고햐쿠엔' },
          { id: 'yen-600', ko: '600엔', jp: '六百円', kana: 'ろっぴゃくえん', koPron: '롯퍄쿠엔', note: '불규칙' },
          { id: 'yen-800', ko: '800엔', jp: '八百円', kana: 'はっぴゃくえん', koPron: '핫퍄쿠엔', note: '불규칙' },
        ],
      },
      {
        title: '천 / 만 단위',
        items: [
          { id: 'yen-1000', ko: '1,000엔', jp: '千円', kana: 'せんえん', koPron: '센엔' },
          { id: 'yen-2000', ko: '2,000엔', jp: '二千円', kana: 'にせんえん', koPron: '니센엔' },
          { id: 'yen-3000', ko: '3,000엔', jp: '三千円', kana: 'さんぜんえん', koPron: '산젠엔', note: '불규칙' },
          { id: 'yen-5000', ko: '5,000엔', jp: '五千円', kana: 'ごせんえん', koPron: '고센엔' },
          { id: 'yen-8000', ko: '8,000엔', jp: '八千円', kana: 'はっせんえん', koPron: '핫센엔', note: '불규칙' },
          { id: 'yen-10000', ko: '10,000엔', jp: '一万円', kana: 'いちまんえん', koPron: '이치만엔' },
        ],
      },
    ],
  },
  {
    id: 'time',
    label: '시간/분',
    tip: '4시(요지), 7시(시치지), 9시(쿠지)와 1, 3, 4, 6, 8, 10분(ぷん)은 불규칙 발음입니다. "7시 반"은 七時 半(시치지 한)이라고 말합니다.',
    sections: [
      {
        title: '시 (몇 시)',
        items: [
          { id: 'hour-1', ko: '1시', jp: '一時', kana: 'いちじ', koPron: '이치지' },
          { id: 'hour-4', ko: '4시', jp: '四時', kana: 'よじ', koPron: '요지', note: '불규칙' },
          { id: 'hour-7', ko: '7시', jp: '七時', kana: 'しちじ', koPron: '시치지', note: '불규칙' },
          { id: 'hour-9', ko: '9시', jp: '九時', kana: 'くじ', koPron: '쿠지', note: '불규칙' },
          { id: 'hour-10', ko: '10시', jp: '十時', kana: 'じゅうじ', koPron: '주-지' },
          { id: 'hour-12', ko: '12시', jp: '十二時', kana: 'じゅうにじ', koPron: '주-니지' },
          { id: 'time-am', ko: '오전', jp: '午前', kana: 'ごぜん', koPron: '고젠' },
          { id: 'time-pm', ko: '오후', jp: '午後', kana: 'ごご', koPron: '고고' },
        ],
      },
      {
        title: '분 / 반',
        items: [
          { id: 'min-1', ko: '1분', jp: '一分', kana: 'いっぷん', koPron: '잇푼', note: '불규칙' },
          { id: 'min-3', ko: '3분', jp: '三分', kana: 'さんぷん', koPron: '산푼', note: '불규칙' },
          { id: 'min-4', ko: '4분', jp: '四分', kana: 'よんぷん', koPron: '욘푼', note: '불규칙' },
          { id: 'min-5', ko: '5분', jp: '五分', kana: 'ごふん', koPron: '고훈' },
          { id: 'min-6', ko: '6분', jp: '六分', kana: 'ろっぷん', koPron: '롯푼', note: '불규칙' },
          { id: 'min-8', ko: '8분', jp: '八分', kana: 'はっぷん', koPron: '핫푼', note: '불규칙' },
          { id: 'min-10', ko: '10분', jp: '十分', kana: 'じゅっぷん', koPron: '줏푼', note: '불규칙' },
          { id: 'min-15', ko: '15분', jp: '十五分', kana: 'じゅうごふん', koPron: '주-고훈' },
          { id: 'min-30', ko: '30분 (반)', jp: '半', kana: 'はん', koPron: '한' },
        ],
      },
    ],
  },
  {
    id: 'days',
    label: '날짜/요일',
    tip: '1일(츠이타치)은 예외 읽기이고, 2일~10일(~か)과 14일(주-욧카), 20일(하츠카), 24일(니주-욧카)은 고유 읽기를 씁니다. 나머지 날짜는 "숫자 + 日(니치)"로 읽습니다.',
    sections: [
      {
        title: '날짜 (1일~10일, 고유 읽기)',
        items: [
          { id: 'date-1', ko: '1일', jp: '1日', kana: 'ついたち', koPron: '츠이타치', note: 'か 없음' },
          { id: 'date-2', ko: '2일', jp: '2日', kana: 'ふつか', koPron: '후츠카' },
          { id: 'date-3', ko: '3일', jp: '3日', kana: 'みっか', koPron: '밋카' },
          { id: 'date-4', ko: '4일', jp: '4日', kana: 'よっか', koPron: '욧카' },
          { id: 'date-5', ko: '5일', jp: '5日', kana: 'いつか', koPron: '이츠카' },
          { id: 'date-6', ko: '6일', jp: '6日', kana: 'むいか', koPron: '무이카' },
          { id: 'date-7', ko: '7일', jp: '7日', kana: 'なのか', koPron: '나노카' },
          { id: 'date-8', ko: '8일', jp: '8日', kana: 'ようか', koPron: '요-카' },
          { id: 'date-9', ko: '9일', jp: '9日', kana: 'ここのか', koPron: '코코노카' },
          { id: 'date-10', ko: '10일', jp: '10日', kana: 'とおか', koPron: '토-카' },
        ],
      },
      {
        title: '11일 이후 주의할 날짜',
        items: [
          { id: 'date-14', ko: '14일', jp: '14日', kana: 'じゅうよっか', koPron: '주-욧카', note: '불규칙' },
          { id: 'date-20', ko: '20일', jp: '20日', kana: 'はつか', koPron: '하츠카', note: '불규칙' },
          { id: 'date-24', ko: '24일', jp: '24日', kana: 'にじゅうよっか', koPron: '니주-욧카', note: '불규칙' },
        ],
      },
      {
        title: '요일',
        items: [
          { id: 'day-mon', ko: '월요일', jp: '月曜日', kana: 'げつようび', koPron: '게츠요-비' },
          { id: 'day-tue', ko: '화요일', jp: '火曜日', kana: 'かようび', koPron: '카요-비' },
          { id: 'day-wed', ko: '수요일', jp: '水曜日', kana: 'すいようび', koPron: '스이요-비' },
          { id: 'day-thu', ko: '목요일', jp: '木曜日', kana: 'もくようび', koPron: '모쿠요-비' },
          { id: 'day-fri', ko: '금요일', jp: '金曜日', kana: 'きんようび', koPron: '킨요-비' },
          { id: 'day-sat', ko: '토요일', jp: '土曜日', kana: 'どようび', koPron: '도요-비' },
          { id: 'day-sun', ko: '일요일', jp: '日曜日', kana: 'にちようび', koPron: '니치요-비' },
        ],
      },
      {
        title: '일정 / 숙박',
        items: [
          { id: 'stay-today', ko: '오늘', jp: '今日', kana: 'きょう', koPron: '쿄-' },
          { id: 'stay-tomorrow', ko: '내일', jp: '明日', kana: 'あした', koPron: '아시타' },
          { id: 'stay-1n2d', ko: '1박 2일', jp: '1泊2日', kana: 'いっぱくふつか', koPron: '잇파쿠 후츠카' },
          { id: 'stay-2n3d', ko: '2박 3일', jp: '2泊3日', kana: 'にはくみっか', koPron: '니하쿠 밋카' },
          { id: 'stay-3n4d', ko: '3박 4일', jp: '3泊4日', kana: 'さんぱくよっか', koPron: '산파쿠 욧카' },
          { id: 'stay-1w', ko: '1주일', jp: '1週間', kana: 'いっしゅうかん', koPron: '잇슈-칸' },
        ],
      },
    ],
  },
];

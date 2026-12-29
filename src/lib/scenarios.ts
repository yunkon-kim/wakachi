import type { PhraseWithCategory, TripFilter, TripType } from '@/types/phrase';

export interface ScenarioStep {
  phraseId: string;
  cue: string;
}

export interface ScenarioCourse {
  id: string;
  title: string;
  subtitle: string;
  tripTypes: TripType[];
  steps: ScenarioStep[];
}

export const SCENARIO_COURSES: ScenarioCourse[] = [
  {
    id: 'convenience-store',
    title: '편의점 30초 생존',
    subtitle: '계산대에서 직원이 연속으로 묻는 질문 4단계를 한 번에 익힙니다.',
    tripTypes: ['casual', 'business'],
    steps: [
      { phraseId: 'listen-warm-up', cue: '계산대에 도시락이나 삼각김밥을 올려놓았을 때' },
      { phraseId: 'listen-need-bag', cue: '직원이 봉투 필요 여부를 물을 때' },
      { phraseId: 'listen-point-card', cue: '포인트 카드 유무를 빠르게 물을 때' },
      { phraseId: 'shop-pay-ic-card', cue: '교통카드로 간편하게 결제하며 마무리할 때' },
    ],
  },
  {
    id: 'restaurant-flow',
    title: '식당 입장부터 계산까지',
    subtitle: '자리에 앉아 주문하고, 재료를 빼고, 계산하는 전체 흐름입니다.',
    tripTypes: ['casual', 'business'],
    steps: [
      { phraseId: 'listen-how-many-people', cue: '가게 문을 열고 들어가 인원수를 답할 때' },
      { phraseId: 'rest-korean-menu', cue: '자리에 앉아 편하게 볼 수 있는 메뉴를 요청할 때' },
      { phraseId: 'rest-this-one', cue: '메뉴판이나 음식 사진을 가리키며 주문할 때' },
      { phraseId: 'rest-no-ingredient', cue: '못 먹는 재료를 빼 달라고 부탁할 때' },
      { phraseId: 'rest-check-please', cue: '식사를 마치고 계산을 요청할 때' },
    ],
  },
  {
    id: 'airport-to-city',
    title: '공항 입국부터 시내 이동',
    subtitle: '입국 심사 답변부터 수하물, 리무진 버스, 전철 확인까지 이어집니다.',
    tripTypes: ['casual', 'business'],
    steps: [
      { phraseId: 'airport-stay-days', cue: '입국 심사관이 체류 기간을 물을 때' },
      { phraseId: 'airport-stay-hotel', cue: '머무를 숙소를 안내할 때' },
      { phraseId: 'airport-baggage-claim', cue: '수하물 찾는 곳 위치를 확인할 때' },
      { phraseId: 'airport-limousine-bus', cue: '시내행 리무진 버스 탑승 위치를 물을 때' },
      { phraseId: 'trans-go-to-station', cue: '전철이 목적지 역에 가는지 확인할 때' },
    ],
  },
  {
    id: 'business-first-meeting',
    title: '출장 첫날 미팅 생존',
    subtitle: '명함 교환부터 속도 조절, 후속 확인까지 핵심 비즈니스 흐름입니다.',
    tripTypes: ['business'],
    steps: [
      { phraseId: 'biz-first-meeting', cue: '회의실에서 처음 만나 인사를 건넬 때' },
      { phraseId: 'biz-self-intro', cue: '소속과 이름을 정중하게 소개할 때' },
      { phraseId: 'biz-exchange-card', cue: '상대방에게 명함을 요청할 때' },
      { phraseId: 'biz-thank-for-time', cue: '자리에 앉아 미팅을 시작할 때' },
      { phraseId: 'biz-speak-slowly', cue: '설명이 빨라 천천히 말해 달라고 부탁할 때' },
      { phraseId: 'biz-confirm-and-reply', cue: '내부 검토 후 회신하겠다고 마무리할 때' },
    ],
  },
  {
    id: 'business-dinner',
    title: '거래처 저녁 회식 코스',
    subtitle: '초대 감사부터 첫 잔 주문, 건배, 칭찬, 마무리 인사까지 연습합니다.',
    tripTypes: ['business'],
    steps: [
      { phraseId: 'biz-thanks-for-hospitality', cue: '회식 자리에 도착해 감사 인사를 전할 때' },
      { phraseId: 'bizlife-first-drink', cue: '첫 음료를 자연스럽게 주문할 때' },
      { phraseId: 'bizlife-cheers', cue: '잔을 살짝 낮춰 건배할 때' },
      { phraseId: 'bizlife-smalltalk-food-good', cue: '음식과 가게를 칭찬하며 분위기를 풀 때' },
      { phraseId: 'bizlife-thank-you-dinner', cue: '식사를 마치고 헤어지며 인사할 때' },
    ],
  },
];

export function filterScenariosByTrip(
  courses: ScenarioCourse[],
  tripFilter: TripFilter
): ScenarioCourse[] {
  if (tripFilter === 'all') {
    return courses;
  }
  return courses.filter((course) => course.tripTypes.includes(tripFilter));
}

export function resolveScenarioSteps(
  course: ScenarioCourse,
  phrases: PhraseWithCategory[]
): Array<{ cue: string; phrase: PhraseWithCategory }> {
  const byId = new Map<string, PhraseWithCategory>();
  for (const phrase of phrases) {
    byId.set(phrase.id, phrase);
  }
  const resolved: Array<{ cue: string; phrase: PhraseWithCategory }> = [];
  for (const step of course.steps) {
    const phrase = byId.get(step.phraseId);
    if (phrase) {
      resolved.push({ cue: step.cue, phrase });
    }
  }
  return resolved;
}

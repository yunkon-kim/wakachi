export type CategoryId =
  | 'basics'
  | 'listening'
  | 'restaurant'
  | 'shopping'
  | 'transport'
  | 'hotel'
  | 'airport'
  | 'business'
  | 'business-life'
  | 'emergency';

export type TripType = 'casual' | 'business';
export type TripFilter = 'all' | TripType;

export type Politeness = 'polite' | 'casual' | 'formal';
export type PhraseRole = 'speak' | 'listen';

export interface Chunk {
  jp: string;
  kana: string;
  koPron: string;
  gloss?: string;
  pauseAfter?: boolean;
}

export interface Phrase {
  id: string;
  situation: string;
  ko: string;
  chunks: Chunk[];
  tip: string;
  keywords: string[];
  politeness: Politeness;
  essential: boolean;
  showToStaff: boolean;
  tripTypes: TripType[];
  role?: PhraseRole;
  addedAt: string;
}

export interface PhraseWithCategory extends Phrase {
  category: CategoryId;
}

export interface Category {
  id: CategoryId;
  order: number;
  labelKo: string;
  labelJp: string;
  description: string;
  icon: string;
}

export interface WakachiDataset {
  version: string;
  categoryCount: number;
  phraseCount: number;
  categories: Category[];
  phrases: PhraseWithCategory[];
}

export type VibeModule = {
  type: string;
  saveIds: string[];
};

export type GuideQuery = {
  id: string;
  ko: string;
  en: string;
  intent: string;
  keywords: string[];
  modules: VibeModule[];
  note?: string;
};

export type VibeContext = {
  at: string;
  time: string;
  from: string;
  for: string[];
};

export type MatchInput = {
  transcript: string;
  context: VibeContext;
  candidates: GuideQuery[];
};

export type MatchResult =
  | { status: 'matched'; cardId: string; keywords: string[]; query_en: string }
  | { status: 'clarify'; cardId: null; keywords: string[]; query_en: null };

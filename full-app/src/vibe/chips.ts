import { LONG_QUERIES } from './longQueries';

export type Span = { start: number; end: number };

// 영어 질의(query_en)에서 칩이 되는 구간. 서로 다른 뜻은 단어별로 나누고,
// 한 덩어리로 읽히는 말("I've saved", "photo spots")만 묶는다.
const CHIP_PHRASES: Record<string, string[]> = {
  gq_01: ['Sydney', 'restaurant', "I've saved"],
  gq_02: ['Bondi', 'tomorrow'],
  gq_03: ['seaside park', 'video', 'last week'],
  gq_04: ["today's photos", 'framing'],
  gq_05: ['Jordan', 'recommended'],
  gq_06: ['photo spots', 'rest of my trip'],
  gq_07: ['buy', 'beach', 'tomorrow'],
  gq_08: ['unchecked', 'trip list'],
};

// 화면에 나오는 순서(위에서 아래)가 곧 칩이 생기는 순서다.
export function querySpans(cardId: string, query: string): Span[] {
  const long = LONG_QUERIES[cardId];
  const phrases = long?.text === query ? long.chips : CHIP_PHRASES[cardId];
  return (phrases ?? [])
    .map((phrase) => ({ start: query.indexOf(phrase), end: query.indexOf(phrase) + phrase.length }))
    .filter((span) => span.start >= 0)
    .sort((a, b) => a.start - b.start);
}

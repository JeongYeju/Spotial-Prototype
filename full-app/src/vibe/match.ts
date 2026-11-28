import type { GuideQuery, MatchInput, MatchResult } from './types';

type Term = {
  weight: number;
  synonyms?: string[];
  // 키워드 자체가 너무 짧아 오탐이 날 때 원형 매칭을 끄고 synonyms만 쓴다.
  synonymsOnly?: boolean;
};

// weight: 4 질문을 단독으로 특정, 3 강한 단서, 2 보통, 1~1.5 여러 질문에 걸치는 맥락어
const LEXICON: Record<string, Term> = {
  식당: { weight: 3, synonyms: ['음식점', '밥집'] },
  맛집: { weight: 3 },
  먹을: { weight: 2, synonyms: ['먹을만', '먹을데', '먹거리', '먹으러', '뭐먹'] },
  레스토랑: { weight: 3 },
  시드니: { weight: 1 },

  본다이: { weight: 3, synonyms: ['본다이비치', '본디비치', 'bondi'] },
  내일: { weight: 1 },
  해변: { weight: 1.5, synonyms: ['해수욕장', '비치'] },
  바다: { weight: 1 },

  지난주: { weight: 2, synonyms: ['저번주'] },
  영상: { weight: 3, synonyms: ['동영상', '비디오', '릴스'] },
  공원: { weight: 3, synonyms: ['정원', '가든'] },
  바닷가: { weight: 1.5, synonyms: ['바닷길', '해안', '물가'] },
  걷던: { weight: 2, synonyms: ['걷는', '걸었', '걸어', '산책'] },

  사진: { weight: 2 },
  구도: { weight: 3, synonyms: ['앵글', '프레이밍'] },
  오늘: { weight: 1.5, synonyms: ['아까'] },
  비교: { weight: 3, synonyms: ['대조', '견줘'] },

  조던: { weight: 4, synonyms: ['조단', 'jordan'] },
  추천: { weight: 2, synonyms: ['알려준', '가보라', '권해'] },
  친구: { weight: 1.5 },

  포토: { weight: 3, synonyms: ['포토존'] },
  스팟: { weight: 2, synonyms: ['명소', '찍기좋', '찍을만', '찍을곳'] },
  남은: { weight: 1 },
  일정: { weight: 1 },

  사야: { weight: 3, synonyms: ['사야할', '사야돼', '사야되', '사야하', '사갈', '사둘', '사놔야'] },
  살: { weight: 3, synonymsOnly: true, synonyms: ['살거', '살게', '살것', '살건', '살걸', '살만'] },
  쇼핑: { weight: 3, synonyms: ['구매', '장바구니'] },
  준비물: { weight: 3, synonyms: ['챙길', '챙겨야'] },

  체크리스트: { weight: 4, synonyms: ['투두', 'todo'] },
  '할 일': { weight: 3, synonyms: ['해야할일'] },
  '안 한': { weight: 2, synonyms: ['안했', '못한', '못했', '안끝', '빠뜨린', '빠진'] },
  준비: { weight: 2 },
};

const DEFAULT_WEIGHT = 2;
const MIN_SCORE = 2;
const MIN_MARGIN = 1;

type Normalized = { text: string; origin: number[] };

// 음성인식의 띄어쓰기가 들쭉날쭉해서 공백·문장부호를 지우고 비교한다. origin은 원문 위치.
function normalize(input: string): Normalized {
  let text = '';
  const origin: number[] = [];
  for (let i = 0; i < input.length; i++) {
    if (/[\s.,!?~'"…·-]/.test(input[i])) continue;
    text += input[i].toLowerCase()[0];
    origin.push(i);
  }
  return { text, origin };
}

type Hit = { cardId: string; keyword: string; weight: number; start: number; end: number };

function findHits(text: string, candidates: GuideQuery[]): Hit[] {
  const hits: Hit[] = [];
  for (const candidate of candidates) {
    for (const keyword of candidate.keywords) {
      const term = LEXICON[keyword];
      const forms = [...(term?.synonymsOnly ? [] : [keyword]), ...(term?.synonyms ?? [])];
      for (const form of forms) {
        const needle = normalize(form).text;
        for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + 1)) {
          hits.push({
            cardId: candidate.id,
            keyword,
            weight: term?.weight ?? DEFAULT_WEIGHT,
            start: at,
            end: at + needle.length,
          });
        }
      }
    }
  }
  // 긴 표현 안에 든 짧은 표현은 버린다. 예: "준비물"이 잡히면 그 안의 "준비"는 세지 않는다.
  return hits.filter(
    (hit) =>
      !hits.some(
        (other) =>
          other.start <= hit.start && other.end >= hit.end && other.end - other.start > hit.end - hit.start,
      ),
  );
}

export type Ranked = { candidate: GuideQuery; score: number; keywords: string[] };

export function rankCandidates(transcript: string, candidates: GuideQuery[]): Ranked[] {
  const { text, origin } = normalize(transcript);
  const hits = findHits(text, candidates);

  return candidates
    .map((candidate) => {
      const own = hits.filter((hit) => hit.cardId === candidate.id).sort((a, b) => a.start - b.start);
      // 같은 키워드는 여러 번 말해도 한 번만 센다.
      const weights = new Map(own.map((hit) => [hit.keyword, hit.weight]));
      const score = [...weights.values()].reduce((sum, weight) => sum + weight, 0);
      const keywords = [...new Set(own.map((hit) => transcript.slice(origin[hit.start], origin[hit.end - 1] + 1)))];
      return { candidate, score, keywords };
    })
    .sort((a, b) => b.score - a.score);
}

export function matchUtterance({ transcript, candidates }: MatchInput): MatchResult {
  const [first, second] = rankCandidates(transcript, candidates);

  if (!first || first.score < MIN_SCORE || first.score - (second?.score ?? 0) < MIN_MARGIN) {
    return { status: 'clarify', cardId: null, keywords: first?.keywords ?? [], query_en: null };
  }
  return {
    status: 'matched',
    cardId: first.candidate.id,
    keywords: first.keywords,
    query_en: first.candidate.en,
  };
}

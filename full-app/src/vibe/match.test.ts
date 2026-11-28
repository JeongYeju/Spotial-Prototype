import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { querySpans } from './chips';
import { matchUtterance } from './match';

const candidates = data.guideQueries;
const context = data.entryContexts.maps.context;
const match = (transcript: string) => matchUtterance({ transcript, context, candidates });

const VARIANTS: Record<string, [string, string]> = {
  gq_01: ['시드니에서 먹을 만한 데 저장한 거 다 알려줘', '내가 모아둔 맛집들 목록으로 좀 보여 줘요'],
  gq_02: ['본다이 비치 관련해서 모아놓은 거 보여줘', '내일 바다 가려는데 내가 뭐 담아뒀지?'],
  gq_03: [
    '저번 주에 본 동영상에서 사람들 산책하던 정원이 어디야',
    '바닷가 옆 공원을 걷는 비디오 있었는데 거기가 어딘지 알려 줘',
  ],
  gq_04: ['아까 찍은 거랑 저장했던 앵글 대조해 볼래', '내 사진 구도 잘 맞았는지 비교 좀'],
  gq_05: ['친구가 가보라고 한 데가 어디어디였지', '조단이 알려준 가게들 모아줘'],
  gq_06: ['남은 여행 동안 사진 찍기 좋은 곳 알려줘', '포토존 어디 가면 좋을지 정리해 줄래'],
  gq_07: ['바다 가기 전에 뭐 살 거 있나?', '해수욕장 가려면 챙겨야 할 준비물이랑 쇼핑할 거 알려줘'],
  gq_08: ['아직 못 한 할일 뭐 남았어?', '여행 준비 중에 안 끝낸 거 있어?'],
};

describe('matchUtterance', () => {
  it('covers every guide query', () => {
    expect(Object.keys(VARIANTS)).toEqual(candidates.map((candidate) => candidate.id));
  });

  describe.each(candidates)('$id', ({ id, ko, en }) => {
    it.each([ko, ...VARIANTS[id]])('matches "%s"', (transcript) => {
      const result = match(transcript);
      expect(result).toMatchObject({ status: 'matched', cardId: id, query_en: en });
      expect(result.keywords.length).toBeGreaterThan(0);
      for (const keyword of result.keywords) expect(transcript).toContain(keyword);
    });
  });

  it.each([
    ['empty transcript', ''],
    ['unrelated question', '오늘 날씨 어때?'],
    ['two equally likely cards', '사진 보여줘'],
    ['"살" inside another word', '살짝 알려줘'],
  ])('asks to clarify: %s', (_, transcript) => {
    expect(match(transcript)).toMatchObject({ status: 'clarify', cardId: null, query_en: null });
  });

  it('returns keywords as written in the transcript, spacing included', () => {
    expect(match('여행 체크 리스트 보여줘').keywords).toContain('체크 리스트');
  });
});

describe('querySpans', () => {
  it.each(candidates)('finds chip phrases in the English query of $id', ({ id, en }) => {
    const spans = querySpans(id, en);
    expect(spans.length).toBeGreaterThan(0);
    spans.slice(1).forEach((span, i) => expect(span.start).toBeGreaterThanOrEqual(spans[i].end));
  });

  it.each([
    ['gq_01', ['Sydney', 'restaurant', "I've saved"]],
    ['gq_02', ['Bondi', 'tomorrow']],
    ['gq_05', ['Jordan', 'recommended']],
    ['gq_07', ['buy', 'beach', 'tomorrow']],
  ])('splits the chips as agreed for %s', (id, phrases) => {
    const { en } = candidates.find((candidate) => candidate.id === id)!;
    expect(querySpans(id, en).map((span) => en.slice(span.start, span.end))).toEqual(phrases);
  });
});

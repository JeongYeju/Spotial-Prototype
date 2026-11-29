import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { querySpans } from './chips';
import { LONG_QUERIES } from './longQueries';

describe('예시 질문의 긴 문장', () => {
  it('가이드 질문 8개 전부에 있다', () => {
    expect(Object.keys(LONG_QUERIES).sort()).toEqual(data.guideQueries.map((query) => query.id).sort());
  });

  it.each(data.guideQueries)('$id: 짧은 질문보다 길고, 칩 구간이 겹치지 않게 모두 잡힌다', ({ id, en }) => {
    const { text, chips } = LONG_QUERIES[id];
    expect(text.length).toBeGreaterThan(en.length * 2);
    const spans = querySpans(id, text);
    expect(spans).toHaveLength(chips.length);
    spans.forEach((span, i) => {
      if (i) expect(span.start).toBeGreaterThan(spans[i - 1].end);
    });
  });

  it('짧은 질문의 칩은 그대로다', () => {
    const { id, en } = data.guideQueries[1];
    expect(querySpans(id, en).map((span) => en.slice(span.start, span.end))).toEqual(['Bondi', 'tomorrow']);
  });
});

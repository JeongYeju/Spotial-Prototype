import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { rearrange } from './rearrange';

describe('rearrange', () => {
  it.each(data.guideQueries.map((query) => query.id))('%s: 답이 되는 저장이 모두 앞에 놓인다', (id) => {
    const asked = [...new Set(data.guideQueries.find((q) => q.id === id)!.modules.flatMap((m) => m.saveIds))];
    const card = rearrange(id)!;
    expect(card.saveIds.slice(0, asked.length)).toEqual(asked);
    expect(new Set(card.saveIds).size).toBe(card.saveIds.length);
  });

  it('모르는 질문은 바꾸지 않는다', () => {
    expect(rearrange('gq_99')).toBeNull();
  });
});

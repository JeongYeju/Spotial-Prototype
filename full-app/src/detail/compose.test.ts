import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { composeChunks, dateParts, summaryCounts, timeRows, getSaves } from './compose';

const card = (id: string) => data.spotlights.find((spotlight) => spotlight.id === id)!;

describe('composeChunks', () => {
  it.each(data.spotlights.map((s) => s.id))('%s: 모든 저장이 위젯 하나 이상에 담긴다', (id) => {
    const placed = new Set(composeChunks(card(id)).flatMap((chunk) => chunk.saveIds));
    expect([...placed].sort()).toEqual([...card(id).saveIds].sort());
  });

  it('Harbour는 저장 종류대로 묶인다', () => {
    const chunks = composeChunks(card('sp_harbour')).map((c) => [c.type, c.saveIds.join()]);
    expect(chunks).toEqual([
      ['note', 'sv_013'],
      ['shadowing', 'sv_013,sv_015'],
      ['map', 'sv_015'],
      ['video', 'sv_012'],
      ['article', 'sv_014'],
      ['image', 'sv_016,sv_017,sv_018'],
    ]);
  });

  it('구성 설명은 실제 저장 수를 세고 0개는 뺀다', () => {
    expect(summaryCounts(card('sp_harbour'))).toEqual([
      { label: 'Action', count: 7 },
      { label: 'Screenshots', count: 1 },
      { label: 'Web Article', count: 1 },
      { label: 'Spotial Saved', count: 4 },
    ]);
  });

  it('시간은 저장에 적힌 현지 시각 그대로 보인다', () => {
    expect(timeRows(getSaves(['sv_026']))[0]).toEqual({ label: 'Depart', value: '3 Dec 22:30', stacked: false });
    expect(dateParts('2026-10-30T22:10:00-07:00')).toMatchObject({ day: 30, month: 'Oct', year: '2026' });
  });
});

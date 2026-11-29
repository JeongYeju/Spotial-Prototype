import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { composeChunks, dateParts, summaryCounts } from './compose';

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

  it('문장 카드와 체크리스트는 숫자·목록 타일에만 담긴다', () => {
    const bondi = composeChunks(card('sp_bondi')).map((c) => [c.type, c.saveIds.join()]);
    expect(bondi).toEqual([
      ['note', 'sv_024,sv_023'],
      ['shadowing', 'sv_021'],
      ['map', 'sv_025'],
      ['video', 'sv_022,sv_007'],
    ]);
  });

  it('일정이 적힌 표는 이미지 타일에 두지 않는다', () => {
    const prep = composeChunks(card('sp_prep'));
    expect(prep.find((chunk) => chunk.type === 'image')!.saveIds).toEqual(['sv_030']);
  });

  it('날짜는 저장에 적힌 현지 시각 그대로다', () => {
    expect(dateParts('2026-10-30T22:10:00-07:00')).toMatchObject({ day: 30, month: 'Oct', year: '2026' });
  });
});

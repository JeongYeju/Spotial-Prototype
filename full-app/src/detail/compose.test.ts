import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { composeChunks, dateParts, firstAction, summaryCounts } from './compose';

const card = (id: string) => data.spotlights.find((spotlight) => spotlight.id === id)!;

describe('composeChunks', () => {
  it.each(data.spotlights.map((s) => s.id))('%s: 모든 저장이 위젯 하나 이상에 담긴다', (id) => {
    const placed = new Set(composeChunks(card(id)).flatMap((chunk) => chunk.saveIds));
    expect([...placed].sort()).toEqual([...card(id).saveIds].sort());
  });

  const kinds = (id: string) => composeChunks(card(id)).map((c) => [c.type, c.saveIds.join()]);

  it('Harbour: 그림 카드부터, 문장 있는 스크린샷은 글 카드', () => {
    expect(kinds('sp_harbour')).toEqual([
      ['video', 'sv_012'],
      ['map', 'sv_015'],
      ['article', 'sv_013,sv_014'],
      ['image', 'sv_016'],
      ['image', 'sv_017,sv_018'],
    ]);
  });

  it('Bondi: 모듈 페이지의 모양대로, 타일이 적으면 영상을 편다', () => {
    expect(kinds('sp_bondi')).toEqual([
      ['video', 'sv_022'],
      ['video', 'sv_007'],
      ['shadowing', 'sv_021'],
      ['map', 'sv_025'],
      ['note', 'sv_024,sv_023'],
    ]);
  });

  it('일정이 적힌 표와 체크리스트는 초록 카드에만, 하나뿐인 상품은 글 카드에 둔다', () => {
    const prep = composeChunks(card('sp_prep'));
    expect(prep.filter((chunk) => chunk.type === 'image' || chunk.type === 'circle')).toEqual([]);
    expect(prep.find((chunk) => chunk.type === 'article')!.saveIds).toEqual(['sv_030', 'sv_031']);
  });

  it('상품이 둘 이상이면 원 묶음, 줄로 적은 메모는 점 목록', () => {
    expect(kinds('sp_kit')).toContainEqual(['circle', 'sv_033,sv_034,sv_035']);
    expect(kinds('sp_eat')).toContainEqual(['memo', 'sv_009']);
  });

  it.each(data.spotlights.map((s) => s.id))('%s: 타일의 id는 겹치지 않고, 펼 것이 있으면 다섯 이상이다', (id) => {
    const chunks = composeChunks(card(id));
    expect(new Set(chunks.map((chunk) => chunk.id)).size).toBe(chunks.length);
    const more = chunks.some((chunk) => (chunk.pages?.length ?? chunk.saveIds.length) > 1);
    if (more) expect(chunks.length).toBeGreaterThanOrEqual(5);
  });

  it('구성 설명은 종류별로 세어 많은 것부터 다섯 줄, Screenshots는 빠지지 않는다', () => {
    expect(summaryCounts(card('sp_harbour'))).toEqual([
      { label: 'Photos', count: 3 },
      { label: 'Screenshots', count: 1 },
      { label: 'Videos', count: 1 },
      { label: 'Web Article', count: 1 },
      { label: 'Places', count: 1 },
    ]);
    expect(summaryCounts(card('sp_eat')).map((row) => row.label)).toContain('Screenshots');
    expect(summaryCounts(card('sp_eat'))).toHaveLength(5);
  });

  it('노란 알약은 저장에 적힌 첫 행동이다', () => {
    expect(firstAction(card('sp_kit'))).toEqual({ label: 'Open in Shopping', saveId: 'sv_033' });
    expect(firstAction(card('sp_bondi'))).toEqual({ label: 'Directions in Maps', saveId: 'sv_021' });
  });

  it('날짜는 저장에 적힌 현지 시각 그대로다', () => {
    expect(dateParts('2026-10-30T22:10:00-07:00')).toMatchObject({ day: 30, month: 'Oct', year: '2026' });
  });
});

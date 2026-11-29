import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { composeChunks, getSaves } from './compose';
import { factPages, pageFor, tilePages } from './genUi';

const facts = (id: string) => factPages(getSaves(data.spotlights.find((it) => it.id === id)!.saveIds));
const rows = (id: string) =>
  facts(id).map((page) => (page.kind === 'rows' ? page.rows.map((row) => `${row.label} ${row.value}`) : page.kind));

describe('factPages', () => {
  it('본다이: 걸으며 본 문장과 거리', () => {
    expect(facts('sp_bondi')).toEqual([
      {
        kind: 'quote',
        saveIds: ['sv_021'],
        text: '“Start at Bondi, end at Coogee, swim at the end.”',
        by: '— on Mia\'s laptop, Oct 15',
      },
      {
        kind: 'fact',
        saveIds: ['sv_021'],
        label: 'Distance',
        lead: 'About',
        value: '6 km',
        place: 'Bondi to Coogee Coastal Walk',
      },
    ]);
  });

  it('여행 준비: 항공편, 숙소, 남은 일, 끝낸 일의 네 쪽', () => {
    expect(rows('sp_prep')).toEqual([
      ['Depart LAX 22:30', 'Arrive SYD 06:40', 'Return Dec 10'],
      ['Check-in Dec 5', 'Check-out Dec 10', 'Nights 5'],
      ['Sunscreen SPF 50+ To do', 'Beach towel To do', 'Souvenir for Jordan To do'],
      ['Passport Done', 'Apply for Australian ETA Done', 'Plug adapter (Type I) Done'],
    ]);
  });

  it('해변 준비물: 가격 목록이 먼저', () => {
    expect(rows('sp_kit')[0]).toEqual(['Sunscreen $18', 'Beach towel $34', 'Straw hat $28']);
  });

  it('좋아한 게시물은 앱과 날짜를 적는다', () => {
    expect(facts('sp_quay')[0]).toMatchObject({ by: '— liked on Instagram, Oct 8' });
  });

  it('상품이 하나뿐이면 가격 목록을 만들지 않는다', () => {
    expect(facts('sp_prep').some((page) => page.saveIds.includes('sv_030'))).toBe(false);
  });

  it.each(data.spotlights.map((it) => it.id))('%s: 빈 타일이 없다', (id) => {
    const card = data.spotlights.find((it) => it.id === id)!;
    composeChunks(card).forEach((chunk) => {
      expect(tilePages(chunk.type, getSaves(chunk.saveIds)).length).toBeGreaterThan(0);
    });
  });

  it('저장을 가리키면 문장보다 숫자 쪽을 보인다', () => {
    expect(pageFor(facts('sp_bondi'), 'sv_021')).toBe(1);
    expect(pageFor(facts('sp_quay'), 'sv_010')).toBe(0);
  });
});

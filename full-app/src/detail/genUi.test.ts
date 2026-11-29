import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { composeChunks, getSaves } from './compose';
import { factPages, pageFor, tilePages } from './genUi';
import { mapTitle, mediaNote, noteCopy } from './saves';

const facts = (id: string) => factPages(getSaves(data.spotlights.find((it) => it.id === id)!.saveIds));
const rows = (id: string) =>
  facts(id).map((page) => (page.kind === 'rows' ? page.rows.map((row) => `${row.label} ${row.value}`) : page.kind));
const save = (id: string) => getSaves([id])[0];

describe('factPages', () => {
  it('본다이: 걸으며 본 문장 하나', () => {
    expect(facts('sp_bondi')).toEqual([
      {
        kind: 'quote',
        saveIds: ['sv_021'],
        text: '“Start at Bondi, end at Coogee, swim at the end.”',
        by: '— on Mia\'s laptop, Oct 15',
      },
    ]);
  });

  it('여행 준비: 항공편, 숙소, 남은 일, 끝낸 일의 네 쪽', () => {
    expect(rows('sp_prep')).toEqual([
      ['Depart LAX 22:30', 'Arrive SYD 06:40', 'Return Dec 10'],
      ['Check-in Dec 5', 'Check-out Dec 10', 'Nights 5'],
      ['Sunscreen To do', 'Beach towel To do', 'Souvenir To do'],
      ['Passport Done', 'AU ETA Done', 'Plug adapter Done'],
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
      expect((chunk.pages ?? tilePages(chunk.type, getSaves(chunk.saveIds))).length).toBeGreaterThan(0);
    });
  });

  it('저장이 담긴 첫 쪽을 찾는다', () => {
    expect(pageFor(facts('sp_prep'), 'sv_027')).toBe(1);
  });
});

describe('위젯의 글', () => {
  it('메시지는 보낸 사람과 날짜', () => {
    expect(noteCopy(save('sv_024'))).toEqual({
      chip: 'Messages',
      quote: '“Do it early, it gets crowded after 10.”',
      from: '— Mia, Nov 30',
    });
  });

  it('메모는 적어 둔 출처, 음성 메모는 앱', () => {
    expect(noteCopy(save('sv_023')).from).toBe('— from a travel tips video, Nov 25');
    expect(noteCopy(save('sv_032')).from).toBe('— Voice Memos, Nov 27');
  });

  it('지도는 꽂아 둔 까닭을 함께 적는다', () => {
    expect(mapTitle(save('sv_025'))).toBe('Bondi Beach, pinned for Day 2');
    expect(mapTitle(save('sv_015'))).toBe('Barangaroo Reserve, pinned for sunset');
    expect(mapTitle(save('sv_002'))).toBe("Nonna's Slice, Crown St");
  });

  it('영상은 옮겨 적은 말, 없으면 본문의 짧은 첫 마디', () => {
    expect(mediaNote(save('sv_007'))).toBe('Swim first, eggs after.');
    expect(mediaNote(save('sv_022'))).toBe('Waves breaking over the ocean pool');
    expect(mediaNote(save('sv_011'))).toBe('Seen on the bus');
  });

  it('사진은 오늘 찍은 것이면 Today', () => {
    expect(mediaNote(save('sv_017'))).toBe('Today, 17:20');
    expect(mediaNote(save('sv_020'))).toBe('Liked Nov 22');
    expect(mediaNote(save('sv_036'))).toBe('$62, liked Oct 28');
  });
});

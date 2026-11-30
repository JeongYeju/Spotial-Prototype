import { describe, expect, it } from 'vitest';
import { cardField, evenOut, followCell, MERGE, partition } from './cardSplit';

const card = { left: 20, top: 100, width: 360, height: 600 };
const tile = (left: number, top: number, height: number) => ({ left, top, width: 200, height });

describe('카드를 타일 조각으로 나누기', () => {
  const tiles = [tile(18, 217, 200), tile(222, 217, 300), tile(18, 421, 100), tile(224, 521, 100)];
  const pieces = partition(card, 56, tiles, 215);

  it('두 열이 카드를 빈틈없이 덮는다', () => {
    expect(pieces.map((p) => [p.left, p.top, p.width, p.height])).toEqual([
      [20, 100, 180, 400],
      [200, 100, 180, 450],
      [20, 500, 180, 200],
      [200, 550, 180, 150],
    ]);
  });

  it('카드의 바깥 모서리만 둥글다', () => {
    expect(pieces.map((p) => p.radii.join())).toEqual(['56,0,0,0', '0,56,0,0', '0,0,0,56', '0,0,56,0']);
  });

  it('한 열뿐이면 카드 폭을 다 쓴다', () => {
    const [only] = partition(card, 56, [tile(18, 217, 200)], 215);
    expect(only).toMatchObject({ left: 20, top: 100, width: 360, height: 600, radii: [56, 56, 56, 56] });
  });
});

describe('조각을 따라가는 타일', () => {
  const rest = { left: 18, top: 400, width: 200, height: 300 };

  it('가로 비율로만 줄이고, 넘치는 아래는 잘라 낸다', () => {
    expect(followCell(rest, { left: 28, top: 500, width: 100, height: 100 })).toEqual({ x: 10, y: 100, scale: 0.5, cut: 100 });
  });

  it('조각이 더 크면 자르지 않는다', () => {
    expect(followCell(rest, { left: 18, top: 400, width: 200, height: 360 }).cut).toBe(0);
  });
});

describe('카드의 그라디언트 자리', () => {
  it('펼친 카드에서는 카드의 왼쪽 10pt 밖에서 시작하고 카드 높이를 따른다', () => {
    expect(cardField({ box: { left: 28, top: 212, width: 384, height: 610 }, width: 384, height: 610 })).toEqual({
      left: 18,
      top: 212,
      width: 412,
      height: 1100,
    });
  });

  it('좁은 화면에서는 카드와 같은 배율로 줄어든다', () => {
    const field = cardField({ box: { left: 14, top: 100, width: 192, height: 305 }, width: 384, height: 610 });
    expect(field).toEqual({ left: 9, top: 100, width: 206, height: 550 });
  });
});

describe('타일이 카드로 모이기', () => {
  // 실제 Full처럼 어긋난 두 열
  const at = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
  const tiles = [
    at(18, 217, 200, 200), at(222, 217, 200, 176), at(224, 397, 200, 200),
    at(18, 421, 200, 252), at(229, 602, 188, 290), at(18, 677, 200, 282),
  ];
  const ends = partition(card, 56, tiles, 220);
  const from = tiles.map((it) => ({ ...it, radii: [27, 27, 27, 27] as [number, number, number, number], smoothing: 0.6 }));
  const columns = [[0, 3, 5], [1, 2, 4]];

  it('처음에는 화면의 자리 그대로, 끝에는 카드의 조각이다', () => {
    const pick = (list: { left: number; top: number; width: number; height: number }[]) =>
      list.flatMap((it) => [it.left, it.top, it.width, it.height].map((v) => Math.round(v * 100) / 100));
    expect(pick(evenOut(from, ends, 220, 0, 4))).toEqual(pick(from));
    expect(pick(evenOut(from, ends, 220, 1, 4))).toEqual(pick(ends));
  });

  it('모이는 동안 가로와 세로의 틈이 모두 같은 폭이다', () => {
    [MERGE.even, 0.5, 0.75, 0.9].forEach((t) => {
      const shapes = evenOut(from, ends, 220, t, 4);
      const gap = 4 * (1 - t);
      columns.forEach((column) =>
        column.slice(1).forEach((i, row) => {
          const above = shapes[column[row]];
          expect(shapes[i].top - (above.top + above.height)).toBeCloseTo(gap, 6);
        }),
      );
      columns[0].forEach((i) =>
        columns[1].forEach((j) => expect(shapes[j].left - (shapes[i].left + shapes[i].width)).toBeCloseTo(gap, 6)),
      );
    });
  });
});

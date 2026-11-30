import { describe, expect, it } from 'vitest';
import { MERGE, partition, pieceTime, slice } from './cardSplit';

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

describe('조각이 지니는 배경', () => {
  const from = { left: 200, top: 500, width: 180, height: 200 };

  it('처음에는 카드의 제자리를 비춘다', () => {
    expect(slice(card, from, from)).toEqual({ left: -180, top: -400, x: 1, y: 1 });
  });

  it('조각이 커지면 맡은 부분이 함께 늘어난다', () => {
    const part = slice(card, from, { ...from, left: 224, width: 198, height: 100 });
    expect([part.left, part.top, part.x, part.y].map((it) => Math.round(it * 100) / 100)).toEqual([-198, -200, 1.1, 0.5]);
  });
});

describe('타일이 카드로 모이기', () => {
  it('늦게 출발한 조각도 진행이 끝나면 도착한다', () => {
    [0, MERGE.delay / 2, MERGE.delay].forEach((delay) => {
      expect(pieceTime(0, delay)).toBe(0);
      expect(pieceTime(1, delay)).toBe(1);
    });
  });

  it('늦은 조각은 같은 때에 덜 가 있다', () => {
    expect(pieceTime(0.5, MERGE.delay)).toBeLessThan(pieceTime(0.5, 0));
  });
});

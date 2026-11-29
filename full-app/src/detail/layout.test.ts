import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { composeChunks } from './compose';
import { gridItems, GRID_TOP, placeTiles, summarySize } from './layout';

const tile = (...heights: number[]) => ({ size: { w: 200, h: heights[0] }, heights });

describe('placeTiles', () => {
  it('첫 줄은 왼쪽을 높게, 오른쪽을 낮게 시작한다', () => {
    const { placed } = placeTiles([tile(275, 252), tile(200, 212)]);
    expect(placed.map((p) => [p.x, p.y, p.size.h])).toEqual([
      [18, 217, 275],
      [222, 217, 200],
    ]);
    // 오른쪽 첫 타일의 왼쪽 아래만 작은 모서리
    expect(placed.map((p) => p.radii.join())).toEqual(['54,54,54,54', '54,54,54,20']);
  });

  it('높이를 고를 수 있으면 다른 열의 경계에서 먼 것을 고른다', () => {
    const { placed } = placeTiles([tile(275), tile(200), tile(80, 120)]);
    // 오른쪽 아래(421)에 놓으면 80은 501, 120은 541. 왼쪽의 경계 492에서 먼 541
    expect(placed[2]).toMatchObject({ x: 224, y: 421, size: { h: 120 } });
  });

  it('구성 설명은 안쪽으로 5 들어간다', () => {
    const { placed } = placeTiles([tile(275), tile(200), { size: summarySize(5), summary: true }]);
    expect(placed[2]).toMatchObject({ x: 229, y: 422 });
  });
});

describe('gridItems', () => {
  it.each(data.spotlights.map((s) => s.id))('%s: 좌우의 타일 경계가 나란하지 않다', (id) => {
    const card = data.spotlights.find((s) => s.id === id)!;
    const { placed } = gridItems(card, composeChunks(card));
    const bottoms = (column: number) =>
      placed.filter((p) => p.column === column && p.chunk).map((p) => p.y + p.size.h);
    bottoms(0).forEach((left) => bottoms(1).forEach((right) => expect(Math.abs(left - right)).toBeGreaterThan(12)));
    expect(placed.every((p) => p.y >= GRID_TOP)).toBe(true);
  });
});

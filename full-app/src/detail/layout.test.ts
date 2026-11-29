import { describe, expect, it } from 'vitest';
import { placeTiles, summarySize, TILE_SIZE } from './layout';

describe('placeTiles', () => {
  it('Figma 1:2502의 좌표 그대로 놓인다', () => {
    const { placed } = placeTiles([
      { size: TILE_SIZE.note },
      { size: TILE_SIZE.shadowing },
      { size: TILE_SIZE.map },
      { size: TILE_SIZE.video },
      { size: TILE_SIZE.article },
      { size: summarySize(5), summary: true },
    ]);
    expect(placed.map((p) => [p.x, p.y, p.size.w, p.size.h])).toEqual([
      [18, 217, 199.6, 199.6],
      [222, 217, 199.6, 199.6],
      [18, 421, 200, 200],
      [224, 421, 200, 252],
      [18, 625, 200, 252],
      [229, 678, 188, 290],
    ]);
    expect(placed.map((p) => p.radii.join())).toEqual([
      '54,54,20,54',
      '54,54,54,20',
      '54,20,54,54',
      '54,54,54,54',
      '54,54,54,54',
      '54,54,54,54',
    ]);
  });
});

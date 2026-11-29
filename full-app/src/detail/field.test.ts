import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { composeChunks, summaryCounts } from './compose';
import { CANVAS, fieldColor } from './field';
import { GRID_LEFT, GRID_TOP, placeTiles, summarySize, TILE_SIZE } from './layout';

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const lime = rgb('#baff71');

describe('위젯이 나눠 쓰는 그라디언트', () => {
  it('모든 Spotlight의 타일을 빈틈없이 덮는다', () => {
    data.spotlights.forEach((card) => {
      const tiles = composeChunks(card).map((chunk) => ({ size: TILE_SIZE[chunk.type], summary: false }));
      const counts = summaryCounts(card);
      const summary = counts.length ? [{ size: summarySize(counts.length), summary: true }] : [];
      placeTiles([...tiles, ...summary])
        .placed.filter((item) => !item.summary)
        .forEach((item) => {
          expect(item.x - GRID_LEFT + item.size.w).toBeLessThanOrEqual(CANVAS.w);
          expect(item.y - GRID_TOP + item.size.h).toBeLessThanOrEqual(CANVAS.h);
        });
    });
  });

  it.each(data.spotlights)('$id: 어느 방향으로도 색이 끊기지 않는다', ({ theme }) => {
    const color = (x: number, y: number) => fieldColor(x, y, rgb(theme), lime);
    let steepest = 0;
    for (let y = 0; y < CANVAS.h - 2; y += 2) {
      for (let x = 0; x < CANVAS.w - 2; x += 2) {
        const here = color(x, y);
        [color(x + 2, y), color(x, y + 2)].forEach((next) => {
          steepest = Math.max(steepest, ...here.map((value, i) => Math.abs(value - next[i])));
        });
      }
    }
    // 2단위(약 1.8pt) 사이의 변화가 눈에 선으로 보이지 않는 정도
    expect(steepest).toBeLessThan(6);
  });
});

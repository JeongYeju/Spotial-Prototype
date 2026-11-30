import { describe, expect, it } from 'vitest';
import { barHeight, lineBoxes } from './bones';

const box = (left: number, top: number, width: number, height = 20) => ({ left, top, width, height });

describe('뼈대의 줄', () => {
  it('같은 줄의 조각은 한 막대가 된다', () => {
    expect(lineBoxes([box(10, 0, 30), box(40, 1, 20), box(10, 24, 50)])).toEqual([
      { left: 10, top: 0, width: 50, height: 21 },
      { left: 10, top: 24, width: 50, height: 20 },
    ]);
  });

  it('크기가 없는 조각은 뺀다', () => {
    expect(lineBoxes([box(10, 0, 0), box(10, 0, 12, 0)])).toEqual([]);
  });
});

describe('막대의 높이', () => {
  it('글자를 살짝 덮는다', () => {
    expect(barHeight(18)).toBeGreaterThan(18);
    expect(barHeight(13, 17)).toBeCloseTo(13.26, 2);
  });

  it('줄이 붙어 있으면 막대 사이에 틈을 남긴다', () => {
    expect(barHeight(18, 18)).toBe(16);
  });
});

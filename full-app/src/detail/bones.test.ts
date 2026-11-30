import { describe, expect, it } from 'vitest';
import { lineBoxes } from './bones';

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

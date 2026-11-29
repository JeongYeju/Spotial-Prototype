import { describe, expect, it } from 'vitest';
import { extraWidth, ROW, widened } from './goo';

describe('키보드 위에서 넓어지는 입력 줄', () => {
  const split = { L: 0, R: 316, P: 293, M: 347 };

  it('440폭에서 좌우 20만 남기고 넓어진다. 입력창 346, 간격 8, 버튼 46', () => {
    const extra = extraWidth(1, 20);
    expect(ROW + extra).toBe(400);
    const row = widened(split, false, extra);
    expect(row.R - row.L).toBe(346);
    expect(row.M - 23 - row.R).toBe(8);
    expect(row.M + 23).toBe(400);
  });

  it('좁은 아이폰에서도 좌우 20pt를 남긴다', () => {
    const unit = 402 / 440;
    expect((ROW + extraWidth(unit, 20)) * unit).toBeCloseTo(362);
  });

  it('가운데 로고 하나일 때에는 가운데에 남는다', () => {
    const row = widened({ L: 162, R: 208, P: 185, M: 185 }, true, 40);
    expect(row.M).toBe(205);
  });
});

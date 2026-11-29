import { describe, expect, it } from 'vitest';
import { containBox, GRID_DROP, heroBoxes } from './heroTransition';

describe('상단 이미지 전환', () => {
  it('Full의 대표 이미지 자리에서 상세의 이미지 자리로 간다', () => {
    const [from, to] = heroBoxes(3 / 4, 0);
    expect(from).toEqual({ left: 0, top: 0, width: 440, height: 275.3 });
    expect(to).toEqual(containBox(3 / 4));
  });

  it('스크롤한 만큼 내용 좌표를 보정해 화면에서는 같은 자리에 놓인다', () => {
    const [, to] = heroBoxes(3 / 4, 100);
    expect(to.top - 100).toBeCloseTo(containBox(3 / 4).top);
  });

  it('끝에서는 원래 비율로 이미지 자리(y88, 440×704) 가운데에 놓인다', () => {
    const portrait = containBox(3 / 4);
    expect(portrait.width).toBe(440);
    expect(portrait.top + portrait.height / 2).toBeCloseTo(440);
    const tall = containBox(0.4);
    expect(tall.height).toBe(704);
    expect(tall.left).toBeCloseTo((440 - 704 * 0.4) / 2);
  });

  it('위젯은 103:192의 y837까지 내려간다', () => {
    expect(217 + GRID_DROP).toBe(837);
  });
});

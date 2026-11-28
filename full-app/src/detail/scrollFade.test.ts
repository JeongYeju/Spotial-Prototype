import { describe, expect, it } from 'vitest';
import { topFade } from './scrollFade';

describe('topFade', () => {
  it('맨 위에서는 없고, Figma의 스크롤 위치에서 가장 진하다', () => {
    expect(topFade(0)).toBe(0);
    expect(topFade(148)).toBe(1);
    expect(topFade(400)).toBe(1);
  });

  it('그 사이는 서서히 진해진다', () => {
    const steps = [20, 50, 80, 110, 140].map(topFade);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(topFade(78)).toBeCloseTo(0.5);
  });
});

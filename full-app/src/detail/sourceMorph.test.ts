import { describe, expect, it } from 'vitest';
import { SOFT_RISE, softBeat } from '../vibe/typeMotion';
import { HANDLE_MS } from './handles';
import { morphShape, type Shape } from './sourceMorph';
import { SURFACE } from './vibeTransition';

// 440폭에서의 캡처 카드와 Full의 정사각 타일
const card: Shape = { left: 28, top: 212, width: 384, height: 610, radii: [54, 54, 54, 54], smoothing: 0.7 };
const tile: Shape = { left: 18, top: 217, width: 200, height: 200, radii: [54, 20, 54, 54], smoothing: 0.6 };

describe('카드가 타일로 모핑', () => {
  it('카드에서 출발해 타일에서 끝난다', () => {
    expect(morphShape(card, tile, 0)).toEqual(card);
    expect(morphShape(card, tile, 1)).toEqual(tile);
  });

  it('자리, 크기, 모서리가 함께 바뀐다', () => {
    expect(morphShape(card, tile, 0.5)).toMatchObject({ left: 23, width: 292, height: 405, radii: [54, 37, 54, 54] });
  });
});

describe('타일로 돌아올 때의 박자', () => {
  it('글은 카드가 줄어드는 도중부터 덩어리마다 따라 올라온다', () => {
    expect(softBeat(0).delay).toBeGreaterThan(0);
    expect(softBeat(0).delay).toBeLessThan(HANDLE_MS);
    expect(softBeat(1).delay - softBeat(0).delay).toBe(SOFT_RISE.step);
  });

  it('나머지 타일은 중간 깊이에서 떠오른다(어둠에서 켜지지도, 밋밋하지도 않게)', () => {
    const { opacity, brightness, scale } = SURFACE.depth!;
    [opacity, brightness].forEach((value) => {
      expect(value).toBeGreaterThan(0.3);
      expect(value).toBeLessThan(0.7);
    });
    expect(scale[0]).toBeGreaterThan(0.84);
  });

  it('남겨 둔 시간(1200) 안에 글과 타일이 모두 자리 잡는다', () => {
    const text = softBeat(20);
    expect(text.delay + text.duration).toBeLessThanOrEqual(1200);
    expect(SURFACE.delay[1] + SURFACE.duration[1]).toBeLessThanOrEqual(1200);
  });
});

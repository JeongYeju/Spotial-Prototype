import { describe, expect, it } from 'vitest';
import { follow, landing, nearest } from './tileStack';

describe('타일 안에서 넘기기', () => {
  it('폭의 28%를 넘겨 놓으면 넘어간다', () => {
    expect(landing(0, 3, -60, 0, 200)).toBe(1);
    expect(landing(1, 3, 60, 0, 200)).toBe(0);
    expect(landing(0, 3, -40, 0, 200)).toBe(0);
  });

  it('짧아도 빠르게 튕기면 한 쪽만 넘어간다', () => {
    expect(landing(0, 3, -20, -1.2, 200)).toBe(1);
    expect(landing(0, 3, -400, -3, 200)).toBe(1);
  });

  it('되돌리며 튕기면 그대로다', () => {
    expect(landing(1, 3, -20, 1, 200)).toBe(1);
  });

  it('첫 쪽과 끝 쪽은 넘어가지 않고 덜 따라간다', () => {
    expect(landing(2, 3, -150, -1, 200)).toBe(2);
    expect(follow(0, 3, 100)).toBe(30);
    expect(follow(1, 3, 100)).toBe(100);
  });

  it('점은 가운데에 가까운 쪽을 가리킨다', () => {
    expect(nearest(0, 3, -80, 200)).toBe(0);
    expect(nearest(0, 3, -120, 200)).toBe(1);
  });
});

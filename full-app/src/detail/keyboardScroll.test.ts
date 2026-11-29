import { describe, expect, it } from 'vitest';
import { followsKeyboard } from './keyboardScroll';

describe('followsKeyboard', () => {
  it('맨 아래를 보고 있으면 따라 올라간다', () => {
    expect(followsKeyboard(91, 91)).toBe(true);
    expect(followsKeyboard(60, 91)).toBe(true);
  });

  it('위쪽을 보고 있으면 그대로 둔다', () => {
    expect(followsKeyboard(0, 91)).toBe(false);
    expect(followsKeyboard(30, 91)).toBe(false);
  });

  it('스크롤할 것이 없으면 따라 올라간다', () => {
    expect(followsKeyboard(0, 0)).toBe(true);
  });
});

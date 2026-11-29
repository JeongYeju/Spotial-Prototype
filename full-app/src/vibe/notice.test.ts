import { describe, expect, it } from 'vitest';
import { noticeTiming } from './Notice';
import { riseSettleMs } from './typeMotion';

describe('못 알아들었을 때의 안내', () => {
  const timing = noticeTiming("I didn't quite catch that. Try again, type it out, or try asking...");

  it('첫 문장과 나머지를 두 줄로 나눈다', () => {
    expect(timing.first).toBe("I didn't quite catch that.");
    expect(timing.rest).toBe('Try again, type it out, or try asking...');
  });

  it('첫 문장이 자리 잡은 뒤에 둘째 줄이 올라온다', () => {
    expect(timing.restAt).toBeGreaterThan(riseSettleMs(timing.first));
  });

  it('글이 거의 다 올라온 뒤에 제자리로 움직이고, 예시 질문이 "툭, 툭툭" 떠오른다', () => {
    expect(timing.moveAt).toBeGreaterThan(timing.restAt + riseSettleMs(timing.rest) / 2);
    const [a, b, c] = [0, 1, 2].map(timing.suggestionAt);
    expect(a).toBeGreaterThan(timing.moveAt);
    expect(b - a).toBeGreaterThan(c - b);
    expect(c).toBeGreaterThan(b);
  });

  it('한 문장이면 기다리지 않는다', () => {
    expect(noticeTiming('Microphone access is off.')).toMatchObject({ rest: '', restAt: 0 });
  });
});

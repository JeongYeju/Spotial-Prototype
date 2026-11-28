import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { INTRO_MS, introTiming } from '../vibe/greetingTiming';
import { RECEDE, scatter, VIBE_ENTER_MS, VIBE_GLOW_MS, VIBE_PARTS } from './vibeTransition';

// 되풀이해도 같은 값이 나오는 무작위
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const endOf = (pose: { delay: number; duration: number }) => pose.delay + pose.duration;
const behind = [false, false, true, true, false, true, false, false, false, false, false, false];
const rounds = Array.from({ length: 50 }, (_, i) => scatter(behind.length, RECEDE, seeded((i + 1) * 7919), behind));

describe('인트로 전체의 길이', () => {
  const intro = introTiming(data.persona.name);

  it('인사말과 입력창이 3초 안에 자리 잡는다', () => {
    expect(INTRO_MS).toBe(3000);
    const ends = intro.lines.flat(2).map(endOf);
    expect(Math.abs(Math.max(...ends) - INTRO_MS)).toBeLessThanOrEqual(1);
    expect(intro.inputAt + 900 * intro.pace).toBeLessThanOrEqual(INTRO_MS);
  });

  it('카드와 테두리 빛은 인사말과 같은 비율로 줄고, "you"에 맞춰 끝난다', () => {
    expect(VIBE_GLOW_MS / VIBE_ENTER_MS).toBeCloseTo(1.3, 2);
    expect(Math.abs(VIBE_GLOW_MS - intro.lines[1][0][0].delay)).toBeLessThanOrEqual(1);
  });
});

describe('바이브토크로 들어가는 전환', () => {
  it('마지막 모듈이 정해진 때에 사라진다', () => {
    rounds.forEach((poses) => expect(Math.max(...poses.map(endOf))).toBeCloseTo(VIBE_ENTER_MS));
  });

  it('절반이 지나도록("Hey Olivia,"가 올라올 때) 모든 모듈이 아직 남아 있다', () => {
    rounds.flat().forEach((pose) => expect((VIBE_ENTER_MS / 2 - pose.delay) / pose.duration).toBeLessThan(0.75));
  });

  it('모듈마다 따로 뽑아, 화면 순서대로 사라지지 않는다', () => {
    const ordered = rounds.filter((poses) => poses.every((pose, i) => i === 0 || pose.delay >= poses[i - 1].delay));
    expect(ordered).toHaveLength(0);
  });

  it('함께 사라지는 것도 허용한다', () => {
    const poses = scatter(5, RECEDE, () => 0.5);
    expect(new Set(poses.map((pose) => pose.delay)).size).toBe(1);
  });

  it('인사말 자리의 모듈은 조금 먼저 사라진다', () => {
    rounds.forEach((poses) => {
      poses.filter((_, i) => behind[i]).forEach((pose) => expect(endOf(pose)).toBeLessThanOrEqual(VIBE_ENTER_MS * 0.85));
    });
  });

  it('물러나는 크기가 범위 안이다', () => {
    rounds.flat().forEach(({ scale }) => {
      expect(scale).toBeGreaterThanOrEqual(0.78);
      expect(scale).toBeLessThanOrEqual(0.9);
    });
  });

  it('하나뿐이거나 없어도 된다', () => {
    expect(endOf(scatter(1)[0])).toBeCloseTo(VIBE_ENTER_MS);
    expect(scatter(0)).toEqual([]);
  });

  it('바이브토크 자신의 요소는 고르지 않는다', () => {
    expect(VIBE_PARTS).not.toContain('.vt');
  });
});

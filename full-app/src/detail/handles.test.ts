import { describe, expect, it } from 'vitest';
import { dropPose, easeOut, handlePose } from './handles';

const ends = (points: number[][]) => [points[0], points.at(-1)!].map((p) => p.map((v) => Math.round(v)));

describe('handlePose', () => {
  it('Full에서는 기기 모서리(Figma 1:2643, 1:2644)', () => {
    const pose = handlePose(0, 956);
    expect(ends(pose.top)).toEqual([[364, 15], [426, 77]]);
    expect(ends(pose.bottom)).toEqual([[76, 943], [14, 881]]);
    expect(pose.width).toBe(8);
  });

  it('Source View에서는 카드 모서리(Figma 11:1431, 11:1430)', () => {
    const pose = handlePose(1, 956);
    expect(ends(pose.top)).toEqual([[370, 200], [423, 253]]);
    expect(ends(pose.bottom)).toEqual([[70, 832], [17, 779]]);
    expect(pose.width).toBe(7);
  });

  it('화면이 낮으면 Full의 아래 핸들만 따라 올라온다', () => {
    expect(handlePose(0, 800).bottom[0][1]).toBeCloseTo(handlePose(0, 956).bottom[0][1] - 156);
    expect(handlePose(1, 800).bottomPath).toBe(handlePose(1, 956).bottomPath);
  });

  it('이즈아웃: 처음에 빠르고 끝에서 느려진다', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(0.25)).toBeGreaterThan(0.6);
  });
});

describe('dropPose (위 핸들 → 상세 화면의 손잡이)', () => {
  const ends = (p: number) => {
    const { points } = dropPose(p);
    return [points[0], points.at(-1)!].map((point) => point.map((v) => Math.round(v)));
  };

  it('Full의 위 핸들에서 시작한다', () => {
    expect(ends(0)).toEqual([[364, 15], [426, 77]]);
    expect(dropPose(0).width).toBe(8);
  });

  it('y814의 가로 손잡이(103:216)로 끝난다', () => {
    expect(ends(1)).toEqual([[250, 814], [190, 814]]);
    expect(dropPose(1).points.every(([, y]) => Math.abs(y - 814) < 0.01)).toBe(true);
    expect(dropPose(1).width).toBe(6);
  });

  it('가는 동안 오른쪽 테두리를 따라 내려간다', () => {
    const middle = dropPose(0.45).points;
    expect(middle.some(([x]) => x > 424)).toBe(true);
    expect(Math.max(...middle.map(([x]) => x))).toBeLessThan(427);
    const lowest = [0, 0.2, 0.4, 0.6, 0.8, 1].map((p) => Math.max(...dropPose(p).points.map(([, y]) => y)));
    expect(lowest).toEqual([...lowest].sort((a, b) => a - b));
  });
});

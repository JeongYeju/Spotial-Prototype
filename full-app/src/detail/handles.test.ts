import { describe, expect, it } from 'vitest';
import { dropPose, easeOut, handlePose, INPUT_MOTION, inputPose, leavingOpacity, returnPose, RETURN_MOTION } from './handles';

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

describe('입력창 모션(피그마 135:1016 → 135:1102)', () => {
  // 135:1016의 입력창: x38, 버튼 363~409, 가운데 y898. 135:1102의 입력창: x35, 버튼 360~406, 가운데 y902.5
  const line = { fieldLeft: 38, fieldTop: 875, buttonX: 386, centerY: 898 };
  const row = { fieldLeft: 35, fieldTop: 879.5, buttonX: 383, centerY: 902.5 };
  const box = (points: number[][]) => {
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const near = (points: number[][], expected: number[], within: number) =>
    box(points).forEach((value, i) => expect(Math.abs(value - expected[i])).toBeLessThan(within));
  const head = (side: 'top' | 'bottom', t: number) => inputPose(side, row, t).input.points.at(-1)!;
  const steps = Array.from({ length: 41 }, (_, i) => i / 40);

  it('0.8초 동안 움직인다', () => {
    expect(INPUT_MOTION.ms).toBe(800);
  });

  it('화면의 핸들은 앞부분에서 옅어져 사라진다', () => {
    expect(inputPose('top', row, 0).screen).toBe(1);
    expect(inputPose('top', row, 0.2).screen).toBe(0);
    expect(inputPose('bottom', row, 1).screen).toBe(0);
  });

  it('입력창의 핸들은 입력창 위와 아래의 선에서 보이지 않게 시작한다', () => {
    near(inputPose('top', line, 0).input.points, [290, 867.5, 363, 867.5], 1.5);
    near(inputPose('bottom', line, 0).input.points, [87, 928.5, 160, 928.5], 1.5);
    expect(inputPose('top', line, 0).input.opacity).toBe(0);
  });

  it('앞서가는 끝이 진하고 뒤가 옅다. 위의 선은 오른쪽이, 아래의 선은 왼쪽이 앞이다', () => {
    const upper = inputPose('top', line, 0.1).input;
    const lower = inputPose('bottom', line, 0.1).input;
    expect(upper.points.at(-1)![0]).toBeGreaterThan(upper.points[0][0]);
    expect(lower.points.at(-1)![0]).toBeLessThan(lower.points[0][0]);
    expect(upper.tail).toBeLessThan(0.1);
  });

  it('위는 버튼 쪽(오른쪽)으로, 아래는 입력창의 왼쪽 끝으로만 간다', () => {
    steps.slice(1).forEach((t, i) => {
      expect(head('top', t)[0]).toBeGreaterThanOrEqual(head('top', steps[i])[0] - 1e-6);
      expect(head('bottom', t)[0]).toBeLessThanOrEqual(head('bottom', steps[i])[0] + 1e-6);
    });
  });

  it('끝에는 피그마의 벡터 그대로, 위가 버튼의 오른쪽 위·아래가 입력창의 왼쪽 아래를 감싼다', () => {
    // 135:1297은 (379, 872.6)~(411.5, 889.4), 135:1186은 (31.5, 915.5)~(64, 932.3)
    near(inputPose('top', row, 1).input.points, [379, 872.6, 411.5, 889.4], 0.2);
    near(inputPose('bottom', row, 1).input.points, [31.5, 915.5, 64, 932.3], 0.2);
    expect(inputPose('top', row, 1).input).toMatchObject({ width: INPUT_MOTION.width, tail: 1, opacity: 1 });
  });

  it('반대편 모서리에서 출발하지 않는다', () => {
    steps.forEach((t) => {
      expect(box(inputPose('top', row, t).input.points)[0]).toBeGreaterThan(row.buttonX - 100);
      expect(box(inputPose('bottom', row, t).input.points)[2]).toBeLessThan(row.fieldLeft + 125);
    });
  });
});

describe('여러 줄 입력창의 핸들', () => {
  // 다섯 줄: 입력창 y779.5, 높이 146, 버튼 가운데 y902.5
  const row = { fieldLeft: 35, fieldTop: 779.5, buttonX: 383, centerY: 902.5 };
  const box = (points: number[][]) => {
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const near = (points: number[][], expected: number[]) =>
    box(points).forEach((value, i) => expect(Math.abs(value - expected[i])).toBeLessThan(0.2));

  it('한 줄과 같은 모서리다. 위는 오른쪽 위로 올라가고 아래는 왼쪽 아래에 그대로 있다', () => {
    near(inputPose('top', row, 1).input.points, [379, 772.6, 411.5, 789.4]);
    near(inputPose('bottom', row, 1).input.points, [31.5, 915.5, 64, 932.3]);
  });

  it('나타나는 선은 자란 입력창의 윗변 밖에서 시작한다', () => {
    box(inputPose('top', row, 0).input.points).forEach((value, i) => {
      if (i % 2) expect(value).toBeLessThan(row.fieldTop);
    });
  });
});

describe('입력을 끝낼 때', () => {
  const rest = handlePose(0, 956);
  const at = (side: 'top' | 'bottom', t: number) => returnPose(rest[side], side, t, 8);
  const box = (points: number[][]) => {
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const near = (points: number[][], expected: number[]) =>
    box(points).forEach((value, i) => expect(Math.abs(value - expected[i])).toBeLessThan(0.8));

  it('0.6초 동안 돌아온다', () => {
    expect(RETURN_MOTION.ms).toBe(600);
  });

  it('입력창의 핸들은 앞부분에서 옅어져 사라진다', () => {
    expect(leavingOpacity(0)).toBe(1);
    expect(leavingOpacity(0.4)).toBe(0);
  });

  it('화면의 핸들은 가장자리의 선에서 출발한다(135:1016)', () => {
    near(at('top', 0).points, [426, 116, 426, 235]);
    near(at('bottom', 0).points, [14, 707, 14, 780]);
    expect(at('top', 0)).toMatchObject({ opacity: 0, tail: 0 });
  });

  it('앞서가는 끝은 모서리 쪽이다', () => {
    const [top, bottom] = [at('top', 0.15), at('bottom', 0.15)];
    expect(top.points.at(-1)![1]).toBeLessThan(top.points[0][1]);
    expect(bottom.points.at(-1)![1]).toBeGreaterThan(bottom.points[0][1]);
  });

  it('끝에는 평소의 모서리 그대로다', () => {
    near(at('top', 1).points, [364, 15, 425.8, 76.8]);
    near(at('bottom', 1).points, [14, 881, 75.8, 943]);
    expect(at('top', 1)).toMatchObject({ width: 8, opacity: 1, tail: 1 });
  });
});

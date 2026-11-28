// 하단 버튼의 움직임. 스포트라이트 참고 영상의 순서를 따른다:
// 웅크림 → 길게 늘어나며 가늘어짐 → 물방울처럼 끊김 → 살짝 지나쳤다가 돌아옴. 과하지 않게 짧게.
import type { Shape } from './goo';

type Track = [time: number, value: number][];

export type Frame = Shape & {
  height: number; // 배경의 세로 비율(늘어날 때 가늘어진다)
  snap: number; // 입력창 끝의 틈이 이보다 벌어지면 물방울 목이 끊긴다
  link: number; // 같은 기준, 일시정지와 마이크 사이
  blur: number; // 아이콘과 안내 문구의 흐림(px)
};

export const REST = { height: 1, snap: 7, link: 7, blur: 0 }; // 정지 상태. 버튼 간격 8보다 작다.

// 키 사이를 속도가 끊기지 않는 곡선(Catmull-Rom)으로 잇는다. 처음과 끝의 속도는 0.
function sample(track: Track, t: number) {
  const next = track.findIndex(([time]) => time >= t);
  if (next === 0) return track[0][1];
  if (next < 0) return track[track.length - 1][1];
  const [t0, v0] = track[next - 1];
  const [t1, v1] = track[next];
  const slope = (i: number) =>
    i <= 0 || i >= track.length - 1 ? 0 : (track[i + 1][1] - track[i - 1][1]) / (track[i + 1][0] - track[i - 1][0]);
  const span = t1 - t0;
  const s = (t - t0) / span;
  const s2 = s * s;
  const s3 = s2 * s;
  return (
    (2 * s3 - 3 * s2 + 1) * v0 +
    (s3 - 2 * s2 + s) * span * slope(next - 1) +
    (-2 * s3 + 3 * s2) * v1 +
    (s3 - s2) * span * slope(next)
  );
}

type Plan = {
  duration: number;
  // 각 좌표가 시작값(0)에서 목표값(1)까지 얼마나 갔는지
  move: Record<keyof Shape, Track>;
  height: Track;
  snap: Track;
  link: Track;
  blur: Track;
};

// 로고 하나에서 입력창이 펼쳐져 나올 때
const UNFOLD_INPUT: Track = [[0, 0], [100, 0.05], [320, 0.64], [430, 0.85], [520, 0.95], [650, 1], [780, 0.995], [900, 1]];
const UNFOLD: Plan = {
  duration: 900,
  move: {
    L: [[0, 0], [100, 0.03], [320, 0.69], [470, 0.98], [610, 1.022], [770, 0.997], [900, 1]],
    M: [[0, 0], [100, 0.02], [320, 0.69], [470, 0.97], [610, 1.015], [770, 0.998], [900, 1]],
    R: UNFOLD_INPUT,
    P: UNFOLD_INPUT, // 입력창 속에 숨어 오른쪽 끝을 따라간다.
  },
  height: [[0, 1], [100, 0.94], [320, 0.87], [480, 0.97], [610, 1.025], [770, 0.995], [900, 1]],
  // 갈라진 뒤에는 기준을 낮춰, 튕기며 가까워져도 다시 붙지 않게 한다.
  snap: [[0, 26], [380, 26], [500, 4], [820, 4], [900, 7]],
  link: [[0, 26], [380, 26], [500, 4], [820, 4], [900, 7]],
  blur: [[0, 0], [180, 1.6], [460, 1.1], [700, 0]],
};

// 입력창이 먼저 살짝 더 줄며 일시정지 버튼을 떨어뜨리고 돌아올 때
const SHED_INPUT: Track = [[0, 0], [80, 0.22], [220, 1.08], [320, 1.11], [470, 1], [580, 0.995], [700, 1]];
const SHED: Plan = {
  duration: 700,
  move: { L: SHED_INPUT, R: SHED_INPUT, P: SHED_INPUT, M: SHED_INPUT },
  height: [[0, 1], [200, 0.92], [380, 1.025], [560, 0.995], [700, 1]],
  snap: [[0, 7], [55, 7], [110, 24], [230, 24], [330, 7]], // 일시정지가 밖으로 드러난 뒤에 늘어난다
  link: [[0, 7], [700, 7]],
  blur: [[0, 0], [160, 1.5], [400, 1], [620, 0]],
};

// 되돌아가며 합쳐질 때
const MERGE_MOVE: Track = [[0, 0], [200, 0.8], [320, 1.02], [450, 1]];
const MERGE: Plan = {
  duration: 450,
  move: { L: MERGE_MOVE, R: MERGE_MOVE, P: MERGE_MOVE, M: MERGE_MOVE },
  height: [[0, 1], [170, 0.95], [330, 1.02], [450, 1]],
  snap: [[0, 7], [70, 18], [170, 18], [240, 4], [400, 4], [450, 7]],
  link: [[0, 7], [450, 7]],
  blur: [[0, 0], [450, 0]],
};

// 지금 모양(from)에서 목표(to)로 가는 움직임을 고른다.
export function choreograph(from: Shape, to: Shape) {
  const width = (shape: Shape) => shape.R - shape.L;
  const unfolding = width(from) < 100 && width(to) > 100;
  const shedding = !unfolding && to.R < from.R - 20 && width(to) > 100;
  const plan = unfolding ? UNFOLD : shedding ? SHED : MERGE;

  return {
    duration: plan.duration,
    at(t: number): Frame {
      const value = (key: keyof Shape) => from[key] + (to[key] - from[key]) * sample(plan.move[key], t);
      return {
        L: value('L'),
        R: value('R'),
        P: value('P'),
        M: value('M'),
        height: sample(plan.height, t),
        snap: sample(plan.snap, t),
        link: sample(plan.link, t),
        blur: Math.max(0, sample(plan.blur, t)),
      };
    },
  };
}

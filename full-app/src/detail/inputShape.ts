// 여러 줄 입력창의 치수와 모양(피그마 두 줄 136:1541, 다섯 줄 135:1286). 단위는 440폭 피그마 단위.

// 한 줄은 높이 46의 알약 모양. 두 줄부터 버튼 위까지 감싸며 위로 자라고, 다섯 줄을 넘으면 안에서 스크롤한다.
export const LINES = { max: 5, extendAt: 2, height: 21 };

// 두 줄·세 줄은 105(버튼을 감싸는 데 필요한 높이), 그 뒤로는 줄마다 21씩 늘어 다섯 줄에 146.
export function fieldHeight(lines: number) {
  const shown = Math.min(Math.max(lines, 1), LINES.max);
  return shown < LINES.extendAt ? 46 : Math.max(LOW.height, 41 + shown * LINES.height);
}

export const EXTENSION = 54; // 버튼 위까지 넓어지는 폭(간격 8 + 버튼 46)
const CORNER = 35.2; // 왼쪽 두 모서리가 변을 차지하는 길이(반지름 22, 부드러움 0.6)

type Point = [number, number];

// 모서리 곡선의 점들. 꼭짓점에서 잰 자리이며, 앞의 변에서 뒤의 변으로 간다(L 하나, C 셋).
// 왼쪽 두 모서리: 꼭짓점에서 두 변을 따라 잰 길이의 비율.
const BIG: Point[] = [
  [1, 0], [0.65, 0], [0.475, 0], [0.341, 0.068],
  [0.223, 0.128], [0.128, 0.223], [0.068, 0.341],
  [0, 0.475], [0, 0.65], [0, 1],
];
// 버튼 아래쪽 모서리(길이 24)
const LOWER: Point[] = [
  [0, -24], [0, -15.6], [0, -11.4], [-1.635, -8.19],
  [-3.073, -5.368], [-5.368, -3.073], [-8.19, -1.635],
  [-11.4, 0], [-15.6, 0], [-24, 0],
];

// 피그마의 두 모양. 낮을수록 모서리가 조금 작아지므로, 그 사이는 높이에 따라 섞는다.
// top: 오른쪽 위 모서리, shelf: 넓어진 윗부분의 오른쪽 아래 모서리, hollow: 버튼을 감싸는 오목한 반지름,
// notch: 윗부분의 아래 끝에서 입력창 바닥까지
type Shape = { height: number; top: Point[]; shelf: Point[]; hollow: number; notch: number };

const LOW: Shape = {
  height: 105,
  top: [
    [-31.514, 0], [-22.656, 0], [-18.228, 0], [-14.671, 1.257],
    [-8.402, 3.472], [-3.472, 8.402], [-1.257, 14.671],
    [0, 18.228], [0, 22.657], [0, 31.514],
  ],
  shelf: [
    [0, -21.486], [0, -15.448], [0, -12.428], [-0.856, -10.003],
    [-2.367, -5.729], [-5.729, -2.366], [-10.003, -0.856],
    [-12.428, 0], [-15.448, 0], [-21.486, 0],
  ],
  hollow: 28,
  notch: 52,
};

const TALL: Shape = {
  height: 146,
  top: [
    [-35.2, 0], [-22.88, 0], [-16.719, 0], [-12.013, 2.397],
    [-7.873, 4.507], [-4.507, 7.873], [-2.397, 12.013],
    [0, 16.719], [0, 22.88], [0, 35.2],
  ],
  shelf: LOWER,
  hollow: 29,
  notch: 53,
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (t: number) => Math.min(1, Math.max(0, t));

// width는 버튼 옆 기둥의 폭, extension은 오른쪽으로 더 넓어진 폭(0~54), scale은 화면 배율.
export function fieldPath(width: number, extension: number, height: number, scale = 1) {
  const t = clamp((height - LOW.height) / (TALL.height - LOW.height));
  const blend = (low: Point[], tall: Point[]) =>
    low.map(([x, y], i): Point => [mix(x, tall[i][0], t), mix(y, tall[i][1], t)]);
  const top = blend(LOW.top, TALL.top);
  const shelfCorner = blend(LOW.shelf, TALL.shelf);
  const right = width + extension;
  const shelf = height - mix(LOW.notch, TALL.notch, t);
  const left = Math.min(1, height / (CORNER * 2)); // 낮을 때에는 모서리를 함께 줄인다.
  // 넓어지거나 자라는 동안에는 버튼 쪽 모서리를 줄인다.
  const taken = top[9][1] * left - shelfCorner[0][1];
  const k = clamp(Math.min(extension / EXTENSION, shelf / taken));
  const hollow = mix(LOW.hollow, TALL.hollow, t) * k;

  const xy = ([x, y]: Point) => `${Math.round(x * scale * 100) / 100} ${Math.round(y * scale * 100) / 100}`;
  const place = (points: Point[], x: number, y: number, size: number) =>
    points.map(([dx, dy]): Point => [x + dx * size, y + dy * size]);
  const curve = (points: Point[]) =>
    `L${xy(points[0])}` + [1, 4, 7].map((i) => `C${points.slice(i, i + 3).map(xy).join(' ')}`).join('');
  // 왼쪽 두 모서리. from, to는 꼭짓점에서 뻗는 두 변의 방향.
  const big = (x: number, y: number, from: Point, to: Point) =>
    BIG.map(([a, b]): Point => [
      x + (from[0] * a + to[0] * b) * CORNER * left,
      y + (from[1] * a + to[1] * b) * CORNER * left,
    ]);
  const round = 0.448 * hollow;

  return [
    `M${xy([CORNER * left, 0])}`,
    curve(place(top, right, 0, left)),
    curve(place(shelfCorner, right, shelf, k)),
    `L${xy([width + hollow, shelf])}`,
    `C${[
      xy([width + round, shelf]),
      xy([width, shelf + round]),
      xy([width, shelf + hollow]),
    ].join(' ')}`,
    curve(place(LOWER, width, height, left)),
    curve(big(0, height, [1, 0], [0, -1])),
    curve(big(0, 0, [0, 1], [1, 0])),
    'Z',
  ].join('');
}

// 스크롤 표시(136:1540). 입력창 위 끝에서 잰 자리와 길이.
const TRACK = { top: 21.5, length: 102, min: 25.5 };

// position은 스크롤한 정도(0~1).
export function scrollThumb(lines: number, position: number) {
  const length = Math.max(TRACK.min, (TRACK.length * LINES.max) / Math.max(lines, LINES.max));
  return { top: TRACK.top + (TRACK.length - length) * Math.min(1, Math.max(0, position)), length };
}

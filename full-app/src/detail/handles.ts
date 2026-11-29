import { cubicBezier } from './ease';

// 핸들(둥근 L자 코너)의 모양. 좌표는 440폭 피그마 단위이며, Figma의 벡터 경로 그대로다.
type Point = [number, number];

// Full(1:2643): 기기 모서리. 세 구간의 곡선, 상자 69.82, 선 8.
const FULL_SIZE = 69.8207;
const FULL: Point[] = [
  [4, 65.8206], [12.7365, 65.5285], [17.1047, 65.3825], [20.8127, 64.736], [43.2522, 60.824],
  [60.824, 43.2522], [64.736, 20.8127], [65.3825, 17.1047], [65.5285, 12.7365], [65.8206, 4],
];

// Source View(11:1431): 카드 모서리. 한 구간의 곡선, 상자 60.03, 선 7.
const SOURCE_SIZE = 60.0258;
const SOURCE_CURVE: Point[] = [[3.5001, 56.5257], [32.2396, 55.2484], [55.2484, 32.2396], [56.5257, 3.5001]];

const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// 3차 곡선을 t에서 둘로 나눈다(de Casteljau).
function split([a, b, c, d]: Point[], t: number): [Point[], Point[]] {
  const ab = lerp(a, b, t);
  const bc = lerp(b, c, t);
  const cd = lerp(c, d, t);
  const abc = lerp(ab, bc, t);
  const bcd = lerp(bc, cd, t);
  const middle = lerp(abc, bcd, t);
  return [[a, ab, abc, middle], [middle, bcd, cd, d]];
}

// Full과 점을 하나씩 짝지을 수 있게 같은 세 구간으로 나눈다. 모양은 그대로다.
const [head, rest] = split(SOURCE_CURVE, 0.2);
const [body, tail] = split(rest, 0.75);
const SOURCE: Point[] = [...head, ...body.slice(1), ...tail.slice(1)];

type Place = (point: Point) => Point;

// 위 핸들은 위아래를, 아래 핸들은 좌우를 뒤집어 놓는다.
const fullTop: Place = ([x, y]) => [360 + x, 11 + FULL_SIZE - y];
const fullBottom = (height: number): Place => ([x, y]) => [10 + FULL_SIZE - x, height - 9 - FULL_SIZE + y];
const sourceTop: Place = ([x, y]) => [366.5 + x, 196.5 + SOURCE_SIZE - y];
const sourceBottom: Place = ([x, y]) => [13.5 + SOURCE_SIZE - x, 775.5 + y];

export const curvePath = (points: Point[]) => {
  const xy = ([x, y]: Point) => `${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`;
  const [start, ...curves] = points;
  return `M${xy(start)}C${curves.map(xy).join(' ')}`;
};

// progress 0은 Full, 1은 Source View. height는 화면 높이(440폭 단위).
export function handlePose(progress: number, height: number) {
  const between = (from: Place, to: Place) => FULL.map((point, i) => lerp(from(point), to(SOURCE[i]), progress));
  const top = between(fullTop, sourceTop);
  const bottom = between(fullBottom(height), sourceBottom);
  return { top, bottom, topPath: curvePath(top), bottomPath: curvePath(bottom), width: 8 - progress };
}

export const HANDLE_MS = 620;

// 빠르게 출발해 부드럽게 멈춘다.
export const easeOut = (t: number) => 1 - (1 - t) ** 4;

// --- 위 핸들이 오른쪽 테두리를 타고 내려가 상세 화면의 손잡이(103:216)가 된다 ---

const BAR = { y: 814, from: 250, to: 190, width: 6 };

// 3차 곡선을 잘게 나눈 점들.
function sample([a, b, c, d]: Point[], steps = 24): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const at = (k: 0 | 1) =>
      (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t ** 2 * c[k] + t ** 3 * d[k];
    return [at(0), at(1)];
  });
}

// 지나가는 길: 위 핸들의 모서리 → 오른쪽 변 → 같은 모양의 아래 모서리 → y814의 가로선을 왼쪽으로.
function route(): Point[] {
  const corner = FULL.map(fullTop);
  const top = [0, 3, 6].flatMap((i) => sample(corner.slice(i, i + 4)).slice(i ? 1 : 0));
  const [, startY] = corner[0];
  // 위 모서리를 위아래로 뒤집고 순서를 거꾸로 하면 아래 모서리가 된다.
  const bottom = [...top].reverse().map(([x, y]): Point => [x, BAR.y + startY - y]);
  return [...top, ...bottom, [BAR.to, BAR.y]];
}

const ROUTE = route();
const LENGTHS = ROUTE.reduce<number[]>((sum, point, i) => {
  if (i) sum.push(sum[i - 1] + Math.hypot(point[0] - ROUTE[i - 1][0], point[1] - ROUTE[i - 1][1]));
  return sum;
}, [0]);

const TOTAL = LENGTHS[LENGTHS.length - 1];
const CORNER = LENGTHS[3 * 24]; // 시작할 때의 길이(위 핸들 그대로)
const BAR_LENGTH = BAR.from - BAR.to;

function pointAt(distance: number): Point {
  const next = Math.max(1, LENGTHS.findIndex((length) => length >= distance));
  const span = LENGTHS[next] - LENGTHS[next - 1];
  return lerp(ROUTE[next - 1], ROUTE[next], span ? (distance - LENGTHS[next - 1]) / span : 0);
}

const WINDOW_POINTS = 48;
const STRETCH = 0.1; // 가는 동안 꼬리가 조금 늦어 몸이 늘어난다

// progress 0은 Full의 위 핸들, 1은 상세 화면의 손잡이.
export function dropPose(progress: number) {
  const p = Math.min(1, Math.max(0, progress));
  const head = CORNER + (TOTAL - CORNER) * p;
  const tail = (TOTAL - BAR_LENGTH) * Math.max(0, p - STRETCH * Math.sin(Math.PI * p));
  const points = Array.from({ length: WINDOW_POINTS }, (_, i) => pointAt(tail + ((head - tail) * i) / (WINDOW_POINTS - 1)));
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`).join('');
  return { points, path: d, width: 8 + (BAR.width - 8) * p };
}

// --- 입력창 모션(피그마 "바이브톡" 페이지 135:1016 → 135:1102 → 135:1210) ---
// 입력을 시작하면: 화면의 핸들은 제자리에서 옅어져 사라지고, 입력창의 핸들이 따로 나타난다.
//   입력창의 핸들은 자리 가까이에서 선으로 나타나(1016) 휘어 감기며 자리 잡는다(1102).
//   위: 입력창 위의 선 → 오른쪽 위. 아래: 입력창 아래의 선 → 왼쪽 아래.
//   줄 수와 상관없이 같은 모서리다. 입력창이 위로 자라면 위의 핸들은 윗변을 따라 올라간다.
// 입력을 끝내면: 입력창의 핸들은 그 자리에서 옅어지고, 화면의 핸들이 가장자리의 선에서 모서리로 감겨 돌아온다.
// 선은 앞서가는 끝이 진하고 뒤가 옅다.

// 입력창 줄의 자리(440폭 단위). 입력창의 왼쪽 끝과 위 끝, 버튼의 가운데.
export type Row = { fieldLeft: number; fieldTop: number; buttonX: number; centerY: number };

export const INPUT_MOTION = { ms: 800, width: 4 };
const CAP = 23; // 입력창 끝 둥근 부분의 중심까지
const POINTS = 32;

// 전체 시간(0~1) 가운데 각 움직임의 구간
const TIME = { dissolve: [0, 0.2], appear: [0, 0.25], head: [0, 0.85], tail: [0.1, 1] };
const glide = cubicBezier(0.35, 0, 0.15, 1); // 부드럽게 출발해 길게 가라앉는다.

type Matrix = [number, number, number, number, number, number]; // x' = a·x + b·y + c, y' = d·x + e·y + f
const moved = ([a, b, c, d, e, f]: Matrix) => ([x, y]: Point): Point => [a * x + b * y + c, d * x + e * y + f];

// 3차 곡선 두 구간짜리 피그마 벡터. 점들은 앞의 끝에서 뒤의 끝으로.
const curveOf = (points: Point[]) => [...sample(points.slice(0, 4)), ...sample(points.slice(3)).slice(1)];

// 한 줄 입력창의 핸들(135:1297, 135:1186의 벡터). 바깥 끝에서 입력창을 따라가는 쪽 끝의 순서.
const SINGLE: Point[] = [
  [19.4695, 0], [14.6428, 1.5995], [10.5576, 4.516], [7.7508, 8.0422],
  [4.3827, 12.2738], [1.2625, 16.0244], [0, 30.9712],
];
// place는 벡터를 자리의 기준점에서 잰 좌표로 옮긴다. 기준점은 모서리에서 두 변으로 23씩 들어온 곳이다.
// 위는 입력창 줄의 오른쪽 위(한 줄에서는 버튼의 가운데), 아래는 왼쪽 아래(입력창 왼쪽 둥근 끝의 가운데).
//   line: 처음의 선(135:1016). 곡선의 안쪽 끝에서 입력창을 따라 잰 앞 끝과 뒤 끝의 거리
const SIDES = {
  top: { place: moved([0.084, -0.996, 26.861, 0.996, 0.084, -32.5]), line: [19, 92] },
  bottom: { place: moved([-0.084, 0.996, -24.861, -0.996, -0.084, 32.4]), line: [20, 93] },
};

const within = ([from, to]: number[], t: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// 점들을 길이에 따라 같은 간격의 count개로 다시 놓는다. from~to는 쓰는 길이의 범위.
function spaced(points: Point[], from: number, to: number, count = POINTS): Point[] {
  const lengths = points.reduce<number[]>((sum, point, i) => {
    if (i) sum.push(sum[i - 1] + Math.hypot(point[0] - points[i - 1][0], point[1] - points[i - 1][1]));
    return sum;
  }, [0]);
  return Array.from({ length: count }, (_, i) => {
    const at = from + ((to - from) * i) / (count - 1);
    const found = lengths.findIndex((length) => length >= at - 1e-9);
    const next = Math.max(1, found < 0 ? lengths.length - 1 : found);
    const span = lengths[next] - lengths[next - 1];
    return lerp(points[next - 1], points[next], span ? (at - lengths[next - 1]) / span : 0);
  });
}

export type Stroke = { points: Point[]; width: number; tail: number; opacity: number };

const lengthOf = (points: Point[]) =>
  points.reduce(
    (sum, point, i) => (i ? sum + Math.hypot(point[0] - points[i - 1][0], point[1] - points[i - 1][1]) : 0),
    0,
  );

// progress는 0(평소)에서 1(입력 중)까지의 시간. screen은 화면 핸들의 진하기.
// input의 점은 뒤쪽 끝에서 앞서가는 끝의 순서이고, tail은 뒤쪽 끝의 진하기다.
export function inputPose(side: 'top' | 'bottom', row: Row, progress: number): { screen: number; input: Stroke } {
  const { place, line } = SIDES[side];
  const field = row.fieldLeft + CAP;
  const [near, far] = side === 'top' ? [row.buttonX, field] : [field, row.buttonX];
  const y = side === 'top' ? row.fieldTop + CAP : row.centerY;
  // 자리의 곡선에서 시작해, 입력창을 따라 반대쪽으로 곧게 뻗는다.
  const curve = curveOf(SINGLE.map(place)).map(([dx, dy]): Point => [near + dx, y + dy]);
  const path: Point[] = [...curve, [far, curve[curve.length - 1][1]]];
  const bend = lengthOf(curve);

  const head = mix(bend + line[0], 0, glide(within(TIME.head, progress)));
  const settle = glide(within(TIME.tail, progress));
  const tail = mix(bend + line[1], bend, settle);

  return {
    screen: 1 - within(TIME.dissolve, progress),
    input: {
      points: spaced(path, head, tail).reverse(),
      width: INPUT_MOTION.width,
      tail: settle,
      opacity: within(TIME.appear, progress),
    },
  };
}

export const RETURN_MOTION = { ms: 600, width: 6 };
const RETURN = { dissolve: [0, 0.4], appear: [0, 0.25], head: [0, 0.85], tail: [0.1, 1] };
// 돌아올 때 처음의 선: 모서리 곡선이 끝나는 곳부터 가장자리를 따라 잰 앞 끝과 뒤 끝의 거리(135:1016).
// way는 그 가장자리가 뻗는 방향(1은 아래, -1은 위).
const EDGE = { top: { line: [39, 158], way: 1 }, bottom: { line: [101, 174], way: -1 } };

// 화면의 핸들이 돌아오는 모습. rest는 평소 핸들의 3차 곡선 점들(handlePose), width는 평소의 굵기.
export function returnPose(rest: Point[], side: 'top' | 'bottom', progress: number, width: number): Stroke {
  const { line, way } = EDGE[side];
  const corner = [0, 3, 6].flatMap((i) => sample(rest.slice(i, i + 4)).slice(i ? 1 : 0));
  const [x, y] = corner[corner.length - 1];
  const bend = lengthOf(corner);
  const settle = glide(within(RETURN.tail, progress));
  const head = mix(bend + line[0], 0, glide(within(RETURN.head, progress)));
  const tail = mix(bend + line[1], bend, settle);
  return {
    points: spaced([...corner, [x, y + way * line[1]]], head, tail, 64).reverse(),
    width: mix(RETURN_MOTION.width, width, settle),
    tail: settle,
    opacity: within(RETURN.appear, progress),
  };
}

// 입력을 끝낼 때 입력창의 핸들이 옅어지는 정도(1에서 0).
export const leavingOpacity = (progress: number) => 1 - within(RETURN.dissolve, progress);

export const linePath = (points: Point[]) =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`).join('');

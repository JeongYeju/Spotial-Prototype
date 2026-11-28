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

const path = (points: Point[]) => {
  const xy = ([x, y]: Point) => `${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`;
  const [start, ...curves] = points;
  return `M${xy(start)}C${curves.map(xy).join(' ')}`;
};

// progress 0은 Full, 1은 Source View. height는 화면 높이(440폭 단위).
export function handlePose(progress: number, height: number) {
  const between = (from: Place, to: Place) => FULL.map((point, i) => lerp(from(point), to(SOURCE[i]), progress));
  const top = between(fullTop, sourceTop);
  const bottom = between(fullBottom(height), sourceBottom);
  return { top, bottom, topPath: path(top), bottomPath: path(bottom), width: 8 - progress };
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

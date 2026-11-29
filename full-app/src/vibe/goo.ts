// 하단 버튼들의 배경을 한 개의 SVG 경로로 그린다. 가까운 두 도형 사이에는 물방울 목(metaball)을 잇는다.
// SVG 필터를 쓰지 않아 아이폰에서도 가볍다.
export type Shape = { L: number; R: number; P: number; M: number };

const r = 23; // 버튼 반지름(피그마 46)

// 하단 "선택지" 행의 폭(피그마 "Talk (인풋필드 너비 업데이트)" 161:98). 입력창 316, 간격 8, 버튼 46.
export const ROW = 370;

const n = (value: number) => Math.round(value * 100) / 100;

// 입력창이 있는 배치에서 줄을 extra만큼 넓힌다. 왼쪽 끝은 두고 입력창의 오른쪽 끝과 버튼들을 옮긴다.
// 가운데 로고 하나뿐일 때(solo)에는 가운데를 따라간다.
export function widened({ L, R, P, M }: Shape, solo: boolean, extra: number): Shape {
  if (solo) return { L: L + extra / 2, R: R + extra / 2, P: P + extra / 2, M: M + extra / 2 };
  return { L, R: R + extra, P: P + extra, M: M + extra };
}

// 피그마 폭(ROW)의 줄이 좌우 side(pt)까지 넓어지려면 더해야 하는 길이(440폭 단위). unit은 1단위의 pt.
export const extraWidth = (unit: number, side: number) => Math.max(0, 440 - (2 * side) / unit - ROW);

// 모든 조각을 같은 방향(시계)으로 그려야 겹친 곳이 구멍 나지 않는다.
function capsule(left: number, right: number) {
  const end = Math.max(right, left + 2 * r);
  return `M${n(left + r)} 0H${n(end - r)}A${r} ${r} 0 0 1 ${n(end - r)} ${2 * r}H${n(left + r)}A${r} ${r} 0 0 1 ${n(left + r)} 0Z`;
}

// 왼쪽 원(중심 a)과 오른쪽 원(중심 b)을 잇는 오목한 목. 틈이 snap 이상이면 끊긴다.
function neck(a: number, b: number, snap: number) {
  const d = b - a;
  const gap = d - 2 * r;
  if (d <= 1 || gap >= snap) return '';

  // 틈이 벌어질수록 목이 가늘어진다.
  const v = 0.55 - 0.45 * Math.max(0, gap / snap);
  const overlap = d < 2 * r ? Math.acos(d / (2 * r)) : 0;
  const near = overlap + (Math.PI / 2 - overlap) * v;
  const far = Math.PI - near;
  const point = (cx: number, angle: number) => [cx + r * Math.cos(angle), r + r * Math.sin(angle)] as const;
  const p1 = point(a, near);
  const p2 = point(a, -near);
  const p3 = point(b, far);
  const p4 = point(b, -far);
  const handle = r * Math.min(v * 2.4, Math.hypot(p1[0] - p3[0], p1[1] - p3[1]) / (2 * r)) * Math.min(1, d / r);
  const tangent = ([x, y]: readonly [number, number], angle: number) =>
    `${n(x + handle * Math.cos(angle))} ${n(y + handle * Math.sin(angle))}`;
  const xy = ([x, y]: readonly [number, number]) => `${n(x)} ${n(y)}`;
  const q = Math.PI / 2;

  return (
    `M${xy(p2)}C${tangent(p2, -near + q)} ${tangent(p4, -far - q)} ${xy(p4)}` +
    `L${xy(p3)}C${tangent(p3, far + q)} ${tangent(p1, near - q)} ${xy(p1)}Z`
  );
}

export function controlsPath({ L, R, P, M }: Shape, snap: number, link: number) {
  const inputEnd = Math.max(R, L + 2 * r) - r;
  // 오른쪽에 있는 원들을 왼쪽부터 잇는다. 입력창 속에 숨은 일시정지는 목을 만들지 않는다.
  const pauseOut = P > inputEnd + 0.5;
  const necks = pauseOut ? neck(inputEnd, P, snap) + neck(P, M, link) : neck(inputEnd, M, snap);
  return capsule(L, R) + capsule(P - r, P + r) + capsule(M - r, M + r) + necks;
}

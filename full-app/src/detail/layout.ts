// 두 열 배치. 좌표는 440폭 피그마 단위(1:2502).
import type { Size, WidgetType } from './types';

export const GRID_TOP = 217;
export const GRID_LEFT = 18;

export const TILE_SIZE: Record<WidgetType, Size> = {
  note: { w: 200, h: 200 },
  shadowing: { w: 200, h: 200 },
  map: { w: 200, h: 200 },
  video: { w: 200, h: 252 }, // Full의 영상은 Media card(72:1166)
  article: { w: 200, h: 252 },
  image: { w: 200, h: 282 },
};

export const summarySize = (rows: number): Size => ({ w: 188, h: rows * 54 + Math.max(0, rows - 1) * 5 });

type Radii = [number, number, number, number];
const R = 54;
const R_IN = 20; // 가운데에서 맞닿는 모서리 하나만 작게
const FIRST_ROW = 199.6; // 첫 줄의 정사각 타일 크기

export type Placed<T> = T & { x: number; y: number; column: number; radii: Radii };

// 항상 더 짧은 열에 놓는다. summary(구성 설명)는 간격 5, 안쪽으로 5 들어간다.
export function placeTiles<T extends { size: Size; summary?: boolean }>(items: T[]) {
  const bottoms = [GRID_TOP, GRID_TOP];
  const rows = [0, 0];
  const placed: Placed<T>[] = items.map((item) => {
    const column = bottoms[1] < bottoms[0] ? 1 : 0;
    const row = rows[column]++;
    const size = row === 0 && item.size.h === 200 ? { w: FIRST_ROW, h: FIRST_ROW } : item.size;
    const gap = row === 0 ? 0 : item.summary ? 5 : 4;
    const y = Math.ceil(bottoms[column] + gap - 0.01);
    bottoms[column] = y + size.h;
    // 오른쪽 열은 첫 줄이 x222, 그 아래는 x224.
    const columnX = column === 0 ? GRID_LEFT : row === 0 ? 222 : 224;
    const radii: Radii = [R, R, R, R];
    if (column === 0 && row === 0) radii[2] = R_IN;
    if (column === 1 && row === 0) radii[3] = R_IN;
    if (column === 0 && row === 1) radii[1] = R_IN;
    return { ...item, size, x: columnX + (item.summary ? 5 : 0), y, column, radii };
  });
  return { placed, bottom: Math.max(...bottoms) };
}

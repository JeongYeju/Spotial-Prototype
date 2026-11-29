// 두 열 배치. 좌표는 440폭 피그마 단위(1:2502).
import { firstAction, summaryCounts } from './compose';
import type { Chunk, Size, Spotlight, WidgetType } from './types';

export const GRID_TOP = 217;
export const GRID_LEFT = 18;

// 타일의 높이. 첫 값이 피그마의 기본 높이이고, 나머지는 두 열이 가지런해지지 않게 바꿔 쓰는 높이다(30:13).
export const TILE_HEIGHTS: Record<WidgetType, number[]> = {
  video: [275, 252], // 그림이 큰 카드
  image: [282, 252],
  shadowing: [200, 212],
  map: [200, 176],
  note: [200, 176],
  article: [252, 228],
  memo: [212, 240],
  circle: [164],
};
export const TILE_WIDTH = 200;

// 문장이 없는 목록은 조금 낮게 둘 수 있다.
export const LIST_HEIGHTS = [200, 184];

export const summarySize = (rows: number): Size => ({ w: 188, h: rows * 54 + Math.max(0, rows - 1) * 5 });

type Radii = [number, number, number, number];
const R = 54;
const R_IN = 20; // 오른쪽 첫 타일의 왼쪽 아래만 작게(28:390)

export type Placed<T> = T & { x: number; y: number; column: number; radii: Radii };

type Item = { size: Size; heights?: number[]; summary?: boolean };

// 항상 더 짧은 열에 놓는다. 높이를 고를 수 있으면 다른 열의 경계에서 가장 먼 것을 골라 좌우를 엇갈리게 한다.
// 첫 줄은 왼쪽을 높게, 오른쪽을 낮게 시작한다. summary(구성 설명)는 간격 5, 안쪽으로 5 들어간다.
export function placeTiles<T extends Item>(items: T[]) {
  const bottoms = [GRID_TOP, GRID_TOP];
  const edges: number[][] = [[], []];
  const placed: Placed<T>[] = items.map((item) => {
    const column = bottoms[1] < bottoms[0] ? 1 : 0;
    const first = edges[column].length === 0;
    const gap = first ? 0 : item.summary ? 5 : 4;
    const y = Math.ceil(bottoms[column] + gap - 0.01);
    const choices = item.heights ?? [item.size.h];
    const clear = (h: number) => Math.min(Infinity, ...edges[1 - column].map((edge) => Math.abs(y + h - edge)));
    const h = first
      ? (column === 0 ? Math.max(...choices) : Math.min(...choices))
      : choices.reduce((best, next) => (clear(next) > clear(best) ? next : best));
    bottoms[column] = y + h;
    edges[column].push(y + h);
    // 오른쪽 열은 첫 줄이 x222, 그 아래는 x224.
    const columnX = column === 0 ? GRID_LEFT : first ? 222 : 224;
    const radii: Radii = [R, R, R, R];
    if (column === 1 && first) radii[3] = R_IN;
    return { ...item, size: { ...item.size, h }, x: columnX + (item.summary ? 5 : 0), y, column, radii };
  });
  return { placed, bottom: Math.max(...bottoms) };
}

// 한 화면에 놓을 타일과 구성 설명
export function gridItems(card: Spotlight, chunks: Chunk[]) {
  const counts = summaryCounts(card);
  const action = firstAction(card);
  const tile = (chunk: Chunk) => {
    const list = chunk.type === 'shadowing' && !chunk.pages?.some((page) => page.kind === 'quote');
    const heights = list ? LIST_HEIGHTS : TILE_HEIGHTS[chunk.type];
    return { size: { w: TILE_WIDTH, h: heights[0] }, heights, chunk, summary: false };
  };
  // 대화로 맨 위에 올린 타일(lead)이 앞선다. 구성 설명은 마지막 타일 앞에 놓아, 두 열이 어긋난 채 끝난다.
  const tiles = [...chunks.filter((chunk) => chunk.lead), ...chunks.filter((chunk) => !chunk.lead)].map(tile);
  const items: { size: Size; heights?: number[]; chunk: Chunk | null; summary: boolean }[] = [...tiles];
  const rows = counts.length + (action ? 1 : 0);
  if (rows) {
    const at = tiles.length > 3 ? tiles.length - 1 : tiles.length;
    items.splice(at, 0, { size: summarySize(rows), chunk: null, summary: true });
  }
  return { counts, action, ...placeTiles(items) };
}

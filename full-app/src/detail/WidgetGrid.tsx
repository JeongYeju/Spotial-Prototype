import { type ComponentType, type CSSProperties } from 'react';
import { summaryCounts } from './compose';
import { GRID_LEFT, GRID_TOP, placeTiles, summarySize, TILE_SIZE } from './layout';
import type { Chunk, Size, Spotlight, WidgetProps, WidgetType } from './types';
import { ArticleWidget } from './widgets/ArticleWidget';
import { ImageWidget } from './widgets/ImageWidget';
import { MapWidget } from './widgets/MapWidget';
import { NoteWidget } from './widgets/NoteWidget';
import { ShadowingWidget } from './widgets/ShadowingWidget';
import { Tile } from './Tile';
import { SummaryPills } from './widgets/SummaryPills';
import { VideoWidget } from './widgets/VideoWidget';

const WIDGETS: Record<WidgetType, ComponentType<WidgetProps>> = {
  note: NoteWidget,
  map: MapWidget,
  article: ArticleWidget,
  video: VideoWidget,
  shadowing: ShadowingWidget,
  image: ImageWidget,
};

const STAGGER_MS = 80;

export const unit = (value: number) => `calc(${value} * var(--u))`;

export function gridItems(card: Spotlight, chunks: Chunk[]) {
  const counts = summaryCounts(card);
  const tile = (chunk: Chunk) => ({ size: TILE_SIZE[chunk.type], chunk, summary: false });
  // 구성 설명은 이미지보다 먼저 놓아, 첫 화면이 Figma(1:2502)의 배치가 되게 한다.
  // 대화로 맨 위에 올린 타일(lead)은 그보다 앞선다.
  const rest = chunks.filter((chunk) => !chunk.lead);
  const items: { size: Size; chunk: Chunk | null; summary: boolean }[] = [
    ...chunks.filter((chunk) => chunk.lead).map(tile),
    ...rest.filter((chunk) => chunk.type !== 'image').map(tile),
    ...(counts.length ? [{ size: summarySize(counts.length), chunk: null, summary: true }] : []),
    ...rest.filter((chunk) => chunk.type === 'image').map(tile),
  ];
  return { counts, ...placeTiles(items) };
}

type Props = {
  card: Spotlight;
  chunks: Chunk[];
  // 없으면 보기만 하는 그리드(상세 화면 아래의 엿보기).
  onSelect?: (chunk: Chunk) => void;
  onScreenshots?: () => void;
};

export function WidgetGrid({ card, chunks, onSelect, onScreenshots }: Props) {
  const { counts, placed } = gridItems(card, chunks);
  // 위에서 아래 순서로 차례로 나타난다.
  const order = [...placed].sort((a, b) => a.y - b.y || a.column - b.column);

  return placed.map((item) => {
    const position = {
      left: unit(item.x),
      top: unit(item.y),
      width: unit(item.size.w),
      height: unit(item.size.h),
      '--delay': `${order.indexOf(item) * STAGGER_MS}ms`,
      // 공통 필드를 타일 좌표만큼 밀어, 타일 경계에서 색이 이어지게 한다.
      '--x': unit(GRID_LEFT - item.x),
      '--y': unit(GRID_TOP - item.y),
    } as CSSProperties;
    const { chunk } = item;
    if (!chunk) {
      return (
        <div
          key="summary"
          className="sf-cell sf-cell-summary"
          style={position}
          data-dim={chunks.some((it) => it.dim) || undefined}
        >
          <SummaryPills rows={counts} onScreenshots={onScreenshots} />
        </div>
      );
    }
    return (
      <Tile
        key={chunk.id}
        item={{ ...item, chunk }}
        card={card}
        style={position}
        widget={WIDGETS[chunk.type]}
        onSelect={onSelect}
      />
    );
  });
}

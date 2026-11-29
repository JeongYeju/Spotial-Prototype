import { type ComponentType, type CSSProperties } from 'react';
import { GRID_LEFT, GRID_TOP, gridItems } from './layout';
import type { Chunk, Spotlight, WidgetProps, WidgetType } from './types';
import { ArticleWidget } from './widgets/ArticleWidget';
import { CircleWidget } from './widgets/CircleWidget';
import { ImageWidget } from './widgets/ImageWidget';
import { MapWidget } from './widgets/MapWidget';
import { MemoWidget } from './widgets/MemoWidget';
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
  memo: MemoWidget,
  circle: CircleWidget,
};

export { gridItems };

const STAGGER_MS = 80;

export const unit = (value: number) => `calc(${value} * var(--u))`;

type Props = {
  card: Spotlight;
  chunks: Chunk[];
  // 없으면 보기만 하는 그리드(상세 화면 아래의 엿보기).
  onSelect?: (chunk: Chunk) => void;
  onScreenshots?: () => void;
};

export function WidgetGrid({ card, chunks, onSelect, onScreenshots }: Props) {
  const { counts, action, placed } = gridItems(card, chunks);
  const open = (saveId: string) =>
    onSelect?.({ id: `${card.id}:action`, type: 'article', saveIds: [saveId], faceId: saveId });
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
          <SummaryPills
            rows={counts}
            action={action}
            onAction={onSelect && open}
            onScreenshots={onScreenshots}
          />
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

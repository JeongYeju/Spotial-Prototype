import mapArt from '../assets/map.png';
import { mapTitle } from '../saves';
import type { WidgetProps } from '../types';
import { Chip } from './parts';

export function MapWidget({ save }: WidgetProps) {
  return (
    <div className="sf-widget sf-gradient sf-map">
      {/* 모든 지도 위젯이 함께 쓰는 지도 그림(1:2860). 장소별 지도가 아니다. */}
      <img className="sf-map-art" src={mapArt} alt="" draggable={false} />
      <Chip label="Map" />
      <div className="sf-copy">
        <p className="sf-title">{mapTitle(save)}</p>
      </div>
    </div>
  );
}

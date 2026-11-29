import mapArt from '../assets/map.png';
import { placeOf } from '../compose';
import type { WidgetProps } from '../types';
import { Chip } from './parts';

export function MapWidget({ save }: WidgetProps) {
  const place = placeOf(save);
  const name = place?.name ?? save.title;
  return (
    <div className="sf-widget sf-gradient sf-map">
      {/* 모든 지도 위젯이 함께 쓰는 지도 그림(1:2860). 장소별 지도가 아니다. */}
      <img className="sf-map-art" src={mapArt} alt="" draggable={false} />
      <Chip label="Map" />
      <div className="sf-copy">
        <p className="sf-title">{place?.area && place.area !== name ? `${name}, ${place.area}` : name}</p>
      </div>
    </div>
  );
}

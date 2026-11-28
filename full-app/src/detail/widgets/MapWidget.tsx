import { placeOf } from '../compose';
import { Photo } from '../Photo';
import type { WidgetProps } from '../types';
import { Chip, StackDots } from './parts';

export function MapWidget({ save, saves }: WidgetProps) {
  const place = placeOf(save);
  const name = place?.name ?? save.title;
  return (
    <div className="sf-widget sf-gradient sf-map">
      <Photo path={save.image} className="sf-texture" />
      <Chip label="Map" />
      <StackDots count={saves.length} active={saves.indexOf(save)} />
      <div className="sf-copy">
        <p className="sf-title">{place?.area && place.area !== name ? `${name}, ${place.area}` : name}</p>
      </div>
    </div>
  );
}

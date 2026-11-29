import { Photo } from '../Photo';
import { mediaNote } from '../saves';
import { Squircle } from '../SmoothBox';
import type { WidgetProps } from '../types';
import { MediaCard } from './MediaCard';
import { Chip } from './parts';

// 사진은 그림이 큰 카드(30:13 "Photos"), 스크린샷은 안쪽 카드에 담아 아래만 흐리는 모양(Figma 1:2880).
export function ImageWidget({ save }: WidgetProps) {
  if (save.kind === 'photo') return <MediaCard save={save} chip="Photos" note={mediaNote(save)} />;
  return (
    <div className="sf-widget sf-image">
      <Squircle size={{ w: 188, h: 269 }} radii={[50, 50, 50, 50]} smoothing={0.7} className="sf-image-card">
        <Photo path={save.image} className="sf-image-sharp" label={`Your saved shot · ${save.sourceApp}`} />
        {save.image && <Photo path={save.image} className="sf-image-soft" />}
      </Squircle>
      <Chip label={save.sourceApp} tone="glass" />
    </div>
  );
}

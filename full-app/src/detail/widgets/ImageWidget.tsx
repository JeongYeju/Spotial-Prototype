import { Photo } from '../Photo';
import { Squircle } from '../SmoothBox';
import type { WidgetProps } from '../types';
import { StackDots } from './parts';

// 이미지 청크(Figma 1:2880). 안쪽 카드에 담고 아래쪽만 점점 흐려지게 한다.
export function ImageWidget({ save, saves }: WidgetProps) {
  return (
    <div className="sf-widget sf-image">
      <Squircle size={{ w: 188, h: 269 }} radii={[50, 50, 50, 50]} smoothing={0.7} className="sf-image-card">
        <Photo path={save.image} className="sf-image-sharp" label={`Your saved shot · ${save.sourceApp}`} />
        {save.image && <Photo path={save.image} className="sf-image-soft" />}
      </Squircle>
      <StackDots count={saves.length} active={saves.indexOf(save)} />
    </div>
  );
}

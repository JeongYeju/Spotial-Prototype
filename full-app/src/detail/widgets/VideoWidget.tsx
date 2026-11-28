import playIcon from '../assets/play.svg';
import { Photo } from '../Photo';
import type { WidgetProps } from '../types';
import { Chip, StackDots } from './parts';

// 영상 카드(Figma 72:1166). 재생 시간은 데이터에 없어 출처 앱만 적는다.
export function VideoWidget({ save, saves }: WidgetProps) {
  return (
    <div className="sf-widget sf-video">
      <div className="sf-video-image">
        <Photo path={save.image} className="sf-video-soft" />
        <Photo path={save.image} className="sf-video-sharp" />
      </div>
      <Chip label="Videos" tone="glass" />
      <span className="sf-video-shade" />
      <StackDots count={saves.length} active={saves.indexOf(save)} />
      <div className="sf-video-copy">
        <p className="sf-title">{save.title}</p>
        <p className="sf-meta">{save.sourceApp}</p>
      </div>
      <img className="sf-play" src={playIcon} alt="" />
    </div>
  );
}

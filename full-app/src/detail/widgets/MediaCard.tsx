import playIcon from '../assets/play.svg';
import { Photo } from '../Photo';
import type { Save } from '../types';
import { Chip } from './parts';

type Props = { save: Save; chip: string; note: string; play?: boolean };

// 그림이 큰 카드(Figma 72:1166, 30:13): 위는 선명하고 아래로 흐려지는 그림 위에 제목과 작은 글.
export function MediaCard({ save, chip, note, play = false }: Props) {
  return (
    <div className="sf-widget sf-video" data-play={play || undefined}>
      <div className="sf-video-image">
        <Photo path={save.image} className="sf-video-soft" />
        <Photo path={save.image} className="sf-video-sharp" />
      </div>
      <Chip label={chip} tone="glass" />
      <span className="sf-video-shade" />
      <div className="sf-video-copy">
        <p className="sf-title">{save.title}</p>
        <p className="sf-meta">{note}</p>
      </div>
      {play && <img className="sf-play" src={playIcon} alt="" />}
    </div>
  );
}

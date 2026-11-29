import { mediaNote } from '../saves';
import type { WidgetProps } from '../types';
import { MediaCard } from './MediaCard';

// 영상과 게시물. 재생 시간은 데이터에 없어 적지 않는다. 칩은 저장한 앱이다.
export function VideoWidget({ save }: WidgetProps) {
  return <MediaCard save={save} chip={save.sourceApp} note={mediaNote(save)} play={save.kind === 'video'} />;
}

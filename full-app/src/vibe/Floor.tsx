import { useMemo } from 'react';
import { glowImage } from '../detail/glowShape';

// 칩만 남을 때 아래에서 번지는 흰 빛(피그마 46:967). Spotlight 바닥의 빛과 같은 형태다.
export function Floor({ shown }: { shown: boolean }) {
  const image = useMemo(() => glowImage('#ffffff'), []);
  return <div className="vt-floor" data-shown={shown || undefined} style={{ backgroundImage: `url(${image})` }} aria-hidden="true" />;
}

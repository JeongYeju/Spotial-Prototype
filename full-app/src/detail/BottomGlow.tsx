import { useMemo, type CSSProperties } from 'react';
import { glowImage } from './glowShape';
import { COLORS } from './theme';

// 바닥의 흰 빛. 배경 전용이라 위젯 아래에 놓고, 아주 천천히 조금씩 움직인다.
export function BottomGlow() {
  const { image, tail } = useMemo(() => glowImage(COLORS.glow), []);
  const style = { backgroundImage: `url(${image})`, '--glow-tail': `url(${tail})` } as CSSProperties;
  return <div className="sf-glow" style={style} aria-hidden="true" />;
}

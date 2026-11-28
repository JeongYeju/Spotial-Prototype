import { useId, type CSSProperties, type ReactNode } from 'react';
import { squirclePath } from './squircle';
import type { Size } from './types';

type Props = {
  size: Size; // 440폭 피그마 단위
  radii: [number, number, number, number];
  smoothing?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

// 피그마의 코너 스무딩대로 잘라 낸 상자.
export function Squircle({ size, radii, smoothing = 0.6, className, style, children }: Props) {
  const id = `sq${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <div className={className} style={{ ...style, clipPath: `url(#${id})` }}>
      <svg width="0" height="0" aria-hidden="true">
        <clipPath id={id} clipPathUnits="objectBoundingBox">
          <path d={squirclePath(size.w, size.h, radii, smoothing)} transform={`scale(${1 / size.w} ${1 / size.h})`} />
        </clipPath>
      </svg>
      {children}
    </div>
  );
}

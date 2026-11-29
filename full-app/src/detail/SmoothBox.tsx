import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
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
// SVG의 clipPath를 url()로 가리키면 아이폰 Safari가 스크롤 중에 타일을 통째로 지우는 일이 있어,
// 실제 크기를 재서 CSS의 path()로 자른다.
export function Squircle({ size, radii, smoothing = 0.6, className, style, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [clip, setClip] = useState<string>();
  const [tl, tr, br, bl] = radii;

  useLayoutEffect(() => {
    const element = box.current!;
    // offsetWidth는 확대나 이동의 영향을 받지 않는다.
    const measure = () => {
      const { offsetWidth: width, offsetHeight: height } = element;
      if (!width || !height) return;
      const unit = width / size.w;
      const corners: Props['radii'] = [tl * unit, tr * unit, br * unit, bl * unit];
      setClip(`path('${squirclePath(width, height, corners, smoothing)}')`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [size.w, tl, tr, br, bl, smoothing]);

  return (
    <div ref={box} className={className} style={{ ...style, clipPath: clip }}>
      {children}
    </div>
  );
}

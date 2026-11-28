import { useEffect, useLayoutEffect, useRef } from 'react';
import { cubicBezier } from './ease';
import { dropPose, easeOut, HANDLE_MS, handlePose } from './handles';
import { HERO_BEZIER, HERO_CLOSE_MS, HERO_OPEN_MS } from './heroTransition';
import { themeVars } from './theme';

// full: 기기 모서리, source: 카드 모서리, images: 위 핸들이 손잡이로, hidden: 없음
export type HandlesMode = 'full' | 'source' | 'images' | 'hidden';

type Props = { mode: HandlesMode; theme: string; onBack: () => void; onExitFull?: () => void };

const heroEase = cubicBezier(...HERO_BEZIER);

// value를 to까지 옮기며 매 프레임 draw한다. 도중에 방향이 바뀌면 지금 자리에서 다시 출발한다.
function useProgress(to: number, draw: () => void, timing: (to: number) => { ms: number; ease: (t: number) => number }) {
  const value = useRef(to);

  useEffect(() => {
    const from = value.current;
    if (from === to) return;
    const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { ms, ease } = timing(to);
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = instant ? 1 : Math.min(1, (now - start) / ms);
      value.current = t === 1 ? to : from + (to - from) * ease(t);
      draw();
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to]);

  return value;
}

// 화면들이 함께 쓰는 핸들 한 쌍.
export function Handles({ mode, theme, onBack, onExitFull }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const top = useRef<SVGPathElement>(null);
  const bottom = useRef<SVGPathElement>(null);

  const draw = () => {
    const element = box.current;
    if (!element?.clientWidth) return;
    const height = element.clientHeight / (element.clientWidth / 440);
    const pose = handlePose(toSource.current, height);
    const drop = toImages.current;
    svg.current?.setAttribute('viewBox', `0 0 440 ${height}`);
    top.current?.setAttribute('d', drop > 0 ? dropPose(drop).path : pose.topPath);
    top.current?.setAttribute('stroke-width', String(drop > 0 ? dropPose(drop).width : pose.width));
    bottom.current?.setAttribute('d', pose.bottomPath);
    bottom.current?.setAttribute('stroke-width', String(pose.width));
    // 아래 핸들은 손잡이로 바뀌는 동안 먼저 사라진다.
    bottom.current?.setAttribute('opacity', String(Math.max(0, 1 - drop * 3)));
  };

  const toSource = useProgress(mode === 'source' ? 1 : 0, draw, () => ({ ms: HANDLE_MS, ease: easeOut }));
  // 화면(heroTransition)과 같은 시간, 같은 곡선으로 함께 움직인다.
  const toImages = useProgress(mode === 'images' ? 1 : 0, draw, (to) => ({
    ms: to ? HERO_OPEN_MS : HERO_CLOSE_MS,
    ease: heroEase,
  }));

  useLayoutEffect(() => {
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="sf-handles" data-hidden={mode === 'hidden' || undefined} style={themeVars(theme)}>
      <svg ref={svg} preserveAspectRatio="none" aria-hidden="true">
        <path ref={top} />
        <path ref={bottom} />
      </svg>
      {/* Source View에서는 핸들이 뒤로 가기 버튼이며, Full에서는 안쪽으로 당기거나 탭하면 Summary로 복귀한다. */}
      {mode === 'source' && (
        <>
          <button type="button" className="sf-back sf-back-top" aria-label="Back" onClick={onBack} />
          <button type="button" className="sf-back sf-back-bottom" aria-label="Back" onClick={onBack} />
        </>
      )}
      {mode === 'full' && onExitFull && (
        <>
          <button
            type="button"
            className="sf-back sf-back-top"
            aria-label="Collapse to Summary"
            onPointerDown={(e) => {
              const startX = e.clientX;
              const startY = e.clientY;
              const onMove = (me: PointerEvent) => {
                // 우상단 핸들을 안쪽(좌하단)으로 당기면 Summary로 복귀
                if (startX - me.clientX > 22 || me.clientY - startY > 22) {
                  cleanup();
                  onExitFull();
                }
              };
              const cleanup = () => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', cleanup);
              };
              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', cleanup);
            }}
            onClick={onExitFull}
          />
          <button
            type="button"
            className="sf-back sf-back-bottom"
            aria-label="Collapse to Summary"
            onPointerDown={(e) => {
              const startX = e.clientX;
              const startY = e.clientY;
              const onMove = (me: PointerEvent) => {
                // 좌하단 핸들을 안쪽(우상단)으로 당기면 Summary로 복귀
                if (me.clientX - startX > 22 || startY - me.clientY > 22) {
                  cleanup();
                  onExitFull();
                }
              };
              const cleanup = () => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', cleanup);
              };
              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', cleanup);
            }}
            onClick={onExitFull}
          />
        </>
      )}
    </div>
  );
}

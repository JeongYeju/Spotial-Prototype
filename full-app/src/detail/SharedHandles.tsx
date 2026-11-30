import { useEffect, useLayoutEffect, useRef } from 'react';
import { KEYBOARD_EVENT } from '../keyboard';
import { cubicBezier } from './ease';
import {
  dropPose,
  easeOut,
  HANDLE_MS,
  handlePose,
  INPUT_MOTION,
  inputPose,
  leavingOpacity,
  linePath,
  RETURN_MOTION,
  returnPose,
  type Row,
  type Stroke,
} from './handles';
import { HERO_BEZIER, HERO_CLOSE_MS, HERO_OPEN_MS } from './heroTransition';
import { themeVars } from './theme';

// full: 기기 모서리, source: 카드 모서리, original: 다시 기기 모서리(원본 화면), images: 위 핸들이 손잡이로, hidden: 없음
export type HandlesMode = 'full' | 'source' | 'original' | 'images' | 'hidden';

// typing: 하단 입력창에 입력하는 동안. 화면의 핸들은 사라지고 입력창의 핸들이 나타난다.
// lines: 입력창의 줄 수. 바뀌면 입력창의 높이가 따라 바뀐다.
type Props = {
  feedPair?: boolean;
  landed?: boolean;
  mode: HandlesMode;
  theme: string;
  typing?: boolean;
  lines?: number;
  onBack: () => void;
  onExitFull?: () => void;
  onGrab?: () => Grab | null; // 핸들을 끌기 시작할 때. 손가락을 따라 카드로 모이는 것을 받는다.
  adopt?: number; // 끌다가 놓아 Full에 남으면, Feed가 가져간 핸들을 다시 받는다.
};

// seek: 끌린 만큼(0..1). release: 놓았을 때 카드로 갈지(true) Full에 남을지.
export type Grab = { seek: (progress: number) => void; release: (done: boolean) => void };

const DRAG = {
  start: 6, // 이만큼(px) 안쪽으로 끌면 잡은 것으로 본다. 그보다 적게 움직이고 떼면 누름이다.
  full: 220, // 손가락이 이만큼 가면 카드까지(440폭 단위)
  commit: 0.3, // 놓을 때의 진행이 이 이상이면 카드로 간다. 빠르게 튕기면 그 속도만큼 앞을 본다.
  flick: 160, // ms
};

const FOLLOW_MS = 700; // 입력창이 키보드를 따라 움직이는 동안 핸들도 따라 그린다.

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

// 하단 입력창 줄의 지금 자리를 핸들 좌표(440폭 단위)로 잰다.
function inputRow(frame: HTMLElement): Row | null {
  const field = document.querySelector('.sf-bar .sf-field')?.getBoundingClientRect();
  const button = document.querySelector('.sf-bar .sf-input button')?.getBoundingClientRect();
  if (!field || !button) return null;
  const box = frame.getBoundingClientRect();
  const unit = frame.clientWidth / 440;
  // 입력창이 길어져도 버튼은 바닥 줄에 남으므로, 세로 가운데는 버튼으로 잰다.
  return {
    fieldLeft: (field.left - box.left) / unit,
    fieldTop: (field.top - box.top) / unit,
    buttonX: (button.left + button.width / 2 - box.left) / unit,
    centerY: (button.top + button.height / 2 - box.top) / unit,
  };
}

// 화면들이 함께 쓰는 핸들 한 쌍.
export function Handles({
  mode, theme, typing = false, lines = 1, onBack, onExitFull, onGrab, adopt, feedPair, landed,
}: Props) {
  // 화면 전환의 매 프레임에 그리는 함수는 예전 렌더의 것일 수 있어, 지금 값은 ref로 읽는다.
  const active = typing && (mode === 'full' || mode === 'source');
  const activeRef = useRef(active);
  activeRef.current = active;
  const held = useRef(0); // 입력을 끝낸 순간까지 진행한 만큼
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const typedOn = useRef(mode); // 입력하던 화면
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const top = useRef<SVGPathElement>(null);
  const bottom = useRef<SVGPathElement>(null);
  const inputTop = useRef<SVGPathElement>(null);
  const inputBottom = useRef<SVGPathElement>(null);
  const fades = useRef<(SVGLinearGradientElement | null)[]>([]);

  const draw = () => {
    const element = box.current;
    if (!element?.clientWidth) return;
    if (feedPair && (!top.current || top.current.ownerSVGElement !== svg.current)) return;
    const height = element.clientHeight / (element.clientWidth / 440);
    const pose = handlePose(toSource.current, height);
    const drop = toImages.current;
    svg.current?.setAttribute('viewBox', `0 0 440 ${height}`);
    const typed = toInput.current;
    if (activeRef.current) {
      held.current = typed;
      typedOn.current = modeRef.current;
    }
    const left = held.current ? 1 - typed / held.current : 1; // 입력을 끝낸 뒤 지난 만큼
    // 입력을 끝내면서 다른 화면으로 가면, 화면의 핸들은 그 화면의 모서리를 따라 감기는 모션만 한다.
    const moved = !activeRef.current && modeRef.current !== typedOn.current;
    const row = typed > 0 ? inputRow(element) : null;
    const paint = (path: SVGPathElement | null, d: string, width: number, opacity = 1) => {
      path?.setAttribute('d', d);
      path?.setAttribute('stroke-width', String(width));
      path?.setAttribute('opacity', String(opacity));
      path?.removeAttribute('stroke');
    };
    // 뒤쪽이 옅은 꼬리. 뒤끝에서 앞끝으로 진하기를 건다.
    const trail = (path: SVGPathElement | null, fade: SVGLinearGradientElement | null, stroke: Stroke) => {
      paint(path, linePath(stroke.points), stroke.width, stroke.opacity);
      const [tail, head] = [stroke.points[0], stroke.points.at(-1)!];
      fade?.setAttribute('x1', String(tail[0]));
      fade?.setAttribute('y1', String(tail[1]));
      fade?.setAttribute('x2', String(head[0]));
      fade?.setAttribute('y2', String(head[1]));
      fade?.firstElementChild?.setAttribute('stop-opacity', String(stroke.tail));
      path?.setAttribute('stroke', `url(#${fade?.id})`);
    };
    if (row && !moved) {
      const sides = [
        ['top', top, inputTop, pose.topPath],
        ['bottom', bottom, inputBottom, pose.bottomPath],
      ] as const;
      sides.forEach(([side, screen, input, restPath], i) => {
        if (activeRef.current) {
          // 화면의 핸들은 제자리에서 옅어지고, 입력창의 핸들이 따로 나타난다.
          const next = inputPose(side, row, typed);
          paint(screen.current, restPath, pose.width, next.screen);
          trail(input.current, fades.current[i], next.input);
        } else {
          // 입력창의 핸들은 그 자리에서 옅어지고, 화면의 핸들이 선에서 모서리로 돌아온다.
          const last = inputPose(side, row, held.current).input;
          trail(input.current, fades.current[i], { ...last, opacity: last.opacity * leavingOpacity(left) });
          trail(screen.current, fades.current[i + 2], returnPose(pose[side], side, left, pose.width));
        }
      });
    } else {
      // 입력창에서 곧바로 온 경우에는 옅은 데서 차오르고, 입력창의 핸들은 따라 옅어진다.
      const shown = row ? 1 - leavingOpacity(left) : 1;
      paint(
        top.current,
        drop > 0 ? dropPose(drop).path : pose.topPath,
        drop > 0 ? dropPose(drop).width : pose.width,
        shown,
      );
      // 아래 핸들은 손잡이로 바뀌는 동안 먼저 사라진다.
      paint(bottom.current, pose.bottomPath, pose.width, shown * Math.max(0, 1 - drop * 3));
      [inputTop, inputBottom].forEach((input, i) => {
        if (!row) return paint(input.current, '', 0, 0);
        const side = i ? 'bottom' : 'top';
        const last = inputPose(side, row, held.current).input;
        trail(input.current, fades.current[i], { ...last, opacity: last.opacity * leavingOpacity(left) });
      });
    }
  };

  const toSource = useProgress(mode === 'source' ? 1 : 0, draw, () => ({ ms: HANDLE_MS, ease: easeOut }));
  // 화면(heroTransition)과 같은 시간, 같은 곡선으로 함께 움직인다.
  const toImages = useProgress(mode === 'images' ? 1 : 0, draw, (to) => ({
    ms: to ? HERO_OPEN_MS : HERO_CLOSE_MS,
    ease: heroEase,
  }));

  // 시간은 고르게 흐르고, 구간마다의 속도는 handles.ts가 정한다. 시작할 때와 끝낼 때의 길이가 다르다.
  const toInput = useProgress(active ? 1 : 0, draw, (to) => ({
    ms: to ? INPUT_MOTION.ms : RETURN_MOTION.ms,
    ease: (t) => t,
  }));

  useLayoutEffect(() => {
    if (!feedPair || !landed || !svg.current) return;
    const host = window.parent as Window & { takeFeedHandles: () => SVGPathElement[] | undefined };
    const paths = host.takeFeedHandles();
    if (!paths) return;
    [top.current, bottom.current] = paths;
    svg.current.insertBefore(paths[0], inputTop.current);
    svg.current.insertBefore(paths[1], inputTop.current);
    draw();
  }, [feedPair, landed, adopt]);

  // Full의 핸들을 화면 안쪽으로 끌면 타일들이 손가락을 따라 카드로 모인다. 누르면 바로 카드로 간다.
  const pull = (inward: [number, number]) => (event: React.PointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    event.preventDefault();
    const { clientX, clientY, pointerId } = event;
    const full = DRAG.full * ((box.current?.clientWidth ?? 440) / 440);
    let grab: Grab | null = null;
    let progress = 0;
    let speed = 0; // 진행/ms
    let last = performance.now();
    let moved = false;
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return;
      const dx = move.clientX - clientX;
      const dy = move.clientY - clientY;
      const along = (dx * inward[0] + dy * inward[1]) / Math.SQRT2;
      if (Math.hypot(dx, dy) > DRAG.start) moved = true;
      if (!grab && along > DRAG.start) grab = onGrab?.() ?? null;
      if (!grab) return;
      const next = Math.min(1, Math.max(0, (along - DRAG.start) / full));
      const now = performance.now();
      speed = (next - progress) / Math.max(8, now - last);
      last = now;
      progress = next;
      grab.seek(progress);
    };
    const end = (up: PointerEvent) => {
      if (up.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      const cancelled = up.type === 'pointercancel';
      if (grab) {
        const fresh = performance.now() - last < 80 ? speed : 0;
        grab.release(!cancelled && progress + fresh * DRAG.flick >= DRAG.commit);
      } else if (!cancelled && !moved) onExitFull?.();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  // 입력창은 CSS로 움직이므로, 입력을 시작하고 끝낼 때와 키보드가 바뀔 때 잠시 따라 그린다.
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      const until = performance.now() + FOLLOW_MS;
      const step = (now: number) => {
        draw();
        if (now < until) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    follow();
    window.addEventListener(KEYBOARD_EVENT, follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(KEYBOARD_EVENT, follow);
    };
  }, [typing, mode, lines]);

  useLayoutEffect(() => {
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="sf-handles" data-hidden={mode === 'hidden' || undefined} style={themeVars(theme)}>
      <svg ref={svg} preserveAspectRatio="none" aria-hidden="true">
        {['input-top', 'input-bottom', 'screen-top', 'screen-bottom'].map((name, i) => (
          <linearGradient
            key={name}
            ref={(element) => {
              fades.current[i] = element;
            }}
            id={`sf-handle-fade-${name}`}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" />
            <stop offset="0.6" />
            <stop offset="1" />
          </linearGradient>
        ))}
        {!feedPair && <path ref={top} />}
        {!feedPair && <path ref={bottom} />}
        <path ref={inputTop} />
        <path ref={inputBottom} />
      </svg>
      {/* Source View와 원본 화면에서는 핸들이 뒤로 가기 버튼이다. */}
      {(mode === 'source' || mode === 'original') && (
        <>
          <button type="button" className="sf-back sf-back-top" data-at={mode} aria-label="Back" onClick={onBack} />
          <button type="button" className="sf-back sf-back-bottom" data-at={mode} aria-label="Back" onClick={onBack} />
        </>
      )}
      {/* Full에서는 두 핸들 모두 잡고 안쪽으로 끌어 Summary 카드로 줄인다. */}
      {mode === 'full' && !typing && onExitFull && (
        <>
          <button
            type="button"
            className="sf-back sf-back-top-full"
            aria-label="Collapse to Summary"
            onPointerDown={pull([-1, 1])}
          />
          <button
            type="button"
            className="sf-back sf-back-bottom-full"
            aria-label="Collapse to Summary"
            onPointerDown={pull([1, -1])}
          />
        </>
      )}
    </div>
  );
}

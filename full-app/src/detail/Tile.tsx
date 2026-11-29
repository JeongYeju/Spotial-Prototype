import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type PointerEvent,
  type WheelEvent,
} from 'react';
import { faceOf, getSaves } from './compose';
import { pageFor, tilePages } from './genUi';
import { GRID_TOP, type Placed } from './layout';
import { Squircle } from './SmoothBox';
import { follow, landing, nearest, SWIPE } from './tileStack';
import type { Chunk, Size, Spotlight, WidgetProps } from './types';
import { StackDots } from './widgets/parts';

// 넘겨 둔 쪽은 기억한다. 상세 화면 아래의 엿보기 그리드와 다시 그린 타일이 같은 쪽을 보인다.
const turned = new Map<string, number>();

type Props = {
  item: Placed<{ size: Size; chunk: Chunk }>;
  card: Spotlight;
  style: CSSProperties;
  widget: ComponentType<WidgetProps>;
  onSelect?: (chunk: Chunk) => void;
};

type Drag = { id: number; x: number; y: number; dx: number; active: boolean; at: number; last: number; velocity: number };

// 위젯 타일 하나. 담긴 쪽이 둘 이상이면 타일 안에서 옆으로 넘긴다.
export function Tile({ item, card, style, widget: Widget, onSelect }: Props) {
  const { chunk, size, radii } = item;
  const saves = getSaves(chunk.saveIds);
  const pages = chunk.pages ?? tilePages(chunk.type, saves);
  const count = pages.length;
  const firstPage = () => {
    if (chunk.faceId) return pageFor(pages, chunk.faceId);
    const kept = turned.get(chunk.id);
    if (kept !== undefined) return kept;
    return chunk.type === 'shadowing' ? 0 : pageFor(pages, faceOf(saves, card.heroSaveId).id);
  };
  const [index, setIndex] = useState(() => Math.max(0, firstPage()));
  const [dot, setDot] = useState<number>(); // 넘기는 동안의 점
  const [paging, setPaging] = useState(false); // 카드가 줄어 있는 동안
  const stack = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const settle = useRef(0);
  const swiped = useRef(0); // 마지막으로 넘긴 때
  const unwatch = useRef<() => void>(null); // 타일 밖에서 손을 떼는 것을 지켜보기를 그만둔다.
  const wheel = useRef({ sum: 0, quiet: 0, done: false });

  const go = (next: number) => {
    turned.set(chunk.id, next);
    setIndex(next);
  };
  // 화면 대화가 이 타일의 저장을 가리키면 그 쪽으로 넘긴다.
  useEffect(() => {
    const asked = chunk.faceId ? pageFor(pages, chunk.faceId) : -1;
    if (asked >= 0) go(asked);
  }, [chunk.faceId]);
  useEffect(
    () => () => {
      unwatch.current?.();
      window.clearTimeout(settle.current);
      window.clearTimeout(wheel.current.quiet);
    },
    [],
  );

  const lift = () => {
    window.clearTimeout(settle.current);
    setPaging(true);
  };
  const rest = () => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => setPaging(false), SWIPE.settleMs);
  };

  const release = (cancelled: boolean) => {
    unwatch.current?.();
    const it = drag.current;
    drag.current = null;
    if (!it?.active) return;
    const element = stack.current!;
    element.removeAttribute('data-dragging');
    element.style.removeProperty('--drag');
    swiped.current = performance.now();
    // 손가락이 멈췄다가 떨어지면 튕긴 것이 아니다.
    const velocity = performance.now() - it.at > 80 ? 0 : it.velocity;
    if (!cancelled) go(landing(index, count, it.dx, velocity, element.offsetWidth));
    setDot(undefined);
    rest();
  };

  // 손을 타일 밖에서 떼거나 타일이 그 소식을 놓쳐도, 카드가 줄어든 채 남지 않게 창에서도 듣는다.
  // 창의 듣기는 지금의 release를 불러야 하므로 ref에 담는다.
  const latest = useRef(release);
  latest.current = release;
  const watch = () => {
    const up = () => latest.current(false);
    const cancel = () => latest.current(true);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    unwatch.current = () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      unwatch.current = null;
    };
  };

  const swipe = count > 1 && {
    onPointerDown: (event: PointerEvent) => {
      // 둘째 손가락은 핀치다. 넘기던 것은 그만둔다. 끝을 알 수 없었던 앞의 넘기기도 여기서 끝낸다.
      release(true);
      if (!event.isPrimary || event.button) return;
      const { pointerId: id, clientX: x, clientY: y } = event;
      drag.current = { id, x, y, dx: 0, active: false, at: performance.now(), last: x, velocity: 0 };
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      const it = drag.current;
      if (!it || it.id !== event.pointerId) return;
      const dx = event.clientX - it.x;
      if (!it.active) {
        const dy = Math.abs(event.clientY - it.y);
        if (dy > SWIPE.slop && dy > Math.abs(dx)) drag.current = null; // 위아래는 화면 스크롤
        if (Math.abs(dx) <= SWIPE.slop || Math.abs(dx) <= dy) return;
        it.active = true;
        event.currentTarget.setPointerCapture(it.id);
        stack.current!.setAttribute('data-dragging', '');
        lift();
        watch();
      }
      const now = performance.now();
      if (now > it.at) it.velocity = (event.clientX - it.last) / (now - it.at);
      Object.assign(it, { dx, at: now, last: event.clientX });
      stack.current!.style.setProperty('--drag', `${follow(index, count, dx)}px`);
      setDot(nearest(index, count, dx, stack.current!.offsetWidth));
    },
    onPointerUp: () => release(false),
    onPointerCancel: () => release(true),
    onClickCapture: (event: { stopPropagation: () => void; preventDefault: () => void }) => {
      if (performance.now() - swiped.current > SWIPE.clickMs) return;
      event.stopPropagation();
      event.preventDefault();
    },
    // PC에서는 트랙패드를 옆으로 쓸어 넘긴다. 한 번 쓸면 한 쪽.
    onWheel: (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const it = wheel.current;
      window.clearTimeout(it.quiet);
      it.quiet = window.setTimeout(() => Object.assign(it, { sum: 0, done: false }), 200);
      it.sum += event.deltaX;
      if (it.done || Math.abs(it.sum) < 40) return;
      it.done = true;
      lift();
      go(Math.min(count - 1, Math.max(0, index + Math.sign(it.sum))));
      rest();
    },
  };

  const shown = Math.min(index, count - 1);
  const current = getSaves(pages[shown].saveIds)[0];
  const dark = chunk.type === 'note' || chunk.type === 'shadowing';

  return (
    <div
      className="sf-cell"
      style={style}
      data-type={chunk.type}
      data-chunk={chunk.id}
      data-radii={radii.join(',')}
      data-dim={chunk.dim || undefined}
      data-focus={chunk.faceId ? true : undefined}
      data-top={item.y === GRID_TOP || undefined}
      data-pages={count > 1 || undefined}
      data-paging={paging || undefined}
      {...swipe}
    >
      <Squircle size={size} radii={radii} className="sf-clip">
        <div ref={stack} className="sf-stack">
          {pages.map((page, i) => {
            const face = getSaves(page.saveIds)[0];
            const content = <Widget save={face} saves={saves} page={page} size={size} theme={card.theme} />;
            return (
              <div
                key={i}
                className="sf-page"
                style={{ '--at': i - shown } as CSSProperties}
                data-on={i === shown || undefined}
                inert={i !== shown}
              >
                {count > 1 ? (
                  <Squircle size={size} radii={radii} className="sf-page-card">
                    {content}
                  </Squircle>
                ) : (
                  content
                )}
              </div>
            );
          })}
        </div>
        <StackDots count={count} active={dot ?? shown} dark={dark} />
        {/* 상세 화면 아래로 내려갔을 때의 그늘 */}
        <span className="sf-shade" />
      </Squircle>
      {onSelect && (
        <button
          type="button"
          className="sf-hit"
          aria-label={`Open ${current.title}`}
          // 지금 보이는 쪽의 저장을 연다.
          onClick={() => onSelect({ ...chunk, faceId: current.id })}
        />
      )}
    </div>
  );
}

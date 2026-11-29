// 두 손가락 벌리기(확대)와 오므리기(축소). 정한 만큼 넘으면 한 번 알리고, 화면의 전환은 정해진 모션으로 재생한다.
// 한 번의 동작(손가락을 모두 뗄 때까지)으로는 한 단계만 간다. 브라우저의 화면 확대는 막는다.
export type Pinch = 'spread' | 'squeeze';
export type Point = { x: number; y: number };

export const PINCH = {
  spread: 1.25, // 처음 간격의 이만큼 벌어지면 확대
  squeeze: 0.8, // 이만큼 좁아지면 축소
  least: 24, // 두 손가락 사이가 적어도 이만큼(pt)은 달라져야 한다.
};
const WHEEL = 0.01; // PC 트랙패드의 핀치(ctrl+휠)를 배율로 바꾸는 값
const WHEEL_IDLE_MS = 220; // 휠이 이만큼 멎으면 동작이 끝난 것으로 본다.
const CLICK_MS = 400; // 핀치 직후에 손가락을 떼며 생기는 누름은 버린다.
const NEAR = 40; // 타일 사이의 틈에서 벌려도 이 안의 가장 가까운 타일로 본다(pt).

export function pinchOf(from: number, to: number): Pinch | null {
  if (Math.abs(to - from) < PINCH.least) return null;
  const ratio = to / Math.max(from, 1);
  return ratio >= PINCH.spread ? 'spread' : ratio <= PINCH.squeeze ? 'squeeze' : null;
}

// 지금 닿아 있는 손가락들을 받을 때마다 부른다. onPinch의 at은 처음에 두 손가락을 댄 가운데다.
export function pinchTracker(onPinch: (kind: Pinch, at: Point) => void) {
  let start: { distance: number; at: Point } | null = null;
  let done = false;

  return (touches: Point[]) => {
    if (touches.length < 2) {
      start = null;
      if (!touches.length) done = false;
      return;
    }
    const [a, b] = touches;
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    start ??= { distance, at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    const kind = done ? null : pinchOf(start.distance, distance);
    if (!kind) return;
    done = true;
    onPinch(kind, start.at);
  };
}

type Box = { left: number; top: number; right: number; bottom: number };

// 점이 든 상자의 번호. 어느 상자에도 들지 않으면 가까운 것, 멀면 -1.
export function boxAt(boxes: Box[], { x, y }: Point) {
  let best = -1;
  let shortest = NEAR;
  boxes.forEach((box, i) => {
    const away = Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));
    if (away <= shortest && (best < 0 || away < shortest)) {
      best = i;
      shortest = away;
    }
  });
  return best;
}

// 화면 전체에서 핀치를 듣는다. 돌려주는 함수를 부르면 그만 듣는다.
export function watchPinch(onPinch: (kind: Pinch, at: Point) => void) {
  let pinchedAt = -Infinity;
  const report = (kind: Pinch, at: Point) => {
    pinchedAt = performance.now();
    onPinch(kind, at);
  };
  const track = pinchTracker(report);

  const touch = (event: TouchEvent) => {
    // 두 손가락은 우리가 쓴다. 브라우저가 스크롤하거나 확대하지 않게 한다.
    if (event.touches.length > 1 && event.cancelable) event.preventDefault();
    track(Array.from(event.touches, (it) => ({ x: it.clientX, y: it.clientY })));
  };
  // iOS Safari의 화면 확대(meta 설정만으로는 막히지 않는다).
  const block = (event: Event) => event.preventDefault();

  // PC에서 확인할 때: 트랙패드의 핀치는 ctrl을 누른 휠로 온다.
  let scale = 1;
  let fired = false;
  let idle = 0;
  const wheel = (event: WheelEvent) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    window.clearTimeout(idle);
    idle = window.setTimeout(() => {
      scale = 1;
      fired = false;
    }, WHEEL_IDLE_MS);
    scale *= Math.exp(-event.deltaY * WHEEL);
    if (fired || (scale < PINCH.spread && scale > PINCH.squeeze)) return;
    fired = true;
    report(scale > 1 ? 'spread' : 'squeeze', { x: event.clientX, y: event.clientY });
  };

  const click = (event: MouseEvent) => {
    if (!event.isTrusted || performance.now() - pinchedAt > CLICK_MS) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const touches = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
  const gestures = ['gesturestart', 'gesturechange', 'gestureend'];
  touches.forEach((name) => document.addEventListener(name, touch, { passive: false }));
  gestures.forEach((name) => document.addEventListener(name, block, { passive: false }));
  document.addEventListener('wheel', wheel, { passive: false });
  document.addEventListener('click', click, true);
  return () => {
    window.clearTimeout(idle);
    touches.forEach((name) => document.removeEventListener(name, touch));
    gestures.forEach((name) => document.removeEventListener(name, block));
    document.removeEventListener('wheel', wheel);
    document.removeEventListener('click', click, true);
  };
}

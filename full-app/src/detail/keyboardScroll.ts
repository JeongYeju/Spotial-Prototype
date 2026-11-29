import { KEYBOARD_EVENT, KEYBOARD_MOTION } from '../keyboard';

// 키보드가 올라올 때의 Full 스크롤. 아래쪽을 보고 있었으면, 보던 타일이 입력창과 함께 올라온다.
// 위쪽을 보고 있었으면 그대로 둔다. 내려갈 때에는 늘어난 자리가 줄며 브라우저가 알아서 따라 내린다.
const SETTLE_MS = 100; // 화면의 움직임이 끝난 뒤에도 잠시 더 붙잡는다.

// 맨 위보다 맨 아래에 가까우면 아래를 보는 것이다. 스크롤할 것이 없으면 끝까지 다 보고 있는 것이다.
export const followsKeyboard = (scrollTop: number, range: number) => range - scrollTop <= scrollTop;

export function followKeyboard(scroll: HTMLElement) {
  const range = () => scroll.scrollHeight - scroll.clientHeight;
  let up = false;
  let gap: number | null = null; // 붙잡을 맨 아래까지의 거리. 따라가지 않으면 null
  let frame = 0;

  const move = () => {
    window.cancelAnimationFrame(frame);
    if (gap === null) return;
    const until = performance.now() + KEYBOARD_MOTION.delay + KEYBOARD_MOTION.ms + SETTLE_MS;
    const step = () => {
      if (gap === null) return;
      scroll.scrollTop = range() - gap;
      if (performance.now() < until) frame = window.requestAnimationFrame(step);
    };
    step();
  };

  const follow = () => {
    const next = document.documentElement.hasAttribute('data-keyboard');
    if (next && !up) {
      // 늘어날 자리는 아직 0이라, 키보드가 없을 때의 거리를 잰다.
      gap = followsKeyboard(scroll.scrollTop, range()) ? range() - scroll.scrollTop : null;
    }
    if (!next) gap = null;
    up = next;
    move(); // 실제 키보드 높이를 나중에 알게 되면 이어서 따라간다.
  };

  // 손으로 스크롤하면 놓아 준다. 자리의 달라짐으로는 알 수 없다. 길이가 바뀔 때 브라우저가 옮기기도 한다.
  const release = () => {
    gap = null;
  };

  window.addEventListener(KEYBOARD_EVENT, follow);
  scroll.addEventListener('touchstart', release, { passive: true });
  scroll.addEventListener('wheel', release, { passive: true });
  return () => {
    window.removeEventListener(KEYBOARD_EVENT, follow);
    scroll.removeEventListener('touchstart', release);
    scroll.removeEventListener('wheel', release);
    window.cancelAnimationFrame(frame);
  };
}

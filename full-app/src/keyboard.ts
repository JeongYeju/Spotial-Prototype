// 아이폰의 키보드. iOS는 가려질 입력창에 들어가면 화면을 통째로 밀어 올려, 화면이 출렁이고 위쪽이 밀려난다.
// 그래서 밀지 못하게 막고(밀었다면 바로 되돌리고), 화면은 그대로 둔 채 입력창만 키보드 위로 올린다.
// 화면을 반대로 옮겨 맞추려 하지 않는다. iOS가 알려 주는 값이 실제 움직임보다 늦어 아래로 튄다.
const SMALLEST = 80; // 이보다 작은 차이는 브라우저 막대 같은 것이다.
const USUAL = 0.42; // 키보드를 아직 본 적이 없을 때, 가릴 것으로 보는 화면 높이의 비율
const WAIT_MS = 1000; // 이때까지 키보드가 안 보이면 올라오지 않는 것으로 본다(블루투스 키보드 등).
const TAP_MS = 600; // 누른 뒤 이 안에 들어간 초점은 손으로 누른 것으로 본다.
const SETTLE_MS = 450; // 키보드가 올라오는 동안. 이때까지 입력칸을 화면 위쪽에 숨겨 둔다.
const PARKED_TOP = 80; // 숨겨 두는 자리(화면 위에서의 거리). 키보드에 가려지지 않아 iOS가 밀 이유가 없다.
const MEMORY = 'spotial.keyboard';

export const KEYBOARD_EVENT = 'spotial:keyboard'; // --keyboard가 바뀔 때마다 window에 알린다.
// 키보드 위의 입력 행은 아이폰의 입력 보조 막대(∧ ∨ ✓)와 같은 너비다. 막대가 좌우에서 떨어진 거리(pt).
export const KEYBOARD_SIDE = 20;
// 아이폰의 키보드는 누른 지 0.1초쯤 뒤에 올라오기 시작해 0.25초쯤에 자리 잡는다. 화면의 요소는 그보다 조금
// 느리게 따라간다. CSS는 global.css의 --kb-ms, --kb-delay, --kb-ease가 같은 값이다.
export const KEYBOARD_MOTION = { ms: 400, delay: 90, ease: [0.22, 0.8, 0.24, 1] as const };

type Viewport = { layoutHeight: number; visualHeight: number; scale: number };

// 키보드가 아래에서 가린 높이. 닫혀 있으면 0.
export function keyboardCover({ layoutHeight, visualHeight, scale }: Viewport) {
  const covered = Math.round(layoutHeight - visualHeight);
  return scale <= 1.01 && covered > SMALLEST ? covered : 0;
}

// 다른 화면(Feed) 안의 창은 키보드가 올라와도 제 보이는 영역이 줄지 않는다. 바깥 화면에서 잰 값으로,
// 창의 아래쪽이 가려진 높이를 창 안의 길이로 돌려준다. frame은 바깥 화면에서 본 창의 아래 끝과 높이다.
export function coverInFrame(outer: Viewport, frame: { bottom: number; height: number; innerHeight: number }) {
  if (!keyboardCover(outer) || frame.height <= 0) return 0;
  const hidden = frame.bottom - outer.visualHeight;
  return Math.max(0, Math.round(hidden * (frame.innerHeight / frame.height)));
}

// 이 창을 담은 같은 출처의 바깥 화면. 담기지 않았거나 볼 수 없으면 자기 자신이다.
function surroundings(): { host: Window; frame: Element | null } {
  try {
    const frame = window.frameElement;
    if (frame && window.parent.visualViewport) return { host: window.parent, frame };
  } catch {
    // 출처가 다르면 바깥을 볼 수 없다.
  }
  return { host: window, frame: null };
}

// iOS의 화면 밀기를 막으려고 입력칸을 잠시 투명하게 해 화면 위쪽에 둔다. 돌려주는 함수를 부르면 제자리로 온다.
// 투명도는 data-parked(global.css)로 건다. 매 프레임 style.opacity를 쓰는 입력칸(Controls.tsx)이 있다.
// 그동안 안내 문구와 쓴 글이 사라지지 않게, 같은 모습의 대역을 제자리에 세워 둔다.
export function park(field: HTMLInputElement | HTMLTextAreaElement) {
  const { transform } = field.style;
  const standIn = field.cloneNode() as HTMLInputElement | HTMLTextAreaElement;
  standIn.value = field.value;
  standIn.readOnly = true;
  standIn.tabIndex = -1;
  standIn.setAttribute('aria-hidden', 'true');
  standIn.style.pointerEvents = 'none';
  field.after(standIn);
  const lift = Math.round(field.getBoundingClientRect().top - PARKED_TOP);
  field.setAttribute('data-parked', '');
  field.style.transform = `translateY(${-lift}px)`;
  return () => {
    standIn.remove();
    field.removeAttribute('data-parked');
    field.style.transform = transform;
  };
}

// 키보드가 올라오기 전에 예상하는 높이. 지난번에 본 값이 그럴듯하면 그것을 쓴다.
export function expectedKeyboard(layoutHeight: number, remembered: number) {
  const plausible = remembered > layoutHeight * 0.25 && remembered < layoutHeight * 0.6;
  return plausible ? remembered : Math.round(layoutHeight * USUAL);
}

const isTextField = (target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement =>
  target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && ['text', 'search'].includes(target.type));

const recall = () => {
  try {
    return Number(window.localStorage.getItem(MEMORY)) || 0;
  } catch {
    return 0; // 저장소를 못 쓰는 브라우저
  }
};
const remember = (covered: number) => {
  try {
    window.localStorage.setItem(MEMORY, String(covered));
  } catch {
    // 기억하지 못해도 다음에 다시 예상한다.
  }
};

// <html>에 --keyboard와 data-keyboard를 맞춘다.
export function watchKeyboard() {
  const { host, frame } = surroundings();
  const viewport = host.visualViewport;
  if (!viewport) return;
  const root = document.documentElement;
  // 화면에 키보드가 올라오는 아이폰·아이패드
  const onScreen = CSS.supports('-webkit-touch-callout', 'none') && window.matchMedia('(pointer: coarse)').matches;
  const layoutHeight = () => Math.max(root.clientHeight, window.innerHeight);
  // 키보드가 이 창의 아래에서 가린 높이
  const measure = () => {
    const seen = {
      layoutHeight: Math.max(host.document.documentElement.clientHeight, host.innerHeight),
      visualHeight: viewport.height,
      scale: viewport.scale,
    };
    if (!frame) return keyboardCover(seen);
    const box = frame.getBoundingClientRect();
    return coverInFrame(seen, { bottom: box.bottom, height: box.height, innerHeight: window.innerHeight });
  };
  // 밀린 화면(바깥 화면 포함)을 제자리로
  const rewind = () => {
    host.scrollTo(0, 0);
    if (frame) window.scrollTo(0, 0);
  };
  let waiting = 0; // 올라오기를 기다리는 타이머
  let tapped: { on: Element; at: number } | null = null; // 마지막으로 누른 곳
  let unpark: (() => void) | null = null; // 숨겨 둔 입력칸을 제자리로
  let settling = 0;

  const show = (covered: number) => {
    root.style.setProperty('--keyboard', `${covered}px`);
    root.toggleAttribute('data-keyboard', covered > 0);
    window.dispatchEvent(new Event(KEYBOARD_EVENT));
  };
  const stopWaiting = () => {
    window.clearTimeout(waiting);
    waiting = 0;
  };
  const release = () => {
    window.clearTimeout(settling);
    unpark?.();
    unpark = null;
  };
  // 그래도 화면이 밀렸으면 바로 되돌린다. 위쪽은 늘 제자리에 있어야 한다.
  const hold = () => {
    if (!onScreen || viewport.scale > 1.01) return;
    if (window.scrollY || host.scrollY || viewport.offsetTop) rewind();
  };
  const apply = () => {
    hold();
    // 입력창에 들어가 있지 않으면 키보드가 내려가는 중이다.
    if (!isTextField(document.activeElement)) return show(0);
    const covered = measure();
    if (covered) {
      stopWaiting();
      if (onScreen) remember(covered);
    } else if (waiting) return; // 아직 올라오기 전
    show(covered);
  };

  // 손가락은 떼고 나서, 마우스는 누르는 순간에 초점이 옮겨 가므로 둘 다 적어 둔다.
  const note = ({ target }: Event) => {
    tapped = target instanceof Element ? { on: target, at: performance.now() } : null;
  };
  document.addEventListener('pointerdown', note, true);
  document.addEventListener('pointerup', note, true);
  // 키보드 없이 초점만 있는 입력창은 누르면 새로 들어가게 해, 위의 처리가 똑같이 걸리게 한다.
  document.addEventListener(
    'pointerdown',
    ({ target }) => {
      if (!onScreen || target !== document.activeElement || !isTextField(target)) return;
      if (!root.hasAttribute('data-keyboard')) target.blur();
    },
    true,
  );
  document.addEventListener('focusin', ({ target }) => {
    if (!onScreen || !isTextField(target)) return;
    // iOS는 손으로 눌러 들어갈 때에만 키보드를 올린다. 코드가 옮긴 초점에는 아무것도 하지 않는다.
    const field = tapped?.on.closest('label') ?? tapped?.on;
    if (!tapped || performance.now() - tapped.at > TAP_MS || !field?.contains(target)) return;
    release();
    unpark = park(target);
    settling = window.setTimeout(() => {
      release();
      hold();
    }, SETTLE_MS);
    // 높이는 키보드가 다 올라온 뒤에야 알 수 있어, 예상한 높이로 먼저 함께 올라간다.
    stopWaiting();
    waiting = window.setTimeout(() => {
      waiting = 0;
      apply();
    }, WAIT_MS);
    show(expectedKeyboard(layoutHeight(), recall()));
  });
  document.addEventListener('focusout', ({ target, relatedTarget }) => {
    if (!isTextField(target) || isTextField(relatedTarget)) return;
    stopWaiting();
    release();
    show(0); // 키보드와 함께 내려간다.
    if (onScreen) rewind(); // iOS 26에서 화면이 밀린 채 남는 일이 있다(WebKit 297779).
  });

  apply();
  viewport.addEventListener('resize', apply);
  viewport.addEventListener('scroll', apply);
  window.addEventListener('scroll', hold);
  if (frame) {
    host.addEventListener('scroll', hold);
    // 창이 사라지면 바깥 화면에 남긴 것을 거둔다.
    window.addEventListener('pagehide', () => {
      viewport.removeEventListener('resize', apply);
      viewport.removeEventListener('scroll', apply);
      host.removeEventListener('scroll', hold);
    });
  }
}

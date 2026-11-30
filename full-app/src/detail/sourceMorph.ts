// Source View에서 Full로 돌아올 때, 가운데의 캡처 카드가 눌렀던 타일로 모핑한다.
// 실제 타일과 카드를 같은 자리·크기·모서리로 함께 줄여, 카드가 옅어지는 동안 타일로 바뀌어 보인다.
// 시간과 곡선은 핸들(handles.ts)과 같아, 핸들과 함께 움직인다.
import { SOFT_RISE, softBeat } from '../vibe/typeMotion';
import { easeOut, HANDLE_MS } from './handles';
import { squirclePath } from './squircle';

type Radii = [number, number, number, number];
export type Shape = { left: number; top: number; width: number; height: number; radii: Radii; smoothing: number };

// 캡처 카드(11:1423)의 모서리. 440폭 피그마 단위.
const CARD = { radius: 54, smoothing: 0.7 };
const TILE_SMOOTHING = 0.6;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function morphShape(from: Shape, to: Shape, t: number): Shape {
  return {
    left: mix(from.left, to.left, t),
    top: mix(from.top, to.top, t),
    width: mix(from.width, to.width, t),
    height: mix(from.height, to.height, t),
    radii: from.radii.map((radius, i) => mix(radius, to.radii[i], t)) as Radii,
    smoothing: mix(from.smoothing, to.smoothing, t),
  };
}

// 타일 안의 칩과 글, 점과 단추. 화면에 놓인 순서대로 따라 올라온다.
export const LANDING = '.sf-chip, .sf-title, .sf-meta, .sf-note-quote, .sf-note-from, .sf-row, .sf-quote p, .sf-memo p, .sf-memo li, .sf-orb, .sf-dots, .sf-play';
const RISE_EASE = 'cubic-bezier(0.16, 0.84, 0.3, 1)'; // .vt-rise와 같은 곡선

// 줄어드는 타일의 왼쪽 위에 글이 붙어 끌려오지 않게, 자리를 잡아 갈 때 아래에서 살짝 올라오며 선명해진다.
// startAt: 첫 덩어리가 올라오기 시작하는 때. 갈라질 때에는 뼈대를 먼저 보이려고 늦춘다.
export function landText(cell: HTMLElement, startAt = SOFT_RISE.startAt, skip = '') {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return [];
  const parts = Array.from(cell.querySelectorAll<HTMLElement>(LANDING)).filter((it) => !skip || !it.matches(skip));
  return parts.map((element, i) => {
    const size = parseFloat(getComputedStyle(element).fontSize) || 16;
    return element.animate(
      [{ opacity: 0, translate: `0 ${size * SOFT_RISE.lift}px`, filter: `blur(${SOFT_RISE.blur}px)`, offset: 0 }],
      { ...softBeat(i), delay: softBeat(i).delay - SOFT_RISE.startAt + startAt, easing: RISE_EASE, fill: 'backwards' },
    );
  });
}

// card는 Source View의 .sf-capture, cell은 Full의 타일(.sf-cell). 돌려주는 함수를 부르면 타일을 원래대로 둔다.
export function morphCardToTile(card: HTMLElement, cell: HTMLElement) {
  const unit = (cell.closest('.sf')?.clientWidth ?? 440) / 440;
  const shape = (element: HTMLElement, radii: Radii, smoothing: number): Shape => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { left, top, width, height, radii, smoothing };
  };
  const round = CARD.radius * unit;
  const from = shape(card, [round, round, round, round], CARD.smoothing);
  const corners = (cell.dataset.radii ?? '').split(',').map((it) => Number(it) * unit) as Radii;
  const to = shape(cell, corners, TILE_SMOOTHING);

  // 두 요소는 서로 다른 기준에 놓여 있어, 지금 자리에서 얼마나 옮길지로 계산한다.
  // 카드는 자신의 자르기(SmoothBox)가 크기를 따라 다시 쓰이므로, 안쪽 상자를 자른다.
  const place = [
    { element: card, clipped: card.firstElementChild as HTMLElement },
    { element: cell, clipped: cell },
  ].map(({ element, clipped }) => ({
    element,
    clipped,
    styles: [element, clipped].map((it) => [it, it.getAttribute('style')] as const),
    left: element.offsetLeft - element.getBoundingClientRect().left,
    top: element.offsetTop - element.getBoundingClientRect().top,
  }));
  place.forEach(({ element }) => element.setAttribute('data-morphing', ''));

  const draw = (t: number) => {
    const now = morphShape(from, to, t);
    const path = `path('${squirclePath(now.width, now.height, now.radii, now.smoothing)}')`;
    place.forEach(({ element, clipped, left, top }) => {
      Object.assign(element.style, {
        left: `${now.left + left}px`,
        top: `${now.top + top}px`,
        width: `${now.width}px`,
        height: `${now.height}px`,
      });
      clipped.style.clipPath = path;
    });
    // 타일의 바탕 그라디언트(잘라 낸 조각)가 커진 상자를 따라 늘어나게 한다.
    cell.style.setProperty('--grow-x', String(now.width / to.width));
    cell.style.setProperty('--grow-y', String(now.height / to.height));
  };

  let frame = 0;
  const finish = () => {
    cancelAnimationFrame(frame);
    place.forEach(({ element, styles }) => {
      element.removeAttribute('data-morphing');
      styles.forEach(([it, style]) => {
        if (style === null) it.removeAttribute('style');
        else it.setAttribute('style', style);
      });
    });
  };
  const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = performance.now();
  const step = (now: number) => {
    const t = instant ? 1 : Math.min(1, (now - start) / HANDLE_MS);
    draw(easeOut(t));
    if (t < 1) frame = requestAnimationFrame(step);
    else finish();
  };
  draw(0);
  frame = requestAnimationFrame(step);
  return finish;
}

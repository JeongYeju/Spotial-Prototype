import data from '../data/olivia.json';
import { introTiming } from '../vibe/greetingTiming';

// 바이브토크를 열 때의 깊이 전환. 화면의 UI 모듈이 무작위로 흐려지고 어두워지며 뒤로 물러난다.
// 닫을 때는 같은 방식으로 앞으로 돌아온다. 가장자리 빛이 들어오고 나가는 모션은 SpotlightFull.css의 .sf-vibe.
// 열 때의 시간은 인사말과 같은 비율로 줄거나 는다(greetingTiming.ts의 INTRO_MS).
const { pace } = introTiming(data.persona.name);
export const VIBE_ENTER_MS = Math.round(2000 * pace); // 모듈이 모두 사라지기까지
export const VIBE_GLOW_MS = Math.round(2600 * pace); // 테두리 빛과 바탕이 자리 잡기까지("you"가 올라올 때)
export const VIBE_EXIT_MS = 700; // 바이브토크가 걷히기까지

type Range = readonly [number, number];
type Pace = { delay: Range; duration: Range };
// 가장 깊이 있을 때의 모습. 없으면 거의 보이지 않는 어둠 속(바이브토크).
type Depth = { opacity: number; blur: number; brightness: number; scale: Range };
// behindText는 인사말 자리의 모듈에 쓰는 박자. end가 있으면 마지막 모듈이 그때 끝난다.
export type Timing = Pace & { behindText?: Pace; end?: number; depth?: Depth };

const share = (from: number, to: number): Range => [VIBE_ENTER_MS * from, VIBE_ENTER_MS * to];

// 모듈마다 시작과 길이를 따로 뽑는다. 순서를 정하지 않아 몇 개는 함께 사라지기도 한다.
// 길게 겹쳐 움직여, "Hey Olivia,"가 올라올 때에도 모듈이 흐릿하게 남아 있다.
export const RECEDE: Timing = {
  delay: share(0, 0.2),
  duration: share(0.7, 0.8),
  // 인사말 자리의 모듈은 조금 먼저 사라진다.
  behindText: { delay: share(0, 0.1), duration: share(0.7, 0.75) },
  end: VIBE_ENTER_MS,
};
const EMERGE: Timing = { delay: [120, 420], duration: [500, 700] };

const RECEDE_EASE = 'cubic-bezier(0.35, 0, 0.65, 1)';
const EMERGE_EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)';
// 물러나는 길의 중간 자세. 흐림이 먼저 번지고, 어두워지고, 옅어지는 것은 마지막에 몰린다.
// depth는 물러난 정도(0~1).
const PATH = [
  { offset: 0.4, depth: 0.4, opacity: 0.95, blur: 0.6, brightness: 0.85 },
  { offset: 0.72, depth: 0.75, opacity: 0.74, blur: 0.9, brightness: 0.75 },
];
const TEXT_MARGIN = 12; // 인사말 위아래의 여유(px)
const SCALE: Range = [0.78, 0.9]; // 물러난 크기. 작을수록 멀리 간다.
const BLUR = 18; // 440폭 단위
const BRIGHTNESS = 0.2;

// 따로따로 사라지는 단위. Full, Source View, 이미지 상세, 하단 입력 행, 핸들.
export const VIBE_PARTS = [
  '.sf-hero',
  '.sf-heading',
  '.sf-cell:not(.sf-cell-summary)',
  '.sf-summary li',
  '.sf-glow',
  '.sf-source-type',
  '.sf-source-actions',
  '.sf-source-saved',
  '.sf-source-app',
  '.sf-source-title',
  '.sf-capture',
  '.sf-gallery-track',
  '.sf-gallery-type',
  '.sf-gallery-actions',
  '.sf-gallery-saved',
  '.sf-gallery-app',
  '.sf-gallery-dots',
  '.sf-field',
  '.sf-input button',
  '.sf-handles svg',
].join(', ');

export type Scatter = { delay: number; duration: number; scale: number };

export function scatter(
  count: number,
  timing: Timing = RECEDE,
  random: () => number = Math.random,
  behindText: boolean[] = [],
): Scatter[] {
  const between = ([min, max]: Range) => min + (max - min) * random();
  const poses = Array.from({ length: count }, (_, i) => {
    const pace = (behindText[i] && timing.behindText) || timing;
    return { delay: between(pace.delay), duration: between(pace.duration), scale: between(timing.depth?.scale ?? SCALE) };
  });

  // 글자 자리가 아닌 것 중 가장 늦은 하나를 늘여, 전환이 정해진 때에 끝나게 한다.
  const ends = poses.map((pose, i) => (behindText[i] ? -1 : pose.delay + pose.duration));
  const last = poses[ends.indexOf(Math.max(...ends))];
  if (timing.end !== undefined && last) last.duration = timing.end - last.delay;
  return poses;
}

function play(
  root: HTMLElement,
  away: boolean,
  seen = new Map<Element, Keyframe>(),
  only?: Element[], // 없으면 화면의 모든 단위(VIBE_PARTS)
  timing: Timing = away ? RECEDE : EMERGE,
  light?: (element: Element) => boolean, // 흐림·어둡기 없이 크기와 옅기만 움직일 것(폰에서 무거운 층)
) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return [];
  const sheet = root.querySelector('.sf') ?? root;
  const width = document.documentElement.clientWidth;
  const height = sheet.clientHeight || document.documentElement.clientHeight;
  const u = (sheet.clientWidth || width) / 440;

  // 화면 밖에 있는 것은 움직일 필요가 없다.
  const found = only ?? Array.from(root.querySelectorAll(VIBE_PARTS));
  const parts = (found as (HTMLElement | SVGElement)[])
    .map((element) => ({ element, box: element.getBoundingClientRect() }))
    .filter(({ box }) => box.width && box.bottom > 0 && box.top < height);
  const text = away ? root.querySelector('.vt-greeting')?.getBoundingClientRect() : undefined;
  // 화면 전체를 덮는 것(핸들)은 글자 자리의 모듈로 치지 않는다.
  const behindText = parts.map(
    ({ box }) =>
      text !== undefined &&
      box.height < height * 0.9 &&
      box.top < text.bottom + TEXT_MARGIN &&
      box.bottom > text.top - TEXT_MARGIN,
  );
  const poses = scatter(parts.length, timing, Math.random, behindText);

  return parts.map(({ element, box }, i) => {
    const { delay, duration, scale } = poses[i];
    const style = getComputedStyle(element);
    const filter = style.filter === 'none' ? '' : `${style.filter} `;
    const plain = light?.(element) ?? false;
    // 화면 가운데를 소실점으로 삼아, 작아지는 만큼 가운데로 모인다.
    // depth는 물러난 정도(0~1)만큼의 자세. 이미 translate로 자리를 잡은 요소는 크기만 바꾼다.
    const pose = (depth: number, opacity: number, blur: number, brightness: number): Keyframe => {
      const size = 1 - (1 - scale) * depth;
      const x = (width / 2 - (box.left + box.width / 2)) * (1 - size);
      const y = (height / 2 - (box.top + box.height / 2)) * (1 - size);
      return {
        opacity,
        ...(!plain && { filter: `${filter}blur(${BLUR * u * blur}px) brightness(${brightness})` }),
        scale: String(size),
        ...(style.translate === 'none' && { translate: `${x}px ${y}px` }),
      };
    };
    const deep = timing.depth ?? { opacity: 0, blur: 1, brightness: BRIGHTNESS };
    const far = pose(1, deep.opacity, deep.blur, deep.brightness);
    const way = PATH.map((step) => ({
      ...pose(step.depth, step.opacity, step.blur, step.brightness),
      offset: step.offset,
    }));
    // 지금 모습 쪽의 값은 적지 않아, 그 요소의 지금 모습이 된다(다른 전환 위에 얹힌다).
    return element.animate(away ? [...way, far] : [{ ...(seen.get(element) ?? far), offset: 0 }], {
      delay,
      duration,
      easing: away ? RECEDE_EASE : EMERGE_EASE,
      fill: away ? 'forwards' : 'backwards',
    });
  });
}

// Source View에서 돌아올 때, 눌렀던 것을 뺀 타일들이 중간 깊이에서 무작위로 떠오른다.
// 어둠에서 켜지면 시선이 흩어지고 거의 보이는 채면 밋밋해, 그 사이에 둔다.
export const SURFACE: Timing = {
  delay: [50, 330],
  duration: [460, 630],
  depth: { opacity: 0.41, blur: 0.6, brightness: 0.55, scale: [0.87, 0.94] },
};
export const surface = (root: HTMLElement, tiles: Element[]) => play(root, false, new Map(), tiles, SURFACE);

// 모듈을 뒤로 보낸다. 돌려주는 애니메이션을 취소할 때까지 사라진 채로 있다.
export const recede = (root: HTMLElement) => play(root, true);

// 정한 모듈만 뒤로 보낸다(Feed·Summary, feedVibe.ts).
export const recedeThese = (root: HTMLElement, parts: Element[], light?: (element: Element) => boolean) =>
  play(root, true, new Map(), parts, RECEDE, light);

// Feed·Summary로 돌아올 때의 박자. 바이브토크의 창이 걷힌 뒤에 시작하므로 바로, 짧게 떠오른다.
export const RETURN_TO_FEED: Timing = { delay: [0, 180], duration: [420, 560] };

// 뒤에서 앞으로 돌아온다. 물러나던 도중에 닫으면 지금 보이는 모습에서 출발한다. only가 없으면 화면의 모든 단위.
export function emerge(
  root: HTMLElement,
  receding: Animation[],
  only?: Element[],
  timing: Timing = EMERGE,
  light?: (element: Element) => boolean,
) {
  const seen = new Map<Element, Keyframe>();
  receding.forEach((animation) => {
    const element = (animation.effect as KeyframeEffect).target;
    if (!element?.isConnected) return;
    const { opacity, filter, scale, translate } = getComputedStyle(element);
    seen.set(element, { opacity, filter, scale, translate });
  });
  receding.forEach((animation) => animation.cancel());
  return play(root, false, seen, only, timing, light);
}

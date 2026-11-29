// 상단 이미지 상세의 전환. 복사본을 만들지 않고 실제 Full의 요소를 움직인다(겹쳐 보이거나 끊기지 않게).
// 위젯은 y217에서 y837(103:192)까지 내려가고, 대표 이미지는 y0~275에서 이미지 자리(y88~792)로 펼쳐진다.
export const HERO_OPEN_MS = 1000;
export const HERO_CLOSE_MS = 750;
// 부드럽게 출발해 길게 감속하는 이즈아웃. 핸들과 입력창도 같은 곡선을 쓴다.
export const HERO_BEZIER = [0.25, 0.75, 0.15, 1] as const;
export const HERO_EASE = `cubic-bezier(${HERO_BEZIER.join(', ')})`;

export const GRID_DROP = 837 - 217; // 위젯이 내려가는 거리(440폭 단위)
const HERO = { w: 440, h: 275.3 };
const FRAME = { top: 88, w: 440, h: 704 }; // 상세의 이미지 자리

type Box = { left: number; top: number; width: number; height: number };

// 이미지를 원래 비율 그대로 자리 가운데에 놓았을 때의 상자(화면 좌표).
export function containBox(ratio: number): Box {
  const width = Math.min(FRAME.w, FRAME.h * ratio);
  const height = width / ratio;
  return { left: (FRAME.w - width) / 2, top: FRAME.top + (FRAME.h - height) / 2, width, height };
}

// 대표 이미지가 오가는 두 상자(Full의 스크롤 내용 좌표). scrolled는 지금 올려 둔 거리.
export function heroBoxes(ratio: number, scrolled: number): [Box, Box] {
  const detail = containBox(ratio);
  return [
    { left: 0, top: 0, width: HERO.w, height: HERO.h },
    { ...detail, top: detail.top + scrolled },
  ];
}

const px = (box: Box, u: number) => ({
  left: `${box.left * u}px`,
  top: `${box.top * u}px`,
  width: `${box.width * u}px`,
  height: `${box.height * u}px`,
});

// 열 때는 Full → 상세, 닫을 때는 거꾸로. 끝난 모습은 돌려주는 함수를 부를 때까지 유지된다.
export function playHeroTransition(gallery: HTMLElement, index: number, closing: boolean) {
  const full = gallery.parentElement?.querySelector<HTMLElement>('.sf:not(.sf-source)');
  if (!full) return () => {};
  const u = gallery.clientWidth / 440;
  const scrolled = (full.querySelector('.sf-scroll')?.scrollTop ?? 0) / u;
  const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = instant ? 0 : closing ? HERO_CLOSE_MS : HERO_OPEN_MS;
  const animations: Animation[] = [];

  // 값은 [Full 모습, 상세 모습] 순서로 적는다.
  const move = (element: Element | null, frames: Keyframe[]) => {
    if (!element) return;
    const ordered = closing
      ? [...frames].reverse().map((frame) => (frame.offset == null ? frame : { ...frame, offset: 1 - frame.offset }))
      : frames;
    animations.push(element.animate(ordered, { duration, easing: HERO_EASE, fill: 'both' }));
  };

  const drop = `translateY(${(GRID_DROP + scrolled) * u}px)`;
  full.querySelectorAll('.sf-cell').forEach((cell) => {
    move(cell, [
      { transform: 'translateY(0px)', opacity: 1 },
      { transform: drop, opacity: 0.5 },
    ]);
  });
  full.querySelectorAll('.sf-shade').forEach((shade) => move(shade, [{ opacity: 0 }, { opacity: 1 }]));
  move(full.querySelector('.sf-heading'), [
    { transform: 'translateY(0px)', opacity: 1 },
    { opacity: 0, offset: 0.35 },
    { transform: drop, opacity: 0 },
  ]);
  const fade = full.querySelector('.sf-top-fade');
  if (fade) move(fade, [{ opacity: getComputedStyle(fade).opacity }, { opacity: 0 }]);
  move(full.querySelector('.sf-glow'), [{ opacity: 1 }, { opacity: 0 }]);
  gallery.querySelectorAll('[data-chrome]').forEach((element) => {
    // 위젯이 지나가는 자리의 글과 점은 위젯이 거의 내려간 뒤에 나타난다.
    const wait = element.matches('[data-late]') ? 0.88 : 0.3;
    move(element, [{ opacity: 0 }, { opacity: 0, offset: wait }, { opacity: element.matches('[data-dim]') ? 0.5 : 1 }]);
  });

  // 대표 이미지는 지금 보고 있는 이미지의 비율에 맞춰 펼쳐지고 접힌다.
  const hero = full.querySelector<HTMLElement>('.sf-hero');
  const track = gallery.querySelector<HTMLElement>('.sf-gallery-track');
  const source = track?.querySelectorAll('figure')[index]?.querySelector('img')?.src;
  const loaded = Array.from(document.images).find((image) => image.src === source && image.naturalWidth);
  const ratio = loaded ? loaded.naturalWidth / loaded.naturalHeight : FRAME.w / FRAME.h;
  const [from, to] = heroBoxes(ratio, scrolled);
  move(hero, [px(from, u), px(to, u)]);
  move(full.querySelector('.sf-hero-shade'), [{ opacity: 1 }, { opacity: 0 }]);

  // 움직이는 동안은 대표 이미지 한 장만, 다 열린 뒤에는 캐러셀만 보인다.
  if (hero) hero.style.visibility = '';
  if (track) track.style.visibility = 'hidden';
  let active = true;
  const arrive = () => {
    if (!active || closing) return;
    if (track) track.style.visibility = '';
    if (hero) hero.style.visibility = 'hidden';
  };
  Promise.all(animations.map((animation) => animation.finished)).then(arrive, () => {});

  return () => {
    active = false;
    animations.forEach((animation) => animation.cancel());
    if (track) track.style.visibility = '';
    if (hero) hero.style.visibility = '';
  };
}

// Feed의 Summary 카드가 타일들로 갈라지며 Full이 된다.
// 카드의 배경(그라디언트 층)을 타일마다 한 장씩 그대로 비추고, 처음에는 조각들이 빈틈없이 맞붙어 카드 한 장으로 보인다.
// 조각이 타일의 자리·크기·모서리로 갈라져 가는 동안 카드의 배경은 걷히고 타일의 바탕과 글이 드러난다.
// 시간과 곡선은 핸들(handles.ts)과 같아, 핸들과 함께 움직인다.
import { boneLayer } from './bones';
import { easeOut, HANDLE_MS } from './handles';
import { LANDING, landText, morphShape, type Shape } from './sourceMorph';
import { squirclePath } from './squircle';

type Box = { left: number; top: number; width: number; height: number };
type Layer = Box & {
  radius: string;
  background: string;
  size: string;
  position: string;
  repeat: string;
  filter: string;
  opacity: string;
  mask: string;
};

// Feed의 takeFeedCard()가 주는 카드. box는 화면 좌표, width·height와 층의 자리는 카드를 그린 좌표다.
export type CardSnapshot = { box: Box; width: number; height: number; radius: number; layers: Layer[] };

export const SPLIT = {
  delay: 90, // 조각마다 0에서 이만큼까지 늦게, 무작위로 갈라진다.
  loose: 0.3, // 조각이 고른 격자에서 제 박자대로 벗어나는 만큼. 0이면 틈이 모두 같고, 1이면 제각각이다.
  text: 460, // 타일의 글이 올라오기 시작하는 때. 그 전에는 뼈대(bones.ts)가 자리를 보인다.
  bone: { in: 120, after: 80, out: 220, step: 70 }, // 뼈대가 나타나고, 글을 따라 걷히는 시간
  fade: [0.3, 0.85], // 갈라지는 시간 가운데 카드의 배경이 걷히는 구간
  smoothing: { card: 0.6, tile: 0.6 },
  bleed: 0.75, // 맞붙은 조각 사이에 실금이 보이지 않게, 처음에는 이만큼 겹친다(px).
  pill: 27, // 구성 설명 알약의 모서리(440폭 단위)
};

const clamp = (t: number) => Math.min(1, Math.max(0, t));

// 타일의 자리(두 열)를 그대로 옮겨 카드를 빈틈없이 나눈다. 높이는 타일의 비율을 따르고, 카드의 바깥 모서리만 둥글다.
export function partition(card: Box, radius: number, tiles: Box[], middle: number): Shape[] {
  const column = tiles.map((tile) => Number(tile.left + tile.width / 2 >= middle));
  const used = [...new Set(column)].sort();
  const width = card.width / used.length;
  const result: Shape[] = new Array(tiles.length);
  used.forEach((side, at) => {
    const members = tiles
      .map((tile, index) => ({ tile, index }))
      .filter(({ index }) => column[index] === side)
      .sort((a, b) => a.tile.top - b.tile.top);
    const total = members.reduce((sum, { tile }) => sum + tile.height, 0);
    let top = card.top;
    members.forEach(({ tile, index }, row) => {
      const height = (card.height * tile.height) / total;
      const first = row === 0;
      const last = row === members.length - 1;
      const left = at === 0;
      const right = at === used.length - 1;
      result[index] = {
        left: card.left + width * at,
        top,
        width,
        height,
        radii: [
          first && left ? radius : 0,
          first && right ? radius : 0,
          last && right ? radius : 0,
          last && left ? radius : 0,
        ],
        smoothing: SPLIT.smoothing.card,
      };
      top += height;
    });
  });
  return result;
}

// 조각이 지금 비출 카드 배경의 자리. 조각은 처음에 맡은 부분을 계속 지니고, 크기를 따라 함께 늘어난다.
export function slice(card: Box, from: Box, now: Box) {
  const x = now.width / from.width;
  const y = now.height / from.height;
  return { left: (card.left - from.left) * x, top: (card.top - from.top) * y, x, y };
}

// 카드의 배경을 그대로 그린 한 장
function sheet(card: CardSnapshot) {
  const element = document.createElement('div');
  Object.assign(element.style, {
    position: 'absolute',
    width: `${card.width}px`,
    height: `${card.height}px`,
    transformOrigin: '0 0',
    background: '#000',
  });
  card.layers.forEach((layer) => {
    const part = document.createElement('div');
    Object.assign(part.style, {
      position: 'absolute',
      left: `${layer.left}px`,
      top: `${layer.top}px`,
      width: `${layer.width}px`,
      height: `${layer.height}px`,
      borderRadius: layer.radius,
      backgroundImage: layer.background,
      backgroundSize: layer.size,
      backgroundPosition: layer.position,
      backgroundRepeat: layer.repeat,
      filter: layer.filter,
      opacity: layer.opacity,
    });
    part.style.setProperty('-webkit-mask-image', layer.mask);
    part.style.setProperty('mask-image', layer.mask);
    element.append(part);
  });
  return element;
}

// root는 화면, card는 Feed가 넘긴 카드. 돌려주는 함수를 부르면 타일을 원래대로 둔다.
export function splitCard(root: HTMLElement, card: CardSnapshot, random: () => number = Math.random) {
  const screen = root.querySelector<HTMLElement>('.sf')!;
  const unit = screen.clientWidth / 440;
  const all = Array.from(screen.querySelectorAll<HTMLElement>('.sf-cell'));
  // 타일의 등장 모션은 이 전환이 대신한다. 화면 밖의 타일도 나중에 튀어나오지 않게 끈다.
  all.forEach((cell) => (cell.style.animation = 'none'));
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const cells = all
    .map((element) => ({ element, rect: element.getBoundingClientRect() }))
    .filter(({ rect }) => rect.height > 0 && rect.top < screen.clientHeight);
  const middle = screen.getBoundingClientRect().left + screen.clientWidth / 2;
  const starts = partition(card.box, card.radius, cells.map(({ rect }) => rect), middle);

  const pieces = cells.map(({ element, rect }, i) => {
    const radii = element.dataset.radii
      ? (element.dataset.radii.split(',').map((it) => Number(it) * unit) as Shape['radii'])
      : (new Array(4).fill(SPLIT.pill * unit) as Shape['radii']);
    const to: Shape = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      radii,
      smoothing: SPLIT.smoothing.tile,
    };
    // 뼈대는 타일이 제자리에 있을 때의 글 자리를 잰다.
    const skeleton = boneLayer(element);
    const cover = document.createElement('div');
    cover.className = 'sf-split';
    const picture = sheet(card);
    cover.append(picture);
    element.append(cover);
    const { left, top, width, height } = element.style;
    const offset = { left: element.offsetLeft - rect.left, top: element.offsetTop - rect.top };
    element.setAttribute('data-morphing', '');
    return { element, cover, picture, skeleton, from: starts[i], to, offset, delay: random() * SPLIT.delay, kept: { left, top, width, height } };
  });

  // 뼈대는 갈라지며 나타나고, 그 자리의 글이 올라올 때 걷힌다.
  const { bone } = SPLIT;
  let last = 0;
  pieces.forEach(({ skeleton, delay }) =>
    skeleton?.bones.forEach((element, order) => {
      const hold = SPLIT.text + Math.min(order, 5) * bone.step + bone.after;
      const total = hold + bone.out;
      last = Math.max(last, total);
      element.animate(
        [
          { opacity: 0 },
          { opacity: 0, offset: delay / total },
          { opacity: 1, offset: (delay + bone.in) / total },
          { opacity: 1, offset: hold / total },
          { opacity: 0 },
        ],
        { duration: total, fill: 'forwards' },
      );
    }),
  );
  const clearBones = () => pieces.forEach(({ skeleton }) => skeleton?.layer.remove());
  const cleared = window.setTimeout(clearBones, last + 40);

  const targets = pieces.map((piece) => piece.to);
  const slices = pieces.map((piece) => piece.from);
  const draw = (elapsed: number) => {
    // 모임의 역순으로 틈이 고르게 벌어지고, 조각은 거기에서 제 박자만큼만 벗어난다.
    const together = easeOut(clamp((elapsed - SPLIT.delay / 2) / HANDLE_MS));
    const grid = evenOut(targets, slices, middle, 1 - together, MERGE.gap * unit);
    pieces.forEach(({ element, cover, picture, from, to, offset, delay }, i) => {
      const t = clamp((elapsed - delay) / HANDLE_MS);
      const shape = morphShape(grid[i], morphShape(from, to, easeOut(t)), SPLIT.loose);
      const bleed = SPLIT.bleed * (1 - t);
      const now = {
        ...shape,
        left: shape.left - bleed,
        top: shape.top - bleed,
        width: shape.width + bleed * 2,
        height: shape.height + bleed * 2,
      };
      Object.assign(element.style, {
        left: `${now.left + offset.left}px`,
        top: `${now.top + offset.top}px`,
        width: `${now.width}px`,
        height: `${now.height}px`,
        clipPath: `path('${squirclePath(now.width, now.height, now.radii, now.smoothing)}')`,
      });
      // 위의 라임에서 아래 색까지의 흐름이 조각들에 이어진다.
      const part = slice(card.box, from, shape);
      const scale = card.box.width / card.width;
      picture.style.left = `${part.left + bleed}px`;
      picture.style.top = `${part.top + bleed}px`;
      picture.style.transform = `scale(${scale * part.x}, ${scale * part.y})`;
      cover.style.opacity = String(1 - clamp((t - SPLIT.fade[0]) / (SPLIT.fade[1] - SPLIT.fade[0])));
    });
  };

  let frame = 0;
  const rising = pieces.flatMap(({ element }) => landText(element, SPLIT.text));
  const finish = () => {
    cancelAnimationFrame(frame);
    pieces.forEach(({ element, cover, kept }) => {
      cover.remove();
      element.removeAttribute('data-morphing');
      element.style.removeProperty('clip-path');
      Object.assign(element.style, kept);
    });
  };
  const start = performance.now();
  const step = (now: number) => {
    const elapsed = now - start;
    draw(elapsed);
    if (elapsed < HANDLE_MS + SPLIT.delay) frame = requestAnimationFrame(step);
    else finish();
  };
  draw(0);
  frame = requestAnimationFrame(step);
  return () => {
    finish();
    window.clearTimeout(cleared);
    clearBones();
    rising.forEach((animation) => animation.cancel());
  };
}

// --- 갈라짐의 역순: Full의 타일들이 모여 Feed의 Summary 카드가 된다 ---

export const MERGE = {
  handover: 0.75, // 진행이 이만큼이면 Feed가 카드를 겹쳐 올리고, 카드의 글과 알약이 떠오르기 시작한다.
  cover: [0.15, 0.7], // 카드의 배경이 타일을 덮는 구간(갈라질 때 걷히는 구간의 거울)
  gap: 4, // 모이는 동안 타일 사이의 틈(440폭 단위). 진행을 따라 0까지 닫힌다.
  even: 0.35, // 진행이 이만큼이면 어긋나 있던 타일이 두 열의 고른 격자가 된다.
  bones: [0.45, 0.72], // 타일의 글 자리에 남은 뼈대가 걷히는 구간. 카드의 뼈대와 겹치지 않게 handover 전에 걷는다.
  text: 0.3, // 타일의 글이 가라앉는 구간
  others: 0.35, // 대표 이미지와 제목, 바닥 흐림이 걷히는 구간
};
// 타일 밖에서 함께 걷히는 것
const OTHERS = '.sf-hero, .sf-heading, .sf-hero-hit, .sf-top-fade, .sf-blur, .sf-glow, .sf-talk';
const SINKING = `${LANDING}, .sf-summary li`;

const outline = (boxes: Box[]) => ({
  left: Math.min(...boxes.map((it) => it.left)),
  top: Math.min(...boxes.map((it) => it.top)),
  right: Math.max(...boxes.map((it) => it.left + it.width)),
  bottom: Math.max(...boxes.map((it) => it.top + it.height)),
});

// 화면의 타일은 일부러 어긋나게 놓여 있어, 그대로 모으면 틈이 자리마다 달라 보인다.
// 모이는 동안에는 두 열의 바깥선을 맞추고, 가로·세로의 틈을 모두 같은 폭으로 둔다.
export function evenOut(from: Shape[], to: Shape[], middle: number, t: number, gap: number): Shape[] {
  const raw = from.map((shape, i) => morphShape(shape, to[i], t));
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const start = outline(from);
  const end = outline(to);
  const frame = {
    left: mix(start.left, end.left, t),
    top: mix(start.top, end.top, t),
    right: mix(start.right, end.right, t),
    bottom: mix(start.bottom, end.bottom, t),
  };
  const column = from.map((tile) => Number(tile.left + tile.width / 2 >= middle));
  const sides = [...new Set(column)].sort();
  const half = (gap * (1 - t)) / 2;
  const grid = raw.map((shape) => ({ ...shape }));
  sides.forEach((side) => {
    const members = raw
      .map((_, i) => i)
      .filter((i) => column[i] === side)
      .sort((a, b) => from[a].top - from[b].top);
    // 열의 세로 경계: 맞닿는 두 타일의 가운데
    const edges = members.slice(1).map((i, row) => (raw[members[row]].top + raw[members[row]].height + raw[i].top) / 2);
    const center = mix(middle, (end.left + end.right) / 2, t);
    const two = sides.length > 1;
    const left = two && side === sides[1] ? center + half : frame.left;
    const right = two && side === sides[0] ? center - half : frame.right;
    members.forEach((i, row) => {
      const top = row ? edges[row - 1] + half : frame.top;
      const bottom = row < edges.length ? edges[row] - half : frame.bottom;
      Object.assign(grid[i], { left, top, width: right - left, height: bottom - top });
    });
  });
  const u = clamp(t / MERGE.even);
  const k = u * u * (3 - 2 * u);
  return raw.map((shape, i) => morphShape(shape, grid[i], k));
}

// 진행을 정해 주면 그 모습을 그린다. 손가락이 끄는 동안에도, 정한 시간으로 흐를 때에도 같은 길이다.
// seek(0)은 지금의 Full, seek(1)은 Feed의 카드. reset을 부르면 처음의 Full로 되돌린다.
// 조각은 모두 같은 진행으로 움직인다. 그래야 타일 사이의 틈이 어디서나 같은 폭으로 닫힌다.
export function mergeCard(root: HTMLElement, card: CardSnapshot) {
  const screen = root.querySelector<HTMLElement>('.sf')!;
  const unit = screen.clientWidth / 440;
  const measured = Array.from(screen.querySelectorAll<HTMLElement>('.sf-cell')).map((element) => ({
    element,
    rect: element.getBoundingClientRect(),
  }));
  const seen = ({ rect }: (typeof measured)[number]) =>
    rect.height > 0 && rect.bottom > 0 && rect.top < screen.clientHeight;
  const cells = measured.filter(seen);
  const middle = screen.getBoundingClientRect().left + screen.clientWidth / 2;
  const ends = partition(card.box, card.radius, cells.map(({ rect }) => rect), middle);

  // 손댄 요소의 처음 모습
  const kept = new Map<HTMLElement, string | null>();
  const keep = (element: HTMLElement) => {
    if (!kept.has(element)) kept.set(element, element.getAttribute('style'));
    return element;
  };

  const pieces = cells.map(({ element, rect }, i) => {
    const radii = element.dataset.radii
      ? (element.dataset.radii.split(',').map((it) => Number(it) * unit) as Shape['radii'])
      : (new Array(4).fill(SPLIT.pill * unit) as Shape['radii']);
    const from: Shape = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      radii,
      smoothing: SPLIT.smoothing.tile,
    };
    keep(element).style.animation = 'none';
    const offset = { left: element.offsetLeft - rect.left, top: element.offsetTop - rect.top };
    const skeleton = boneLayer(element); // 글이 가라앉기 전의 자리를 잰다.
    const cover = document.createElement('div');
    cover.className = 'sf-split';
    cover.style.opacity = '0';
    const picture = sheet(card);
    cover.append(picture);
    const text = Array.from(element.querySelectorAll<HTMLElement>(SINKING)).map(keep);
    element.append(cover);
    element.setAttribute('data-morphing', '');
    return { element, cover, picture, skeleton, text, from, to: ends[i], offset };
  });
  const starts = pieces.map((piece) => piece.from);
  const others = [
    ...Array.from(root.querySelectorAll<HTMLElement>(OTHERS)),
    ...measured.filter((it) => !seen(it)).map(({ element }) => element),
  ].map((element) => {
    keep(element).style.animation = 'none';
    return { element, opacity: Number(getComputedStyle(element).opacity) };
  });

  const fade = (element: HTMLElement, k: number, opacity = 1) => {
    element.style.opacity = String(opacity * (1 - k));
    element.style.filter = k > 0 ? `blur(${6 * k * unit}px)` : '';
  };

  const seek = (p: number) => {
    const t = clamp(p);
    const shapes = evenOut(starts, ends, middle, t, MERGE.gap * unit);
    pieces.forEach(({ element, cover, picture, skeleton, text, from, to, offset }, i) => {
      const shape = shapes[i];
      const bleed = SPLIT.bleed * t;
      const now = {
        left: shape.left - bleed,
        top: shape.top - bleed,
        width: shape.width + bleed * 2,
        height: shape.height + bleed * 2,
      };
      Object.assign(element.style, {
        left: `${now.left + offset.left}px`,
        top: `${now.top + offset.top}px`,
        width: `${now.width}px`,
        height: `${now.height}px`,
        // 타일 안쪽의 자르기는 모이는 동안 꺼 두므로, 처음부터 여기에서 자른다. 비우면 모서리가 각진다.
        clipPath: `path('${squirclePath(now.width, now.height, shape.radii, shape.smoothing)}')`,
      });
      // 타일의 바탕이 커진 상자를 끝까지 덮게 한다.
      element.style.setProperty('--grow-x', String(now.width / from.width));
      element.style.setProperty('--grow-y', String(now.height / from.height));
      const part = slice(card.box, to, shape);
      const scale = card.box.width / card.width;
      picture.style.left = `${part.left + bleed}px`;
      picture.style.top = `${part.top + bleed}px`;
      picture.style.transform = `scale(${scale * part.x}, ${scale * part.y})`;
      cover.style.opacity = String(clamp((t - MERGE.cover[0]) / (MERGE.cover[1] - MERGE.cover[0])));
      text.forEach((it) => fade(it, clamp(t / MERGE.text)));
      if (skeleton) {
        const [from, until] = MERGE.bones;
        skeleton.layer.style.opacity = String(clamp(t / MERGE.text) * (1 - clamp((t - from) / (until - from))));
      }
    });
    others.forEach(({ element, opacity }) => fade(element, clamp(p / MERGE.others), opacity));
  };

  const reset = () => {
    pieces.forEach(({ element, cover, skeleton }) => {
      cover.remove();
      skeleton?.layer.remove();
      element.removeAttribute('data-morphing');
    });
    kept.forEach((style, element) => {
      // 등장 모션은 다시 재생하지 않는다(처음의 style로 돌리면 animation이 되살아난다).
      if (style === null) element.removeAttribute('style');
      else element.setAttribute('style', style);
      if (element.matches('.sf-cell, .sf-hero, .sf-glow')) element.style.animation = 'none';
    });
  };

  seek(0); // 붙이자마자 지금 모습을 그려, 한 프레임도 각지지 않게 한다.
  return { seek, reset };
}

// 진행을 from에서 to까지 핸들과 같은 곡선으로 흘린다. 돌려주는 함수를 부르면 멈춘다.
export function glide(from: number, to: number, draw: (p: number) => void, done: () => void) {
  const ms = HANDLE_MS * (0.45 + 0.55 * Math.abs(to - from));
  const start = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const t = clamp((now - start) / ms);
    draw(t === 1 ? to : from + (to - from) * easeOut(t));
    if (t < 1) frame = requestAnimationFrame(step);
    else done();
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

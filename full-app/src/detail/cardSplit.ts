// Feed의 Summary 카드가 타일들로 갈라지며 Full이 되고(splitCard), 타일들이 모여 다시 카드가 된다(mergeCard).
//
// 움직이는 것은 속이 빈 "조각"이다. 조각마다 화면에 고정된 한 장의 그라디언트(field.ts)를 제 모양만큼 비춘다.
// 카드와 타일은 같은 그라디언트이므로, 조각은 어느 순간에도 둘과 이어진다.
// 글과 이미지가 든 실제 타일은 자리를 다시 계산하지 않고 transform으로 조각을 따라가며 겹쳐 바뀐다.
// 카드의 배경을 조각마다 복사하거나 타일의 크기를 매 프레임 바꾸면 폰에서 끊긴다.
// 시간과 곡선은 핸들(handles.ts)과 같아, 핸들과 함께 움직인다.
import { boneLayer, CHIPS } from './bones';
import { easeOut, HANDLE_MS } from './handles';
import { GRID_LEFT, GRID_TOP } from './layout';
import { landText, morphShape, type Shape } from './sourceMorph';
import { squirclePath } from './squircle';

type Box = { left: number; top: number; width: number; height: number };

// Feed의 takeFeedCard()가 주는 카드. box는 화면 좌표, width·height는 카드를 그린 좌표다.
export type CardSnapshot = { box: Box; width: number; height: number; radius: number };

// 그라디언트 그림(412×1100)이 화면에 놓인 자리
export type Field = Box;
const FIELD = { w: 412, h: 1100, card: { w: 384, h: 610, left: -10 } };

// Feed의 카드에 그라디언트가 놓인 자리(spotial-card.js의 paintField와 같은 배치)
export function cardField(card: Pick<CardSnapshot, 'box' | 'width' | 'height'>): Field {
  const scale = card.box.width / card.width;
  return {
    left: card.box.left + FIELD.card.left * scale,
    top: card.box.top,
    width: FIELD.w * scale,
    height: (FIELD.h * scale * card.height) / FIELD.card.h,
  };
}

export const SPLIT = {
  delay: 90, // 조각마다 0에서 이만큼까지 늦게, 무작위로 갈라진다.
  loose: 0.3, // 조각이 고른 격자에서 제 박자대로 벗어나는 만큼. 0이면 틈이 모두 같고, 1이면 제각각이다.
  text: 460, // 타일의 글이 올라오기 시작하는 때. 그 전에는 뼈대(bones.ts)가 자리를 보인다.
  bone: { in: 120, after: 80, out: 220, step: 70 }, // 뼈대가 나타나고, 글을 따라 걷히는 시간
  chip: { delay: [150, 340], duration: 340, lift: 12 }, // 분류칩과 알약은 글보다 먼저, 제각각의 때에 올라온다.
  show: 0.12, // 갈라지는 시간 가운데 이때부터 실제 타일이 조각 아래에 놓인다.
  fade: [0.15, 0.5], // 조각의 그라디언트가 걷혀 타일(과 칩)이 드러나는 구간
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

// 조각이 놓이는 층과, 타일이 지금 비추는 그라디언트의 자리
function stage(root: HTMLElement) {
  const screen = root.querySelector<HTMLElement>('.sf')!;
  const frame = screen.getBoundingClientRect();
  const unit = screen.clientWidth / 440;
  const scrolled = screen.querySelector<HTMLElement>('.sf-scroll')?.scrollTop ?? 0;
  const field: Field = {
    left: frame.left + GRID_LEFT * unit,
    top: frame.top + GRID_TOP * unit - scrolled,
    width: FIELD.w * unit,
    height: FIELD.h * unit,
  };
  const layer = document.createElement('div');
  layer.className = 'sf-ghosts';
  screen.append(layer);
  const middle = frame.left + screen.clientWidth / 2;
  return { screen, frame, unit, field, layer, middle };
}

function measure(element: HTMLElement, unit: number) {
  const rect = element.getBoundingClientRect();
  const radii = element.dataset.radii
    ? (element.dataset.radii.split(',').map((it) => Number(it) * unit) as Shape['radii'])
    : (new Array(4).fill(SPLIT.pill * unit) as Shape['radii']);
  const shape: Shape = {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    radii,
    smoothing: SPLIT.smoothing.tile,
  };
  return shape;
}

// 타일 하나를 따라가는 조각. 안에는 그라디언트(fill)와 뼈대가 들어간다.
function ghost(layer: HTMLElement) {
  const element = document.createElement('div');
  element.className = 'sf-ghost';
  const fill = document.createElement('div');
  fill.className = 'sf-ghost-fill';
  element.append(fill);
  layer.append(element);
  return { element, fill };
}

// 조각과 타일을 shape의 자리에 둔다. 타일은 처음 자리(rest)에서 transform으로만 옮긴다.
function place(
  piece: { element: HTMLElement; fill: HTMLElement },
  cell: HTMLElement,
  rest: Box,
  shape: Shape,
  field: Field,
  frame: Box,
  bleed: number,
) {
  const left = shape.left - bleed;
  const top = shape.top - bleed;
  const width = shape.width + bleed * 2;
  const height = shape.height + bleed * 2;
  piece.element.style.transform = `translate(${left - frame.left}px, ${top - frame.top}px)`;
  piece.element.style.width = `${width}px`;
  piece.element.style.height = `${height}px`;
  piece.element.style.clipPath = `path('${squirclePath(width, height, shape.radii, shape.smoothing)}')`;
  piece.fill.style.backgroundPosition = `${field.left - left}px ${field.top - top}px`;
  piece.fill.style.backgroundSize = `${field.width}px ${field.height}px`;
  // 가로 비율로만 줄여 글과 그림이 눌리지 않게 하고, 조각보다 아래로 넘치는 부분은 잘라 낸다.
  const follow = followCell(rest, shape);
  cell.style.transform = `translate(${follow.x}px, ${follow.y}px) scale(${follow.scale})`;
  cell.style.clipPath = follow.cut > 0.5 ? `inset(0 0 ${follow.cut}px 0 round ${shape.radii[2] / follow.scale}px)` : '';
}

// 처음 자리(rest)의 타일이 shape을 따라갈 때의 이동, 배율, 아래에서 잘라 낼 높이(타일의 좌표)
export function followCell(rest: Box, shape: Box) {
  const scale = shape.width / rest.width;
  return {
    x: shape.left - rest.left,
    y: shape.top - rest.top,
    scale,
    cut: Math.max(0, rest.height - shape.height / scale),
  };
}

const rest = (cell: HTMLElement) => {
  cell.removeAttribute('data-gliding');
  cell.style.removeProperty('transform');
  cell.style.removeProperty('transform-origin');
  cell.style.removeProperty('clip-path');
  cell.style.removeProperty('visibility');
  cell.style.removeProperty('opacity');
};

const glideCell = (cell: HTMLElement) => {
  cell.setAttribute('data-gliding', '');
  cell.style.transformOrigin = '0 0';
};

// root는 화면, card는 Feed가 넘긴 카드. 돌려주는 함수를 부르면 타일을 원래대로 둔다.
export function splitCard(root: HTMLElement, card: CardSnapshot, random: () => number = Math.random) {
  const all = Array.from(root.querySelectorAll<HTMLElement>('.sf .sf-cell'));
  // 타일의 등장 모션은 이 전환이 대신한다. 화면 밖의 타일도 나중에 튀어나오지 않게 끈다.
  all.forEach((cell) => (cell.style.animation = 'none'));
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const { screen, frame, unit, field, layer, middle } = stage(root);
  const cells = all
    .map((cell) => ({ cell, to: measure(cell, unit) }))
    .filter(({ to }) => to.height > 0 && to.top < screen.clientHeight);
  const starts = partition(card.box, card.radius, cells.map(({ to }) => to), middle);
  const from = cardField(card);

  const pieces = cells.map(({ cell, to }, i) => {
    const piece = ghost(layer);
    // 뼈대는 타일이 제자리에 있을 때의 글 자리를 잰다.
    const skeleton = boneLayer(cell, piece.element);
    glideCell(cell);
    return { ...piece, cell, to, from: starts[i], skeleton, delay: random() * SPLIT.delay };
  });

  // 뼈대는 갈라지며 나타나고, 그 자리의 글이 올라올 때 걷힌다.
  const { bone } = SPLIT;
  let last = HANDLE_MS + SPLIT.delay;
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

  const targets = pieces.map((piece) => piece.to);
  const slices = pieces.map((piece) => piece.from);
  const draw = (elapsed: number) => {
    // 모임의 역순으로 틈이 고르게 벌어지고, 조각은 거기에서 제 박자만큼만 벗어난다.
    const together = easeOut(clamp((elapsed - SPLIT.delay / 2) / HANDLE_MS));
    const grid = evenOut(targets, slices, middle, 1 - together, MERGE.gap * unit);
    const wash = morphShape(
      { ...from, radii: [0, 0, 0, 0], smoothing: 0 },
      { ...field, radii: [0, 0, 0, 0], smoothing: 0 },
      together,
    );
    pieces.forEach((piece, i) => {
      const t = clamp((elapsed - piece.delay) / HANDLE_MS);
      const shape = morphShape(grid[i], morphShape(piece.from, piece.to, easeOut(t)), SPLIT.loose);
      place(piece, piece.cell, piece.to, shape, wash, frame, SPLIT.bleed * (1 - t));
      piece.cell.style.visibility = t < SPLIT.show ? 'hidden' : '';
      piece.fill.style.opacity = String(1 - clamp((t - SPLIT.fade[0]) / (SPLIT.fade[1] - SPLIT.fade[0])));
    });
  };

  let frameId = 0;
  // 분류칩이 먼저 제각각 올라오고, 글은 뼈대 자리에 뒤따라 올라온다.
  const { chip } = SPLIT;
  const rising = pieces.flatMap(({ cell }) => [
    ...Array.from(cell.querySelectorAll<HTMLElement>(CHIPS)).map((element) =>
      element.animate([{ opacity: 0, translate: `0 ${chip.lift * unit}px`, scale: '0.9', offset: 0 }], {
        delay: chip.delay[0] + random() * (chip.delay[1] - chip.delay[0]),
        duration: chip.duration,
        easing: 'cubic-bezier(0.16, 0.84, 0.3, 1)',
        fill: 'backwards',
      }),
    ),
    ...landText(cell, SPLIT.text, CHIPS),
  ]);
  const finish = () => {
    cancelAnimationFrame(frameId);
    pieces.forEach(({ cell, fill }) => {
      rest(cell);
      fill.style.opacity = '0';
    });
  };
  const scroll = screen.querySelector<HTMLElement>('.sf-scroll');
  const clear = () => {
    window.clearTimeout(cleared);
    scroll?.removeEventListener('scroll', clear);
    layer.remove();
  };
  const cleared = window.setTimeout(clear, last + 40);

  const start = performance.now();
  const step = (now: number) => {
    const elapsed = now - start;
    draw(elapsed);
    if (elapsed < HANDLE_MS + SPLIT.delay) frameId = requestAnimationFrame(step);
    else {
      finish();
      // 뼈대는 화면에 고정되어 있어, 스크롤하면 바로 걷는다.
      scroll?.addEventListener('scroll', clear, { passive: true });
    }
  };
  draw(0);
  frameId = requestAnimationFrame(step);
  return () => {
    finish();
    clear();
    rising.forEach((animation) => animation.cancel());
  };
}

// --- 갈라짐의 역순: Full의 타일들이 모여 Feed의 Summary 카드가 된다 ---

export const MERGE = {
  handover: 0.6, // 조각이 서로 붙는 때. Feed가 카드를 겹쳐 올리고, 알약이 바로 떠오르기 시작한다.
  cover: 0.35, // 이만큼 가는 동안 조각이 타일(글과 이미지) 위를 덮는다. 다 덮으면 타일은 그리지 않는다.
  gap: 4, // 모이는 동안 타일 사이의 틈(440폭 단위). 진행을 따라 0까지 닫힌다.
  even: 0.35, // 진행이 이만큼이면 어긋나 있던 타일이 두 열의 고른 격자가 된다.
  bone: 0.15, // 뼈대가 이만큼 가는 동안 나타난다.
  bones: [0.5, 0.66], // 뼈대가 걷히는 구간. 카드가 올라오며 카드의 뼈대가 이어받는다.
  others: 0.35, // 대표 이미지와 제목이 걷히는 구간
};
// 타일 밖에서 함께 걷히는 것
const OTHERS = '.sf-hero, .sf-heading, .sf-hero-hit, .sf-talk';
// 뒤가 바뀔 때마다 다시 흐려야 해 폰에서 무거운 것. 모이기 시작하면 바로 치운다.
const HEAVY = '.sf-blur, .sf-top-fade, .sf-glow';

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
  const { screen, frame, unit, field, layer, middle } = stage(root);
  const measured = Array.from(screen.querySelectorAll<HTMLElement>('.sf-cell')).map((cell) => ({
    cell,
    from: measure(cell, unit),
  }));
  const seen = ({ from }: (typeof measured)[number]) =>
    from.height > 0 && from.top + from.height > 0 && from.top < screen.clientHeight;
  const cells = measured.filter(seen);
  const ends = partition(card.box, card.radius, cells.map(({ from }) => from), middle);
  const to = cardField(card);

  // 손댄 요소의 처음 모습
  const kept = new Map<HTMLElement, string | null>();
  const keep = (element: HTMLElement) => {
    if (!kept.has(element)) kept.set(element, element.getAttribute('style'));
    return element;
  };

  const pieces = cells.map(({ cell, from }, i) => {
    keep(cell).style.animation = 'none';
    const piece = ghost(layer);
    const skeleton = boneLayer(cell, piece.element); // 타일이 제자리에 있을 때의 글 자리를 잰다.
    glideCell(cell);
    return { ...piece, cell, skeleton, from, to: ends[i] };
  });
  const starts = pieces.map((piece) => piece.from);
  const others = [
    ...Array.from(root.querySelectorAll<HTMLElement>(OTHERS)),
    ...measured.filter((it) => !seen(it)).map(({ cell }) => cell),
  ].map((element) => {
    keep(element).style.animation = 'none';
    return { element, opacity: Number(getComputedStyle(element).opacity) };
  });
  root.querySelectorAll<HTMLElement>(HEAVY).forEach((element) => (keep(element).style.visibility = 'hidden'));

  const seek = (p: number) => {
    const t = clamp(p);
    const shapes = evenOut(starts, ends, middle, t, MERGE.gap * unit);
    const wash = morphShape(
      { ...field, radii: [0, 0, 0, 0], smoothing: 0 },
      { ...to, radii: [0, 0, 0, 0], smoothing: 0 },
      t,
    );
    const cover = clamp(t / MERGE.cover);
    const [gone, until] = MERGE.bones;
    const bone = clamp(t / MERGE.bone) * (1 - clamp((t - gone) / (until - gone)));
    pieces.forEach((piece, i) => {
      place(piece, piece.cell, piece.from, shapes[i], wash, frame, SPLIT.bleed * t);
      piece.fill.style.opacity = String(cover);
      piece.cell.style.visibility = cover >= 1 ? 'hidden' : '';
      if (piece.skeleton) piece.skeleton.layer.style.opacity = String(bone);
    });
    const away = clamp(t / MERGE.others);
    others.forEach(({ element, opacity }) => {
      element.style.opacity = String(opacity * (1 - away));
      element.style.visibility = away >= 1 ? 'hidden' : '';
    });
  };

  const reset = () => {
    layer.remove();
    pieces.forEach(({ cell }) => rest(cell));
    kept.forEach((style, element) => {
      // 등장 모션은 다시 재생하지 않는다(처음의 style로 돌리면 animation이 되살아난다).
      if (style === null) element.removeAttribute('style');
      else element.setAttribute('style', style);
      if (element.matches('.sf-cell, .sf-hero, .sf-glow')) element.style.animation = 'none';
    });
  };

  seek(0); // 붙이자마자 지금 모습을 그려, 한 프레임도 비지 않게 한다.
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

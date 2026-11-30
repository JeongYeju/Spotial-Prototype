// Feed의 Summary 카드가 타일들로 갈라지며 Full이 된다.
// 카드의 배경(그라디언트 층)을 타일마다 한 장씩 그대로 비추고, 처음에는 조각들이 빈틈없이 맞붙어 카드 한 장으로 보인다.
// 조각이 타일의 자리·크기·모서리로 갈라져 가는 동안 카드의 배경은 걷히고 타일의 바탕과 글이 드러난다.
// 시간과 곡선은 핸들(handles.ts)과 같아, 핸들과 함께 움직인다.
import { easeOut, HANDLE_MS } from './handles';
import { landText, morphShape, type Shape } from './sourceMorph';
import { squirclePath } from './squircle';

type Box = { left: number; top: number; width: number; height: number };
type Layer = Box & { radius: string; background: string; filter: string; opacity: string; mask: string };

// Feed의 takeFeedCard()가 주는 카드. box는 화면 좌표, width·height와 층의 자리는 카드를 그린 좌표다.
export type CardSnapshot = { box: Box; width: number; height: number; radius: number; layers: Layer[] };

export const SPLIT = {
  delay: 90, // 조각마다 0에서 이만큼까지 늦게, 무작위로 갈라진다.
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
    const cover = document.createElement('div');
    cover.className = 'sf-split';
    const picture = sheet(card);
    cover.append(picture);
    element.append(cover);
    const { left, top, width, height } = element.style;
    const offset = { left: element.offsetLeft - rect.left, top: element.offsetTop - rect.top };
    element.setAttribute('data-morphing', '');
    return { element, cover, picture, from: starts[i], to, offset, delay: random() * SPLIT.delay, kept: { left, top, width, height } };
  });

  const draw = (elapsed: number) => {
    pieces.forEach(({ element, cover, picture, from, to, offset, delay }) => {
      const t = clamp((elapsed - delay) / HANDLE_MS);
      const shape = morphShape(from, to, easeOut(t));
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
  const rising = pieces.flatMap(({ element }) => landText(element));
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
    rising.forEach((animation) => animation.cancel());
  };
}

// 글과 칩이 놓일 자리의 뼈대(스켈레톤). 타일이 갈라지고 모이는 동안 보이고, 글이 올라오면 걷힌다.
// 타일의 크기를 따라가도록 자리를 타일에 대한 비율로 적는다.
// 모양은 피그마 "Spotlight (Full), Skeleton"(230:13): 막대는 글자를 살짝 덮는 높이이고,
// 바탕색을 밝히는 옅은 흰색(스크리닝)이라 어느 타일에서나 그 색을 따른다. 제목은 짙고 작은 글은 옅다.
type Box = { left: number; top: number; width: number; height: number };

const BONES =
  '.sf-chip, .sf-title, .sf-meta, .sf-note-quote, .sf-note-from, .sf-row dt, .sf-row dd, ' +
  '.sf-quote p, .sf-memo-title, .sf-memo li, .sf-summary li, .sf-play';
const ROUND = '.sf-chip, .sf-summary li, .sf-play'; // 알약과 단추는 둥글게, 글은 모서리만 살짝
const SMALL = '.sf-meta, .sf-note-from, .sf-row dd, .sf-memo li, .sf-summary li'; // 더 옅게 그리는 작은 글과 넓은 알약
const COVER = 1.02; // 막대의 높이는 글자 크기의 이만큼(글자를 살짝 덮는다)
const APART = 2; // 줄이 붙어 있어도 막대 사이에 남기는 틈(px)

// 글 막대의 높이. pitch는 같은 글 안에서 줄 사이의 거리이며, 한 줄이면 없다.
export const barHeight = (fontSize: number, pitch?: number) =>
  Math.min(fontSize * COVER, pitch ? pitch - APART : Infinity);

// 같은 줄에 놓인 조각들을 한 상자로 묶는다.
export function lineBoxes(rects: Box[]): Box[] {
  const lines: Box[] = [];
  rects
    .filter((it) => it.width > 0 && it.height > 0)
    .forEach((rect) => {
      const middle = rect.top + rect.height / 2;
      const line = lines.find((it) => middle > it.top && middle < it.top + it.height);
      if (!line) {
        lines.push({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
        return;
      }
      const right = Math.max(line.left + line.width, rect.left + rect.width);
      const bottom = Math.max(line.top + line.height, rect.top + rect.height);
      line.left = Math.min(line.left, rect.left);
      line.top = Math.min(line.top, rect.top);
      line.width = right - line.left;
      line.height = bottom - line.top;
    });
  return lines;
}

// 타일이 제자리에 있을 때 불러, 그 모습의 뼈대를 host(타일을 따라가는 조각)에 붙인다.
export function boneLayer(cell: HTMLElement, host: HTMLElement = cell) {
  const box = cell.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const layer = document.createElement('div');
  layer.className = 'sf-bones';
  const bones: HTMLElement[] = [];
  const share = (value: number, whole: number) => `${(value / whole) * 100}%`;

  cell.querySelectorAll<HTMLElement>(BONES).forEach((element) => {
    const round = element.matches(ROUND);
    let rects: Box[];
    if (round) rects = [element.getBoundingClientRect()];
    else {
      const range = document.createRange();
      range.selectNodeContents(element);
      rects = lineBoxes(Array.from(range.getClientRects()));
    }
    const fontSize = parseFloat(getComputedStyle(element).fontSize) || 16;
    const pitch = rects.length > 1 ? rects[1].top - rects[0].top : undefined;
    rects.forEach((rect) => {
      // 옆으로 넘겨 둔 쪽의 글은 타일 밖에 있으므로 뺀다.
      const x = rect.left + rect.width / 2;
      if (rect.width < 4 || rect.height < 4 || x < box.left || x > box.left + box.width) return;
      const height = round ? rect.height : barHeight(fontSize, pitch);
      const bone = document.createElement('i');
      if (round) bone.dataset.round = '';
      if (element.matches(SMALL)) bone.dataset.small = '';
      Object.assign(bone.style, {
        left: share(rect.left - box.left, box.width),
        top: share(rect.top + (rect.height - height) / 2 - box.top, box.height),
        width: share(rect.width, box.width),
        height: share(height, box.height),
      });
      layer.append(bone);
      bones.push(bone);
    });
  });
  host.append(layer);
  return { layer, bones };
}

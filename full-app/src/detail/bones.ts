// 글과 칩이 놓일 자리의 뼈대(스켈레톤). 타일이 갈라지고 모이는 동안 보이고, 글이 올라오면 걷힌다.
// 타일의 크기를 따라가도록 자리를 타일에 대한 비율로 적는다.
type Box = { left: number; top: number; width: number; height: number };

const BONES =
  '.sf-chip, .sf-title, .sf-meta, .sf-note-quote, .sf-note-from, .sf-row dt, .sf-row dd, ' +
  '.sf-quote p, .sf-memo-title, .sf-memo li, .sf-summary li, .sf-play';
const ROUND = '.sf-chip, .sf-summary li, .sf-play'; // 알약과 단추는 둥글게, 글은 모서리만 살짝
const BAR = 0.66; // 글 한 줄의 높이 가운데 막대가 차지하는 만큼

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

// 타일이 제자리에 있을 때 불러, 그 모습의 뼈대를 타일에 붙인다.
export function boneLayer(cell: HTMLElement) {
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
    rects.forEach((rect) => {
      // 옆으로 넘겨 둔 쪽의 글은 타일 밖에 있으므로 뺀다.
      const x = rect.left + rect.width / 2;
      if (rect.width < 4 || rect.height < 4 || x < box.left || x > box.left + box.width) return;
      const height = round ? rect.height : rect.height * BAR;
      const bone = document.createElement('i');
      if (round) bone.dataset.round = '';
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
  cell.append(layer);
  return { layer, bones };
}

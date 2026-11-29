// 바닥의 흰 빛(Figma 1:2503 "Vector 146466"). 왼쪽은 낮게 시작해 가운데가 처지고 오른쪽이 솟는 비대칭 형태다.
// Figma의 위쪽 진행형 흐림은 SVG 내보내기에 담기지 않아 경계가 선으로 보였으므로, 캔버스에서 계산해 그린다.
export const GLOW = { w: 640.82, h: 249.33 };

type Point = [number, number];

// 윗변(노드 좌표). 두 개의 3차 곡선.
const TOP: Point[][] = [
  [[0, 45.356], [141.859, 99.803], [193.487, 119.679], [319.834, 119.679]],
  [[319.834, 119.679], [476.103, 119.679], [506, 0], [640.82, 0]],
];

const cubic = (a: number, b: number, c: number, d: number, t: number) =>
  (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;

const SAMPLES = TOP.flatMap(([a, b, c, d]) =>
  Array.from({ length: 65 }, (_, i): Point => {
    const t = i / 64;
    return [cubic(a[0], b[0], c[0], d[0], t), cubic(a[1], b[1], c[1], d[1], t)];
  }),
);

export function topEdge(x: number) {
  const next = SAMPLES.findIndex(([sx]) => sx >= x);
  if (next <= 0) return next === 0 ? SAMPLES[0][1] : SAMPLES.at(-1)![1];
  const [x0, y0] = SAMPLES[next - 1];
  const [x1, y1] = SAMPLES[next];
  return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

const clamp = (t: number) => Math.min(1, Math.max(0, t));

// 흐리기 전의 빛(검은 바탕 위에서 보이는 흰색의 세기, 0~1). 윗변 바깥은 0.
function sharp(x: number, y: number) {
  if (y < topEdge(x)) return 0;
  // 흰 방사 그라디언트: 가운데 투명 → 바깥 흰색
  const white = clamp(Math.hypot((x - 320.7) / 426.47, (y - 129.8) / 54.25));
  // 그 위의 검은 선형 그라디언트 두 겹(위가 진하다)
  const shade = clamp((y - 45.13) / 132.85) * (1 - 0.8 * (1 - clamp((y - 54.31) / 184)));
  return white * shade;
}

const SOFTEST = 50; // Figma의 흐림 100(표준편차 50)
const LEAST = 12; // 아래쪽에도 조금 남겨, 밝아지는 띠가 선처럼 보이지 않게 한다.

// 진행형 흐림: y 95 위에서 가장 크고 162까지 줄어든다.
const sigmaAt = (y: number) => Math.max(LEAST, SOFTEST * (1 - clamp((y - 95) / 66.8)));

const STEP = 2; // 계산 격자(노드 좌표 2칸에 한 점)
const FADE = 90; // 이미지의 위 끝은 반드시 0이 되게, 이 높이에 걸쳐 서서히 연다.

const ease = (t: number) => t * t * (3 - 2 * t);

function kernel(sigma: number) {
  const reach = Math.ceil((sigma * 2.6) / STEP);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-(((i - reach) * STEP) ** 2) / (2 * sigma ** 2)));
  const total = weights.reduce((sum, w) => sum + w, 0);
  return { reach, weights: weights.map((w) => w / total) };
}

// 흐린 빛의 격자. 세로, 가로 순서로 줄마다 다른 세기의 흐림을 건다. 화면 밖 가장자리는 같은 값이 이어진다.
export function glowGrid() {
  const columns = Math.ceil(GLOW.w / STEP);
  const rows = Math.ceil(GLOW.h / STEP);
  const source = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      source[row * columns + column] = sharp((column + 0.5) * STEP, (row + 0.5) * STEP);
    }
  }
  const down = new Float32Array(columns * rows);
  const values = new Float32Array(columns * rows);
  const kernels = Array.from({ length: rows }, (_, row) => kernel(sigmaAt((row + 0.5) * STEP)));
  kernels.forEach(({ reach, weights }, row) => {
    for (let column = 0; column < columns; column += 1) {
      let sum = 0;
      for (let k = -reach; k <= reach; k += 1) {
        const from = Math.min(rows - 1, row + k);
        if (from >= 0) sum += source[from * columns + column] * weights[k + reach];
      }
      down[row * columns + column] = sum;
    }
  });
  kernels.forEach(({ reach, weights }, row) => {
    for (let column = 0; column < columns; column += 1) {
      let sum = 0;
      for (let k = -reach; k <= reach; k += 1) {
        sum += down[row * columns + Math.min(columns - 1, Math.max(0, column + k))] * weights[k + reach];
      }
      values[row * columns + column] = sum * ease(clamp((row * STEP) / FADE));
    }
  });
  return { columns, rows, step: STEP, values };
}

let cached = { image: '', tail: '' };

// 흰색의 투명도 이미지. 어두운 바탕에서 띠가 생기지 않게 아주 약한 잡음을 섞는다.
// tail은 이미지의 맨 아랫줄. 키보드 뒤까지 빛을 같은 색으로 이어 붙일 때 늘여 쓴다.
export function glowImage(color: string) {
  if (cached.image) return cached;
  const { columns, rows, values } = glowGrid();
  const canvas = document.createElement('canvas');
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext('2d');
  if (!context) return cached;
  const image = context.createImageData(columns, rows);
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  values.forEach((value, i) => {
    const alpha = value * 255;
    image.data.set([rgb[0], rgb[1], rgb[2], alpha > 0.5 ? alpha + Math.random() - 0.5 : 0], i * 4);
  });
  context.putImageData(image, 0, 0);
  const row = document.createElement('canvas');
  row.width = columns;
  row.height = 1;
  row.getContext('2d')?.drawImage(canvas, 0, rows - 1, columns, 1, 0, 0, columns, 1);
  cached = { image: canvas.toDataURL(), tail: row.toDataURL() };
  return cached;
}

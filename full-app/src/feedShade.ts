// 키보드가 올라온 Feed·Summary의 입력창 뒤에 까는 어두운 그라디언트(피그마 260:1487).
// 가운데가 아래로 파인 윗선의 검정이며, 위로 갈수록 크게 흐려진다. 아이폰은 큰 SVG 필터를 제대로
// 그리지 못하므로, 흐림까지 작은 그림에 미리 그려 늘려 쓴다.
// 좌표는 피그마에서 내보낸 440×818(프레임의 y 138부터 956까지)이다.
export const SHADE = { width: 440, height: 818, keyboardTop: 391 }; // keyboardTop: 키보드 윗선(프레임 y529)

const OUTLINE =
  'M560.652 900H-120.653V100C-120.653 100 -114.131 100 -90.5 100C-66.8691 100 -25.077 100 1.99997 171.076' +
  'C35.7389 259.64 111.128 344.385 230.67 344.385C438 344.385 401.5 201.423 560.652 158.779Z';

const clamp = (v: number) => Math.min(1, Math.max(0, v));

// 외곽선 안의 진하기: 위에서 내려오는 선형(300.86 → 623.1)과, 가운데가 비는 타원형을 겹친다.
// 키보드 뒤(600 아래)는 흰 빛이 비치지 않게 검게 채운다.
export function shadeAlpha(x: number, y: number) {
  const linear = clamp(1 - (y - 300.86) / 322.24);
  const radial = clamp(Math.hypot((x - 220.285) / 392, (y - 521.948) / 229.026));
  const painted = linear + radial * (1 - linear);
  return Math.max(painted, clamp((y - 600) / 60));
}

// 위(100)에서 가장 크고(표준편차 50) 아래(751)로 갈수록 사라지는 흐림
export const shadeSigma = (y: number) => 50 * clamp(1 - (y - 100) / 651);

const SCALE = 0.25;
const MARGIN = 124; // 흐림이 가장자리에서 옅어지지 않게 좌우로 더 그리는 폭
const SIGMAS = [0, 12.5, 25, 37.5, 50];

// 상자 흐림 세 번으로 가우시안에 가깝게
function blur(source: Float32Array, width: number, height: number, sigma: number) {
  const radius = Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2);
  if (radius < 1) return source;
  let from = Float32Array.from(source);
  let to = new Float32Array(from.length);
  const pass = (lines: number, length: number, step: number, stride: number) => {
    for (let line = 0; line < lines; line++) {
      const base = line * stride;
      const at = (i: number) => from[base + Math.min(length - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        to[base + i * step] = sum / (radius * 2 + 1);
        sum += at(i + radius + 1) - at(i - radius);
      }
    }
    [from, to] = [to, from];
  };
  for (let n = 0; n < 3; n++) {
    pass(height, width, 1, width);
    pass(width, height, width, 1);
  }
  return from;
}

export function shadeImage() {
  const width = Math.round((SHADE.width + MARGIN * 2) * SCALE);
  const height = Math.round(SHADE.height * SCALE);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.setTransform(SCALE, 0, 0, SCALE, MARGIN * SCALE, 0);
  context.fillStyle = '#000';
  context.fill(new Path2D(OUTLINE));
  const covered = context.getImageData(0, 0, width, height).data;
  const shape = new Float32Array(width * height);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const p = j * width + i;
      shape[p] = (covered[p * 4 + 3] / 255) * shadeAlpha((i + 0.5) / SCALE - MARGIN, (j + 0.5) / SCALE);
    }
  }
  const levels = SIGMAS.map((sigma) => blur(shape, width, height, sigma * SCALE));
  const outWidth = Math.round(SHADE.width * SCALE);
  const out = Object.assign(document.createElement('canvas'), { width: outWidth, height });
  const target = out.getContext('2d')!;
  const image = target.createImageData(outWidth, height);
  const skip = Math.round(MARGIN * SCALE);
  for (let j = 0; j < height; j++) {
    const at = (shadeSigma((j + 0.5) / SCALE) / 50) * (SIGMAS.length - 1);
    const level = Math.min(SIGMAS.length - 2, Math.floor(at));
    for (let i = 0; i < outWidth; i++) {
      const p = j * width + i + skip;
      const alpha = levels[level][p] + (levels[level + 1][p] - levels[level][p]) * (at - level);
      // 옅은 곳의 색 계단을 흩는다
      image.data[(j * outWidth + i) * 4 + 3] = alpha * 255 + Math.random() - 0.5;
    }
  }
  target.putImageData(image, 0, 0);
  return out.toDataURL();
}

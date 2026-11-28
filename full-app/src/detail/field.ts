// 위젯들이 나눠 쓰는 테마 필드(Figma "Slice", 404×666).
// 검정 위 방사 그라디언트(가운데 테마색 40% → 바깥 라임) + 흰색→테마색 패널(85%, 위 100 → 아래 0의 진행형 흐림).
// CSS로는 진행형 흐림을 만들 수 없어 캔버스에서 한 번 계산해 이미지로 쓴다.
import { COLORS } from './theme';

export const FIELD = { w: 404, h: 666 };
const PANEL = { x: 18.94, y: 122.28, w: 366.13, h: 524.07, r: 50.5 };
const PANEL_OPACITY = 0.85;
const BLUR_TOP = 100; // 패널 위쪽의 Figma 흐림 값(표준편차는 절반)
const SCALE = 1.5;

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (t: number) => Math.min(1, Math.max(0, t));

// 오차함수 근사(흐린 가장자리의 덮임 비율에 쓴다).
function erf(x: number) {
  const sign = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.47047 * a);
  return sign * (1 - t * (0.3480242 - t * (0.0958798 - t * 0.7478556)) * Math.exp(-a * a));
}

// 둥근 사각형까지의 거리(안쪽이 음수).
function panelDistance(x: number, y: number) {
  const qx = Math.abs(x - (PANEL.x + PANEL.w / 2)) - (PANEL.w / 2 - PANEL.r);
  const qy = Math.abs(y - (PANEL.y + PANEL.h / 2)) - (PANEL.h / 2 - PANEL.r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - PANEL.r;
}

export function fieldColor(x: number, y: number, theme: Rgb, lime: Rgb): Rgb {
  const gx = -0.65 * (y / FIELD.h) + 1.03;
  const gy = 0.33 * (x / FIELD.w) + 0.33;
  const t = clamp(Math.hypot(gx - 0.5, gy - 0.5) / 0.5);
  const alpha = mix(0.4, 1, t);

  const down = clamp((y - PANEL.y) / PANEL.h);
  const sigma = Math.max(0.4, (BLUR_TOP * (1 - down)) / 2);
  const cover = PANEL_OPACITY * 0.5 * (1 - erf(panelDistance(x, y) / (sigma * Math.SQRT2)));

  return [0, 1, 2].map((i) => {
    const base = mix(theme[i], lime[i], t) * alpha;
    return mix(base, mix(255, theme[i], down), cover);
  }) as Rgb;
}

const cache = new Map<string, string>();

export function themeField(theme: string) {
  const cached = cache.get(theme);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(FIELD.w * SCALE);
  canvas.height = Math.round(FIELD.h * SCALE);
  const context = canvas.getContext('2d');
  if (!context) return '';
  const image = context.createImageData(canvas.width, canvas.height);
  const themeRgb = rgb(theme);
  const limeRgb = rgb(COLORS.lime);
  for (let row = 0, at = 0; row < canvas.height; row += 1) {
    for (let column = 0; column < canvas.width; column += 1, at += 4) {
      const color = fieldColor((column + 0.5) / SCALE, (row + 0.5) / SCALE, themeRgb, limeRgb);
      image.data.set([color[0], color[1], color[2], 255], at);
    }
  }
  context.putImageData(image, 0, 0);
  const url = canvas.toDataURL();
  cache.set(theme, url);
  return url;
}

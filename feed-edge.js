// 왼쪽 위의 빛: 현실의 맥락을 끌어오는 어포던스 (피그마 "1130 정헌 개발 명령"의 "Spotial Active" 219:153).
// 화면 가장자리에서 아주 옅은 빛이 연기처럼 뿜어져 나온다. 형태는 피그마의 외곽선이다.
// 아이폰 Safari는 큰 SVG 필터·마스크를 제대로 그리지 못하므로(잘린 선이 생긴다), 흐림까지 캔버스에 미리 그린다.
// 움직임은 feed.css의 .edge-core, .edge-wisp가 transform과 불투명도로만 준다.
(() => {
  const wrap = document.querySelector(".phone > .edge-wrap");
  if (!wrap) return;

  // .edge-wrap이 덮는 자리(피그마 좌표를 위로 맞춘 것): x -56..120, y -44..380
  const VIEW = { x: -56, y: -44, w: 176, h: 424 };
  const SCALE = 1.5;
  const W = Math.round(VIEW.w * SCALE);
  const H = Math.round(VIEW.h * SCALE);

  // 피그마 벡터는 눕혀 둔 모양이다: 화면의 x = height - ly, y = bottom - lx
  const NODE = { width: 334.513, height: 31.326, bottom: 336.513 };
  const OUTLINE = "M168.791 0C177.259 0 186.468 0 205.429 10.947C223.903 21.613 247.07 29.104 274.718 29.104" +
    "C320.974 29.104 334.513 6.238 334.513 6.238L334.513 31.326L0 31.326C0 31.326 11.582 31.33 33.282 30.762" +
    "C88.564 29.876 113.41 21.768 132.154 10.947C151.114 0 160.323 0 168.791 0Z";

  const LIME = [206, 255, 91];
  const CYAN = [194, 251, 255];
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  const canvas = () => Object.assign(document.createElement("canvas"), { width: W, height: H });

  /** 외곽선이 덮는 정도(0..1). 화면 밖(왼쪽)으로도 이어 그려, 흐려도 가장자리가 어두워지지 않는다. */
  function coverage() {
    const ctx = canvas().getContext("2d", { willReadFrequently: true });
    ctx.setTransform(SCALE, 0, 0, SCALE, -VIEW.x * SCALE, -VIEW.y * SCALE);
    ctx.fillStyle = "#fff";
    ctx.fillRect(VIEW.x, NODE.bottom - NODE.width, -VIEW.x, NODE.width);
    ctx.transform(0, -1, -1, 0, NODE.height, NODE.bottom);
    ctx.fill(new Path2D(OUTLINE));
    const data = ctx.getImageData(0, 0, W, H).data;
    const out = new Float32Array(W * H);
    for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3] / 255;
    return out;
  }

  // 상자 흐림 세 번으로 가우시안(표준편차 sigma, 피그마 단위)에 가깝게
  function blur(source, sigma) {
    const s = sigma * SCALE;
    const radius = Math.round((Math.sqrt(4 * s * s + 1) - 1) / 2);
    if (radius < 1) return source;
    let from = Float32Array.from(source);
    let to = new Float32Array(from.length);
    const pass = (lines, length, step, stride) => {
      for (let line = 0; line < lines; line++) {
        const base = line * stride;
        const at = i => from[base + clamp(i, 0, length - 1) * step];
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
      pass(H, W, 1, W);
      pass(W, H, W, 1);
    }
    return from;
  }

  /** 알파에 피그마의 색(라임 → 하늘)과 위·아래 끝의 사라짐을 입힌다. */
  function paint(alphaAt, className) {
    const el = canvas();
    el.className = className;
    const ctx = el.getContext("2d");
    const image = ctx.createImageData(W, H);
    for (let j = 0; j < H; j++) {
      const y = VIEW.y + (j + 0.5) / SCALE;
      const u = (NODE.bottom - y) / NODE.width;
      for (let i = 0; i < W; i++) {
        const x = VIEW.x + (i + 0.5) / SCALE;
        const v = clamp((NODE.height - x) / NODE.height);
        const cu = clamp(u);
        const fade = clamp(2.893 * cu - 0.132) * clamp(-2.459 * cu + 0.075 * v + 2.48);
        const alpha = clamp(alphaAt(j * W + i, x, y) * fade);
        if (alpha <= 0) continue;
        const t = clamp(0.925 * cu + 1.112 * v - 0.705);
        const p = (j * W + i) * 4;
        for (let c = 0; c < 3; c++) image.data[p + c] = lerp(LIME[c], CYAN[c], t);
        // 옅은 곳의 띠(색 계단)를 흩는다
        image.data[p + 3] = alpha * 255 + Math.random() - 0.5;
      }
    }
    ctx.putImageData(image, 0, 0);
    return el;
  }

  // 연기의 결: 크게 일렁이는 값 잡음
  function noise(seed, cellX, cellY) {
    const random = (a, b) => {
      const n = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
      return n - Math.floor(n);
    };
    const ease = t => t * t * (3 - 2 * t);
    return (x, y) => {
      const gx = x / cellX;
      const gy = y / cellY;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = ease(gx - ix);
      const fy = ease(gy - iy);
      return lerp(
        lerp(random(ix, iy), random(ix + 1, iy), fx),
        lerp(random(ix, iy + 1), random(ix + 1, iy + 1), fx),
        fy
      );
    };
  }

  const shape = coverage();
  // 화면 가장자리(x 0)는 또렷하고 봉우리(x 28)로 갈수록 흐려진다(피그마의 점진 흐림, 반경 22.56)
  const SIGMAS = [0.8, 3.5, 7, 11.3];
  const levels = SIGMAS.map(sigma => blur(shape, sigma));
  const halo = blur(shape, 20);
  const core = paint((p, x) => {
    const at = clamp(x / 28.4) * (levels.length - 1);
    const i = Math.min(levels.length - 2, Math.floor(at));
    const body = lerp(levels[i][p], levels[i + 1][p], at - i);
    return 1 - (1 - body) * (1 - halo[p] * 0.34);
  }, "edge-core");

  const wisp = (sigma, strength, seed, className) => {
    const soft = blur(shape, sigma);
    const grain = noise(seed, 34, 58);
    const fine = noise(seed + 1, 17, 29);
    return paint((p, x, y) => {
      const n = grain(x, y) * 0.7 + fine(x, y) * 0.3;
      return soft[p] * strength * clamp(n * 2.1 - 0.45);
    }, className);
  };

  wrap.replaceChildren(
    core,
    wisp(13, 0.62, 3, "edge-wisp"),
    wisp(17, 0.55, 11, "edge-wisp edge-wisp-late")
  );
})();

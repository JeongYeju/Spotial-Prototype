/*
 * Feed 카드의 외곽선.
 * 1. 활성 카드의 스쿼클 모서리 (spotial-card.js의 squirclePath와 같은 식). 핸들은 이 선을 바깥으로 옮겨 만든다.
 * 2. 아직 올라오지 않은 대기 카드 (피그마 "1130 정헌 개발 명령"의 "정보 카드(후순위)").
 *    위가 넓고 아래가 좁은 판이며, 위 모서리만 둥글고 아래로 갈수록 흐려진다.
 *    외곽선은 피그마의 것을 그대로 쓰고, 자리 사이를 넘어갈 때는 좌표를 섞는다.
 */
(() => {
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /** 왼쪽 위 모서리의 베지어 세 구간. 왼쪽 변(0, p)에서 위 변(p, 0)까지, 점 10개. */
  function squircleCorner(r = 56, smoothing = 0.6) {
    const rad = deg => (deg * Math.PI) / 180;
    const p = (1 + smoothing) * r;
    const arcAngle = 90 * (1 - smoothing);
    const arc = Math.sin(rad(arcAngle / 2)) * r * Math.SQRT2;
    const c = r * Math.tan(rad((90 - arcAngle) / 4)) * Math.cos(rad(45 * smoothing));
    const d = c * Math.tan(rad(45 * smoothing));
    const b = (p - arc - c - d) / 3;
    const a = 2 * b;
    const start = [0, p];
    const A = [d, p - a - b - c];
    const B = [A[0] + arc, A[1] - arc];
    // 가운데 원호를 베지어로: 양 끝의 접선 방향으로 k만큼
    const k = (4 / 3) * Math.tan(rad(arcAngle / 4)) * r;
    const unit = (x, y) => [x / Math.hypot(x, y), y / Math.hypot(x, y)];
    const inA = unit(d, -c);
    const outB = unit(c, -d);
    return [
      start, [0, p - a], [0, p - a - b], A,
      [A[0] + inA[0] * k, A[1] + inA[1] * k], [B[0] - outB[0] * k, B[1] - outB[1] * k], B,
      [B[0] + c, B[1] - d], [B[0] + b + c, B[1] - d], [p, 0]
    ];
  }

  /** 모서리를 바깥으로 distance만큼 나란히 옮긴 점들. 왼쪽 변에서 위 변 순서. */
  function offsetCorner(r, smoothing, distance, steps = 24) {
    const q = squircleCorner(r, smoothing);
    const out = [];
    for (let seg = 0; seg < 3; seg++) {
      const [p0, p1, p2, p3] = q.slice(seg * 3, seg * 3 + 4);
      for (let i = seg ? 1 : 0; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        const at = k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k];
        const slope = k => 3 * u * u * (p1[k] - p0[k]) + 6 * u * t * (p2[k] - p1[k]) + 3 * t * t * (p3[k] - p2[k]);
        const dx = slope(0);
        const dy = slope(1);
        const len = Math.hypot(dx, dy) || 1;
        // 진행 방향의 바깥쪽 법선
        out.push([at(0) + (dy / len) * distance, at(1) - (dx / len) * distance]);
      }
    }
    return out;
  }

  /*
   * 모양은 사다리꼴 하나로 적는다: 폭 w, 높이 h, 아래가 좁아지는 양 inset, 위 모서리 곡선이 변을 타는 길이 reach.
   * 곡선의 점 10개는 (옆 변을 따라 u, 위 변을 따라 v)로 reach에 대한 비율로 둔다.
   * 좌표가 아니라 이 값들을 섞어야, 넘어가는 중간에도 옆 변이 곧고 모서리가 볼록하게 남는다.
   */
  const shape = (x, y, w, h, blur, sharp, soft, opacity, points, br = 0) => {
    // points: 왼쪽 위 모서리의 점 10개(옆 변 → 위 변) 뒤에, 아래 왼쪽 꼭짓점의 x
    const inset = points[20];
    const reach = points[18];
    const len = Math.hypot(inset, h);
    const uv = [];
    for (let i = 0; i < 10; i++) {
      const u = points[i * 2 + 1] / (h / len);
      uv.push(u / reach, (points[i * 2] - (u * inset) / len) / reach);
    }
    return Object.freeze({ x, y, w, h, blur, sharp, soft, opacity, br, inset, reach, uv: Object.freeze(uv) });
  };

  // x, y는 활성 카드의 왼쪽 위 기준(피그마 440 폭). blur는 CSS 값(피그마 반경의 절반),
  // sharp은 또렷한 층이 사라지는 높이, soft는 흐린 층이 다 차오르는 높이(0..1).
  const SLATS = Object.freeze([
    // 1번 대기: 410.67x90.26, R27, 불투명도 60%
    shape(-13, 435.6, 410.67, 90.26, 13.5, 0.82, 0.74, 0.6, [
      35.39, 67.42, 22.52, 42.91, 16.09, 30.65, 18.46, 20.75, 19.77, 15.3,
      22.74, 10.39, 26.96, 6.7, 34.62, 0, 48.46, 0, 76.15, 0,
      47.38
    ]),
    // 2번 대기: 높이 67.69, R20, 30%
    shape(-13, 525.85, 410.67, 67.69, 13.5, 0.82, 0.74, 0.3, [
      36.9, 52.72, 24.34, 34.77, 18.05, 25.79, 18.79, 18.31, 19.3, 13.1,
      21.81, 8.3, 25.78, 4.89, 31.48, 0, 42.44, 0, 64.35, 0,
      47.38
    ]),
    // 3번 대기: 높이 45.13, R14, 20%, 고르게 흐림
    shape(-13, 598.05, 410.67, 45.13, 2.25, 0.04, 0.05, 0.2, [
      39.21, 37.34, 26.97, 25.68, 20.85, 19.85, 20.36, 14.83, 19.95, 10.47,
      21.66, 6.17, 24.97, 3.3, 28.79, 0, 37.24, 0, 54.15, 0,
      47.38
    ])
  ]);

  // 펼친 Summary 아래에 남는 대기 카드: 432x90, R32, 50%
  const PEEK = shape(-24, 632, 432, 90, 14.5, 0.82, 0.74, 0.5, [
    43.41, 78.38, 28.38, 51.24, 20.87, 37.68, 22.75, 26.61, 24.07, 18.88,
    28.18, 11.91, 34.3, 7.01, 43.07, 0, 58.58, 0, 89.6, 0,
    49.84
  ]);

  // 활성 카드(옆 변이 곧은 스쿼클). 활성 자리와 1번 대기 사이를 잇는다.
  const cardShape = (w, h, r) => shape(0, 0, w, h, 0, 1, 1, 0.45, [...squircleCorner(r).flat(), 0], r);

  const mix = (a, b, t) => Object.freeze({
    x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t),
    blur: lerp(a.blur, b.blur, t), sharp: lerp(a.sharp, b.sharp, t), soft: lerp(a.soft, b.soft, t),
    opacity: lerp(a.opacity, b.opacity, t), br: lerp(a.br, b.br, t),
    inset: lerp(a.inset, b.inset, t), reach: lerp(a.reach, b.reach, t),
    uv: a.uv.map((v, i) => lerp(v, b.uv[i], t))
  });

  // 위로 넘어간 카드가 눕는 모양 (피그마 254:137): 윗변의 폭과, 아래로 벌어지는 양.
  const PAST = Object.freeze({ w: 328.6, flare: 5.15 });

  /** d는 활성 카드에서 몇 번째인지(1 = 1번 대기). */
  function slatAt(d, card = { w: 384, h: 406, r: 56 }) {
    if (d <= 0) return cardShape(card.w, card.h, card.r);
    if (d < 1) return mix(cardShape(card.w, card.h, card.r), SLATS[0], d);
    if (d >= 3) return SLATS[2];
    const i = Math.floor(d) - 1;
    return mix(SLATS[i], SLATS[i + 1], d - Math.floor(d));
  }

  /** 위쪽 두 모서리의 점들. 왼쪽은 옆 변에서 윗변으로, 오른쪽은 윗변에서 옆 변으로. */
  function corners(s) {
    const len = Math.hypot(s.inset, s.h) || 1;
    const left = [];
    for (let i = 0; i < 10; i++) {
      const u = s.uv[i * 2] * s.reach;
      const v = s.uv[i * 2 + 1] * s.reach;
      left.push([(u * s.inset) / len + v, (u * s.h) / len]);
    }
    return { left, right: [...left].reverse().map(([x, y]) => [s.w - x, y]) };
  }

  /** s의 윗선보다 위만 남기는 path. 아래에서 올라오는 카드가 지나가는 카드를 가릴 때 쓴다. */
  function above(s, shift = 0, drop = 0) {
    const { left, right } = corners(s);
    const at = ([x, y]) => `${(x + shift).toFixed(2)} ${(y + drop).toFixed(2)}`;
    const curves = p => [1, 4, 7].map(i => `C ${at(p[i])} ${at(p[i + 1])} ${at(p[i + 2])}`).join(" ");
    const side = (left[0][1] + drop).toFixed(2); // 모서리가 옆 변에 닿는 높이
    return `M -200 ${side} L ${at(left[0])} ${curves(left)} L ${at(right[0])} ${curves(right)} ` +
      `L 600 ${side} L 600 -600 L -200 -600 Z`;
  }

  /** 외곽선의 path. shift만큼 옆으로, drop만큼 아래로 옮긴다. br은 아래 모서리의 둥글기다. */
  function outline(s, shift = 0, drop = 0) {
    const n = v => v.toFixed(2);
    const { left, right } = corners(s);
    const at = ([x, y]) => `${n(x + shift)} ${n(y + drop)}`;
    const curves = p => [1, 4, 7].map(i => `C ${at(p[i])} ${at(p[i + 1])} ${at(p[i + 2])}`).join(" ");
    const top = `M ${at(left[0])} ${curves(left)} L ${at(right[0])} ${curves(right)}`;
    const rx = s.w - s.inset;
    const lx = s.inset;
    const br = Math.min(s.br, s.h / 2);
    if (br < 0.5) return `${top} L ${at([rx, s.h])} L ${at([lx, s.h])} Z`;
    const k = br * 0.45;
    return `${top} L ${at([rx, s.h - br])} C ${at([rx, s.h - k])} ${at([rx - k, s.h])} ${at([rx - br, s.h])} ` +
      `L ${at([lx + br, s.h])} C ${at([lx + k, s.h])} ${at([lx, s.h - k])} ${at([lx, s.h - br])} Z`;
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  let serial = 0;

  function el(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    parent?.append(node);
    return node;
  }

  // 흐림이 판 밖으로 번질 여유. 마스크는 이 상자 안에서만 보인다.
  const BLEED = 30;

  function layer(host) {
    const box = document.createElement("div");
    box.className = "scf-slat-layer";
    const svg = el("svg", { class: "scf-slat-svg", "aria-hidden": "true" });
    const id = `scf-slat-${++serial}`;
    const defs = el("defs", {}, svg);
    const fill = el("linearGradient", { id: `${id}-fill`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": 0.85 }, fill);
    el("stop", { offset: 1, "stop-color": "#fff", "stop-opacity": 0 }, fill);
    const edge = el("linearGradient", { id: `${id}-edge`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": 1 }, edge);
    el("stop", { offset: 0.43, "stop-color": "#fff", "stop-opacity": 0 }, edge);
    const clip = el("clipPath", { id: `${id}-clip` }, defs);
    const clipPath = el("path", {}, clip);
    const body = el("path", { fill: `url(#${id}-fill)` }, svg);
    // 안쪽 테두리 1.13: 두 배 굵기로 긋고 바깥 절반을 자른다.
    const rim = el("path", { fill: "none", stroke: `url(#${id}-edge)`, "stroke-width": 2.26, "clip-path": `url(#${id}-clip)` }, svg);
    box.append(svg);
    host.append(box);
    return { box, svg, paths: [body, rim, clipPath], rim };
  }

  function create(host) {
    const sharp = layer(host);
    const soft = layer(host);
    let key = "";

    /** 모양을 그린다. rim은 위 테두리의 세기(0..1). */
    function draw(s, rim = 1) {
      const d = outline(s);
      const next = `${d}|${s.blur.toFixed(1)}|${rim.toFixed(2)}`;
      if (next === key) return;
      key = next;
      const height = s.h + BLEED * 2;
      const at = f => (((BLEED + s.h * f) / height) * 100).toFixed(1) + "%";
      for (const part of [sharp, soft]) {
        part.svg.setAttribute("width", s.w.toFixed(2));
        part.svg.setAttribute("height", s.h.toFixed(2));
        part.box.style.width = (s.w + BLEED * 2).toFixed(2) + "px";
        part.box.style.height = height.toFixed(2) + "px";
        part.box.style.transform = `translate(${(s.x - BLEED).toFixed(2)}px, ${-BLEED}px)`;
        for (const path of part.paths) path.setAttribute("d", d);
        part.rim.style.opacity = rim.toFixed(2);
      }
      const sharpMask = `linear-gradient(to bottom, #000 ${at(s.sharp * 0.3)}, transparent ${at(s.sharp)})`;
      sharp.box.style.maskImage = sharp.box.style.webkitMaskImage = sharpMask;
      sharp.box.style.visibility = s.sharp > 0.1 ? "visible" : "hidden";
      const softMask = `linear-gradient(to bottom, rgba(0,0,0,0.15) ${at(s.soft * 0.1)}, #000 ${at(s.soft)})`;
      soft.box.style.maskImage = soft.box.style.webkitMaskImage = s.sharp > 0.1 ? softMask : "none";
      soft.box.style.filter = s.blur > 0.2 ? `blur(${s.blur.toFixed(2)}px)` : "none";
    }

    // 대기 카드를 눌러 그 카드로 넘어갈 수 있게, 판 위에 누르는 자리를 둔다.
    const hit = document.createElement("div");
    hit.className = "scf-slat-hit";
    host.append(hit);
    function target(s, active) {
      hit.hidden = !active;
      if (!active) return;
      hit.style.left = s.x.toFixed(1) + "px";
      hit.style.width = s.w.toFixed(1) + "px";
      hit.style.height = s.h.toFixed(1) + "px";
    }

    return { draw, target };
  }

  /** 지나간 카드의 판. 위에서 아래로 짙어지고, 위는 흐리며 아래는 또렷하다. 짙어지는 구간은 카드 위의 fade까지다. */
  function createPast(host, fade = 172) {
    const layers = [["soft", 8], ["sharp", 2]].map(([name, blur]) => {
      const box = document.createElement("div");
      box.className = "scf-slat-layer";
      const svg = el("svg", { class: "scf-slat-svg", "aria-hidden": "true" });
      const id = `scf-past-${++serial}`;
      const defs = el("defs", {}, svg);
      const fill = el("linearGradient", { id: `${id}-fill`, gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: 0, y2: fade }, defs);
      el("stop", { offset: 0, "stop-color": "#707070", "stop-opacity": 0.29 }, fill);
      el("stop", { offset: 1, "stop-color": "#a8a8a8", "stop-opacity": 0.84 }, fill);
      const body = el("path", { fill: `url(#${id}-fill)` }, svg);
      box.style.filter = `blur(${blur}px)`;
      box.append(svg);
      host.append(box);
      return { name, box, svg, body };
    });
    let key = "";

    function draw(s) {
      const d = outline(s);
      if (key === d) return;
      key = d;
      const height = s.h + BLEED * 2;
      const at = y => (((BLEED + y) / height) * 100).toFixed(1) + "%";
      for (const part of layers) {
        part.svg.setAttribute("width", s.w.toFixed(2));
        part.svg.setAttribute("height", s.h.toFixed(2));
        part.box.style.width = (s.w + BLEED * 2).toFixed(2) + "px";
        part.box.style.height = height.toFixed(2) + "px";
        part.box.style.transform = `translate(${(s.x - BLEED).toFixed(2)}px, ${-BLEED}px)`;
        part.body.setAttribute("d", d);
        const mask = part.name === "soft"
          ? `linear-gradient(to bottom, #000 ${at(fade * 0.25)}, transparent ${at(fade * 0.8)})`
          : `linear-gradient(to bottom, transparent ${at(fade * 0.2)}, #000 ${at(fade * 0.75)})`;
        part.box.style.maskImage = part.box.style.webkitMaskImage = mask;
      }
    }

    return { draw };
  }

  window.SpotialCardShape = Object.freeze({ squircleCorner, offsetCorner });
  window.SpotialWaitSlat = Object.freeze({ SLATS, PEEK, PAST, slatAt, mix, outline, above, create, createPast, clamp });
})();

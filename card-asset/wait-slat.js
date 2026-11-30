/*
 * 아직 올라오지 않은 대기 카드의 모양 (피그마 "1130 정헌 개발 명령"의 "정보 카드(후순위)").
 * 위가 넓고 아래가 좁은 판이며, 위 모서리만 둥글고 아래로 갈수록 흐려진다.
 * 외곽선은 피그마의 것을 그대로 쓰고, 자리 사이를 넘어갈 때는 좌표를 섞는다.
 */
(() => {
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // 외곽선의 점 순서: M, C, C, C, L, C, C, C, L, L, Z (왼쪽 아래 → 위 → 오른쪽 아래)
  const shape = (x, y, w, h, blur, sharp, soft, opacity, points) =>
    Object.freeze({ x, y, w, h, blur, sharp, soft, opacity, points: Object.freeze(points) });

  // x, y는 활성 카드의 왼쪽 위 기준(피그마 440 폭). blur는 CSS 값(피그마 반경의 절반),
  // sharp은 또렷한 층이 사라지는 높이, soft는 흐린 층이 다 차오르는 높이(0..1).
  const SLATS = Object.freeze([
    // 1번 대기: 410.67x90.26, R27, 불투명도 60%
    shape(-13, 435.6, 410.67, 90.26, 13.5, 0.82, 0.74, 0.6, [
      35.39, 67.42, 22.52, 42.91, 16.09, 30.65, 18.46, 20.75, 19.77, 15.3, 22.74, 10.39, 26.96, 6.7,
      34.62, 0, 48.46, 0, 76.15, 0, 334.93, 0, 362.48, 0, 376.26, 0, 383.91, 6.67,
      388.13, 10.34, 391.1, 15.23, 392.42, 20.67, 394.82, 30.53, 388.48, 42.76, 375.79, 67.22,
      363.84, 90.25, 47.38, 90.25
    ]),
    // 2번 대기: 높이 67.69, R20, 30%
    shape(-13, 525.85, 410.67, 67.69, 13.5, 0.82, 0.74, 0.3, [
      36.9, 52.72, 24.34, 34.77, 18.05, 25.79, 18.79, 18.31, 19.3, 13.1, 21.81, 8.3, 25.78, 4.89,
      31.48, 0, 42.44, 0, 64.35, 0, 346.74, 0, 368.53, 0, 379.42, 0, 385.12, 4.86,
      389.08, 8.26, 391.59, 13.04, 392.13, 18.23, 392.89, 25.69, 386.69, 34.65, 374.3, 52.56,
      363.84, 67.69, 47.38, 67.69
    ]),
    // 3번 대기: 높이 45.13, R14, 20%, 고르게 흐림
    shape(-13, 598.05, 410.67, 45.13, 2.25, 0.04, 0.05, 0.2, [
      39.21, 37.34, 26.97, 25.68, 20.85, 19.85, 20.36, 14.83, 19.95, 10.47, 21.66, 6.17, 24.97, 3.3,
      28.79, 0, 37.24, 0, 54.15, 0, 356.97, 0, 373.75, 0, 382.14, 0, 385.96, 3.29,
      389.26, 6.14, 390.99, 10.42, 390.59, 14.77, 390.13, 19.79, 384.09, 25.61, 372.01, 37.25,
      363.84, 45.12, 47.38, 45.12
    ])
  ]);

  // 펼친 Summary 아래에 남는 대기 카드: 432x90, R32, 50%
  const PEEK = shape(-24, 632, 432, 90, 14.5, 0.82, 0.74, 0.5, [
    43.41, 78.38, 28.38, 51.24, 20.87, 37.68, 22.75, 26.61, 24.07, 18.88, 28.18, 11.91, 34.3, 7.01,
    43.07, 0, 58.58, 0, 89.6, 0, 342.91, 0, 373.77, 0, 389.2, 0, 397.96, 6.98,
    404.07, 11.85, 408.19, 18.8, 409.53, 26.5, 411.45, 37.53, 404.04, 51.07, 389.23, 78.14,
    382.74, 90, 49.84, 90
  ]);

  // 활성 카드(모서리 56)를 같은 점 순서로 적은 것. 활성 자리와 1번 대기 사이를 잇는다.
  function cardShape(w, h, r) {
    const k = r / 56;
    const corner = [0, 56, 0, 46, 1.4, 37.4, 4.3, 30.3, 7.6, 22.4, 12.4, 15.6, 18.6, 10.6, 26, 4.6, 36, 0, 56, 0].map(v => v * k);
    const left = corner;
    const right = [];
    for (let i = corner.length - 2; i >= 0; i -= 2) right.push(w - corner[i], corner[i + 1]);
    return shape(0, 0, w, h, 0, 1, 1, 0.45, [...left, ...right, w, h, 0, h]);
  }

  const mix = (a, b, t) => shape(
    lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.w, b.w, t), lerp(a.h, b.h, t),
    lerp(a.blur, b.blur, t), lerp(a.sharp, b.sharp, t), lerp(a.soft, b.soft, t), lerp(a.opacity, b.opacity, t),
    a.points.map((v, i) => lerp(v, b.points[i], t))
  );

  /** d는 활성 카드에서 몇 번째인지(1 = 1번 대기). */
  function slatAt(d, card = { w: 384, h: 406, r: 56 }) {
    if (d <= 0) return cardShape(card.w, card.h, card.r);
    if (d < 1) return mix(cardShape(card.w, card.h, card.r), SLATS[0], d);
    if (d >= 3) return SLATS[2];
    const i = Math.floor(d) - 1;
    return mix(SLATS[i], SLATS[i + 1], d - Math.floor(d));
  }

  function outline(p) {
    const n = v => v.toFixed(2);
    const at = i => `${n(p[i * 2])} ${n(p[i * 2 + 1])}`;
    const c = i => `C ${at(i)} ${at(i + 1)} ${at(i + 2)}`;
    return `M ${at(0)} ${c(1)} ${c(4)} ${c(7)} L ${at(10)} ${c(11)} ${c(14)} ${c(17)} L ${at(20)} L ${at(21)} Z`;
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
      const d = outline(s.points);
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

    return { draw };
  }

  window.SpotialWaitSlat = Object.freeze({ SLATS, PEEK, slatAt, mix, outline, create, clamp });
})();

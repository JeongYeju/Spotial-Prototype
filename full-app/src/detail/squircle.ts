// 피그마의 코너 스무딩을 따라 한 둥근 사각형 경로. radii는 [좌상, 우상, 우하, 좌하].
export function squirclePath(w: number, h: number, radii: [number, number, number, number], smoothing = 0.6) {
  const budget = Math.min(w, h) / 2;
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const corner = (radius: number) => {
    const r = Math.min(radius, budget);
    const s = Math.min(smoothing, budget / r - 1);
    const p = (1 + s) * r;
    const arcAngle = 90 * (1 - s);
    const arc = Math.sin(rad(arcAngle / 2)) * r * Math.SQRT2;
    const toArc = r * Math.tan(rad((90 - arcAngle) / 4));
    const c = toArc * Math.cos(rad(45 * s));
    const d = c * Math.tan(rad(45 * s));
    const b = (p - arc - c - d) / 3;
    return { r, p, arc, a: 2 * b, b, c, d };
  };
  const [tl, tr, br, bl] = radii.map(corner);
  const n = (...values: number[]) => values.map((v) => Math.round(v * 1000) / 1000).join(' ');
  return [
    `M${n(w - tr.p, 0)}`,
    `c${n(tr.a, 0, tr.a + tr.b, 0, tr.a + tr.b + tr.c, tr.d)}a${n(tr.r, tr.r, 0, 0, 1, tr.arc, tr.arc)}c${n(tr.d, tr.c, tr.d, tr.b + tr.c, tr.d, tr.a + tr.b + tr.c)}`,
    `L${n(w, h - br.p)}`,
    `c${n(0, br.a, 0, br.a + br.b, -br.d, br.a + br.b + br.c)}a${n(br.r, br.r, 0, 0, 1, -br.arc, br.arc)}c${n(-br.c, br.d, -(br.b + br.c), br.d, -(br.a + br.b + br.c), br.d)}`,
    `L${n(bl.p, h)}`,
    `c${n(-bl.a, 0, -(bl.a + bl.b), 0, -(bl.a + bl.b + bl.c), -bl.d)}a${n(bl.r, bl.r, 0, 0, 1, -bl.arc, -bl.arc)}c${n(-bl.d, -bl.c, -bl.d, -(bl.b + bl.c), -bl.d, -(bl.a + bl.b + bl.c))}`,
    `L${n(0, tl.p)}`,
    `c${n(0, -tl.a, 0, -(tl.a + tl.b), tl.d, -(tl.a + tl.b + tl.c))}a${n(tl.r, tl.r, 0, 0, 1, tl.arc, -tl.arc)}c${n(tl.c, -tl.d, tl.b + tl.c, -tl.d, tl.a + tl.b + tl.c, -tl.d)}Z`,
  ].join('');
}

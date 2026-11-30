// Move the card's actual paths between the deck, the transition surface and Full.

// Full ⇄ Source View의 핸들과 같은 시간·곡선(full-app/src/detail/handles.ts의 HANDLE_MS, easeOut).
// 빠르게 출발해 부드럽게 멈춘다.
const SOURCE_HANDLE = { ms: 620, ease: t => 1 - (1 - t) ** 4 };

function createFeedHandles(flow, phone, frame) {
  const layer = phone.querySelector(".transition-handles");
  const paths = flow.handlePathEls;
  let ordered = paths;
  let phase = "summary";
  let raf = 0;
  window.takeFeedHandles = () => phase === "full" ? ordered : undefined;

  // Sample curves in phone coordinates, including the desktop preview scale.
  function geometry(path) {
    const matrix = path.getScreenCTM();
    const box = phone.getBoundingClientRect();
    const scale = box.width / phone.clientWidth;
    const embedded = path.ownerDocument !== document;
    const origin = embedded ? frame.getBoundingClientRect() : box;
    const factor = embedded ? origin.width / frame.clientWidth : 1;
    const length = path.getTotalLength();
    const points = Array.from({ length: 33 }, (_, i) => {
      const p = path.getPointAtLength(length * i / 32).matrixTransform(matrix);
      return embedded
        ? [(origin.left - box.left + p.x * factor) / scale, (origin.top - box.top + p.y * factor) / scale]
        : [(p.x - box.left) / scale, (p.y - box.top) / scale];
    });
    const width = Number(path.getAttribute("stroke-width")) * Math.hypot(matrix.a, matrix.b) * factor / scale;
    return { points, width };
  }

  function summaryGeometry() {
    flow.handleSvg.append(...paths);
    flow.render();
    return ordered.map(geometry);
  }

  function fullGeometry() {
    const art = Math.min(phone.clientWidth, matchMedia("(pointer: coarse)").matches ? 440 : 402);
    const unit = art / 440;
    const left = (phone.clientWidth - art) / 2;
    const curve = [[4,65.8206],[12.7365,65.5285],[17.1047,65.3825],[20.8127,64.736],
      [43.2522,60.824],[60.824,43.2522],[64.736,20.8127],[65.3825,17.1047],[65.5285,12.7365],[65.8206,4]];
    return [true, false].map(top => {
      const xy = curve.map(([x,y]) => top
        ? [left + (360+x)*unit, (80.8207-y)*unit]
        : [left + (79.8207-x)*unit, phone.clientHeight + (y-78.8207)*unit]);
      const guide = document.createElementNS(layer.namespaceURI, "path");
      guide.setAttribute("d", "M" + xy[0] + "C" + xy.slice(1).join(" "));
      const length = guide.getTotalLength();
      return { width: 8*unit, points: Array.from({length:33}, (_,i) => {
        const p = guide.getPointAtLength(length*i/32);
        return [p.x,p.y];
      }) };
    });
  }

  // 지금 자리와 갈 자리를 재어 두고, 그 사이를 그리는 함수를 돌려준다(0은 지금, 1은 도착).
  function prepare(toFull) {
    cancelAnimationFrame(raf);
    if (phase === "summary") ordered = flow.handleConfig.clockwiseFlow ? paths : [...paths].reverse();
    const from = ordered.map(geometry);
    phase = "moving";
    const to = toFull ? fullGeometry() : summaryGeometry();
    layer.setAttribute("viewBox", `0 0 ${phone.clientWidth} ${phone.clientHeight}`);
    layer.append(...ordered);
    ordered.forEach((path, i) => {
      path.style.removeProperty("filter");
      path.style.removeProperty("opacity");
      path.removeAttribute("opacity");
      path.removeAttribute("stroke");
      // 두 모양의 점 순서를 맞춘다. 자리가 아니라 모양의 방향(첫 점 → 끝 점)을 견준다.
      // 자리로 견주면 멀리 옮기는 핸들의 순서가 뒤집혀, 접혔다가 돌아 펴지는 것처럼 보인다.
      const chord = ({ points }) => [points.at(-1)[0]-points[0][0], points.at(-1)[1]-points[0][1]];
      const [a, b] = [chord(from[i]), chord(to[i])];
      if (a[0]*b[0] + a[1]*b[1] < 0) to[i].points.reverse();
    });
    return ease => ordered.forEach((path,i) => {
      const outline = from[i].points.map(([x,y],j) => {
        const [u,v] = to[i].points[j];
        return (x+(u-x)*ease).toFixed(2) + "," + (y+(v-y)*ease).toFixed(2);
      });
      path.setAttribute("d", "M"+outline.join("L"));
      path.setAttribute("stroke-width", from[i].width+(to[i].width-from[i].width)*ease);
    });
  }

  function arrive(toFull) {
    phase = toFull ? "full" : "summary";
    if (!toFull) summaryGeometry();
  }

  function move(toFull, duration, done, easing = t => t * t * (3 - 2 * t)) {
    const draw = prepare(toFull);
    const start = performance.now();
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function step(now) {
      const t = instant ? 1 : Math.min(1, (now-start)/duration);
      draw(easing(t));
      if (t < 1) raf = requestAnimationFrame(step);
      else {
        arrive(toFull);
        done?.();
      }
    }
    step(start);
  }

  // Full이 손가락을 따라(또는 타일이 모이는 시간에 맞춰) 진행을 정한다. 0은 Full, 1은 Summary 카드.
  window.grabFeedHandles = () => {
    if (phase !== "full") return null;
    const draw = prepare(false);
    draw(0);
    return {
      seek: draw,
      end(toCard) {
        draw(toCard ? 1 : 0);
        arrive(!toCard);
      }
    };
  };
  return { move, atFull: () => phase === "full" };
}

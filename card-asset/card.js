(() => {
  const assetRoot = new URL(".", document.currentScript.src);
  const rootAsset = path => new URL("../" + path, assetRoot).href;
  const localAsset = path => new URL(path, assetRoot).href;

  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = localAsset("card.css");
  const stylesheetReady = new Promise(resolve => {
    style.onload = style.onerror = resolve;
  });
  document.head.append(style);

  // Dimensions (Figma 440px width artboard, 384x406 Feed card -> 384x610 Summary card)
  const STAGE_W = 440;
  const STAGE_H = 820;
  const CARD_W = 384;
  const CARD_H_FEED = 406;
  const CARD_H_SUMMARY = 610;
  const CARD_R = 56;
  const CARD_SMOOTHING = 0.6; // spotial-card.js의 카드 모서리와 같은 값
  const PAD_X = 28;
  const ACTIVE_TOP = 32;
  // 한 장을 넘기는 손가락의 거리(스테이지 좌표가 아닌 화면 px)
  const DRAG_STEP_FEED = 180;
  const DRAG_STEP_SUMMARY = 260;
  // 펼친 Summary는 한 번에 한 장이다. 이만큼 끌었거나(px), 짧게라도 빠르게 튕기면(px/ms, 최소 px) 넘어간다.
  const SUMMARY_SWIPE = Object.freeze({ distance: 90, flick: 0.5, flickDistance: 24, rest: 100, overdrag: 0.12 });
  // 트랙패드는 한 번 쓸어도 관성으로 한참 이어진다. 그 전체를 한 번으로 센다.
  // step: 넘기는 데 필요한 누적, quiet: 이만큼 조용하면 새 동작.
  // 관성 중에 다시 쓸면: 넘긴 지 rearm 뒤부터 본 가장 약한 힘의 rise배 + bump를 넘을 때 새 동작
  const SUMMARY_WHEEL = Object.freeze({ step: 40, quiet: 160, rearm: 350, rise: 2, bump: 12 });
  // 위로 넘어가는 카드만 따르는 스프링의 시간 배율. 올라오는 카드는 그대로 두고, 나가는 카드는 95%까지 400 → 600.
  const TRAIL_PACE = 0.65;
  // 나가는 카드의 글·그림·알약이 다 걷히는 진행(올라오는 카드 기준)
  const LEAVE_CONTENT = 0.25;
  // 지나간 카드가 올라가 서는 자리(카드 윗선 기준, 피그마 254:137)
  const PAST_TOP = -97;
  const SVG_NS = "http://www.w3.org/2000/svg";

  // 6단 스텝 Progressive Blur 비율 곡선 (카드 에셋 레퍼런스/3d.html 동일)
  const PBLUR_STEPS = [
    { mult: 0.08, startRatio: 0.00, peakRatio: 0.24 },
    { mult: 0.16, startRatio: 0.12, peakRatio: 0.40 },
    { mult: 0.30, startRatio: 0.26, peakRatio: 0.56 },
    { mult: 0.48, startRatio: 0.42, peakRatio: 0.72 },
    { mult: 0.72, startRatio: 0.58, peakRatio: 0.88 },
    { mult: 1.00, startRatio: 0.72, peakRatio: 1.00 }
  ];

  const SLOT_LABELS = ["1번 (활성)", "2번 (대기1)", "3번 (대기2)", "4번 (대기3)"];
  const SLOT_SHORT = ["1번 활성", "2번 대기1", "3번 대기2", "4번 대기3"];

  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  // w×h 상자를 윗변 top, 아랫변 bottom, 높이 height의 가운데 정렬 사다리꼴로 눕히는 변환(왼쪽 위 기준).
  const tiltTransform = (w, h, top, bottom, height) => {
    const k = top / bottom;
    const left = (w - top) / 2;
    const a = top / w;
    const b = (((w - bottom) / 2) * k - left) / h;
    const e = (height * k) / h;
    const g = (k - 1) / h;
    return `matrix3d(${a.toFixed(6)},0,0,0, ${b.toFixed(6)},${e.toFixed(6)},0,${g.toFixed(8)}, 0,0,1,0, ${left.toFixed(3)},0,0,1)`;
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const mod = (n, m) => ((n % m) + m) % m;

  // Exact default tokens locked from user's finalized Studio configuration
  const defaultTokens = Object.freeze({
    spacing: Object.freeze({
      gap12Px: 29.6,
      pitch23Px: 90.25,
      pitch34Px: 72.2,
      clipGapPx: 0,
      perspectivePx: 870
    }),
    slots: Object.freeze([
      Object.freeze({
        slot: 1,
        label: "1번 (활성)",
        angleDeg: 0,
        maxBlurPx: 0,
        clearZonePercent: 100,
        fadeStartPercent: 100,
        fadeDimPercent: 0,
        saturationPercent: 100
      }),
      Object.freeze({
        slot: 2,
        label: "2번 (대기1)",
        angleDeg: 61,
        maxBlurPx: 43,
        clearZonePercent: 93,
        fadeStartPercent: 68,
        fadeDimPercent: 45,
        saturationPercent: 0
      }),
      Object.freeze({
        slot: 3,
        label: "3번 (대기2)",
        angleDeg: 66,
        maxBlurPx: 6,
        clearZonePercent: 66,
        fadeStartPercent: 33,
        fadeDimPercent: 31,
        saturationPercent: 0
      }),
      Object.freeze({
        slot: 4,
        label: "4번 (대기3)",
        angleDeg: 74,
        maxBlurPx: 0,
        clearZonePercent: 23,
        fadeStartPercent: 16,
        fadeDimPercent: 55,
        saturationPercent: 0
      })
    ]),
    options: Object.freeze({
      autoClip: true,
      infiniteLoop: true,
      bottomGlow: true,
      showSlotHighlight: false
    })
  });

  const SLOT_DEFAULTS = Object.freeze({
    angle: 0,
    maxBlur: 0,
    clearZone: 100,
    fillTop: 64,
    fillMid: 28,
    fadeStart: 24,
    fadeEnd: 88,
    slatOpacity: 100,
    dimAmount: 0,
    saturation: 100
  });

  // Reference presets (2·3·4번 슬롯별 Fill 그라디언트 · 페이드아웃 · 투명도 · Progressive Layer Blur 완벽 제어)
  const presets = Object.freeze({
    spotialFeed: {
      name: "Spotial 기본값",
      gap12: 29.6,
      pitch23: 90.25,
      pitch34: 72.2,
      clipGap: 0,
      perspective: 870,
      slots: [
        { angle: 0, maxBlur: 0, clearZone: 100, fillTop: 72, fillMid: 34, fadeStart: 100, fadeEnd: 100, slatOpacity: 100, dimAmount: 0, saturation: 100 },
        { angle: 61, maxBlur: 43, clearZone: 93, fillTop: 59, fillMid: 17, fadeStart: 68, fadeEnd: 95, slatOpacity: 100, dimAmount: 45, saturation: 0 },
        { angle: 66, maxBlur: 6, clearZone: 66, fillTop: 54, fillMid: 42, fadeStart: 33, fadeEnd: 94, slatOpacity: 47, dimAmount: 31, saturation: 0 },
        { angle: 74, maxBlur: 0, clearZone: 23, fillTop: 56, fillMid: 54, fadeStart: 16, fadeEnd: 91, slatOpacity: 50, dimAmount: 55, saturation: 0 }
      ]
    },
    defaultAccordion: {
      name: "기본 아코디언",
      gap12: 18,
      pitch23: 120,
      pitch34: 100,
      clipGap: 10,
      perspective: 820,
      slots: [
        { angle: 0, maxBlur: 0, clearZone: 100, fillTop: 72, fillMid: 34, fadeStart: 100, fadeEnd: 100, slatOpacity: 100, dimAmount: 0, saturation: 100 },
        { angle: 44, maxBlur: 20, clearZone: 20, fillTop: 64, fillMid: 28, fadeStart: 30, fadeEnd: 88, slatOpacity: 88, dimAmount: 16, saturation: 0 },
        { angle: 54, maxBlur: 28, clearZone: 12, fillTop: 48, fillMid: 20, fadeStart: 22, fadeEnd: 80, slatOpacity: 62, dimAmount: 38, saturation: 0 },
        { angle: 62, maxBlur: 36, clearZone: 4, fillTop: 30, fillMid: 10, fadeStart: 14, fadeEnd: 70, slatOpacity: 36, dimAmount: 64, saturation: 0 }
      ]
    },
    deepPerspective: {
      name: "딥 원근감",
      gap12: 14,
      pitch23: 112,
      pitch34: 94,
      clipGap: 10,
      perspective: 580,
      slots: [
        { angle: 0, maxBlur: 0, clearZone: 100, fillTop: 72, fillMid: 34, fadeStart: 100, fadeEnd: 100, slatOpacity: 100, dimAmount: 0, saturation: 105 },
        { angle: 50, maxBlur: 28, clearZone: 14, fillTop: 62, fillMid: 26, fadeStart: 24, fadeEnd: 84, slatOpacity: 86, dimAmount: 20, saturation: 0 },
        { angle: 60, maxBlur: 36, clearZone: 6, fillTop: 44, fillMid: 16, fadeStart: 16, fadeEnd: 76, slatOpacity: 58, dimAmount: 44, saturation: 0 },
        { angle: 68, maxBlur: 44, clearZone: 0, fillTop: 26, fillMid: 8, fadeStart: 8, fadeEnd: 66, slatOpacity: 32, dimAmount: 68, saturation: 0 }
      ]
    },
    monoQueue: {
      name: "모노크롬 대기열",
      gap12: 20,
      pitch23: 110,
      pitch34: 92,
      clipGap: 6,
      perspective: 860,
      slots: [
        { angle: 0, maxBlur: 0, clearZone: 100, fillTop: 72, fillMid: 34, fadeStart: 100, fadeEnd: 100, slatOpacity: 100, dimAmount: 0, saturation: 115 },
        { angle: 36, maxBlur: 22, clearZone: 18, fillTop: 60, fillMid: 24, fadeStart: 26, fadeEnd: 86, slatOpacity: 84, dimAmount: 18, saturation: 0 },
        { angle: 48, maxBlur: 30, clearZone: 10, fillTop: 42, fillMid: 16, fadeStart: 18, fadeEnd: 78, slatOpacity: 54, dimAmount: 42, saturation: 0 },
        { angle: 58, maxBlur: 38, clearZone: 2, fillTop: 24, fillMid: 8, fadeStart: 10, fadeEnd: 68, slatOpacity: 28, dimAmount: 68, saturation: 0 }
      ]
    }
  });

  // Smooth spring (120 / 20 / 1) — 과한 바운스 없이 부드러운 카드 펼침·접힘 및 전환
  const defaultSpring = Object.freeze({ stiffness: 120, damping: 20, mass: 1.0 });

  const defaultHandleConfig = Object.freeze({
    // 두께 7.4(Full의 8보다 7.5% 가늘게). handleOffset은 카드 외곽선에서 핸들의 가운데 선까지라,
    // 보이는 틈은 handleOffset - handleThickness / 2 = 11이다. 길이 82.
    handleOffset: 14.7,
    handleThickness: 7.4,
    handleLength: 82,
    handleIntroMs: 640,
    expandDurationMs: 800, // 펼칠 때. 알약들이 떠오르는 시간(spotial-card.js의 SURFACE)과 맞춘다.
    collapseDurationMs: 520,
    clockwiseFlow: true,
    grainDissolve: 82, // 그라디언트 분해 입자 강도 (0..100%)
    handleDissolveSpeed: 18 // 스크롤 시 핸들 빠른 디졸브 속도
  });

  // 6장의 Spotial Feed 카드 (신규 컬러 A/B/C 베리에이션 우선 배치 + 4개 슬롯 1·2·3·4번 완벽 채움)
  const defaultCards = [
    {
      id: "pizza-a",
      variation: "a",
      usesProvidedAssets: true,
      pngCollapsed: rootAsset("에셋 png/카드_컬러A.png"),
      pngExpanded: rootAsset("에셋 png/카드(확장됨)_컬러A.png"),
      svgCollapsed: rootAsset("에셋 svg/카드.svg"),
      svgExpanded: rootAsset("에셋 svg/카드(확장됨).svg"),
      title: "Jordan’s\nPizza Pick",
      sources: ["Messages", "Map"],
      intent: "Eat",
      theme: "#E73B97",
      media: ["Storefront", "Margherita", "Menu Board", "Map"],
      summaryHtml:
        'You’re here now. <span class="scf-inline-pill sync">🚋 HERE</span> Open till 22:00.<br><span class="scf-inline-pill">Margherita</span> is Jordan’s pick.',
      distance: "3 min",
      placeName: "Nonna’s Slice",
      address: "Crown St, Surry Hills",
      hours: "22:00",
      noteLabel: "Your note · Jordan’s pick",
      noteQuote: "“Margherita. Stop by when nearby.”",
      actionLabel: "Open in Maps ↗",
      photoLabel: "Jordan’s photo"
    },
    {
      id: "pizza-b",
      variation: "b",
      usesProvidedAssets: true,
      pngCollapsed: rootAsset("에셋 png/카드_컬러B.png"),
      pngExpanded: rootAsset("에셋 png/카드(확장됨)_컬러B.png"),
      svgCollapsed: rootAsset("에셋 svg/카드.svg"),
      svgExpanded: rootAsset("에셋 svg/카드(확장됨).svg"),
      title: "Your Bondi\nDay, Tomorrow",
      sources: ["Maps", "Notes"],
      intent: "Plan",
      theme: "#DC302F",
      media: ["Coastal Walk", "Saltbush", "Map · Bondi", "Icebergs"],
      summaryHtml:
        'Mia’s walk starts here. Go <span class="scf-inline-pill sync">BEFORE 10</span><br>then breakfast at <span class="scf-inline-pill">Saltbush</span>.',
      distance: "14 min",
      placeName: "Bondi to Coogee",
      address: "Bondi Beach, NSW",
      hours: "09:30",
      noteLabel: "Saved tip · Coastal Walk",
      noteQuote: "“Start early before the sun hits.”",
      actionLabel: "Directions in Maps ↗",
      photoLabel: "Bondi cliff trail"
    },
    {
      id: "pizza-c",
      variation: "c",
      usesProvidedAssets: true,
      pngCollapsed: rootAsset("에셋 png/카드_컬러C.png"),
      pngExpanded: rootAsset("에셋 png/카드(확장됨)_컬러C.png"),
      svgCollapsed: rootAsset("에셋 svg/카드.svg"),
      svgExpanded: rootAsset("에셋 svg/카드(확장됨).svg"),
      title: "Harbour\nSunset View",
      sources: ["Instagram", "Camera"],
      intent: "See Refs",
      theme: "#247FAB",
      media: ["Golden Hour", "Framing", "Map · Chair", "Bridge"],
      summaryHtml:
        'Best framing at <span class="scf-inline-pill sync">17:30</span> near<br><span class="scf-inline-pill">Mrs Macquarie’s Chair</span>.',
      distance: "8 min",
      placeName: "Harbour Point",
      address: "Royal Botanic Garden",
      hours: "18:45",
      noteLabel: "Photo ref · Saved reel",
      noteQuote: "“Low angle with Opera House left.”",
      actionLabel: "Frame in Camera ↗",
      photoLabel: "Harbour golden hour"
    },
    {
      id: "quay",
      usesProvidedAssets: false,
      title: "Circular Quay\nat Dawn",
      sources: ["Instagram", "Maps"],
      intent: "Visit",
      theme: "#D95F86",
      media: ["Ferry Deck", "Sunrise", "Map · Wharf 3", "Manly"],
      summaryHtml:
        'You liked this spot in October. Catch<br><span class="scf-inline-pill sync">06:00</span> ferry to <span class="scf-inline-pill">Manly</span>.',
      distance: "11 min",
      placeName: "Wharf 3 · Manly",
      address: "Circular Quay, Sydney",
      hours: "06:15",
      noteLabel: "Saved post · October",
      noteQuote: "“First ferry has empty upper deck.”",
      actionLabel: "Check Ferry Times ↗",
      photoLabel: "Circular Quay dawn"
    },
    {
      id: "kit",
      usesProvidedAssets: false,
      title: "Beach Kit\nfor Tomorrow",
      sources: ["Shopping", "Notes"],
      intent: "Buy",
      theme: "#F2A93B",
      media: ["SPF 50+", "Linen Towel", "Cart · Bondi", "Sun Hat"],
      summaryHtml:
        'Sunscreen and towel are unchecked.<br><span class="scf-inline-pill sync">SPF 50+</span> recommended for coast.',
      distance: "5 min",
      placeName: "Sunday Shore",
      address: "Surry Hills Pharmacy",
      hours: "21:30",
      noteLabel: "Packing list · 2 left",
      noteQuote: "“Grab reef-safe sunscreen before 10.”",
      actionLabel: "Open Cart ↗",
      photoLabel: "Beach essentials"
    },
    {
      id: "prep",
      usesProvidedAssets: false,
      title: "Sydney Trip\nChecklist",
      sources: ["Reminders", "Wallet"],
      intent: "Plan",
      theme: "#8A7CFF",
      media: ["Opal Card", "Boarding", "Hotel · Crown", "Weather"],
      summaryHtml:
        'Day 2 starts tomorrow at <span class="scf-inline-pill sync">08:00</span>.<br><span class="scf-inline-pill">Opal Card</span> topped up & ready.',
      distance: "2 min",
      placeName: "Crown Lane Hotel",
      address: "Surry Hills, Sydney",
      hours: "24:00",
      noteLabel: "Day 2 · Morning plan",
      noteQuote: "“Bus 333 from Oxford St to Bondi.”",
      actionLabel: "Open Reminders ↗",
      photoLabel: "Itinerary card"
    }
  ];

  // Analytical unit step spring response
  function springCurve({ stiffness, damping, mass }) {
    const w = Math.sqrt(stiffness / mass);
    const decay = damping / (2 * mass);
    let response, settle;
    if (Math.abs(decay - w) < 0.0001) {
      response = t => 1 - (1 + w * t) * Math.exp(-w * t);
      settle = 9 / w;
    } else if (decay < w) {
      const freq = Math.sqrt(w * w - decay * decay);
      response = t =>
        1 - Math.exp(-decay * t) * (Math.cos(freq * t) + (decay / freq) * Math.sin(freq * t));
      settle = 7 / decay;
    } else {
      const slow = (w * w) / (decay + Math.sqrt(decay * decay - w * w));
      const fast = 2 * decay - slow;
      response = t => 1 - (fast * Math.exp(-slow * t) - slow * Math.exp(-fast * t)) / (fast - slow);
      settle = 7 / slow;
    }
    const end = response(settle);
    return fraction => response(clamp(fraction) * settle) / end;
  }

  /**
   * Exact inverse perspective projection clipping (3d.html 동일):
   * 주어진 기울기(angleDeg), 원근감(P), 허용 화면 높이(hMax)에서
   * 카드가 다음 슬롯과 절대 겹치지 않는 로컬 절단 높이(yCut)를 정확히 계산
   */
  function computeYCut(angleDeg, hMax, P) {
    const safeH = Math.max(24, hMax);
    const rad = (angleDeg * Math.PI) / 180;
    const denom = P * Math.cos(rad) - safeH * Math.sin(rad);
    if (denom > 1) {
      return clamp((safeH * P) / denom, 36, CARD_H_FEED);
    }
    return CARD_H_FEED;
  }

  /**
   * 핸들이 다니는 둘레: 카드의 실제 외곽선(스쿼클)을 바깥으로 d만큼 나란히 옮긴 선.
   * 카드의 모서리 값이 바뀌어도 간격이 어디서나 d로 남는다. 짧은 직선들로 적는다.
   */
  const cornerCache = new Map();
  function getPerimeterSegments(W, H, R, d, ox, oy) {
    const key = `${R}_${d}`;
    let tl = cornerCache.get(key);
    if (!tl) {
      tl = window.SpotialCardShape.offsetCorner(R, CARD_SMOOTHING, d);
      cornerCache.set(key, tl);
    }
    // 시계 방향: 왼쪽 위 → 오른쪽 위 → 오른쪽 아래 → 왼쪽 아래
    const flipped = [...tl].reverse();
    const corners4 = [
      tl,
      flipped.map(([x, y]) => [W - x, y]),
      tl.map(([x, y]) => [W - x, H - y]),
      flipped.map(([x, y]) => [x, H - y])
    ];

    const segs = [];
    let acc = 0;
    const line = (a, b) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.001) return;
      segs.push({ x0: ox + a[0], y0: oy + a[1], x1: ox + b[0], y1: oy + b[1], len, start: acc, end: acc + len });
      acc += len;
    };
    const spans = corners4.map((points, i) => {
      const start = acc;
      for (let k = 1; k < points.length; k++) line(points[k - 1], points[k]);
      const span = { start, len: acc - start };
      line(points[points.length - 1], corners4[(i + 1) % 4][0]);
      return span;
    });

    const [TL, TR, BR, BL] = spans.map(span => span.start + span.len / 2);
    const Lc = spans[0].len;
    return { segs, total: acc, Lc, Lh: TR - TL - Lc, Lv: BR - TR - Lc, corners: { TL, TR, BR, BL } };
  }

  function pointOnSegment(seg, localS) {
    const f = seg.len > 0 ? clamp(localS / seg.len) : 0;
    const tx = (seg.x1 - seg.x0) / (seg.len || 1);
    const ty = (seg.y1 - seg.y0) / (seg.len || 1);
    return { x: lerp(seg.x0, seg.x1, f), y: lerp(seg.y0, seg.y1, f), tx, ty, nx: ty, ny: -tx };
  }

  function pointOnPerimeter(geom, s) {
    const ws = mod(s, geom.total);
    for (const seg of geom.segs) {
      if (ws <= seg.end || seg === geom.segs[geom.segs.length - 1]) {
        return pointOnSegment(seg, ws - seg.start);
      }
    }
    return pointOnSegment(geom.segs[0], 0);
  }

  function buildClosedTrackPath(geom) {
    const points = geom.segs.map(s => `${s.x0.toFixed(2)} ${s.y0.toFixed(2)}`);
    return `M ${points.join(" L ")} Z`;
  }

  function buildPerimeterSubpath(geom, sStart, sEnd) {
    const span = sEnd - sStart;
    if (span <= 0.25) return "";
    const total = geom.total;
    const clampedSpan = Math.min(span, total - 0.5);
    const startW = mod(sStart, total);
    const endW = startW + clampedSpan;
    const intervals = endW <= total ? [[startW, endW]] : [[startW, total], [0, endW - total]];

    const cmds = [];
    let moved = false;
    for (const [ia, ib] of intervals) {
      for (const seg of geom.segs) {
        if (seg.len <= 0) continue;
        const a = Math.max(ia, seg.start);
        const b = Math.min(ib, seg.end);
        if (b - a <= 0.01) continue;
        const p0 = pointOnSegment(seg, a - seg.start);
        const p1 = pointOnSegment(seg, b - seg.start);
        if (!moved) {
          cmds.push(`M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)}`);
          moved = true;
        }
        cmds.push(`L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`);
      }
    }
    return cmds.join(" ");
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function clonePresetSlots(presetKey) {
    return presets[presetKey].slots.map(s => ({ ...s }));
  }

  class SpotialCardFeed extends HTMLElement {
    static defaultTokens = defaultTokens;
    static presets = presets;
    static defaultSpring = defaultSpring;
    static defaultHandleConfig = defaultHandleConfig;
    static defaultCards = defaultCards;
    static SLOT_LABELS = SLOT_LABELS;
    static SLOT_SHORT = SLOT_SHORT;
    static CARD_H_FEED = CARD_H_FEED;
    static computeYCut = computeYCut;

    // 3D Accordion State (100% aligned with Card Interactioin.JS.txt & 3d.html)
    presetKey = "spotialFeed";
    spacing = {
      gap12: presets.spotialFeed.gap12,
      pitch23: presets.spotialFeed.pitch23,
      pitch34: presets.spotialFeed.pitch34,
      clipGap: presets.spotialFeed.clipGap,
      perspective: presets.spotialFeed.perspective
    };
    slots = clonePresetSlots("spotialFeed");
    selectedSlot = 1; // 2번 (대기1) 기본 편집 슬롯
    options = {
      autoClip: true,
      infiniteLoop: true,
      bottomGlow: true,
      showSlotHighlight: false
    };
    handleConfig = { ...defaultHandleConfig };
    spring = { ...defaultSpring };
    curve = springCurve(defaultSpring);

    cards = defaultCards.map(c => ({ ...c, sources: [...c.sources], media: [...c.media] }));
    guiMode = "live"; // "live" | "png" | "svg" (기본 live 벡터 렌더링으로 타 기기 화질저하 방지)
    speed = 1;
    paused = false;
    needsRender = true;

    // Continuous animation & scroll physics
    scrollPos = 0;
    scrollTarget = 0;
    scrollVel = 0;
    trailPos = 0; // 위로 넘어가는 카드가 따르는, 조금 뒤처진 위치
    trailVel = 0;
    expandProgress = 0;
    expandTarget = 0;
    expandAnim = null;
    handleIntro = 0;
    introAnim = null;
    handleScrollAlpha = 1; // 스크롤 시 핸들 고속 디졸브 상태 (1 = 표시, 0 = 빠르게 사라짐)

    // Pointer / Pinch / Wheel gesture state
    activePointers = new Map();
    pinchPointers = new Map(); // 핀치를 받는 면에 닿은 손가락들
    pinchSurface = null;
    pinchOff = null;
    pinchedAt = 0; // 핀치가 끝난 때. 직후에 손가락을 떼며 생기는 누름은 버린다.
    gesture = null;
    lastWheelAt = 0;
    wheelRun = { sum: 0, locked: false, steppedAt: 0, floor: Infinity, at: 0 };
    wheelPinchTimer = 0;
    gesturePillTimer = 0;
    rafId = 0;
    lastTick = 0;
    lastActiveIndex = 0;
    viewportScale = 1;
    reduced = matchMedia("(prefers-reduced-motion: reduce)");

    connectedCallback() {
      if (!this.viewport) this.build();
      this.resizeObserver?.observe(this);
      this.reduced.addEventListener("change", this.onReducedChange);
      this.ready = this.prepare();
    }

    disconnectedCallback() {
      cancelAnimationFrame(this.rafId);
      this.resizeObserver?.disconnect();
      clearTimeout(this.wheelPinchTimer);
      clearTimeout(this.gesturePillTimer);
      this.reduced.removeEventListener("change", this.onReducedChange);
    }

    onReducedChange = () => {
      if (this.reduced.matches) {
        this.handleIntro = 1;
        this.expandProgress = this.expandTarget;
        this.scrollPos = Math.round(this.scrollTarget);
        this.trailPos = this.scrollPos;
        this.render();
      }
    };

    async prepare() {
      await stylesheetReady;
      await Promise.allSettled([
        document.fonts.load("700 36px SpotialFamiljen"),
        document.fonts.load("700 18px SpotialSyncopate")
      ]);
      if (this.isConnected) {
        this.replayHandleIntro();
        this.startLoop();
      }
    }

    get activeIndex() {
      const n = this.cards.length;
      if (this.options.infiniteLoop) return mod(Math.round(this.scrollPos), n);
      return clamp(Math.round(this.scrollPos), 0, n - 1);
    }

    get expanded() {
      return this.expandTarget > 0.5;
    }

    build() {
      this.innerHTML = `
        <div class="scf-viewport">
          <div class="scf-top-fade"></div>
          <div class="scf-stack" role="region" aria-label="Spotial Feed 4-Slot 3D 카드 스택"></div>
          <div class="scf-bottom-glow"></div>
          <svg class="scf-handle-layer" viewBox="0 0 ${STAGE_W} ${STAGE_H}" aria-hidden="true"></svg>
          <button type="button" class="scf-handle-hit" data-handle="0" aria-label="상단 핸들 당기기 또는 탭하여 카드 펼치기/접기"></button>
          <button type="button" class="scf-handle-hit" data-handle="1" aria-label="하단 핸들 당기기 또는 탭하여 카드 펼치기/접기"></button>
          <div class="scf-gesture-pill" aria-hidden="true"></div>
          <span class="scf-live-region" role="status"></span>
        </div>
      `;

      this.viewport = this.querySelector(".scf-viewport");
      this.stackEl = this.querySelector(".scf-stack");
      this.bottomGlowEl = this.querySelector(".scf-bottom-glow");
      this.handleSvg = this.querySelector(".scf-handle-layer");
      this.handleHits = [...this.querySelectorAll(".scf-handle-hit")];
      this.gesturePill = this.querySelector(".scf-gesture-pill");
      this.liveRegion = this.querySelector(".scf-live-region");

      this.trackPathEl = createSvgEl("path", { class: "scf-handle-track" });
      this.handleGlowEls = [
        createSvgEl("path", { class: "scf-handle-glow" }),
        createSvgEl("path", { class: "scf-handle-glow" })
      ];
      this.handlePathEls = [
        createSvgEl("path", { class: "scf-handle-path" }),
        createSvgEl("path", { class: "scf-handle-path" })
      ];
      this.handleSvg.append(
        this.trackPathEl,
        this.handleGlowEls[0],
        this.handleGlowEls[1],
        this.handlePathEls[0],
        this.handlePathEls[1]
      );

      this.buildCards();
      this.bindEvents();
      this.applyOptions();

      this.resizeObserver = new ResizeObserver(([entry]) => {
        const w = entry.contentRect.width;
        const scale = w > 0 && w < STAGE_W ? w / STAGE_W : 1;
        this.viewportScale = scale;
        this.viewport.style.transformOrigin = "top left";
        this.viewport.style.transform = scale < 0.999 ? `scale(${scale.toFixed(4)})` : "";
        this.style.height = Math.round(STAGE_H * scale) + "px";
      });

      this.render();
    }

    buildCards() {
      this.stackEl.replaceChildren();
      const pblurLayersHtml = "";

      this.cardNodes = this.cards.map((card, index) => {
        const wrap = document.createElement("div");
        wrap.className = "scf-card-wrap";
        wrap.dataset.index = String(index);

        const el = document.createElement("article");
        el.className = "scf-card";

        // Content container (saturation filter is applied ONLY here so backdrop-filter in pblur-stack works!)
        const content = document.createElement("div");
        content.className = "scf-card-content";

        let assetCollapsed = null;
        let assetExpanded = null;
        let assetActions = null;

        if (card.usesProvidedAssets) {
          assetCollapsed = document.createElement("div");
          assetCollapsed.className = "scf-asset-layer scf-asset-collapsed";
          const imgC = document.createElement("img");
          imgC.alt = card.title.replace(/\n/g, " ") + " (피드 카드)";
          imgC.src = this.guiMode === "svg" ? card.svgCollapsed : card.pngCollapsed;
          assetCollapsed.append(imgC);

          assetExpanded = document.createElement("div");
          assetExpanded.className = "scf-asset-layer scf-asset-expanded";
          const imgE = document.createElement("img");
          imgE.alt = card.title.replace(/\n/g, " ") + " (확장 요약 카드)";
          imgE.src = this.guiMode === "svg" ? card.svgExpanded : card.pngExpanded;
          assetExpanded.append(imgE);

          assetActions = document.createElement("div");
          assetActions.className = "scf-asset-actions";
          assetActions.innerHTML = `
            <button type="button" data-action="collapse" title="카드 접기" aria-label="카드 접기"></button>
            <button type="button" data-action="refresh" title="위젯 재생성" aria-label="위젯 재생성"></button>
          `;
          content.append(assetCollapsed, assetExpanded, assetActions);
        }

        const liveCard = document.createElement("div");
        liveCard.className = "scf-live-card";
        liveCard.style.setProperty("--card-theme", card.theme);
        const unit = this.createCardUnit?.(card, index);
        if (unit) {
          // 초기 진입 시 중앙(0번) 카드만 활성화, 나머지 대기 카드는 전부 비활성(dormant)으로 시작해 부하 차단
          if (index !== 0 && typeof unit.setDormant === "function") {
            unit.setDormant(true);
          }
          liveCard.append(unit);
        } else {
          liveCard.innerHTML = this.renderLiveCardMarkup(card);
        }
        content.append(liveCard);

        // 3d.html overlay stack + seamless monochrome wait slat (헤더 숨김 + 심리스 원근 블러)
        const waitSlat = document.createElement("div");
        waitSlat.className = "scf-wait-slat";

        const pblurStack = document.createElement("div");
        pblurStack.className = "scf-pblur-stack";
        pblurStack.innerHTML = pblurLayersHtml;

        const bottomFade = document.createElement("div");
        bottomFade.className = "scf-bottom-fade";

        const grainDisperse = document.createElement("div");
        grainDisperse.className = "scf-grain-disperse";

        const grainStipple = document.createElement("div");
        grainStipple.className = "scf-grain-stipple";

        const depthDim = document.createElement("div");
        depthDim.className = "scf-depth-dim";

        const rim = document.createElement("div");
        rim.className = "scf-slat-rim";

        const editIndicator = document.createElement("div");
        editIndicator.className = "scf-slot-indicator";
        const editPill = document.createElement("span");
        editPill.className = "scf-slot-pill";
        editPill.textContent = "편집 중";
        editIndicator.append(editPill);

        el.append(content, pblurStack, waitSlat, bottomFade, grainDisperse, grainStipple, depthDim, rim, editIndicator);

        // 대기 카드: 피그마의 판 모양 (card-asset/wait-slat.js). backdrop-filter를 쓰지 않는다.
        const plbGroup = document.createElement("div");
        plbGroup.className = "scf-plb-group";
        const slat = window.SpotialWaitSlat.create(plbGroup);

        // 레거시 호환용 비어 있는 플레이스홀더 (DOM 레이어 0개)
        const bgBlurSheet = document.createElement("div");
        bgBlurSheet.className = "scf-bgblur-sheet";
        const bgBlurSteps = [];

        const pastGroup = document.createElement("div");
        pastGroup.className = "scf-past-group";
        const past = window.SpotialWaitSlat.createPast(pastGroup);

        wrap.append(pastGroup, el, plbGroup);
        this.stackEl.append(wrap);

        // Card click: action buttons or clicking a waiting card scrolls it into Slot 1
        el.addEventListener("click", e => {
          const btn = e.target.closest("[data-action]");
          if (btn) {
            e.stopPropagation();
            if (btn.dataset.action === "collapse") {
              // 펼친 카드의 화살표는 Full로 들어간다. 받아 주는 곳이 없으면 접는다.
              if (this.requestFull()) this.setExpanded(false);
            } else if (btn.dataset.action === "refresh") {
              if (unit) { unit.replayGeneration(); return; }
              btn.classList.remove("spinning");
              void btn.offsetWidth;
              btn.classList.add("spinning");
              this.showGesturePill("Summary 위젯 재생성");
            }
            return;
          }
          if (this.gesture?.moved) return;
          const rel = this.getRelativeOffset(index, this.scrollTarget);
          if (Math.abs(rel) > 0.15) {
            this.scrollBySteps(Math.round(rel));
          }
        });

        return {
          index,
          card,
          wrap,
          el,
          content,
          assetCollapsed,
          assetExpanded,
          assetActions,
          liveCard,
          unit,
          waitSlat,
          plbGroup,
          slat,
          pastGroup,
          past,
          bgBlurSheet,
          bgBlurSteps,
          pblurStack,
          pblurLayers: [],
          bottomFade,
          grainDisperse,
          grainStipple,
          depthDim,
          rim,
          editIndicator,
          editPill,
          lastBlurKey: "",
          lastFadeKey: "",
          lastSatKey: ""
        };
      });

      this.syncGuiMode();
    }

    renderLiveCardMarkup(card) {
      const chipsHtml =
        card.sources.map(s => `<span class="scf-chip-source">${s}</span>`).join("") +
        `<span class="scf-chip-intent">${card.intent}</span>`;
      const mediaHtml = card.media
        .slice(0, 4)
        .map((label, idx) => `<div class="scf-media-item" data-idx="${idx}">${label}</div>`)
        .join("");

      return `
        <div class="scf-live-bg-radial"></div>
        <div class="scf-live-inner-panel"></div>
        <div class="scf-live-inner-solid"></div>
        <div class="scf-live-header">
          <h3 class="scf-live-title">${card.title}</h3>
          <div class="scf-live-chips">${chipsHtml}</div>
        </div>
        <div class="scf-live-media">
          ${mediaHtml}
          <div class="scf-media-plus" aria-hidden="true">+</div>
        </div>
        <div class="scf-live-summary">${card.summaryHtml}</div>
        <div class="scf-live-widgets">
          <div class="scf-widget-grid">
            <div class="scf-bubble distance">
              <svg width="18" height="22" viewBox="0 0 20 24" fill="none" aria-hidden="true">
                <path d="M10 1C5.03 1 1 5.03 1 10C1 15.8 10 23 10 23C10 23 19 15.8 19 10C19 5.03 14.97 1 10 1ZM10 13.5C8.07 13.5 6.5 11.93 6.5 10C6.5 8.07 8.07 6.5 10 6.5C11.93 6.5 13.5 8.07 13.5 10C13.5 11.93 11.93 13.5 10 13.5Z" fill="#fff"/>
              </svg>
              <span>${card.distance}</span>
            </div>
            <div class="scf-bubble">
              <div class="scf-bubble-title">${card.placeName}</div>
              <div class="scf-bubble-meta">${card.address}</div>
              <div class="scf-bubble-time">Open till <strong>${card.hours}</strong></div>
            </div>
            <div class="scf-bubble">
              <div class="scf-bubble-meta">${card.noteLabel}</div>
              <div class="scf-bubble-title" style="margin-top:4px;font-size:14px;line-height:1.25">${card.noteQuote}</div>
            </div>
            <div class="scf-bubble photo">${card.photoLabel}</div>
            <div class="scf-bubble action">${card.actionLabel}</div>
          </div>
          <div class="scf-summary-footer">
            <button type="button" class="scf-footer-btn" data-action="collapse" aria-label="카드 접기">
              <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
                <path d="M21 7L7 21M7 21H19M7 21V9" stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
            <button type="button" class="scf-footer-btn" data-action="refresh" aria-label="위젯 재생성">
              <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
                <path d="M16 4.5C9.65 4.5 4.5 9.65 4.5 16C4.5 22.35 9.65 27.5 16 27.5C22.35 27.5 27.5 22.35 27.5 16C27.5 15.1 27.4 14.2 27.2 13.4" stroke="white" stroke-width="2.5" stroke-linecap="round"/>
                <path d="M25.5 4.5V10.5H19.5" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
          </div>
        </div>
      `;
    }

    syncGuiMode() {
      for (const node of this.cardNodes) {
        const useAssets = node.card.usesProvidedAssets && this.guiMode !== "live";
        if (node.assetCollapsed && node.assetExpanded) {
          node.assetCollapsed.hidden = !useAssets;
          node.assetExpanded.hidden = !useAssets;
          node.assetActions.hidden = !useAssets;
          const imgC = node.assetCollapsed.querySelector("img");
          const imgE = node.assetExpanded.querySelector("img");
          imgC.src = this.guiMode === "svg" ? node.card.svgCollapsed : node.card.pngCollapsed;
          imgE.src = this.guiMode === "svg" ? node.card.svgExpanded : node.card.pngExpanded;
        }
        node.liveCard.hidden = useAssets;
      }
    }

    applyOptions() {
      this.dataset.slotHighlight = String(Boolean(this.options.showSlotHighlight));
      this.bottomGlowEl.hidden = !this.options.bottomGlow;
    }

    // 3d.html exact relative offset (N = 6 -> slots 0, 1, 2, 3, 4, -1 always populated!)
    getRelativeOffset(cardIndex, progress) {
      const N = this.cards.length;
      if (this.options.infiniteLoop) {
        let rel = (((cardIndex - progress) % N) + N) % N;
        if (rel > N - 1.5) rel -= N;
        return rel;
      }
      return cardIndex - progress;
    }

    // 3d.html exact piecewise-linear slot sampler for d in [0 .. 4]
    sampleSlotAt(d) {
      const y0 = ACTIVE_TOP;
      const y1 = ACTIVE_TOP + CARD_H_FEED + this.spacing.gap12;
      const y2 = y1 + this.spacing.pitch23;
      const y3 = y2 + this.spacing.pitch34;
      const y4 = y3 + this.spacing.pitch34;

      const s = this.slots.map(slot => ({ ...SLOT_DEFAULTS, ...slot }));
      const s4 = {
        angle: Math.min(78, s[3].angle + 6),
        maxBlur: Math.max(0, s[3].maxBlur + 8),
        clearZone: Math.max(0, s[3].clearZone - 4),
        fillTop: Math.max(0, s[3].fillTop - 14),
        fillMid: Math.max(0, s[3].fillMid - 6),
        fadeStart: Math.max(0, s[3].fadeStart - 6),
        fadeEnd: Math.max(20, s[3].fadeEnd - 10),
        slatOpacity: Math.max(0, s[3].slatOpacity - 24),
        dimAmount: Math.min(95, s[3].dimAmount + 18),
        saturation: Math.max(0, s[3].saturation - 12)
      };

      const yPoints = [y0, y1, y2, y3, y4];
      const slotPoints = [s[0], s[1], s[2], s[3], s4];
      const pitchPoints = [
        CARD_H_FEED,
        this.spacing.pitch23,
        this.spacing.pitch34,
        this.spacing.pitch34,
        this.spacing.pitch34
      ];

      if (d <= 0) {
        return { y: y0, ...s[0], availablePitch: CARD_H_FEED };
      }
      if (d >= 4) {
        return { y: y4 + (d - 4) * this.spacing.pitch34, ...s4, availablePitch: this.spacing.pitch34 };
      }

      const seg = Math.floor(d);
      const t = d - seg;
      const a = slotPoints[seg];
      const b = slotPoints[seg + 1];

      return {
        y: lerp(yPoints[seg], yPoints[seg + 1], t),
        angle: lerp(a.angle, b.angle, t),
        maxBlur: lerp(a.maxBlur, b.maxBlur, t),
        clearZone: lerp(a.clearZone, b.clearZone, t),
        fillTop: lerp(a.fillTop, b.fillTop, t),
        fillMid: lerp(a.fillMid, b.fillMid, t),
        fadeStart: lerp(a.fadeStart, b.fadeStart, t),
        fadeEnd: lerp(a.fadeEnd, b.fadeEnd, t),
        slatOpacity: lerp(a.slatOpacity, b.slatOpacity, t),
        dimAmount: lerp(a.dimAmount, b.dimAmount, t),
        saturation: lerp(a.saturation, b.saturation, t),
        availablePitch: lerp(pitchPoints[seg], pitchPoints[seg + 1], t)
      };
    }

    bindEvents() {
      // Handle drag / click interactions
      this.handleHits.forEach((btn, handleIdx) => {
        btn.addEventListener("pointerdown", e => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          e.stopPropagation();
          btn.setPointerCapture(e.pointerId);
          this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (this.pinchPointers.size >= 2) return; // 두 번째 손가락은 핀치다.

          this.expandAnim = null;
          this.dataset.draggingHandle = "true";
          const rect = this.viewport.getBoundingClientRect();
          const sc = rect.width / STAGE_W || 1;
          const cx = rect.left + (PAD_X + CARD_W / 2) * sc;
          const cy = rect.top + (ACTIVE_TOP + lerp(CARD_H_FEED, CARD_H_SUMMARY, this.expandProgress) / 2) * sc;
          const startDist = Math.hypot(e.clientX - cx, e.clientY - cy);

          this.gesture = {
            type: "handle",
            pointerId: e.pointerId,
            handleIdx,
            startX: e.clientX,
            startY: e.clientY,
            cx,
            cy,
            startDist,
            startExpand: this.expandProgress,
            lastExpand: this.expandProgress,
            velocity: 0,
            lastTime: performance.now(),
            moved: false
          };
          this.showGesturePill(this.expandProgress < 0.5 ? "바깥으로 당겨 펼치기" : "안쪽으로 밀어 접기");
        });

        btn.addEventListener("pointermove", e => {
          if (!this.activePointers.has(e.pointerId)) return;
          this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (this.gesture?.type !== "handle" || this.gesture.pointerId !== e.pointerId) return;
          this.updateHandleDrag(e);
        });

        const endHandle = e => {
          this.activePointers.delete(e.pointerId);
          if (this.gesture?.type !== "handle" || this.gesture.pointerId !== e.pointerId) return;
          const g = this.gesture;
          this.gesture = null;
          this.dataset.draggingHandle = "false";

          if (!g.moved) {
            this.setExpanded(this.expandProgress < 0.5);
          } else {
            const projected = this.expandProgress + g.velocity * 0.12;
            this.animateExpandTo(projected >= 0.45 ? 1 : 0);
          }
        };

        btn.addEventListener("pointerup", endHandle);
        btn.addEventListener("pointercancel", endHandle);

        btn.addEventListener("keydown", e => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            this.setExpanded(!this.expanded);
          }
        });
      });

      // Stage pointer drag (3d.html physics) + 2-finger pinch
      this.viewport.addEventListener("pointerdown", e => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        if (e.target.closest(".scf-handle-hit") || e.target.closest("[data-action]")) return;
        this.viewport.setPointerCapture(e.pointerId);
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (this.pinchPointers.size >= 2) return; // 두 번째 손가락은 핀치다.

        this.viewport.classList.add("is-dragging");
        this.gesture = {
          type: "scroll",
          pointerId: e.pointerId,
          startY: e.clientY,
          lastY: e.clientY,
          startScroll: this.scrollPos,
          baseCard: Math.round(this.scrollTarget),
          lastTime: performance.now(),
          dragVelocityY: 0,
          moved: false
        };
        this.scrollVel = 0;
      });

      this.viewport.addEventListener("pointermove", e => {
        if (!this.activePointers.has(e.pointerId)) return;
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (this.gesture?.type === "scroll" && this.gesture.pointerId === e.pointerId) {
          const now = performance.now();
          const dyTotal = e.clientY - this.gesture.startY;
          const dt = Math.max(8, now - this.gesture.lastTime);
          const instVel = (e.clientY - this.gesture.lastY) / dt;
          this.gesture.dragVelocityY = this.gesture.dragVelocityY * 0.45 + instVel * 0.55;
          this.gesture.lastY = e.clientY;
          this.gesture.lastTime = now;
          this.needsRender = true;

          if (Math.abs(dyTotal) > 6) this.gesture.moved = true;

          // 펼친 카드는 한 장의 거리가 길어, 손가락을 더 움직여야 한 장이 넘어간다.
          const stepPx = lerp(DRAG_STEP_FEED, DRAG_STEP_SUMMARY, this.expandProgress);
          let nextProgress = this.gesture.startScroll - dyTotal / stepPx;
          // 펼친 카드는 한 장 너머로 끌면 거의 따라오지 않는다.
          if (this.expanded) {
            const off = nextProgress - this.gesture.baseCard;
            if (Math.abs(off) > 1) {
              nextProgress = this.gesture.baseCard + Math.sign(off) * (1 + (Math.abs(off) - 1) * SUMMARY_SWIPE.overdrag);
            }
          }
          if (!this.options.infiniteLoop) {
            const maxIdx = this.cards.length - 1;
            if (nextProgress < 0) nextProgress *= 0.28;
            else if (nextProgress > maxIdx) nextProgress = maxIdx + (nextProgress - maxIdx) * 0.28;
          }
          this.scrollPos = nextProgress;
          this.scrollTarget = nextProgress;
        }
      });

      const endViewportPointer = e => {
        this.activePointers.delete(e.pointerId);
        if (this.gesture?.type === "scroll" && this.gesture.pointerId === e.pointerId) {
          const g = this.gesture;
          this.viewport.classList.remove("is-dragging");
          if (this.createCardUnit && !g.moved && e.type === "pointerup") {
            const topEl = document.elementFromPoint(e.clientX, e.clientY);
            const hit = topEl?.closest(".scf-card-wrap");
            if (hit && this.stackEl.contains(hit)) {
              const index = Number(hit.dataset.index);
              if (index === this.activeIndex) {
                // 카드 내부 터치로 확장하지 않고, 개별 미디어/위젯 Pill 터치만 감지해 서비스 이동 훅 제공
                const itemEl = topEl?.closest(".sc-media-item, .sc-media-plus, .sc-widget");
                if (itemEl) {
                  itemEl.classList.add("is-tapped");
                  window.setTimeout(() => itemEl.classList.remove("is-tapped"), 180);
                  const itemType = itemEl.classList.contains("sc-media-plus")
                    ? "media-add"
                    : itemEl.classList.contains("sc-media-item")
                      ? "media"
                      : "widget";
                  const itemIndex = Number(itemEl.dataset.media ?? itemEl.dataset.w ?? -1);
                  const label = (itemEl.textContent || "").trim();
                  this.dispatchEvent(
                    new CustomEvent("spotial-item-tap", {
                      bubbles: true,
                      detail: { card: this.cards[index], cardIndex: index, itemType, itemIndex, label }
                    })
                  );
                }
              } else {
                this.scrollToCard(index);
              }
            }
          }
          try {
            this.viewport.releasePointerCapture(e.pointerId);
          } catch (_) {}

          if (g.moved) {
            const flickBoost = -g.dragVelocityY * 0.4;
            let snapped = Math.round(this.scrollPos + flickBoost);
            // 펼친 Summary는 읽는 화면이라 세게 넘겨도 한 장씩만 간다.
            if (this.expanded) snapped = g.baseCard + this.summarySwipeStep(g);
            if (!this.options.infiniteLoop) {
              snapped = clamp(snapped, 0, this.cards.length - 1);
            }
            this.scrollTarget = snapped;
          }

          setTimeout(() => {
            if (this.gesture === g) this.gesture = null;
          }, 40);
          if (!g.moved) this.gesture = null;
        }
      };

      this.viewport.addEventListener("pointerup", endViewportPointer);
      this.viewport.addEventListener("pointercancel", endViewportPointer);

      // Wheel: discrete crisp card steps (3d.html feel) + Ctrl+Wheel pinch zoom/out
      this.viewport.addEventListener(
        "wheel",
        e => {
          e.preventDefault();
          if (e.ctrlKey || e.metaKey) return; // 핀치(ctrl+휠)는 핀치를 받는 면에서 처리한다.

          if (this.expanded) {
            this.summaryWheel(e);
            return;
          }

          const now = Date.now();
          if (now - this.lastWheelAt < 220) return;
          if (Math.abs(e.deltaY) < 10) return;
          this.lastWheelAt = now;
          this.scrollBySteps(e.deltaY > 0 ? 1 : -1);
        },
        { passive: false }
      );

      this.setPinchSurface(this.pinchSurface || this.viewport);
    }

    // 핀치를 받는 면. Feed에서는 화면 전체라, 카드 밖(머리글, 대기 카드, 입력창 둘레)에서도 벌리고 오므릴 수 있다.
    setPinchSurface(surface) {
      this.pinchOff?.();
      this.pinchSurface = surface;
      const off = [];
      const on = (type, listener, options) => {
        surface.addEventListener(type, listener, options);
        off.push(() => surface.removeEventListener(type, listener, options));
      };
      this.pinchOff = () => off.forEach(remove => remove());

      // 손가락은 가장 먼저 받는다(capture). 핸들처럼 알림을 멈추는 곳에 닿아도 센다.
      const early = { capture: true };
      on("pointerdown", e => {
        if (this.paused) return;
        if (e.isPrimary) this.pinchPointers.clear(); // 첫 손가락이면 남은 기록은 놓친 것이다.
        this.pinchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.pinchPointers.size === 2) this.beginPinchGesture();
      }, early);
      on("pointermove", e => {
        if (!this.pinchPointers.has(e.pointerId)) return;
        this.pinchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.gesture?.type === "pinch") this.updatePinchGesture();
      }, early);
      const lift = e => {
        if (!this.pinchPointers.delete(e.pointerId)) return;
        if (this.pinchPointers.size >= 2) return;
        if (this.gesture?.type === "pinch") {
          this.pinchedAt = performance.now();
          this.endPinchGesture();
        }
      };
      on("pointerup", lift, early);
      on("pointercancel", lift, early);
      on("click", e => {
        if (performance.now() - this.pinchedAt > 400) return;
        e.preventDefault();
        e.stopPropagation();
      }, early);

      on("wheel", e => {
        if (!(e.ctrlKey || e.metaKey)) return;
        e.preventDefault();
        if (!this.paused) this.wheelPinch(e);
      }, { passive: false });

      // Safari native trackpad / touch gesture events
      let safariStartExpand = 0;
      on("gesturestart", e => {
        e.preventDefault();
        if (this.paused) return;
        safariStartExpand = this.expandProgress;
        this.gestureEntered = false;
        this.expandAnim = null;
        this.dataset.draggingHandle = "true";
      });
      on("gesturechange", e => {
        e.preventDefault();
        if (this.paused || this.gestureEntered) return;
        // 펼친 카드를 더 벌리면 Full로(앱의 핀치와 같은 1.25배, full-app/src/detail/pinch.ts)
        if (safariStartExpand >= 0.9 && e.scale >= 1.25) {
          this.gestureEntered = true;
          this.requestFull();
          return;
        }
        this.expandProgress = clamp(safariStartExpand + (e.scale - 1) * 1.45);
        this.expandTarget = this.expandProgress;
        this.showGesturePill(e.scale >= 1 ? "핀치줌 · 펼치는 중" : "핀치아웃 · 접는 중");
      });
      on("gestureend", e => {
        e.preventDefault();
        if (this.paused || this.gestureEntered) return;
        this.dataset.draggingHandle = "false";
        this.animateExpandTo(this.expandProgress >= 0.45 ? 1 : 0);
      });
    }

    // 트랙패드의 핀치(ctrl+휠)
    wheelPinch(e) {
      this.expandAnim = null;
      const delta = -e.deltaY * 0.0085;
      // 트랙패드의 벌리기는 잘게 나뉘어 오므로 모아서 본다.
      if (this.expandProgress >= 0.98 && delta > 0) {
        this.fullPinch = (this.fullPinch || 0) + delta;
        clearTimeout(this.fullPinchTimer);
        this.fullPinchTimer = setTimeout(() => (this.fullPinch = 0), 200);
        if (this.fullPinch > 0.25) {
          this.fullPinch = 0;
          this.requestFull();
        }
        return;
      }
      this.expandProgress = clamp(this.expandProgress + delta);
      this.expandTarget = this.expandProgress;
      this.dataset.draggingHandle = "true";
      this.showGesturePill(delta >= 0 ? "핀치줌 · 카드 펼치는 중" : "핀치아웃 · 카드 접는 중");

      clearTimeout(this.wheelPinchTimer);
      this.wheelPinchTimer = setTimeout(() => {
        this.dataset.draggingHandle = "false";
        this.animateExpandTo(this.expandProgress >= 0.45 ? 1 : 0);
      }, 130);
    }

    updateHandleDrag(e) {
      const g = this.gesture;
      if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 5) g.moved = true;
      const sc = this.viewport.getBoundingClientRect().width / STAGE_W || 1;
      const currDist = Math.hypot(e.clientX - g.cx, e.clientY - g.cy);
      const radialDelta = currDist - g.startDist;
      if (g.startExpand >= 0.9 && radialDelta > 28 * sc && !g.enteredFull) {
        g.enteredFull = true;
        this.gesture = null;
        this.dataset.draggingHandle = "false";
        this.dispatchEvent(
          new CustomEvent("enter-full", {
            detail: { card: this.cards[this.activeIndex], index: this.activeIndex }
          })
        );
        return;
      }
      const nextExpand = clamp(g.startExpand + radialDelta / (125 * sc));

      const now = performance.now();
      const dt = Math.max(8, now - g.lastTime) / 1000;
      g.velocity = (nextExpand - g.lastExpand) / dt;
      g.lastExpand = nextExpand;
      g.lastTime = now;

      this.expandProgress = nextExpand;
      this.expandTarget = nextExpand;
    }

    beginPinchGesture() {
      const pts = [...this.pinchPointers.values()];
      if (pts.length < 2) return;
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.expandAnim = null;
      // 한 손가락으로 끌던 중이면 보던 카드로 되돌린다.
      if (this.gesture?.type === "scroll") this.scrollTarget = this.gesture.baseCard;
      this.viewport.classList.remove("is-dragging");
      this.dataset.draggingHandle = "true";
      this.gesture = {
        type: "pinch",
        startDist: Math.max(20, dist),
        startExpand: this.expandProgress
      };
      this.showGesturePill("핀치 제스처 감지됨");
    }

    updatePinchGesture() {
      const pts = [...this.pinchPointers.values()];
      if (pts.length < 2 || !this.gesture) return;
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const deltaPx = dist - this.gesture.startDist;
      if (this.gesture.startExpand >= 0.9 && deltaPx > 42 && !this.gesture.enteredFull) {
        this.gesture.enteredFull = true;
        this.gesture = null;
        this.dataset.draggingHandle = "false";
        this.dispatchEvent(
          new CustomEvent("enter-full", {
            detail: { card: this.cards[this.activeIndex], index: this.activeIndex }
          })
        );
        return;
      }
      const next = clamp(this.gesture.startExpand + deltaPx / 140);
      this.expandProgress = next;
      this.expandTarget = next;
      this.showGesturePill(deltaPx >= 0 ? "핀치줌 · 카드 펼치는 중" : "핀치아웃 · 카드 접는 중");
    }

    endPinchGesture() {
      this.gesture = null;
      this.dataset.draggingHandle = "false";
      this.animateExpandTo(this.expandProgress >= 0.45 ? 1 : 0);
    }

    showGesturePill(text) {
      this.gesturePill.textContent = text;
      this.gesturePill.dataset.visible = "true";
      clearTimeout(this.gesturePillTimer);
      this.gesturePillTimer = setTimeout(() => {
        this.gesturePill.dataset.visible = "false";
      }, 1150);
    }

    // ------------------------------------------------------------------
    // Public API for Studio Inspector
    // ------------------------------------------------------------------
    setExpanded(expanded, immediate = false) {
      const target = expanded ? 1 : 0;
      if (immediate || this.reduced.matches) {
        this.expandAnim = null;
        this.expandProgress = target;
        this.expandTarget = target;
        this.render();
        this.emitFrame();
        return;
      }
      this.animateExpandTo(target);
    }

    animateExpandTo(target) {
      this.expandTarget = clamp(target);
      const distance = Math.abs(this.expandTarget - this.expandProgress);
      if (distance < 0.001) {
        this.expandProgress = this.expandTarget;
        this.expandAnim = null;
        this.render();
        this.emitFrame();
        return;
      }
      const full = this.expandTarget > this.expandProgress
        ? this.handleConfig.expandDurationMs
        : this.handleConfig.collapseDurationMs ?? 520;
      this.expandAnim = {
        from: this.expandProgress,
        to: this.expandTarget,
        elapsed: 0,
        duration: Math.max(120, full * (0.45 + 0.55 * distance))
      };
      this.liveRegion.textContent =
        this.expandTarget > 0.5 ? "카드가 요약 모드로 펼쳐졌습니다" : "카드가 피드 모드로 접혔습니다";
    }

    seekExpand(fraction) {
      this.expandAnim = null;
      this.expandProgress = clamp(fraction);
      this.expandTarget = this.expandProgress;
      this.render();
      this.emitFrame();
    }

    replayHandleIntro() {
      if (this.reduced.matches) {
        this.handleIntro = 1;
        this.introAnim = null;
        this.render();
        return;
      }
      this.handleIntro = 0;
      this.introAnim = {
        elapsed: 0,
        duration: Math.max(120, this.handleConfig.handleIntroMs)
      };
    }

    // Full로 들어가 달라고 알린다. 아무도 받지 않았으면 true.
    requestFull() {
      this.gesture = null;
      this.expandAnim = null;
      this.dataset.draggingHandle = "false";
      return this.dispatchEvent(
        new CustomEvent("enter-full", {
          cancelable: true,
          detail: { card: this.cards[this.activeIndex], index: this.activeIndex }
        })
      );
    }

    // 놓았을 때 넘길 장수(-1, 0, 1). 반대로 튕기며 놓으면 제자리다.
    summarySwipeStep(g) {
      const dy = g.lastY - g.startY;
      // 멈췄다가 놓으면 마지막 속도는 세지 않는다.
      const velocity = performance.now() - g.lastTime > SUMMARY_SWIPE.rest ? 0 : g.dragVelocityY;
      if (Math.abs(velocity) >= SUMMARY_SWIPE.flick && Math.abs(dy) >= SUMMARY_SWIPE.flickDistance) {
        return Math.sign(velocity) === Math.sign(dy) ? -Math.sign(dy) : 0;
      }
      return Math.abs(dy) >= SUMMARY_SWIPE.distance ? -Math.sign(dy) : 0;
    }

    summaryWheel(e) {
      const run = this.wheelRun;
      const now = performance.now();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const size = Math.abs(delta);
      const quiet = now - run.at > SUMMARY_WHEEL.quiet;
      const fading = run.locked && now - run.steppedAt > SUMMARY_WHEEL.rearm;
      const pushedAgain = fading && size > run.floor * SUMMARY_WHEEL.rise + SUMMARY_WHEEL.bump;
      run.at = now;
      if (fading) run.floor = Math.min(run.floor, size);
      if (quiet || pushedAgain) {
        run.sum = 0;
        run.locked = false;
      }
      if (run.locked) return;
      run.sum += delta;
      if (Math.abs(run.sum) < SUMMARY_WHEEL.step) return;
      run.locked = true;
      run.steppedAt = now;
      run.floor = Infinity;
      this.scrollBySteps(Math.sign(run.sum));
    }

    scrollBySteps(delta) {
      let next = Math.round(this.scrollTarget) + delta;
      if (!this.options.infiniteLoop) {
        next = clamp(next, 0, this.cards.length - 1);
      }
      this.scrollTarget = next;
    }

    scrollToCard(index) {
      const n = this.cards.length;
      if (!this.options.infiniteLoop) {
        this.scrollTarget = clamp(index, 0, n - 1);
        return;
      }
      const currentMod = mod(Math.round(this.scrollTarget), n);
      let diff = index - currentMod;
      if (diff > n / 2) diff -= n;
      if (diff < -n / 2) diff += n;
      this.scrollTarget = Math.round(this.scrollTarget) + diff;
    }

    setGuiMode(mode) {
      if (!["png", "svg", "live"].includes(mode)) return;
      this.guiMode = mode;
      this.syncGuiMode();
      this.render();
      this.emitFrame();
    }

    setPreset(key) {
      const p = presets[key];
      if (!p) return;
      this.presetKey = key;
      this.spacing = {
        gap12: p.gap12,
        pitch23: p.pitch23,
        pitch34: p.pitch34,
        clipGap: p.clipGap,
        perspective: p.perspective
      };
      this.slots = clonePresetSlots(key);
      this.invalidateStyleCaches();
      this.render();
      this.emitFrame();
    }

    setSpacing(patch) {
      Object.assign(this.spacing, patch);
      this.presetKey = "custom";
      this.invalidateStyleCaches();
      this.render();
      this.emitFrame();
    }

    setSlotProps(slotIdx, patch) {
      if (!this.slots[slotIdx]) return;
      Object.assign(this.slots[slotIdx], patch);
      this.presetKey = "custom";
      this.invalidateStyleCaches();
      this.render();
      this.emitFrame();
    }

    setSelectedSlot(slotIdx) {
      this.selectedSlot = clamp(slotIdx, 0, 3);
      this.render();
      this.emitFrame();
    }

    autoRampSlots() {
      const base = { ...SLOT_DEFAULTS, ...this.slots[1] };
      this.slots[2] = {
        angle: clamp(base.angle + 12, 0, 78),
        maxBlur: Math.max(0, base.maxBlur + 8),
        clearZone: clamp(base.clearZone - 8, 0, 100),
        fillTop: clamp(base.fillTop - 16, 0, 100),
        fillMid: clamp(base.fillMid - 8, 0, 100),
        fadeStart: clamp(base.fadeStart - 8, 0, 100),
        fadeEnd: clamp(base.fadeEnd - 8, 15, 100),
        slatOpacity: clamp(base.slatOpacity - 24, 0, 100),
        dimAmount: clamp(base.dimAmount + 22, 0, 100),
        saturation: clamp(base.saturation, 0, 200)
      };
      this.slots[3] = {
        angle: clamp(base.angle + 22, 0, 78),
        maxBlur: Math.max(0, base.maxBlur + 16),
        clearZone: clamp(base.clearZone - 14, 0, 100),
        fillTop: clamp(base.fillTop - 32, 0, 100),
        fillMid: clamp(base.fillMid - 16, 0, 100),
        fadeStart: clamp(base.fadeStart - 16, 0, 100),
        fadeEnd: clamp(base.fadeEnd - 18, 15, 100),
        slatOpacity: clamp(base.slatOpacity - 50, 0, 100),
        dimAmount: clamp(base.dimAmount + 46, 0, 100),
        saturation: clamp(base.saturation, 0, 200)
      };
      this.presetKey = "custom";
      this.invalidateStyleCaches();
      this.render();
      this.emitFrame();
    }

    unifyQueueSlots() {
      const cur = { ...this.slots[this.selectedSlot] };
      this.slots[1] = { ...cur };
      this.slots[2] = { ...cur };
      this.slots[3] = { ...cur };
      this.presetKey = "custom";
      this.invalidateStyleCaches();
      this.render();
      this.emitFrame();
    }

    setOptions(patch) {
      Object.assign(this.options, patch);
      if (!this.options.infiniteLoop) {
        const norm = this.activeIndex;
        this.scrollTarget = norm;
        this.scrollPos = norm;
        this.trailPos = norm;
        this.scrollVel = 0;
      }
      this.applyOptions();
      this.invalidateStyleCaches();
      this.render();
      this.emitFrame();
    }

    setHandleConfig(patch) {
      Object.assign(this.handleConfig, patch);
      this.render();
      this.emitFrame();
    }

    setSpring(values) {
      const next = { ...this.spring, ...values };
      if (!Object.keys(defaultSpring).every(k => Number.isFinite(next[k]) && next[k] > 0)) return;
      this.spring = next;
      this.curve = springCurve(next);
      this.emitFrame();
    }

    updateCardContent(index, patch) {
      const card = this.cards[index];
      if (!card) return;
      Object.assign(card, patch);
      const node = this.cardNodes[index];
      if (node) {
        node.liveCard.style.setProperty("--card-theme", card.theme);
        node.liveCard.innerHTML = this.renderLiveCardMarkup(card);
      }
      this.render();
      this.emitFrame();
    }

    invalidateStyleCaches() {
      this.needsRender = true;
      for (const node of this.cardNodes) {
        node.lastBlurKey = "";
        node.lastFadeKey = "";
        node.lastSatKey = "";
        node.lastPlbKey = "";
      }
    }

    setPaused(paused) {
      this.paused = Boolean(paused);
      if (!this.paused) {
        this.lastTick = performance.now();
        this.needsRender = true;
      }
    }

    exportCssTokens() {
      const lines = [
        `/* 3D Vertical Accordion Coverflow · Per-Slot Tokens */`,
        `:root {`,
        `  --gap-1-2: ${this.spacing.gap12}px;`,
        `  --pitch-2-3: ${this.spacing.pitch23}px;`,
        `  --pitch-3-4: ${this.spacing.pitch34}px;`,
        `  --clip-gap: ${this.spacing.clipGap}px;`,
        `  --perspective: ${this.spacing.perspective}px;`
      ];
      this.slots.forEach((s, idx) => {
        const n = idx + 1;
        lines.push(
          `  /* Slot ${n} */`,
          `  --slot-${n}-angle: -${s.angle}deg;`,
          `  --slot-${n}-blur: ${s.maxBlur}px;`,
          `  --slot-${n}-clear-zone: ${s.clearZone}%;`,
          `  --slot-${n}-fade-start: ${s.fadeStart}%;`,
          `  --slot-${n}-fade-dim: ${s.dimAmount}%;`,
          `  --slot-${n}-saturation: ${s.saturation}%;`
        );
      });
      lines.push(`}`);
      return lines.join("\n");
    }

    exportJsonTokens() {
      return {
        presetKey: this.presetKey,
        guiMode: this.guiMode,
        spacing: { ...this.spacing },
        slots: this.slots.map(s => ({ ...SLOT_DEFAULTS, ...s })),
        spring: { ...this.spring },
        options: { ...this.options },
        handleConfig: { ...this.handleConfig }
      };
    }

    // ------------------------------------------------------------------
    // 60fps Spring Physics & Render Loop (Idle-Sleep + Pause 지원으로 GPU/배터리 보호)
    // ------------------------------------------------------------------
    startLoop() {
      cancelAnimationFrame(this.rafId);
      this.lastTick = performance.now();
      this.needsRender = true;

      const tick = now => {
        if (this.paused) {
          this.lastTick = now;
          this.rafId = requestAnimationFrame(tick);
          return;
        }

        const rawDt = Math.min(32, Math.max(0, now - this.lastTick));
        this.lastTick = now;
        const dt = rawDt * this.speed;

        // 1. Scroll spring physics (쫀득한 underdamped spring + velocity settling)
        const dtSec = dt / 1000;
        let moving = this.needsRender || Boolean(this.gesture);
        if (this.gesture?.type !== "scroll") {
          const displacement = this.scrollTarget - this.scrollPos;
          if (Math.abs(displacement) >= 0.0004 || Math.abs(this.scrollVel) >= 0.0004) {
            const accel = (displacement * this.spring.stiffness - this.scrollVel * this.spring.damping) / this.spring.mass;
            this.scrollVel += accel * dtSec;
            this.scrollPos += this.scrollVel * dtSec;
            moving = true;

            if (Math.abs(this.scrollTarget - this.scrollPos) < 0.0004 && Math.abs(this.scrollVel) < 0.0004) {
              this.scrollPos = this.scrollTarget;
              this.scrollVel = 0;
            }
          }
        }

        // 손으로 끄는 동안에는 손가락을 그대로 따르고, 놓은 뒤에는 같은 스프링을 느리게 따라간다.
        if (this.gesture?.type === "scroll") {
          this.trailPos = this.scrollPos;
          this.trailVel = 0;
        } else {
          const behind = this.scrollTarget - this.trailPos;
          if (Math.abs(behind) >= 0.0004 || Math.abs(this.trailVel) >= 0.0004) {
            const step = dtSec * TRAIL_PACE;
            this.trailVel += ((behind * this.spring.stiffness - this.trailVel * this.spring.damping) / this.spring.mass) * step;
            this.trailPos += this.trailVel * step;
            moving = true;
            if (Math.abs(this.scrollTarget - this.trailPos) < 0.0004 && Math.abs(this.trailVel) < 0.0004) {
              this.trailPos = this.scrollTarget;
              this.trailVel = 0;
            }
          }
        }

        // Fast handle dissolve when scrolling begins (velocity or drag or offset > 0.03)
        const scrollActive =
          (this.gesture?.type === "scroll" && this.gesture.moved) ||
          Math.abs(this.scrollPos - Math.round(this.scrollPos)) > 0.045 ||
          Math.abs(this.scrollVel) > 0.35;
        const dissolveRate = this.handleConfig.handleDissolveSpeed ?? 18;
        const prevAlpha = this.handleScrollAlpha;
        if (scrollActive) {
          this.handleScrollAlpha = Math.max(0, this.handleScrollAlpha - dtSec * dissolveRate);
        } else {
          this.handleScrollAlpha = Math.min(1, this.handleScrollAlpha + dtSec * 8.5);
        }
        if (this.handleScrollAlpha !== prevAlpha) moving = true;

        // Trigger flowing perimeter handle entrance when active card snaps in
        const currActive = this.activeIndex;
        if (currActive !== this.lastActiveIndex && Math.abs(this.scrollPos - Math.round(this.scrollPos)) < 0.22 && Math.abs(this.scrollVel) < 1.8) {
          this.lastActiveIndex = currActive;
          this.replayHandleIntro();
          moving = true;
        }

        // 2. Expand/collapse analytical spring animation
        if (this.expandAnim) {
          this.expandAnim.elapsed += dt;
          const frac = clamp(this.expandAnim.elapsed / this.expandAnim.duration);
          const eased = this.curve(frac);
          this.expandProgress = lerp(this.expandAnim.from, this.expandAnim.to, eased);
          moving = true;
          if (frac >= 1) {
            this.expandProgress = this.expandAnim.to;
            this.expandAnim = null;
          }
        }

        // 3. Handle flowing perimeter entrance animation
        if (this.introAnim) {
          this.introAnim.elapsed += dt;
          const frac = clamp(this.introAnim.elapsed / this.introAnim.duration);
          this.handleIntro = frac;
          moving = true;
          if (frac >= 1) {
            this.handleIntro = 1;
            this.introAnim = null;
          }
        }

        if (moving) {
          this.needsRender = false;
          this.render();
          this.emitFrame();
        }
        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
    }

    // d는 활성 자리에서 몇 번째인지(0 = 활성, 1 = 첫 대기, 음수 = 위로 빠져나간 카드). 카드의 위쪽 위치를 준다.
    cardTop(d, exp) {
      if (d < 0) return ACTIVE_TOP + PAST_TOP * (1 - Math.pow(1 - clamp(-d / 0.8), 2));
      const rest = this.sampleSlotAt(d).y;
      // 펼치면 1번 대기 카드는 Summary 아래에 남고(피그마), 그 뒤의 카드는 아래로 빠져 있다가 넘길 때 그 자리로 올라온다.
      const peekTop = ACTIVE_TOP + window.SpotialWaitSlat.PEEK.y;
      const open = d <= 1 ? lerp(ACTIVE_TOP, peekTop, d) : lerp(rest + 220, peekTop, clamp(2 - d));
      return lerp(rest, open, exp);
    }

    // 위로 넘어가는 카드의 한 순간. up은 올라오는 카드의 진행, u는 그보다 느린 나가는 카드의 진행(0 활성 → 1 다 넘어감).
    // 카드는 둥근 모서리를 지킨 채 위로 가며 눕고, 올라오는 카드가 아래부터 가린다.
    pastPose(up, u, exp) {
      const { PAST } = window.SpotialWaitSlat;
      const full = lerp(CARD_H_FEED, CARD_H_SUMMARY, exp);
      const top = this.cardTop(-u, exp) - ACTIVE_TOP;
      const t = clamp(u / 0.45); // 눕는 것은 글이 남아 있는 동안 눈에 보이게 앞에서 끝낸다
      const tilt = t * t * (3 - 2 * t);
      return {
        top,
        full,
        nextTop: up < 1 ? this.cardTop(1 - up, exp) - ACTIVE_TOP : 0,
        height: full * lerp(1, PAST.w / CARD_W, tilt),
        wTop: lerp(CARD_W, PAST.w, tilt),
        wBottom: lerp(CARD_W, PAST.w + 2 * PAST.flare, tilt),
        contentAlpha: clamp(1 - up / LEAVE_CONTENT),
        cardAlpha: clamp(1 - (u - 0.35) / 0.4), // 색이 걷히며 같은 모양의 회색 판으로 바뀐다
        slabAlpha: clamp((u - 0.4) / 0.35) * clamp((1 - u) / 0.14)
      };
    }

    // 대기 자리(d > 0)의 외곽선. 펼친 상태에서는 첫 대기가 Summary 아래의 판(PEEK)이고, 올라오며 Summary 카드의 모양이 된다.
    waitShape(d, exp) {
      const { SLATS, PEEK, slatAt, mix } = window.SpotialWaitSlat;
      if (d < 1) {
        const front = slatAt(0, { w: CARD_W, h: lerp(CARD_H_FEED, CARD_H_SUMMARY, exp), r: CARD_R });
        return mix(front, mix(SLATS[0], PEEK, exp), d);
      }
      const shape = slatAt(d, { w: CARD_W, h: CARD_H_FEED, r: CARD_R });
      const peek = exp * clamp(2 - d);
      return peek > 0.001 ? mix(shape, PEEK, peek) : shape;
    }

    // ------------------------------------------------------------------
    // Core 3D Accordion Renderer (Per-Slot Interpolation + Zero-Overlap + 6-Step Blur + Bottom Fade)
    // ------------------------------------------------------------------
    render() {
      const P = this.spacing.perspective;
      const exp = this.expandProgress;
      const activeH = lerp(CARD_H_FEED, CARD_H_SUMMARY, exp);

      for (let i = 0; i < this.cardNodes.length; i++) {
        const node = this.cardNodes[i];
        const {
          wrap,
          el,
          content,
          plbGroup,
          slat,
          pastGroup,
          bottomFade,
          grainDisperse,
          grainStipple,
          depthDim,
          rim,
          editIndicator,
          editPill
        } = node;

        const d = this.getRelativeOffset(i, this.scrollPos);
        const isActiveCard = Math.abs(d) < 0.5;
        // 활성 자리를 드나드는 카드는 펼친 정도를 함께 가진다. 그래야 넘기는 동안 높이가 튀지 않는다.
        // 위로 넘어간 카드는 뒤처져 남아 있는 동안에도 펼친 높이를 지킨다.
        const cardExp = d < 0.999 ? exp : 0;
        const cardH = lerp(CARD_H_FEED, CARD_H_SUMMARY, cardExp);

        let y = ACTIVE_TOP;
        let rotX = 0;
        let opacity = 1;
        let zIndex = 30;
        let yCut = cardH;
        let outlineShape = null;
        let pose = null; // 위로 넘어가는 카드(d < 0)의 모양
        let fadeStart = 100;
        let fadeEnd = 100;
        let dimAmount = 0;
        let saturation = 100;
        let rimOpacity = 0;

        if (d >= 0) {
          const sample = this.sampleSlotAt(d);
          y = this.cardTop(d, exp);
          rotX = -sample.angle;
          fadeStart = sample.fadeStart;
          fadeEnd = sample.fadeEnd;
          dimAmount = sample.dimAmount;
          saturation = sample.saturation;

          // 올라오는 중인 카드는 눕히지 않고, 대기 판과 같은 외곽선으로 자른다.
          outlineShape = d > 0.002 ? this.waitShape(d, exp) : null;
          rotX = 0;
          yCut = outlineShape ? Math.min(cardH, outlineShape.h) : cardH;

          // 4번(d=3) 이후 부드럽게 페이드아웃
          if (d <= 3) {
            opacity = 1;
          } else if (d <= 3.85) {
            opacity = clamp(1 - (d - 3) / 0.85, 0, 1);
          } else {
            opacity = 0;
          }

          // 활성 카드 펼침 시 첫 대기 뒤의 카드들은 부드럽게 아래로 페이드아웃
          opacity *= lerp(clamp(1 - exp * 1.75, 0, 1), 1, clamp(2 - d));

          const depthRimFade = clamp(1 - Math.max(0, d - 1) * 0.38, 0.1, 1);
          rimOpacity = clamp(sample.angle / 30, 0, 1) * (1 - cardExp) * depthRimFade;
          // 카드 사이 2D Background Blur 시트(zIndex + 1)를 끼워 넣기 위해 슬롯 간 z-index 간격을 10씩 확보!
          zIndex = Math.max(2, 40 - Math.round(d * 10));

          el.style.transformOrigin = "50% 0%";
          el.style.pointerEvents = opacity > 0.05 ? "auto" : "none";
        } else {
          // 위로 넘어가는 이전 카드 (d < 0): 날아가지 않고 판이 되어 다음 카드 뒤로 들어간다.
          const up = Math.abs(d);
          const lag = this.reduced.matches ? 0 : Math.max(0, this.scrollPos - this.trailPos);
          const u = clamp(up - lag, 0, up);
          pose = this.pastPose(up, u, exp);
          y = ACTIVE_TOP + pose.top;
          opacity = u < 0.995 ? 1 : 0;
          fadeStart = 100;
          dimAmount = Math.min(45, up * 42);
          saturation = lerp(this.slots[0].saturation, 60, clamp(up, 0, 1));
          yCut = cardH;
          rimOpacity = 0;
          zIndex = 25; // 올라오는 카드(30 이상)의 아래

          el.style.transformOrigin = "0 0";
          el.style.pointerEvents = up > 0.45 ? "none" : "auto";
        }

        // 1. 개별 원근 래퍼 위치 & perspective (3d.html 동일)
        wrap.style.height = cardH.toFixed(2) + "px";
        wrap.style.zIndex = String(zIndex);
        wrap.style.opacity = opacity.toFixed(3);
        wrap.style.perspective = `${P}px`;
        wrap.style.transform = `translate3d(0px, ${y.toFixed(2)}px, 0px)`;

        if (opacity <= 0.005) {
          wrap.style.visibility = "hidden";
          node.pastGroup.style.visibility = "hidden";
          if (node.unit && typeof node.unit.setDormant === "function") node.unit.setDormant(true);
          continue;
        }
        wrap.style.visibility = "visible";

        // 중앙(활성) 카드 라이프사이클: 중앙 도착 시 스켈레톤과 함께 활성화, 이탈 시 즉시 비활성화(GPU/CPU 부하 0)
        if (node.unit && typeof node.unit.setDormant === "function") {
          const absD = Math.abs(d);
          if (absD >= 0.45) {
            if (!node.unit.dormant) node.unit.setDormant(true);
          } else if (absD < 0.24 && Math.abs(this.scrollVel) < 2.6) {
            if (node.unit.dormant) node.unit.setDormant(false, { replayOnWake: true });
          }
        }

        // 2. 카드 본체 3D 회전 (쫀득한 스크롤 속도 연동 탄성 틸트 포함) & Zero-Overlap Clip-Path
        // 속도 기울임은 대기 판과 겹치기 전(d ≤ 0.15)까지만. 판은 눕지 않는다.
        const lean = d > 0 ? clamp(1 - d / 0.15) : pose ? 0 : 1;
        const velLean = isActiveCard && exp < 0.05 ? clamp(this.scrollVel * 2.2, -7, 7) * lean : 0;
        const finalRotX = rotX + velLean;
        const waitBlend = d > 0 ? clamp((d - 0.08) / 0.52, 0, 1) : 0;
        const elAlpha = pose ? pose.cardAlpha : 1 - waitBlend;

        if (elAlpha <= 0.01) {
          el.style.visibility = "hidden";
          el.style.opacity = "0";
        } else {
          el.style.visibility = "visible";
          el.style.opacity = elAlpha.toFixed(3);
          el.style.transform = pose
            ? tiltTransform(CARD_W, cardH, pose.wTop, pose.wBottom, pose.height)
            : `rotateX(${finalRotX.toFixed(2)}deg)`;
          if (outlineShape) {
            const clipVal = `path('${window.SpotialWaitSlat.outline(outlineShape, outlineShape.x)}')`;
            el.style.clipPath = clipVal;
            el.style.webkitClipPath = clipVal;
          } else if (el.style.clipPath !== "none") {
            el.style.clipPath = "none";
            el.style.webkitClipPath = "none";
          }

          const satKey = `${Math.round(saturation)}`;
          if (node.lastSatKey !== satKey) {
            node.lastSatKey = satKey;
            content.style.filter = Math.round(saturation) === 100 ? "none" : `saturate(${Math.round(saturation)}%)`;
          }
        }

        // 나가는 카드의 글·그림·알약은 먼저 걷힌다.
        if (node.unit) {
          const leave = pose ? pose.contentAlpha : 1;
          node.unit.toggleAttribute("data-leaving", leave < 0.999);
          if (leave < 0.999) node.unit.style.setProperty("--sc-leave", leave.toFixed(3));
        }

        // 지나가는 카드: 올라오는 카드의 윗선 위만 남겨 아래부터 가려지게 한다. 판은 카드와 같은 모양으로 눕는다.
        let cover = "none";
        if (pose) {
          const next = this.waitShape(clamp(1 + d), exp);
          cover = `path('${window.SpotialWaitSlat.above(next, next.x, pose.nextTop - pose.top)}')`;
        }
        if (wrap.style.clipPath !== cover) {
          wrap.style.clipPath = cover;
          wrap.style.webkitClipPath = cover;
        }
        if (pose && pose.slabAlpha > 0.005) {
          node.pastGroup.style.visibility = "visible";
          node.pastGroup.style.opacity = pose.slabAlpha.toFixed(3);
          node.pastGroup.style.transform = tiltTransform(CARD_W, pose.full, pose.wTop, pose.wBottom, pose.height);
          node.past.draw(window.SpotialWaitSlat.slatAt(0, { w: CARD_W, h: pose.full, r: CARD_R }));
        } else {
          node.pastGroup.style.visibility = "hidden";
        }

        // 3. 대기 카드(2·3·4번): 자리 사이를 넘어갈 때는 외곽선·흐림·투명도를 함께 섞는다
        if (waitBlend > 0.005) {
          const shape = this.waitShape(d, exp);
          plbGroup.style.visibility = "visible";
          plbGroup.style.opacity = (waitBlend * shape.opacity).toFixed(3);
          // 위 테두리는 1번 대기에만 있다.
          node.slat.draw(shape, clamp(1 - Math.abs(d - 1) * 2) * (1 - exp));
          // 다 자리 잡은 대기 카드만 누를 수 있다. 펼친 상태에서는 아래에 남은 첫 대기뿐이다.
          node.slat.target(shape, d > 0.55 && d < 3.4 && (exp < 0.1 || (exp > 0.9 && d < 1.2)));
        } else {
          plbGroup.style.visibility = "hidden";
          plbGroup.style.opacity = "0";
          node.slat.target(null, false);
        }

        // 4. 하단 순수 블랙(#000000) 페이드아웃 (보이는 카드에만 적용)
        const visibleRatio = (yCut / cardH) * 100;
        const grainStrength = clamp((this.handleConfig.grainDissolve ?? 82) / 100, 0, 1);
        if (elAlpha > 0.01 && fadeStart < 99.5) {
          bottomFade.style.opacity = "1";
          const fadeKey = `${fadeStart.toFixed(1)}_${visibleRatio.toFixed(1)}_${grainStrength.toFixed(2)}`;
          if (node.lastFadeKey !== fadeKey) {
            node.lastFadeKey = fadeKey;
            const fStartPct = (fadeStart / 100) * visibleRatio;
            const fEndPct = Math.max(fStartPct + 3, visibleRatio - 0.6);
            const fMidPct = fStartPct + (fEndPct - fStartPct) * 0.56;
            const fGrainStart = Math.max(0, fStartPct - 6);
            const fGrainPeak = fStartPct + (fEndPct - fStartPct) * 0.44;
            bottomFade.style.background = `linear-gradient(to bottom, rgba(0,0,0,0) ${fStartPct.toFixed(1)}%, rgba(0,0,0,0.62) ${fMidPct.toFixed(1)}%, #000000 ${fEndPct.toFixed(1)}%, #000000 100%)`;

            const grainMask = `linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0) ${fGrainStart.toFixed(1)}%, rgba(0,0,0,1) ${fGrainPeak.toFixed(1)}%, rgba(0,0,0,0.85) ${fMidPct.toFixed(1)}%, rgba(0,0,0,0) ${fEndPct.toFixed(1)}%)`;
            grainDisperse.style.maskImage = grainMask;
            grainDisperse.style.webkitMaskImage = grainMask;
            grainStipple.style.maskImage = grainMask;
            grainStipple.style.webkitMaskImage = grainMask;
          }
          grainDisperse.style.opacity = (grainStrength * 0.92).toFixed(3);
          grainStipple.style.opacity = (grainStrength * 0.78).toFixed(3);
        } else {
          bottomFade.style.opacity = "0";
          grainDisperse.style.opacity = "0";
          grainStipple.style.opacity = "0";
        }

        // 6. 슬롯별 페이드 어두움(Dimming) 베일 & 상단 1px 스페큘러 하이라이트
        depthDim.style.opacity = (dimAmount / 100).toFixed(3);
        rim.style.opacity = rimOpacity.toFixed(3);

        // 7. 현재 편집 중인 슬롯 하이라이트 표시
        const isEditingThisSlot =
          this.options.showSlotHighlight &&
          d >= -0.35 &&
          Math.abs(d - this.selectedSlot) < 0.42;
        if (isEditingThisSlot) {
          editIndicator.style.opacity = "1";
          editPill.textContent = `편집 중 · ${SLOT_SHORT[this.selectedSlot]}`;
        } else {
          editIndicator.style.opacity = "0";
        }

        // 8. Morph between collapsed (406px) & expanded (610px) PNG/SVG/Live GUI
        node.liveCard.style.setProperty("--expand", cardExp.toFixed(4));
        if (node.unit?.shellEl && node.unit.expandValue !== clamp(cardExp)) node.unit.seekExpand(cardExp);
        if (node.unit) node.unit.inert = !isActiveCard;
        if (node.assetCollapsed && node.assetExpanded) {
          content.style.background =
            `radial-gradient(151% 77% at 51.5% 81.5%, color-mix(in srgb, ${node.card.theme} 60%, transparent) 0%, #baff71 100%), #000`;
          const expAlpha = clamp(cardExp * 1.35);
          const colAlpha = clamp(1 - Math.max(0, cardExp - 0.16) / 0.56);
          node.assetCollapsed.style.opacity = colAlpha.toFixed(3);
          node.assetExpanded.style.opacity = expAlpha.toFixed(3);
          node.assetExpanded.style.transform = `translateY(${((1 - cardExp) * -8).toFixed(2)}px)`;
          node.assetActions.style.opacity = expAlpha.toFixed(3);
          node.assetActions.style.pointerEvents = cardExp > 0.6 ? "auto" : "none";
        }
      }

      // Bottom glow visibility (fades smoothly when expanded)
      this.bottomGlowEl.style.opacity = this.options.bottomGlow
        ? (0.9 * clamp(1 - exp * 1.5)).toFixed(3)
        : "0";

      // Render concentric flowing perimeter handles around active card!
      this.renderHandles(activeH, exp);
    }

    renderHandles(activeH, exp) {
      if (this.handlePathEls[0].parentNode !== this.handleSvg) return;
      const h = this.handleConfig;
      const d = h.handleOffset;
      const L = h.handleLength;
      const strokeW = h.handleThickness;

      const activeRel = this.getRelativeOffset(this.activeIndex, this.scrollPos);
      const scrollPresence = clamp(1 - Math.abs(activeRel) * 2.2);
      const activeY = this.cardTop(activeRel, exp);

      const ox = PAD_X;
      const oy = scrollPresence > 0 ? activeY : ACTIVE_TOP;
      const geom = getPerimeterSegments(CARD_W, activeH, CARD_R, d, ox, oy);

      this.trackPathEl.setAttribute("d", buildClosedTrackPath(geom));

      // Collapsed (exp=0): Top-Left (TL) & Bottom-Right (BR)
      // Expanded  (exp=1): Top-Right (TR) & Bottom-Left (BL)
      let center0, center1;
      if (h.clockwiseFlow) {
        const travel = geom.Lh + geom.Lc;
        center0 = geom.corners.TL + exp * travel; // TL -> Top -> TR
        center1 = geom.corners.BR + exp * travel; // BR -> Bottom -> BL
      } else {
        const travel = geom.Lv + geom.Lc;
        center0 = geom.corners.TL - exp * travel; // TL -> Left -> BL
        center1 = geom.corners.BR - exp * travel; // BR -> Right -> TR
      }

      const intro = this.handleIntro;
      const headEase = 1 - Math.pow(1 - intro, 3);
      const tailEase = intro < 0.5 ? 2 * intro * intro : 1 - Math.pow(-2 * intro + 2, 3) / 2;
      const leadDistance = 165;
      const dir = h.clockwiseFlow ? 1 : -1;

      const centers = [center0, center1];
      const dissolveAlpha = this.handleScrollAlpha * this.handleScrollAlpha; // 빠른 디졸브 커브
      const handleOpacity = dissolveAlpha * scrollPresence * clamp(intro * 3.5);
      const dissolveBlur = (1 - dissolveAlpha) * 4.5;

      for (let i = 0; i < 2; i++) {
        const targetC = centers[i];
        let sStart, sEnd;
        if (intro >= 0.999) {
          sStart = targetC - L / 2;
          sEnd = targetC + L / 2;
        } else {
          const startOrigin = targetC - dir * leadDistance;
          const pHead = lerp(startOrigin, targetC + dir * (L / 2), headEase);
          const pTail = lerp(startOrigin, targetC - dir * (L / 2), tailEase);
          sStart = Math.min(pHead, pTail);
          sEnd = Math.max(pHead, pTail);
        }

        const pathD = buildPerimeterSubpath(geom, sStart, sEnd);
        const pathEl = this.handlePathEls[i];
        const glowEl = this.handleGlowEls[i];

        pathEl.setAttribute("d", pathD);
        pathEl.setAttribute("stroke-width", String(strokeW));
        // 접힌 카드의 핸들은 오른쪽 아래 하나다. 첫 핸들은 펼치면서 왼쪽 위에서 나타나 오른쪽 위로 간다.
        const opacity = i === 0 ? handleOpacity * clamp(exp * 2.4) : handleOpacity;
        pathEl.style.opacity = opacity.toFixed(3);
        pathEl.style.filter = dissolveBlur > 0.15 ? `blur(${dissolveBlur.toFixed(2)}px)` : "";

        glowEl.setAttribute("d", pathD);
        glowEl.setAttribute("stroke-width", String(strokeW + 8));

        const midPt = pointOnPerimeter(geom, (sStart + sEnd) / 2);
        const hitBtn = this.handleHits[i];
        hitBtn.style.left = midPt.x.toFixed(2) + "px";
        hitBtn.style.top = midPt.y.toFixed(2) + "px";
        hitBtn.style.pointerEvents = opacity > 0.25 ? "auto" : "none";
      }
    }

    emitFrame() {
      this.dispatchEvent(
        new CustomEvent("card-frame", {
          detail: {
            activeIndex: this.activeIndex,
            scrollPos: this.scrollPos,
            expandProgress: this.expandProgress,
            expanded: this.expanded,
            guiMode: this.guiMode,
            cardCount: this.cards.length
          }
        })
      );
    }
  }

  customElements.define("spotial-card-feed", SpotialCardFeed);
})();

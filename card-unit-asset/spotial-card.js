(() => {
  const assetRoot = new URL(".", document.currentScript.src);
  const localAsset = path => new URL(path, assetRoot).href;

  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = localAsset("spotial-card.css");
  const stylesheetReady = new Promise(resolve => {
    style.onload = style.onerror = resolve;
  });
  document.head.append(style);

  const CARD_W = 384;
  const CARD_H_FEED = 406;
  const CARD_H_SUMMARY = 610;
  const CARD_R = 56;
  const CARD_SMOOTHING = 0.6; // iPhone / Figma 60% corner smoothing

  // Figma / iOS 60% 연속 곡률 스쿼클 경로 생성 (full-app/src/detail/squircle.ts와 동일)
  function squirclePath(w, h, radius = CARD_R, smoothing = CARD_SMOOTHING) {
    const budget = Math.min(w, h) / 2;
    const rad = deg => (deg * Math.PI) / 180;
    const r = Math.min(radius, budget);
    const s = Math.min(smoothing, budget / r - 1);
    const p = (1 + s) * r;
    const arcAngle = 90 * (1 - s);
    const arc = Math.sin(rad(arcAngle / 2)) * r * Math.SQRT2;
    const toArc = r * Math.tan(rad((90 - arcAngle) / 4));
    const c = toArc * Math.cos(rad(45 * s));
    const d = c * Math.tan(rad(45 * s));
    const b = (p - arc - c - d) / 3;
    const a = 2 * b;
    const n = (...vals) => vals.map(v => Math.round(v * 100) / 100).join(" ");
    return [
      `M${n(w - p, 0)}`,
      `c${n(a, 0, a + b, 0, a + b + c, d)}a${n(r, r, 0, 0, 1, arc, arc)}c${n(d, c, d, b + c, d, a + b + c)}`,
      `L${n(w, h - p)}`,
      `c${n(0, a, 0, a + b, -d, a + b + c)}a${n(r, r, 0, 0, 1, -arc, arc)}c${n(-c, d, -(b + c), d, -(a + b + c), d)}`,
      `L${n(p, h)}`,
      `c${n(-a, 0, -(a + b), 0, -(a + b + c), -d)}a${n(r, r, 0, 0, 1, -arc, -arc)}c${n(-d, -c, -d, -(b + c), -d, -(a + b + c))}`,
      `L${n(0, p)}`,
      `c${n(0, -a, 0, -(a + b), d, -(a + b + c))}a${n(r, r, 0, 0, 1, arc, -arc)}c${n(c, -d, b + c, -d, a + b + c, -d)}Z`
    ].join("");
  }

  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };
  const fadeProgress = (elapsed, length) => (length > 0 ? clamp(elapsed / length) : Number(elapsed >= 0));
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

  // Analytical unit step spring response (supports underdamped chewy overshoot!)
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
   * Rule-Based Extensible Color Variation Registry (에셋 svg/카드_컬러A/B/C.svg 최신 스펙 반영)
   * Color background is ALWAYS visible from frame 0.
   */
  const BUILTIN_PALETTES = [
    { id: "color-a", name: "컬러 A · Magenta", hex: "#E31B93", outerBottom: "#F28CA6", topRim: "#BAFF70", coreAlpha: 0.72, panelAlpha: 0.90, group: "원본 3종" },
    { id: "color-b", name: "컬러 B · Crimson", hex: "#E31B1B", outerBottom: "#F27326", topRim: "#BAFF70", coreAlpha: 0.72, panelAlpha: 0.90, group: "원본 3종" },
    { id: "color-c", name: "컬러 C · Ocean", hex: "#00689F", outerBottom: "#9EDAB3", topRim: "#B1B1B1", coreAlpha: 0.72, panelAlpha: 0.90, group: "원본 3종" },
    { id: "crimson", name: "Crimson Ember", hex: "#E3361C", outerBottom: "#F27326", topRim: "#BAFF71", coreAlpha: 0.60, panelAlpha: 0.85, group: "확장 프리셋" },
    { id: "harbour", name: "Harbour Cyan", hex: "#3CA4CA", outerBottom: "#9EDAB3", topRim: "#BAFF71", coreAlpha: 0.60, panelAlpha: 0.85, group: "확장 프리셋" },
    { id: "cobalt", name: "Cobalt Deep", hex: "#0011FF", outerBottom: "#7B8CFF", topRim: "#BAFF71", coreAlpha: 0.45, panelAlpha: 0.82, group: "확장 프리셋" },
    { id: "dawn-rose", name: "Dawn Rose", hex: "#E0527B", outerBottom: "#F28CA6", topRim: "#BAFF71", coreAlpha: 0.60, panelAlpha: 0.85, group: "확장 프리셋" },
    { id: "amber-sun", name: "Amber Sun", hex: "#E88B1E", outerBottom: "#F7B955", topRim: "#BAFF71", coreAlpha: 0.60, panelAlpha: 0.85, group: "확장 프리셋" },
    { id: "ultraviolet", name: "Ultraviolet Dusk", hex: "#7A42F5", outerBottom: "#B695FF", topRim: "#BAFF71", coreAlpha: 0.54, panelAlpha: 0.84, group: "확장 프리셋" }
  ];

  // Smooth Custom Spring default (120 / 20 / 1 — 부드러운 카드 펼침·접힘)
  const DEFAULT_SPRING = Object.freeze({ stiffness: 120, damping: 20, mass: 1.0 });

  // Unified Skeleton + Micro-interaction defaults
  const DEFAULT_GEN_TUNING = Object.freeze({
    genDurationMs: 920,
    skeletonColor: "#30322f", // 모든 스켈레톤(Pill·맥락칩·요약바·인라인칩) 동일 고정 색
    summaryBarHeight: 12.6, // 요약문 스켈레톤 바 두께 (기존 7px × 1.8)
    chipGap: 2, // 맥락칩 간 고정 간격 (px)
    chipHold: 16, // 맥락칩 스켈레톤 유지 (%)
    chipOffset: 5, // 맥락칩 사이 등장 시차 (%)
    chipInitialWidth: 44, // 맥락칩 시작 너비 (px)
    pillHold: 22, // 미디어·위젯 Pill 스켈레톤 유지 (%)
    speechHold: 18, // 요약문 스켈레톤 유지 (%)
    glyphSpread: 52, // 요약문 BlurReveal 글자 시차 (%)
    titleSplit: "chars" // GenUI RandomizedText: "chars" | "words"
  });

  // 요약문 자리의 스켈레톤(디자인): 높이 20, 첫 두 줄의 폭
  const SUMMARY_BONE = Object.freeze({ height: 20, widths: Object.freeze([252, 221]) });

  const DEFAULT_CONTENT = Object.freeze({
    titleFeed: "Jordan’s\nPizza Pick",
    titleSummary: "Jordan’s Pizza Pick",
    source1: "Messages",
    source2: "Map",
    intent: "Eat",
    media0: "Storefront",
    media1: "Margherita",
    media2: "Menu Board",
    media3Feed: "Map",
    media3Summary: "Map",
    distance: "3 min",
    placeName: "Lease renewal",
    address: "• Due Jan 15",
    hours: "22:00",
    checkLine2: "• Ask about the heater",
    noteLabel: "Your note · Jordan’s pick",
    noteQuote: "“Margherita. Stop by when nearby.”",
    actionLabel: "Open in Maps ↗",
    photoLabel: "Jordan’s photo"
  });

  function hexToRgb(hex) {
    const clean = (hex || "#E3361C").replace("#", "");
    const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
    if (!Number.isFinite(num)) return [227, 54, 28];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function rgba(rgb, alpha) {
    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
  }

  function lightenHex(hex, amount = 0.14) {
    const [r, g, b] = hexToRgb(hex);
    const l = v => Math.min(255, Math.round(v + (255 - v) * amount));
    return `rgb(${l(r)}, ${l(g)}, ${l(b)})`;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 펼칠 때 알약과 단추가 중간 깊이에서 무작위로 떠오른다(full-app의 vibeTransition.ts SURFACE와 같은 결).
  // 카드가 펼쳐지는 800ms 안에 끝난다. 접을 때에는 짧게 뒤로 물러난다.
  const SURFACE = {
    show: 0.12, // 펼침이 이만큼을 넘으면 떠오른다.
    hide: 0.82, // 접히며 이 아래로 내려가면 물러난다.
    delay: [40, 300],
    duration: [420, 520],
    leave: { delay: [0, 70], duration: [180, 240] },
    scale: [0.86, 0.93],
    lift: 16, // 아래에서 올라오는 거리(px)
    // 정해 준 박자(beats)로 띄울 때: 짧고, 살짝 넘쳤다가 앉는다("툭").
    beatDuration: [380, 430],
    beatEase: "cubic-bezier(0.2, 0.8, 0.25, 1.16)",
    ease: "cubic-bezier(0.2, 0.7, 0.2, 1)",
    leaveEase: "cubic-bezier(0.35, 0, 0.65, 1)"
  };
  const between = ([min, max]) => min + (max - min) * Math.random();

  // 카드 안의 SVG 그라디언트 id를 카드마다 다르게 붙인다.
  let svgSerial = 0;

  class SpotialCard extends HTMLElement {
    static BUILTIN_PALETTES = BUILTIN_PALETTES;
    static DEFAULT_SPRING = DEFAULT_SPRING;
    static DEFAULT_GEN_TUNING = DEFAULT_GEN_TUNING;
    static DEFAULT_CONTENT = DEFAULT_CONTENT;

    palettes = BUILTIN_PALETTES.map(p => ({ ...p }));
    activePaletteId = "color-a";
    genTuning = { ...DEFAULT_GEN_TUNING };
    spring = { ...DEFAULT_SPRING };
    springFn = springCurve(DEFAULT_SPRING);
    content = { ...DEFAULT_CONTENT };
    speed = 1;

    // Smart Animate 2nd-order spring state
    expandValue = 0;
    expandTarget = 0;
    expandVel = 0;

    // Initial generation timeline (0 -> 1)
    genProgress = 1;
    genPlaying = false;
    genElapsed = 0;
    dormant = false;

    // Cached micro-interaction DOM refs & measured natural widths
    titleSegmentsFeed = [];
    titleSegmentsSummary = [];
    summaryItems = []; // { type: 'glyph' | 'pill', el, labelEl?, targetW?, index }
    chipMetrics = { source1Feed: 114, source1Summary: 81, source2Summary: 49, intentFeed: 56, intentSummary: 39 };
    summaryTitleHeight = 26;

    activePointers = new Map();
    gesture = null;
    wheelPinchTimer = 0;
    viewportScale = 1;
    rafId = 0;
    lastTick = 0;
    reduced = matchMedia("(prefers-reduced-motion: reduce)");

    connectedCallback() {
      if (!this.shellEl) this.build();
      this.resizeObserver?.observe(this);
      this.ready = this.prepare();
    }

    disconnectedCallback() {
      cancelAnimationFrame(this.rafId);
      this.resizeObserver?.disconnect();
      clearTimeout(this.wheelPinchTimer);
    }

    async prepare() {
      await stylesheetReady;
      await Promise.allSettled([
        document.fonts.load("700 36px SpotialFamiljen"),
        document.fonts.load("700 18px SpotialSyncopate")
      ]);
      if (this.isConnected) {
        this.applySkeletonColor();
        if (this.hasAttribute("embedded") && this.dormant) {
          this.render();
          return;
        }
        this.measureDynamicMetrics();
        this.replayGeneration();
        if (!this.hasAttribute("embedded")) this.startLoop();
      }
    }

    get activePalette() {
      return this.palettes.find(p => p.id === this.activePaletteId) || this.palettes[0];
    }

    get expanded() {
      return this.expandTarget > 0.5;
    }

    build() {
      // 같은 id가 여럿이면 url(#…)이 숨은 첫 카드의 것을 가리켜, 그 그라디언트로 칠한 그림이 사라진다.
      const uid = ++svgSerial;
      this.innerHTML = `
        <div class="sc-shell">
          <div class="sc-bg-radial"></div>
          <div class="sc-bg-panel-blur"></div>
          <div class="sc-bg-panel-solid"></div>

          <div class="sc-headline-wrap">
            <h2 class="sc-headline sc-headline-feed"></h2>
            <h2 class="sc-headline sc-headline-summary"></h2>
          </div>

          <div class="sc-chips-row">
            <span class="sc-chip sc-chip-source" data-chip="source1"><span class="sc-chip-label"></span></span>
            <span class="sc-chip sc-chip-source" data-chip="source2"><span class="sc-chip-label"></span></span>
            <span class="sc-chip sc-chip-intent" data-chip="intent"><span class="sc-chip-label"></span></span>
          </div>

          <!-- 왼쪽부터 겹쳐 쌓인 이미지들은 한 덩어리다. 나타나고 사라질 때 함께 움직인다. -->
          <div class="sc-media-group">
            <div class="sc-media-bone" aria-hidden="true"></div>
            <div class="sc-media-item" data-media="0"><span class="sc-media-label"></span></div>
            <div class="sc-media-item" data-media="1"><span class="sc-media-label"></span></div>
            <div class="sc-media-item" data-media="2"><span class="sc-media-label"></span></div>
            <div class="sc-media-item" data-media="3"><span class="sc-media-label"></span></div>
            <div class="sc-media-plus" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M10 3.2V16.8M3.2 10H16.8" stroke="#000000" stroke-width="2.6" stroke-linecap="round"/>
              </svg>
            </div>
          </div>

          <div class="sc-feed-summary">
            <p class="sc-summary-copy"></p>
            <div class="sc-summary-loading" aria-hidden="true"></div>
          </div>

          <div class="sc-summary-widgets">
            <div class="sc-widget sc-w-distance" data-w="0">
              <svg class="sc-w-distance-ring" viewBox="0 0 174 92" fill="none">
                <path d="M167 46C167 23.909 149.091 6 127 6H47C24.909 6 7 23.909 7 46C7 68.091 24.909 86 47 86H127C137.413 86 146.897 82.021 154.014 75.5" stroke="#CEFF5B" stroke-width="4" stroke-linecap="round"/>
              </svg>
              <svg width="18" height="22" viewBox="0 0 20 24" fill="none" aria-hidden="true">
                <path d="M10 1C5.03 1 1 5.03 1 10C1 15.8 10 23 10 23C10 23 19 15.8 19 10C19 5.03 14.97 1 10 1ZM10 13.5C8.07 13.5 6.5 11.93 6.5 10C6.5 8.07 8.07 6.5 10 6.5C11.93 6.5 13.5 8.07 13.5 10C13.5 11.93 11.93 13.5 10 13.5Z" fill="#fff"/>
              </svg>
              <span data-bind="distance">3 min</span>
            </div>

            <div class="sc-widget sc-w-action" data-w="1" data-bind="actionLabel">Open in Maps ↗</div>

            <div class="sc-widget sc-w-note" data-w="2">
              <div class="sc-w-meta" data-bind="noteLabel">Your note · Jordan’s pick</div>
              <div class="sc-w-quote" data-bind="noteQuote">“Margherita. Stop by when nearby.”</div>
            </div>

            <div class="sc-widget sc-w-photo" data-w="3">
              <svg class="sc-photo-svg" viewBox="0 0 174 180" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="scPhotoSheen-${uid}" x1="0" y1="0" x2="128" y2="124" gradientUnits="userSpaceOnUse">
                    <stop stop-color="white" stop-opacity="0.12"/>
                    <stop offset="1" stop-color="white" stop-opacity="0"/>
                  </linearGradient>
                </defs>
                <path d="M124 0C151.614 0 174 22.386 174 50C174 66.357 166.145 80.878 154.002 90C166.145 99.122 174 113.643 174 130C174 157.614 151.614 180 124 180C109.336 180 96.146 173.686 87 163.63C77.854 173.686 64.664 180 50 180C22.386 180 0 157.614 0 130C0 113.643 7.855 99.122 19.997 90C7.855 80.878 0 66.357 0 50C0 22.386 22.386 0 50 0C64.664 0 77.854 6.313 87 16.369C96.146 6.313 109.336 0 124 0Z" fill="#2B2D30"/>
                <path d="M124 0C151.614 0 174 22.386 174 50C174 66.357 166.145 80.878 154.002 90C166.145 99.122 174 113.643 174 130C174 157.614 151.614 180 124 180C109.336 180 96.146 173.686 87 163.63C77.854 173.686 64.664 180 50 180C22.386 180 0 157.614 0 130C0 113.643 7.855 99.122 19.997 90C7.855 80.878 0 66.357 0 50C0 22.386 22.386 0 50 0C64.664 0 77.854 6.313 87 16.369C96.146 6.313 109.336 0 124 0Z" fill="url(#scPhotoSheen-${uid})"/>
                <rect x="20" y="121" width="41" height="40" rx="20" fill="black" fill-opacity="0.4"/>
                <rect x="33" y="133.5" width="15" height="15" rx="4.2" stroke="white" stroke-width="1.9"/>
                <circle cx="40.5" cy="141" r="3.2" stroke="white" stroke-width="1.9"/>
                <circle cx="45" cy="136.5" r="1" fill="white"/>
                <circle cx="79.5" cy="152.5" r="2.5" fill="white"/>
                <circle cx="86.5" cy="152.5" r="2.5" fill="white" fill-opacity="0.4"/>
                <circle cx="93.5" cy="152.5" r="2.5" fill="white" fill-opacity="0.4"/>
              </svg>
              <span class="sc-photo-label" data-bind="photoLabel">Jordan’s photo</span>
            </div>

            <div class="sc-widget sc-w-checklist" data-w="4">
              <div class="sc-w-title" data-bind="placeName">Lease renewal</div>
              <div class="sc-w-meta" data-bind="address">• Due Jan 15</div>
              <div class="sc-w-meta" data-bind="checkLine2">• Ask about the heater</div>
            </div>

            <div class="sc-footer-bar">
              <button type="button" class="sc-footer-btn" data-action="collapse" aria-label="카드 접기">
                <svg width="27" height="27" viewBox="0 0 27 27" fill="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="scBackShade-${uid}" x1="0" y1="27" x2="27" y2="0" gradientUnits="userSpaceOnUse">
                      <stop stop-color="white"/>
                      <stop offset="1" stop-color="#DBFF86" stop-opacity="0.4"/>
                    </linearGradient>
                  </defs>
                  <path d="M21.06 27C21.91 27 22.6 26.31 22.6 25.45C22.6 24.6 21.91 23.91 21.06 23.91H5.3L26.53 2.68C27.15 2.06 27.15 1.07 26.53 0.46C25.92-0.15 24.93-0.15 24.31 0.46L3.08 21.69V5.93C3.08 5.08 2.39 4.39 1.54 4.39C0.69 4.39 0 5.08 0 5.93V25.45C0 26.31 0.69 27 1.54 27H21.06Z" fill="url(#scBackShade-${uid})"/>
                </svg>
              </button>
              <button type="button" class="sc-footer-btn" data-action="refresh" aria-label="생성 애니메이션 재생">
                <svg width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true">
                  <path d="M15 2.5C8.09 2.5 2.5 8.09 2.5 15C2.5 21.9 8.09 27.5 15 27.5C21.9 27.5 27.5 21.9 27.5 15C27.5 14.37 27.45 13.75 27.36 13.15C27.25 12.39 27.8 11.66 28.57 11.66C29.18 11.66 29.73 12.09 29.82 12.7C29.94 13.45 30 14.21 30 15C30 23.28 23.28 30 15 30C6.71 30 0 23.28 0 15C0 6.71 6.71 0 15 0C18.84 0 22.34 1.44 25 3.81V2.08C25 1.39 25.55 0.83 26.25 0.83C26.94 0.83 27.5 1.39 27.5 2.08V7.08C27.5 7.77 26.94 8.33 26.25 8.33H21.25C20.55 8.33 20 7.77 20 7.08C20 6.39 20.55 5.83 21.25 5.83H23.49C21.26 3.76 18.28 2.5 15 2.5Z" fill="white"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      `;

      this.shellEl = this.querySelector(".sc-shell");
      this.bgRadialEl = this.querySelector(".sc-bg-radial");
      this.bgPanelBlurEl = this.querySelector(".sc-bg-panel-blur");
      this.bgPanelSolidEl = this.querySelector(".sc-bg-panel-solid");
      this.hlFeedEl = this.querySelector(".sc-headline-feed");
      this.hlSummaryEl = this.querySelector(".sc-headline-summary");
      this.chipsRowEl = this.querySelector(".sc-chips-row");
      this.chipSource1 = this.querySelector('[data-chip="source1"]');
      this.chipSource2 = this.querySelector('[data-chip="source2"]');
      this.chipIntent = this.querySelector('[data-chip="intent"]');
      this.mediaEls = [0, 1, 2, 3].map(i => this.querySelector(`[data-media="${i}"]`));
      this.mediaPlusEl = this.querySelector(".sc-media-plus");
      this.mediaBoneEl = this.querySelector(".sc-media-bone");
      this.feedSummaryEl = this.querySelector(".sc-feed-summary");
      this.summaryCopyEl = this.querySelector(".sc-summary-copy");
      this.summaryLoadingEl = this.querySelector(".sc-summary-loading");
      this.summaryWidgetsEl = this.querySelector(".sc-summary-widgets");
      this.widgetEls = [0, 1, 2, 3, 4].map(i => this.querySelector(`[data-w="${i}"]`));
      this.footerBarEl = this.querySelector(".sc-footer-bar");

      this.applySkeletonColor();
      this.syncContentDom();
      if (!this.hasAttribute("embedded")) this.bindEvents();

      this.resizeObserver = new ResizeObserver(([entry]) => {
        const w = entry.contentRect.width;
        const scale = w > 0 && w < CARD_W ? w / CARD_W : 1;
        this.viewportScale = scale;
        this.shellEl.style.transformOrigin = "top left";
        this.shellEl.style.transform = scale < 0.999 ? `scale(${scale.toFixed(4)})` : "";
        this.measureDynamicMetrics();
      });
    }

    applySkeletonColor() {
      const base = this.genTuning.skeletonColor || "#30322f";
      const rgb = hexToRgb(base);
      this.style.setProperty("--sc-skeleton", base);
      this.style.setProperty("--sc-skeleton-bg", rgba(rgb, 0.2));
      this.style.setProperty("--sc-chip-gap", `${this.genTuning.chipGap}px`);
    }

    // Build sequential Blur Reveal headline (spell.sh/docs/blur-reveal)
    buildRandomizedHeadline(el, text) {
      el.replaceChildren();
      const rawUnits = [];
      const lines = text.split("\n");
      const splitByWords = this.genTuning.titleSplit === "words";

      lines.forEach((line, lineIdx) => {
        if (lineIdx > 0) el.append(document.createElement("br"));
        const units = splitByWords
          ? line.split(/(\s+)/)
          : [...segmenter.segment(line)].map(s => s.segment);

        for (const unit of units) {
          if (!unit) continue;
          const span = document.createElement("span");
          span.className = "sc-rand-seg";
          span.textContent = unit;
          el.append(span);
          if (unit.trim()) rawUnits.push(span);
        }
      });

      const total = Math.max(1, rawUnits.length - 1);
      return rawUnits.map((span, idx) => ({
        el: span,
        // 제목은 그림의 스켈레톤이 보이는 동안 이미 올라와 있다.
        start: (idx / total) * 0.14,
        dur: 0.22
      }));
    }

    // Build Bottom Summary Copy: plain glyphs (BlurReveal) + Inline Highlight Pills (Context-Chip interaction!)
    buildSummaryCopy() {
      this.summaryCopyEl.replaceChildren();
      this.summaryItems = [];

      const appendText = str => {
        for (const { segment } of segmenter.segment(str)) {
          const span = document.createElement("span");
          span.className = "sc-sum-glyph";
          span.textContent = segment;
          this.summaryCopyEl.append(span);
          this.summaryItems.push({ type: "glyph", el: span });
        }
      };

      const appendInlineChip = (text, syncClass = false) => {
        const pill = document.createElement("span");
        pill.className = syncClass ? "sc-inline-pill sync" : "sc-inline-pill";
        const label = document.createElement("span");
        label.className = "sc-inline-label";
        label.textContent = text;
        pill.append(label);
        this.summaryCopyEl.append(pill);
        this.summaryItems.push({ type: "pill", el: pill, labelEl: label, targetW: 94 });
      };

      appendText("You’re here now. ");
      appendInlineChip("🚋 HERE", true);
      appendText(` Open till ${this.content.hours}.`);
      this.summaryCopyEl.append(document.createElement("br"));
      appendInlineChip(this.content.media1, false);
      appendText(" is Jordan’s pick.");
    }

    // Measure natural widths of inline chips & context chips + exact line skeleton bars
    measureDynamicMetrics() {
      if (!this.summaryCopyEl || !this.summaryLoadingEl) return;
      const sc = this.shellEl.getBoundingClientRect().width / CARD_W || 1;

      // 1. Measure inline highlight pills natural widths before animation shrinks them
      for (const item of this.summaryItems) {
        if (item.type !== "pill") continue;
        item.el.style.width = "";
        item.el.style.paddingInline = "";
        const w = item.el.getBoundingClientRect().width / sc;
        if (w > 10) item.targetW = w;
      }

      // 2. Measure context chips natural widths in Feed (18px) and Summary (13px) sizes
      const measureChip = (chipEl, fontSize, padX, weight) => {
        const prevDisp = chipEl.style.display;
        const prevW = chipEl.style.width;
        const prevFs = chipEl.style.fontSize;
        const prevPad = chipEl.firstElementChild.style.paddingInline;
        chipEl.style.display = "inline-grid";
        chipEl.style.width = "auto";
        chipEl.style.fontSize = fontSize + "px";
        const prevWeight = chipEl.style.fontWeight;
        chipEl.style.fontWeight = String(weight);
        chipEl.firstElementChild.style.paddingInline = padX + "px";
        const w = chipEl.getBoundingClientRect().width / sc;
        chipEl.style.display = prevDisp;
        chipEl.style.width = prevW;
        chipEl.style.fontSize = prevFs;
        chipEl.style.fontWeight = prevWeight;
        chipEl.firstElementChild.style.paddingInline = prevPad;
        return Math.max(36, w);
      };

      this.chipMetrics = {
        source1Feed: measureChip(this.chipSource1, 20, 15, 700),
        source1Summary: measureChip(this.chipSource1, 14, 11, 600),
        source2Summary: measureChip(this.chipSource2, 14, 11, 600),
        intentFeed: measureChip(this.chipIntent, 20, 13.5, 700),
        intentSummary: measureChip(this.chipIntent, 14, 10, 600)
      };

      // 2.5 Measure expanded summary title rendered height (supports 1~2 lines without pushing media/widgets)
      if (this.hlSummaryEl) {
        const prevTf = this.hlSummaryEl.style.transform;
        this.hlSummaryEl.style.transform = "none";
        // 펼친 제목은 34에서 한 줄. 길면 24까지 줄이고, 그래도 넘치면 두 줄로 둔다.
        this.hlSummaryEl.style.fontSize = "";
        this.hlSummaryEl.style.whiteSpace = "nowrap";
        const room = this.hlSummaryEl.clientWidth;
        const need = this.hlSummaryEl.scrollWidth;
        if (room > 0 && need > room) this.hlSummaryEl.style.fontSize = Math.max(24, Math.floor((34 * room * 10) / need) / 10) + "px";
        this.hlSummaryEl.style.whiteSpace = "";
        const th = this.hlSummaryEl.getBoundingClientRect().height / sc;
        this.hlSummaryEl.style.transform = prevTf;
        if (th > 10) this.summaryTitleHeight = clamp(th, 22, 54);
      }

      // 3. Measure exact summary lines (horizontal minLeft..maxRight & vertical center) for 100% centered skeleton bars
      const box = this.summaryCopyEl.getBoundingClientRect();
      if (!box.width) return;

      const lineHeight = parseFloat(getComputedStyle(this.summaryCopyEl).lineHeight) || 26;
      const lines = new Map();
      for (const item of this.summaryItems) {
        const rect = item.el.getBoundingClientRect();
        if (!rect.width || !item.el.textContent.trim()) continue;
        const relTop = (rect.top - box.top) / sc;
        const relCenter = ((rect.top + rect.bottom) * 0.5 - box.top) / sc;
        const line = Math.round(relTop / lineHeight);
        const left = (rect.left - box.left) / sc;
        const right = (rect.right - box.left) / sc;
        const prev = lines.get(line);
        if (!prev) {
          lines.set(line, {
            minLeft: left,
            maxRight: right,
            centerSum: item.type === "glyph" ? relCenter : 0,
            count: item.type === "glyph" ? 1 : 0,
            fallbackCenter: relCenter
          });
        } else {
          prev.minLeft = Math.min(prev.minLeft, left);
          prev.maxRight = Math.max(prev.maxRight, right);
          if (item.type === "glyph") {
            prev.centerSum += relCenter;
            prev.count += 1;
          }
        }
      }

      const thickness = SUMMARY_BONE.height;
      const frag = document.createDocumentFragment();
      let lineIndex = 0;
      for (const [, info] of lines) {
        const bar = document.createElement("i");
        const centerY = info.count > 0 ? info.centerSum / info.count : info.fallbackCenter;
        const barW = SUMMARY_BONE.widths[lineIndex++] ?? Math.min(348, Math.max(24, info.maxRight - info.minLeft));
        bar.style.left = info.minLeft.toFixed(2) + "px";
        bar.style.top = (centerY - thickness / 2).toFixed(2) + "px";
        bar.style.height = thickness + "px";
        bar.style.width = barW.toFixed(2) + "px";
        frag.append(bar);
      }
      this.summaryLoadingEl.replaceChildren(frag);
    }

    syncContentDom() {
      this.titleSegmentsFeed = this.buildRandomizedHeadline(this.hlFeedEl, this.content.titleFeed, 7711);
      this.titleSegmentsSummary = this.buildRandomizedHeadline(this.hlSummaryEl, this.content.titleSummary, 8821);
      this.chipSource1.firstElementChild.textContent = this.content.source1;
      this.chipSource2.firstElementChild.textContent = this.content.source2;
      this.chipIntent.firstElementChild.textContent = this.content.intent;
      this.mediaEls[0].firstElementChild.textContent = this.content.media0;
      this.mediaEls[1].firstElementChild.textContent = this.content.media1;
      this.mediaEls[2].firstElementChild.textContent = this.content.media2;
      this.mediaEls[3].firstElementChild.textContent =
        this.expandValue > 0.5 ? this.content.media3Summary : this.content.media3Feed;
      for (const el of this.querySelectorAll("[data-bind]")) {
        const key = el.dataset.bind;
        if (this.content[key] != null) el.textContent = this.content[key];
      }
      this.buildSummaryCopy();
      this.measureDynamicMetrics();
    }

    bindEvents() {
      // Multi-touch Pinch & Ctrl+Wheel Pinch -> Custom Spring Smart Animate
      this.shellEl.addEventListener("pointerdown", e => {
        if (e.target.closest("[data-action]")) return;
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.activePointers.size === 2) {
          const pts = [...this.activePointers.values()];
          this.gesture = {
            type: "pinch",
            startDist: Math.max(20, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
            startExpand: clamp(this.expandValue)
          };
        }
      });
      this.shellEl.addEventListener("pointermove", e => {
        if (!this.activePointers.has(e.pointerId)) return;
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.gesture?.type === "pinch" && this.activePointers.size >= 2) {
          const pts = [...this.activePointers.values()];
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          const next = clamp(this.gesture.startExpand + (dist - this.gesture.startDist) / 140);
          this.expandValue = next;
          this.expandTarget = next;
          this.expandVel = 0;
        }
      });
      const endPtr = e => {
        this.activePointers.delete(e.pointerId);
        if (this.gesture?.type === "pinch" && this.activePointers.size < 2) {
          this.gesture = null;
          this.setExpanded(this.expandValue >= 0.45);
        }
      };
      this.shellEl.addEventListener("pointerup", endPtr);
      this.shellEl.addEventListener("pointercancel", endPtr);

      this.shellEl.addEventListener(
        "wheel",
        e => {
          if (!(e.ctrlKey || e.metaKey)) return;
          e.preventDefault();
          const delta = -e.deltaY * 0.0085;
          this.expandValue = clamp(this.expandValue + delta);
          this.expandTarget = this.expandValue;
          this.expandVel = 0;
          clearTimeout(this.wheelPinchTimer);
          this.wheelPinchTimer = setTimeout(() => {
            this.setExpanded(this.expandValue >= 0.45);
          }, 120);
        },
        { passive: false }
      );

      this.shellEl.addEventListener("click", e => {
        const btn = e.target.closest("[data-action]");
        if (!btn) return;
        // Feed 안(embedded)에서는 Feed가 화살표를 받아 Full로 들어간다.
        if (btn.dataset.action === "collapse") {
          if (!this.hasAttribute("embedded")) this.setExpanded(false);
        }
        else if (btn.dataset.action === "refresh") {
          btn.classList.remove("spinning");
          void btn.offsetWidth;
          btn.classList.add("spinning");
          this.replayGeneration();
        }
      });
    }

    // ------------------------------------------------------------------
    // Public API for Individual Card Studio
    // ------------------------------------------------------------------
    setExpanded(expanded, immediate = false) {
      const target = expanded ? 1 : 0;
      this.expandTarget = target;
      if (immediate || this.reduced.matches) {
        this.expandValue = target;
        this.expandVel = 0;
      }
      this.emitFrame();
    }

    seekExpand(fraction) {
      this.expandValue = clamp(fraction);
      this.expandTarget = this.expandValue;
      this.expandVel = 0;
      this.render();
      this.emitFrame();
    }

    setDormant(dormant, { replayOnWake = true } = {}) {
      const next = Boolean(dormant);
      if (this.dormant === next) return;
      this.dormant = next;
      if (next) {
        this.dataset.dormant = "true";
        delete this.dataset.genDone;
        this.genPlaying = false;
        this.genProgress = 0;
        this.genElapsed = 0;
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
        return;
      }
      delete this.dataset.dormant;
      delete this.dataset.genDone;
      if (!this.shellEl) return;
      if (replayOnWake && !this.reduced.matches) {
        this.replayGeneration();
      } else {
        this.measureDynamicMetrics();
        this.genProgress = 1;
        this.genPlaying = false;
        this.dataset.genDone = "true";
        this.render();
      }
    }

    replayGeneration() {
      if (this.dormant) return;
      delete this.dataset.genDone;
      this.measureDynamicMetrics();
      if (this.reduced.matches) {
        this.genProgress = 1;
        this.genPlaying = false;
        this.dataset.genDone = "true";
        this.render();
        this.emitFrame();
        return;
      }
      this.genProgress = 0;
      this.genElapsed = 0;
      this.genPlaying = true;
      this.render();
      if (this.hasAttribute("embedded")) this.startLoop();
      this.emitFrame();
    }

    seekGeneration(fraction) {
      this.genPlaying = false;
      this.genProgress = clamp(fraction);
      this.render();
      this.emitFrame();
    }

    setColorVariation(id) {
      if (!this.palettes.some(p => p.id === id)) return;
      this.activePaletteId = id;
      this.render();
      this.emitFrame();
    }

    addColorVariation({ name, hex, coreAlpha = 0.60, panelAlpha = 0.85 }) {
      const id = "custom-" + Date.now().toString(36);
      const entry = {
        id,
        name: (name || "Custom Theme").trim(),
        hex: /^#[0-9a-f]{6}$/i.test(hex) ? hex.toUpperCase() : "#5B8CFF",
        coreAlpha: clamp(Number(coreAlpha) || 0.6, 0.2, 0.9),
        panelAlpha: clamp(Number(panelAlpha) || 0.85, 0.3, 1),
        group: "커스텀",
        custom: true
      };
      this.palettes.push(entry);
      this.activePaletteId = id;
      this.render();
      this.emitFrame();
      return entry;
    }

    removeColorVariation(id) {
      const idx = this.palettes.findIndex(p => p.id === id && p.custom);
      if (idx === -1) return false;
      this.palettes.splice(idx, 1);
      if (this.activePaletteId === id) this.activePaletteId = this.palettes[0].id;
      this.render();
      this.emitFrame();
      return true;
    }

    setGenTuning(patch) {
      Object.assign(this.genTuning, patch);
      if (Object.hasOwn(patch, "skeletonColor") || Object.hasOwn(patch, "chipGap")) {
        this.applySkeletonColor();
      }
      if (Object.hasOwn(patch, "summaryBarHeight")) {
        this.measureDynamicMetrics();
      }
      if (Object.hasOwn(patch, "titleSplit")) {
        this.titleSegmentsFeed = this.buildRandomizedHeadline(this.hlFeedEl, this.content.titleFeed, 7711);
        this.titleSegmentsSummary = this.buildRandomizedHeadline(this.hlSummaryEl, this.content.titleSummary, 8821);
      }
      this.render();
      this.emitFrame();
    }

    setSpring(values) {
      const next = { ...this.spring, ...values };
      if (!Object.keys(DEFAULT_SPRING).every(k => Number.isFinite(next[k]) && next[k] > 0)) return;
      this.spring = next;
      this.springFn = springCurve(next);
      this.emitFrame();
    }

    setContent(patch) {
      Object.assign(this.content, patch);
      this.syncContentDom();
      this.render();
      this.emitFrame();
    }

    exportPaletteRegistry() {
      return {
        rule: {
          topRimColor: "#BAFF71",
          baseBackground: "#000000",
          innerPanelTop: "#FFFFFF",
          headlineColor: "#222222",
          intentAccent: "#CEFF5B",
          skeletonColor: this.genTuning.skeletonColor
        },
        variations: this.palettes.map(({ id, name, hex, coreAlpha, panelAlpha, group }) => ({
          id,
          name,
          themeHex: hex,
          coreAlpha,
          panelAlpha,
          group
        }))
      };
    }

    // ------------------------------------------------------------------
    // 60fps Loop
    // ------------------------------------------------------------------
    startLoop() {
      cancelAnimationFrame(this.rafId);
      this.lastTick = performance.now();

      const tick = now => {
        const rawDt = Math.min(32, Math.max(0, now - this.lastTick));
        this.lastTick = now;
        const dt = rawDt * this.speed;
        const dtSec = dt / 1000;

        // 1. 2nd-order Custom Spring Smart Animate
        if (!this.gesture) {
          const disp = this.expandTarget - this.expandValue;
          const accel = (disp * this.spring.stiffness - this.expandVel * this.spring.damping) / this.spring.mass;
          this.expandVel += accel * dtSec;
          this.expandValue += this.expandVel * dtSec;
          if (Math.abs(disp) < 0.0004 && Math.abs(this.expandVel) < 0.0004) {
            this.expandValue = this.expandTarget;
            this.expandVel = 0;
          }
        }

        // 2. Generation timeline
        if (this.genPlaying) {
          this.genElapsed += dt;
          const dur = Math.max(250, this.genTuning.genDurationMs);
          this.genProgress = clamp(this.genElapsed / dur);
          if (this.genProgress >= 1) {
            this.genProgress = 1;
            this.genPlaying = false;
            this.dataset.genDone = "true";
          }
        }

        if (!this.dormant) {
          this.render();
          this.emitFrame();
        }
        if ((this.genPlaying && !this.dormant) || !this.hasAttribute("embedded")) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = 0;
        }
      };

      this.rafId = requestAnimationFrame(tick);
    }

    // ------------------------------------------------------------------
    // Unified Render
    // ------------------------------------------------------------------
    render() {
      const e = this.expandValue;
      const ec = clamp(e, 0, 1);
      const g = this.genProgress;
      const pal = this.activePalette;
      const themeRgb = hexToRgb(pal.hex);

      // 1. Always-visible Color Background & Smart Animate Height + iOS 60% Squircle (R56)
      const H = Math.max(360, lerp(CARD_H_FEED, CARD_H_SUMMARY, e));
      this.shellEl.style.height = H.toFixed(2) + "px";
      const hKey = Math.round(H * 2);
      if (this._lastSquircleH !== hKey) {
        this._lastSquircleH = hKey;
        const clip = `path('${squirclePath(CARD_W, H, CARD_R, CARD_SMOOTHING)}')`;
        this.shellEl.style.clipPath = clip;
        this.shellEl.style.webkitClipPath = clip;
      }
      this.style.height = Math.round(H * (this.viewportScale || 1)) + "px";

      const focalY = lerp(331, 497, e);
      const ry = lerp(312, 469, e);
      const topRim = pal.topRim || "#BAFF70";
      const outerBottom = pal.outerBottom || pal.hex;
      // Feed에서는 Full의 타일과 같은 그라디언트(window.spotialCardField)를 쓴다. 없으면(스튜디오) 팔레트 색.
      const field = this.fieldId ? window.spotialCardField?.(this.fieldId) : null;
      if (field) this.paintField(this.bgRadialEl, field, H);
      else this.bgRadialEl.style.background = `radial-gradient(582px ${ry.toFixed(1)}px at 198px ${focalY.toFixed(1)}px, rgba(0,18,255,0.22) 0%, ${topRim} 100%), linear-gradient(180deg, rgba(255,255,255,0.88) 0%, ${outerBottom} 100%)`;

      // 비활성(dormant) 카드는 배경 그라디언트만 유지하고 내부 레이아웃/텍스트/위젯 연산을 완전히 건너뜀
      if (this.dormant) return;

      const panelTop = lerp(67, 112, e);
      const panelH = lerp(320, 480, e);
      const panelGrad = `linear-gradient(180deg, rgba(255,255,255,${pal.panelAlpha}) 0%, ${rgba(themeRgb, pal.panelAlpha)} 100%)`;
      this.bgPanelBlurEl.style.top = panelTop.toFixed(2) + "px";
      this.bgPanelBlurEl.style.height = panelH.toFixed(2) + "px";
      this.bgPanelSolidEl.style.top = panelTop.toFixed(2) + "px";
      this.bgPanelSolidEl.style.height = panelH.toFixed(2) + "px";
      // 같은 그라디언트 위의 안쪽 판은 흰빛만 옅게 얹어, 색은 그대로 두고 깊이만 남긴다.
      // Feed에서는 흐린 판을 끈다. 옅어 보이지 않으면서 펼칠 때마다 큰 흐림을 다시 계산한다.
      this.bgPanelBlurEl.style.display = field ? "none" : "";
      this.bgPanelBlurEl.style.background = panelGrad;
      this.bgPanelSolidEl.style.background = field ? "rgba(255, 255, 255, 0.08)" : panelGrad;

      // 2. Title — Sequential smooth Blur Reveal (펼친 카드 타이틀은 상단 y=24에 정렬, 2줄 자동줄바꿈 지원)
      const hlFeedAlpha = clamp(1 - ec * 2.1);
      const hlSumAlpha = clamp((ec - 0.18) * 1.9);
      this.hlFeedEl.style.opacity = hlFeedAlpha.toFixed(3);
      this.hlFeedEl.style.transform = `translate3d(0, ${(e * -4).toFixed(2)}px, 0) scale(${lerp(1, 0.94, ec).toFixed(3)})`;
      this.hlSummaryEl.style.opacity = hlSumAlpha.toFixed(3);
      this.hlSummaryEl.style.transform = `translate3d(0, ${lerp(8, 0, e).toFixed(2)}px, 0) scale(${lerp(0.95, 1, e).toFixed(3)})`;

      const applyBlurRevealTitle = segs => {
        for (const seg of segs) {
          if (g >= 0.996) {
            seg.el.style.opacity = "1";
            seg.el.style.transform = "";
            seg.el.style.filter = "";
          } else {
            const rawP = clamp((g - seg.start) / seg.dur);
            if (rawP <= 0.001) {
              seg.el.style.opacity = "0";
              seg.el.style.transform = "translate3d(0, 6px, 0)";
              seg.el.style.filter = "blur(8px)";
              continue;
            }
            const eased = 1 - Math.pow(1 - rawP, 3);
            const ty = lerp(6, 0, eased);
            const blurPx = (1 - eased) * 8.0;
            seg.el.style.opacity = eased.toFixed(3);
            seg.el.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0)`;
            seg.el.style.filter = blurPx > 0.08 ? `blur(${blurPx.toFixed(2)}px)` : "";
          }
        }
      };
      applyBlurRevealTitle(this.titleSegmentsFeed);
      applyBlurRevealTitle(this.titleSegmentsSummary);

      // 3. Context Chips Row — Flex-flow constant gap + unified skeleton color (#30322f) + spring width push!
      const chipGap = this.genTuning.chipGap;
      const chipHoldFrac = this.genTuning.chipHold / 100;
      const chipOffsetFrac = this.genTuning.chipOffset / 100;
      const chipWindow = Math.max(0.22, 0.78 - chipHoldFrac);

      // 타이틀이 1줄이든 2줄이든 맥락칩은 항상 타이틀 바로 아래에 위치하며, 아래 미디어/위젯(y=120/260)은 밀리지 않음
      const summaryChipsY = clamp(34 + (this.summaryTitleHeight || 33) + 11, 66, 88);
      this.chipsRowEl.style.transform = `translate3d(${lerp(18, 20, e).toFixed(2)}px, ${lerp(119, summaryChipsY, e).toFixed(2)}px, 0)`;

      // solid: 의도 칩은 지금 피드를 고른 조건이라 모든 카드가 같다. 스켈레톤 없이 처음부터 보인다.
      const renderContextChip = (chipEl, idx, targetW, targetH, fontSize, padX, visibilityScale = 1, marginLeft = 0, solid = false) => {
        const start = chipHoldFrac + idx * chipOffsetFrac;
        const p = solid || g >= 0.996 ? 1 : clamp((g - start) / chipWindow);
        // 스켈레톤은 처음부터 칩의 제 크기다.
        const finalW = targetW * visibilityScale;

        const revealAlpha = clamp(p * 2.8);
        const skelVal = 1 - revealAlpha;
        const blurPx = p >= 0.7 ? 0 : (1 - clamp(p / 0.7)) * 3;

        if (visibilityScale <= 0.002) {
          chipEl.style.display = "none";
          return;
        }
        chipEl.style.display = "inline-grid";
        chipEl.style.width = finalW.toFixed(2) + "px";
        chipEl.style.height = targetH.toFixed(2) + "px";
        chipEl.style.marginLeft = (marginLeft * visibilityScale).toFixed(2) + "px";
        chipEl.style.fontSize = fontSize.toFixed(2) + "px";
        chipEl.style.fontWeight = String(Math.round(lerp(700, 600, ec)));
        chipEl.style.borderWidth = chipEl.classList.contains("sc-chip-source") ? lerp(1.4, 1, ec).toFixed(2) + "px" : "";
        chipEl.style.opacity = visibilityScale.toFixed(3);
        chipEl.style.setProperty("--skeleton", skelVal.toFixed(3));
        chipEl.style.setProperty("--border-alpha", revealAlpha.toFixed(3));
        chipEl.style.setProperty("--fill-alpha", revealAlpha.toFixed(3));
        // Keep normal blend while skeleton overlay is visible so skeleton color stays 100% identical (#30322f)
        if (chipEl.classList.contains("sc-chip-source")) {
          chipEl.style.mixBlendMode = skelVal > 0.02 ? "normal" : "multiply";
        }

        const label = chipEl.firstElementChild;
        label.style.paddingInline = padX.toFixed(1) + "px";
        label.style.opacity = revealAlpha.toFixed(3);
        label.style.filter = blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : "";
      };

      const m = this.chipMetrics;
      const mapReveal = smoothstep(0.15, 0.85, ec);
      const chipH = lerp(36, 26, e);
      const chipFs = lerp(20, 14, ec);
      const chipPad = lerp(15, 11, ec);

      // Chip 0: Messages (always first, marginLeft = 0)
      renderContextChip(this.chipSource1, 0, lerp(m.source1Feed, m.source1Summary, e), chipH, chipFs, chipPad, 1, 0);
      // Chip 1: Map (expands smoothly between Messages & Eat with exact constant gap)
      renderContextChip(this.chipSource2, 1, m.source2Summary, chipH, 14, 11, mapReveal, chipGap);
      // Chip 2: Eat (pushed seamlessly by Messages & Map with constant gap at every single frame!)
      renderContextChip(
        this.chipIntent,
        ec > 0.5 ? 2 : 1,
        lerp(m.intentFeed, m.intentSummary, e),
        lerp(36, 26, e),
        chipFs,
        lerp(13.5, 10, ec),
        1,
        chipGap,
        true
      );

      // 4. Media Pills — 신규 컬러베리 A/B/C와 동일하게 4개의 140x140 원형 미디어 균등 겹침!
      const pillHoldFrac = this.genTuning.pillHold / 100;
      const mediaY = lerp(172, 120, e);

      const mediaConfigs = [
        { x: 18, w: 140, z: 8, baseOp: 1, stagger: 0 },
        { x: 85, w: 140, z: 9, baseOp: 1, stagger: 0.05 },
        { x: 155, w: 140, z: 10, baseOp: 1, stagger: 0.10 },
        { x: 228, w: 140, z: 11, baseOp: 1, stagger: 0.15 }
      ];

      mediaConfigs.forEach((cfg, idx) => {
        const el = this.mediaEls[idx];
        const start = pillHoldFrac + cfg.stagger;
        const p = g >= 0.996 ? 1 : clamp((g - start) / 0.36);
        const reveal = smoothstep(0, 1, p);
        const skel = 1 - reveal;
        const scaleMorph = idx === 2 ? lerp(0.84, 1, cfg.baseOp) : 1;

        el.style.transform = `translate3d(${cfg.x.toFixed(2)}px, ${mediaY.toFixed(2)}px, 0) scale(${scaleMorph.toFixed(3)})`;
        el.style.width = cfg.w.toFixed(1) + "px";
        el.style.zIndex = String(cfg.z);
        el.style.opacity = cfg.baseOp.toFixed(3);
        el.style.setProperty("--skeleton", skel.toFixed(3));
        el.style.setProperty("--pill-reveal", reveal.toFixed(3));
        el.firstElementChild.style.opacity = reveal.toFixed(3);
        el.firstElementChild.style.filter = reveal > 0.95 ? "" : `blur(${((1 - reveal) * 3).toFixed(2)}px)`;
      });
      this.mediaEls[3].firstElementChild.textContent =
        ec > 0.52 ? this.content.media3Summary : this.content.media3Feed;

      // 그림 자리의 스켈레톤은 원들이 합쳐진 한 덩어리다. 마지막 그림이 다 나타날 때 걷힌다.
      const lastStart = pillHoldFrac + mediaConfigs[mediaConfigs.length - 1].stagger;
      const mediaBone = g >= 0.996 ? 0 : 1 - smoothstep(0, 1, clamp((g - lastStart) / 0.36));
      this.mediaBoneEl.style.transform = `translate3d(${mediaConfigs[0].x}px, ${mediaY.toFixed(2)}px, 0)`;
      this.mediaBoneEl.style.opacity = mediaBone.toFixed(3);

      const plusScale = 1 + Math.max(0, e - 1) * 0.25;
      this.mediaPlusEl.style.transform = `translate3d(322.5px, ${(mediaY + 96).toFixed(2)}px, 0) scale(${plusScale.toFixed(3)})`;
      this.mediaPlusEl.style.opacity = "1";

      // 5. Bottom Summary Copy — Line Skeleton Bars + BlurReveal + Context-Chip Inline Highlight Pills!
      const feedSumAlpha = clamp(1 - ec * 2.5);
      this.feedSummaryEl.style.opacity = feedSumAlpha.toFixed(3);
      this.feedSummaryEl.style.transform = `translate3d(0, ${(e * -18).toFixed(2)}px, 0)`;
      this.feedSummaryEl.style.filter = feedSumAlpha < 0.98 ? `blur(${((1 - feedSumAlpha) * 5).toFixed(1)}px)` : "";

      const holdMs = this.genTuning.genDurationMs * (this.genTuning.speechHold / 100);
      const curMs = g * this.genTuning.genDurationMs;
      const availableMs = Math.max(100, this.genTuning.genDurationMs - holdMs);
      const spreadMs = availableMs * (this.genTuning.glyphSpread / 100);
      const skelFade = 1 - fadeProgress(curMs - holdMs, Math.min(160, availableMs * 0.42));
      this.summaryLoadingEl.style.opacity = (g >= 0.995 ? 0 : skelFade).toFixed(3);

      const itemCount = this.summaryItems.length;
      const denom = Math.max(40, availableMs - spreadMs);

      for (let i = 0; i < itemCount; i++) {
        const item = this.summaryItems[i];
        const startMs = holdMs + (spreadMs * i) / Math.max(1, itemCount - 1);

        if (item.type === "glyph") {
          if (g >= 0.996) {
            item.el.style.opacity = "1";
            item.el.style.filter = "";
          } else {
            const p = clamp((curMs - startMs) / denom);
            const alpha = p * p * (3 - 2 * p);
            item.el.style.opacity = alpha.toFixed(3);
            item.el.style.filter = p >= 0.99 || p <= 0.01 ? "" : `blur(${((1 - alpha) * 4).toFixed(2)}px)`;
          }
        } else {
          // Highlighted Text (spell.sh/docs/highlighted-text) — sliding left->right background highlight
          if (g >= 0.996) {
            item.el.style.setProperty("--hl-progress", "1");
            item.labelEl.style.opacity = "1";
            item.labelEl.style.filter = "";
          } else {
            const p = clamp((curMs - startMs) / denom);
            const textAlpha = p * p * (3 - 2 * p);
            const hlDur = Math.max(140, denom * 1.25);
            const hlRaw = clamp((curMs - (startMs + 25)) / hlDur);
            const hlEased = 1 - Math.pow(1 - hlRaw, 3);

            item.el.style.setProperty("--hl-progress", hlEased.toFixed(3));
            item.labelEl.style.opacity = textAlpha.toFixed(3);
            item.labelEl.style.filter = p >= 0.99 || p <= 0.01 ? "" : `blur(${((1 - textAlpha) * 4).toFixed(2)}px)`;
          }
        }
      }

      // 6. Summary 2x3 Generative Bubble Widgets
      //    - data-pill-enter="sf" (feed-v2): SpotlightFull(.sf-cell / @keyframes sf-enter, 450ms, 80ms stagger, cubic-bezier(0.2,0.7,0.2,1))과 100% 동일한 기술적 구현!
      //    - 기본 모드 (기존 feed.html 보존): 기존 스크럽 연동 블러 전환 유지
      this.summaryWidgetsEl.style.pointerEvents = ec > 0.55 ? "auto" : "none";
      const useSfEnter = this.getAttribute("data-pill-enter") === "sf";
      if (useSfEnter) {
        const shouldShow = ec > 0.14;
        if (shouldShow !== Boolean(this._sfWidgetsShown)) {
          this._sfWidgetsShown = shouldShow;
          // 위→아래, 좌→우 순서: 0(3 min), 1(Open in Maps), 2(Your note), 3(Jordan's photo), 4(Lease renewal)
          this.widgetEls.forEach((wEl, idx) => {
            wEl.style.setProperty("--sf-delay", `${idx * 80}ms`);
            wEl.style.transform = "";
            wEl.style.filter = "";
            wEl.style.opacity = "";
            wEl.classList.remove("is-sf-entered");
            if (shouldShow) {
              void wEl.offsetWidth;
              wEl.classList.add("is-sf-entered");
            }
          });
        }
        this.widgetEls.forEach((wEl, idx) => {
          const wStart = pillHoldFrac + 0.06 + idx * 0.05;
          const wp = g >= 0.996 ? 1 : clamp((g - wStart) / 0.34);
          wEl.style.setProperty("--skeleton", (1 - smoothstep(0, 1, wp)).toFixed(3));
        });
      } else {
        this.widgetEls.forEach((wEl, idx) => {
          const wStart = pillHoldFrac + 0.06 + idx * 0.05;
          const wp = g >= 0.996 ? 1 : clamp((g - wStart) / 0.34);
          wEl.style.setProperty("--skeleton", (1 - smoothstep(0, 1, wp)).toFixed(3));
        });
        this.followSurface(ec);
      }
      if (useSfEnter) {
        const footAlpha = smoothstep(0.45, 0.95, ec) * smoothstep(0.55, 0.9, g);
        this.footerBarEl.style.opacity = footAlpha.toFixed(3);
        this.footerBarEl.style.transform = `translate3d(0, ${lerp(14, 0, footAlpha).toFixed(2)}px, 0)`;
      }
    }

    // 그라디언트의 그림(412×1100)을 카드에 맞춰 놓는다. 펼친 카드(610)는 Full에서 카드와 타일이 같은 자리에
    // 같은 색이 되는 배치(그림의 왼쪽이 카드의 -10)이고, 접힌 카드는 같은 흐름을 높이에 맞춰 줄인다.
    paintField(el, image, height) {
      if (el.fieldImage !== image) {
        el.fieldImage = image;
        el.style.background = `url(${image}) no-repeat`;
      }
      el.style.backgroundSize = `412px ${((1100 * height) / CARD_H_SUMMARY).toFixed(2)}px`;
      el.style.backgroundPosition = "-10px 0px";
    }

    // 펼침의 정도를 따라, 알약들을 띄우거나 물린다. 손으로 끌어도 같은 모션이 한 번 재생된다.
    followSurface(ec) {
      const before = this.surfaceAt ?? 0;
      this.surfaceAt = ec;
      if (!this.surfaced && ec >= SURFACE.show && ec >= before) {
        // 한 번에 다 펼쳐 놓은 경우(되돌아오기 등)에는 움직임 없이 보인다.
        this.setSurfaced(true, ec - before < 0.8);
      } else if (this.surfaced && ec < SURFACE.hide && ec < before) {
        this.setSurfaced(false, true);
      } else if (this.surfaced === undefined) {
        this.setSurfaced(false, false);
      }
    }

    surfaceParts() {
      return [...this.widgetEls, ...this.footerBarEl.querySelectorAll(".sc-footer-btn")];
    }

    // beats: 부분마다 떠오를 때(ms). 없으면 SURFACE의 범위에서 무작위로 고른다.
    setSurfaced(shown, animate, beats) {
      this.surfaced = shown;
      const parts = this.surfaceParts();
      const moving = animate && !this.reduced.matches;
      const middle = CARD_W / 2;
      parts.forEach((el, index) => {
        // 지금 보이는 모습에서 출발하도록, 값을 읽은 다음 이전 움직임을 지운다.
        const now = moving ? getComputedStyle(el) : null;
        const from = now && { opacity: now.opacity, filter: now.filter, scale: now.scale, translate: now.translate };
        el.surfacing?.cancel();
        el.surfacing = null;
        el.style.opacity = shown ? "1" : "0";
        if (!moving) return;
        // 작아지는 만큼 카드 가운데로 모인다.
        const size = between(SURFACE.scale);
        const x = el.classList.contains("sc-widget") ? (middle - (18 + el.offsetLeft + el.offsetWidth / 2)) * (1 - size) : 0;
        const far = { opacity: 0, filter: "blur(12px) brightness(0.55)", scale: String(size), translate: `${x.toFixed(1)}px ${SURFACE.lift}px` };
        const near = { opacity: 1, filter: "blur(0px) brightness(1)", scale: "1", translate: "0px 0px" };
        const timing = shown ? SURFACE : SURFACE.leave;
        const frames = shown
          ? [far, { opacity: 0.45, filter: "blur(7px) brightness(0.68)", offset: 0.3 }, near]
          : [{ ...near, ...from, filter: from.filter === "none" ? near.filter : from.filter, scale: from.scale === "none" ? "1" : from.scale, translate: from.translate === "none" ? "0px 0px" : from.translate }, far];
        el.surfacing = el.animate(frames, {
          delay: beats ? beats[index] : between(timing.delay),
          duration: between(beats ? SURFACE.beatDuration : timing.duration),
          easing: beats ? SURFACE.beatEase : shown ? SURFACE.ease : SURFACE.leaveEase,
          fill: "backwards"
        });
      });
    }

    // 다른 화면에서 카드로 돌아올 때, 알약들을 다시 띄운다.
    resurface(beats) {
      if (this.getAttribute("data-pill-enter") === "sf") return;
      this.setSurfaced(true, true, beats);
    }

    emitFrame() {
      this.dispatchEvent(
        new CustomEvent("unit-card-frame", {
          detail: {
            expandValue: this.expandValue,
            expanded: this.expanded,
            genProgress: this.genProgress,
            paletteId: this.activePaletteId
          }
        })
      );
    }
  }

  customElements.define("spotial-card", SpotialCard);
})();

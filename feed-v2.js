(() => {
  const screen = document.querySelector(".phone");
  const deck = document.querySelector("#deck");
  function fitScreen() {
    // 모바일(<=540px) 풀스크린 반응형, 데스크톱 iPhone 17 Pro(402x874) 비율 프리뷰
    if (document.documentElement.clientWidth <= 540) {
      screen.style.setProperty("--fit", 1);
      return;
    }
    const scale = Math.min(1, document.documentElement.clientWidth / 402, window.innerHeight / 874);
    screen.style.setProperty("--fit", scale);
  }
  fitScreen();
  window.addEventListener("resize", fitScreen);

  const readSaved = key => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const savedFeed = readSaved("spotial.card-studio.settings.v6");
  const savedUnit = readSaved("spotial.unit-card-studio.v3");
  const savedContext = readSaved("spotial.context-studio.settings.v1");

  const ctxEl = document.querySelector("spotial-context");
  if (ctxEl && savedContext) {
    if (savedContext.spring && typeof ctxEl.setSpring === "function") ctxEl.setSpring(savedContext.spring);
    if (savedContext.tuning && typeof ctxEl.setTuning === "function") ctxEl.setTuning(savedContext.tuning);
  }

  // v2: 2·3·4번 모서리 점진 블러(data-corner-blur) + Full 스크린 동일 Pill 순차 차오름(data-pill-enter="sf") + Smart Animate
  const flow = document.createElement("spotial-card-feed");
  flow.setAttribute("data-corner-blur", "true");

  const baseThree = [
    {
      ...flow.cards[0],
      id: "card-color-a",
      paletteId: "color-a",
      theme: "#E31B93",
      usesProvidedAssets: false
    },
    {
      ...flow.cards[1],
      id: "card-color-b",
      paletteId: "color-b",
      theme: "#E31B1B",
      usesProvidedAssets: false
    },
    {
      ...flow.cards[2],
      id: "card-color-c",
      paletteId: "color-c",
      theme: "#00689F",
      usesProvidedAssets: false
    }
  ];
  flow.cards = [
    ...baseThree,
    ...baseThree.map((c, idx) => ({ ...c, id: c.id + "-loop-" + idx }))
  ];

  flow.createCardUnit = card => {
    const unit = document.createElement("spotial-card");
    unit.setAttribute("embedded", "");
    // SpotlightFull(.sf-cell / @keyframes sf-enter: 450ms, 80ms stagger, cubic-bezier(0.2, 0.7, 0.2, 1)) 동일 적용!
    unit.setAttribute("data-pill-enter", "sf");
    if (savedUnit?.customPalettes) {
      for (const p of savedUnit.customPalettes) {
        if (p && p.hex && !unit.palettes.some(x => x.id === p.id)) {
          unit.palettes.push({ ...p, custom: true, group: "커스텀" });
        }
      }
    }
    if (savedUnit?.genTuning) Object.assign(unit.genTuning, savedUnit.genTuning);
    if (savedUnit?.spring) unit.setSpring(savedUnit.spring);
    unit.activePaletteId = card.paletteId || "color-a";
    unit.content = {
      ...unit.content,
      titleFeed: card.title,
      titleSummary: card.title.replace(/\n/g, " "),
      source1: card.sources?.[0] || "Messages",
      source2: card.sources?.[1] || "Map",
      intent: card.intent || "Eat",
      media0: card.media?.[0] || "Storefront",
      media1: card.media?.[1] || "Margherita",
      media2: card.media?.[2] || "Menu Board",
      media3Feed: card.media?.[3] || "Map",
      media3Summary: card.media?.[3] || "Map",
      distance: card.distance || "3 min",
      placeName: "Lease renewal",
      address: "• Due Jan 15",
      hours: card.hours || "22:00",
      checkLine2: "• Ask about the heater",
      noteLabel: card.noteLabel || "Your note · Jordan’s pick",
      noteQuote: card.noteQuote || "“Margherita. Stop by when nearby.”",
      actionLabel: card.actionLabel || "Open in Maps ↗",
      photoLabel: card.photoLabel || "Jordan’s photo"
    };
    return unit;
  };

  const applyFeedStudioSettings = cfg => {
    if (!cfg) return;
    if (cfg.spacing) Object.assign(flow.spacing, cfg.spacing);
    if (Array.isArray(cfg.slots) && cfg.slots.length === 4) {
      flow.slots = cfg.slots.map(s => ({ ...s }));
    }
    if (cfg.spring && typeof flow.setSpring === "function") flow.setSpring(cfg.spring);
    if (cfg.handleConfig && typeof flow.setHandleConfig === "function") flow.setHandleConfig(cfg.handleConfig);
    if (cfg.options && typeof flow.setOptions === "function") flow.setOptions(cfg.options);
    if (typeof flow.invalidateStyleCaches === "function") flow.invalidateStyleCaches();
    if (typeof flow.render === "function") flow.render();
  };

  deck.append(flow);
  applyFeedStudioSettings(savedFeed);

  window.addEventListener("storage", e => {
    if (e.key === "spotial.card-studio.settings.v6") {
      applyFeedStudioSettings(readSaved(e.key));
    }
  });

  deck.addEventListener("keydown", event => {
    if (event.key === "Escape") flow.setExpanded(false);
    else if (["ArrowUp", "ArrowDown"].includes(event.key)) {
      flow.scrollBySteps(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.target === deck && event.key === "Enter") flow.setExpanded(!flow.expanded);
    else return;
    event.preventDefault();
  });

  const form = document.querySelector(".ask");
  const input = form.querySelector("textarea");
  const placeholderEl = form.querySelector(".sf-placeholder");
  const voice = form.querySelector(".voice");
  const results = document.querySelector(".results");
  const matches = results.querySelector(".matches");
  const status = results.querySelector("p");
  const FEED_PLACEHOLDER = "Ask Spotial anything...";
  const FULL_PLACEHOLDER = "Ask or rearrange this grid";

  let swapCleanupTimer = 0;
  function buildSwapWords(text, startAt, motionClass) {
    const words = text.split(/\s+/).filter(Boolean);
    const last = words.pop();
    if (!last) return { frag: document.createDocumentFragment(), endMs: 0 };
    const frag = document.createDocumentFragment();
    let maxEnd = 0;
    const addSpan = (str, delay, duration) => {
      const span = document.createElement("span");
      span.className = motionClass;
      span.style.setProperty("--delay", `${delay}ms`);
      span.style.setProperty("--duration", `${duration}ms`);
      span.textContent = str;
      maxEnd = Math.max(maxEnd, delay + duration);
      return span;
    };
    words.forEach((word, i) => {
      if (i > 0) frag.append(" ");
      const wrap = document.createElement("span");
      wrap.className = "vt-nowrap";
      wrap.append(addSpan(word, Math.round(startAt + i * 150 * 0.4), Math.round(950 * 0.6)));
      frag.append(wrap);
    });
    if (words.length) frag.append(" ");
    const tailBase = words.length * 150 + (words.length ? 40 : 0);
    const tailWrap = document.createElement("span");
    tailWrap.className = "vt-nowrap";
    const chars = Array.from(last);
    chars.forEach((ch, idx) => {
      const x = idx / Math.max(1, chars.length - 1);
      const rawDelay = tailBase + 420 * (1 - Math.pow(1 - x, 1 / 1.5));
      tailWrap.append(addSpan(ch, Math.round(startAt + rawDelay * 0.4), Math.round(750 * 0.6)));
    });
    frag.append(tailWrap);
    return { frag, endMs: maxEnd };
  }

  function swapPlaceholder(fromText, toText) {
    if (!placeholderEl) return;
    window.clearTimeout(swapCleanupTimer);
    const swap = document.createElement("span");
    swap.className = "vt-swap";
    const outLayer = document.createElement("span");
    outLayer.setAttribute("aria-hidden", "true");
    const outRes = buildSwapWords(fromText, 0, "vt-lift");
    outLayer.append(outRes.frag);
    const inLayer = document.createElement("span");
    const inRes = buildSwapWords(toText, 140, "vt-rise");
    inLayer.append(inRes.frag);
    swap.append(outLayer, inLayer);
    placeholderEl.replaceChildren(swap);
    swapCleanupTimer = window.setTimeout(() => outLayer.remove(), outRes.endMs + 40);
  }

  function hideResults() { results.hidden = true; }
  function syncInput() {
    const ready = Boolean(input.value.trim());
    voice.toggleAttribute("data-send", ready);
    voice.setAttribute("aria-label", ready ? "Send" : "Voice input");
    if (placeholderEl) placeholderEl.hidden = Boolean(input.value);
  }
  syncInput();
  function search() {
    input.blur();
    const query = input.value.trim().toLowerCase();
    if (!query) return hideResults();
    matches.replaceChildren();
    const words = query.match(/[\p{L}\p{N}]+/gu) || [];
    const seen = new Set();
    const ranked = flow.cards
      .map((card, index) => {
        const searchable = [card.title, card.placeName, card.address, card.intent, ...card.sources, card.hours, card.noteQuote]
          .join(" ")
          .toLowerCase();
        return { card, index, score: words.filter(word => searchable.includes(word)).length };
      })
      .filter(item => item.score)
      .sort((a, b) => b.score - a.score);
    for (const { card, index } of ranked) {
      if (seen.has(card.title)) continue;
      seen.add(card.title);
      const button = document.createElement("button");
      button.textContent = card.title.replace(/\n/g, " ") + " · " + card.placeName;
      button.addEventListener("click", () => {
        flow.scrollToCard(index);
        hideResults();
        input.value = "";
        syncInput();
        deck.focus();
      });
      matches.append(button);
    }
    status.textContent = seen.size ? "Matching saved cards" : "No saved cards match this search.";
    results.hidden = false;
  }
  input.addEventListener("input", () => { syncInput(); hideResults(); });
  form.addEventListener("submit", event => { event.preventDefault(); search(); });
  results.querySelector(".dismiss").addEventListener("click", hideResults);
  input.addEventListener("keydown", event => { if (event.key === "Escape") hideResults(); });

  // Spotlight (Full) & VibeTalk (Voice) Overlays — vibeTransition.ts staggered blur-recede choreography
  const fullOverlay = document.getElementById("full-overlay");
  const fullFrame = document.getElementById("full-frame");
  const vibeOverlay = document.getElementById("vibe-overlay");
  const vibeFrame = document.getElementById("vibe-frame");

  // Full 전환 시에는 하단 타이핑·음성인식(.ask)을 블러·모션에서 완전히 제외
  const RECEDE_PARTS_FULL = [
    ".phone > h1",
    ".phone > .edge",
    ".phone > .edge-wrap",
    ".phone > spotial-context",
    ".phone .scf-card-wrap",
    ".phone .scf-handle-layer"
  ].join(", ");

  const RECEDE_PARTS_VIBE = [
    RECEDE_PARTS_FULL,
    ".phone .sf-input .sf-field",
    ".phone .sf-input button"
  ].join(", ");

  const RECEDE_PATH = [
    { offset: 0.4, depth: 0.4, opacity: 0.95, blur: 0.6, brightness: 0.85 },
    { offset: 0.72, depth: 0.75, opacity: 0.74, blur: 0.9, brightness: 0.75 }
  ];

  let recedingAnims = [];

  function playFeedDepthTransition(away, kind = "vibe") {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return [];
    const selector = kind === "full" ? RECEDE_PARTS_FULL : RECEDE_PARTS_VIBE;
    const sRect = screen.getBoundingClientRect();
    const parts = Array.from(document.querySelectorAll(selector)).filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > sRect.top && r.top < sRect.bottom;
    });

    if (!away) {
      const seen = new Map();
      for (const anim of recedingAnims) {
        const el = anim.effect?.target;
        if (el && el.isConnected) {
          const st = getComputedStyle(el);
          seen.set(el, { opacity: st.opacity, filter: st.filter, scale: st.scale, translate: st.translate });
        }
        anim.cancel();
      }
      recedingAnims = [];
      const isFull = kind === "full";
      return parts.map(el => {
        const baseFilter = getComputedStyle(el).filter;
        const from = seen.get(el) || {
          opacity: "0",
          filter: `${baseFilter === "none" ? "" : baseFilter + " "}blur(${isFull ? 8 : 16}px) brightness(${isFull ? 0.55 : 0.2})`,
          scale: isFull ? "0.94" : "0.84"
        };
        return el.animate(
          [from, { opacity: "1", filter: baseFilter, scale: "1", translate: "0px 0px" }],
          {
            delay: isFull ? Math.random() * 45 : 90 + Math.random() * 260,
            duration: isFull ? 220 + Math.random() * 60 : 460 + Math.random() * 220,
            easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
            fill: "backwards"
          }
        );
      });
    }

    const isFull = kind === "full";
    const totalMs = isFull ? 260 : 1500;
    const anims = parts.map(el => {
      const box = el.getBoundingClientRect();
      const baseFilter = getComputedStyle(el).filter;
      const filterPrefix = baseFilter === "none" ? "" : `${baseFilter} `;
      const delay = isFull ? Math.random() * 35 : Math.random() * (totalMs * 0.24);
      const duration = isFull ? 210 + Math.random() * 45 : totalMs * (0.64 + Math.random() * 0.14);
      const targetScale = isFull ? 0.92 + Math.random() * 0.04 : 0.78 + Math.random() * 0.12;
      const maxBlur = isFull ? 8.5 : 16.5;
      const pose = (depth, opacity, blurFrac, brightness) => {
        const size = 1 - (1 - targetScale) * depth;
        const cx = (box.left + box.width / 2) - (sRect.left + sRect.width / 2);
        const cy = (box.top + box.height / 2) - (sRect.top + sRect.height / 2);
        return {
          opacity,
          filter: `${filterPrefix}blur(${(maxBlur * blurFrac).toFixed(1)}px) brightness(${brightness})`,
          scale: String(size),
          translate: `${(-cx * (1 - size)).toFixed(1)}px ${(-cy * (1 - size)).toFixed(1)}px`
        };
      };
      const frames = [
        ...RECEDE_PATH.map(step => ({ ...pose(step.depth, step.opacity, step.blur, step.brightness), offset: step.offset })),
        pose(1, 0, 1, isFull ? 0.45 : 0.2)
      ];
      return el.animate(frames, {
        delay,
        duration,
        easing: "cubic-bezier(0.35, 0, 0.65, 1)",
        fill: "forwards"
      });
    });
    recedingAnims = anims;
    return anims;
  }

  const cardToSpotlightId = card => {
    const title = (card?.title || "").toLowerCase();
    if (title.includes("jordan")) return "sp_jordan";
    if (title.includes("pizza") || title.includes("eat")) return "sp_eat";
    if (title.includes("bondi")) return "sp_bondi";
    if (title.includes("harbour") || title.includes("sunset")) return "sp_harbour";
    if (title.includes("quay") || title.includes("dawn")) return "sp_quay";
    if (title.includes("kit") || title.includes("beach")) return "sp_kit";
    if (title.includes("checklist") || title.includes("trip")) return "sp_prep";
    return "sp_harbour";
  };

  let activeOverlay = null;
  let fullFrameWarm = false;
  let fullPreloadStarted = false;
  let pendingFullSpotId = null;

  function preloadFullFrame() {
    if (fullPreloadStarted) return;
    fullPreloadStarted = true;
    fullFrame.src = "full-app/dist/index.html#/full?id=sp_jordan";
  }

  const transHandlesSvg = document.getElementById("transition-handles");
  const FULL_HANDLE_SIZE = 69.8207;
  const FULL_HANDLE_PTS = [
    [4, 65.8206], [12.7365, 65.5285], [17.1047, 65.3825], [20.8127, 64.736], [43.2522, 60.824],
    [60.824, 43.2522], [64.736, 20.8127], [65.3825, 17.1047], [65.5285, 12.7365], [65.8206, 4]
  ];

  function arcToTenPoints(cx, cy, r, a0, a1) {
    const segs = 3;
    const step = (a1 - a0) / segs;
    const k = (4 / 3) * Math.tan(step / 4);
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const t0 = a0 + i * step;
      const t1 = t0 + step;
      const c0 = Math.cos(t0), s0 = Math.sin(t0);
      const c1 = Math.cos(t1), s1 = Math.sin(t1);
      if (i === 0) pts.push([cx + r * c0, cy + r * s0]);
      pts.push([cx + r * (c0 - k * s0), cy + r * (s0 + k * c0)]);
      pts.push([cx + r * (c1 + k * s1), cy + r * (s1 - k * c1)]);
      pts.push([cx + r * c1, cy + r * s1]);
    }
    return pts;
  }

  function pointsToPath(pts) {
    const xy = p => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
    return `M${xy(pts[0])}C${pts.slice(1).map(xy).join(" ")}`;
  }

  function getHandleEndpoints() {
    const sRect = screen.getBoundingClientRect();
    const W = screen.clientWidth || 402;
    const H = screen.clientHeight || 874;
    const artW = Math.min(W, 440);
    const artL = (W - artW) / 2;
    const u = artW / 440;
    const h440 = H / u;

    const fullTop = FULL_HANDLE_PTS.map(([x, y]) => [artL + (360 + x) * u, (11 + FULL_HANDLE_SIZE - y) * u]);
    const fullBottom = FULL_HANDLE_PTS.map(([x, y]) => [artL + (10 + FULL_HANDLE_SIZE - x) * u, (h440 - 9 - FULL_HANDLE_SIZE + y) * u]);
    const fullStroke = 8 * u;

    const activeNode = flow.cardNodes?.[flow.activeIndex];
    const cardEl = activeNode?.el || flow.querySelector(".scf-card-wrap");
    let cLeft = artL + 28 * u;
    let cTop = 150 * u;
    let cW = 384 * u;
    let cH = 610 * u;
    if (cardEl && sRect.width && sRect.height) {
      const cRect = cardEl.getBoundingClientRect();
      const sx = sRect.width / W;
      const sy = sRect.height / H;
      cLeft = (cRect.left - sRect.left) / sx;
      cTop = (cRect.top - sRect.top) / sy;
      cW = cRect.width / sx;
      cH = cRect.height / sy;
    }
    const sc = cW / 384;
    const R = 56 * sc;
    const d = (flow.handleConfig?.handleOffset ?? 11) * sc;
    const L = (flow.handleConfig?.handleLength ?? 84) * sc;
    const Rt = R + d;
    const halfAngle = Math.min(Math.PI / 3, (L / 2) / Math.max(1, Rt));

    const sumTop = arcToTenPoints(cLeft + cW - R, cTop + R, Rt, -Math.PI / 4 - halfAngle, -Math.PI / 4 + halfAngle);
    const sumBottom = arcToTenPoints(cLeft + R, cTop + cH - R, Rt, (3 * Math.PI) / 4 - halfAngle, (3 * Math.PI) / 4 + halfAngle);
    const sumStroke = (flow.handleConfig?.handleThickness ?? 7) * sc;

    return { W, H, sumTop, sumBottom, sumStroke, fullTop, fullBottom, fullStroke };
  }

  let handleMorphRaf = 0;
  function animateTransitionHandles(direction, durationMs, onDone) {
    cancelAnimationFrame(handleMorphRaf);
    if (!transHandlesSvg) {
      onDone?.();
      return;
    }
    const ep = getHandleEndpoints();
    const toFull = direction === "to-full";
    const fromTop = toFull ? ep.sumTop : ep.fullTop;
    const toTop = toFull ? ep.fullTop : ep.sumTop;
    const fromBot = toFull ? ep.sumBottom : ep.fullBottom;
    const toBot = toFull ? ep.fullBottom : ep.sumBottom;
    const fromW = toFull ? ep.sumStroke : ep.fullStroke;
    const toW = toFull ? ep.fullStroke : ep.sumStroke;

    transHandlesSvg.setAttribute("viewBox", `0 0 ${ep.W} ${ep.H}`);
    transHandlesSvg.innerHTML = `<path id="th-top"></path><path id="th-bot"></path>`;
    const pTop = transHandlesSvg.querySelector("#th-top");
    const pBot = transHandlesSvg.querySelector("#th-bot");
    screen.classList.add("is-handles-morphing");

    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const startAt = performance.now();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const step = now => {
      const raw = reduced ? 1 : Math.min(1, (now - startAt) / durationMs);
      const t = ease(raw);
      const curTop = fromTop.map((pt, i) => [pt[0] + (toTop[i][0] - pt[0]) * t, pt[1] + (toTop[i][1] - pt[1]) * t]);
      const curBot = fromBot.map((pt, i) => [pt[0] + (toBot[i][0] - pt[0]) * t, pt[1] + (toBot[i][1] - pt[1]) * t]);
      const sw = (fromW + (toW - fromW) * t).toFixed(2);
      pTop.setAttribute("d", pointsToPath(curTop));
      pTop.setAttribute("stroke-width", sw);
      pBot.setAttribute("d", pointsToPath(curBot));
      pBot.setAttribute("stroke-width", sw);
      if (raw < 1) {
        handleMorphRaf = requestAnimationFrame(step);
      } else {
        handleMorphRaf = 0;
        onDone?.();
      }
    };
    handleMorphRaf = requestAnimationFrame(step);
  }

  function clearTransitionHandles() {
    cancelAnimationFrame(handleMorphRaf);
    handleMorphRaf = 0;
    if (transHandlesSvg) transHandlesSvg.replaceChildren();
    screen.classList.remove("is-handles-morphing");
  }

  let summaryTransAnims = [];
  function playSummaryFullChoreography(away) {
    for (const a of summaryTransAnims) a.cancel();
    summaryTransAnims = [];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctxEls = [
      document.querySelector(".phone > spotial-context"),
      document.querySelector(".phone > .edge-wrap")
    ].filter(Boolean);
    const activeWrap = flow.cardNodes?.[flow.activeIndex]?.wrap;
    const cardParts = activeWrap
      ? [
          activeWrap.querySelector(".sc-headline-wrap"),
          activeWrap.querySelector(".sc-chips-row"),
          ...activeWrap.querySelectorAll(".sc-media-item"),
          activeWrap.querySelector(".sc-media-plus"),
          ...activeWrap.querySelectorAll(".sc-widget"),
          activeWrap.querySelector(".sc-footer-bar")
        ].filter(Boolean)
      : [];
    const shellBg = activeWrap?.querySelector(".sc-shell");

    if (away) {
      ctxEls.forEach((el, idx) => {
        summaryTransAnims.push(
          el.animate(
            [
              { opacity: 1, filter: "blur(0px)", translate: "0px 0px" },
              { opacity: 0, filter: "blur(14px)", translate: "0px -16px" }
            ],
            { delay: idx * 50, duration: 540, easing: "cubic-bezier(0.35, 0, 0.65, 1)", fill: "forwards" }
          )
        );
      });
      cardParts.forEach((el, idx) => {
        summaryTransAnims.push(
          el.animate(
            [
              { opacity: 1, filter: "blur(0px)" },
              { opacity: 0, filter: "blur(12px)" }
            ],
            { delay: 40 + idx * 32, duration: 480, easing: "cubic-bezier(0.35, 0, 0.65, 1)", fill: "forwards" }
          )
        );
      });
      if (shellBg) {
        summaryTransAnims.push(
          shellBg.animate(
            [
              { opacity: 1, filter: "blur(0px)" },
              { opacity: 0, filter: "blur(18px)" }
            ],
            { delay: 160, duration: 600, easing: "cubic-bezier(0.35, 0, 0.65, 1)", fill: "forwards" }
          )
        );
      }
    } else {
      ctxEls.forEach((el, idx) => {
        summaryTransAnims.push(
          el.animate(
            [
              { opacity: 0, filter: "blur(14px)", translate: "0px -16px" },
              { opacity: 1, filter: "blur(0px)", translate: "0px 0px" }
            ],
            { delay: 420 + idx * 60, duration: 640, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "backwards" }
          )
        );
      });
      if (shellBg) {
        summaryTransAnims.push(
          shellBg.animate(
            [
              { opacity: 0, filter: "blur(18px)" },
              { opacity: 1, filter: "blur(0px)" }
            ],
            { delay: 320, duration: 640, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "backwards" }
          )
        );
      }
      cardParts.forEach((el, idx) => {
        summaryTransAnims.push(
          el.animate(
            [
              { opacity: 0, filter: "blur(12px)" },
              { opacity: 1, filter: "blur(0px)" }
            ],
            { delay: 460 + idx * 34, duration: 560, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "backwards" }
          )
        );
      });
    }
  }

  let fullMorphTimers = [];
  function clearFullMorphTimers() {
    for (const id of fullMorphTimers) window.clearTimeout(id);
    fullMorphTimers = [];
  }

  function revealFullOverlay() {
    if (activeOverlay !== "full") return;
    if (fullOverlay.classList.contains("is-open")) return;
    requestAnimationFrame(() => {
      if (activeOverlay === "full") fullOverlay.classList.add("is-open");
    });
  }

  function openFullOverlay(spotId) {
    if (activeOverlay) return;
    input.blur();
    activeOverlay = "full";
    clearFullMorphTimers();
    if (typeof flow.setPaused === "function") flow.setPaused(true);

    screen.classList.add("is-full-morphing");
    screen.classList.remove("is-full-open");
    if (!input.value) {
      swapPlaceholder(FEED_PLACEHOLDER, FULL_PLACEHOLDER);
    }

    playSummaryFullChoreography(true);
    animateTransitionHandles("to-full", 1200, () => {
      if (activeOverlay !== "full") return;
      if (fullFrameWarm && fullFrame.contentWindow) {
        fullFrame.contentWindow.postMessage({ type: "spotial-handles-landed" }, "*");
      }
      fullMorphTimers.push(
        window.setTimeout(() => {
          if (activeOverlay !== "full") return;
          clearTransitionHandles();
          if (fullFrameWarm) {
            screen.classList.remove("is-full-morphing");
            screen.classList.add("is-full-open");
          }
        }, 40)
      );
    });

    fullMorphTimers.push(
      window.setTimeout(() => {
        if (activeOverlay !== "full") return;
        fullOverlay.hidden = false;
        if (fullFrameWarm && fullFrame.contentWindow) {
          pendingFullSpotId = null;
          fullFrame.contentWindow.postMessage({ type: "spotial-show-full", id: spotId }, "*");
          revealFullOverlay();
        } else {
          pendingFullSpotId = spotId;
          if (!fullPreloadStarted) {
            fullPreloadStarted = true;
            fullFrame.onload = () => {
              if (activeOverlay === "full") revealFullOverlay();
            };
            fullFrame.src = `full-app/dist/index.html#/full?id=${encodeURIComponent(spotId)}`;
          }
        }
      }, 440)
    );

    fullMorphTimers.push(
      window.setTimeout(() => {
        if (activeOverlay === "full") {
          clearTransitionHandles();
          screen.classList.remove("is-full-morphing");
          screen.classList.add("is-full-open");
        }
      }, 1600)
    );
  }

  function openOverlay(kind, src) {
    if (activeOverlay) return;
    input.blur();
    activeOverlay = kind;
    if (typeof flow.setPaused === "function") flow.setPaused(true);
    const overlay = kind === "full" ? fullOverlay : vibeOverlay;
    const frame = kind === "full" ? fullFrame : vibeFrame;
    const minLeadMs = kind === "vibe" ? 140 : 0;
    const openedAt = performance.now();

    playFeedDepthTransition(true, kind);
    overlay.hidden = false;
    frame.onload = () => {
      if (activeOverlay !== kind) return;
      const remain = Math.max(0, minLeadMs - (performance.now() - openedAt));
      window.setTimeout(() => {
        if (activeOverlay === kind) {
          requestAnimationFrame(() => {
            if (activeOverlay === kind) overlay.classList.add("is-open");
          });
        }
      }, remain);
    };
    frame.src = src;
  }

  function closeOverlay(kind) {
    if (activeOverlay !== kind) return;
    const overlay = kind === "full" ? fullOverlay : vibeOverlay;
    const frame = kind === "full" ? fullFrame : vibeFrame;

    if (kind === "full") {
      clearFullMorphTimers();
      flow.setExpanded(true, true);
      screen.classList.remove("is-full-open");
      screen.classList.add("is-full-morphing");
      if (!input.value) {
        swapPlaceholder(FULL_PLACEHOLDER, FEED_PLACEHOLDER);
      }

      animateTransitionHandles("to-summary", 1080, () => {
        clearTransitionHandles();
      });

      fullMorphTimers.push(
        window.setTimeout(() => {
          fullOverlay.classList.remove("is-open");
          playSummaryFullChoreography(false);
        }, 320)
      );

      fullMorphTimers.push(
        window.setTimeout(() => {
          fullOverlay.hidden = true;
          screen.classList.remove("is-full-morphing");
          for (const a of summaryTransAnims) a.cancel();
          summaryTransAnims = [];
          if (fullFrameWarm && frame.contentWindow) {
            frame.contentWindow.postMessage({ type: "spotial-hide-full" }, "*");
          } else {
            frame.src = "about:blank";
          }
          activeOverlay = null;
          if (typeof flow.setPaused === "function") flow.setPaused(false);
        }, 1520)
      );
      return;
    }

    overlay.classList.remove("is-open");
    playFeedDepthTransition(false, kind);
    window.setTimeout(() => {
      overlay.hidden = true;
      frame.src = "about:blank";
      activeOverlay = null;
      if (typeof flow.setPaused === "function") flow.setPaused(false);
    }, 460);
  }

  flow.addEventListener("enter-full", e => {
    const spotId = cardToSpotlightId(e.detail?.card);
    openFullOverlay(spotId);
  });

  window.addEventListener("message", e => {
    const msg = e.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "spotial-full-booted") {
      fullFrameWarm = true;
      if (activeOverlay === "full" && pendingFullSpotId && fullFrame.contentWindow) {
        const id = pendingFullSpotId;
        pendingFullSpotId = null;
        fullFrame.contentWindow.postMessage({ type: "spotial-show-full", id }, "*");
        if (!handleMorphRaf) {
          fullFrame.contentWindow.postMessage({ type: "spotial-handles-landed" }, "*");
          screen.classList.remove("is-full-morphing");
          screen.classList.add("is-full-open");
        }
        revealFullOverlay();
      }
    } else if (msg.type === "spotial-full-ready") {
      revealFullOverlay();
    } else if (msg.type === "spotial-exit-full") {
      closeOverlay("full");
      flow.setExpanded(true, true);
    } else if (msg.type === "spotial-vibe-close") {
      closeOverlay("vibe");
    } else if (msg.type === "spotial-vibe-match") {
      closeOverlay("vibe");
      const targetId = String(msg.cardId || "").toLowerCase();
      const vibeKeyword = {
        gq_01: "pizza",
        gq_02: "bondi",
        gq_03: "harbour",
        gq_04: "harbour",
        gq_05: "jordan",
        gq_06: "harbour",
        gq_07: "bondi",
        gq_08: "bondi"
      }[targetId];
      const idx = flow.cards.findIndex(c => {
        const t = (c.title + " " + c.id).toLowerCase();
        if (vibeKeyword) return t.includes(vibeKeyword);
        if (targetId.includes("bondi")) return t.includes("bondi");
        if (targetId.includes("harbour")) return t.includes("harbour");
        if (targetId.includes("pizza") || targetId.includes("jordan") || targetId.includes("eat")) return t.includes("pizza") || t.includes("jordan");
        return false;
      });
      if (idx >= 0) flow.scrollToCard(idx);
    }
  });

  voice.addEventListener("pointerdown", e => {
    if (voice.hasAttribute("data-send")) e.preventDefault();
  });
  window.addEventListener("feed-keyboard-voice", () => {
    hideResults();
    openOverlay("vibe", "full-app/dist/index.html#/vibe");
  });
  voice.addEventListener("click", () => {
    if (voice.hasAttribute("data-send")) {
      search();
      return;
    }
    hideResults();
    openOverlay("vibe", "full-app/dist/index.html#/vibe");
  });

  const bootCurtain = document.getElementById("boot-curtain");
  if (bootCurtain) {
    Promise.allSettled([document.fonts.ready]).then(() => {
      window.setTimeout(() => {
        requestAnimationFrame(() => {
          bootCurtain.classList.add("is-ready");
          window.setTimeout(() => {
            bootCurtain.remove();
            preloadFullFrame();
          }, 380);
        });
      }, 240);
    });
  } else {
    window.setTimeout(preloadFullFrame, 450);
  }

  // Shift+Esc 또는 Esc 2회 연속 입력으로 에셋 스튜디오(studio.html) 진입
  let lastEscAt = 0;
  window.addEventListener("keydown", e => {
    if (e.key !== "Escape" || activeOverlay) return;
    const now = performance.now();
    if (e.shiftKey || now - lastEscAt < 450) {
      e.preventDefault();
      window.location.href = "studio.html";
      return;
    }
    lastEscAt = now;
  });
})();

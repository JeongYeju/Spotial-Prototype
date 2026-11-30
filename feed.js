(() => {
  const screen = document.querySelector(".phone");
  const deck = document.querySelector("#deck");
  function fitScreen() {
    const width = Math.min(440,screen.clientWidth);
    screen.style.setProperty("--art-scale", width / 440);
    screen.style.setProperty("--art-left", (screen.clientWidth-width)/2 + "px");
    // 모바일(<=540px 또는 터치 기기)에서는 풀스크린 반응형, 데스크톱에서는 iPhone 17 Pro(402x874) 비율 프리뷰
    if (document.documentElement.clientWidth <= 540 || window.matchMedia("(pointer: coarse)").matches) {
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

  // 카드마다 이어지는 Spotlight. 카드의 바탕색과 Full이 같은 것을 가리킨다.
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

  const savedFeed = readSaved("spotial.card-studio.settings.v6");
  const savedUnit = readSaved("spotial.unit-card-studio.v3");
  const savedContext = readSaved("spotial.context-studio.settings.v1");

  // 1. Apply Context Studio fine-tuning if present
  const ctxEl = document.querySelector("spotial-context");
  function applyContext(config) {
    if (!ctxEl || !config) return;
    if (config.spring && typeof ctxEl.setSpring === "function") ctxEl.setSpring(config.spring, 0);
    if (config.tuning && typeof ctxEl.setTuning === "function") ctxEl.setTuning(config.tuning, 0);
    if (config.content && typeof ctxEl.setContent === "function") ctxEl.setContent(config.content, 0);
    if (config.speed > 0) ctxEl.speed = config.speed;
    if (config.mode && typeof ctxEl.setMode === "function") ctxEl.setMode(config.mode);
    if (typeof ctxEl.replay === "function") ctxEl.replay();
  }
  applyContext(savedContext);

  // 2. 카드는 컬러 A · 컬러 B · 컬러 C 딱 3장으로만 구성하고, 4개 슬롯이 빈칸 없이 무한 루프되도록 2회전 순환 배치
  const flow = document.createElement("spotial-card-feed");
  flow.guiMode = "live";
  const baseThree = [
    {
      ...flow.cards[0],
      id: "card-color-a",
      paletteId: "color-a",
      theme: flow.cards[0].theme,
      usesProvidedAssets: false
    },
    {
      ...flow.cards[1],
      id: "card-color-b",
      paletteId: "color-b",
      theme: flow.cards[1].theme,
      usesProvidedAssets: false
    },
    {
      ...flow.cards[2],
      id: "card-color-c",
      paletteId: "color-c",
      theme: flow.cards[2].theme,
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
    if (savedUnit?.customPalettes) {
      for (const p of savedUnit.customPalettes) {
        if (p && p.hex && !unit.palettes.some(x => x.id === p.id)) {
          unit.palettes.push({ ...p, custom: true, group: "커스텀" });
        }
      }
    }
    if (savedUnit?.genTuning) Object.assign(unit.genTuning, savedUnit.genTuning);
    if (savedUnit?.spring) unit.setSpring(savedUnit.spring);
    unit.activePaletteId = card.paletteId || "crimson";
    unit.fieldId = cardToSpotlightId(card);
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
      placeName: card.placeName || "Nonna’s Slice",
      address: card.address || "Crown St, Surry Hills",
      hours: card.hours || "22:00",
      noteLabel: card.noteLabel || "Your note",
      noteQuote: card.noteQuote || "",
      actionLabel: card.actionLabel || "Open in Maps ↗",
      photoLabel: card.photoLabel || "Photo"
    };
    return unit;
  };

  // 3. Apply 3D Card & Handle Studio fine-tuning (card-studio.js와 100% 동일한 키: spacing, slots, handleConfig, spring, options)
  const isLegacyFeedSpring = sp =>
    sp && Math.abs(sp.stiffness - 260) < 1 && Math.abs(sp.damping - 18) < 1 && Math.abs(sp.mass - 1.05) < 0.05;
  const isLegacyUnitSpring = sp =>
    sp && Math.abs(sp.stiffness - 250) < 1 && Math.abs(sp.damping - 17.5) < 1 && Math.abs(sp.mass - 1) < 0.05;

  const applyFeedStudioSettings = cfg => {
    if (!cfg) return;
    if (cfg.spacing) Object.assign(flow.spacing, cfg.spacing);
    if (cfg.presetKey) flow.presetKey = cfg.presetKey;
    if (Array.isArray(cfg.slots) && cfg.slots.length === 4) {
      flow.slots = cfg.slots.map(s => ({ ...s }));
    }
    if (cfg.spring && !isLegacyFeedSpring(cfg.spring) && typeof flow.setSpring === "function") {
      flow.setSpring(cfg.spring);
    }
    if (cfg.handleConfig && typeof flow.setHandleConfig === "function") flow.setHandleConfig(cfg.handleConfig);
    if (cfg.options && typeof flow.setOptions === "function") flow.setOptions(cfg.options);
    if (Number.isInteger(cfg.selectedSlot)) flow.setSelectedSlot(cfg.selectedSlot);
    if (cfg.speed > 0) flow.speed = cfg.speed;
    if (cfg.guiMode && cfg.guiMode !== flow.guiMode) flow.setGuiMode(cfg.guiMode);
    if (typeof flow.invalidateStyleCaches === "function") flow.invalidateStyleCaches();
    if (typeof flow.render === "function") flow.render();
  };

  deck.append(flow);
  flow.setPinchSurface(screen); // Full처럼 화면 어디서나 벌리고 오므린다.
  function applyUnit(config) {
    if (!config) return;
    for (const {unit,card} of flow.cardNodes) {
      if (config.genTuning) {
        const nextGen = { ...config.genTuning };
        if (nextGen.summaryBarHeight === 7) nextGen.summaryBarHeight = 12.6;
        unit.setGenTuning(nextGen);
      }
      if (config.spring && !isLegacyUnitSpring(config.spring)) unit.setSpring(config.spring);
      if (config.speed > 0) unit.speed = config.speed;
      for (const p of config.customPalettes || []) {
        if (!unit.palettes.some(existing => existing.id === p.id)) unit.palettes.push({...p});
      }
      if (config.activePaletteId === card.paletteId || config.customPalettes?.some(p => p.id === config.activePaletteId)) {
        unit.setColorVariation(config.activePaletteId);
        if (config.content) unit.setContent(config.content);
      }
    }
  }
  applyUnit(savedUnit);
  applyFeedStudioSettings(savedFeed);

  window.addEventListener("storage", e => {
    if (e.key === "spotial.card-studio.settings.v6") {
      applyFeedStudioSettings(readSaved(e.key));
    }
    if (e.key === "spotial.unit-card-studio.v3") applyUnit(readSaved(e.key));
    if (e.key === "spotial.context-studio.settings.v1") applyContext(readSaved(e.key));
  });
  deck.addEventListener("keydown", event => {
    if (event.key === "Escape") flow.setExpanded(false);
    else if (["ArrowUp","ArrowDown"].includes(event.key)) {
      flow.scrollBySteps(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.target === deck && event.key === "Enter") flow.setExpanded(!flow.expanded);
    else return;
    event.preventDefault();
  });

  const form = document.querySelector(".ask");
  const input = form.querySelector("input");
  const placeholderEl = form.querySelector(".sf-placeholder");
  const voice = form.querySelector(".voice");
  const results = document.querySelector(".results");
  const matches = results.querySelector(".matches");
  const status = results.querySelector("p");
  const FEED_PLACEHOLDER = "Ask Spotial anything...";
  const FULL_PLACEHOLDER = "Ask or rearrange this grid";

  // Full 스크린(typeMotion.ts + Rise.tsx SwapText)과 100% 동일한 안내 문구 교체 인터랙션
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
      const d = Math.round(startAt + i * 150 * 0.4);
      const dur = Math.round(950 * 0.6);
      wrap.append(addSpan(word, d, dur));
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
      const d = Math.round(startAt + rawDelay * 0.4);
      const dur = Math.round(750 * 0.6);
      tailWrap.append(addSpan(ch, d, dur));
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
    swapCleanupTimer = window.setTimeout(() => {
      outLayer.remove();
    }, outRes.endMs + 40);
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
    const ranked = flow.cards.map((card,index) => {
      const searchable = [card.title, card.placeName, card.address, card.intent, ...card.sources, card.hours, card.noteQuote].join(" ").toLowerCase();
      return {card,index, score:words.filter(word => searchable.includes(word)).length};
    }).filter(item => item.score).sort((a,b) => b.score-a.score);
    for (const {card,index} of ranked) {
      if (seen.has(card.title)) continue;
      seen.add(card.title);
      const button = document.createElement("button");
      button.textContent = card.title.replace(/\n/g," ") + " · " + card.placeName;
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
  input.addEventListener("keydown", event => { if (event.key === "Escape") { hideResults(); input.blur(); } });
  // 4. Spotlight (Full) & VibeTalk (Voice) Overlays — Exact vibeTransition.ts staggered blur-recede choreography!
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
    ".phone .scf-handle-layer",
    ".phone > .floor"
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
    // 바이브토크는 Full과 같은 깊이 전환을 쓴다(full-app의 feedVibe.ts).
    const depth = kind === "vibe" && window.spotialVibeDepth;
    if (depth) {
      if (away) {
        recedingAnims = depth.recede();
      } else {
        depth.emerge(recedingAnims);
        recedingAnims = [];
      }
      return recedingAnims;
    }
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

  let activeOverlay = null;
  let fullFrameWarm = false;
  let fullPreloadStarted = false;
  let pendingFullSpotId = null;

  function preloadFullFrame() {
    if (fullPreloadStarted) return;
    fullPreloadStarted = true;
    fullFrame.src = "full-app/dist/index.html#/full?id=sp_jordan";
  }

  // Summary ⇄ Full 1.6초 공유 배경·순차 블러·핸들 Smart Animate 전환 엔진
  const handles = createFeedHandles(flow, screen, fullFrame);
  let summaryTransAnims = [];
  // split: 카드의 배경은 남겨 두고 글과 그림만 빠르게 비킨다. 배경은 Full이 넘겨받아 타일로 가른다.
  function playSummaryFullChoreography(away, split = false) {
    // split은 들어갈 때에는 갈라짐, 돌아올 때에는 모임이다. 두 경우 모두 카드의 배경은 Full이 그린다.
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
          activeWrap.querySelector(".sc-media-group"),
          ...activeWrap.querySelectorAll(".sc-widget"),
          activeWrap.querySelector(".sc-footer-bar")
        ].filter(Boolean)
      : [];
    const shellBg = activeWrap?.querySelector(".sc-shell");

    if (away) {
      // 1) 맥락칩 & 엣지 글로우가 위로 부드럽게 블러되며 사라짐
      ctxEls.forEach((el, idx) => {
        summaryTransAnims.push(
          el.animate(
            split
              ? [{ opacity: 1, translate: "0px 0px" }, { opacity: 0, translate: "0px -16px" }]
              : [
                  { opacity: 1, filter: "blur(0px)", translate: "0px 0px" },
                  { opacity: 0, filter: "blur(14px)", translate: "0px -16px" }
                ],
            { delay: idx * 50, duration: 540, easing: "cubic-bezier(0.35, 0, 0.65, 1)", fill: "forwards" }
          )
        );
      });
      // 2) Summary 카드 내부 요소들이 순차적으로 블러되며 공유 #000 배경으로 녹아듦
      cardParts.forEach((el, idx) => {
        summaryTransAnims.push(
          el.animate(
            split ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(12px)" }],
            split
              ? { delay: idx * 6, duration: SPLIT_AT_MS - 40, easing: "cubic-bezier(0.35, 0, 0.65, 1)", fill: "forwards" }
              : { delay: 40 + idx * 32, duration: 480, easing: "cubic-bezier(0.35, 0, 0.65, 1)", fill: "forwards" }
          )
        );
      });
      // 뒤의 카드 더미는 Full이 투명해 비치지 않게 걷는다.
      const deckEl = document.getElementById("deck");
      summaryTransAnims.push(
        deckEl.animate([{ opacity: 1 }, { opacity: 0 }], {
          delay: SPLIT_AT_MS + 20, duration: 320, easing: "ease-out", fill: "forwards"
        })
      );
      if (shellBg && !split) {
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
      // 복귀: 공유 #000 배경 위에서 맥락칩 → 카드 바탕 → 내부 요소가 순차 블러 해제되며 복원
      ctxEls.forEach((el, idx) => {
        summaryTransAnims.push(
          el.animate(
            split
              ? [{ opacity: 0, translate: "0px -16px" }, { opacity: 1, translate: "0px 0px" }]
              : [
                  { opacity: 0, filter: "blur(14px)", translate: "0px -16px" },
                  { opacity: 1, filter: "blur(0px)", translate: "0px 0px" }
                ],
            { delay: (split ? 220 : 420) + idx * 60, duration: 640, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "backwards" }
          )
        );
      });
      if (split) return; // 카드 더미와 카드의 글은 타일이 거의 모였을 때 올린다(revealMergedCard).
      summaryTransAnims.push(
        document.getElementById("deck").animate([{ opacity: 0 }, { opacity: 1 }], {
          delay: 120, duration: 420, easing: "ease-out", fill: "backwards"
        })
      );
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

  // --- 카드가 타일로 갈라지는 진입 ---
  const SPLIT_AT_MS = 170; // 카드의 글과 그림이 비킨 뒤, Full이 배경을 넘겨받는 때
  let splitPending = false;
  let takenShell = null;

  // Full이 새 타일을 놓은 바로 그때 부른다. 카드의 배경을 알려 주고 카드를 숨겨, 같은 프레임에서 바꿔 끼운다.
  const activeShell = () => flow.cardNodes?.[flow.activeIndex]?.wrap?.querySelector(".sc-shell");

  // 카드의 자리를 Full의 좌표로 알려 준다. 배경은 Full이 같은 그라디언트로 그린다.
  function snapshotCard(shell) {
    const frame = fullFrame.getBoundingClientRect();
    const factor = frame.width / fullFrame.clientWidth || 1; // 데스크톱 미리보기의 배율
    const rect = shell.getBoundingClientRect();
    const box = {
      left: (rect.left - frame.left) / factor,
      top: (rect.top - frame.top) / factor,
      width: rect.width / factor,
      height: rect.height / factor
    };
    const radius = (parseFloat(getComputedStyle(shell).borderRadius) || 0) * (box.width / shell.offsetWidth);
    return { box, width: shell.offsetWidth, height: shell.offsetHeight, radius };
  }

  window.takeFeedCard = () => {
    if (!splitPending) return null;
    splitPending = false;
    const shell = activeShell();
    if (!shell) return null;
    const card = snapshotCard(shell);
    shell.style.visibility = "hidden";
    takenShell = shell;
    fullOverlay.classList.add("is-split", "is-open");
    landFullHandles();
    return card;
  };

  // Full에서 돌아갈 때: 타일들이 모일 카드의 자리와 배경
  window.peekFeedCard = () => {
    if (activeOverlay !== "full" || merging) return null;
    flow.setExpanded(true, true);
    const shell = activeShell();
    return shell ? snapshotCard(shell) : null;
  };

  // --- Full의 타일들이 카드로 모이는 복귀 ---
  let merging = false;
  let revealedAt = 0; // 모이는 타일 위로 카드를 올리기 시작한 때(0이면 아직)
  let deckHold = null;
  const REVEAL_MS = 160; // 위에 있는 Full의 조각이 걷히며 카드가 드러나는 시간

  function closeFullByMerge() {
    if (activeOverlay !== "full" || merging) return;
    merging = true;
    revealedAt = 0;
    clearFullMorphTimers();
    screen.classList.add("is-merging");
    flow.setExpanded(true, true);
    screen.classList.remove("is-full-open");
    screen.classList.add("is-full-morphing");
    if (!input.value) swapPlaceholder(FULL_PLACEHOLDER, FEED_PLACEHOLDER);
    // 갈라져 들어갈 때 숨긴 카드 바탕을 되돌린다.
    if (takenShell) takenShell.style.visibility = "";
    takenShell = null;
    playSummaryFullChoreography(false, true);
    // 카드의 배경은 위에 있는 Full의 조각들이 만든다. 조각이 거의 모일 때까지 카드 더미는 안 보이게 둔다.
    // 0이 아니라 0.001인 것은, 아이폰이 완전히 투명한 층을 그려 두지 않아 드러나는 순간 비어 보이지 않게 하려는 것이다.
    deckHold = deck.animate([{ opacity: 0.001 }, { opacity: 0.001 }], { duration: 1, fill: "forwards" });
    summaryTransAnims.push(deckHold);
    // Full이 알려 주지 못해도 카드가 돌아오게 한다.
    fullMorphTimers.push(window.setTimeout(finishMerge, 1200));
  }

  // 타일이 거의 모였을 때: 아래에 카드를 놓고 위의 Full을 걷으며, 카드의 글과 알약이 바로 떠오른다.
  // 겹치는 순서(z-index)는 바꾸지 않는다. 아래의 카드를 빠르게 채우고 위의 Full은 늦게 걷어야, 틈이 갑자기 메워지지도 어두워지지도 않는다.
  function revealMergedCard() {
    if (!merging || revealedAt) return;
    revealedAt = performance.now();
    deckHold?.cancel();
    riseCardParts();
    summaryTransAnims.push(
      deck.animate([{ opacity: 0.001 }, { opacity: 1 }], { duration: 100, easing: "ease-out", fill: "forwards" }),
      fullOverlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: REVEAL_MS, easing: "ease-in", fill: "forwards" })
    );
  }

  // 타일이 다 모인 뒤: 카드가 다 올라와 있으면 Full을 걷고 마무리한다.
  function finishMerge() {
    if (!merging) return;
    revealMergedCard();
    merging = false;
    clearFullMorphTimers();
    const wait = Math.max(0, revealedAt + REVEAL_MS + 40 - performance.now());
    fullMorphTimers.push(
      window.setTimeout(() => {
        restoreTakenCard();
        fullOverlay.classList.add("is-split"); // 전환 없이 바로 걷는다.
        fullOverlay.classList.remove("is-open");
      }, wait),
      window.setTimeout(() => {
        fullOverlay.hidden = true;
        fullOverlay.classList.remove("is-split");
        screen.classList.remove("is-full-morphing", "is-merging");
        for (const a of summaryTransAnims) a.cancel();
        summaryTransAnims = [];
        clearCardBones();
        flow.cardNodes?.[flow.activeIndex]?.wrap
          ?.querySelectorAll(".sc-headline-wrap, .sc-chips-row, .sc-media-group")
          .forEach(repaint);
        fullFrame.contentWindow?.postMessage({ type: "spotial-hide-full" }, location.origin);
        activeOverlay = null;
        if (typeof flow.setPaused === "function") flow.setPaused(false);
      }, wait + 900)
    );
  }

  // --- 모인 카드 위로: 알약은 흐린 수면 아래에서 "툭, 툭투두두둑" 떠오르고, 분류칩은 먼저, 글은 뼈대 자리에 뒤따른다 ---
  const RISE = {
    beat: [0, 130, 192, 230, 260, 284, 306], // 알약과 단추가 떠오르는 때. 첫 박 뒤에 쉬고, 이어서 몰아친다.
    jitter: 14,
    chip: [20, 170], // 분류칩
    media: [60, 170], // 겹쳐 쌓인 이미지 묶음
    title: [330, 390], // 제목이 뼈대를 걷고 나타나는 때
    text: 250, // 알약이 떠오르기 시작한 뒤, 그 안의 글이 나타나는 때
    swap: 200, // 뼈대가 글로 바뀌는 시간
    ease: "cubic-bezier(0.2, 0.7, 0.2, 1)"
  };
  const between = ([min, max]) => min + Math.random() * (max - min);

  // 글 자리의 뼈대(full-app의 bones.ts와 같은 모양). host 안에 붙여 함께 움직이게 하고,
  // delay가 되면 뼈대는 걷히고 글이 나타난다.
  let cardBones = [];
  function boneSwap(el, host, delay, small) {
    const box = host.getBoundingClientRect();
    if (!box.width) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = [];
    for (const r of range.getClientRects()) {
      if (!r.width || !r.height) continue;
      const middle = r.top + r.height / 2;
      const line = lines.find(it => middle > it.top && middle < it.bottom);
      if (!line) lines.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
      else {
        line.left = Math.min(line.left, r.left);
        line.right = Math.max(line.right, r.right);
        line.top = Math.min(line.top, r.top);
        line.bottom = Math.max(line.bottom, r.bottom);
      }
    }
    const scale = box.width / host.offsetWidth || 1; // 좁은 폰에서 카드가 줄어든 배율
    const size = (parseFloat(getComputedStyle(el).fontSize) || 16) * scale;
    const pitch = lines.length > 1 ? lines[1].top - lines[0].top : Infinity;
    const tall = Math.min(size * 1.02, pitch - 2); // 글자를 살짝 덮는 높이
    const layer = document.createElement("div");
    layer.className = "sc-bones";
    const share = (value, whole) => `${(value / whole) * 100}%`;
    for (const line of lines) {
      const bone = document.createElement("i");
      if (small) bone.dataset.small = "";
      bone.style.left = share(line.left - box.left, box.width);
      bone.style.top = share((line.top + line.bottom - tall) / 2 - box.top, box.height);
      bone.style.width = share(line.right - line.left, box.width);
      bone.style.height = share(tall, box.height);
      layer.append(bone);
    }
    host.append(layer);
    cardBones.push(layer);
    summaryTransAnims.push(
      layer.animate([{ opacity: 1 }, { opacity: 0 }], { delay, duration: RISE.swap, fill: "both" }),
      el.animate([{ color: "transparent", textShadow: "0 0 0 transparent" }, {}], { delay, duration: RISE.swap, fill: "backwards" })
    );
  }

  // 흐림과 투명에서 올라온 층이 화면에 다시 그려지지 않는 일이 있어, 한 프레임 건드려 그리게 한다.
  function repaint(el) {
    el.style.translate = "0.01px 0px";
    requestAnimationFrame(() => requestAnimationFrame(() => (el.style.translate = "")));
  }

  // 투명하고 조금 아래에서 올라온다. 흐림을 쓰지 않는 것(칩, 이미지 묶음).
  function riseSoft(el, delay, from) {
    const rise = el.animate([from, {}], { delay, duration: 360, easing: RISE.ease, fill: "backwards" });
    rise.addEventListener("finish", () => repaint(el));
    summaryTransAnims.push(rise);
  }

  function clearCardBones() {
    for (const layer of cardBones) layer.remove();
    cardBones = [];
  }

  function riseCardParts() {
    const wrap = flow.cardNodes?.[flow.activeIndex]?.wrap;
    if (!wrap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    clearCardBones();
    const unit = wrap.querySelector("spotial-card");
    const shell = wrap.querySelector(".sc-shell");

    // 글의 자리는 아무것도 움직이기 전에 잰다.
    const title = wrap.querySelector(".sc-headline-summary");
    if (title) boneSwap(title, shell, between(RISE.title), false);

    // 알약과 단추의 박자를 섞어 나눠 준다.
    const parts = unit?.surfaceParts?.() || [];
    // 앞의 박은 큰 알약이 맡고, 작은 단추(↙, 다시 만들기)는 몰아치는 끝에 얹는다.
    const shuffled = list => list.sort(() => Math.random() - 0.5);
    const all = parts.map((_, i) => i);
    const pill = i => parts[i].classList.contains("sc-widget");
    const order = [...shuffled(all.filter(pill)), ...shuffled(all.filter(i => !pill(i)))];
    const beats = [];
    order.forEach((part, k) => {
      const beat = RISE.beat[Math.min(k, RISE.beat.length - 1)];
      beats[part] = beat + (beat ? between([-RISE.jitter, RISE.jitter]) : 0);
    });
    parts.forEach((part, i) => {
      for (const text of part.querySelectorAll(".sc-w-title, .sc-w-meta, .sc-w-quote")) {
        boneSwap(text, part, beats[i] + RISE.text, text.matches(".sc-w-meta"));
      }
    });

    for (const chip of wrap.querySelectorAll(".sc-chips-row .sc-chip")) {
      if (chip.style.display !== "none") riseSoft(chip, between(RISE.chip), { opacity: 0, translate: "0px 10px", scale: "0.88" });
    }
    // 겹쳐 쌓인 이미지들은 한 덩어리(sc-media-group)로 떠오른다. 따로 떠오르면 서로 비쳐 보인다.
    const media = wrap.querySelector(".sc-media-group");
    if (media) riseSoft(media, between(RISE.media), { opacity: 0, translate: "0px 12px" });

    unit?.resurface?.(beats);
  }

  function restoreTakenCard() {
    splitPending = false;
    if (takenShell) takenShell.style.visibility = "";
    takenShell = null;
    fullOverlay.classList.remove("is-split");
  }

  let fullMorphTimers = [];
  function clearFullMorphTimers() {
    for (const id of fullMorphTimers) window.clearTimeout(id);
    fullMorphTimers = [];
  }

  async function landFullHandles() {
    if (!handles.atFull() || !fullOverlay.classList.contains("is-open")) return;
    await Promise.allSettled(fullOverlay.getAnimations().map(animation => animation.finished));
    if (activeOverlay !== "full" || !handles.atFull()) return;
    fullFrame.contentWindow?.postMessage({ type: "spotial-handles-landed" }, location.origin);
    // 하단 입력창은 Full의 것이 나타난 뒤에 넘긴다. 핸들이 먼저 도착해도 입력창이 비지 않는다.
    fullMorphTimers.push(
      window.setTimeout(() => {
        if (activeOverlay !== "full" || !fullFrameWarm) return;
        screen.classList.remove("is-full-morphing");
        screen.classList.add("is-full-open");
      }, 40)
    );
  }

  function revealFullOverlay() {
    if (activeOverlay !== "full") return;
    if (fullOverlay.classList.contains("is-open")) return;
    requestAnimationFrame(() => {
      if (activeOverlay === "full") {
        fullOverlay.classList.add("is-open");
        landFullHandles();
      }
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

    // 펼친 카드에서 들어가고 Full이 준비되어 있으면, 카드가 타일로 갈라진다.
    const split = fullFrameWarm && Boolean(fullFrame.contentWindow) && flow.expandProgress > 0.9 &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // 1) 공유 #000 배경 위에서 맥락전달 + Summary 내부 요소가 순차 블러되며 퇴장
    playSummaryFullChoreography(true, split);

    // 2) 핸들 Smart Animate (Summary 카드 TR/BL → Full 스크린 모서리 TR/BL). Source View와 같은 시간·곡선
    handles.move(true, SOURCE_HANDLE.ms, () => {
      if (activeOverlay !== "full") return;
      if (fullFrameWarm && fullFrame.contentWindow) {
        landFullHandles();
      }
    }, SOURCE_HANDLE.ease);

    // 3) 440ms 시점에 투명 배경 Full 스크린 진입 → Hero·타일이 순차 블러 리빌 (전체 ~1.6초)
    fullMorphTimers.push(
      window.setTimeout(() => {
        if (activeOverlay !== "full") return;
        fullOverlay.hidden = false;
        if (fullFrameWarm && fullFrame.contentWindow) {
          pendingFullSpotId = null;
          splitPending = split;
          fullFrame.contentWindow.postMessage({ type: "spotial-show-full", id: spotId, split }, "*");
          if (split) {
            // 넘겨받지 못하면 전처럼 나타난다.
            fullMorphTimers.push(
              window.setTimeout(() => {
                if (!splitPending) return;
                splitPending = false;
                revealFullOverlay();
              }, 240)
            );
          } else {
            revealFullOverlay();
          }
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
      }, split ? SPLIT_AT_MS : 440)
    );

    // 4) 콜드 스타트 안전망: 1600ms 시점까지 하단 바 제어권이 넘어가지 않았으면 강제 정리
    fullMorphTimers.push(
      window.setTimeout(() => {
        if (activeOverlay === "full") {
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
    // 바이브토크의 창은 투명하게 시작하므로 읽히는 대로 바로 둔다. 어두워지는 것은 창 안의 모션이 한다.
    const minLeadMs = 0;
    const openedAt = performance.now();

    playFeedDepthTransition(true, kind);
    overlay.hidden = false;
    // 미리 읽어 둔 바이브토크는 새로 읽지 않고 바로 시작한다.
    if (kind === "vibe" && vibeWarm && frame.contentWindow) {
      overlay.classList.add("is-open");
      frame.contentWindow.postMessage({ type: "spotial-vibe-show" }, location.origin);
      return;
    }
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

      // 1) 핸들 Smart Animate 역전환 (Full 모서리 → Summary 카드 모서리). Source View에서 돌아올 때와 같다.
      handles.move(false, SOURCE_HANDLE.ms, undefined, SOURCE_HANDLE.ease);

      // 2) Full 콘텐츠가 순차 블러 퇴장하는 동안 340ms부터 Summary·맥락칩이 순차 블러 복귀
      fullMorphTimers.push(
        window.setTimeout(() => {
          restoreTakenCard();
          fullOverlay.classList.remove("is-open");
          playSummaryFullChoreography(false);
        }, 320)
      );

      // 3) 1520ms 시점에 완전 정착 및 백그라운드 Warm 유지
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

    // 바이브토크: 창을 먼저 닫고 Feed의 모듈을 불러온다. 창이 덮고 있는 동안의 모션은 아이폰이 그리지 않아,
    // 다 걷힌 뒤 한 번에 켜진 것처럼 보였다.
    overlay.classList.remove("is-open");
    overlay.hidden = true;
    overlay.style.pointerEvents = "";
    if (vibeWarm && frame.contentWindow) {
      frame.contentWindow.postMessage({ type: "spotial-vibe-hide" }, location.origin);
    } else {
      frame.src = "about:blank";
      window.setTimeout(warmVibe, 600);
    }
    activeOverlay = null;
    if (typeof flow.setPaused === "function") flow.setPaused(false);
    playFeedDepthTransition(false, kind);
  }

  // 바이브토크의 창을 미리 읽어 둔다.
  let vibeWarm = false;
  function warmVibe() {
    if (vibeWarm || activeOverlay === "vibe") return;
    vibeFrame.onload = null;
    vibeFrame.src = "full-app/dist/index.html#/vibe?standby";
  }
  window.setTimeout(warmVibe, 1600);

  flow.addEventListener("enter-full", e => {
    e.preventDefault(); // 카드의 화살표는 Full이 열리지 않는 곳(카드 스튜디오)에서만 접는다.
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
        if (handles.atFull()) {
          landFullHandles();
        }
        revealFullOverlay();
      }
    } else if (msg.type === "spotial-full-ready") {
      revealFullOverlay();
    } else if (msg.type === "spotial-exit-full") {
      if (msg.merge) closeFullByMerge();
      else {
        closeOverlay("full");
        flow.setExpanded(true, true);
      }
    } else if (msg.type === "spotial-merge-near") {
      revealMergedCard();
    } else if (msg.type === "spotial-merged") {
      finishMerge();
    } else if (msg.type === "spotial-vibe-ready") {
      if (e.source === vibeFrame.contentWindow) vibeWarm = true;
    } else if (msg.type === "spotial-vibe-closing") {
      vibeOverlay.style.pointerEvents = "none";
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
  voice.addEventListener("click", () => {
    if (voice.hasAttribute("data-send")) {
      search();
      return;
    }
    hideResults();
    // 미리 읽기가 끝나기 전에 누르면 새로 읽는다. 주소의 ?open이 없으면 # 뒤만 바뀌어 다시 읽지 않는다.
    openOverlay("vibe", "full-app/dist/index.html?open#/vibe");
  });

  // 초기 폰트·에셋 레이아웃이 완전히 준비될 때까지 짧게 암전 후 부드럽게 회복 + Full 백그라운드 프리로드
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

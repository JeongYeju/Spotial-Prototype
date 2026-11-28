(() => {
  const screen = document.querySelector(".phone");
  const deck = document.querySelector("#deck");
  function fitScreen() {
    const scale = Math.min(1, document.documentElement.clientWidth / 440, window.innerHeight / 956);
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

  const savedFeed = readSaved("spotial.card-studio.settings.v3");
  const savedUnit = readSaved("spotial.unit-card-studio.v3");
  const savedContext = readSaved("spotial.context-studio.settings.v1");

  // 1. Apply Context Studio fine-tuning if present
  const ctxEl = document.querySelector("spotial-context");
  if (ctxEl && savedContext) {
    if (savedContext.spring && typeof ctxEl.setSpring === "function") ctxEl.setSpring(savedContext.spring);
    if (savedContext.tuning && typeof ctxEl.setTuning === "function") ctxEl.setTuning(savedContext.tuning);
  }

  // 2. Build Card Feed using Card Asset's BUILTIN_PALETTES (+ custom palettes from Unit Card Studio)
  const flow = document.createElement("spotial-card-feed");
  const CardClass = customElements.get("spotial-card");
  const presetPalettes = [
    ...(CardClass?.BUILTIN_PALETTES || []),
    ...((savedUnit?.customPalettes || []).filter(p => p && p.hex))
  ];

  flow.cards = flow.cards.map((card, index) => {
    const pal = presetPalettes[index % Math.max(1, presetPalettes.length)];
    return {
      ...card,
      usesProvidedAssets: false,
      paletteId: pal ? pal.id : "crimson",
      theme: pal ? pal.hex : card.theme
    };
  });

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

  // 3. Apply 3D Card & Handle Studio fine-tuning (handleOffset, handleLength, spring, 3D tuning, etc.)
  const applyFeedStudioSettings = cfg => {
    if (!cfg) return;
    if (cfg.tuning && typeof flow.setTuning === "function") flow.setTuning(cfg.tuning);
    if (cfg.spring && typeof flow.setSpring === "function") flow.setSpring(cfg.spring);
    if (cfg.handleConfig && typeof flow.setHandleConfig === "function") flow.setHandleConfig(cfg.handleConfig);
    if (cfg.options && typeof flow.setOptions === "function") {
      flow.setOptions({ ...cfg.options, bottomGlow: false });
    }
  };

  flow.options.bottomGlow = false;
  deck.append(flow);
  applyFeedStudioSettings(savedFeed);

  window.addEventListener("storage", e => {
    if (e.key === "spotial.card-studio.settings.v3") {
      applyFeedStudioSettings(readSaved(e.key));
    }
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
  const submit = form.querySelector("[type=submit]");
  const voice = form.querySelector(".voice");
  const results = document.querySelector(".results");
  const matches = results.querySelector(".matches");
  const status = results.querySelector("p");
  function hideResults() { results.hidden = true; }
  function syncInput() {
    voice.hidden = Boolean(input.value.trim());
    submit.hidden = !voice.hidden;
  }
  function search() {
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
  input.addEventListener("keydown", event => { if (event.key === "Escape") hideResults(); });
  // 4. Spotlight (Full) & VibeTalk (Voice) Overlays with unified soft blur transition
  const fullOverlay = document.getElementById("full-overlay");
  const fullFrame = document.getElementById("full-frame");
  const vibeOverlay = document.getElementById("vibe-overlay");
  const vibeFrame = document.getElementById("vibe-frame");

  const cardToSpotlightId = card => {
    const title = (card?.title || "").toLowerCase();
    if (title.includes("bondi")) return "sp_bondi";
    if (title.includes("harbour") || title.includes("sunset")) return "sp_harbour";
    if (title.includes("pizza")) return "sp_pizza";
    return "sp_harbour";
  };

  let activeOverlay = null;

  function openOverlay(kind, src) {
    if (activeOverlay) return;
    activeOverlay = kind;
    const overlay = kind === "full" ? fullOverlay : vibeOverlay;
    const frame = kind === "full" ? fullFrame : vibeFrame;
    frame.src = src;
    overlay.hidden = false;
    requestAnimationFrame(() => {
      screen.classList.add("is-overlay-open");
      overlay.classList.add("is-open");
    });
  }

  function closeOverlay(kind) {
    if (activeOverlay !== kind) return;
    const overlay = kind === "full" ? fullOverlay : vibeOverlay;
    const frame = kind === "full" ? fullFrame : vibeFrame;
    overlay.classList.remove("is-open");
    screen.classList.remove("is-overlay-open");
    window.setTimeout(() => {
      overlay.hidden = true;
      frame.src = "about:blank";
      activeOverlay = null;
    }, 360);
  }

  flow.addEventListener("enter-full", e => {
    const spotId = cardToSpotlightId(e.detail?.card);
    openOverlay("full", `full-app/dist/index.html#/full?id=${encodeURIComponent(spotId)}`);
  });

  window.addEventListener("message", e => {
    const msg = e.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "spotial-exit-full") {
      closeOverlay("full");
      flow.setExpanded(true, true);
    } else if (msg.type === "spotial-vibe-close") {
      closeOverlay("vibe");
    } else if (msg.type === "spotial-vibe-match") {
      closeOverlay("vibe");
      const targetId = String(msg.cardId || "").toLowerCase();
      const idx = flow.cards.findIndex(c => {
        const t = (c.title + " " + c.id).toLowerCase();
        if (targetId.includes("bondi")) return t.includes("bondi");
        if (targetId.includes("harbour")) return t.includes("harbour");
        if (targetId.includes("pizza")) return t.includes("pizza");
        return false;
      });
      if (idx >= 0) flow.scrollToCard(idx);
    }
  });

  voice.addEventListener("click", () => {
    hideResults();
    openOverlay("vibe", "full-app/dist/index.html#/vibe");
  });
})();

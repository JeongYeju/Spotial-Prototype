(() => {
  const feed = document.querySelector("spotial-card-feed");
  if (!feed) return;

  const byId = id => document.getElementById(id);
  const storageKey = "spotial.card-studio.settings.v6";

  const stateBadge = byId("state-badge");
  const presetBadge = byId("preset-badge");
  const expandScrub = byId("expand-scrub");
  const expandPct = byId("expand-pct");
  const pinchToggle = byId("pinch-toggle");
  const speedSelect = byId("speed");
  const saveStatus = byId("save-status");
  const cardPillsEl = byId("card-pills");
  const titleInput = byId("card-title");
  const intentInput = byId("card-intent");
  const themeInput = byId("card-theme");
  const editingSlotTitle = byId("editing-slot-title");
  const editingSlotYCut = byId("editing-slot-ycut");
  const overviewBody = byId("slot-overview-body");

  const slotKeyInputs = [...document.querySelectorAll("[data-slot-key]")];
  const slotKeySliders = [...document.querySelectorAll("[data-slot-slider]")];
  const spacingInputs = [...document.querySelectorAll("[data-spacing]")];
  const spacingSliders = [...document.querySelectorAll("[data-spacing-slider]")];
  const handleInputs = [...document.querySelectorAll("[data-handle]")];
  const handleSliders = [...document.querySelectorAll("[data-handle-slider]")];
  const optionChecks = [...document.querySelectorAll("[data-option]")];
  const springFields = [...document.querySelectorAll("[data-spring]")];
  const presetBtns = [...document.querySelectorAll(".preset-btn")];
  const slotTabs = [...document.querySelectorAll(".slot-tab")];
  const clockwiseCheck = byId("hd-clockwise");

  let lastSyncedCardIndex = -1;

  function saveSettings() {
    const payload = {
      presetKey: feed.presetKey,
      spacing: feed.spacing,
      slots: feed.slots,
      selectedSlot: feed.selectedSlot,
      options: feed.options,
      handleConfig: feed.handleConfig,
      spring: feed.spring,
      guiMode: feed.guiMode,
      speed: feed.speed
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(payload));
      saveStatus.textContent = "자동 저장됨";
    } catch {
      saveStatus.textContent = "저장 불가";
    }
  }

  function restoreSettings() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey));
    } catch {
      saveStatus.textContent = "자동 저장";
      return;
    }
    if (!saved || typeof saved !== "object") {
      saveStatus.textContent = "자동 저장";
      return;
    }
    if (saved.spacing) Object.assign(feed.spacing, saved.spacing);
    if (Array.isArray(saved.slots) && saved.slots.length === 4) {
      feed.slots = saved.slots.map(s => ({ ...s }));
    }
    if (typeof saved.presetKey === "string") feed.presetKey = saved.presetKey;
    if (Number.isInteger(saved.selectedSlot)) feed.selectedSlot = saved.selectedSlot;
    if (saved.options) feed.setOptions(saved.options);
    if (saved.handleConfig) feed.setHandleConfig(saved.handleConfig);
    if (saved.spring) feed.setSpring(saved.spring);
    if (saved.guiMode) feed.setGuiMode(saved.guiMode);
    if (Number.isFinite(saved.speed)) {
      const opt = [...speedSelect.options].find(o => Number(o.value) === saved.speed);
      if (opt) {
        feed.speed = saved.speed;
        speedSelect.value = opt.value;
      }
    }
    feed.invalidateStyleCaches();
    feed.render();
    saveStatus.textContent = "저장된 설정 불러옴";
  }

  function buildCardPills() {
    cardPillsEl.replaceChildren();
    feed.cards.forEach((card, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card-pill";
      btn.dataset.index = String(i);
      btn.innerHTML = `<i class="swatch" style="background:${card.theme}"></i><span>${i + 1}. ${card.title.replace(/\n/g, " ")}</span>`;
      btn.addEventListener("click", () => feed.scrollToCard(i));
      cardPillsEl.append(btn);
    });
  }

  function syncInspector() {
    const Ctor = feed.constructor;
    const curSlot = feed.slots[feed.selectedSlot];

    // Preset buttons & badge
    presetBadge.textContent =
      feed.presetKey === "custom" ? "커스텀" : (Ctor.presets[feed.presetKey]?.name || "Spotial 기본값");
    presetBtns.forEach(btn => {
      btn.setAttribute("aria-pressed", String(btn.dataset.preset === feed.presetKey));
    });

    // Slot tabs & mini stats
    slotTabs.forEach(btn => {
      const idx = Number(btn.dataset.slot);
      const s = feed.slots[idx];
      btn.setAttribute("aria-pressed", String(idx === feed.selectedSlot));
      const stat = byId("tab-stat-" + idx);
      if (stat) stat.textContent = `${s.angle}°·${s.maxBlur}px`;
    });

    // Editing slot title & yCut readout
    editingSlotTitle.textContent = `${Ctor.SLOT_LABELS[feed.selectedSlot]} 속성`;
    if (feed.selectedSlot === 0) {
      editingSlotYCut.textContent = `풀 카드 (${Ctor.CARD_H_FEED}px)`;
    } else {
      const pitch = feed.selectedSlot === 1 ? feed.spacing.pitch23 : feed.spacing.pitch34;
      const yCut = Ctor.computeYCut(curSlot.angle, pitch - feed.spacing.clipGap, feed.spacing.perspective);
      editingSlotYCut.textContent = feed.options.autoClip
        ? `yCut: ${Math.round(yCut)}px (가용 ${Math.max(24, pitch - feed.spacing.clipGap)}px)`
        : "클리핑 OFF";
    }

    // Selected slot sliders & number inputs
    for (const inp of slotKeyInputs) inp.value = curSlot[inp.dataset.slotKey];
    for (const sl of slotKeySliders) sl.value = curSlot[sl.dataset.slotSlider];

    // 4-row overview table
    overviewBody.innerHTML = feed.slots
      .map((s, idx) => {
        const active = idx === feed.selectedSlot;
        return `<tr data-row-slot="${idx}" data-active="${active}">
          <td>${Ctor.SLOT_SHORT[idx]}</td>
          <td>${s.angle}°</td>
          <td>${s.maxBlur}px</td>
          <td>${s.dimAmount}%</td>
          <td>${s.saturation}%</td>
        </tr>`;
      })
      .join("");

    overviewBody.querySelectorAll("tr").forEach(tr => {
      tr.addEventListener("click", () => {
        feed.setSelectedSlot(Number(tr.dataset.rowSlot));
        syncInspector();
        saveSettings();
      });
    });

    // Spacing inputs
    for (const inp of spacingInputs) inp.value = feed.spacing[inp.dataset.spacing];
    for (const sl of spacingSliders) sl.value = feed.spacing[sl.dataset.spacingSlider];

    // Handle inputs
    for (const inp of handleInputs) inp.value = feed.handleConfig[inp.dataset.handle];
    for (const sl of handleSliders) sl.value = feed.handleConfig[sl.dataset.handleSlider];
    clockwiseCheck.checked = Boolean(feed.handleConfig.clockwiseFlow);

    // Option toggles
    for (const chk of optionChecks) chk.checked = Boolean(feed.options[chk.dataset.option]);

    // Spring fields
    for (const f of springFields) f.value = feed.spring[f.dataset.spring];
  }

  function syncCardEditor(force = false) {
    const idx = feed.activeIndex;
    if (!force && idx === lastSyncedCardIndex) return;
    lastSyncedCardIndex = idx;
    const card = feed.cards[idx];
    if (!card) return;
    titleInput.value = card.title;
    intentInput.value = card.intent;
    themeInput.value = card.theme;
    for (const pill of cardPillsEl.querySelectorAll(".card-pill")) {
      pill.setAttribute("aria-pressed", String(Number(pill.dataset.index) === idx));
    }
  }

  function syncFrame() {
    const idx = feed.activeIndex;
    const pct = Math.round(feed.expandProgress * 100);
    const isSummary = feed.expandProgress >= 0.5;

    stateBadge.textContent = isSummary
      ? `Summary · ${idx + 1} / ${feed.cards.length}`
      : `Feed · ${idx + 1} / ${feed.cards.length}`;
    stateBadge.dataset.expanded = String(isSummary);

    byId("mode-feed").setAttribute("aria-pressed", String(!isSummary));
    byId("mode-summary").setAttribute("aria-pressed", String(isSummary));

    byId("gui-png").setAttribute("aria-pressed", String(feed.guiMode === "png"));
    byId("gui-svg").setAttribute("aria-pressed", String(feed.guiMode === "svg"));
    byId("gui-live").setAttribute("aria-pressed", String(feed.guiMode === "live"));

    expandScrub.value = String((feed.expandProgress * 100).toFixed(1));
    expandPct.value = pct + "%";
    pinchToggle.textContent = isSummary ? "핀치아웃 (접기)" : "핀치줌 (펼치기)";

    syncCardEditor(false);
  }

  // Transport controls
  byId("replay-intro").addEventListener("click", () => feed.replayHandleIntro());
  byId("prev-card").addEventListener("click", () => feed.scrollBySteps(-1));
  byId("next-card").addEventListener("click", () => feed.scrollBySteps(1));
  expandScrub.addEventListener("input", () => feed.seekExpand(expandScrub.valueAsNumber / 100));
  pinchToggle.addEventListener("click", () => feed.setExpanded(!feed.expanded));
  speedSelect.addEventListener("change", () => {
    feed.speed = Number(speedSelect.value);
    saveSettings();
  });

  // Card mode & GUI source buttons
  byId("mode-feed").addEventListener("click", () => feed.setExpanded(false));
  byId("mode-summary").addEventListener("click", () => feed.setExpanded(true));
  byId("gui-png").addEventListener("click", () => {
    feed.setGuiMode("png");
    saveSettings();
  });
  byId("gui-svg").addEventListener("click", () => {
    feed.setGuiMode("svg");
    saveSettings();
  });
  byId("gui-live").addEventListener("click", () => {
    feed.setGuiMode("live");
    saveSettings();
  });

  // Presets
  presetBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      feed.setPreset(btn.dataset.preset);
      syncInspector();
      saveSettings();
    });
  });

  // Slot tabs
  slotTabs.forEach(btn => {
    btn.addEventListener("click", () => {
      feed.setSelectedSlot(Number(btn.dataset.slot));
      syncInspector();
      saveSettings();
    });
  });

  // Slot property inputs & sliders
  for (const inp of slotKeyInputs) {
    inp.addEventListener("input", () => {
      if (inp.value === "" || !inp.validity.valid) return;
      feed.setSlotProps(feed.selectedSlot, { [inp.dataset.slotKey]: inp.valueAsNumber });
      syncInspector();
      saveSettings();
    });
  }
  for (const sl of slotKeySliders) {
    sl.addEventListener("input", () => {
      feed.setSlotProps(feed.selectedSlot, { [sl.dataset.slotSlider]: sl.valueAsNumber });
      syncInspector();
      saveSettings();
    });
  }

  byId("auto-ramp").addEventListener("click", () => {
    feed.autoRampSlots();
    syncInspector();
    saveSettings();
    saveStatus.textContent = "2·3·4번 점진 배분됨";
  });

  byId("unify-queue").addEventListener("click", () => {
    feed.unifyQueueSlots();
    syncInspector();
    saveSettings();
    saveStatus.textContent = "2·3·4번 값 통일됨";
  });

  // Spacing inputs & sliders
  for (const inp of spacingInputs) {
    inp.addEventListener("input", () => {
      if (inp.value === "" || !inp.validity.valid) return;
      feed.setSpacing({ [inp.dataset.spacing]: inp.valueAsNumber });
      syncInspector();
      saveSettings();
    });
  }
  for (const sl of spacingSliders) {
    sl.addEventListener("input", () => {
      feed.setSpacing({ [sl.dataset.spacingSlider]: sl.valueAsNumber });
      syncInspector();
      saveSettings();
    });
  }

  // Handle inputs & sliders
  for (const inp of handleInputs) {
    inp.addEventListener("input", () => {
      if (inp.value === "" || !inp.validity.valid) return;
      feed.setHandleConfig({ [inp.dataset.handle]: inp.valueAsNumber });
      syncInspector();
      saveSettings();
    });
  }
  for (const sl of handleSliders) {
    sl.addEventListener("input", () => {
      feed.setHandleConfig({ [sl.dataset.handleSlider]: sl.valueAsNumber });
      syncInspector();
      saveSettings();
    });
  }
  clockwiseCheck.addEventListener("change", () => {
    feed.setHandleConfig({ clockwiseFlow: clockwiseCheck.checked });
    saveSettings();
  });

  // Option checkboxes
  for (const chk of optionChecks) {
    chk.addEventListener("change", () => {
      feed.setOptions({ [chk.dataset.option]: chk.checked });
      syncInspector();
      saveSettings();
    });
  }

  // Spring fields
  for (const f of springFields) {
    f.addEventListener("change", () => {
      if (f.validity.valid && Number.isFinite(f.valueAsNumber)) {
        feed.setSpring({ [f.dataset.spring]: f.valueAsNumber });
        saveSettings();
      } else {
        f.value = feed.spring[f.dataset.spring];
      }
    });
  }

  // Card content editing
  const applyCardEdit = () => {
    const idx = feed.activeIndex;
    if (feed.cards[idx]?.usesProvidedAssets && feed.guiMode !== "live") {
      feed.setGuiMode("live");
    }
    feed.updateCardContent(idx, {
      title: titleInput.value,
      intent: intentInput.value,
      theme: themeInput.value
    });
    const pill = cardPillsEl.querySelector(`.card-pill[data-index="${idx}"]`);
    if (pill) {
      pill.querySelector(".swatch").style.background = themeInput.value;
      pill.querySelector("span").textContent = `${idx + 1}. ${titleInput.value.replace(/\n/g, " ")}`;
    }
  };
  titleInput.addEventListener("input", e => {
    if (!e.isComposing) applyCardEdit();
  });
  titleInput.addEventListener("compositionend", applyCardEdit);
  intentInput.addEventListener("input", e => {
    if (!e.isComposing) applyCardEdit();
  });
  intentInput.addEventListener("compositionend", applyCardEdit);
  themeInput.addEventListener("input", applyCardEdit);

  // Copy CSS / JSON
  async function copyToClipboard(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      saveStatus.textContent = label + " 복사됨";
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      try {
        document.execCommand("copy");
        saveStatus.textContent = label + " 복사됨";
      } catch {
        saveStatus.textContent = "복사 실패";
      }
      ta.remove();
    }
  }

  byId("copy-css").addEventListener("click", () => copyToClipboard(feed.exportCssTokens(), "CSS 토큰"));
  byId("copy-json").addEventListener("click", () =>
    copyToClipboard(JSON.stringify(feed.exportJsonTokens(), null, 2), "JSON 토큰")
  );

  // Reset to exact Spotial defaults (Card Interactioin.JS.txt)
  byId("reset").addEventListener("click", () => {
    feed.speed = 1;
    speedSelect.value = "1";
    feed.setGuiMode("live");
    feed.setPreset("spotialFeed");
    feed.setSelectedSlot(1);
    feed.setOptions({ autoClip: true, infiniteLoop: true, bottomGlow: true, showSlotHighlight: false });
    feed.setHandleConfig(feed.constructor.defaultHandleConfig);
    feed.setSpring(feed.constructor.defaultSpring);
    feed.cards = feed.constructor.defaultCards.map(c => ({
      ...c,
      sources: [...c.sources],
      media: [...c.media]
    }));
    feed.buildCards();
    buildCardPills();
    feed.scrollToCard(0);
    feed.setExpanded(false);
    feed.replayHandleIntro();
    syncInspector();
    syncCardEditor(true);
    syncFrame();
    saveSettings();
    saveStatus.textContent = "원본 값 복원됨";
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", e => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (e.key === "ArrowDown" || e.key === "j") {
      e.preventDefault();
      feed.scrollBySteps(1);
    } else if (e.key === "ArrowUp" || e.key === "k") {
      e.preventDefault();
      feed.scrollBySteps(-1);
    } else if (e.key === "+" || e.key === "=" || e.key === "ArrowRight") {
      e.preventDefault();
      feed.setExpanded(true);
    } else if (e.key === "-" || e.key === "Escape" || e.key === "ArrowLeft") {
      e.preventDefault();
      feed.setExpanded(false);
    }
  });

  feed.addEventListener("card-frame", syncFrame);

  buildCardPills();
  restoreSettings();
  syncInspector();
  syncCardEditor(true);
  syncFrame();
})();

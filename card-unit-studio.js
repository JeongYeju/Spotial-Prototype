(() => {
  const card = document.querySelector("spotial-card");
  if (!card) return;

  const byId = id => document.getElementById(id);
  const storageKey = "spotial.unit-card-studio.v3";

  const unitBadge = byId("unit-badge");
  const paletteCount = byId("palette-count");
  const paletteGallery = byId("palette-gallery");
  const genScrub = byId("gen-scrub");
  const genPct = byId("gen-pct");
  const expandScrub = byId("unit-expand-scrub");
  const expandPct = byId("unit-expand-pct");
  const toggleExpandBtn = byId("toggle-expand");
  const speedSelect = byId("unit-speed");
  const saveStatus = byId("unit-save-status");

  const genInputs = [...document.querySelectorAll("[data-gen]")];
  const genSliders = [...document.querySelectorAll("[data-gen-slider]")];
  const genColorInput = document.querySelector("[data-gen-color]");
  const springFields = [...document.querySelectorAll("[data-spring]")];
  const contentFields = [...document.querySelectorAll("[data-content]")];

  const SPRING_PRESETS = {
    chewy: { stiffness: 250, damping: 17.5, mass: 1.0 },
    bouncy: { stiffness: 320, damping: 14.5, mass: 1.05 },
    smooth: { stiffness: 165, damping: 23, mass: 1.0 }
  };

  function saveSettings() {
    const customPalettes = card.palettes.filter(p => p.custom);
    const payload = {
      activePaletteId: card.activePaletteId,
      customPalettes,
      genTuning: card.genTuning,
      spring: card.spring,
      content: card.content,
      speed: card.speed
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
    if (Array.isArray(saved.customPalettes)) {
      for (const p of saved.customPalettes) {
        if (p && p.hex && p.name) {
          card.palettes.push({ ...p, custom: true, group: "커스텀" });
        }
      }
    }
    if (saved.activePaletteId && card.palettes.some(p => p.id === saved.activePaletteId)) {
      card.activePaletteId = saved.activePaletteId;
    }
    if (saved.genTuning) card.setGenTuning(saved.genTuning);
    if (saved.spring) card.setSpring(saved.spring);
    if (saved.content) card.setContent(saved.content);
    if (Number.isFinite(saved.speed)) {
      const opt = [...speedSelect.options].find(o => Number(o.value) === saved.speed);
      if (opt) {
        card.speed = saved.speed;
        speedSelect.value = opt.value;
      }
    }
    saveStatus.textContent = "저장된 설정 불러옴";
  }

  function buildPaletteGallery() {
    paletteGallery.replaceChildren();
    paletteCount.textContent = `${card.palettes.length} 컬러`;

    for (const p of card.palettes) {
      const item = document.createElement("div");
      item.className = "palette-item";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-card";
      btn.dataset.id = p.id;
      btn.setAttribute("aria-pressed", String(p.id === card.activePaletteId));

      const grad = `radial-gradient(130% 85% at 50% 85%, ${p.hex} 0%, #BAFF71 100%)`;
      btn.innerHTML = `
        <span class="pal-chip" style="background:${grad}"></span>
        <span class="pal-meta">
          <strong>${p.name}</strong>
          <em>${p.group} · ${p.hex}</em>
        </span>
      `;
      btn.addEventListener("click", () => {
        card.setColorVariation(p.id);
        syncPaletteSelection();
        saveSettings();
      });

      item.append(btn);

      if (p.custom) {
        const del = document.createElement("button");
        del.type = "button";
        del.className = "pal-del";
        del.title = "커스텀 베리에이션 삭제";
        del.setAttribute("aria-label", `${p.name} 삭제`);
        del.textContent = "×";
        del.addEventListener("click", e => {
          e.stopPropagation();
          card.removeColorVariation(p.id);
          buildPaletteGallery();
          saveSettings();
        });
        item.append(del);
      }

      paletteGallery.append(item);
    }
  }

  function syncPaletteSelection() {
    for (const btn of paletteGallery.querySelectorAll(".palette-card")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.id === card.activePaletteId));
    }
  }

  function syncGenUI() {
    for (const inp of genInputs) inp.value = card.genTuning[inp.dataset.gen];
    for (const sl of genSliders) sl.value = card.genTuning[sl.dataset.genSlider];
    if (genColorInput) genColorInput.value = card.genTuning.skeletonColor;
    byId("split-chars").setAttribute("aria-pressed", String(card.genTuning.titleSplit === "chars"));
    byId("split-words").setAttribute("aria-pressed", String(card.genTuning.titleSplit === "words"));
  }

  function syncSpringAndContentUI() {
    for (const f of springFields) f.value = card.spring[f.dataset.spring];
    for (const f of contentFields) f.value = card.content[f.dataset.content] ?? "";
  }

  function syncFrame() {
    const pal = card.activePalette;
    const isSummary = card.expandTarget > 0.5;
    unitBadge.textContent = `${isSummary ? "요약" : "피드"} · ${pal.name}`;
    unitBadge.dataset.expanded = String(isSummary);

    byId("unit-mode-feed").setAttribute("aria-pressed", String(!isSummary));
    byId("unit-mode-summary").setAttribute("aria-pressed", String(isSummary));

    const gp = Math.round(card.genProgress * 100);
    genScrub.value = (card.genProgress * 100).toFixed(1);
    genPct.value = gp + "%";

    const ep = Math.round(Math.max(0, Math.min(1, card.expandValue)) * 100);
    expandScrub.value = (Math.max(0, Math.min(1, card.expandValue)) * 100).toFixed(1);
    expandPct.value = ep + "%";
    toggleExpandBtn.textContent = isSummary ? "Smart Animate 접기" : "Smart Animate 펼치기";
  }

  // Transport bindings
  byId("replay-gen").addEventListener("click", () => card.replayGeneration());
  genScrub.addEventListener("input", () => card.seekGeneration(genScrub.valueAsNumber / 100));
  expandScrub.addEventListener("input", () => card.seekExpand(expandScrub.valueAsNumber / 100));
  toggleExpandBtn.addEventListener("click", () => card.setExpanded(!card.expanded));
  speedSelect.addEventListener("change", () => {
    card.speed = Number(speedSelect.value);
    saveSettings();
  });

  // Mode segmented toggle
  byId("unit-mode-feed").addEventListener("click", () => card.setExpanded(false));
  byId("unit-mode-summary").addEventListener("click", () => card.setExpanded(true));

  // Title split mode (chars vs words)
  byId("split-chars").addEventListener("click", () => {
    card.setGenTuning({ titleSplit: "chars" });
    syncGenUI();
    card.replayGeneration();
    saveSettings();
  });
  byId("split-words").addEventListener("click", () => {
    card.setGenTuning({ titleSplit: "words" });
    syncGenUI();
    card.replayGeneration();
    saveSettings();
  });

  // Add custom color variation
  byId("add-palette-btn").addEventListener("click", () => {
    const nameEl = byId("new-pal-name");
    const hexEl = byId("new-pal-hex");
    const alphaEl = byId("new-pal-alpha");
    const name = nameEl.value.trim() || `Custom ${card.palettes.length + 1}`;
    card.addColorVariation({
      name,
      hex: hexEl.value,
      coreAlpha: alphaEl.valueAsNumber || 0.6
    });
    nameEl.value = "";
    buildPaletteGallery();
    saveSettings();
    saveStatus.textContent = `'${name}' 베리에이션 추가됨`;
  });

  // Generation tuning inputs, sliders, & unified skeleton color
  for (const inp of genInputs) {
    inp.addEventListener("input", () => {
      if (inp.value === "" || !inp.validity.valid) return;
      card.setGenTuning({ [inp.dataset.gen]: inp.valueAsNumber });
      syncGenUI();
      saveSettings();
    });
  }
  for (const sl of genSliders) {
    sl.addEventListener("input", () => {
      card.setGenTuning({ [sl.dataset.genSlider]: sl.valueAsNumber });
      syncGenUI();
      saveSettings();
    });
  }
  if (genColorInput) {
    genColorInput.addEventListener("input", () => {
      card.setGenTuning({ skeletonColor: genColorInput.value });
      saveSettings();
    });
  }

  // Spring presets & inputs
  document.querySelectorAll("[data-spring-preset]").forEach(btn => {
    btn.addEventListener("click", () => {
      const p = SPRING_PRESETS[btn.dataset.springPreset];
      if (!p) return;
      card.setSpring(p);
      syncSpringAndContentUI();
      saveSettings();
      card.replayGeneration();
    });
  });

  for (const f of springFields) {
    f.addEventListener("change", () => {
      if (f.validity.valid && Number.isFinite(f.valueAsNumber)) {
        card.setSpring({ [f.dataset.spring]: f.valueAsNumber });
        saveSettings();
      } else {
        f.value = card.spring[f.dataset.spring];
      }
    });
  }

  // Live content editing
  for (const f of contentFields) {
    const apply = () => {
      card.setContent({ [f.dataset.content]: f.value });
      saveSettings();
    };
    f.addEventListener("input", e => {
      if (!e.isComposing) apply();
    });
    f.addEventListener("compositionend", apply);
  }

  // Export Palette Registry JSON
  byId("copy-palettes").addEventListener("click", async () => {
    const json = JSON.stringify(card.exportPaletteRegistry(), null, 2);
    try {
      await navigator.clipboard.writeText(json);
      saveStatus.textContent = "팔레트 JSON 복사됨";
    } catch {
      saveStatus.textContent = "클립보드 복사 실패";
    }
  });

  // Reset
  byId("unit-reset").addEventListener("click", () => {
    card.speed = 1;
    speedSelect.value = "1";
    card.palettes = card.constructor.BUILTIN_PALETTES.map(p => ({ ...p }));
    card.activePaletteId = "crimson";
    card.setGenTuning(card.constructor.DEFAULT_GEN_TUNING);
    card.setSpring(card.constructor.DEFAULT_SPRING);
    card.setContent(card.constructor.DEFAULT_CONTENT);
    card.setExpanded(false, true);
    buildPaletteGallery();
    syncGenUI();
    syncSpringAndContentUI();
    card.replayGeneration();
    saveSettings();
    saveStatus.textContent = "원본 값 복원됨";
  });

  card.addEventListener("unit-card-frame", syncFrame);

  restoreSettings();
  buildPaletteGallery();
  syncGenUI();
  syncSpringAndContentUI();
  syncFrame();
})();

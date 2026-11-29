(() => {
  const context = document.querySelector("spotial-context");
  const byId = id => document.getElementById(id);
  const modes = ["chips","text"];
  const fields = [...document.querySelectorAll("[data-key]")];
  const springFields = [...document.querySelectorAll("[data-spring]")];
  const tuningFields = new Map();
  const storageKey = "spotial.context-studio.settings.v1";
  let inspectingFrame = false;

  function saveSettings() {
    const {content, spring, tuning, mode, speed} = context;
    try {
      localStorage.setItem(storageKey, JSON.stringify({content, spring, tuning, mode, speed}));
      byId("save-status").textContent = "자동 저장됨";
    } catch {
      byId("save-status").textContent = "브라우저 저장 불가";
    }
  }

  function restoreSettings() {
    let settings;
    try {
      settings = JSON.parse(localStorage.getItem(storageKey));
    } catch {
      byId("save-status").textContent = "저장된 설정을 읽지 못함";
      return;
    }
    if (!settings || typeof settings !== "object") {
      byId("save-status").textContent = "자동 저장";
      return;
    }
    context.setTuning(settings.tuning ?? {}, 0);
    context.setSpring(settings.spring ?? {}, 0);
    context.setContent(settings.content ?? {}, 0);
    const speed = byId("speed");
    if ([...speed.options].some(option => Number(option.value) === settings.speed)) {
      context.speed = settings.speed;
      speed.value = [...speed.options].find(option => Number(option.value) === settings.speed).value;
    }
    context.setMode(settings.mode);
    byId("save-status").textContent = "저장된 설정 불러옴";
  }

  function buildTuningPanel() {
    const groups = new Map();
    for (const [key,spec] of Object.entries(context.constructor.controls)) {
      let section = groups.get(spec.group);
      if (key === "duration") section = byId("duration-control");
      else if (!section) {
        section = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = spec.group;
        section.append(summary);
        byId("tuning-groups").append(section);
        groups.set(spec.group, section);
      }
      const row = document.createElement("div");
      row.className = "tuning-row";
      const label = document.createElement("label");
      label.textContent = spec.label + (spec.unit ? " (" + spec.unit + ")" : "");
      const field = document.createElement("input");
      field.id = "setting-" + key;
      field.type = spec.type === "color" ? "color" : "number";
      label.htmlFor = field.id;
      row.append(label, field);
      const inputs = [field];
      if (field.type === "number") {
        const slider = document.createElement("input");
        slider.type = "range";
        slider.setAttribute("aria-label", label.textContent);
        row.append(slider);
        inputs.push(slider);
        for (const input of inputs) {
          input.min = spec.min;
          input.max = spec.max;
          input.step = spec.step;
        }
      }
      for (const input of inputs) {
        input.addEventListener("input", () => {
          if (input.value === "" || !input.validity.valid) return;
          const value = spec.type === "color" ? input.value : input.valueAsNumber;
          context.setTuning({[key]:value}, inspectingFrame ? context.position : null);
          for (const peer of inputs) if (peer !== input) peer.value = value;
          saveSettings();
        });
        input.addEventListener("change", () => { input.value = context.tuning[key]; });
        input.addEventListener("blur", () => { input.value = context.tuning[key]; });
      }
      section.append(row);
      tuningFields.set(key, inputs);
    }
  }
  function syncInputs() {
    for (const field of fields) field.value = context.content[field.dataset.key];
    for (const field of springFields) field.value = context.spring[field.dataset.spring];
    for (const [key,inputs] of tuningFields) {
      for (const input of inputs) input.value = context.tuning[key];
    }
  }
  function syncFrame() {
    for (const mode of modes) byId(mode).setAttribute("aria-pressed", String(context.mode === mode));
    byId("chip-fields").hidden = context.mode !== "chips";
    byId("text-fields").hidden = context.mode !== "text";
    const ms = Math.round(context.position);
    byId("scrub").max = context.duration;
    byId("scrub").value = ms;
    byId("scrub").setAttribute("aria-valuetext", ms + " 밀리초");
    byId("time").value = ms + " ms";
  }
  for (const mode of modes) byId(mode).addEventListener("click", () => {
    inspectingFrame = false;
    context.setMode(mode);
    saveSettings();
  });
  context.addEventListener("click", event => {
    if (!event.target.closest(".sp-toggle")) return;
    inspectingFrame = false;
    saveSettings();
  });
  for (const field of fields) {
    const update = () => {
      context.setContent({[field.dataset.key]:field.value}, inspectingFrame ? context.position : null);
      saveSettings();
    };
    field.addEventListener("input", event => {
      if (!event.isComposing) update();
    });
    field.addEventListener("compositionend", update);
  }
  for (const field of springFields) {
    field.addEventListener("change", () => {
      if (field.validity.valid && Number.isFinite(field.valueAsNumber)) {
        context.setSpring({[field.dataset.spring]:field.valueAsNumber}, inspectingFrame ? context.position : null);
        saveSettings();
      } else field.value = context.spring[field.dataset.spring];
    });
  }
  byId("replay").addEventListener("click", () => {
    inspectingFrame = false;
    context.replay();
  });
  byId("scrub").addEventListener("input", event => {
    inspectingFrame = true;
    context.seek(event.target.valueAsNumber);
  });
  byId("speed").addEventListener("change", event => {
    inspectingFrame = false;
    context.speed = Number(event.target.value);
    context.replay();
    saveSettings();
  });
  byId("reset").addEventListener("click", () => {
    inspectingFrame = false;
    context.speed = 1;
    byId("speed").value = "1";
    context.setTuning(context.constructor.defaultTuning,0);
    context.setSpring(context.constructor.defaultSpring,0);
    context.setContent(context.constructor.defaults);
    syncInputs();
    saveSettings();
  });
  context.addEventListener("context-frame", syncFrame);
  buildTuningPanel();
  restoreSettings();
  syncInputs();
  syncFrame();
})();

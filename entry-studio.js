(() => {
  const STORAGE_KEY = "spotial.entry.studio.v1";

  function init() {
    const entry = document.querySelector("spotial-entry");
    if (!entry) return;

    const badge = document.getElementById("entry-badge");
    const snapBadge = document.getElementById("snap-badge");
    const pullScrub = document.getElementById("pull-scrub");
    const pullPct = document.getElementById("pull-pct");
    const speedSel = document.getElementById("speed");
    const saveStatus = document.getElementById("save-status");

    const phaseBtns = {
      idle: document.getElementById("phase-idle"),
      active: document.getElementById("phase-active"),
      splash: document.getElementById("phase-splash")
    };

    const loopCheckbox = document.getElementById("in-loop");
    const axisInput = document.getElementById("txt-axis");
    const sourceInput = document.getElementById("txt-source");
    const phrasesArea = document.getElementById("txt-phrases");
    const shotUpload = document.getElementById("shot-upload");
    const shotReset = document.getElementById("shot-reset");

    let saveTimer = 0;
    function persist() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(entry.getConfig()));
        saveStatus.textContent = "자동 저장됨";
        window.clearTimeout(saveTimer);
        saveTimer = window.setTimeout(() => { saveStatus.textContent = ""; }, 1400);
      } catch {}
    }

    // 저장된 튜닝 복원
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") entry.setConfig(saved);
    } catch {}

    function syncInspectorFromConfig() {
      const cfg = entry.getConfig();
      document.querySelectorAll("[data-cfg]").forEach((num) => {
        const key = num.dataset.cfg;
        if (key in cfg) num.value = String(cfg[key]);
      });
      document.querySelectorAll("[data-cfg-slider]").forEach((rng) => {
        const key = rng.dataset.cfgSlider;
        if (key in cfg) rng.value = String(cfg[key]);
      });
      loopCheckbox.checked = Boolean(cfg.loopSplash);
      axisInput.value = cfg.contextAxis || "FROM";
      sourceInput.value = cfg.sourceApp || "Todomate";
      phrasesArea.value = (cfg.phrases || []).join("\n");
      speedSel.value = String(cfg.speed || 1);
    }

    function updateConfigKey(key, val) {
      entry.setConfig({ [key]: val });
      document.querySelectorAll(`[data-cfg="${key}"]`).forEach((el) => { el.value = String(val); });
      document.querySelectorAll(`[data-cfg-slider="${key}"]`).forEach((el) => { el.value = String(val); });
      persist();
    }

    document.querySelectorAll("[data-cfg]").forEach((num) => {
      num.addEventListener("input", () => {
        const v = Number(num.value);
        if (Number.isFinite(v)) updateConfigKey(num.dataset.cfg, v);
      });
    });
    document.querySelectorAll("[data-cfg-slider]").forEach((rng) => {
      rng.addEventListener("input", () => {
        const v = Number(rng.value);
        if (Number.isFinite(v)) updateConfigKey(rng.dataset.cfgSlider, v);
      });
    });

    loopCheckbox.addEventListener("change", () => {
      entry.setConfig({ loopSplash: loopCheckbox.checked });
      persist();
    });

    axisInput.addEventListener("input", () => {
      entry.setConfig({ contextAxis: axisInput.value.trim() || "FROM" });
      persist();
    });
    sourceInput.addEventListener("input", () => {
      entry.setConfig({ sourceApp: sourceInput.value.trim() || "Todomate" });
      persist();
    });
    phrasesArea.addEventListener("input", () => {
      const list = phrasesArea.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      if (list.length) {
        entry.setConfig({ phrases: list });
        persist();
      }
    });

    // 단계 전환 버튼
    Object.entries(phaseBtns).forEach(([phase, btn]) => {
      btn.addEventListener("click", () => entry.setPhase(phase));
    });

    // 트랜스포트 바
    document.getElementById("replay-all").addEventListener("click", () => {
      entry.replayFullSequence();
    });
    document.getElementById("next-snap").addEventListener("click", () => {
      entry.snapNext();
    });
    pullScrub.addEventListener("input", () => {
      const p = Number(pullScrub.value) / 100;
      entry.setPullProgress(p);
    });
    speedSel.addEventListener("change", () => {
      entry.setConfig({ speed: Number(speedSel.value) || 1 });
      persist();
    });

    // 스크린샷 파일 업로드 / 복원
    let objectUrl = "";
    shotUpload.addEventListener("change", () => {
      const file = shotUpload.files?.[0];
      if (!file) return;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(file);
      entry.setScreenshotUrl(objectUrl);
    });
    shotReset.addEventListener("click", () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = "";
      }
      shotUpload.value = "";
      entry.setScreenshotUrl("");
    });

    // 원본 값 복원
    document.getElementById("reset").addEventListener("click", () => {
      try { localStorage.removeItem(STORAGE_KEY); } catch {}
      entry.resetConfig();
      syncInspectorFromConfig();
      saveStatus.textContent = "원본 값 복원됨";
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => { saveStatus.textContent = ""; }, 1400);
    });

    // 상태 동기화
    entry.addEventListener("entry-state", (e) => {
      const { phase, pull, snapIndex, snapCount, snapChip } = e.detail;
      const pct = Math.round(pull * 100);
      pullScrub.value = String(pct);
      pullPct.textContent = `${pct}%`;

      Object.entries(phaseBtns).forEach(([k, btn]) => {
        btn.setAttribute("aria-pressed", String(k === phase));
      });

      const phaseLabel = phase === "idle"
        ? "① 앱 화면 (비활성)"
        : phase === "active"
          ? (pull > 0.03 ? `② 당기는 중 · ${pct}%` : "② 스팟 활성화 (외곽 왜곡·포켓)")
          : `③ 스플래시 탐색 · ${snapIndex + 1}/${snapCount}`;
      badge.textContent = phaseLabel;
      badge.dataset.expanded = String(phase === "splash");
      snapBadge.textContent = phase === "splash" ? (snapChip || "자석 스냅 탐색 중") : (phase === "active" ? "당겨서 진입" : "대기");
    });

    syncInspectorFromConfig();
  }

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

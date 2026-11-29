(() => {
  const asset = name => new URL(name, assetRoot).href;
  const assetRoot = new URL(".", document.currentScript.src);
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = asset("context.css");
  const stylesheetReady = new Promise(resolve => { style.onload = style.onerror = resolve; });
  document.head.append(style);

  const defaults = Object.freeze({
    place: "Crown St", time: "19:40", source: "Reminders", intent: "Eat",
    speech: "Welcome back Olivia.\nDon't forget the Food spots and activities \nyour friends recommended.",
    caption: "Spotilized now", highlights: "Don't forget\nFood spots\nfriends recommended."
  });
  const defaultSpring = Object.freeze({ stiffness: 120, damping: 30, mass: 1 });
  const clamp = value => Math.max(0, Math.min(1, value));
  const mix = (from, to, amount) => from + (to - from) * amount;
  function knob(group, label, initial, min, max, step, unit, css) {
    return Object.freeze({ group, label, initial, min, max, step, unit, css });
  }
  function swatch(label, initial, css) {
    return Object.freeze({ group: "색상", label, initial, css, type: "color" });
  }
  const controls = Object.freeze({
    duration: knob("재생", "전체 인터랙션 길이", 400, 1, 5000, 1, "ms"),
    crossfade: knob("전환", "모드 교차 페이드", 76, 0, 400, 1, "ms"),
    rotation: knob("전환", "아이콘 회전", 180, 0, 720, 1, "°"),
    headerFade: knob("전환", "헤더 등장 시간", 110, 0, 400, 1, "ms"),
    chipHold: knob("칩 생성", "스켈레톤 유지", 16, 0, 80, 0.25, "%"),
    chipOffset: knob("칩 생성", "칩 사이 등장 간격", 3.25, 0, 16, 0.25, "%"),
    initialWidth: knob("칩 생성", "시작 너비", 48, 12, 120, 1, "px"),
    chipBlur: knob("칩 생성", "글자 블러", 3, 0, 16, 0.25, "px"),
    speechHold: knob("발화문 생성", "스켈레톤 유지", 18.5, 0, 90, 0.25, "%"),
    glyphSpread: knob("발화문 생성", "남은 시간 중 글자 시차", 55.215, 0, 95, 0.005, "%"),
    skeletonFade: knob("발화문 생성", "스켈레톤 페이드", 110, 0, 400, 1, "ms"),
    textBlur: knob("발화문 생성", "글자 블러", 4, 0, 20, 0.25, "px"),
    skeletonHeight: knob("발화문 생성", "스켈레톤 두께", 10, 2, 20, 1, "px", "--sp-bar-height"),
    topGap: knob("레이아웃", "토글 아래 여백", 20, 0, 60, 1, "px", "--sp-top-gap"),
    rowGap: knob("레이아웃", "칩 행 간격", 7.154, 0, 32, 0.001, "px", "--sp-row-gap"),
    groupGap: knob("레이아웃", "칩 그룹 사이", 8, 0, 28, 0.5, "px", "--sp-group-gap"),
    chipGap: knob("레이아웃", "그룹 안 칩 사이", 4, 0, 20, 0.5, "px", "--sp-chip-gap"),
    padding: knob("레이아웃", "칩 좌우 패딩", 15.795, 2, 32, 0.001, "px", "--sp-padding"),
    radius: knob("레이아웃", "값 칩 모서리", 20.308, 0, 32, 0.001, "px", "--sp-radius"),
    speechGap: knob("레이아웃", "헤더와 발화문 사이", 8.122, 0, 36, 0.001, "px", "--sp-speech-gap"),
    chipSize: knob("타이포그래피", "값 칩 글자 크기", 18, 12, 30, 0.5, "px", "--sp-chip-size"),
    textSize: knob("타이포그래피", "발화문 글자 크기", 20, 12, 36, 0.5, "px", "--sp-text-size"),
    leading: knob("타이포그래피", "발화문 행간", 120, 100, 180, 1, "%", "--sp-leading"),
    tracking: knob("타이포그래피", "발화문 자간", -0.8, -2, 3, 0.05, "px", "--sp-tracking"),
    bodyOpacity: knob("타이포그래피", "발화문 불투명도", 70, 0, 100, 1, "%", "--sp-body-opacity"),
    captionOpacity: knob("타이포그래피", "헤더 불투명도", 40, 0, 100, 1, "%", "--sp-caption-opacity"),
    accent: swatch("의도 칩 · 강조 글자", "#ceff5b", "--sp-accent"),
    placeColor: swatch("장소 칩 배경", "#ffffff", "--sp-place"),
    skeletonColor: swatch("칩 스켈레톤", "#30322f", "--sp-placeholder"),
    glow: knob("색상", "출처 칩 광선 반경", 22.564, 0, 48, 0.001, "px", "--sp-glow")
  });
  const defaultTuning = Object.freeze(Object.fromEntries(
    Object.entries(controls).map(([key, control]) => [key, control.initial])
  ));
  const fadeProgress = (elapsed, length) => length > 0 ? clamp(elapsed / length) : Number(elapsed >= 0);
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

  // Unit step response, initially at rest. Fit the settling time to the allotted interval.
  function springCurve({ stiffness, damping, mass }) {
    const w = Math.sqrt(stiffness / mass);
    const decay = damping / (2 * mass);
    let response, settle;
    if (Math.abs(decay - w) < .0001) {
      response = t => 1 - (1 + w*t) * Math.exp(-w*t);
      settle = 9 / w;
    } else if (decay < w) {
      const frequency = Math.sqrt(w*w - decay*decay);
      response = t => 1 - Math.exp(-decay*t) * (Math.cos(frequency*t) + decay/frequency*Math.sin(frequency*t));
      settle = 7 / decay;
    } else {
      const slow = w*w / (decay + Math.sqrt(decay*decay - w*w));
      const fast = 2*decay - slow;
      response = t => 1 - (fast*Math.exp(-slow*t) - slow*Math.exp(-fast*t)) / (fast - slow);
      settle = 7 / slow;
    }
    const end = response(settle);
    return fraction => response(clamp(fraction) * settle) / end;
  }

  function pill(type, text = "") {
    return '<span class="sp-pill sp-' + type + '"><span class="sp-label">' + text + '</span></span>';
  }
  function group(name, content) {
    return '<span class="sp-group"><img class="sp-corner sp-left" alt="" src="' + asset("icons/" + name + "-left.svg") + '">' +
      content + '<img class="sp-corner sp-right" alt="" src="' + asset("icons/" + name + "-right.svg") + '"></span>';
  }

  class SpotialContext extends HTMLElement {
    static defaults = defaults;
    static defaultSpring = defaultSpring;
    static controls = controls;
    static defaultTuning = defaultTuning;
    tuning = { ...defaultTuning };
    get duration() { return this.tuning.duration; }
    mode = "chips";
    speed = 1;
    content = { ...defaults };
    spring = { ...defaultSpring };
    position = 0;
    frame = 0;
    curve = springCurve(defaultSpring);
    reduced = matchMedia("(prefers-reduced-motion: reduce)");

    connectedCallback() {
      if (!this.toggle) this.build();
      this.observer.observe(this);
      this.reduced.addEventListener("change", this.motionPreference);
      this.ready = this.prepare();
    }
    disconnectedCallback() {
      cancelAnimationFrame(this.frame);
      this.observer.disconnect();
      this.reduced.removeEventListener("change", this.motionPreference);
    }
    motionPreference = () => { if (this.reduced.matches) this.seek(this.duration); };
    async prepare() {
      await stylesheetReady;
      await Promise.allSettled([
        document.fonts.load("500 18px SpotialFamiljen"), document.fonts.load("700 22px SpotialSyncopate")
      ]);
      if (this.isConnected) this.replay();
    }
    build() {
      this.innerHTML = `
        <button type="button" class="sp-toggle" aria-label="맥락 설명 텍스트 모드" aria-pressed="false">
          <img class="sp-bubble" alt="" src="${asset("icons/bubble.svg")}"><i class="sp-bars"></i><i class="sp-thumb"></i>
        </button>
        <div class="sp-content" aria-hidden="true">
          <div class="sp-chips">
            <div class="sp-row">${pill("axis","At")}${group("framing",pill("place")+pill("time"))}</div>
            <div class="sp-row">${group("source",pill("source")+'<span class="sp-pin"><img alt="" src="'+asset("icons/pin.svg")+'"></span>')}${pill("axis","For")}${pill("intent")}</div>
          </div>
          <div class="sp-text" style="visibility:hidden">
            <div class="sp-heading"><i class="sp-sigil"><img alt="" src="${asset("icons/spot.svg")}"></i><span class="sp-caption">Spotilized now</span></div>
            <div class="sp-speech"><p class="sp-copy"></p><div class="sp-loading"></div></div>
          </div>
        </div><span class="sp-live" role="status"></span>`;
      const find = selector => this.querySelector(".sp-" + selector);
      this.toggle = find("toggle");
      this.thumb = find("thumb");
      this.area = find("content");
      this.chips = find("chips");
      this.textView = find("text");
      this.heading = find("heading");
      this.sigil = find("sigil");
      this.copy = find("copy");
      this.caption = find("caption");
      this.loading = find("loading");
      this.live = find("live");
      this.pills = [...this.querySelectorAll(".sp-pill")];
      this.labels = this.pills.map(el => el.firstElementChild);
      // Figma's auto-layout uses whole-pixel text boxes before applying fractional padding.
      const referenceWidths = [38, 66, 55, 79, 56, 24];
      this.labels.forEach((label,i) => {
        label.style.setProperty("--reference-width", referenceWidths[i] + "px");
        label.toggleAttribute("data-reference", true);
      });
      this.toggle.addEventListener("click", () => this.setMode(this.mode === "chips" ? "text" : "chips"));
      // 맥락칩/텍스트 영역을 좌우로 스와이프(또는 트랙패드 좌우 스크롤)하여 모드 전환
      let swipe = null;
      this.area.addEventListener("pointerdown", e => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, triggered: false };
        try { this.area.setPointerCapture(e.pointerId); } catch {}
      });
      this.area.addEventListener("pointermove", e => {
        if (!swipe || swipe.id !== e.pointerId || swipe.triggered) return;
        const dx = e.clientX - swipe.x;
        const dy = e.clientY - swipe.y;
        if (Math.abs(dx) >= 26 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          swipe.triggered = true;
          this.setMode(this.mode === "chips" ? "text" : "chips");
        }
      });
      const endSwipe = e => {
        if (!swipe || swipe.id !== e.pointerId) return;
        try { this.area.releasePointerCapture(e.pointerId); } catch {}
        swipe = null;
      };
      this.area.addEventListener("pointerup", endSwipe);
      this.area.addEventListener("pointercancel", endSwipe);
      let lastHorizWheel = 0;
      this.area.addEventListener("wheel", e => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 14) {
          e.preventDefault();
          const now = Date.now();
          if (now - lastHorizWheel < 380) return;
          lastHorizWheel = now;
          this.setMode(this.mode === "chips" ? "text" : "chips");
        }
      }, { passive: false });
      this.observer = new ResizeObserver(([entry]) => {
        if (this.width === entry.contentRect.width) return;
        this.width = entry.contentRect.width;
        this.measure();
        this.render(this.position);
      });
      this.start = { thumb: 41, height: 101.154, outgoing: 0 };
      this.thumbX = 41;
      this.updateCopy();
      this.measure();
      this.render(0);
    }
    updateCopy() {
      for (const key of ["place","time","source","intent"]) {
        const label = this.querySelector(".sp-" + key + " .sp-label");
        label.textContent = this.content[key];
        const originalSize = key === "time" || this.tuning.chipSize === defaultTuning.chipSize;
        label.toggleAttribute("data-reference", originalSize && this.content[key] === defaults[key]);
      }
      this.caption.textContent = this.content.caption;
      this.caption.style.width = this.content.caption === defaults.caption ? "" : "auto";
      this.copy.replaceChildren();
      this.glyphs = [];
      const phrases = this.content.highlights.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const escaped = phrases.sort((a,b) => b.length-a.length).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      const matches = escaped.length ? this.content.speech.matchAll(new RegExp(escaped.join("|"), "gu")) : [];
      let end = 0;
      const append = (value, accent) => {
        const run = document.createElement("span");
        if (accent) run.className = "sp-accent";
        for (const {segment} of segmenter.segment(value)) {
          const glyph = document.createElement("span");
          glyph.textContent = segment;
          run.append(glyph);
          this.glyphs.push(glyph);
        }
        this.copy.append(run);
      };
      for (const match of matches) {
        append(this.content.speech.slice(end,match.index), false);
        append(match[0], true);
        end = match.index + match[0].length;
      }
      append(this.content.speech.slice(end), false);
    }
    measure() {
      const scale = this.getBoundingClientRect().width / this.offsetWidth || 1;
      this.pills.forEach((el,i) => {
        el.style.width = el.style.height = "";
        el.style.paddingInline = "";
        this.labels[i].style.width = "";
      });
      this.metrics = this.pills.map((el,i) => ({
        width: el.getBoundingClientRect().width / scale, height: el.offsetHeight,
        label: this.labels[i].getBoundingClientRect().width / scale
      }));
      this.chipHeight = this.chips.getBoundingClientRect().height / scale;
      this.textHeight = this.textView.getBoundingClientRect().height / scale + 5.154;
      // Match every placeholder to its rendered line, including explicit breaks and soft wraps.
      const box = this.copy.getBoundingClientRect();
      const lineHeight = parseFloat(getComputedStyle(this.copy).lineHeight) || 24;
      const lines = new Map();
      for (const glyph of this.glyphs) {
        const rect = glyph.getBoundingClientRect();
        if (!rect.width || !glyph.textContent.trim()) continue;
        const line = Math.round((rect.top - box.top) / scale / lineHeight);
        lines.set(line, Math.max(lines.get(line) || 0, (rect.right - box.left) / scale));
      }
      const bars = document.createDocumentFragment();
      for (const [line,width] of lines) {
        const bar = document.createElement("i");
        const thickness = Math.min(this.tuning.skeletonHeight, lineHeight);
        bar.style.top = (line * lineHeight + (lineHeight - thickness)/2 + 1) + "px";
        bar.style.height = thickness + "px";
        bar.style.width = width + "px";
        bars.append(bar);
      }
      this.loading.replaceChildren(bars);
    }
    setContent(values, position = null) {
      for (const key of Object.keys(defaults)) {
        if (typeof values[key] === "string") this.content[key] = values[key];
      }
      this.updateCopy();
      if (position === null) this.replay();
      else {
        this.measure();
        this.seek(position);
      }
    }
    setSpring(values, position = null) {
      const next = { ...this.spring, ...values };
      if (!Object.keys(defaultSpring).every(key => Number.isFinite(next[key]) && next[key] > 0)) return;
      this.spring = next;
      this.curve = springCurve(next);
      if (position === null) this.replay();
      else this.seek(position);
    }
    setTuning(values, position = null) {
      for (const [key,value] of Object.entries(values)) {
        if (!Object.hasOwn(controls,key)) continue;
        const spec = controls[key];
        if (spec.type === "color" ? !/^#[0-9a-f]{6}$/i.test(value) :
          !Number.isFinite(value) || value < spec.min || value > spec.max) continue;
        this.tuning[key] = value;
        if (spec.css) this.style.setProperty(spec.css, String(value) + (spec.unit || ""));
      }
      if (Object.hasOwn(values,"chipSize")) this.updateCopy();
      if (position === null && Object.hasOwn(values,"crossfade")) this.begin(1,true);
      else if (position !== null) {
        this.measure();
        this.seek(position);
      } else this.replay();
    }
    setMode(mode) {
      if (!["chips","text"].includes(mode) || this.mode === mode) return;
      const old = this.mode === "chips" ? this.chips : this.textView;
      const outgoing = Number(old.style.opacity);
      this.mode = mode;
      this.toggle.setAttribute("aria-pressed", String(mode === "text"));
      this.querySelector(".sp-bubble").src = asset(mode === "text" ? "icons/bubble-text.svg" : "icons/bubble.svg");
      this.begin(outgoing);
    }
    replay() { this.begin(0); }
    begin(outgoing, fromOtherMode = false) {
      cancelAnimationFrame(this.frame);
      this.start = { thumb: this.thumbX, height: this.area.offsetHeight, outgoing };
      this.measure();
      if (fromOtherMode) {
        const enteringText = this.mode === "text";
        this.start.thumb = enteringText ? 41 : 0;
        this.start.height = enteringText ? this.chipHeight : this.textHeight;
        if (enteringText) this.renderChips(this.duration);
        else this.renderSpeech(this.duration);
      }
      this.live.textContent = "";
      this.render(0);
      if (this.reduced.matches) { this.render(this.duration); return; }
      let last = performance.now();
      const tick = now => {
        this.render(Math.min(this.duration, this.position + Math.max(0,now-last) * this.speed));
        last = now;
        if (this.position < this.duration) this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    }
    seek(ms) {
      cancelAnimationFrame(this.frame);
      this.render(Math.max(0, Math.min(this.duration, ms)));
    }
    render(ms) {
      this.position = ms;
      const reading = this.mode === "text";
      const travel = this.curve(ms / this.duration);
      const fade = fadeProgress(ms,Math.min(this.tuning.crossfade,this.duration));
      this.thumbX = mix(this.start.thumb, reading ? 0 : 41, travel);
      this.thumb.style.transform = "translateX(" + this.thumbX + "px)";
      const targetHeight = reading ? this.textHeight : this.chipHeight;
      this.area.style.height = mix(this.start.height,targetHeight,travel) + "px";
      const active = reading ? this.textView : this.chips;
      const inactive = reading ? this.chips : this.textView;
      active.style.visibility = "visible";
      active.style.opacity = this.start.outgoing ? fade : 1;
      inactive.style.opacity = this.start.outgoing * (1 - fade);
      inactive.style.visibility = fade === 1 || !this.start.outgoing ? "hidden" : "visible";
      if (reading) this.renderSpeech(ms);
      else this.renderChips(ms);
      if (ms === this.duration) {
        const summary = reading ? this.content.speech : ["At",this.content.place,this.content.time,this.content.source,"For",this.content.intent].join(" ");
        if (this.live.textContent !== summary) this.live.textContent = summary;
      }
      this.dispatchEvent(new CustomEvent("context-frame", {detail:{mode:this.mode, ms}}));
    }
    renderChips(ms) {
      const {chipHold, chipOffset, initialWidth, chipBlur} = this.tuning;
      const last = Math.max(1,this.pills.length-1);
      const stagger = Math.min(chipOffset,(99-chipHold)/last);
      for (const [i,el] of this.pills.entries()) {
        const start = this.duration * (chipHold + i*stagger)/100;
        const p = clamp((ms-start)/(this.duration-start));
        const growth = this.curve(p);
        const {width,height,label} = this.metrics[i];
        const currentWidth = Math.max(0,mix(Math.min(initialWidth,width), width, growth));
        el.style.width = currentWidth + "px";
        el.style.paddingInline = currentWidth < this.tuning.padding*2 ? currentWidth/2 + "px" : "";
        el.style.height = height + "px";
        this.labels[i].style.width = label + "px";
        this.labels[i].style.opacity = clamp(p*2.8);
        this.labels[i].style.filter = p >= .7 ? "" : "blur(" + (1-clamp(p/.7))*chipBlur + "px)";
        el.style.setProperty("--skeleton",1-clamp(p*2.8));
      }
    }
    renderSpeech(ms) {
      const {rotation, headerFade, skeletonFade, speechHold, glyphSpread, textBlur} = this.tuning;
      const entry = this.curve(ms / this.duration);
      const hold = this.duration * speechHold / 100;
      const available = this.duration - hold;
      const spread = available * glyphSpread / 100;
      this.sigil.style.transform = "rotate(" + (entry - 1)*rotation + "deg)";
      this.heading.style.opacity = fadeProgress(ms,Math.min(headerFade,this.duration));
      this.loading.style.opacity = 1-fadeProgress(ms-hold,Math.min(skeletonFade,available));
      const count = this.glyphs.length;
      for (const [i,glyph] of this.glyphs.entries()) {
        const start = hold + spread * i / Math.max(1,count-1);
        const p = ms === this.duration ? 1 : clamp((ms-start)/(available-spread));
        const alpha = p*p*(3-2*p);
        glyph.style.opacity = p === 1 ? "" : alpha;
        glyph.style.filter = p === 1 || p === 0 ? "" : "blur(" + (1-alpha)*textBlur + "px)";
      }
    }
  }
  customElements.define("spotial-context", SpotialContext);
})();

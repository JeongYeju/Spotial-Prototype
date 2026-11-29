(() => {
  const phone = document.querySelector(".phone");
  const form = phone.querySelector(".ask");
  const field = form.querySelector("textarea");
  const panel = document.createElement("section");
  panel.className = "feed-keyboard";
  panel.setAttribute("aria-label", "입력 키보드");
  panel.hidden = true;
  form.after(panel);

  const letters = {
    ko: ["ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ", "ㅁㄴㅇㄹㅎㅗㅓㅏㅣ", "ㅋㅌㅊㅍㅠㅜㅡ"],
    shifted: ["ㅃㅉㄸㄲㅆㅛㅕㅑㅒㅖ", "ㅁㄴㅇㄹㅎㅗㅓㅏㅣ", "ㅋㅌㅊㅍㅠㅜㅡ"],
    en: ["qwertyuiop", "asdfghjkl", "zxcvbnm"],
    number: ["1234567890", "@#$%&*-+=", "!?.,:()"],
    emoji: ["😀😃😄😁😆😅😂🙂😊🥰", "😍🤔😎🥳🙌👏👍🙏✨", "❤️ 🔥 🎉 💡 👀 💬 🍕".split(" ")]
  };
  const icons = { shift:"Shift", delete:"Delete", number:"123", emojis:"Emoji", enter:"Search", global:"한국어 / English", mic:"Voice input" };
  let language = "ko", layout = language, shift = false;
  let composed = "", compositionEnd = -1;
  const commit = () => { composed = ""; compositionEnd = -1; };

  function draw() {
    const rows = letters[layout === "ko" && shift ? "shifted" : layout];
    const space = language === "ko" ? "스페이스" : "space";
    const keys = [[...rows[0]], [...rows[1]], ["shift", ...rows[2], "delete"],
      ["number", "emojis", space, "enter"], ["global", "mic"]];
    panel.replaceChildren(...keys.map((row, i) => {
      const line = document.createElement("div");
      line.className = "key-row row-" + i;
      for (let value of row) {
        if (shift && layout === "en" && value.length === 1) value = value.toUpperCase();
        const key = document.createElement("button");
        key.type = "button";
        key.dataset.key = value;
        if (icons[value]) {
          key.className = "function-key";
          key.setAttribute("aria-label", icons[value]);
          if (value === "shift") key.setAttribute("aria-pressed", String(shift));
          if (value === "number" && layout === "number") key.textContent = language === "ko" ? "가" : "ABC";
          else {
            const img = document.createElement("img");
            img.src = "feed-assets/key-" + value + ".svg";
            img.alt = "";
            key.append(img);
          }
        } else key.textContent = value;
        line.append(key);
      }
      return line;
    }));
  }

  function resizeField() {
    const label = field.parentElement;
    label.style.height = "";
    if (panel.hidden || !field.value) return;
    const unit = parseFloat(phone.style.getPropertyValue("--art-scale")) || 1;
    label.style.height = Math.min(107 * unit, Math.max(46 * unit, field.scrollHeight)) + "px";
  }
  function close() {
    panel.hidden = true;
    phone.classList.remove("editing-feed");
    shift = false;
    commit();
    resizeField();
  }
  field.addEventListener("focus", () => {
    panel.hidden = false;
    phone.classList.add("editing-feed");
    draw();
    resizeField();
  });
  form.parentElement.addEventListener("focusout", e => {
    if (!panel.contains(e.relatedTarget) && e.relatedTarget !== field) close();
  });
  document.addEventListener("pointerdown", e => {
    if (!panel.hidden && !form.contains(e.target) && !panel.contains(e.target)) {
      field.blur();
      close();
    }
  }, true);
  field.addEventListener("input", () => { commit(); resizeField(); });
  field.addEventListener("pointerdown", e => {
    commit();
    if (document.activeElement === field || e.pointerType !== "touch") return;
    e.preventDefault();
    field.focus({ preventScroll: true });
  });
  field.addEventListener("keydown", e => {
    commit();
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
    if (e.key === "Escape") { field.blur(); e.stopPropagation(); }
  });
  window.addEventListener("resize", resizeField);
  panel.addEventListener("pointerdown", e => e.preventDefault());
  panel.addEventListener("click", e => {
    const key = e.target.closest("button")?.dataset.key;
    if (!key) return;
    if (key === "enter") { form.requestSubmit(); close(); return; }
    if (key === "mic") {
      field.blur();
      close();
      window.dispatchEvent(new Event("feed-keyboard-voice"));
      return;
    }
    if (["number", "global", "emojis", "shift"].includes(key)) {
      if (key === "shift") shift = !shift;
      else {
        commit();
        shift = false;
        if (key === "global") language = language === "ko" ? "en" : "ko";
        const next = { global: language, number: "number", emojis: "emoji" }[key];
        layout = layout === next ? language : next;
      }
      draw();
      return;
    }
    let start = field.selectionStart, end = field.selectionEnd;
    const continuing = start === end && end === compositionEnd && composed.length > 0;
    let insert = key;
    let pending = "";
    if (key === "delete") {
      insert = "";
      if (continuing) {
        start -= composed.length;
        pending = Hangul.assemble(Hangul.disassemble(composed).slice(0, -1));
        insert = pending;
      } else if (start === end && start > 0) {
        start -= Array.from(field.value.slice(0, start)).pop().length;
      }
    } else if (key === "스페이스" || key === "space") insert = " ";
    else if (layout === "ko") {
      if (continuing) start -= composed.length;
      insert = Hangul.assemble([...Hangul.disassemble(continuing ? composed : ""), key]);
      pending = insert.slice(-1);
    }
    field.setRangeText(insert, start, end, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
    composed = pending;
    compositionEnd = field.selectionEnd;
    if (shift) { shift = false; draw(); }
  });
})();

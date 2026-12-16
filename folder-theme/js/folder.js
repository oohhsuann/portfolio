
(() => {
  const rm = matchMedia("(prefers-reduced-motion: reduce)");
  const rig = document.querySelector(".rig");
  const badge = document.querySelector(".badge");
  if (rig && badge) {
    const faces = badge.querySelectorAll(".badge__face");
    let th = 0, om = 0, last = performance.now();
    const t0 = last;
    let drag = null, suppressClick = false;
    const tick = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (rm.matches) {
        th = 0; om = 0;
      } else if (!drag) {
        const idle = 2.6 * Math.sin(((now - t0) / 1000) * 1.25);
        om += (-16 * (th - idle) - 1.5 * om) * dt;
        th += om * dt;
      }
      rig.style.setProperty("--swing", th.toFixed(3) + "deg");
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    badge.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      drag = { x: e.clientX, th0: th, moved: false, id: e.pointerId, lastT: performance.now(), lastTh: th };
    });
    badge.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 6) return;
        drag.moved = true;
        badge.setPointerCapture(e.pointerId);
      }
      if (rm.matches) return;
      const now = performance.now();
      const next = Math.max(-26, Math.min(26, drag.th0 - dx * 0.11));
      om = ((next - drag.lastTh) / Math.max(0.008, (now - drag.lastT) / 1000)) * 0.6;
      th = next; drag.lastTh = next; drag.lastT = now;
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) suppressClick = true;
      drag = null;
    };
    badge.addEventListener("pointerup", end);
    badge.addEventListener("pointercancel", end);
    badge.addEventListener("click", () => {
      if (suppressClick) { suppressClick = false; return; }
      const flipped = badge.classList.toggle("is-flipped");
      badge.setAttribute("aria-pressed", String(flipped));
      faces[0].setAttribute("aria-hidden", String(flipped));
      faces[1].setAttribute("aria-hidden", String(!flipped));
      if (!rm.matches) om += flipped ? 8 : -8;
    });
  }
  const fronts = [...document.querySelectorAll(".folder:not([hidden]) .folder__front")];
  const equalize = () => {
    fronts.forEach((f) => (f.style.height = ""));
    const h = Math.max(...fronts.map((f) => f.offsetHeight));
    fronts.forEach((f) => (f.style.height = h + "px"));
  };
  if (fronts.length > 1) {
    equalize();
    document.fonts.ready.then(equalize);
    let raf;
    addEventListener("resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(equalize); });
  }
  const canHover = matchMedia("(hover: hover)");
  const cache = new Map();
  const swapTag = (el, tag, cls) => {
    const n = document.createElement(tag);
    n.className = cls; n.append(...el.childNodes); return n;
  };
  const clean = (root) => {
    const label = root.getAttribute("data-pv-label");
    [root, ...root.querySelectorAll("*")].forEach((n) => {
      ["id", "style", "data-preview", "hidden", "aria-label", "aria-labelledby"].forEach((a) => n.removeAttribute(a));
    });
    root.querySelectorAll("a").forEach((a) => a.replaceWith(swapTag(a, "span", "")));
    if (/^H[1-6]$/.test(root.tagName)) return swapTag(root, "p", "pv-head");
    if (root.tagName === "B") return swapTag(root, "p", "pv-step");
    if (label) {
      root.removeAttribute("data-pv-label");
      const stat = document.createElement("span");
      stat.className = "pv-stat" + (root.classList.contains("is-ns") ? " is-ns" : "");
      const num = swapTag(root, "b", "pv-num"), lab = document.createElement("span");
      lab.className = "pv-lab"; lab.textContent = label;
      stat.append(num, lab); return stat;
    }
    return root;
  };
  const load = (url) => {
    if (!cache.has(url)) {
      cache.set(url, fetch(url)
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then((html) => {
          const els = [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("[data-preview]")];
          if (!els.length) throw new Error("no preview");
          return els.map((el) => clean(el.cloneNode(true)));
        })
        .catch(() => null));
    }
    return cache.get(url);
  };
  document.querySelectorAll(".folder[data-preview-src]").forEach((folder) => {
    const front = folder.querySelector(".folder__front");
    const pv = folder.querySelector(".folder__pv");
    const inner = pv && pv.querySelector(".folder__pv-in");
    const title = folder.querySelector(".folder__title");
    const go = folder.querySelector(".folder__go");
    const btn = folder.querySelector(".folder__peek");
    if (!inner || !front || !title || !go) return;
    const url = new URL(folder.dataset.previewSrc, location.href).href;
    let state = "idle", want = false;
    const fit = () => {
      const f = front.getBoundingClientRect(), t = title.getBoundingClientRect();
      const gTop = Math.min(...[go, btn].filter((e) => e && e.offsetParent).map((e) => e.getBoundingClientRect().top));
      pv.style.top = Math.round(t.top - f.top) + "px";
      pv.style.left = Math.round(t.left - f.left) + "px";
      pv.style.right = Math.round(f.right - t.right) + "px";
      pv.style.bottom = Math.round(f.bottom - gTop + 10) + "px";
      let s = 1;
      inner.style.setProperty("--pv-s", s);
      while (inner.scrollHeight > pv.clientHeight && s > 0.7) {
        s = Math.round((s - 0.05) * 100) / 100;
        inner.style.setProperty("--pv-s", s);
      }
    };
    const ensure = async () => {
      if (state === "idle") {
        state = "loading";
        const nodes = await load(url);
        if (nodes) { inner.append(...nodes); state = "ready"; }
        else { state = "failed"; if (btn) btn.hidden = true; }
      }
      while (state === "loading") await new Promise((r) => setTimeout(r, 30));
      return state === "ready";
    };
    const open = async () => {
      want = true;
      if (!(await ensure()) || !want) return;
      fit();
      folder.classList.add("is-open");
      if (btn) btn.setAttribute("aria-expanded", "true");
    };
    const close = () => {
      want = false;
      folder.classList.remove("is-open");
      if (btn) btn.setAttribute("aria-expanded", "false");
    };
    folder.addEventListener("mouseenter", () => { if (canHover.matches) open(); });
    folder.addEventListener("mouseleave", () => { if (canHover.matches) close(); });
    folder.addEventListener("focusin", (e) => { if (e.target.matches(".folder__title a")) open(); });
    folder.addEventListener("focusout", (e) => { if (!folder.contains(e.relatedTarget)) close(); });
    if (btn) btn.addEventListener("click", () => (folder.classList.contains("is-open") ? close() : open()));
    addEventListener("resize", () => { if (folder.classList.contains("is-open")) fit(); });
  });
  const toast = document.querySelector(".toast");
  let toastTimer;
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-on"), 1800);
  };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch {}
      ta.remove(); return ok;
    }
  };
  const tear = (strip) => {
    if (rm.matches) return;
    const r = strip.getBoundingClientRect();
    const ghost = strip.cloneNode(true);
    ghost.removeAttribute("aria-label");
    ghost.setAttribute("aria-hidden", "true");
    ghost.tabIndex = -1;
    ghost.classList.add("strip-ghost");
    const dir = Math.random() < 0.5 ? -1 : 1;
    Object.assign(ghost.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    ghost.style.setProperty("--rot1", dir * 6 + "deg");
    ghost.style.setProperty("--rot2", dir * (40 + Math.random() * 50) + "deg");
    ghost.style.setProperty("--dx", dir * (30 + Math.random() * 60) + "px");
    document.body.appendChild(ghost);
    ghost.addEventListener("animationend", () => ghost.remove());
    strip.classList.add("is-gone");
    strip.setAttribute("aria-disabled", "true");
    setTimeout(() => {
      strip.classList.remove("is-gone");
      strip.classList.add("is-regrow");
      strip.removeAttribute("aria-disabled");
      strip.addEventListener("animationend", () => strip.classList.remove("is-regrow"), { once: true });
    }, 2800);
  };
  document.querySelectorAll(".strip").forEach((strip) => {
    strip.addEventListener("click", async () => {
      if (strip.getAttribute("aria-disabled") === "true") return;
      const { action, value, toast: msg } = strip.dataset;
      if (action === "open") {
        window.open(value, "_blank", "noopener");
        tear(strip);
        showToast(msg);
      } else if (action === "copy") {
        const ok = await copy(value);
        tear(strip);
        showToast(ok ? msg : value);
      } else {
        let ok = false;
        try { ok = (await fetch(value, { method: "HEAD" })).ok; } catch {}
        if (!ok) { showToast("Resume coming soon"); return; }
        const a = document.createElement("a");
        a.href = value; a.download = "Tammy-Li-Resume.pdf";
        document.body.appendChild(a); a.click(); a.remove();
        tear(strip);
        showToast(msg);
      }
    });
  });
})();

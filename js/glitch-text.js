/* ==========================================================================
   glitch-text.js — vanilla port of React Bits <GlitchText /> (JS + CSS variant).
   Any element with [data-glitch] gets the effect; its text is kept for screen
   readers. Options come from data attributes (defaults in brackets):
     data-glitch="slices|rgb|scan|noise"  [slices]
     data-glitch-trigger="always|hover|click" [always]
     data-glitch-speed [0.5]  data-glitch-intensity [0.5]  data-glitch-offset [10]
     data-glitch-skew [0]     data-glitch-flicker ("true")  data-glitch-burst [0.6]
     data-glitch-colors="#a,#b" [#ff0000,#00ffff]  data-glitch-shadows="false"
     data-glitch-hover-burst  (site extra: a short, strong jolt when hovered)
     data-glitch-intro        (site extra: a jolt as soon as it is on screen)
   Also exposed as window.GlitchText(el, opts).
   ========================================================================== */
(() => {
  const MODES = ["slices", "rgb", "scan", "noise"];
  const GLYPHS = "#%&@$?<>/\\=+*~^!";
  const SLICE_STOPS = [[20, 50], [10, 60], [15, 55], [25, 35], [30, 40], [40, 20], [10, 60], [15, 55], [25, 35], [30, 40], [20, 50],
    [10, 60], [15, 55], [25, 35], [30, 40], [40, 20], [20, 50], [10, 60], [15, 55], [25, 35], [30, 40]];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const bandAt = (u) => {
    const x = clamp(u, 0, 1) * (SLICE_STOPS.length - 1);
    const i = Math.min(SLICE_STOPS.length - 2, Math.floor(x)), f = x - i;
    const [t0, b0] = SLICE_STOPS[i], [t1, b1] = SLICE_STOPS[i + 1];
    return [t0 + (t1 - t0) * f, b0 + (b1 - b0) * f];
  };
  const pingPong = (time, period) => { const p = (time / period) % 2; return p < 1 ? 1 - p : p - 1; };
  const fitBand = (top, bottom) => { const t = clamp(top, 0, 100), b = clamp(bottom, 0, 100); return t + b >= 100 ? [0, 100] : [t, b]; };
  const makeEvent = (now, ms) => {
    const r = Math.random, sign = () => (r() < 0.5 ? -1 : 1);
    return { until: now + ms * (1 + Math.floor(r() * 3)), aTop: r() * 80, aHeight: 5 + r() * 22, bTop: r() * 85, bHeight: 3 + r() * 14,
      ax: sign() * (1.3 + r() * 1.5), bx: sign() * (1.1 + r() * 1.2), ay: (r() - 0.5) * 0.5, by: (r() - 0.5) * 0.5, skew: sign() * (0.4 + r() * 0.6), fresh: true };
  };
  const stepLength = (speed) => 70 * Math.sqrt(Math.max(0.05, speed) / 0.5);
  const escHTML = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function GlitchText(root, o = {}) {
    const s = {
      speed: 0.5, intensity: 0.5, offset: 10, skew: 0, flicker: false, enableShadows: true,
      shadowColors: ["#ff0000", "#00ffff"], burstDuration: 0.6, mode: "slices", trigger: "always", hoverBurst: false, intro: false, ...o,
    };
    const mode = MODES.includes(s.mode) ? s.mode : "slices";
    const trigger = ["hover", "click"].includes(s.trigger) ? s.trigger : "always";
    const text = root.textContent.trim();
    const t = escHTML(text);

    root.classList.add("glitch", `glitch--${mode}`);
    root.style.setProperty("--glitch-color-a", s.enableShadows ? s.shadowColors[0] : "currentColor");
    root.style.setProperty("--glitch-color-b", s.enableShadows ? s.shadowColors[1] : "currentColor");
    const chars = mode === "noise" ? Array.from(text) : null;
    root.innerHTML =
      (chars ? `<span class="glitch__text" aria-hidden="true">${chars.map((c) => `<span class="glitch__char">${escHTML(c)}</span>`).join("")}</span><span class="glitch__sr">${t}</span>`
             : `<span class="glitch__text">${t}</span>`) +
      `<span class="glitch__slice glitch__slice--b" aria-hidden="true">${t}</span><span class="glitch__slice glitch__slice--a" aria-hidden="true">${t}</span>`;
    const cells = [...root.querySelectorAll(".glitch__char")];

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const written = {}, swaps = new Map();
    let raf = 0, last = 0, clock = 0, visible = true, hovering = false, burstStart = 0, burstEnd = 0, nextStep = 0, event = null, alpha = 1, jitter = [1, 1, 0, 0];

    const write = (n, v) => { if (written[n] === v) return; written[n] = v; root.style.setProperty(n, v); };
    const rest = () => {
      write("--glitch-a-top", "0%"); write("--glitch-a-bottom", "100%"); write("--glitch-b-top", "0%"); write("--glitch-b-bottom", "100%");
      write("--glitch-a-x", "0px"); write("--glitch-a-y", "0px"); write("--glitch-b-x", "0px"); write("--glitch-b-y", "0px");
      write("--glitch-a-shadow", "none"); write("--glitch-b-shadow", "none"); write("--glitch-skew", "0deg"); write("--glitch-alpha", "1"); write("--glitch-split", "0");
      swaps.forEach((_, i) => cells[i].removeAttribute("data-glyph")); swaps.clear(); event = null;
    };
    const isActive = (now) => !reduce && visible && (trigger === "always" || (trigger === "hover" && hovering) || now < burstEnd);
    const swap = (i, now, ms) => {
      const cell = cells[i]; if (!cell || cell.textContent === " ") return;
      cell.setAttribute("data-glyph", GLYPHS[Math.floor(Math.random() * GLYPHS.length)]);
      cell.style.setProperty("--glitch-glyph", s.enableShadows ? s.shadowColors[i % 2] : "currentColor");
      swaps.set(i, now + ms * (1 + Math.floor(Math.random() * 3)));
    };
    const step = (now, power) => {
      const ms = stepLength(s.speed);
      if (event && now >= event.until) event = null;
      if (!event && Math.random() < power * power * 0.35) event = makeEvent(now, ms);
      jitter = [0.6 + Math.random() * 0.8, 0.6 + Math.random() * 0.8, Math.random() * 2 - 1, Math.random() * 2 - 1];
      alpha = s.flicker && Math.random() < 0.04 + 0.16 * power ? 0.45 + Math.random() * 0.35 : 1;
      if (cells.length) {
        swaps.forEach((until, i) => { if (now < until) return; cells[i].removeAttribute("data-glyph"); swaps.delete(i); });
        const chance = 0.01 + 0.16 * power * power;
        cells.forEach((_, i) => { if (Math.random() < (swaps.has(i) ? 0.35 : chance)) swap(i, now, ms); });
        if (event?.fresh) { const st = Math.floor(Math.random() * cells.length), run = 2 + Math.floor(Math.random() * 3); for (let k = 0; k < run; k++) swap((st + k) % cells.length, now, ms); }
      }
      if (event) event.fresh = false;
      nextStep = now + ms * (0.7 + Math.random() * 0.6);
    };
    const frame = (now) => {
      raf = 0;
      if (!isActive(now)) { rest(); last = 0; return; }
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; clock += dt;
      const bursting = now < burstEnd;
      const burstLeft = bursting ? 1 - ((now - burstStart) / Math.max(1, burstEnd - burstStart)) * 0.55 : 0;
      const power = Math.max(clamp(s.intensity, 0, 1), burstLeft);
      if (now >= nextStep) step(now, power);
      const live = event && now < event.until ? event : null;
      const scale = 0.4 + 1.2 * power, off = Math.max(0, s.offset), pace = Math.max(0.05, s.speed);
      let a = [0, 100], b = [0, 100], ax = 0, ay = 0, bx = 0, by = 0, split = 0;
      if (mode === "slices") {
        a = bandAt(pingPong(clock, 3 * pace)); b = bandAt(pingPong(clock, 2 * pace)); ax = off * scale; bx = -off * scale;
        if (live) { a = [live.aTop, 100 - live.aTop - live.aHeight]; b = [live.bTop, 100 - live.bTop - live.bHeight]; ax = off * scale * live.ax; bx = off * scale * live.bx; ay = off * live.ay; by = off * live.by; }
      } else if (mode === "rgb") {
        const spread = off * (0.22 + 0.45 * power);
        ax = spread * jitter[0]; bx = -spread * jitter[1]; ay = off * 0.06 * jitter[2]; by = off * 0.06 * jitter[3];
        if (live) { ax = off * scale * Math.abs(live.ax); bx = -off * scale * Math.abs(live.bx); ay = off * live.ay; by = off * live.by; }
        split = s.enableShadows ? 0.9 : 0.4;
      } else if (mode === "scan") {
        const pass = 2.4 * pace, cycle = pass * (1 + (1 - power) * 1.2), local = clock % cycle, height = 9 + 9 * power;
        if (local < pass) {
          const dir = Math.floor(clock / cycle) % 2 ? -1 : 1;
          const center = -height + (local / pass) * (100 + 2 * height), trail = center - height * 1.5, thin = height * 0.35;
          a = [center - height / 2, 100 - (center + height / 2)]; b = [trail - thin / 2, 100 - (trail + thin / 2)];
          ax = off * scale * 1.5 * dir * (0.75 + 0.25 * Math.sin(clock * 23)); bx = -ax * 0.5;
        }
        if (live) { b = [live.bTop, 100 - live.bTop - live.bHeight]; bx = off * scale * live.bx * 1.4; }
      }
      a = fitBand(a[0], a[1]); b = fitBand(b[0], b[1]);
      const shadows = s.enableShadows && mode !== "rgb";
      write("--glitch-a-top", `${a[0].toFixed(2)}%`); write("--glitch-a-bottom", `${a[1].toFixed(2)}%`);
      write("--glitch-b-top", `${b[0].toFixed(2)}%`); write("--glitch-b-bottom", `${b[1].toFixed(2)}%`);
      write("--glitch-a-x", `${ax.toFixed(2)}px`); write("--glitch-a-y", `${ay.toFixed(2)}px`);
      write("--glitch-b-x", `${bx.toFixed(2)}px`); write("--glitch-b-y", `${by.toFixed(2)}px`);
      write("--glitch-a-shadow", shadows ? `${(-ax / 2).toFixed(2)}px 0 ${s.shadowColors[0]}` : "none");
      write("--glitch-b-shadow", shadows ? `${(-bx / 2).toFixed(2)}px 0 ${s.shadowColors[1]}` : "none");
      write("--glitch-skew", `${(live ? s.skew * live.skew : 0).toFixed(2)}deg`);
      write("--glitch-alpha", alpha.toFixed(2)); write("--glitch-split", String(split));
      raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (raf || !isActive(performance.now())) return; last = 0; raf = requestAnimationFrame(frame); };
    const burst = (secs = s.burstDuration) => {
      const now = performance.now();
      burstStart = now; burstEnd = now + Math.max(0.1, secs) * 1000;
      event = makeEvent(now, stepLength(s.speed)); nextStep = now; wake();
    };

    if (trigger === "hover") {
      root.addEventListener("pointerenter", () => { hovering = true; wake(); });
      root.addEventListener("pointerleave", () => { hovering = false; });
    }
    if (trigger === "click") root.addEventListener("click", () => burst());
    if (s.hoverBurst) root.addEventListener("pointerenter", () => burst());
    let introDone = !s.intro;
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !introDone) { introDone = true; burst(s.burstDuration * 1.6); }
      if (visible) wake();
    }).observe(root);
    rest(); wake();
    return { burst };
  }
  window.GlitchText = GlitchText;

  const num = (v, d) => (v == null || v === "" || isNaN(+v) ? d : +v);
  const init = () => document.querySelectorAll("[data-glitch]").forEach((el, k) => {
    const d = el.dataset;
    const o = {
      mode: d.glitch || "slices", trigger: d.glitchTrigger || "always",
      speed: num(d.glitchSpeed, 0.5), intensity: num(d.glitchIntensity, 0.5), offset: num(d.glitchOffset, 10), skew: num(d.glitchSkew, 0),
      flicker: d.glitchFlicker === "true", burstDuration: num(d.glitchBurst, 0.6), enableShadows: d.glitchShadows !== "false",
      hoverBurst: "glitchHoverBurst" in d, intro: "glitchIntro" in d,
    };
    if (d.glitchColors) o.shadowColors = d.glitchColors.split(",").map((c) => c.trim());
    GlitchText(el, o);
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

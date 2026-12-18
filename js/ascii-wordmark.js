/* ==========================================================================
   ascii-wordmark.js — hover effect for the giant footer wordmark.
   A plain-canvas take on React Bits' GradientASCII: on hover the letters turn
   into a glowing gradient made of mono characters ( =+xX0S8#@ ). Brighter parts
   use denser characters, the light drifts, characters flicker, and the ones
   under the cursor scramble and settle back. A click sends a scramble wave.
   Runs only while hovered (plus a short fade-out); desktop/mouse only.
   ========================================================================== */
(() => {
  const wm = document.querySelector("[data-wordmark]");
  if (!wm || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const CHARS = " =+xX0S8#@";
  const N = CHARS.length;
  const CELL_H = 13;                       // px height of a character cell
  const CELL_W = Math.round(CELL_H * 0.62);
  const RAMP = ["#5a1a08", "#c2360f", "#ff5a1f", "#ff8a45", "#ffc48a", "#fff3e6"]; // dim → bright
  const TRAIL_LIFE = 0.7, CLICK_LIFE = 1.2;

  const canvas = document.createElement("canvas");
  canvas.className = "wordmark__ascii";
  canvas.setAttribute("aria-hidden", "true");
  wm.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  let W = 0, H = 0, dpr = 1, cols = 0, rows = 0;
  let cover = null;          // per-cell coverage of the letters (0..1)
  let fill = null;           // canvas: the letters filled with a dim gradient (drawn under the characters)
  let raf = 0, last = 0, t = 0, active = false, amount = 0, intro = 0;
  const trail = [], clicks = [];
  let seed = null;           // per-cell random numbers

  // Paint the letters exactly where the DOM draws them: one glyph per letter span, fitted to its box,
  // sitting on the span's real baseline (found with a zero-size inline marker).
  function buildMask() {
    const r = wm.getBoundingClientRect();
    W = Math.round(r.width); H = Math.round(r.height);
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    cols = Math.ceil(W / CELL_W); rows = Math.ceil(H / CELL_H);

    const cs = getComputedStyle(wm);
    const fs = parseFloat(cs.fontSize);
    const ls = parseFloat(cs.letterSpacing) || 0;
    const m = document.createElement("canvas");
    m.width = W; m.height = H;
    const mc = m.getContext("2d");
    mc.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    try { mc.fontStretch = "condensed"; } catch (e) { /* older engines: width is fitted below anyway */ }
    mc.fillStyle = "#fff"; mc.textBaseline = "alphabetic";
    wm.querySelectorAll(".ch > span").forEach((s) => {
      const ch = s.textContent; if (!ch.trim()) return;
      const box = s.getBoundingClientRect();
      const mark = document.createElement("i");
      mark.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      s.appendChild(mark);
      const base = mark.getBoundingClientRect().bottom - r.top;
      mark.remove();
      const adv = mc.measureText(ch).width;
      const target = box.width - ls;   // the span box already includes the (negative) letter-spacing
      mc.save();
      mc.translate(box.left - r.left, base);
      mc.scale(target / Math.max(1, adv), 1);
      mc.fillText(ch, 0, 0);
      mc.restore();
    });

    // coverage per cell: shrink the mask to the cell grid and read it once
    const g = document.createElement("canvas"); g.width = cols; g.height = rows;
    const gc = g.getContext("2d", { willReadFrequently: true });
    gc.imageSmoothingQuality = "high";
    gc.drawImage(m, 0, 0, cols * CELL_W, rows * CELL_H, 0, 0, cols, rows);
    const px = gc.getImageData(0, 0, cols, rows).data;
    cover = new Float32Array(cols * rows);
    for (let i = 0; i < cover.length; i++) cover[i] = px[i * 4 + 3] / 255;
    seed = new Float32Array(cols * rows * 2);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();

    // dim gradient body of the letters (the "gradient behind the characters")
    fill = document.createElement("canvas"); fill.width = W * dpr; fill.height = H * dpr;
    const fc = fill.getContext("2d");
    fc.scale(dpr, dpr);
    fc.drawImage(m, 0, 0);
    fc.globalCompositeOperation = "source-in";
    const lg = fc.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, "rgba(255,150,90,.34)"); lg.addColorStop(.55, "rgba(232,70,26,.26)"); lg.addColorStop(1, "rgba(120,34,10,.16)");
    fc.fillStyle = lg; fc.fillRect(0, 0, W, H);
  }

  // brightness of the light at a cell: a glow that drifts across the word, brightest near the cursor
  function field(x, y, mx, my) {
    const xn = x / cols, yn = y / rows;
    const drift = 0.5 + 0.5 * Math.sin(xn * 6.2 + t * 0.9) * Math.cos(yn * 4.1 - t * 0.7);
    const sweep = Math.exp(-Math.pow((xn - (0.5 + 0.42 * Math.sin(t * 0.35))) / 0.32, 2));
    let v = 0.18 + 0.42 * (1 - yn) + 0.22 * drift + 0.25 * sweep;
    if (mx > -1) { const dx = (x - mx) / (cols * 0.12), dy = (y - my) / (rows * 0.5); v += 0.45 * Math.exp(-(dx * dx + dy * dy)); }
    return Math.min(1, Math.max(0, v));
  }

  let mouse = { x: -9, y: -9 };
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    if (!reduce) t += dt;
    amount += ((active ? 1 : 0) - amount) * Math.min(1, dt * (active ? 9 : 6));
    intro = active ? Math.min(1, intro + dt / 0.55) : intro;
    trail.forEach((p) => (p.age += dt)); while (trail.length && trail[trail.length - 1].age > TRAIL_LIFE) trail.pop();
    clicks.forEach((c) => (c.age += dt)); while (clicks.length && clicks[clicks.length - 1].age > CLICK_LIFE) clicks.pop();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    canvas.style.opacity = amount.toFixed(3);
    wm.style.setProperty("--ascii", amount.toFixed(3));
    if (amount < 0.01 && !active) { last = 0; intro = 0; return; }

    ctx.drawImage(fill, 0, 0, W, H);
    ctx.font = `500 ${CELL_H - 1}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";

    const mx = mouse.x / CELL_W, my = mouse.y / CELL_H;
    const tick = Math.floor(t * 9);
    // group draws by colour (6 buckets) so fillStyle changes stay few
    const buckets = RAMP.map(() => []);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x, c = cover[i];
        if (c < 0.4) continue;
        const r1 = seed[i * 2], r2 = seed[i * 2 + 1];
        let v = field(x, y, mx, my) * (0.75 + 0.25 * c);
        // flicker: now and then a cell swaps brightness with a neighbour
        if (!reduce && ((r1 * 97 + tick) % 23) < 1) v = Math.min(1, v + (r2 - 0.5) * 0.5);
        if (r1 > 0.92 - v * 0.2) continue;               // density: dimmer areas leave a few gaps
        let k = Math.max(1, Math.round(Math.pow(v, 0.8) * (N - 1)));
        // scramble: cursor trail, click waves, and the decode-in when the hover starts
        let s = 1 - intro;
        for (const p of trail) { const dx = (x - p.x) / 5.5, dy = (y - p.y) / 3.2; const e = Math.exp(-(dx * dx + dy * dy)); if (e > 0.02) s = Math.max(s, e * (1 - p.age / TRAIL_LIFE) ** 2); }
        for (const cl of clicks) { const d = Math.hypot((x - cl.x) / 1.7, y - cl.y); const ring = cl.age * 55; const e = Math.exp(-(((d - ring) / 3) ** 2)) * (1 - cl.age / CLICK_LIFE) ** 2; if (e > s) s = e; }
        if (s > 0.02 && Math.random() < s * 1.2) k = 1 + Math.floor(Math.random() * (N - 1));
        const col = Math.min(RAMP.length - 1, Math.floor(v * RAMP.length));
        buckets[col].push(x, y, k);
      }
    }
    buckets.forEach((b, ci) => {
      if (!b.length) return;
      ctx.fillStyle = RAMP[ci];
      for (let j = 0; j < b.length; j += 3) ctx.fillText(CHARS[b[j + 2]], b[j] * CELL_W + CELL_W / 2, b[j + 1] * CELL_H + CELL_H / 2);
    });
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  wm.addEventListener("pointerenter", () => {
    if (!active) { buildMask(); intro = reduce ? 1 : 0; }
    active = true; wake();
  });
  wm.addEventListener("pointerleave", () => { active = false; mouse = { x: -9999, y: -9999 }; wake(); });
  wm.addEventListener("pointermove", (e) => {
    const r = wm.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (reduce) return;
    const p = { x: mouse.x / CELL_W, y: mouse.y / CELL_H, age: 0 };
    const h = trail[0];
    if (!h || Math.hypot(p.x - h.x, p.y - h.y) > 1.2) { trail.unshift(p); trail.length = Math.min(trail.length, 24); }
  }, { passive: true });
  wm.addEventListener("pointerdown", (e) => {
    if (reduce) return;
    const r = wm.getBoundingClientRect();
    clicks.unshift({ x: (e.clientX - r.left) / CELL_W, y: (e.clientY - r.top) / CELL_H, age: 0 });
    clicks.length = Math.min(clicks.length, 4); wake();
  });
  addEventListener("resize", () => { if (active) buildMask(); }, { passive: true });
})();

/* ==========================================================================
   masonry.js — plain-JS port of React Bits <Masonry /> (JS + CSS variant).
   Shortest-column packing on absolutely placed tiles, springs that move tiles
   in and between places, blur-to-focus reveal on scroll, hover zoom + caption,
   drag-to-reorder with the mouse (the grid reflows round the tile), and a
   lightbox that grows out of the tile (arrows / swipe / Esc).

   Usage:  <div data-masonry="weddingPhotos"></div>   (key into window.SITE)
   Items:  { img, full?, w, h, title?, description? }
   Options via data attributes: data-column-width, data-gap, data-radius.
   ========================================================================== */
(() => {
  const EASE = "cubic-bezier(0.2, 0.9, 0.2, 1)";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (t = "") => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ICON = {
    close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
  };

  function Masonry(root, items, opt = {}) {
    const S = {
      columnWidth: 240, gap: 12, radius: 12, stagger: 0.05, duration: 0.6, bounce: 0.15,
      minColumns: 2, ...opt,
    };
    root.classList.add("masonry");
    root.dataset.hover = "zoom";
    root.setAttribute("role", "list");
    root.style.setProperty("--masonry-radius", `${S.radius}px`);

    let order = items.map((_, i) => i);
    const springs = items.map(() => ({ x: 0, y: 0, s: 1, vx: 0, vy: 0, vs: 0, tx: 0, ty: 0, w: 0, h: 0, shown: false, dragging: false, reveal: 1, start: 0 }));
    let width = 0, raf = 0, last = 0;

    /* ---------- tiles ---------- */
    const nodes = items.map((it, i) => {
      const el = document.createElement("div");
      el.className = "masonry__item";
      el.setAttribute("role", "listitem");
      el.style.opacity = "0";
      el.innerHTML = `
        <button class="masonry__card" type="button" aria-label="${esc(it.title || "Open photo")}">
          <span class="masonry__media" data-media>
            <img class="masonry__image" alt="${esc(it.title || "")}" draggable="false" decoding="async" loading="lazy" />
            ${it.title || it.description ? `<span class="masonry__caption">${it.title ? `<span class="masonry__title">${esc(it.title)}</span>` : ""}${it.description ? `<span class="masonry__text">${esc(it.description)}</span>` : ""}</span>` : ""}
          </span>
        </button>`;
      const img = el.querySelector("img");
      img.onload = img.onerror = () => { img.dataset.loaded = ""; loaded.add(i); if (waiting.has(i)) request(i); };
      img.src = it.img;
      root.appendChild(el);
      return el;
    });
    const loaded = new Set(), waiting = new Set(), pending = new Set();
    let flushRaf = 0;

    /* ---------- layout ---------- */
    const grid = () => {
      const count = Math.max(S.minColumns, Math.floor((width + S.gap) / (S.columnWidth + S.gap)));
      return { count, size: (width - S.gap * (count - 1)) / count };
    };
    const aspect = (i) => (items[i].h && items[i].w ? items[i].h / items[i].w : 1);
    const pack = (list, extra) => {
      const g = grid(), heights = new Array(g.count).fill(0), out = [];
      const put = (i, commit) => {
        let col = 0, top = Infinity;
        heights.forEach((h, c) => { if (h < top - 0.5) { top = h; col = c; } });
        const w = g.size, h = w * aspect(i);
        if (commit) heights[col] = top + h + S.gap;
        return { x: Math.round(col * (g.size + S.gap)), y: Math.round(top), w, h };
      };
      if (extra !== undefined) { // slots the dragged tile could drop into
        for (let k = 0; k <= list.length; k++) {
          const p = put(extra, false); out.push({ x: p.x + p.w / 2, y: p.y + p.h / 2 });
          if (k < list.length) put(list[k], true);
        }
        return out;
      }
      list.forEach((i) => out.push({ i, ...put(i, true) }));
      return { tiles: out, height: Math.max(0, Math.max(...heights) - S.gap) };
    };

    const layout = () => {
      if (!width) return;
      const { tiles, height } = pack(order);
      tiles.forEach(({ i, x, y, w, h }) => {
        const sp = springs[i], el = nodes[i];
        if (sp.shown && Math.abs(sp.w - w) > 0.5 && !reduced()) sp.s *= sp.w / w;
        sp.tx = x; sp.ty = y; sp.w = w; sp.h = h;
        el.style.width = `${w}px`; el.style.height = `${h}px`;
        if (!sp.shown) { sp.x = x; sp.y = y; el.style.transform = `translate3d(${x}px,${y}px,0)`; }
        else if (reduced() && !sp.dragging) { sp.x = x; sp.y = y; sp.s = 1; paint(i); }
      });
      root.style.height = `${height}px`;
      kick();
    };

    /* ---------- springs ---------- */
    const paint = (i) => {
      const sp = springs[i], el = nodes[i];
      el.style.transform = `translate3d(${sp.x}px,${sp.y}px,0) scale(${sp.s})`;
      if (sp.reveal < 1) {
        const e = 1 - Math.pow(1 - Math.max(0, sp.reveal), 3);
        el.style.opacity = String(e);
        el.style.filter = sp.blur ? `blur(${((1 - e) * 12).toFixed(2)}px)` : "";
      } else if (el.style.opacity !== "") { el.style.opacity = ""; el.style.filter = ""; }
    };
    const frame = (now) => {
      raf = 0;
      const dtAll = clamp((now - last) / 1000, 0, 1 / 20); last = now;
      const w = (Math.PI * 2) / S.duration, z = clamp(1 - S.bounce, 0.1, 1);
      const steps = Math.max(1, Math.ceil(dtAll / (1 / 240))), dt = dtAll / steps;
      let active = false;
      springs.forEach((sp, i) => {
        if (!sp.shown) return;
        if (sp.dragging) { paint(i); return; }
        if (now < sp.start) { active = true; return; }
        for (let k = 0; k < steps; k++) {
          sp.vx += (-w * w * (sp.x - sp.tx) - 2 * z * w * sp.vx) * dt;
          sp.vy += (-w * w * (sp.y - sp.ty) - 2 * z * w * sp.vy) * dt;
          sp.vs += (-w * w * (sp.s - 1) - 2 * z * w * sp.vs) * dt;
          sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.s += sp.vs * dt;
        }
        const rest = Math.abs(sp.x - sp.tx) < 0.05 && Math.abs(sp.y - sp.ty) < 0.05 && Math.abs(sp.s - 1) < 5e-4 &&
          Math.abs(sp.vx) + Math.abs(sp.vy) < 0.05 && Math.abs(sp.vs) < 1e-3;
        if (rest) { sp.x = sp.tx; sp.y = sp.ty; sp.s = 1; sp.vx = sp.vy = sp.vs = 0; } else active = true;
        if (sp.reveal < 1) { sp.reveal = clamp((now - sp.start) / (S.duration * 1000), 0, 1); if (sp.reveal < 1) active = true; }
        paint(i);
      });
      if (active) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (raf) return; last = performance.now(); raf = requestAnimationFrame(frame); };

    /* ---------- reveal on scroll ---------- */
    const flush = () => {
      flushRaf = 0;
      const batch = [...pending].filter((i) => !springs[i].shown); pending.clear();
      batch.sort((a, b) => springs[a].ty - springs[b].ty || springs[a].tx - springs[b].tx);
      const now = performance.now(), still = reduced();
      batch.forEach((i, rank) => {
        const sp = springs[i];
        sp.shown = true; sp.blur = !still;
        if (still) { sp.x = sp.tx; sp.y = sp.ty; sp.s = 1; sp.reveal = 1; paint(i); return; }
        sp.x = sp.tx; sp.y = sp.ty + 60 + Math.min(sp.h, 280) * 0.35; sp.s = 0.96;
        sp.vx = sp.vy = sp.vs = 0; sp.reveal = 0; sp.start = now + rank * S.stagger * 1000;
        paint(i);
      });
      kick();
    };
    const request = (i) => {
      if (springs[i].shown) return;
      if (!loaded.has(i)) { waiting.add(i); setTimeout(() => { if (waiting.has(i)) { loaded.add(i); request(i); } }, 2500); return; }
      waiting.delete(i); pending.add(i);
      if (!flushRaf) flushRaf = requestAnimationFrame(flush);
    };
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      request(nodes.indexOf(e.target)); io.unobserve(e.target);
    }), { rootMargin: "0px 0px -6% 0px" });

    /* ---------- drag to reorder (mouse only) ---------- */
    let drag = null, suppress = false;
    const move = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const sp = springs[drag.i];
      if (!drag.active) {
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6 || !sp.shown) return;
        drag.active = true; sp.dragging = true; sp.vx = sp.vy = sp.vs = 0;
        nodes[drag.i].dataset.dragging = ""; root.dataset.dragging = "";
      }
      const r = root.getBoundingClientRect();
      sp.x = e.clientX - r.left - drag.ox; sp.y = e.clientY - r.top - drag.oy; sp.s = 1;
      paint(drag.i); kick();
      const others = order.filter((k) => k !== drag.i), slots = pack(others, drag.i);
      const cx = sp.x + sp.w / 2, cy = sp.y + sp.h / 2, cur = order.indexOf(drag.i);
      let best = cur, near = Math.hypot(slots[cur].x - cx, slots[cur].y - cy);
      const thr = near * 0.8 - 6;
      slots.forEach((s, k) => { const d = Math.hypot(s.x - cx, s.y - cy); if (d < near && d < thr) { near = d; best = k; } });
      if (best === cur) return;
      others.splice(best, 0, drag.i); order = others; layout();
    };
    const end = () => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end);
      const d = drag; drag = null;
      if (!d?.active) return;
      springs[d.i].dragging = false;
      delete nodes[d.i].dataset.dragging; delete root.dataset.dragging;
      suppress = true; setTimeout(() => (suppress = false), 0);
      kick();
    };
    nodes.forEach((el, i) => {
      const card = el.querySelector(".masonry__card");
      card.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || e.pointerType === "touch" || box) return;
        const r = root.getBoundingClientRect(), sp = springs[i];
        drag = { i, pid: e.pointerId, sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left - sp.x, oy: e.clientY - r.top - sp.y, active: false };
        addEventListener("pointermove", move); addEventListener("pointerup", end); addEventListener("pointercancel", end);
      });
      card.addEventListener("click", (e) => { e.preventDefault(); if (!suppress) open(i); });
    });

    /* ---------- lightbox ---------- */
    let box = null, at = -1, busy = false;
    const rectOf = (i) => nodes[i].querySelector("[data-media]").getBoundingClientRect();
    const fit = (i) => {
      const a = aspect(i), pad = innerWidth < 640 ? 16 : 72, room = items[i].title || items[i].description ? 64 : 0;
      let w = Math.max(40, innerWidth - pad * 2), h = w * a;
      const maxH = Math.max(40, innerHeight - pad * 2 - room);
      if (h > maxH) { h = maxH; w = h / a; }
      return { left: (innerWidth - w) / 2, top: (innerHeight - room - h) / 2, width: w, height: h, room };
    };
    const fill = (i) => {
      const it = items[i], f = fit(i), img = box.querySelector("[data-box-image]");
      img.src = it.img; img.alt = it.title || "";
      if (it.full) { const big = new Image(); big.src = it.full; big.decode().then(() => { if (at === i) img.src = it.full; }).catch(() => {}); }
      Object.assign(img.style, { left: `${f.left}px`, top: `${f.top}px`, width: `${f.width}px`, height: `${f.height}px` });
      const cap = box.querySelector("[data-box-caption]");
      cap.style.top = `${f.top + f.height + 18}px`;
      cap.innerHTML = `${it.title ? `<span>${esc(it.title)}</span>` : ""}${it.description ? `<span class="masonry-lightbox__muted">${esc(it.description)}</span>` : ""}<span class="masonry-lightbox__muted">${at + 1} / ${items.length}</span>`;
      box.setAttribute("aria-label", it.title || "Photo");
      [order[(order.indexOf(i) + 1) % order.length], order[(order.indexOf(i) - 1 + order.length) % order.length]]
        .forEach((k) => { new Image().src = items[k].full || items[k].img; });
    };
    const open = (i) => {
      if (box) return;
      box = document.createElement("div");
      box.className = "masonry-lightbox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
      box.innerHTML = `<div class="masonry-lightbox__backdrop" data-box-backdrop></div>
        <img class="masonry-lightbox__image" data-box-image draggable="false" alt="" />
        <div class="masonry-lightbox__caption" data-box-fade data-box-caption></div>
        <button type="button" class="masonry-lightbox__button masonry-lightbox__close" data-box-fade data-close aria-label="Close">${ICON.close}</button>
        <button type="button" class="masonry-lightbox__button masonry-lightbox__prev" data-box-fade data-prev aria-label="Previous">${ICON.prev}</button>
        <button type="button" class="masonry-lightbox__button masonry-lightbox__next" data-box-fade data-next aria-label="Next">${ICON.next}</button>`;
      document.body.appendChild(box);
      at = i; fill(i);
      nodes[i].dataset.hidden = "";
      document.documentElement.classList.add("masonry-lock");
      window.__lenis?.stop();
      const img = box.querySelector("[data-box-image]"), from = rectOf(i), to = img.getBoundingClientRect();
      if (!reduced()) {
        const sc = from.width / to.width;
        img.animate([{ transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${sc})`, borderRadius: `${S.radius / Math.max(sc, 0.01)}px` },
          { transform: "none", borderRadius: "6px" }], { duration: 520, easing: EASE });
        box.querySelector("[data-box-backdrop]").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: "ease" });
        box.querySelectorAll("[data-box-fade]").forEach((n) => n.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: 560, easing: "ease" }));
      }
      box.querySelector("[data-box-backdrop]").onclick = close;
      img.onclick = close;
      box.querySelector("[data-close]").onclick = close;
      box.querySelector("[data-prev]").onclick = () => step(-1);
      box.querySelector("[data-next]").onclick = () => step(1);
      let sx = null, sy = 0;
      box.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
      box.addEventListener("touchend", (e) => {
        if (sx === null) return;
        const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
      }, { passive: true });
      box.querySelector("[data-close]").focus({ preventScroll: true });
    };
    const step = (d) => {
      if (!box || busy) return;
      delete nodes[at].dataset.hidden;
      const k = order[(order.indexOf(at) + d + order.length) % order.length];
      at = k; nodes[k].dataset.hidden = ""; fill(k);
      box.querySelector("[data-box-image]").animate([{ opacity: 0, transform: "scale(0.97)" }, { opacity: 1, transform: "none" }], { duration: reduced() ? 1 : 320, easing: EASE });
    };
    const close = () => {
      if (!box || busy) return;
      busy = true;
      const b = box, i = at, img = b.querySelector("[data-box-image]");
      const done = () => {
        b.remove(); box = null; busy = false; delete nodes[i].dataset.hidden;
        document.documentElement.classList.remove("masonry-lock"); window.__lenis?.start();
        nodes[i].querySelector(".masonry__card").focus({ preventScroll: true });
      };
      const r = rectOf(i);
      if (reduced() || !r.width) return done();
      const cur = img.getBoundingClientRect(), sc = r.width / cur.width;
      const a = img.animate([{ transform: "none", borderRadius: "6px" },
        { transform: `translate(${r.left - cur.left}px,${r.top - cur.top}px) scale(${sc})`, borderRadius: `${S.radius / Math.max(sc, 0.01)}px` }],
        { duration: 380, easing: EASE, fill: "forwards" });
      b.querySelector("[data-box-backdrop]").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
      b.querySelectorAll("[data-box-fade]").forEach((n) => n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }));
      a.finished.then(done, done);
    };
    addEventListener("keydown", (e) => {
      if (!box) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    });

    /* ---------- go ---------- */
    new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width);
      if (w === width) return;
      width = w; layout();
    }).observe(root);
    width = Math.round(root.getBoundingClientRect().width);
    layout();
    nodes.forEach((n) => io.observe(n));
  }

  // "Show all photos": the home section starts clipped and opens to the full grid
  document.querySelectorAll("[data-wed-more]").forEach((btn) => {
    const clip = btn.closest("section").querySelector("[data-wed-clip]");
    btn.addEventListener("click", () => {
      clip.style.maxHeight = `${clip.scrollHeight}px`;
      clip.classList.add("is-open");
      btn.parentElement.hidden = true;
      setTimeout(() => { clip.style.maxHeight = "none"; window.ScrollTrigger?.refresh(); }, 950);
    });
  });

  // Built late on purpose: building 50+ tiles is ~0.3 s of main-thread work on a phone, and doing it at
  // load landed right in the middle of the header intro (the nav bar stuttered). So each grid is built when
  // it comes within ~1.5 screens of view, or once the page has settled (after the intro), whichever is first.
  // Its section keeps its height meanwhile (CSS min-height on the empty grid), so nothing below moves.
  document.querySelectorAll("[data-masonry]").forEach((root) => {
    const list = window.SITE && window.SITE[root.dataset.masonry];
    if (!list || !list.length) return;
    const d = root.dataset;
    let built = false;
    const build = () => {
      if (built) return; built = true; io.disconnect(); clearTimeout(timer);
      Masonry(root, list, {
        columnWidth: +d.columnWidth || 240, gap: d.gap ? +d.gap : 12, radius: d.radius ? +d.radius : 12,
        minColumns: 2,
      });
      requestAnimationFrame(() => window.ScrollTrigger?.refresh());
    };
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) build(); }, { rootMargin: "150% 0px" });
    io.observe(root);
    const idle = () => (window.requestIdleCallback ? requestIdleCallback(build, { timeout: 1500 }) : build());
    let timer = 0;
    const later = () => { timer = setTimeout(idle, 4200); };
    if (document.readyState === "complete") later(); else addEventListener("load", later, { once: true });
  });
})();

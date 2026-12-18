/* ==========================================================================
   archive.js — the "every video" page (work.html).
   Each card holds a short muted preview. Hover (desktop) or scroll it to the
   middle of the screen (touch) and a few seconds of the edit play, with a
   timeline bar and running timecode along the bottom of the frame.
   Must load BEFORE main.js (main.js wires the lightbox to [data-play]).
   ========================================================================== */
(() => {
  const S = window.SITE;
  const grid = document.querySelector("[data-arc-grid]");
  if (!grid) return;

  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (t = "") => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pad = (n, l = 2) => String(n).padStart(l, "0");
  const tc = (sec) => { const f = Math.floor(sec * 24); return `${pad(Math.floor(f / 1440))}:${pad(Math.floor(f / 24) % 60)}:${pad(f % 24)}`; };
  // archive.js runs before main.js, so it carries its own copy of the title card.
  const titleCard = (item) => `<div class="tcard"><span class="mono">${esc(item.category)}</span>
    <strong>${esc(item.title)}</strong><span class="mono">${esc(item.client)}</span></div>`;
  const PREVIEW_SECONDS = 5; // hover plays the full 5 s clip (muted), then loops

  /* ---------- Render ---------- */
  document.querySelector("[data-arc-filters]").innerHTML = S.archiveFilters.map((f, i) =>
    `<button class="arc-filter${i ? "" : " is-on"}" role="tab" aria-selected="${!i}" data-filter="${esc(f)}">${esc(f === "Brand Ads" ? "Ad Films" : f)}<sup>${pad(f === "All" ? S.archive.length : S.archive.filter((a) => a.category === f).length)}</sup></button>`).join("");

  const card = (a, i) => {
    const [rw, rh] = String(a.ratio || "16:9").split(":").map(Number);
    const vertical = rh > rw; // 9:16, 4:5, 27:40 … take one column; landscape takes two
    const still = a.poster ? `<img src="${esc(a.poster)}" alt="" loading="lazy" />` : titleCard(a);
    return `
    <article class="arc-card${vertical ? " is-vertical" : ""}" data-cat="${esc(a.category)}" data-play="${i}" data-kind="archive" tabindex="0">
      <div class="arc-inner">
      <div class="arc-frame" data-ar="${rw} / ${rh}" style="aspect-ratio:${rw} / ${rh}">
        ${still}
        ${a.preview ? `<video data-src="${esc(a.preview)}" muted defaultmuted playsinline preload="none" disableremoteplayback></video>` : ""}
        <span class="arc-idx mono">[${pad(i + 1)}]</span>
        <span class="arc-cat mono">${esc(a.category)}</span>
        <span class="arc-cursor mono" aria-hidden="true">▶ Play</span>
        <div class="arc-tl" aria-hidden="true">
          <span class="arc-tl__tc mono"><span data-tc>00:00:00</span>${a.runtime ? ` / ${esc(a.runtime)}` : ""}</span>
          <span class="arc-tl__bar"><i></i></span>
        </div>
      </div>
      <div class="arc-meta">
        <h3>${esc(a.title)}</h3>
        <p class="mono">${esc(a.client)}</p>
      </div>
      </div>
    </article>`;
  };
  // one section per type (Ad Films, Events, …), each with its own masonry grid, so types never mix
  const groups = [];
  S.archive.forEach((a, i) => {
    let g = groups[groups.length - 1];
    if (!g || g.cat !== a.category) groups.push((g = { cat: a.category, items: [] }));
    g.items.push(card(a, i));
  });
  grid.innerHTML = groups.map((g) => `
    <div class="arc-group" data-group="${esc(g.cat)}">
      <header class="arc-group__head"><h2>${esc((S.archiveGroups || {})[g.cat] || g.cat)}</h2></header>
      <div class="arc-group__grid">${g.items.join("")}</div>
    </div>`).join("");

  // Masonry, placed by hand so every section ends on one flat line.
  // For each section it tries a few hundred card orders (the lead cards stay first) and lets a
  // landscape card take one column or two, keeps the arrangement whose columns end most evenly,
  // then stretches the cards at the foot of any column still short by the last few pixels.
  const ROW = 4;
  const LEAD = { "Brand Ads": 4 }; // these stay first, in order
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Shortest-column placement. A wide card lands at the lower of its two columns; the card it
  // would leave a hole under grows down to meet it (its picture crops a little more), so no
  // column ever has a gap in the middle. Returns the cost of that growing.
  // choose=false keeps each item's .col (used to re-place with real heights).
  const pack = (items, cols, choose = true, jitter = false, lead = 0) => {
    const tops = Array(cols).fill(0);
    const last = Array(cols).fill(null);
    let cost = 0;
    items.forEach((p, n) => {
      if (choose) {
        let best = 0, bestTop = Infinity;
        for (let i = 0; i + p.span <= cols; i++) {
          const t = Math.max(...tops.slice(i, i + p.span));
          if (t < bestTop || (jitter && n >= lead && t === bestTop && rand() < 0.5)) { bestTop = t; best = i; }
        }
        p.col = best;
      }
      p.top = Math.max(...tops.slice(p.col, p.col + p.span));
      for (let i = p.col; i < p.col + p.span; i++) {
        const d = p.top - tops[i];
        if (d > 0) {
          const q = last[i];
          if (q && q.span === 1) { q.extra += d; q.h += d; cost += ((d * ROW) / q.fh) ** 2 * 3000; }
          else cost += 1e9; // hole under a wide card or at the very top: unusable arrangement
        }
        tops[i] = p.top + p.h; last[i] = p;
      }
    });
    return cost;
  };

  // Make every column end on the same line: pick the target line that needs the least change,
  // then grow or (a little) shrink the cards at the foot of each column. A card's picture just
  // crops a bit more or less. Returns the cost (0 = already flat); with apply=true it does it.
  const even = (items, cols, apply) => {
    const tops = Array(cols).fill(0);
    items.forEach((p) => { for (let i = p.col; i < p.col + p.span; i++) tops[i] = Math.max(tops[i], p.top + p.h); });
    const foot = (c) => {
      const inCol = items.filter((p) => p.col <= c && c < p.col + p.span).sort((x, y) => x.top - y.top);
      let k = inCol.length; while (k > 0 && inCol[k - 1].span === 1) k--;
      if (k === inCol.length && inCol.length) { // ends with a wide card: it must end all its columns
        const w = inCol[inCol.length - 1];
        const ok = [...Array(w.span)].every((_, i) => tops[w.col + i] === w.top + w.h);
        return { wide: w, ok };
      }
      return { seg: inCol.slice(k) };
    };
    const feet = [...Array(cols)].map((_, c) => foot(c));
    const costAt = (B) => {
      let cost = 0;
      feet.forEach((f, c) => {
        const d = (B - tops[c]) * ROW;
        if (!d) return;
        let base;
        if (f.wide) { if (!f.ok) { cost += 1e9; return; } if (c !== f.wide.col) return; base = f.wide.fh; }
        else { base = f.seg.reduce((s2, p) => s2 + p.fh, 0); if (!base) { cost += 1e9; return; } }
        const r = Math.abs(d) / base;
        if (d < 0 && r > 0.22) { cost += 1e9; return; } // never squash a picture much
        cost += r * r * (d < 0 ? 4500 : 3000);
      });
      return cost;
    };
    let B = 0, cost = Infinity;
    [...new Set(tops)].forEach((t) => { const k = costAt(t); if (k < cost) { cost = k; B = t; } });
    if (apply) {
      const done = new Set();
      feet.forEach((f, c) => {
        const d = B - tops[c];
        if (!d) return;
        if (f.wide) { if (f.ok && !done.has(f.wide)) { done.add(f.wide); f.wide.extra += d; f.wide.h += d; } return; }
        const base = f.seg.reduce((s2, p) => s2 + p.fh, 0);
        let left = d, shift = 0;
        f.seg.forEach((p, j) => {
          const add = j === f.seg.length - 1 ? left : Math.round(d * p.fh / base);
          p.top += shift; p.extra += add; p.h += add; shift += add; left -= add;
        });
      });
    }
    return cost;
  };

  const memo = new WeakMap();
  const layout = () => $$(".arc-group", grid).forEach((g) => {
    if (g.hidden) return;
    const gridEl = g.querySelector(".arc-group__grid");
    // a section with fewer cards than columns (e.g. Zoo, 3 videos) uses one column per card, no empty column
    gridEl.style.gridTemplateColumns = "";
    // (a landscape card counts as two columns there, so a small section with one keeps sane card sizes)
    const units = $$(".arc-card", gridEl).filter((c) => !c.hidden).reduce((s2, c) => {
      const [rw, rh] = c.querySelector(".arc-frame").dataset.ar.split(" / ").map(Number);
      return s2 + (rw > rh ? 2 : 1);
    }, 0);
    if (units && units < getComputedStyle(gridEl).gridTemplateColumns.split(" ").length) gridEl.style.gridTemplateColumns = `repeat(${units}, minmax(0, 1fr))`;
    const cols = getComputedStyle(gridEl).gridTemplateColumns.split(" ").length;
    const gap = parseFloat(getComputedStyle(gridEl).columnGap) || 0;
    const colW = (gridEl.clientWidth - gap * (cols - 1)) / cols;
    const cards = $$(".arc-card", gridEl).filter((c) => !c.hidden);
    cards.forEach((c) => { const f = c.querySelector(".arc-frame"); f.style.height = ""; f.style.aspectRatio = f.dataset.ar; c.style.gridRow = ""; c.style.gridColumn = ""; });
    const info = cards.map((c) => {
      const f = c.querySelector(".arc-frame");
      const [rw, rh] = f.dataset.ar.split(" / ").map(Number);
      const meta = c.firstElementChild.getBoundingClientRect().height - f.getBoundingClientRect().height;
      const fhAt = (span) => (colW * span + gap * (span - 1)) * rh / rw;
      return { c, wide: rw > rh && cols > 1, fhAt, hAt: (span) => Math.ceil((fhAt(span) + meta + 6) / ROW) };
    });
    // try many orders (lead cards stay first) and one- or two-column landscape cards; keep the flattest.
    // The search is deterministic, so the answer is cached for the same columns + card heights: the
    // repeat layouts at load (resize observer, fonts ready) then cost almost nothing.
    const lead = Math.min(LEAD[g.dataset.group] || 0, info.length);
    const key = `${cols}|${info.map((x) => `${x.hAt(1)},${x.wide ? x.hAt(2) : 0}`).join(";")}`;
    let best = null; seed = 7;
    const m = memo.get(g);
    const hit = m && m.key === key && m.items.length === info.length && m.items.every((h) => info.some((x) => x.c === h.c)) ? m.items : null;
    if (hit) best = { items: hit.map((h) => ({ x: info.find((x) => x.c === h.c), span: h.span, col: h.col })) };
    else for (let t = 0; t < 1500; t++) {
      const rest = info.slice(lead);
      if (t) for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      const order = info.slice(0, lead).concat(rest);
      const items = order.map((x, i) => {
        const span = x.wide && !(t && rand() < 0.35) ? Math.min(2, cols) : 1;
        return { x, span, h: x.hAt(span), fh: x.fhAt(span), extra: 0 };
      });
      const holes = pack(items, cols, true, t > 0, lead);
      const score = holes + even(items, cols, false) + items.filter((it) => it.x.wide && it.span === 1).length * 40;
      if (!best || score < best.score) best = { score, items };
      if (score === 0) break;
    }
    if (!hit) memo.set(g, { key, items: best.items.map((it) => ({ c: it.x.c, span: it.span, col: it.col })) });
    // apply the chosen spans, then place in the chosen columns with the real heights
    best.items.forEach((it) => (it.x.c.style.gridColumn = `span ${it.span}`));
    const place = best.items.map((it) => {
      const f = it.x.c.querySelector(".arc-frame");
      return { c: it.x.c, span: it.span, col: it.col, h: Math.ceil(it.x.c.firstElementChild.getBoundingClientRect().height / ROW), fh: f.getBoundingClientRect().height, extra: 0 };
    });
    pack(place, cols, false);
    even(place, cols, true);
    place.forEach((p) => {
      p.c.style.gridColumn = `${p.col + 1} / span ${p.span}`;
      p.c.style.gridRow = `${p.top + 1} / span ${p.h}`;
      if (p.extra) { const f = p.c.querySelector(".arc-frame"); f.style.aspectRatio = "auto"; f.style.height = `${p.fh + p.extra * ROW}px`; }
    });
    // number the cards in reading order
    const offset = $$(".arc-card", grid).indexOf(cards[0]);
    place.slice().sort((x, y) => x.top - y.top || x.col - y.col).forEach((p, i) => {
      p.c.querySelector(".arc-idx").textContent = `[${pad(offset + i + 1)}]`;
    });
  });
  layout();
  let lastW = 0;
  new ResizeObserver(([e]) => { // re-measure only when the width changes
    if (Math.abs(e.contentRect.width - lastW) > 1) { lastW = e.contentRect.width; layout(); }
  }).observe(grid);
  document.fonts && document.fonts.ready.then(layout);


  /* ---------- Filters ---------- */
  $$(".arc-filter").forEach((btn) => btn.addEventListener("click", () => {
    $$(".arc-filter").forEach((b) => { b.classList.toggle("is-on", b === btn); b.setAttribute("aria-selected", b === btn); });
    const f = btn.dataset.filter;
    let n = 0;
    $$(".arc-card").forEach((c) => {
      const show = f === "All" || c.dataset.cat === f;
      c.hidden = !show; if (show) n++;
    });
    $$(".arc-group").forEach((g) => { g.hidden = !(f === "All" || g.dataset.group === f); });
    count.textContent = pad(n);
    layout();
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }));

  /* ---------- Preview engine ---------- */
  // One card plays at a time. With a real preview file the bar follows the
  // video's time; without one (placeholder) the bar still runs so the
  // interaction can be judged before footage arrives.
  let active = null;

  const start = (card) => {
    if (active === card) return;
    if (active) stop(active);
    active = card;
    card.classList.add("is-playing");
    const v = card.querySelector("video");
    const bar = card.querySelector(".arc-tl__bar i");
    const tcEl = card.querySelector("[data-tc]");
    const t0 = performance.now();

    if (v && !v.src) v.src = v.dataset.src;
    if (v) { v.currentTime = 0; v.play().catch(() => {}); }

    let clock = t0;
    const loop = () => {
      if (active !== card) return;
      const real = v && v.readyState > 1;
      const len = real && v.duration ? Math.min(v.duration, PREVIEW_SECONDS) : PREVIEW_SECONDS;
      let t = real ? v.currentTime : (performance.now() - clock) / 1000;
      if (t >= len) { // loop back to the start of the preview
        if (real) v.currentTime = 0;
        clock = performance.now();
        t = 0;
      }
      bar.style.transform = `scaleX(${t / len})`;
      tcEl.textContent = tc(t);
      card._raf = requestAnimationFrame(loop);
    };
    loop();
  };

  const stop = (card) => {
    card.classList.remove("is-playing");
    cancelAnimationFrame(card._raf);
    const v = card.querySelector("video");
    if (v) v.pause();
    card.querySelector(".arc-tl__bar i").style.transform = "scaleX(0)";
    card.querySelector("[data-tc]").textContent = "00:00:00";
    if (active === card) active = null;
  };

  // Load each clip shortly before its card scrolls into view, so hover starts instantly.
  const warm = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    const v = en.target.querySelector("video");
    if (v && !v.src) { v.preload = "auto"; v.src = v.dataset.src; }
    warm.unobserve(en.target);
  }), { rootMargin: "600px 0px" });
  $$(".arc-card", grid).forEach((c) => warm.observe(c));

  const canHover = matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (canHover) {
    $$(".arc-card").forEach((card) => {
      const cursor = card.querySelector(".arc-cursor");
      const frame = card.querySelector(".arc-frame");
      card.addEventListener("mouseenter", () => start(card));
      card.addEventListener("mouseleave", () => stop(card));
      card.addEventListener("focus", () => start(card));
      card.addEventListener("blur", () => stop(card));
      frame.addEventListener("mousemove", (e) => {
        const r = frame.getBoundingClientRect();
        cursor.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
      });
      card.addEventListener("keydown", (e) => { if (e.key === "Enter") card.click(); });
    });
  } else {
    // Touch: the card crossing the middle band of the screen plays.
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) start(en.target); else if (active === en.target) stop(en.target); });
    }, { rootMargin: "-42% 0px -42% 0px" });
    $$(".arc-card").forEach((c) => io.observe(c));
  }
})();

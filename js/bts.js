/* ==========================================================================
   bts.js — the behind-the-scenes page (bts.html).
   Every clip in window.SITE.btsVideos stands upright in a grid. The clip under
   the mouse plays its short silent loop (assets/video/bts/*.mp4) and the clips
   around it light up a little; on a phone the clip nearest the middle of the
   screen plays as you scroll. A click opens the full video in the site lightbox.
   Must load BEFORE main.js (main.js wires the lightbox close button).
   ========================================================================== */
(() => {
  const S = window.SITE;
  const grid = document.querySelector("[data-bts-wall]");
  if (!grid || !S || !S.btsVideos) return;
  const list = S.btsVideos;
  const pad = (n, l = 2) => String(n).padStart(l, "0");
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const cover = document.querySelector("[data-bts-cover]");
  if (cover && list[0]) cover.innerHTML = `<img src="${list[0].image}" alt="" />`;

  grid.innerHTML = list.map((it, i) => `
    <button type="button" class="bts-clip" data-i="${i}" aria-label="Play: ${esc(it.title)}">
      <img src="${it.image}" alt="" loading="${i < 14 ? "eager" : "lazy"}" decoding="async" />
      <video muted loop playsinline preload="none" aria-hidden="true"></video>
      <span class="bts-clip__cap">${esc(it.title)}</span>
    </button>`).join("");
  const tiles = [...grid.querySelectorAll(".bts-clip")];

  // ---- the one clip that plays ----
  let current = null;
  const play = (tile) => {
    if (tile === current) return;
    if (current) { current.classList.remove("is-playing"); current.querySelector("video").pause(); }
    current = tile;
    if (!tile) return;
    const v = tile.querySelector("video");
    if (!v.src) v.src = list[+tile.dataset.i].clip;
    tile.classList.add("is-playing");
    v.play().catch(() => {});
  };

  // ---- light the clips near a point; returns the clip under / nearest it ----
  const light = (x, y) => {
    let best = null, bd = Infinity;
    const reach = tiles[0].getBoundingClientRect().width * 1.9;
    tiles.forEach((t) => {
      const r = t.getBoundingClientRect();
      const inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      const d = inside ? 0 : Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      t.style.setProperty("--lit", inside ? 1 : Math.max(0, 1 - d / reach) * 0.55);
      if (d < bd) { bd = d; best = t; }
    });
    return best;
  };
  const dark = () => { tiles.forEach((t) => t.style.setProperty("--lit", 0)); play(null); };

  const touch = matchMedia("(hover: none)").matches;
  if (!touch) {
    let raf = 0, px = -1, py = -1, over = false;
    const update = () => {
      raf = 0;
      if (!over) return;
      const hit = document.elementFromPoint(px, py)?.closest(".bts-clip");
      light(px, py);
      play(hit && grid.contains(hit) ? hit : null);
    };
    grid.addEventListener("pointermove", (e) => { over = true; px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(update); });
    grid.addEventListener("pointerleave", () => { over = false; dark(); });
    // a still mouse keeps lighting whatever scrolls under it
    addEventListener("scroll", () => { if (over && !raf) raf = requestAnimationFrame(update); }, { passive: true });
  } else {
    const centre = () => {
      const g = grid.getBoundingClientRect();
      if (g.bottom < innerHeight * 0.35 || g.top > innerHeight * 0.65) return dark();
      const best = light(innerWidth / 2, innerHeight / 2);
      best.style.setProperty("--lit", 1);
      play(best);
    };
    let st = 0;
    addEventListener("scroll", () => { clearTimeout(st); st = setTimeout(centre, 100); }, { passive: true });
    addEventListener("load", () => setTimeout(centre, 600), { once: true });
  }

  // ---- full video in the site lightbox ----
  const open = (item) => {
    const lb = document.querySelector("[data-lightbox]"), stage = document.querySelector("[data-lightbox-stage]");
    if (!lb || !stage || !item.drive) return;
    stage.innerHTML = `<iframe src="https://drive.google.com/file/d/${item.drive}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    const [rw, rh] = String(item.ratio || "9:16").split(":").map(Number);
    stage.style.setProperty("--ar", `${rw} / ${rh}`);
    stage.classList.toggle("is-tall", rh > rw);
    lb.hidden = false;
    current?.querySelector("video").pause();
    const watch = new MutationObserver(() => { if (lb.hidden) { watch.disconnect(); current?.querySelector("video").play().catch(() => {}); } });
    watch.observe(lb, { attributes: true, attributeFilter: ["hidden"] });
  };
  grid.addEventListener("click", (e) => { const t = e.target.closest(".bts-clip"); if (t) open(list[+t.dataset.i]); });
  // keyboard: a focused clip plays
  grid.addEventListener("focusin", (e) => { const t = e.target.closest(".bts-clip"); if (t && !touch) { light(-1e4, -1e4); t.style.setProperty("--lit", 1); play(t); } });

  // gentle entrance
  if (window.gsap && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    gsap.from(tiles, { opacity: 0, y: 40, duration: 0.9, ease: "power3.out", stagger: 0.03, delay: 0.3, clearProps: "opacity,transform" });
  }
})();

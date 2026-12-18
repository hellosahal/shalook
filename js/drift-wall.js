/* ==========================================================================
   drift-wall.js: plain-JS port of React Bits <DriftWall /> (JS + CSS variant).
   A tilted 3D wall of photo columns drifting up/down at slightly different
   speeds. Hover (or tap) a photo: its column stops, the tile lifts toward you
   in full colour. Pointer movement gently tilts the wall (parallax).

   Markup:  <div class="drift-wall" data-drift-wall></div>
   Photos:  SITE.stills = [{ image, title }]   (js/content.js)
   Only starts when the section is near the screen and only animates while visible.
   ========================================================================== */
(() => {
  const host = document.querySelector("[data-drift-wall]");
  const items = (window.SITE && window.SITE.stills) || [];
  if (!host || !items.length) return;

  // React Bits props, tuned for this site
  const BASE = {
    gap: 18, radius: 14, tilt: 16, turn: -14, roll: 0, perspective: 1200, depth: 120,
    speed: 30, direction: "up", variance: 0.45, parallax: 0.6, pauseOnHover: false,
    lift: 64, fade: 0.6, dim: 0.72, grayscale: false, overlayColor: "#0b0a09",
  };
  // responsive: column count and tile size follow the screen width
  const layoutFor = (w) =>
    w < 560 ? { columns: 3, tileWidth: 120, tileHeight: 160, gap: 12, lift: 36 } :
    w < 1000 ? { columns: 4, tileWidth: 160, tileHeight: 213 } :
    { columns: 6, tileWidth: 190, tileHeight: 253 };

  const columnFactor = (i, variance) => 1 + variance * (((i * 0.6180339887 + 0.35) % 1) * 2 - 1);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const whenNear = (el, fn) => {
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect(); (window.requestIdleCallback || ((f) => setTimeout(f, 1)))(fn, { timeout: 700 });
    }, { rootMargin: "120% 0px" });
    io.observe(el);
  };

  whenNear(host, () => {
    let P, plane, tracks = [], meta = [], offsets = [], velocities = [], baseVel = [];
    let hoveredCol = -1, wallHovered = false, active = null, raf = 0, last = null, visible = false, built = "";
    const pointer = { x: 0, y: 0 }, damped = { x: 0, y: 0 };

    host.setAttribute("role", "group");
    host.setAttribute("aria-label", "Drifting wall of photographs");

    function build() {
      const L = layoutFor(host.clientWidth);
      // enough columns to run past both edges once the wall is turned and scaled (no empty side)
      L.columns = Math.max(L.columns, Math.ceil((host.clientWidth * 1.3) / (L.tileWidth + (L.gap || BASE.gap))) + 1);
      const key = `${L.columns}:${L.tileWidth}:${host.clientHeight}`;
      if (key === built) return;
      built = key;
      P = { ...BASE, ...L };
      const s = host.style;
      s.setProperty("--dw-tile-w", `${P.tileWidth}px`); s.setProperty("--dw-tile-h", `${P.tileHeight}px`);
      s.setProperty("--dw-gap", `${P.gap}px`); s.setProperty("--dw-radius", `${P.radius}px`);
      s.setProperty("--dw-perspective", `${P.perspective}px`); s.setProperty("--dw-lift", `${P.lift}px`);
      s.setProperty("--dw-dim", P.dim); s.setProperty("--dw-gray", P.grayscale ? 1 : 0);
      s.setProperty("--dw-overlay", P.overlayColor); s.setProperty("--dw-edge", `${Math.max(0, (1 - P.fade) * 100)}%`);

      // deal the photos into columns
      // with many columns each one still gets 4+ different photos, mixed so neighbours never line up
      const n = items.length, perCol = Math.max(4, Math.ceil(n / P.columns));
      const colItems = Array.from({ length: P.columns }, (_, c) =>
        Array.from({ length: perCol }, (_, j) => items[(c * 7 + j * 5) % n]));
      const unit = P.tileHeight + P.gap, H = host.clientHeight || 600;
      meta = colItems.map((c) => {
        const copyHeight = Math.max(unit, c.length * unit);
        // the plane is centred, so the visible window sits mid-track and the loop can shift it by a
        // whole copy: enough copies to cover that on both sides (the original's count left gaps)
        return { copyHeight, copies: Math.max(3, Math.ceil((H * 2.4) / copyHeight) + 2) };
      });
      const dirSign = P.direction === "up" ? 1 : -1;
      baseVel = colItems.map((_, c) => P.speed * columnFactor(c, P.variance) * dirSign * (c % 2 === 0 ? 1 : -1));
      offsets = meta.map((m, c) => m.copyHeight * ((c * 0.37) % 1));
      velocities = colItems.map(() => 0);

      host.textContent = "";
      plane = document.createElement("div");
      plane.className = "drift-wall__plane";
      tracks = colItems.map((col, c) => {
        const colEl = document.createElement("div"); colEl.className = "drift-wall__col";
        const track = document.createElement("div"); track.className = "drift-wall__track";
        for (let k = 0; k < meta[c].copies; k++) {
          col.forEach((it, j) => {
            const first = k === 0; // copies past the first are only there for the endless loop
            const tile = document.createElement("div");
            tile.className = "drift-wall__tile";
            tile.dataset.tileId = `${c}-${k}-${j}`; tile.dataset.col = c;
            if (first) { tile.tabIndex = 0; tile.setAttribute("role", "img"); tile.setAttribute("aria-label", it.title || "photo"); }
            else tile.setAttribute("aria-hidden", "true");
            tile.dataset.src = it.image; tile.dataset.title = it.title || "";
            tile.innerHTML = `<span class="drift-wall__inner"><img src="${it.image}" alt="" loading="lazy" decoding="async" draggable="false" /><span class="drift-wall__overlay" aria-hidden="true"></span></span>`;
            tile.addEventListener("focus", () => activate(tile));
            tile.addEventListener("blur", release);
            track.appendChild(tile);
          });
        }
        colEl.appendChild(track); plane.appendChild(colEl);
        return track;
      });
      host.appendChild(plane);
      applyPlane(0, 0); placeTracks();
    }

    const applyPlane = (px, py) => {
      plane.style.transform = `translate(-50%, -50%) scale(1.18) rotateX(${P.tilt + py}deg) rotateY(${P.turn + px}deg) rotateZ(${P.roll}deg) translateZ(${-P.depth}px)`;
    };
    const placeTracks = () => tracks.forEach((el, c) => { el.style.transform = `translate3d(0, ${-(offsets[c] || 0)}px, 0)`; });

    /* peek: the hovered photo opens flat, larger and sharp (full-size file, whole frame, no crop) above the wall */
    const peek = document.createElement("div");
    peek.className = "dw-peek"; peek.setAttribute("aria-hidden", "true");
    peek.innerHTML = `<img alt="" decoding="async" draggable="false" /><span class="dw-peek__cap mono"></span>`;
    document.body.appendChild(peek);
    const peekImg = peek.querySelector("img"), peekCap = peek.querySelector(".dw-peek__cap");
    const hdOf = (src) => src.replace("/wall/", "/wall/hd/");
    const ratios = {}; // natural shape of each full-size photo, learnt on first load
    let peekTimer = 0, peekRect = null, peekFor = null;
    const placePeek = (tile) => {
      const t = tile.getBoundingClientRect(), h0 = host.getBoundingClientRect();
      const ratio = ratios[tile.dataset.src] || 0.75;
      const vh = innerHeight, vw = innerWidth;
      let h = Math.min(h0.height * 0.86, vh * 0.78, vw < 560 ? 440 : 600), w = h * ratio;
      if (w > vw * 0.86) { w = vw * 0.86; h = w / ratio; }
      const cx = t.left + t.width / 2, cy = t.top + t.height / 2;
      const top = Math.max(Math.max(h0.top, 12), Math.min(cy - h / 2, Math.min(h0.bottom, vh - 12) - h));
      const left = Math.max(12, Math.min(cx - w / 2, vw - 12 - w));
      Object.assign(peek.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
      // grow out of the tile itself
      peek.style.transformOrigin = `${cx - left}px ${cy - top}px`;
      peekRect = { left, top, right: left + w, bottom: top + h };
    };
    const showPeek = (tile) => {
      peekFor = tile;
      const src = tile.dataset.src, hd = hdOf(src);
      peekCap.textContent = tile.dataset.title || "";
      peekImg.src = src; // the small file is already loaded: shows at once, the sharp one swaps in
      placePeek(tile);
      const big = new Image(); big.decoding = "async"; big.src = hd;
      big.decode().then(() => {
        ratios[src] = big.naturalWidth / big.naturalHeight;
        if (peekFor !== tile) return;
        peekImg.src = hd; placePeek(tile);
      }).catch(() => {});
      peek.classList.add("is-open");
    };
    const hidePeek = () => { clearTimeout(peekTimer); peekFor = null; peekRect = null; peek.classList.remove("is-open"); };
    const insidePeek = (x, y) => peekRect && x >= peekRect.left && x <= peekRect.right && y >= peekRect.top && y <= peekRect.bottom;

    function activate(tile) {
      if (active === tile) return;
      active?.classList.remove("is-active");
      active = tile; hoveredCol = Number(tile.dataset.col);
      tile.classList.add("is-active");
      clearTimeout(peekTimer);
      // a short rest on a photo opens it; sweeping across the wall does not flash every frame
      if (peekFor) showPeek(tile); else peekTimer = setTimeout(() => active === tile && showPeek(tile), 140);
      wake();
    }
    function release() {
      active?.classList.remove("is-active");
      active = null; hoveredCol = -1; hidePeek();
    }
    addEventListener("scroll", () => { if (peekFor) release(); }, { passive: true });
    window.__lenis?.on?.("scroll", () => { if (peekFor) release(); });

    function frame(ts) {
      raf = 0;
      if (last === null) last = ts;
      const dt = Math.min(0.05, Math.max(0, ts - last) / 1000);
      last = ts;

      const maxTilt = P.parallax * 8;
      const damp = 1 - Math.exp(-dt / 0.12);
      damped.x += (pointer.x * maxTilt - damped.x) * damp;
      damped.y += (-pointer.y * maxTilt - damped.y) * damp;
      applyPlane(damped.x, damped.y);

      if (!reduced) {
        for (let c = 0; c < tracks.length; c++) {
          const m = meta[c];
          const paused = (wallHovered && P.pauseOnHover) || hoveredCol === c;
          const target = paused ? 0 : baseVel[c];
          const ease = 1 - Math.exp(-dt / (target === 0 ? 0.16 : 0.28));
          velocities[c] += (target - velocities[c]) * ease;
          let next = (offsets[c] || 0) + velocities[c] * dt;
          offsets[c] = ((next % m.copyHeight) + m.copyHeight) % m.copyHeight;
        }
        placeTracks();
      }
      // keep running while visible; with reduced motion only until the parallax settles
      const settling = Math.abs(pointer.x * maxTilt - damped.x) + Math.abs(-pointer.y * maxTilt - damped.y) > 0.01;
      if (visible && (!reduced || settling)) raf = requestAnimationFrame(frame);
      else last = null;
    }
    const wake = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };

    host.addEventListener("pointermove", (e) => {
      const r = host.getBoundingClientRect();
      if (P.parallax > 0 && e.pointerType === "mouse") {
        pointer.x = (e.clientX - r.left) / r.width - 0.5;
        pointer.y = (e.clientY - r.top) / r.height - 0.5;
      }
      // while the pointer is on the open photo, keep it (the tiles under it don't steal it)
      if (insidePeek(e.clientX, e.clientY)) { wake(); return; }
      const tile = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-tile-id]");
      if (tile && host.contains(tile)) activate(tile);
      wake();
    }, { passive: true });
    host.addEventListener("pointerenter", () => { wallHovered = true; });
    host.addEventListener("pointerleave", (e) => {
      if (insidePeek(e.clientX, e.clientY)) return;
      wallHovered = false; pointer.x = 0; pointer.y = 0; release(); wake();
    });
    // the open photo sits above the wall's mask, so leaving it is tracked on the page
    addEventListener("pointermove", (e) => {
      if (!peekFor || e.pointerType !== "mouse") return;
      if (insidePeek(e.clientX, e.clientY)) return;
      const r = host.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { wallHovered = false; pointer.x = 0; pointer.y = 0; release(); wake(); }
    }, { passive: true });
    // touch: a tap highlights a photo, a tap outside the wall lets it go
    document.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" && !host.contains(e.target)) release(); }, { passive: true });

    build();
    let rt = 0;
    new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { build(); wake(); }, 150); }).observe(host);
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) { last = null; wake(); } else { cancelAnimationFrame(raf); raf = 0; }
    }).observe(host);
  });
})();

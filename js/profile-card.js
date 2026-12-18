/* ==========================================================================
   profile-card.js — plain-JS port of React Bits' ProfileCard (tilt + holo foil
   + glare). main.js renders the markup into [data-about-photo]; this file
   drives every .profile-card on the page. The intro "catch the light" plays
   when the card first scrolls into view.
   ========================================================================== */
(() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const OPT = { enableTilt: true, tiltStrength: 12, parallax: 8 };

  document.querySelectorAll(".profile-card").forEach((root) => {
    const size = { width: root.offsetWidth, height: root.offsetHeight };
    const x = { p: 0, v: 0, target: 0 }, y = { p: 0, v: 0, target: 0 }, light = { p: 0, target: 0 };
    let raf = 0, last = 0, slowUntil = 0, touchId = null;

    const write = () => {
      const angle = OPT.enableTilt && !reduced ? OPT.tiltStrength : 0;
      const tilt = Math.min(1, Math.hypot(x.p, y.p));
      const s = root.style;
      s.setProperty("--pc-light-x", `${((x.p + 1) * 0.5 * size.width).toFixed(1)}px`);
      s.setProperty("--pc-light-y", `${((y.p + 1) * 0.5 * size.height).toFixed(1)}px`);
      s.setProperty("--pc-pointer-x", `${((x.p + 1) * 50).toFixed(2)}%`);
      s.setProperty("--pc-pointer-y", `${((y.p + 1) * 50).toFixed(2)}%`);
      s.setProperty("--pc-band-x", `${(50 + x.p * 15).toFixed(2)}%`);
      s.setProperty("--pc-band-y", `${(50 + y.p * 15).toFixed(2)}%`);
      s.setProperty("--pc-rotate-x", `${(y.p * angle).toFixed(3)}deg`);
      s.setProperty("--pc-rotate-y", `${(-x.p * angle).toFixed(3)}deg`);
      s.setProperty("--pc-shift-x", `${(x.p * (reduced ? 0 : OPT.parallax)).toFixed(2)}px`);
      s.setProperty("--pc-shift-y", `${(y.p * (reduced ? 0 : OPT.parallax)).toFixed(2)}px`);
      s.setProperty("--pc-reach", tilt.toFixed(4));
      s.setProperty("--pc-tilt", (tilt * light.p).toFixed(4));
      s.setProperty("--pc-active", light.p.toFixed(4));
      root.classList.toggle("is-lit", light.p > 0.003 || tilt > 0.003);
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
      const slow = now < slowUntil;
      const stiffness = slow ? 24 : 120, damping = slow ? 9 : 16;
      const steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps;
      for (let i = 0; i < steps; i++) for (const a of [x, y]) { a.v += (stiffness * (a.target - a.p) - damping * a.v) * h; a.p += a.v * h; }
      const tau = light.target > light.p ? 0.18 : slow ? 0.9 : 0.45;
      light.p += (light.target - light.p) * (1 - Math.exp(-dt / tau));
      write();
      const moving = Math.abs(x.target - x.p) > 5e-4 || Math.abs(y.target - y.p) > 5e-4 || Math.abs(x.v) > 5e-4 || Math.abs(y.v) > 5e-4 || Math.abs(light.target - light.p) > 2e-3;
      if (moving) raf = requestAnimationFrame(frame);
      else { x.p = x.target; y.p = y.target; light.p = light.target; write(); raf = 0; }
    };
    const wake = () => { if (raf) return; last = performance.now(); raf = requestAnimationFrame(frame); };
    const aim = (nx, ny, on = true) => { x.target = clamp(nx, -1, 1); y.target = clamp(ny, -1, 1); light.target = on ? 1 : 0; slowUntil = 0; wake(); };
    const aimAt = (e) => { const r = root.getBoundingClientRect(); if (!r.width || !r.height) return;
      aim(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1); };
    const release = () => aim(0, 0, false);

    root.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") aimAt(e); });
    root.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.pointerId === touchId) aimAt(e); });
    root.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") release(); });
    root.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; touchId = e.pointerId; aimAt(e); });
    const up = (e) => { if (e.pointerId !== touchId) return; touchId = null; release(); };
    root.addEventListener("pointerup", up); root.addEventListener("pointercancel", up);

    new ResizeObserver(() => { size.width = root.offsetWidth; size.height = root.offsetHeight; write(); }).observe(root);
    write();

    // intro: catch the light once, the first time the card is on screen
    if (!reduced) {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setTimeout(() => { x.p = 0.62; y.p = -0.55; light.p = 1; slowUntil = performance.now() + 1400; write(); wake(); }, 350);
      }, { threshold: 0.45 });
      io.observe(root);
    }

    root.querySelector(".profile-card__contact")?.addEventListener("click", () => {
      const t = document.querySelector("#contact");
      if (!t) return;
      window.__lenis ? window.__lenis.scrollTo(t) : t.scrollIntoView({ behavior: "smooth" });
    });
  });
})();

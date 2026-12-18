/* ==========================================================================
   main.js — renders content.js into the page, then wires motion.
   ========================================================================== */
(() => {
  const S = window.SITE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (t = "") => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pad = (n, l = 2) => String(n).padStart(l, "0");
  const set = (sel, html) => $$(sel).forEach((el) => (el.innerHTML = html));

  /* ---------- Placeholder art ---------- */
  const ph = (label, sub) => `<div class="ph"><span class="mono">${esc(label)}</span><span class="mono" style="opacity:.6">${esc(sub)}</span></div>`;
  // Typographic title card — used when a work has no usable poster frame yet.
  const titleCard = (item) => `<div class="tcard"><span class="mono">${esc(item.category || item.tag || "")}</span>
    <strong>${esc(item.title)}</strong><span class="mono">${esc(item.client || "")}</span></div>`;
  const media = (item, label) => {
    const clip = item.video || item.preview;
    if (clip) {
      return `<video src="${esc(clip)}" ${item.poster ? `poster="${esc(item.poster)}"` : ""} muted loop playsinline preload="none"></video>`;
    }
    if (item.poster) return `<img src="${esc(item.poster)}" alt="${esc(item.title)}" loading="lazy" />`;
    return item.title ? titleCard(item) : ph(label, "drop video / poster");
  };
  const portraitPlaceholder = `
    <div class="portrait-ph">
      <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <defs>
          <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#2a2420"/><stop offset=".8" stop-color="#110f0d"/><stop offset="1" stop-color="#0b0a09" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="rim" x1="0" x2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".9"/><stop offset=".35" stop-color="var(--accent)" stop-opacity="0"/></linearGradient>
        </defs>
        <path d="M150 60c-34 0-58 27-58 64 0 26 11 48 27 60l-6 22c-52 10-88 42-98 94l-4 100h278l-4-100c-10-52-46-84-98-94l-6-22c16-12 27-34 27-60 0-37-24-64-58-64z" fill="url(#pg)"/>
        <path d="M150 60c-34 0-58 27-58 64 0 26 11 48 27 60l-6 22c-52 10-88 42-98 94l-4 100h278l-4-100c-10-52-46-84-98-94l-6-22c16-12 27-34 27-60 0-37-24-64-58-64z" fill="none" stroke="url(#rim)" stroke-width="2"/>
      </svg>
      <span class="mono">Portrait cut-out PNG</span>
    </div>`;

  /* ---------- Render ---------- */
  document.title = `${S.name} | ${S.role}`;
  set("[data-name]", esc(S.name));
  set("[data-brand]", esc(S.brand));
  set("[data-kicker]", esc(S.kicker || ""));
  set("[data-loader-words]", [...(S.roles || []), S.firstName || S.name].map((w) => `<span>${esc(w)}</span>`).join(""));
  set("[data-hero-sub]", esc(S.hero.sub));
  set("[data-headline]", S.hero.headline.map((l) => { const serif = /^\*.*\*$/.test(l);
    return `<span class="line${serif ? " line--serif" : ""}"><span>${esc(serif ? l.slice(1, -1) : l)}</span></span>`; }).join(""));
  set("[data-hero-stats]", S.hero.stats.map((s) => `
    <div class="stat-card"><span class="stat-card__label">${esc(s.label)}</span>
    <span class="stat-card__value" data-count="${s.value}" data-suffix="${esc(s.suffix)}">0${esc(s.suffix)}</span></div>`).join(""));
  // Real app icons (drawn as SVG in each app's own colours); unknown keys fall back to a text chip.
  const sq = (bg, fg, txt) => `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="${bg}"/>
    <rect x="1.5" y="1.5" width="37" height="37" rx="7.8" fill="none" stroke="${fg}" stroke-opacity=".9" stroke-width="1.6"/>
    <text x="20" y="26.6" text-anchor="middle" font-family="Archivo, Arial, sans-serif" font-weight="600" font-size="17" letter-spacing="-.4" fill="${fg}">${txt}</text></svg>`;
  const APPS = {
    Pr: { name: "Adobe Premiere Pro", svg: sq("#00005B", "#9999FF", "Pr") },
    Ae: { name: "Adobe After Effects", svg: sq("#00005B", "#9999FF", "Ae") },
    Ps: { name: "Adobe Photoshop", svg: sq("#001E36", "#31A8FF", "Ps") },
    Dv: { name: "DaVinci Resolve", svg: `<svg viewBox="0 0 40 40" aria-hidden="true"><defs>
        <radialGradient id="dvbg" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#3a3d44"/><stop offset="1" stop-color="#16171a"/></radialGradient></defs>
      <rect width="40" height="40" rx="9" fill="url(#dvbg)"/>
      <g opacity=".95">
        <ellipse cx="20" cy="13.6" rx="5.6" ry="6.4" fill="#f9a51a"/>
        <ellipse cx="13.9" cy="24.6" rx="5.6" ry="6.4" fill="#2bb3e8" transform="rotate(-60 13.9 24.6)"/>
        <ellipse cx="26.1" cy="24.6" rx="5.6" ry="6.4" fill="#e8336d" transform="rotate(60 26.1 24.6)"/>
      </g></svg>` },
  };
  set("[data-tools]", S.hero.tools.map((t) => APPS[t]
    // outer span = moved by GSAP (no CSS transition on it); inner face = hover + clips the light sweep
    ? `<span class="tool tool--app" data-tip="${APPS[t].name}" role="img" aria-label="${APPS[t].name}"><span class="tool__face">${APPS[t].svg}<i class="tool__shine"></i></span></span>`
    : `<span class="tool">${esc(t)}</span>`).join(""));
  if (S.hero.portraitIsPhoto) $(".hero__portrait")?.classList.add("hero__portrait--photo");
  set("[data-portrait]", S.hero.portrait ? `<img src="${esc(S.hero.portrait)}" alt="${esc(S.name)}" />` : portraitPlaceholder);
  $$("[data-booking]").forEach((a) => {
    a.href = S.bookingUrl;
    if (/^https?:/.test(S.bookingUrl)) { a.target = "_blank"; a.rel = "noopener"; } // WhatsApp opens in a new tab
  });

  const logoItem = (c, i) => {
    if (typeof c === "string") return `<div class="logo-box"><span>${esc(c)}</span></div>`;
    // the second copy of the loop is only there for the seamless marquee: hide it from screen readers
    const alt = i < S.clients.length ? esc(c.name) : "";
    return `<div class="logo-box" title="${esc(c.name)}"><img src="${esc(c.logo)}" alt="${alt}" style="--k:${c.k}" decoding="async" draggable="false" /></div>`;
  };
  set("[data-clients]", [...S.clients, ...S.clients].map(logoItem).join(""));

  set("[data-about-intro]", esc(S.about.intro).split(" ").map((w) => `<span class="w">${w}</span>`).join(" "));
  set("[data-about-body]", esc(S.about.body));
  // Photo slot: his photo when set, otherwise a camera-viewfinder frame waiting for it.
  // No about photo yet but a cut-out portrait exists → stand him in a lit studio frame (vidfolio-style backdrop).
  const studioImg = S.hero.oldPortrait || S.hero.portrait; // About keeps the cut-out portrait
  const card = S.about.card;
  const studio = !card && !S.about.photo && studioImg;
  if (studio) $("[data-about-photo]")?.classList.add("about__photo--studio");
  if (card) $("[data-about-photo]")?.classList.add("about__photo--card");
  set("[data-about-photo]", card ? `
    <div class="profile-card">
      <div class="profile-card__body">
        <div class="profile-card__tile">
          <span class="profile-card__sheen"></span>
          
          <img class="profile-card__photo" src="${esc(card.photo)}" alt="${esc(S.name)}" loading="lazy" draggable="false" />
          <span class="profile-card__scrim"></span>
          <div class="profile-card__info">
            <h3 class="profile-card__name">${esc(S.name)}</h3>
            <p class="profile-card__title">${esc(S.role)}</p>
          </div>
          <span class="profile-card__tile-rim"></span>
        </div>
        <div class="profile-card__footer">
          <div class="profile-card__meta">
            <span class="profile-card__handle">@${esc(card.handle)}</span>
            <span class="profile-card__status">${esc(card.status)}</span>
          </div>
          <button type="button" class="profile-card__contact" aria-label="${esc(card.contact)} ${esc(S.name)}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6l6.9 3.9c2.5 1.4 3.6 1.4 6.2 0L22 6"/><path d="M2 13.5c.1 3.1.1 4.6 1.2 5.8 1.2 1.1 2.7 1.2 5.8 1.2h6c3.1 0 4.6-.1 5.8-1.2 1.1-1.2 1.1-2.7 1.2-5.8v-3c-.1-3.1-.1-4.6-1.2-5.8C19.6 3.6 18.1 3.5 15 3.5H9c-3.1 0-4.6.1-5.8 1.2C2.1 5.9 2.1 7.4 2 10.5z"/></svg>
            ${esc(card.contact)}
          </button>
        </div>
        <span class="profile-card__glare"></span>
        <span class="profile-card__shade"></span>
        <span class="profile-card__rim"></span>
      </div>
    </div>` : S.about.photo ? `<img src="${esc(S.about.photo)}" alt="${esc(S.name)}" loading="lazy" />` : studio ? `
    <div class="studio">
      <span class="studio__glow" aria-hidden="true"></span>
      <img src="${esc(studioImg)}" alt="${esc(S.name)}" loading="lazy" />
      <i class="vf__c vf__c--tl"></i><i class="vf__c vf__c--tr"></i><i class="vf__c vf__c--bl"></i><i class="vf__c vf__c--br"></i>
      <span class="studio__tc mono">${esc(S.name)} · Kerala</span>
    </div>` : `
    <div class="vf">
      <i class="vf__c vf__c--tl"></i><i class="vf__c vf__c--tr"></i><i class="vf__c vf__c--bl"></i><i class="vf__c vf__c--br"></i>
      <span class="vf__iso mono">ISO 800 · 1/50 · f2.8</span>
      <span class="vf__cross" aria-hidden="true"></span>
      <span class="vf__label mono">${esc(S.name)}, portrait</span><span class="vf__sub mono">4:5 · at the edit desk</span>
      <span class="vf__bat mono">4K 25p</span><span class="vf__tc mono">00:00:00:00</span>
    </div>`);
  set("[data-about-lead]", esc(S.about.lead || ""));
  set("[data-about-principles]", (S.about.principles || []).map((p, i) => `
    <li class="principle"><span class="principle__num mono">${pad(i + 1)}</span>
      <h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join(""));
  set("[data-counters]", S.about.counters.map((c) => `
    <div class="counter"><div class="counter__value" data-count="${c.value}" data-suffix="${esc(c.suffix)}">0${esc(c.suffix)}</div>
    <div class="counter__label mono">${esc(c.label)}</div></div>`).join(""));

  set("[data-services]", S.services.map((s, i) => `
    <li class="svc"><span class="svc__num">${pad(i + 1)}</span>
    <h3 class="svc__title">${esc(s.title)}</h3><p class="svc__text">${esc(s.text)}</p></li>`).join(""));

  set("[data-showcase]", Array(6).fill(`<span>Showreel</span><i>✦</i><span>Showreel</span><i>✦</i>`).join(""));

  const reelCards = (kind) => (S[kind] || []).map((r, i) => `
    <article class="reel" data-play="${i}" data-kind="${kind}">
      <div class="frame"><span class="chip">${esc(r.tag)}</span>${media(r, "9:16 reel")}<span class="play">▶</span></div>
      <div class="card-meta"><h3>${esc(r.title)}</h3><p>${esc(r.client)}</p></div>
    </article>`).join("");
  set("[data-reels]", reelCards("reels"));
  set("[data-programs]", reelCards("programs"));
  set("[data-presentation]", reelCards("presentation"));

  set("[data-films]", S.films.map((f, i) => `
    <article class="film" data-play="${i}" data-kind="films">
      <div class="win">
        <div class="win__bar"><i></i><i></i><i></i><span class="mono">${esc(f.title.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""))}_master.mp4</span></div>
        <div class="frame"><span class="chip">${esc(f.tag)}</span>
          ${f.runtime ? `<span class="tc-chip mono"><span class="dot"></span>${esc(f.runtime)}</span>` : ""}
          ${media(f, "16:9 film")}<span class="play">▶</span></div>
      </div>
      <div class="card-meta"><h3>${esc(f.title)}</h3><p>${esc(f.client)}${f.year ? `, ${esc(f.year)}` : ""}</p></div>
    </article>`).join(""));

  if (!S.testimonials.length) $$("[data-testimonials]").forEach((el) => el.closest("section").remove());
  set("[data-testimonials]", S.testimonials.map((t) => `
    <figure class="quote"><blockquote>${esc(t.quote)}</blockquote>
    <footer><b>${esc(t.name)}</b><span>${esc(t.role)}</span></footer></figure>`).join(""));

  // "Why work with me" accordion (same component the FAQ used); the first point starts open
  set("[data-faq]", (S.why || []).map((f, i) => `
    <div class="faq__item${i ? "" : " open"}"><button class="faq__q" aria-expanded="${!i}">${esc(f.q)}<i>+</i></button>
    <div class="faq__a"><div><p>${esc(f.a)}</p></div></div></div>`).join(""));

  set("[data-email]", esc(S.email));
  $$("[data-email]").forEach((a) => (a.href = `mailto:${S.email}`));
  set("[data-phone]", S.phone ? `<a href="tel:${esc(S.phone.replace(/[^\d+]/g, ""))}">${esc(S.phone)}</a>` : "");
  set("[data-location]", esc(S.location));
  set("[data-footer-blurb]", `${esc(S.name)}, ${esc(S.role.toLowerCase())}. Cutting reels, films and campaigns for creators and brands.`);
  set("[data-socials]", S.socials.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join(""));

  // Contact: pill, title, form, social icons, send. Sends through WhatsApp or mail.
  const ICONS = {
    instagram: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" class="fill"/></svg>`,
    youtube: `<svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" class="fill"/></svg>`,
    linkedin: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 10.5v6M12 16.5v-3.4c0-1.6 1-2.6 2.3-2.6s2.2.9 2.2 2.6v3.4M12 10.5v6"/><circle cx="8" cy="7.6" r="1.1" class="fill"/></svg>`,
    whatsapp: `<svg viewBox="0 0 24 24"><path d="M4 20l1.2-3.8A8 8 0 1 1 8 19z"/><path d="M9 8.5c0 3.3 3.2 6.5 6.5 6.5l1-1.6-2-1-1 .8a5 5 0 0 1-2.2-2.2l.8-1-1-2z" class="fill"/></svg>`,
  };
  const C = S.contact;
  if (C) set("[data-contact]", `
    <span class="contact__pill">Contact <i></i></span>
    <h2 class="contact__title">${esc(C.title)}</h2>
    ${C.sub ? `<p class="contact__sub">${esc(C.sub)}</p>` : ""}
    <form class="contact__form" novalidate>
      <label class="field"><span>Name</span><input name="name" autocomplete="name" placeholder="Your name" required /></label>
      <label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" placeholder="you@brand.com" required /></label>
      <label class="field field--wide"><span>Project type</span>
        <span class="select"><select name="type" required><option value="" disabled selected>Select…</option>
          ${S.services.map((s) => `<option>${esc(s.title)}</option>`).join("")}<option>Something else</option></select></span></label>
      <label class="field field--wide"><span>Message</span><textarea name="msg" rows="4" placeholder="The shoot, the date, a reference you love…" required></textarea></label>
      <ul class="contact__social">${S.socials.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener" aria-label="${esc(s.label)}">${ICONS[s.label.toLowerCase()] || esc(s.label[0])}</a></li>`).join("")}</ul>
      <button class="contact__send flame" type="submit"><span class="flame__glow" aria-hidden="true"><i></i><i></i><i></i></span><span class="flame__label">Send a message</span><i class="flame__arrow" aria-hidden="true">→</i></button>
      <p class="contact__note mono" aria-live="polite"></p>
    </form>`);
  const form = $(".contact__form");
  // Flame button: a warm flame glow that follows the cursor inside the button.
  // Pointer moves only write two CSS variables once per frame; the flame itself moves by transform.
  $$(".flame").forEach((btn) => {
    let raf = 0, px = 0, py = 0;
    const put = () => { raf = 0; const r = btn.getBoundingClientRect();
      btn.style.setProperty("--fx", `${px - r.left}px`); btn.style.setProperty("--fy", `${py - r.top}px`); };
    btn.addEventListener("pointermove", (e) => { px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(put); });
    btn.addEventListener("pointerenter", () => btn.classList.add("is-lit"));
    btn.addEventListener("pointerleave", () => { btn.classList.remove("is-lit"); btn.style.removeProperty("--fx"); btn.style.removeProperty("--fy"); });
  });
  if (form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const bad = [...form.elements].find((el) => el.required && !el.checkValidity());
    $$(".field", form).forEach((f) => f.classList.remove("is-bad"));
    if (bad) { bad.closest(".field").classList.add("is-bad"); bad.focus(); $(".contact__note", form).textContent = "Fill in every field first."; return; }
    const text = `Hi ${S.firstName}, I'm ${d.name} (${d.email}).\nProject: ${d.type}\n\n${d.msg}`;
    const wa = String(C.whatsapp || "").replace(/\D/g, "");
    const url = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}`
                   : `mailto:${S.email}?subject=${encodeURIComponent(`${d.type}: ${d.name}`)}&body=${encodeURIComponent(text)}`;
    $(".contact__note", form).textContent = wa ? "Opening WhatsApp…" : "Opening your mail app…";
    window.open(url, wa ? "_blank" : "_self");
  });
  set("[data-year]", new Date().getFullYear());

  // footer strip: his services, repeated so the loop is seamless (track = 2 identical halves)
  const stripItems = [...(S.services || []).map((s) => s.title), ...(S.roles || [])];
  const half = Array(3).fill(stripItems).flat().map((t) => `<span>${esc(t)}<b>✦</b></span>`).join("");
  set("[data-footer-strip]", half + half);
  const wm = $("[data-wordmark]");
  wm.setAttribute("aria-label", S.brand);
  wm.innerHTML = [...S.brand].map((c) => `<span class="ch" aria-hidden="true"><span>${c === " " ? "&nbsp;" : esc(c)}</span></span>`).join("");

  /* ---------- Mobile / tablet menu (built from the nav's own links) ---------- */
  const navEl = $(".nav");
  if (navEl) {
    const links = $$("a", navEl).filter((a) => !a.classList.contains("nav__mark"));
    const burger = document.createElement("button");
    burger.className = "nav__burger";
    burger.type = "button";
    burger.setAttribute("aria-label", "Open menu");
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-controls", "site-menu");
    burger.innerHTML = `<span class="nav__burger-txt">Menu</span><i><b></b><b></b></i>`;
    navEl.appendChild(burger);

    const menu = document.createElement("div");
    menu.className = "menu";
    menu.id = "site-menu";
    menu.setAttribute("aria-hidden", "true");
    menu.innerHTML = `
      <nav class="menu__links" aria-label="Menu">${links.map((a, i) => `
        <a href="${esc(a.getAttribute("href"))}" style="--i:${i}"${a.hasAttribute("aria-current") ? ' aria-current="page"' : ""}>
          <span class="mono">${pad(i + 1)}</span><strong>${esc(a.dataset.full || a.textContent.trim())}</strong><i>↗</i></a>`).join("")}
      </nav>
      <div class="menu__foot" style="--i:${links.length}">
        <a class="mono" href="mailto:${esc(S.email)}">${esc(S.email)}</a>
        <span class="menu__social">${S.socials.map((s) => `<a class="mono" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join("")}</span>
      </div>`;
    document.body.appendChild(menu);

    const setMenu = (open) => {
      document.documentElement.classList.toggle("menu-open", open);
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      menu.setAttribute("aria-hidden", String(!open));
      if (window.__lenis) open ? window.__lenis.stop() : window.__lenis.start();
    };
    burger.addEventListener("click", () => setMenu(!document.documentElement.classList.contains("menu-open")));
    // close first, so the smooth-scroll handler added later can scroll to the section
    $$("a", menu).forEach((a) => a.addEventListener("click", () => setMenu(false)));
    $(".nav__mark", navEl).addEventListener("click", () => setMenu(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
    matchMedia("(min-width: 901px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });
  }

  /* ---------- Desktop nav: Apple-style sliding pill ---------- */
  // One pill glides to the hovered link, then back to the link of the section in view.
  if (navEl) {
    const items = $$("a", navEl).filter((a) => !a.classList.contains("nav__mark"));
    const pill = document.createElement("span");
    pill.className = "nav__pill";
    pill.setAttribute("aria-hidden", "true");
    navEl.prepend(pill);
    navEl.classList.add("has-pill");
    let active = items.find((a) => a.hasAttribute("aria-current")) || items[0];
    const moveTo = (a, instant) => {
      if (!a || !a.offsetWidth) return;
      if (instant) pill.style.transition = "none";
      pill.style.width = `${a.offsetWidth}px`;
      pill.style.transform = `translateX(${a.offsetLeft}px)`;
      pill.style.opacity = "1";
      items.forEach((x) => x.classList.toggle("is-lit", x === a));
      if (instant) requestAnimationFrame(() => (pill.style.transition = ""));
    };
    const setActive = (a) => {
      if (!a || a === active) return;
      items.forEach((x) => x.removeAttribute("aria-current"));
      a.setAttribute("aria-current", "page");
      active = a;
      if (!navEl.matches(":hover")) moveTo(a);
    };
    items.forEach((a) => a.addEventListener("mouseenter", () => moveTo(a)));
    navEl.addEventListener("mouseleave", () => moveTo(active));
    // (fonts change link widths; re-measure once they are in, and on resize)
    moveTo(active, true);
    document.fonts && document.fonts.ready.then(() => moveTo(active, true));
    addEventListener("resize", () => moveTo(active, true));

    // Home page: follow the section in view (hero → Home, #about → About, …)
    if ($(".hero")) {
      const byHash = (h) => items.find((a) => a.getAttribute("href") === h);
      const watch = [[".hero", "#top"], ["#about", "#about"], ["#services", "#services"], ["#work", "#work"], ["#contact", "#contact"]]
        .map(([sel, h]) => [$(sel), byHash(h)]).filter(([el, a]) => el && a);
      // active = last section (in page order) whose top has passed 45% of the screen
      const ordered = watch.slice().sort(([a], [b]) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      const pick = () => {
        const line = innerHeight * 0.45;
        let cur = ordered[0];
        for (const w of ordered) if (w[0].getBoundingClientRect().top <= line) cur = w;
        setActive(cur[1]);
      };
      addEventListener("scroll", pick, { passive: true }); // 5 rect reads — cheap enough to run directly
      pick();
    }
  }

  /* ---------- Interactions (no library needed) ---------- */
  // FAQ accordion
  $$(".faq__q").forEach((b) => b.addEventListener("click", () => {
    const item = b.parentElement, open = !item.classList.contains("open");
    $$(".faq__item.open").forEach((x) => { x.classList.remove("open"); $(".faq__q", x).setAttribute("aria-expanded", "false"); });
    if (open) { item.classList.add("open"); b.setAttribute("aria-expanded", "true"); }
  }));

  // Hover-to-preview videos
  $$(".reel, .film").forEach((card) => {
    const v = $("video", card);
    if (!v) return;
    card.addEventListener("mouseenter", () => { v.muted = true; v.play().catch(() => {}); });
    card.addEventListener("mouseleave", () => { v.pause(); });
  });

  // Lightbox for full video
  const lb = $("[data-lightbox]"), stage = $("[data-lightbox-stage]");
  const embed = (url) => {
    const yt = url.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/);
    if (yt) return `<iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    const gd = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
    if (gd) return `<iframe src="https://drive.google.com/file/d/${gd[1]}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    const vm = url.match(/vimeo\.com\/(\d+)/);
    if (vm) return `<iframe src="https://player.vimeo.com/video/${vm[1]}?autoplay=1" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    return `<video src="${esc(url)}" controls autoplay playsinline></video>`;
  };
  $$("[data-play]").forEach((card) => card.addEventListener("click", () => {
    const item = S[card.dataset.kind][+card.dataset.play];
    const url = item.full || item.video || item.preview;
    if (!url) return;
    stage.innerHTML = embed(url);
    const [rw, rh] = String(item.ratio || "16:9").split(":").map(Number);
    stage.style.setProperty("--ar", `${rw} / ${rh}`);
    stage.classList.toggle("is-tall", rh > rw);
    lb.hidden = false;
  }));
  const closeLb = () => { lb.hidden = true; stage.innerHTML = ""; };
  $("[data-lightbox-close]").addEventListener("click", closeLb);
  lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !lb.hidden) closeLb(); });

  const isHome = !!$(".hero");

  /* ---------- Motion ---------- */
  const countUp = (el, dur = 1.6) => {
    const end = +el.dataset.count, suf = el.dataset.suffix || "";
    if (!window.gsap) { el.textContent = end + suf; return; }
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: dur, ease: "power3.out", onUpdate: () => (el.textContent = Math.round(o.v) + suf) });
  };

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const loader = $(".loader");

  if (!window.gsap || reduce) {
    // Library missing (offline) or reduced motion: show everything, no animation.
    loader.remove();
    $$("[data-count]").forEach((el) => (el.textContent = el.dataset.count + (el.dataset.suffix || "")));
    document.body.classList.add("is-loaded");
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  // Smooth scroll
  if (window.Lenis) {
    const lenis = new Lenis({ lerp: 0.1 });
    window.__lenis = lenis; // the mobile menu pauses scrolling while open
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length > 1 && $(id)) { e.preventDefault(); lenis.scrollTo(id === "#top" ? 0 : $(id), { offset: -20 }); }
    }));
  }

  // Preloader → hero intro, Apple keynote style.
  // His roles (Editor → Colourist → Filmmaker → Photographer) dissolve one into the next — each word comes up out of a
  // soft blur and melts away into blur as the next arrives — then his name settles in the accent gradient.
  // The whole screen then dissolves (fade + gentle zoom) into the hero. Never blocks touch or the pointer.
  // Cost: the blur sits on one small line of text over a flat background, the rest is opacity/transform.
  const intro = gsap.timeline({ defaults: { ease: "expo.out" } });
  const quickStart = matchMedia("(max-width: 900px), (pointer: coarse)").matches; // phones/tablets
  loader.style.pointerEvents = "none";
  const words = $$(".loader__stack > span");
  // quick: whole loader ~1.9 s (hero starts ~1.5 s); each role still gets a clean, readable beat
  const IN = quickStart ? 0.26 : 0.28;   // blur-in of each word
  const GAP = quickStart ? 0.22 : 0.24;  // next word starts this long after the previous one
  const OUT = 0.17;                       // blur-out, overlapping the next word's blur-in only briefly
  const ease = "power3.out";               // Apple-ish: fast start, long soft landing
  gsap.set(words, { opacity: 0, force3D: true });
  words.forEach((w, i) => {
    const at = 0.06 + i * GAP;
    const last = i === words.length - 1;
    intro.fromTo(w, { opacity: 0, filter: "blur(14px)", y: 18, scale: 0.97 },
      { opacity: 1, filter: "blur(0px)", y: 0, scale: 1, duration: last ? IN + 0.1 : IN, ease }, at);
    // leaves just ahead of the next word, so the two only share a few soft frames (no double-word mush)
    if (!last) intro.to(w, { opacity: 0, filter: "blur(10px)", y: -14, scale: 1.02, duration: OUT, ease: "power1.in" }, at + GAP - 0.1);
  });
  const nameAt = 0.06 + (words.length - 1) * GAP;
  const wordsEnd = nameAt + IN + 0.14;     // a short beat on the name
  intro
    .fromTo(".loader__bar span", { scaleX: 0 }, { scaleX: 1, duration: wordsEnd - 0.1, ease: "power2.inOut" }, 0)
    .to(".loader__bar", { opacity: 0, duration: 0.2, ease: "power1.out" }, wordsEnd - 0.1)
    // dissolve into the page: name drifts forward into blur, the screen fades
    .to(".loader__words", { scale: 1.08, filter: "blur(8px)", opacity: 0, duration: 0.42, ease: "power2.in" }, wordsEnd)
    .to(loader, { opacity: 0, duration: 0.45, ease: "power2.inOut",
      onComplete: () => { loader.remove(); document.body.classList.add("is-loaded"); } }, wordsEnd + 0.06);
  // where the page's own intro begins: as the loader is dissolving
  const heroAt = Math.max(0, intro.duration() - 0.35);
  if (isHome) intro
    .from(".hero__ghost", { yPercent: 40, opacity: 0, duration: 1.6 }, heroAt)
    // ribbon "draws in": the wrap slides in from the left while the svg counter-slides, so the curve stays put
    // and a feathered edge sweeps across it — transforms only, no per-frame repaint
    .fromTo(".hero__ribbon-wrap", { xPercent: -100 }, { xPercent: 0, duration: 2, ease: "power3.inOut",
      onComplete: () => $(".hero__ribbon-wrap")?.classList.add("is-drawn") }, "<")
    .fromTo(".hero__ribbon", { xPercent: 100 }, { xPercent: 0, duration: 2, ease: "power3.inOut" }, "<")
    .from(".hero__portrait-rise", { y: 80, opacity: 0, duration: 1.4 }, "<.1")
    .from(".hero__title .line > span", { yPercent: 110, duration: 1.1, stagger: 0.08 }, "<.15")
    .from([".hero__kicker", ".hero__sub"], { y: 16, opacity: 0, duration: 0.9, stagger: 0.08 }, "<.3")
    .from(".stat-card", { y: 30, opacity: 0, duration: 1, stagger: 0.1, onStart: () => $$(".stat-card [data-count]").forEach((el) => countUp(el)) }, "<")
    .from([".hero__ctas .btn", ".hero__tools .mono"], { y: 16, opacity: 0, duration: 0.9, stagger: 0.06 }, "<.2");

  // App icons roll in from the right like coins — two full turns each — click into their slots,
  // then a light sweep crosses each one. Part of the intro when they're on screen at load (desktop/tablet);
  // on phones they sit below the fold, so the roll waits until they scroll into view.
  if (isHome && $(".hero__tools .tool")) {
    // Transform + opacity only (GPU-composited, no layout/paint per frame). One full, readable turn:
    // power2.out keeps the spin visible for most of the move instead of whipping round in the first frames.
    const icons = $$(".hero__tools .tool");
    gsap.set(icons, { force3D: true });
    const roll = gsap.timeline({ paused: true, onComplete: () => gsap.set(icons, { clearProps: "transform,opacity,willChange" }) })
      .set(icons, { willChange: "transform, opacity" })
      .from(icons, {
        x: (i, el, all) => 70 + (all.length - 1 - i) * 18,
        rotation: 360, scale: 0.6,
        duration: 1.4, ease: "power2.out", stagger: { each: 0.09, from: "end" },
      })
      .from(icons, { opacity: 0, duration: 0.3, ease: "none", stagger: { each: 0.09, from: "end" } }, 0)
      .fromTo(".hero__tools .tool__shine", { xPercent: -160 }, { xPercent: 260, duration: 0.7, ease: "power2.inOut", stagger: 0.06 }, "-=.25");
    const visibleAtLoad = $(".hero__tools").getBoundingClientRect().top < innerHeight - 20;
    // Desktop/tablet: start it as its own timeline once the headline is in, rather than nested at the
    // tail of the long intro (where it fought the hero portrait/ribbon tweens for frames).
    // Start as the ribbon's sweep nears the right edge, so the icons spin in just as the light reaches them.
    const ribbon = intro.getChildren(false, true, false).find((t) => t.targets().some((el) => el.classList?.contains("hero__ribbon-wrap")));
    const at = ribbon ? ribbon.endTime() - 0.7 : "-=1";
    if (visibleAtLoad) intro.call(() => roll.play(), null, at);
    else ScrollTrigger.create({ trigger: ".hero__tools", start: "top 92%", once: true, onEnter: () => roll.play() });
  }

  // Projects / BTS page intro: whichever title and filters the page has
  if (!isHome) {
    const pageTitle = $(".arc-title, .bts-title"), filters = $$(".arc-filter");
    if (pageTitle) intro.from(pageTitle, { yPercent: 30, opacity: 0, duration: 1.3 }, heroAt);
    if (filters.length) intro.fromTo(filters, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.04, clearProps: "transform,opacity" }, heroAt + 0.15);
  }

  // Header intro: the white logo drops in alone at the centre and spins, then the bar opens out of it —
  // the pill unclips from the logo outwards while every link flies out from behind the logo to its place.
  // Transforms + one clip-path on a small element; everything is cleared afterwards so hover/pill work as before.
  const navIntro = () => {
    const nav = $(".nav"), mark = $(".nav__mark", nav);
    if (!nav || !mark) return gsap.timeline();
    const items = [...nav.children].filter((el) => el !== mark && !el.classList.contains("nav__pill") && getComputedStyle(el).display !== "none");
    const W = nav.offsetWidth, H = nav.offsetHeight;
    const mL = mark.offsetLeft, mT = mark.offsetTop, mW = mark.offsetWidth, mH = mark.offsetHeight, mC = mL + mW / 2;
    const shut = `inset(${mT + 0.5}px ${W - mL - mW + 0.5}px ${H - mT - mH + 0.5}px ${mL + 0.5}px round 999px)`; // just the white disc
    const open = "inset(0px 0px 0px 0px round 999px)";
    const pill = $(".nav__pill", nav);
    gsap.set(nav, { xPercent: -50 }); // keep the CSS centring under GSAP's control
    // while the bar opens it has no backdrop blur (a near-solid fill instead): re-blurring the moving hero
    // under an animating clip-path every frame is what made the bar stutter; the blur fades back in after
    nav.classList.add("nav--intro");
    return gsap.timeline({
      defaults: { ease: "expo.out" },
      onComplete: () => {
        nav.classList.remove("nav--intro");
        gsap.set(nav, { clearProps: "clipPath,transform,willChange" }); // back to the CSS translateX(-50%)
        gsap.set([mark, ...items], { clearProps: "transform,opacity" });
      },
    })
      .set(nav, { clipPath: shut, x: W / 2 - mC, willChange: "transform, clip-path" })
      .set(items, { opacity: 0 })
      .set(pill, { visibility: "hidden" }, 0)
      // 1. the logo pops in and spins a full turn
      .from(mark, { scale: 0, rotation: -200, duration: 0.7, ease: "back.out(1.7)" }, 0)
      .to(mark, { rotation: 360, duration: 0.9, ease: "power2.inOut" }, 0.45)
      // 2. the bar opens out of the logo while sliding back to centre
      .to(nav, { clipPath: open, x: 0, duration: 1.1 }, 1.05)
      // 3. links come out from behind the logo, nearest first
      .fromTo(items,
        { x: (i, el) => mC - (el.offsetLeft + el.offsetWidth / 2), scale: 0.5, opacity: 0 },
        { x: 0, scale: 1, opacity: 1, duration: 1.05, stagger: 0.045 }, 1.08)
      .set(pill, { clearProps: "visibility" }, 1.6);
  };
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) intro.add(navIntro(), heroAt);

  if (isHome) {
  // Hero parallax on scroll
  gsap.to(".hero__ghost", { yPercent: 30, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  // Photo sinks as you scroll: 0.2 px down per px scrolled (80 px per 400 px,
  // same as the reference), so it lags behind the page into the floor fade.
  const PORTRAIT_SINK = 0.2;
  gsap.to(".hero__portrait-sink", {
    y: () => $(".hero").offsetHeight * PORTRAIT_SINK, ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true, invalidateOnRefresh: true },
  });
  gsap.to(".hero__ribbon", { y: () => $(".hero").offsetHeight * 0.1, ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true, invalidateOnRefresh: true } });

  // About: words go from blurred/dim to sharp as you scroll (scrubbed)
  gsap.fromTo(".about__intro .w",
    { opacity: 0.12, filter: "blur(6px)" },
    { opacity: 1, filter: "blur(0px)", stagger: 0.05, ease: "none",
      scrollTrigger: { trigger: ".about__intro", start: "top 80%", end: "bottom 45%", scrub: true } });

  }

  // Counters
  $$(".counter__value").forEach((el) => ScrollTrigger.create({ trigger: el, start: "top 88%", once: true, onEnter: () => countUp(el) }));

  // Generic fade-up for cards and titles
  $$(".sec-title, .svc, .reel, .film, .step, .quote, .faq__item, .about__photo, .about__text > p, .arc-card").forEach((el) => {
    gsap.from(el, { y: 40, opacity: 0, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } });
  });

  // Footer CTA title
  gsap.from(".contact > *", { y: 40, opacity: 0, duration: 1.1, stagger: .08, ease: "expo.out", scrollTrigger: { trigger: ".contact", start: "top 75%", once: true } });

  // Giant wordmark: letters rise out of their masks.
  // The old scrub needed ~420 px of scroll after the strip appeared — more than a phone/tablet has left at the
  // bottom of the page, so there the letters stopped half-way. Now:
  //  · desktop (mouse): scrubbed to scroll, ending exactly at the bottom of the page ("max"), so it always completes;
  //  · phones/tablets: plays on its own when the wordmark comes into view — letters pop up one after another
  //    with a small overshoot and tilt, then settle. Transforms only.
  const wmChars = $$(".wordmark .ch > span");
  gsap.matchMedia().add({ desk: "(min-width: 901px) and (pointer: fine)", touch: "(max-width: 900px), (pointer: coarse)" }, (ctx) => {
    if (ctx.conditions.desk) {
      gsap.fromTo(wmChars, { yPercent: 105 }, {
        yPercent: 0, ease: "power3.out", stagger: { each: 0.06, from: "start" },
        scrollTrigger: { trigger: ".wordmark", start: "top bottom", end: "max", scrub: 0.8 },
      });
    } else {
      gsap.set(wmChars, { yPercent: 110, rotation: 8, transformOrigin: "50% 100%" });
      ScrollTrigger.create({
        trigger: ".wordmark", start: "top 92%", once: true,
        onEnter: () => gsap.to(wmChars, { yPercent: 0, rotation: 0, duration: 1.1, ease: "back.out(1.5)", stagger: { each: 0.07, from: "center" } }),
      });
    }
  });
  gsap.from(".footer__glow", { opacity: 0, scale: 0.6, ease: "none", scrollTrigger: { trigger: ".footer", start: "top bottom", end: "bottom bottom", scrub: true } });
})();

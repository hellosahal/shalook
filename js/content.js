/* ==========================================================================
   CONTENT — the only file you edit to change text, photos and videos.
   Everything marked TODO still needs the client's answer.
   Paths are relative to index.html (files live in /assets/...).

   Source: client's Drive folder "ShalOok Works" (46 edited videos, Dec 2026).
   Every video is listed ONCE in `works` below. The home page picks from it
   by key (featuredReels / featuredFilms); the archive page shows the
   works not in `parked` (see below).
   ========================================================================== */
(() => {
  const P = (n) => `assets/posters/${n}.webp`;     // poster frame
  const V = (n) => `assets/previews/${n}.mp4`;     // 3–4 s hover loop (added once the source files are local)
  const D = (id) => `https://drive.google.com/file/d/${id}/preview`; // full video (temporary: Drive player)

  // ratio: real frame shape of the export.  runtime: "" where not measured yet.
  // poster "" = a typographic title card is shown instead (thumbnail was blank or blurred).
  // preview "" until the hover clips are cut.
  const works = [
    // ---- Allura (shown first everywhere) -----------------------------------
    { key: "wedsindia-launch", title: "Rashmika at WedsIndia", client: "WedsIndia", category: "Programs", ratio: "9:16", runtime: "1:04", poster: P("wedsindia-launch"), drive: "1rkMa3a09mych88mplWTK_Py93fzzNisF", note: "Showroom launch with Rashmika Mandanna: helicopter arrival, crowd and stage" },
    { key: "ladies-highlight", title: "Ladies Planet: Event Highlight", client: "Ladies Planet", category: "Programs", ratio: "9:16", runtime: "1:38", poster: P("ladies-highlight"), drive: "1363vwF3rrJQ6waFvuGxtDOA4bwnf7eCP" },
    { key: "ladies-guest", title: "Ladies Planet: Guest Reel", client: "Ladies Planet", category: "Programs", ratio: "9:16", runtime: "0:32", poster: P("ladies-guest"), drive: "1piI9JESgru2l72o3ImR1ru4sLKvoOtHx" },
    { key: "ladies-showroom", title: "Ladies Planet: Showroom Reel", client: "Ladies Planet", category: "Programs", ratio: "16:9", runtime: "0:36", poster: P("ladies-showroom"), drive: "1L3roCcPdgaBYZBTIZir9NOH7rURedPV5" },
    { key: "allura-teaser", title: "Allura: Teaser",          client: "Allura",             category: "Programs", ratio: "9:16", runtime: "0:31", poster: P("01"), drive: "1VejZk3t4qdnU5yrwTuqlLjD28zJ_Ho5A" },
    { key: "allura-launch", title: "Allura: Manjeri Launch",  client: "Allura",             category: "Programs",    ratio: "9:16", runtime: "1:44", poster: P("00"),  drive: "1vKT2gAmSBFu8khgpS5OfbtAEbsGVTyoD", note: "Showroom launch highlight, shot in 4K" },

    // ---- Brand ads & campaigns ------------------------------------------------
    { key: "hope-film",     title: "The Hope: A Love Story",  client: "City Gold",          category: "Brand Ads", ratio: "9:16", runtime: "2:57", poster: P("04"), drive: "1tU2fi-14YgSp2w1bMNQO0VpoZYH1Prkj", note: "Diamond exhibition launch, told as a short romance" },
    { key: "hope-auto",     title: "The Hope: Night Ride",    client: "City Gold",          category: "Brand Ads", ratio: "9:16", runtime: "1:29", poster: P("03"), drive: "1Az8Xiiin12vl3XJ-stVhTNBwNOToG0TG", note: "Night-time thriller ad for the Cheruvathoor exhibition" },
    { key: "hope-live",     title: "The Hope: Live Showcase", client: "City Gold",          category: "Brand Ads", ratio: "9:16", runtime: "0:55", poster: P("05"), drive: "14zpFhXDuIjynSC-Wu2MtPNDfVZxuTb0r" },
    { key: "citygold-13",   title: "Faces of City Gold",       client: "City Gold",          category: "Brand Ads", ratio: "9:16", runtime: "1:02", poster: P("02"), drive: "1S-v2iQ8siPY9JXH5cvj8uCoQmLDWeHrI" },
    { key: "market-city",   title: "Market City",              client: "Market City",        category: "Brand Ads", ratio: "16:9", runtime: "1:10", poster: P("10"), drive: "1MbwW1DLTvRHvgnLeGGcSNXw7lbQi5UYY", note: "Voice-over brand film, delivered in 4K" },
    { key: "course-trending", title: "Course Ad: Trending Editing", client: "Video editing course", category: "Presentation Ads", ratio: "9:16", runtime: "0:23", poster: P("course-trending"), drive: "1GYLaq_YxSIPo0LyKW-e85bIS_ptCx9rI" },
    { key: "course-industry", title: "Course Ad: Industry Experience", client: "Video editing course", category: "Presentation Ads", ratio: "9:16", runtime: "0:30", poster: P("course-industry"), drive: "1vjlSDvUpeUahMu0Jev0oM_S4obkrr6mm" },
    { key: "course-studio", title: "Course Ad: Creative Studio", client: "Video editing course", category: "Presentation Ads", ratio: "9:16", runtime: "0:29", poster: P("course-studio"), drive: "1VPtZx6J4-nOPmZpS6XkG5429ll84JNOY" },
    { key: "graphic-ad",    title: "Graphic Design: Ad",      client: "Evoka",              category: "Presentation Ads", ratio: "9:16", runtime: "",     poster: P("14"), drive: "1kTUPedB8JqGU2g4-X-6OCsYClwmc6b31" },
    { key: "kidnap-ad",     title: "Kidnap: Ad",              client: "Evoka",              category: "Brand Ads", ratio: "9:16", runtime: "",     poster: P("29"), drive: "1rPvD3VRk2bpziNm6OdwydEFUdGFaNplZ" },
    { key: "pres-ad-final", title: "Presentation Ad",          client: "Evoka",              category: "Presentation Ads", ratio: "9:16", runtime: "",     poster: P("pres-ad-final"),      drive: "1BaLzpU1n6-gSf3yqOyNdjWBLf5VBG0ED" },
    { key: "pres-ad-2",     title: "Presentation Ad II",       client: "Evoka",              category: "Presentation Ads", ratio: "9:16", runtime: "",     poster: P("12"), drive: "14YdO4wtcYY65AXKX5KDP5Qd3Dr2_NBLs" },
    { key: "pres-ad-3",     title: "Presentation Ad III",      client: "Evoka",              category: "Presentation Ads", ratio: "9:16", runtime: "1:05", poster: P("pres-ad-3"),      drive: "114eJD4L-hH6pNimxYRuqe72P_bGULZwD" },
    { key: "zoo-tiger",     title: "Meet the Wild: Tiger",    client: "Zoological Park",    category: "Zoo", ratio: "9:16", runtime: "",     poster: P("18"), drive: "1nIAuOKMkJGoWzbeHOiW_Wc8Cd_VbBZ5P" },
    { key: "zoo-rhea",      title: "Meet the Wild: Rhea",     client: "Zoological Park",    category: "Zoo", ratio: "9:16", runtime: "",     poster: P("19"), drive: "1SfQ5aQbF7DaByOHKkSvyKql4_asfOPbl" },
    { key: "zoo-leopard",   title: "Meet the Wild: Leopard",  client: "Zoological Park",    category: "Zoo", ratio: "9:16", runtime: "",     poster: P("22"), drive: "1xywmlB-NInTjeh132b4Mu1ldRw7ZEIyz" },
    { key: "zoo-tiger-2",   title: "Meet the Wild: Stripes",  client: "Zoological Park",    category: "Brand Ads", ratio: "9:16", runtime: "",     poster: P("23"), drive: "1sWPRQqNYrW4aGBdAI1gHgrzlx4ChWEUg" },
    { key: "zoo-bts",       title: "Meet the Wild: Behind the Scenes", client: "Zoological Park", category: "Brand Ads", ratio: "9:16", runtime: "", poster: P("21"), drive: "19d0SdiMBtjD_HbxV06fBsYexk5xC4Z7U" },
    { key: "shahla-1",      title: "Makeup Masterclass",       client: "Shahla Backer",      category: "Programs", ratio: "9:16", runtime: "",     poster: P("16"), drive: "1e8t4RN_ivHArYebsuHVxp2bErCU_JQBN" },
    { key: "shahla-2",      title: "Makeup Masterclass II",    client: "Shahla Backer",      category: "Programs", ratio: "9:16", runtime: "",     poster: P("shahla-2"),      drive: "1iVSBqlZU_UmpTgIxrpFzUN2rFzELTPHe" },
    { key: "shahla-3",      title: "Makeup Masterclass III",   client: "Shahla Backer",      category: "Programs", ratio: "9:16", runtime: "1:01", poster: P("shahla-3"),      drive: "1JaqAcVGsUFZkFabU7yldsrqLvsJNcxeX" },

    // ---- Events ---------------------------------------------------------------
    { key: "gc-annual",     title: "Golden Cup: Annual Day",  client: "Golden Cup",         category: "Programs",    ratio: "9:16", runtime: "2:23", poster: P("gc-annual"),      drive: "1e0A5RIHkyyuTU1suQSXnJnFXH1lVTKMl" },
    { key: "gc-teaser",     title: "Golden Cup: Teaser",      client: "Golden Cup",         category: "Programs",    ratio: "9:16", runtime: "0:29", poster: P("07"), drive: "1lcW4GTIJA4AcLBHuXrAWM5h_cXTKu81c" },
    { key: "gc-guest",      title: "Golden Cup: Guests",      client: "Golden Cup",         category: "Programs",    ratio: "9:16", runtime: "0:37", poster: P("gc-guest"),      drive: "1kE46sSJKsAtgaF2a_8pL8cifJJUSeb-y" },
    { key: "gc-nihal",      title: "Golden Cup: The Entry",   client: "Golden Cup",         category: "Programs",    ratio: "9:16", runtime: "0:32", poster: P("09"), drive: "1J0wRGJ3mxDri5oOTGTlvmmMI5wqECCCO" },

    // ---- Weddings -------------------------------------------------------------
    { key: "rr-wedding",    title: "Rafi & Rasna · Shabir & Naharin", client: "Wedding film", category: "Weddings", ratio: "16:9", runtime: "", poster: P("38"), drive: "1I5P3SqBVV8Q0ZQ1dwDagsi-0B7ZV7jkF" },
    { key: "aswani",        title: "Aswani & Sanjay",          client: "Miller",             category: "Weddings",  ratio: "16:9", runtime: "",     poster: P("36"), drive: "1Hagt4Z7nuC-fJYvcvK0JSy6qpI19UFq3" },
    { key: "sahla",         title: "Sahla & Noufal: Reception", client: "Wedding film",     category: "Weddings",  ratio: "16:9", runtime: "3:57", poster: P("42"), drive: "1i0idOb1hFcUNWmPLsed7jPMFUSakMYPc" },
    { key: "nehla",         title: "Nehla & Shafi",            client: "Pastel Frames",      category: "Weddings",  ratio: "16:9", runtime: "",     poster: P("34"), drive: "1hX14hcEqcz2HJDtYwn-nfnYfsD4h9HbV" },
    { key: "elizabeth",     title: "Elizabeth & Prigin: Save the Date", client: "Pastel Frames", category: "Weddings", ratio: "16:9", runtime: "", poster: P("37"), drive: "1jA7NMcE_zmKLU6Ne6NqS4D8QnixIaa0z" },
    { key: "wedding-hl",    title: "Wedding Highlights",       client: "Wedding film",       category: "Weddings",  ratio: "16:9", runtime: "",     poster: P("45"), drive: "1i38Fo_aWCBhr23AlziijFYl6AolLnM8A" },
    { key: "shifa",         title: "Shifa: Before the Vows",  client: "Pastel Frames",      category: "Weddings",  ratio: "5:4",  runtime: "",     poster: P("43"), drive: "1nrnvTXDJB_BCtBMnpQ9CmR8SOOr6rI9s" },
    { key: "vivek",         title: "Vivek & Dhanya",           client: "Pastel Frames",      category: "Weddings",  ratio: "5:4",  runtime: "",     poster: P("44"), drive: "10qDuVUU6V9i9Ti3lLjVQ5uenGtWPa5qE" },
    { key: "bridal-ad",     title: "The Bride: Ad",           client: "Pastel Frames",      category: "Weddings",  ratio: "27:40", runtime: "",    poster: P("35"), drive: "1aL-zYo9hc1IbMnZGcQvksJ0fma3sWYN7" },
    { key: "miller-reel-1", title: "Wedding Reel I",           client: "Miller",             category: "Weddings",  ratio: "9:16", runtime: "",     poster: P("miller-reel-1"),      drive: "1xSvTUYvN9CFTvRvTVx_W_NIQbokQA0yL" },
    { key: "miller-reel-2", title: "Wedding Reel II",          client: "Miller",             category: "Weddings",  ratio: "9:16", runtime: "",     poster: P("40"), drive: "1SK6F7kgLpa3lzuNfjfNtd6E-DS-quky0" },
    { key: "miller-reel-3", title: "Wedding Reel III",         client: "Miller",             category: "Weddings",  ratio: "5:4",  runtime: "",     poster: P("miller-reel-3"),      drive: "1Lg3czvDILGQZVo2lW-bR0bfnQfCWZH4S" },

    // ---- Short & concept films ------------------------------------------------
    { key: "art-600",       title: "The Art of 600mm",         client: "Concept film",       category: "Short Films", ratio: "4:3", runtime: "",   poster: P("20"), drive: "1wuAYyJD_T09gFWA4btBdtZs4jDVyUFk_", note: "A wildlife photographer and his lens" },
    { key: "creative-block",title: "Creative Block",           client: "Concept film",       category: "Short Films", ratio: "5:4", runtime: "",   poster: P("26"), drive: "1rEtKJFiMs75oldh64EA8a51eO6p9-pOk" },
    { key: "afsal",         title: "Afsal Hathim",             client: "Concept film",       category: "Short Films", ratio: "4:3", runtime: "",   poster: P("27"), drive: "1o2pX-jI1TGhSzVSjVP4L8OjLIuwcWuvi" },
    { key: "design-student",title: "Design Student",           client: "Evoka",              category: "Short Films", ratio: "16:9", runtime: "",  poster: P("28"), drive: "1BttG1-sSDyuwkFcjH4QelViUjsBQAiE7" },
    { key: "labour-day",    title: "Labour Day",               client: "Concept film",       category: "Short Films", ratio: "9:16", runtime: "",  poster: P("30"), drive: "10VC74VEjsIk6ThePiU1z_ltcC5mbT1UB" },
    { key: "zahwa",         title: "Zahwa",                    client: "Concept film",       category: "Short Films", ratio: "4:5", runtime: "",   poster: "",      drive: "1qcVxhRmY5PJTWB-lSyx80-ZkDKHK_A--" },
    { key: "photo-assign",  title: "Photography Assignment",   client: "Evoka", category: "Class", ratio: "9:16", runtime: "0:35", poster: P("photo-assign"), drive: "11m2UyZ01CZ8E6C3iR4JEvqKRfL1M6Gbx" },
    { key: "outdoor-b",     title: "Outdoor Project",          client: "Evoka", category: "Class", ratio: "5:4", runtime: "0:25", poster: P("outdoor-b"), drive: "1oAxewR9Us9QEDT9vgSX44JSRFZgLlM-x" },

    // ---- Fast cuts ------------------------------------------------------------
    { key: "evolam",        title: "Evolam",                   client: "Evoka",              category: "Programs", ratio: "16:9", runtime: "",    poster: P("32"), drive: "1FCp0tZ6BdYuSGfyV5ggEd214n5A81dZC" },
    { key: "freshers",      title: "Freshers",                 client: "Evoka",              category: "Programs", ratio: "5:4",  runtime: "",    poster: P("33"), drive: "1mAaZ5so-SKlPS2_H9_PXxe4OFTVI9HaZ", note: "Beat-synced freshers' day edit: motion, light and speed" },
  ].map((w) => {
    // js/media.js (generated) lists the clips that have actually been cut.
    const m = (window.MEDIA || {})[w.key];
    return {
      ...w,
      preview: m ? V(w.key) : "",                                   // 5 s muted hover clip
      poster: w.poster || (m ? `assets/posters/clip-${w.key}.webp` : ""), // clip frame when the Drive thumbnail was blank
      runtime: w.runtime || (m ? m.runtime : ""),
      full: D(w.drive),
      tag: w.category,
    };
  });

  const pick = (keys) => keys.map((k) => works.find((w) => w.key === k));

  // Kept OFF the site for now (still listed above, so any can come back by deleting
  // its key here): cards with no usable poster, plus the longer / repeated pieces,
  // so the archive shows about half of the work and every card is filled.
  const parked = new Set([
    // kept off: repeats of a series and pieces with no usable poster
    "zoo-tiger-2", "zoo-bts", "sahla",
    "zahwa", "design-student",
  ]);

  window.SITE = {
    // ---- Identity -----------------------------------------------------------
    brand: "SHALOOK",                     // from "Film by Shalook" on his own work — TODO confirm spelling/case
    name: "Shalook",                      // TODO full name for the giant hero text
    firstName: "Shalook",
    role: "Video Editor & Filmmaker",
    location: "Kerala, India",            // TODO city
    email: "hello@shalook.in",            // TODO real email
    phone: "+91 79025 64481",             // WhatsApp + calls (footer shows it as a tap-to-call link)
    bookingUrl: "https://wa.me/917902564481", // "Book a call" opens a WhatsApp chat
    kicker: "Filmmaker · Video Editor · Kerala",   // line above the hero headline
    roles: ["Editor", "Colourist", "Filmmaker", "Photographer"], // flip past on the loading screen, then his name

    // ---- Hero ---------------------------------------------------------------
    hero: {
      headline: ["Every frame", "earns its", "*place.*"], // *word* = serif italic accent line
      sub: "Cinematic films and visuals for brands, events and stories worth remembering.",
      portrait: "assets/img/hero-camera.webp", // hero only: him behind the camera (dark studio photo)
      portraitIsPhoto: true,                // full photo, not a cut-out: edges are feathered into the hero
      oldPortrait: "assets/img/portrait.webp", // test cut-out from a photo of the screen — swap for the original photo when it arrives
      // counted from the Drive folder, then +2 and shown with a "+" (more work exists than is uploaded).
      // To show the exact count again: set the +2 to +0 and suffix to "".
      stats: [
        { label: "Edits in the archive", value: works.length + 2, suffix: "+" },
        { label: "Brands & studios", value: 9 + 2, suffix: "+" },
      ],
      tools: ["Pr", "Ae", "Dv", "Ps"],      // TODO confirm which software he uses
    },

    // ---- Stills: photo wall (js/drift-wall.js). Zoo campaign (Thrissur Zoological Park), Kevabox jewellery and the WedsIndia launch.
    stills: [
      { image: "assets/img/wall/zoo-tiger1.webp", title: "Tiger, Thrissur Zoological Park" },
      { image: "assets/img/wall/zoo-leopard1.webp", title: "Leopard, Thrissur Zoological Park" },
      { image: "assets/img/wall/rashmika-1.webp", title: "Rashmika Mandanna at the WedsIndia launch" },
      { image: "assets/img/wall/keva1.webp", title: "Kevabox jewellery, product shot 1" },
      { image: "assets/img/wall/zoo-stork1.webp", title: "White stork, Thrissur Zoological Park" },
      { image: "assets/img/wall/zoo-a.webp", title: "Silver pheasant, Thrissur Zoological Park" },
      { image: "assets/img/wall/zoo-tiger2.webp", title: "Tiger, Thrissur Zoological Park" },
      { image: "assets/img/wall/keva2.webp", title: "Kevabox jewellery, product shot 2" },
      { image: "assets/img/wall/rashmika-2.webp", title: "Rashmika Mandanna at the WedsIndia launch" },
      { image: "assets/img/wall/zoo-leopard2.webp", title: "Leopard, Thrissur Zoological Park" },
      { image: "assets/img/wall/zoo-c.webp", title: "Pelican, Thrissur Zoological Park" },
      { image: "assets/img/wall/keva3.webp", title: "Kevabox jewellery, product shot 3" },
      { image: "assets/img/wall/zoo-stork2.webp", title: "White stork, Thrissur Zoological Park" },
      { image: "assets/img/wall/zoo-b.webp", title: "Emu, Thrissur Zoological Park" },
      { image: "assets/img/wall/zoo-tiger3.webp", title: "Tiger, Thrissur Zoological Park" },
      { image: "assets/img/wall/rashmika-3.webp", title: "Rashmika Mandanna at the WedsIndia launch" },
      { image: "assets/img/wall/keva4.webp", title: "Kevabox jewellery, product shot 4" },
      { image: "assets/img/wall/zoo-pelican2.webp", title: "Pelican, Thrissur Zoological Park" },
    ],

    // ---- Wedding photography (home, js/masonry.js): grid images 640 wide + full-size copies.
    weddingPhotos: [
      { img: "assets/img/weddings/w00596.webp", full: "assets/img/weddings/full/w00596.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00402.webp", full: "assets/img/weddings/full/w00402.webp", w: 640, h: 427 },
      { img: "assets/img/weddings/p07764.webp", full: "assets/img/weddings/full/p07764.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00632.webp", full: "assets/img/weddings/full/w00632.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/b00004.webp", full: "assets/img/weddings/full/b00004.webp", w: 640, h: 800 },
      { img: "assets/img/weddings/w01017.webp", full: "assets/img/weddings/full/w01017.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/p07766.webp", full: "assets/img/weddings/full/p07766.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00704.webp", full: "assets/img/weddings/full/w00704.webp", w: 640, h: 853 },
      { img: "assets/img/weddings/w00260.webp", full: "assets/img/weddings/full/w00260.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/p07984.webp", full: "assets/img/weddings/full/p07984.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/w01005.webp", full: "assets/img/weddings/full/w01005.webp", w: 640, h: 800 },
      { img: "assets/img/weddings/b09402.webp", full: "assets/img/weddings/full/b09402.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00933.webp", full: "assets/img/weddings/full/w00933.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/p08022.webp", full: "assets/img/weddings/full/p08022.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w05228.webp", full: "assets/img/weddings/full/w05228.webp", w: 640, h: 853 },
      { img: "assets/img/weddings/w00549.webp", full: "assets/img/weddings/full/w00549.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/p08029.webp", full: "assets/img/weddings/full/p08029.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00757.webp", full: "assets/img/weddings/full/w00757.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/b00038.webp", full: "assets/img/weddings/full/b00038.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/w08970.webp", full: "assets/img/weddings/full/w08970.webp", w: 640, h: 800 },
      { img: "assets/img/weddings/p08052.webp", full: "assets/img/weddings/full/p08052.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/w00833.webp", full: "assets/img/weddings/full/w00833.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00494.webp", full: "assets/img/weddings/full/w00494.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/p08065.webp", full: "assets/img/weddings/full/p08065.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w04643.webp", full: "assets/img/weddings/full/w04643.webp", w: 640, h: 853 },
      { img: "assets/img/weddings/b09319.webp", full: "assets/img/weddings/full/b09319.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00341.webp", full: "assets/img/weddings/full/w00341.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/p08085.webp", full: "assets/img/weddings/full/p08085.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w06216.webp", full: "assets/img/weddings/full/w06216.webp", w: 640, h: 800 },
      { img: "assets/img/weddings/w00551.webp", full: "assets/img/weddings/full/w00551.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/p08101.webp", full: "assets/img/weddings/full/p08101.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/w00969.webp", full: "assets/img/weddings/full/w00969.webp", w: 640, h: 853 },
      { img: "assets/img/weddings/b00019.webp", full: "assets/img/weddings/full/b00019.webp", w: 640, h: 853 },
      { img: "assets/img/weddings/w01531.webp", full: "assets/img/weddings/full/w01531.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/p08129.webp", full: "assets/img/weddings/full/p08129.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00746.webp", full: "assets/img/weddings/full/w00746.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w02727.webp", full: "assets/img/weddings/full/w02727.webp", w: 640, h: 800 },
      { img: "assets/img/weddings/p08141.webp", full: "assets/img/weddings/full/p08141.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00591.webp", full: "assets/img/weddings/full/w00591.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/b09482.webp", full: "assets/img/weddings/full/b09482.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/w09574.webp", full: "assets/img/weddings/full/w09574.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/p08197.webp", full: "assets/img/weddings/full/p08197.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/w00790.webp", full: "assets/img/weddings/full/w00790.webp", w: 640, h: 853 },
      { img: "assets/img/weddings/w01598.webp", full: "assets/img/weddings/full/w01598.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/p08236.webp", full: "assets/img/weddings/full/p08236.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00327.webp", full: "assets/img/weddings/full/w00327.webp", w: 640, h: 800 },
      { img: "assets/img/weddings/b09296.webp", full: "assets/img/weddings/full/b09296.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w04597.webp", full: "assets/img/weddings/full/w04597.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/p08289.webp", full: "assets/img/weddings/full/p08289.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w00992.webp", full: "assets/img/weddings/full/w00992.webp", w: 640, h: 853 },
      { img: "assets/img/weddings/w07668.webp", full: "assets/img/weddings/full/w07668.webp", w: 640, h: 640 },
      { img: "assets/img/weddings/w00633.webp", full: "assets/img/weddings/full/w00633.webp", w: 640, h: 960 },
      { img: "assets/img/weddings/w09602.webp", full: "assets/img/weddings/full/w09602.webp", w: 640, h: 800 },
      { img: "assets/img/weddings/b09438.webp", full: "assets/img/weddings/full/b09438.webp", w: 640, h: 800 },
    ],

    // ---- BTS page (bts.html, js/bts.js): behind-the-scenes clips in an upright grid.
    // image = still, clip = 5s silent preview loop (plays on hover), drive = full video in the lightbox.
    btsVideos: [
      { image: "assets/video/bts/bts-01.webp", clip: "assets/video/bts/bts-01.mp4", title: "In the crowd", description: "Behind the scenes, clip 01", drive: "10_GhZvXzqnOEJdh4c2M9S9TzAQvYD_bO", ratio: "9:16" },
      { image: "assets/video/bts/bts-02.webp", clip: "assets/video/bts/bts-02.mp4", title: "Rooftop setup", description: "Behind the scenes, clip 02", drive: "144wrM8_usQhKLnIEciEBqQxv6zaa74uz", ratio: "9:16" },
      { image: "assets/video/bts/bts-03.webp", clip: "assets/video/bts/bts-03.mp4", title: "Terrace shoot", description: "Behind the scenes, clip 03", drive: "1TKYJz7BgS5Gx3P_byDS755cif0nrKye1", ratio: "9:16" },
      { image: "assets/video/bts/bts-04.webp", clip: "assets/video/bts/bts-04.mp4", title: "Street mural shoot", description: "Behind the scenes, clip 04", drive: "1dmubsPeBSdHCRn75FV9vycs2oYFsfWV5", ratio: "9:16" },
      { image: "assets/video/bts/bts-05.webp", clip: "assets/video/bts/bts-05.mp4", title: "Lighting the mural", description: "Behind the scenes, clip 05", drive: "1aXDmhEP5umQKhVB5jwyAPjUZL0lnGhq4", ratio: "9:16" },
      { image: "assets/video/bts/bts-06.webp", clip: "assets/video/bts/bts-06.mp4", title: "Down the lane", description: "Behind the scenes, clip 06", drive: "1zY8ZxiwK2lT2vHQZmjmak9j1P3c6i3CM", ratio: "9:16" },
      { image: "assets/video/bts/bts-07.webp", clip: "assets/video/bts/bts-07.mp4", title: "Porch scene", description: "Behind the scenes, clip 07", drive: "1mf1tpd58UWk0JNFB6p-NUnPZoU5-w5wV", ratio: "9:16" },
      { image: "assets/video/bts/bts-08.webp", clip: "assets/video/bts/bts-08.mp4", title: "Low angle, rolling", description: "Behind the scenes, clip 08", drive: "15JJxKKePhgpk-ppWcE2f7bQCYZZX5lfW", ratio: "9:16" },
      { image: "assets/video/bts/bts-09.webp", clip: "assets/video/bts/bts-09.mp4", title: "Live monitor", description: "Behind the scenes, clip 09", drive: "1dPK9-k5sJ0IeTg1MbzOTVo4t-rtxwx-c", ratio: "9:16" },
      { image: "assets/video/bts/bts-10.webp", clip: "assets/video/bts/bts-10.mp4", title: "Gimbal walk", description: "Behind the scenes, clip 10", drive: "15sx5SwQX-zmmqzYvFoSDoDtO7XTbmSUg", ratio: "9:16" },
      { image: "assets/video/bts/bts-11.webp", clip: "assets/video/bts/bts-11.mp4", title: "Under the trees", description: "Behind the scenes, clip 11", drive: "1nYc0uLdovPvGHP0Zg_fMvVk1SM97C8ID", ratio: "9:16" },
      { image: "assets/video/bts/bts-12.webp", clip: "assets/video/bts/bts-12.mp4", title: "Low in the garden", description: "Behind the scenes, clip 12", drive: "1oYBir4pHh_PZAZhkKh7_Wgr9ISPaQMiC", ratio: "9:16" },
      { image: "assets/video/bts/bts-13.webp", clip: "assets/video/bts/bts-13.mp4", title: "Studio interview", description: "Behind the scenes, clip 13", drive: "1wz9jmcUwFAUHriaRIEWR3cgOl7swY6YD", ratio: "9:16" },
      { image: "assets/video/bts/bts-14.webp", clip: "assets/video/bts/bts-14.mp4", title: "Press line", description: "Behind the scenes, clip 14", drive: "1o9_lDbI8gGGH2cPSr52jy0RsSJanGDx-", ratio: "9:16" },
      { image: "assets/video/bts/bts-15.webp", clip: "assets/video/bts/bts-15.mp4", title: "Media scrum", description: "Behind the scenes, clip 15", drive: "18zYd9HHu_7fWsR9VuaLzxKS46qOdiWyc", ratio: "9:16" },
      { image: "assets/video/bts/bts-16.webp", clip: "assets/video/bts/bts-16.mp4", title: "Hill view", description: "Behind the scenes, clip 16", drive: "1VMGOkxMugU988QDTENRdV_F5fvex_1jB", ratio: "9:16" },
      { image: "assets/video/bts/bts-17.webp", clip: "assets/video/bts/bts-17.mp4", title: "Tabletop tripod", description: "Behind the scenes, clip 17", drive: "1zJgqygNz7CnVFOuG-n88zFgvNa0mz71X", ratio: "9:16" },
      { image: "assets/video/bts/bts-18.webp", clip: "assets/video/bts/bts-18.mp4", title: "On the water", description: "Behind the scenes, clip 18", drive: "1-lANn4q5-v-EmvtYRxHJo3hvV18_9kCS", ratio: "16:9" },
      { image: "assets/video/bts/bts-19.webp", clip: "assets/video/bts/bts-19.mp4", title: "Checking focus", description: "Behind the scenes, clip 19", drive: "1SwGNQCSttVzYZae5xl8YlT9VBi_qLxgE", ratio: "16:9" },
      { image: "assets/video/bts/bts-20.webp", clip: "assets/video/bts/bts-20.mp4", title: "Field shoot", description: "Behind the scenes, clip 20", drive: "1PJTMrnmkKfBtwT0wKLlFRNB1ObZCXczK", ratio: "9:16" },
      { image: "assets/video/bts/bts-21.webp", clip: "assets/video/bts/bts-21.mp4", title: "Street scene", description: "Behind the scenes, clip 21", drive: "1xwPRUlxGzAxvuAEsvrvFSZTtuuY15HB9", ratio: "9:16" },
      { image: "assets/video/bts/bts-22.webp", clip: "assets/video/bts/bts-22.mp4", title: "Tripod street shot", description: "Behind the scenes, clip 22", drive: "1Z7Aydp7hIiQEjwwhJyzhDFuIuXk_Nr3k", ratio: "9:16" },
      { image: "assets/video/bts/bts-23.webp", clip: "assets/video/bts/bts-23.mp4", title: "Indoor gimbal", description: "Behind the scenes, clip 23", drive: "1JmMSVgvsBUNpgE3zg3F39zt0ACBP0wx_", ratio: "9:16" },
      { image: "assets/video/bts/bts-24.webp", clip: "assets/video/bts/bts-24.mp4", title: "Cafe scene", description: "Behind the scenes, clip 24", drive: "1lJzZIkxcwjnVCq9wrq2bBrD71Q4Eu0L1", ratio: "9:16" },
      { image: "assets/video/bts/bts-25.webp", clip: "assets/video/bts/bts-25.mp4", title: "Close focus", description: "Behind the scenes, clip 25", drive: "1KTXey5RiT-FlL6yMPfEhOySD8zyNtAv-", ratio: "9:16" },
      { image: "assets/video/bts/bts-26.webp", clip: "assets/video/bts/bts-26.mp4", title: "Courtyard shoot", description: "Behind the scenes, clip 26", drive: "1hNjQDUkdxE4v0LfTPap_tYH8nKw4qHCt", ratio: "9:16" },
      { image: "assets/video/bts/bts-27.webp", clip: "assets/video/bts/bts-27.mp4", title: "Night shoot", description: "Behind the scenes, clip 27", drive: "1DtaOHlCrD47IYEqox7Vsl_SjfJmbEARV", ratio: "9:16" },
      { image: "assets/video/bts/bts-28.webp", clip: "assets/video/bts/bts-28.mp4", title: "Night street", description: "Behind the scenes, clip 28", drive: "1af7PxN4oouML1Sba8cVJJrAhWJ6Nj1ry", ratio: "9:16" },
      { image: "assets/video/bts/bts-29.webp", clip: "assets/video/bts/bts-29.mp4", title: "Shooting in the rain", description: "Behind the scenes, clip 29", drive: "1b3fAd3majufg6RYtFXX96tEeRvCG7Q5-", ratio: "9:16" },
      { image: "assets/video/bts/bts-30.webp", clip: "assets/video/bts/bts-30.mp4", title: "Showroom shoot", description: "Behind the scenes, clip 30", drive: "1PUgQeet-kW-1U5DBQNqYyxlMC7XbaGy0", ratio: "9:16" },
      { image: "assets/video/bts/bts-31.webp", clip: "assets/video/bts/bts-31.mp4", title: "Stage setup", description: "Behind the scenes, clip 31", drive: "1_IeTXHkwtoz7A7Z7LMLKa1Bk14uyI4dF", ratio: "9:16" },
      { image: "assets/video/bts/bts-32.webp", clip: "assets/video/bts/bts-32.mp4", title: "Event stage", description: "Behind the scenes, clip 32", drive: "1gQvUcjekrvI6GGXJccBLxcI4OnIKDMTE", ratio: "9:16" },
      { image: "assets/video/bts/bts-33.webp", clip: "assets/video/bts/bts-33.mp4", title: "Car shoot", description: "Behind the scenes, clip 33", drive: "1AB9NxJgfUAVRSrFEYh95WV9tpYb9F5yW", ratio: "9:16" },
      { image: "assets/video/bts/bts-34.webp", clip: "assets/video/bts/bts-34.mp4", title: "Two cameras", description: "Behind the scenes, clip 34", drive: "1WnA3PIDCHQkSc3-La2lQV_yiE_LO9YEc", ratio: "9:16" },
      { image: "assets/video/bts/bts-35.webp", clip: "assets/video/bts/bts-35.mp4", title: "Product setup", description: "Behind the scenes, clip 35", drive: "1N4bq3XTQzKWL6ha5KZRtw50_1XvxsiYE", ratio: "9:16" },
      { image: "assets/video/bts/bts-36.webp", clip: "assets/video/bts/bts-36.mp4", title: "Tethered shoot", description: "Behind the scenes, clip 36", drive: "1a4w9ULtqL7tBzNXOOpU2Sr-LHIRZI-Ni", ratio: "9:16" },
      { image: "assets/video/bts/bts-37.webp", clip: "assets/video/bts/bts-37.mp4", title: "Lighting the set", description: "Behind the scenes, clip 37", drive: "1sliDUHC52891sv6hSei7PCgqxYbyxLnE", ratio: "9:16" },
    ],

    // ---- Client logos (marquee): cream one-colour versions made from the logo folder ----
    // k = logo height as a share of the box width (keeps wide and tall logos equally strong)
    clients: [
      { name: "City Gold", logo: "assets/logos/city-gold.webp", k: 0.178 },
      { name: "Miller Creatives", logo: "assets/logos/miller.webp", k: 0.208 },
      { name: "Golden Cup", logo: "assets/logos/golden-cup.webp", k: 0.225 },
      { name: "MarketCity", logo: "assets/logos/marketcity.webp", k: 0.262 },
      { name: "Nesto", logo: "assets/logos/nesto.webp", k: 0.300 },
      { name: "Pastel Frames", logo: "assets/logos/pastel-frames.webp", k: 0.218 },
      { name: "Kevabox", logo: "assets/logos/kevabox.webp", k: 0.133 },
      { name: "Helping Hands", logo: "assets/logos/helping-hands.webp", k: 0.159 },
      { name: "Mesta Hotel", logo: "assets/logos/mesta.webp", k: 0.298 },
      { name: "Dr. Moopen's Medical College", logo: "assets/logos/moopens.webp", k: 0.169 },
      { name: "IRE", logo: "assets/logos/ire.webp", k: 0.254 },
      { name: "Skillage Academy", logo: "assets/logos/skillage.webp", k: 0.17 },
    ],

    // ---- About ---------------------------------------------------------------
    about: {
      intro: "I'm Muhammed Nishal, a filmmaker and video editor with 4+ years of experience creating cinematic films for brands, events and weddings through visual storytelling.",
      body: "From jewellery photography and brand campaigns to Kerala Government zoo campaigns, college films and wedding films, I approach every project with the same attention to detail, creativity and visual storytelling.",
      photo: "",                            // plain photo (used only when card is off)
      // React Bits ProfileCard in the About photo slot (tilt + holo foil + glare)
      card: { photo: "assets/img/about-camera.webp", handle: "film.by.shalook", status: "Available for projects", contact: "Contact" }, // handle = Instagram
      // Right column, above the body text: how he works (Shalook's own words)
      lead: "Every project has something worth watching. My approach is to bring it to life.",
      principles: [
        { title: "Shooting", text: "Capturing the right moments, details and angles with creative camera work and proper lighting." },
        { title: "Editing", text: "Bringing footage together with smooth cuts, sound effects, music and colour grading to create a polished final video." },
        { title: "Beyond the Work", text: "Good filmmaking goes beyond visuals. It's about understanding the vision, communicating ideas and making sure every project delivers what the client expects." },
      ],
      counters: [
        { label: "Brand ads & campaigns", value: works.filter((w) => w.category === "Brand Ads").length + 2, suffix: "+" },
        { label: "Wedding films", value: works.filter((w) => w.category === "Weddings").length + 2, suffix: "+" },
        { label: "Short films", value: works.filter((w) => w.category === "Short Films").length + 2, suffix: "+" },
      ],
    },

    // ---- Services (what the archive actually shows) -------------------------
    services: [
      { title: "Ad Films & Brand Reels", text: "Creating brand-focused visuals through creative ad film shoots, cinematography and editing that reflect the brand's identity." },
      { title: "Short & Concept Films", text: "Developing creative concepts and bringing them to life through visual storytelling, shooting and editing." },
      { title: "Event Highlights", text: "Capturing key moments and turning them into engaging highlight films." },
      { title: "Wedding Films", text: "Preserving real emotions and memorable moments through cinematic storytelling." },
      { title: "Fast-cut Edits", text: "Dynamic, beat-synced edits for reels, events and promotional campaigns." },
      { title: "Colour Grading & Photography", text: "Capturing unique perspectives and enhancing every frame through light, colour, composition and mood." },
      { title: "Photography & Videography Faculty", text: "Trained 200+ students in photography and videography, sharing practical knowledge, creative techniques and industry experience to help aspiring visual storytellers develop their skills." },
    ],

    // ---- Home page picks (keys from `works`) --------------------------------
    // Work section, in this order: Ad Films, Programs, Presentation Ads (4 each), then wedding films
    reels: pick(["hope-film", "hope-auto", "citygold-13", "market-city"]),
    programs: pick(["wedsindia-launch", "gc-annual", "shahla-1", "gc-teaser"]),
    presentation: pick(["pres-ad-3", "pres-ad-2", "graphic-ad", "pres-ad-final"]),
    films: pick(["rr-wedding", "aswani", "nehla", "elizabeth"]),
    showreel: "",                           // TODO 60–90 s showreel

    // ---- Archive page (work.html) — every video --------------------------------
    archiveFilters: ["All", "Brand Ads", "Zoo", "Programs", "Presentation Ads", "Weddings", "Class", "Short Films"],
    // Projects page: one section per type, never mixed. Section titles by category:
    archiveGroups: { "Brand Ads": "Ad Films", "Zoo": "Zoo", "Programs": "Programs", "Presentation Ads": "Presentation Ads", "Weddings": "Wedding Films", "Class": "Class", "Short Films": "Short & Concept Films" },
    // grouped in that order; inside Ad Films these three come first
    archive: (() => {
      const order = ["Brand Ads", "Zoo", "Programs", "Presentation Ads", "Weddings", "Class", "Short Films"];
      const lead = ["hope-film", "hope-auto", "citygold-13", "market-city"];
      const rank = (w) => (lead.includes(w.key) ? lead.indexOf(w.key) - 10 : 0);
      return works.filter((w) => !parked.has(w.key))
        .map((w, i) => ({ w, i }))
        .sort((a, b) => order.indexOf(a.w.category) - order.indexOf(b.w.category) || rank(a.w) - rank(b.w) || a.i - b.i)
        .map((x) => x.w);
    })(),

    // ---- Testimonials — REAL quotes only. Section hides while this is empty. ---
    testimonials: [],

    // ---- Why work with me (home, accordion; the first point starts open) --------
    why: [
      { q: "One person, camera to final frame", a: "I plan the shoot, work the camera and finish every frame myself, so the look we agree on at the start is the look you get at the end." },
      { q: "An eye for light and story", a: "Every frame is composed on purpose: the light, the colour and the moment are chosen so your brand, your product or your event looks like itself at its best." },
      { q: "Simple to work with", a: "A clear plan before the shoot, quick replies on WhatsApp, and delivery on the date we set, sized for every platform you post on." },
    ],

    // ---- Contact form (end of every page) -------------------------------------
    // The form opens WhatsApp with the message filled in when `whatsapp` is set,
    // otherwise the visitor's mail app (to `email`). No server needed.
    contact: {
      title: "Let’s frame it.",
      sub: "",                            // optional line under the title (hidden while empty)
      whatsapp: "917902564481",           // digits only: the form opens a WhatsApp chat with the brief filled in
    },

    // ---- Socials ----------------------------------------------------------------
    socials: [
      { label: "Instagram", url: "https://www.instagram.com/film.by.shalook/" },
      { label: "LinkedIn", url: "https://www.linkedin.com/in/nishal-shalook-461279443/" },
      { label: "WhatsApp", url: "https://wa.me/917902564481" },
    ],
  };
})();

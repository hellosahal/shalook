/* ==========================================================================
   silk.js — always-moving satin light behind the hero (WebGL fragment shader).
   Colours come from --accent / --accent-2 in style.css, so a re-skin carries.
   Renders at reduced resolution, pauses when the hero is off screen, and
   draws a single still frame for prefers-reduced-motion. If WebGL is not
   available the CSS .silk blobs stay as the fallback.
   ========================================================================== */
(() => {
  const host = document.querySelector(".hero__bg");
  if (!host) return;

  const canvas = document.createElement("canvas");
  canvas.className = "silk-canvas";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hex = (v) => {
    const h = getComputedStyle(document.documentElement).getPropertyValue(v).trim().replace("#", "");
    const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  };
  const SCALE = 0.5; // render at half resolution: it is blurry light anyway
  const size = () => [Math.max(1, Math.round(host.clientWidth * SCALE)), Math.max(1, Math.round(host.clientHeight * SCALE))];

  const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
  const FRAG = `
    precision mediump float;
    uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse;
    uniform vec3 uA; uniform vec3 uB;

    void main(){
      vec2 uv = gl_FragCoord.xy / uRes;
      vec2 p = uv; p.x *= uRes.x / uRes.y;
      float t = uTime * 0.11;

      // warp the cloth so the folds drift and breathe
      vec2 q = p;
      q.y += 0.22 * sin(q.x * 1.5 + t * 2.1) + 0.08 * sin(q.x * 3.9 - t * 1.4);
      q.x += 0.14 * sin(q.y * 2.2 + t * 1.6);
      q += (uMouse - 0.5) * 0.06;

      // two families of diagonal folds = satin highlights
      float f = sin((q.x * 1.1 + q.y * 2.5) * 3.0 + t * 3.0 + 1.4 * sin(q.y * 1.4 - t));
      float g = sin((-q.x * 0.9 + q.y * 1.8) * 4.2 - t * 2.3);
      float sheen = pow(0.5 + 0.5 * f, 7.0) * 0.95 + pow(0.5 + 0.5 * g, 12.0) * 0.45;
      float body = 0.5 + 0.5 * sin((q.x + q.y) * 1.9 + t);

      // light falls from the top, floor goes black
      float fall = smoothstep(-0.05, 1.05, uv.y);
      vec3 col = mix(vec3(0.018, 0.016, 0.014), uA * 0.30, body * fall * 0.75);
      col += mix(uA, uB, sheen) * sheen * fall * 0.85;

      // vignette
      col *= smoothstep(1.35, 0.25, length((uv - vec2(0.5, 0.7)) * vec2(1.0, 1.25)));
      gl_FragColor = vec4(col, 1.0);
    }`;


  // The first WebGL context of a browser session can block for 1-2 s while the GPU driver starts up.
  // So the shader runs in a Web Worker on an OffscreenCanvas: that start-up happens off the main thread
  // and the loader + hero intro stay smooth. The CSS .silk blobs show until the first GL frame is ready.
  if ("transferControlToOffscreen" in canvas && typeof Worker === "function" && typeof OffscreenCanvas === "function") {
    const src = `
      const VERT = ${JSON.stringify(VERT)}, FRAG = ${JSON.stringify(FRAG)};
      let gl, uRes, uTime, uMouse, raf = 0, visible = true, reduce = false;
      const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
      const tick = (f) => (self.requestAnimationFrame ? self.requestAnimationFrame(f) : setTimeout(() => f(performance.now()), 16));
      const untick = (id) => (self.cancelAnimationFrame ? self.cancelAnimationFrame(id) : clearTimeout(id));
      const draw = (ms) => {
        mouse.x += (mouse.tx - mouse.x) * 0.04; mouse.y += (mouse.ty - mouse.y) * 0.04;
        gl.uniform2f(uMouse, mouse.x, mouse.y); gl.uniform1f(uTime, ms / 1000); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      const loop = (ms) => { draw(ms); raf = tick(loop); };
      const resize = (w, h) => { const c = gl.canvas; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; gl.viewport(0, 0, w, h); } gl.uniform2f(uRes, w, h); };
      onmessage = ({ data: m }) => {
        if (m.type === "init") {
          gl = m.canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
          if (!gl) { postMessage("fail"); return; }
          const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
          const prog = gl.createProgram();
          gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
          if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { postMessage("fail"); return; }
          gl.useProgram(prog);
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
          const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          const U = (n) => gl.getUniformLocation(prog, n);
          uRes = U("uRes"); uTime = U("uTime"); uMouse = U("uMouse");
          gl.uniform3fv(U("uA"), m.a); gl.uniform3fv(U("uB"), m.b);
          reduce = m.reduce; resize(m.w, m.h);
          draw(reduce ? 8000 : performance.now()); postMessage("ready");
          if (!reduce) raf = tick(loop);
        } else if (!gl) return;
        else if (m.type === "size") { resize(m.w, m.h); if (reduce) draw(8000); }
        else if (m.type === "mouse") { mouse.tx = m.x; mouse.ty = m.y; }
        else if (m.type === "visible" && !reduce) { visible = m.on; untick(raf); raf = 0; if (visible) raf = tick(loop); }
      };`;
    const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
    const worker = new Worker(url);
    host.prepend(canvas);
    const off = canvas.transferControlToOffscreen();
    const [w, h] = size();
    worker.postMessage({ type: "init", canvas: off, w, h, a: hex("--accent"), b: hex("--accent-2"), reduce }, [off]);
    worker.onmessage = ({ data }) => {
      if (data === "ready") host.classList.add("has-gl");
      else { canvas.remove(); worker.terminate(); }
      URL.revokeObjectURL(url);
    };
    addEventListener("resize", () => { const [w, h] = size(); worker.postMessage({ type: "size", w, h }); });
    addEventListener("pointermove", (e) => worker.postMessage({ type: "mouse", x: e.clientX / innerWidth, y: 1 - e.clientY / innerHeight }), { passive: true });
    new IntersectionObserver(([e]) => worker.postMessage({ type: "visible", on: e.isIntersecting })).observe(host);
    return;
  }

  // fallback (no OffscreenCanvas): render on the main thread as before
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return;
  host.prepend(canvas);
  // Compiled synchronously on purpose: this runs before the hero intro starts, so the GPU's one-off
  // shader build is out of the way before anything moves (deferring it landed it mid-intro = stutter).
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);
  host.classList.add("has-gl");

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = (n) => gl.getUniformLocation(prog, n);
  const uRes = U("uRes"), uTime = U("uTime"), uMouse = U("uMouse"), uA = U("uA"), uB = U("uB");

  gl.uniform3fv(uA, hex("--accent"));
  gl.uniform3fv(uB, hex("--accent-2"));

  const resize = () => {
    const w = Math.max(1, Math.round(host.clientWidth * SCALE));
    const h = Math.max(1, Math.round(host.clientHeight * SCALE));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(uRes, w, h);
  };
  resize();
  addEventListener("resize", resize);

  // pointer nudges the cloth, eased
  const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  addEventListener("pointermove", (e) => { mouse.tx = e.clientX / innerWidth; mouse.ty = 1 - e.clientY / innerHeight; });

  const draw = (ms) => {
    mouse.x += (mouse.tx - mouse.x) * 0.04;
    mouse.y += (mouse.ty - mouse.y) * 0.04;
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uTime, ms / 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  if (reduce) { draw(8000); return; }

  let raf = 0, visible = true;
  const loop = (ms) => { draw(ms); raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible) raf = requestAnimationFrame(loop);
  }).observe(host);
})();

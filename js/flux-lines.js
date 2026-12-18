/* ==========================================================================
   flux-lines.js — plain-JS port of React Bits' FluxLines (WebGL2).
   Glowing fluid contour lines that drift and curl around the cursor; a click
   stirs a swirl. Used as a warm background behind the Contact section.
   Renders only while the section is on screen.
   ========================================================================== */
(() => {
  const host = document.querySelector("[data-flux]");
  if (!host) return;
  // start the WebGL work only when the section is about to scroll into view, and in idle time,
  // so the first load is not blocked by GPU context + shader compile for effects nobody sees yet
  // Shader builds are started now but checked only once the GPU says they are done
  // (KHR_parallel_shader_compile), so asking for the link status never stalls the page.
  const linked = (gl, prog) => new Promise((res) => {
    const ext = gl.getExtension("KHR_parallel_shader_compile");
    const check = () => (!ext || gl.getProgramParameter(prog, ext.COMPLETION_STATUS_KHR)) ? res(gl.getProgramParameter(prog, gl.LINK_STATUS)) : setTimeout(check, 30);
    check();
  });
  const whenNear = (el, fn) => {
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect(); (window.requestIdleCallback || ((f) => setTimeout(f, 1)))(fn, { timeout: 700 });
    }, { rootMargin: "120% 0px" });
    io.observe(el);
  };
  whenNear(host, async () => {
  const OPT = {
    colors: ["#e8461a", "#ff8a45", "#ffc48a"],
    speed: 0.35, scale: 1.6, turbulence: 1, fluidity: 0.1, rimWidth: 0.2, sharpness: 2.5,
    shimmer: 1.5, glow: 1.6, lineWidth: 1, flow: [0, -1], opacity: 0.55,
    mouseStrength: 1, mouseRadius: 0.35, mouseDampening: 0.15, intro: 1.8,
  };
  const MAX = 8;
  const canvas = document.createElement("canvas");
  canvas.className = "flux__canvas"; canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return;

  const VERT = `#version 300 es
in vec2 aPosition; void main(){ gl_Position = vec4(aPosition, 0.0, 1.0); }`;
  const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uResolution; uniform float uTime; uniform vec2 uFlow; uniform float uSpeed; uniform float uScale;
uniform float uTurbulence; uniform float uFluidity; uniform float uRimWidth; uniform float uSharpness; uniform float uShimmer;
uniform float uGlow; uniform float uLine; uniform float uMaxHalf; uniform vec3 uColors[${MAX}]; uniform int uColorCount;
uniform vec4 uMagnet; uniform vec4 uSwirl; uniform float uReveal; uniform float uOpacity;
out vec4 outColor;
float hash(vec3 p3){ p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float smin(float a, float b, float k){ float r = exp2(-a / k) + exp2(-b / k); return -k * log2(r); }
float sinlerp(float a, float b, float w){ return mix(a, b, (sin(w * 3.14159265 - 3.14159265 / 2.0) + 1.0) / 2.0); }
float vn(vec2 p, float s, float seed){
  vec2 cellp = floor(p / s); vec2 relp = mod(p, s);
  float g1 = hash(vec3(cellp, seed)); float g2 = hash(vec3(cellp.x + 1.0, cellp.y, seed));
  float g3 = hash(vec3(cellp.x + 1.0, cellp.y + 1.0, seed)); float g4 = hash(vec3(cellp.x, cellp.y + 1.0, seed));
  float bx = sinlerp(g1, g2, relp.x / s); float tx = sinlerp(g4, g3, relp.x / s);
  return sinlerp(bx, tx, relp.y / s); }
float dbn(vec2 p, float s, float seed){
  float o = s / 2.0;
  float n0 = vn(p, s, seed); float n1 = vn(p + vec2(o, o), s, seed + 0.1); float n2 = vn(p + vec2(-o, o), s, seed + 0.2);
  float n3 = vn(p + vec2(o, -o), s, seed + 0.3); float n4 = vn(p + vec2(-o, -o), s, seed + 0.4);
  return (2.0 * n0 + 1.5 * n1 + 1.25 * n2 + 1.125 * n3 + n4) / 7.0; }
vec3 palette(float h){
  float x = clamp(h, 0.0, 1.0) * float(uColorCount - 1); int i = int(floor(x)); int j = min(i + 1, uColorCount - 1);
  return mix(uColors[i], uColors[j], smoothstep(0.0, 1.0, x - float(i))); }
void main(){
  float ref = 700.0 / max(uScale, 0.05);
  vec2 frag = gl_FragCoord.xy;
  vec2 toMagnet = (frag - uMagnet.xy) / uResolution.y;
  float pull = uMagnet.z * exp(-dot(toMagnet, toMagnet) / (uMagnet.w * uMagnet.w));
  if (pull > 0.001) { float a = pull * 0.55; float c = cos(a); float s = sin(a); frag = uMagnet.xy + mat2(c, s, -s, c) * (frag - uMagnet.xy); }
  if (uSwirl.w > 0.0) { vec2 d = frag - uSwirl.xy; float a = uSwirl.w * exp(-dot(d, d) / (uSwirl.z * uSwirl.z));
    float c = cos(a); float s = sin(a); frag = uSwirl.xy + mat2(c, s, -s, c) * d; }
  vec2 p = frag / uResolution.y * ref;
  float spd = 200.0 * uSpeed; float t = uTime; vec2 dir = uFlow; vec2 perp = vec2(-dir.y, dir.x);
  float distort1 = vn(p + perp * (t * spd), 60.0, 10.0) * 50.0 * uTurbulence;
  float distort2 = vn(p - perp * (t * spd), 120.0, 15.0) * 100.0 * uTurbulence;
  float peaks = dbn(p + distort1 + dir * (t * spd * 0.5), 40.0, 1.0);
  float peaks2 = dbn(p + distort2 - dir * (t * spd * 0.5), 40.0, 0.0);
  float field = smin(peaks, peaks2, max(uFluidity, 0.001));
  float slope = length(vec2(dFdx(field), dFdy(field)));
  float gap = abs(field - 0.4); float pixels = gap / max(slope, 1e-6);
  float halfBand = max(uRimWidth, 0.001) * 0.5; float across = max(gap / halfBand, pixels / uMaxHalf);
  float band = 5.0 * uRimWidth * (1.0 - across);
  float reveal = smoothstep(0.2, 0.85, pull);
  float shimmer = vn(p + dir * (t * spd * 0.5), 60.0, 12.0) * uShimmer * (1.0 - reveal * 0.75);
  float lit = clamp(band - shimmer, 0.0, 1.0);
  float glow = pow(lit, uSharpness) * uGlow * (1.0 + reveal * 0.25);
  float core = uLine > 0.0 ? smoothstep(uLine + 0.75, uLine - 0.75, pixels) * max(smoothstep(0.08, 0.6, glow), reveal) : 0.0;
  float shine = clamp(glow, 0.0, 1.0);
  float energy = max(shine * shine, core * 0.85) * uReveal;
  vec3 tint = palette(clamp(0.5 + (peaks - peaks2) * 0.8, 0.0, 1.0));
  vec3 light = tint * energy * uOpacity;
  outColor = vec4(light, max(light.r, max(light.g, light.b)));
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.bindAttribLocation(prog, 0, "aPosition"); gl.linkProgram(prog);
  if (!(await linked(gl, prog))) { canvas.remove?.(); return; }
  const U = {};
  for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const info = gl.getActiveUniform(prog, i); U[info.name.replace("[0]", "")] = gl.getUniformLocation(prog, info.name);
  }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const pal = new Float32Array(MAX * 3);
  OPT.colors.forEach((hex, i) => { const n = parseInt(hex.slice(1), 16); pal.set([(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255], i * 3); });

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pointer = { x: 0, y: 0, inside: false }, magnet = { x: 0, y: 0, active: 0 }, swirl = { x: 0, y: 0, age: 10 };
  let time = 0, reveal = reduce ? 1 : 0, raf = 0, last = 0, visible = false;

  function render() {
    const ratio = canvas.width / Math.max(1, host.clientWidth);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(prog); gl.bindVertexArray(vao);
    gl.uniform2f(U.uResolution, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, time);
    gl.uniform2f(U.uFlow, OPT.flow[0], OPT.flow[1]);
    gl.uniform1f(U.uSpeed, OPT.speed); gl.uniform1f(U.uScale, OPT.scale); gl.uniform1f(U.uTurbulence, OPT.turbulence);
    gl.uniform1f(U.uFluidity, OPT.fluidity); gl.uniform1f(U.uRimWidth, OPT.rimWidth); gl.uniform1f(U.uSharpness, OPT.sharpness);
    gl.uniform1f(U.uShimmer, OPT.shimmer); gl.uniform1f(U.uGlow, OPT.glow);
    gl.uniform1f(U.uLine, OPT.lineWidth * ratio * 0.5); gl.uniform1f(U.uMaxHalf, 28 * ratio);
    gl.uniform3fv(U.uColors, pal); gl.uniform1i(U.uColorCount, OPT.colors.length);
    gl.uniform4f(U.uMagnet, magnet.x, magnet.y, magnet.active * OPT.mouseStrength, OPT.mouseRadius);
    const age = swirl.age, twist = 1.9 * Math.min(1, age / 0.23) * Math.exp(-Math.max(0, age - 0.23) * 1.1);
    gl.uniform4f(U.uSwirl, swirl.x, swirl.y, canvas.height * 0.22 * (1 + age * 0.5), age < 6 ? twist : 0);
    const r = Math.min(1, reveal); gl.uniform1f(U.uReveal, r * r * (3 - 2 * r));
    gl.uniform1f(U.uOpacity, OPT.opacity);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(0.05, Math.max(0.0005, (now - last) / 1000)) : 1 / 60; last = now;
    if (!reduce) time += dt;
    swirl.age += dt;
    if (reveal < 1) reveal = Math.min(1, reveal + dt / OPT.intro);
    const follow = 1 - Math.exp(-dt / OPT.mouseDampening);
    if (pointer.inside) { magnet.x += (pointer.x - magnet.x) * follow; magnet.y += (pointer.y - magnet.y) * follow; }
    magnet.active += ((pointer.inside ? 1 : 0) - magnet.active) * (1 - Math.exp(-dt / 0.3));
    render();
    if (!reduce || reveal < 1 || swirl.age < 6 || Math.abs(magnet.active - (pointer.inside ? 1 : 0)) > 0.001) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };

  const area = host.nextElementSibling;   // the section it sits behind (.contact): match its height
  function resize() {
    if (area) host.style.setProperty("--flux-h", area.offsetHeight + "px");
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    const ratio = Math.min(devicePixelRatio || 1, 1.5);   // capped: it's a soft background
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    render(); wake();
  }
  function locate(e) {
    const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, ratio = canvas.width / Math.max(1, r.width);
    pointer.inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
    pointer.x = x * ratio; pointer.y = (r.height - y) * ratio;
  }
  addEventListener("pointermove", (e) => {
    if (!visible) return;
    const was = pointer.inside; locate(e);
    if (pointer.inside && !was && magnet.active < 0.05) { magnet.x = pointer.x; magnet.y = pointer.y; }
    wake();
  }, { passive: true });
  addEventListener("pointerdown", (e) => {
    if (!visible || reduce) return;
    locate(e); if (!pointer.inside || e.target.closest("input, textarea, select, button, a")) return;
    swirl.x = pointer.x; swirl.y = pointer.y; swirl.age = 0; wake();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => (pointer.inside = false));
  document.addEventListener("visibilitychange", () => { last = 0; wake(); });
  const ro = new ResizeObserver(resize); ro.observe(host); if (area) ro.observe(area);
  new IntersectionObserver((es) => { visible = es.some((x) => x.isIntersecting); if (visible) { last = 0; wake(); } }, { rootMargin: "100px" }).observe(host);
  });
})();

/* ==========================================================================
   electric-wordmark.js — plain-WebGL2 port of React Bits' ElectricLogo (no ogl),
   applied to the giant footer wordmark. The letters are traced into a signed
   distance field; lightning strands crawl along their outline, short arcs leap
   between edges, the mouse charges the lightning around it and a click sends a
   ripple with a burst of arcs. Runs only while the wordmark is on screen.
   ========================================================================== */
(() => {
  const wm = document.querySelector("[data-wordmark]");
  if (!wm || !window.WebGL2RenderingContext) return;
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
  whenNear(wm, async () => {

  const OPT = {
    color: "#fff1e0", glowColor: "#ff5a1f", intensity: 0.9, glow: 0.45, thickness: 1.5, strands: 4,
    bend: 0.6, crackle: 1.5, arcs: 1, flicker: 0.6, fill: 0, speed: 2.5,
    interactive: true, cursorIntensity: 0.75, cursorRadius: 110,
  };
  const RASTER = 560, CELL = 4, FAR = 1e20, ARCS = 5, PULSES = 3, PIXEL_BUDGET = 4e6;
  const hexToRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

  /* ---------- shape tracing (from ElectricLogo) ---------- */
  const transformLine = (f, d, v, z, n) => {
    let k = 0; v[0] = 0; z[0] = -FAR; z[1] = FAR;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = FAR;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  };
  const transformGrid = (grid, w, h) => {
    const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; transformLine(f, d, v, z, h); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; transformLine(f, d, v, z, w); for (let x = 0; x < w; x++) grid[y * w + x] = d[x]; }
  };
  const blurLine = (src, dst, offset, stride, n, r) => {
    const scale = 1 / (2 * r + 1); let sum = 0;
    for (let i = 0; i <= r && i < n; i++) sum += src[offset + i * stride];
    for (let i = 0; i < n; i++) {
      dst[offset + i * stride] = sum * scale;
      if (i + r + 1 < n) sum += src[offset + (i + r + 1) * stride];
      if (i - r >= 0) sum -= src[offset + (i - r) * stride];
    }
  };
  const blurGrid = (grid, w, h, r) => {
    const tmp = new Float32Array(w * h);
    for (let pass = 0; pass < 3; pass++) { for (let y = 0; y < h; y++) blurLine(grid, tmp, y * w, 1, w, r); for (let x = 0; x < w; x++) blurLine(tmp, grid, x, w, h, r); }
  };
  const sampleField = (shape, x, y) => {
    const { field, width, height } = shape;
    const cx = Math.min(Math.max(x, 0.5), width - 0.5), cy = Math.min(Math.max(y, 0.5), height - 0.5);
    const x0 = Math.min(Math.floor(cx - 0.5), width - 2), y0 = Math.min(Math.floor(cy - 0.5), height - 2);
    const tx = cx - 0.5 - x0, ty = cy - 0.5 - y0, i = y0 * width + x0;
    const top = field[i] + (field[i + 1] - field[i]) * tx;
    const bottom = field[i + width] + (field[i + width + 1] - field[i + width]) * tx;
    return top + (bottom - top) * ty + Math.hypot(x - cx, y - cy);
  };

  // coverage comes straight from our own alpha mask of the letters
  const traceShape = (coverage, w, h) => {
    let left = w, top = h, right = -1, bottom = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (coverage[y * w + x] <= 0.01) continue;
      if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
    }
    if (right < 0) return null;
    const logoWidth = right - left + 1, logoHeight = bottom - top + 1;
    const pad = Math.ceil(Math.max(logoWidth, logoHeight) * 0.25) + 2;
    const width = logoWidth + pad * 2, height = logoHeight + pad * 2;
    const outer = new Float32Array(width * height), inner = new Float32Array(width * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const sx = x - pad + left, sy = y - pad + top;
      const a = sx >= 0 && sy >= 0 && sx < w && sy < h ? coverage[sy * w + sx] : 0;
      const i = y * width + x;
      if (a >= 1) { outer[i] = 0; inner[i] = FAR; }
      else if (a <= 0) { outer[i] = FAR; inner[i] = 0; }
      else { const e = 0.5 - a; outer[i] = e > 0 ? e * e : 0; inner[i] = e < 0 ? e * e : 0; }
    }
    transformGrid(outer, width, height); transformGrid(inner, width, height);
    const field = new Float32Array(width * height);
    for (let i = 0; i < width * height; i++) field[i] = Math.sqrt(outer[i]) - Math.sqrt(inner[i]);

    const points = [];
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      const i = y * width + x, d = field[i];
      if (d > 0) continue;
      if (field[i - 1] <= 0 && field[i + 1] <= 0 && field[i - width] <= 0 && field[i + width] <= 0) continue;
      const gx = field[i + 1] - field[i - 1], gy = field[i + width] - field[i - width], len = Math.hypot(gx, gy) || 1;
      points.push(x + 0.5 - (d * gx) / len, y + 0.5 - (d * gy) / len);
    }
    const stride = Math.max(1, Math.ceil(points.length / 2 / 3000)) * 2;
    const edges = [];
    for (let i = 0; i < points.length; i += stride) edges.push(points[i], points[i + 1]);

    const size = Math.max(logoWidth, logoHeight);
    const glowPad = Math.ceil((size * 0.7) / CELL);
    const glowWidth = Math.ceil(logoWidth / CELL) + glowPad * 2, glowHeight = Math.ceil(logoHeight / CELL) + glowPad * 2;
    const tight = new Float32Array(glowWidth * glowHeight);
    for (let y = 0; y < height; y++) {
      const gy = Math.floor((y - pad) / CELL) + glowPad;
      for (let x = 0; x < width; x++) {
        const gx = Math.floor((x - pad) / CELL) + glowPad;
        tight[gy * glowWidth + gx] += Math.exp(-Math.abs(field[y * width + x]) / 1.5) / (CELL * CELL);
      }
    }
    const wide = tight.slice();
    const tightRadius = Math.max(1, Math.round((size * 0.035) / CELL)), wideRadius = Math.max(2, Math.round((size * 0.13) / CELL));
    blurGrid(tight, glowWidth, glowHeight, tightRadius); blurGrid(wide, glowWidth, glowHeight, wideRadius);
    const tightNorm = (Math.sqrt(2 * Math.PI * (tightRadius * tightRadius + tightRadius)) * CELL) / 3;
    const wideNorm = (Math.sqrt(2 * Math.PI * (wideRadius * wideRadius + wideRadius)) * CELL) / 3;
    const glow = new Float32Array(glowWidth * glowHeight * 2);
    for (let i = 0; i < glowWidth * glowHeight; i++) { glow[i * 2] = tight[i] * tightNorm; glow[i * 2 + 1] = wide[i] * wideNorm; }
    return { field, edges, width, height, pad, left, top, logoWidth, logoHeight, glow, glowWidth, glowHeight, glowOffset: pad - glowPad * CELL };
  };

  const spawnArc = (shape, time, focus) => {
    const { edges, logoWidth, logoHeight } = shape;
    const count = edges.length / 2; if (count < 2) return null;
    // the word is long and flat: size arcs by letter height, not by the whole word's width
    const size = Math.min(logoHeight * 1.4, Math.max(logoWidth, logoHeight));
    let i = Math.floor(Math.random() * count);
    if (focus) {
      let found = false;
      for (let a = 0; a < 40 && !found; a++) { const j = Math.floor(Math.random() * count); if (Math.hypot(edges[j * 2] - focus.x, edges[j * 2 + 1] - focus.y) < focus.radius) { i = j; found = true; } }
      if (!found) return null;
    }
    const ax = edges[i * 2], ay = edges[i * 2 + 1];
    for (let a = 0; a < 24; a++) {
      const j = Math.floor(Math.random() * count), bx = edges[j * 2], by = edges[j * 2 + 1], len = Math.hypot(bx - ax, by - ay);
      if (len < size * 0.08 || len > size * 0.3) continue;
      const nx = -(by - ay) / len, ny = (bx - ax) / len, bow = len * (0.2 + Math.random() * 0.3);
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      const l = sampleField(shape, mx + nx * bow, my + ny * bow), r = sampleField(shape, mx - nx * bow, my - ny * bow);
      if (Math.max(l, r) <= 0) continue;
      return { ax, ay, bx, by, bow: l >= r ? bow : -bow, seed: 1 + Math.random() * 60, born: time, life: 0.35 + Math.random() * 0.45 };
    }
    return null;
  };

  /* ---------- shaders (from ElectricLogo; single shape, no morph) ---------- */
  const VERT = `#version 300 es
in vec2 position; out vec2 vUv;
void main(){ vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }`;
  const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D tField; uniform sampler2D tGlow; uniform vec4 uMap; uniform vec4 uSize;
uniform vec2 uResolution; uniform float uUnit; uniform float uTime; uniform float uPresence;
uniform vec3 uHover; uniform float uHoverRadius; uniform vec4 uPulses[${PULSES}]; uniform float uPulseBoost; uniform float uFlash;
uniform vec3 uColor; uniform vec3 uGlowColor; uniform float uIntensity; uniform float uGlow; uniform float uThickness;
uniform float uStrands; uniform float uBend; uniform float uCrackle; uniform float uFlicker; uniform float uFill;
uniform vec4 uArcEnds[${ARCS}]; uniform vec4 uArcShape[${ARCS}];
in vec2 vUv; out vec4 fragColor;
uint scramble(uint x){ x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
float shape(vec2 p){
  vec2 f = (p - uMap.xy) / uMap.z; vec2 c = clamp(f, vec2(0.5), uSize.xy - 0.5);
  return (textureLod(tField, c / uSize.xy, 0.0).r + length(f - c)) * uMap.z; }
vec2 aura(vec2 p){ vec2 f = (p - uMap.xy) / uMap.z - uMap.w; return textureLod(tGlow, f / (uSize.zw * ${CELL}.0), 0.0).rg; }
vec4 corner(ivec2 c, uint seed){ uint h = scramble(uint(c.x) * 0x8da6b343u + uint(c.y) * 0xd8163841u + seed * 0xcb1ab31fu);
  return vec4(uvec4(h, h >> 8u, h >> 16u, h >> 24u) & 255u) / 127.5 - 1.0; }
vec2 drift(vec2 p, uint seed, out mat2 jac){
  vec2 i = floor(p); vec2 f = p - i;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  ivec2 c = ivec2(i);
  vec4 ga = corner(c, seed); vec4 gb = corner(c + ivec2(1, 0), seed); vec4 gc = corner(c + ivec2(0, 1), seed); vec4 gd = corner(c + ivec2(1, 1), seed);
  vec2 fb = f - vec2(1.0, 0.0); vec2 fc = f - vec2(0.0, 1.0); vec2 fd = f - vec2(1.0);
  vec2 va = vec2(dot(ga.xy, f), dot(ga.zw, f)); vec2 vb = vec2(dot(gb.xy, fb), dot(gb.zw, fb));
  vec2 vc = vec2(dot(gc.xy, fc), dot(gc.zw, fc)); vec2 vd = vec2(dot(gd.xy, fd), dot(gd.zw, fd));
  vec2 k = va - vb - vc + vd;
  vec4 g = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd);
  jac = mat2(g.xy + du * (u.yx * k.x + vec2(vb.x - va.x, vc.x - va.x)), g.zw + du * (u.yx * k.y + vec2(vb.y - va.y, vc.y - va.y)));
  return va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k; }
float wobble(vec2 p, uint seed){ mat2 jac; return drift(p, seed, jac).x; }
vec2 ripple(vec2 p, out float surge){
  vec2 push = vec2(0.0); surge = 0.0; float width = uUnit * 10.0;
  for (int i = 0; i < ${PULSES}; i++) { vec4 pulse = uPulses[i]; if (pulse.w <= 0.0) continue;
    vec2 d = p - pulse.xy; float dist = length(d); float front = (dist - pulse.z * uUnit * 150.0) / width;
    float env = exp(-front * front) * pulse.w * exp(-pulse.z * 1.7) * smoothstep(0.0, uUnit * 8.0, dist);
    push += d / max(dist, 1.0) * env * cos(front * 2.2) * uUnit * 7.5; surge += env; }
  return push; }
vec2 wander(vec2 p, float t, uint seed, float reachScale, out mat2 jac, out vec2 sway){
  vec2 q = p / uUnit; mat2 ja; mat2 jb; mat2 jc; mat2 jd;
  vec2 a = drift(q * 0.028 + vec2(t * 0.29, t * 0.21), seed, ja);
  vec2 b = drift(q * 0.085 + a * 0.4 + vec2(t * 0.83, -t * 0.61) + 17.0, seed + 1u, jb);
  vec2 c = drift(p / 9.0 + b * 0.6 + vec2(t * 1.9, t * 1.3) + 5.0, seed + 2u, jc);
  vec2 d = drift(p / 4.1 + vec2(-t * 2.7, t * 2.2) + 11.0, seed + 3u, jd);
  float bendAmp = uBend * 8.0 * reachScale; float rippleAmp = uBend * 3.2 * reachScale; float crinkleAmp = uCrackle * 1.5 * reachScale;
  jac = ja * (0.028 * bendAmp) + jb * (0.085 * rippleAmp) + jc * (crinkleAmp / 9.0) + jd * (crinkleAmp * 0.35 / 4.1);
  sway = (a * bendAmp + b * rippleAmp) * uUnit;
  return sway + (c + d * 0.35) * crinkleAmp; }
vec2 glowShape(float line, float spread, float w){ float x = abs(line); float y = abs(spread);
  return vec2(exp(-x * x / (w * w * 0.5)) + exp(-y / (w * 2.2)) * 0.6, exp(-y / (w * 4.5)) * 0.5); }
void addArc(vec2 p, vec4 ends, vec4 info, float t, inout vec3 light, inout float energy){
  if (info.y < 0.002) return;
  vec2 ab = ends.zw - ends.xy; float len = max(length(ab), 1.0); vec2 dir = ab / len; vec2 rel = p - ends.xy;
  float s = dot(rel, dir); float h = dot(rel, vec2(-dir.y, dir.x));
  float margin = abs(info.x) + uCrackle * (2.0 + len * 0.08) + uThickness * 12.0 + 10.0;
  if (s < -margin || s > len + margin || abs(h) > margin) return;
  float u = clamp(s / len, 0.0, 1.0); float taper = sin(3.14159265 * u);
  float bendSlope = s > 0.0 && s < len ? 3.14159265 / len * cos(3.14159265 * u) : 0.0;
  float beyond = max(-s, 0.0) + max(s - len, 0.0);
  for (int c = 0; c < 2; c++) {
    uint seed = uint(info.z * 131.0) + uint(c) * 29u + 7u;
    float jag = 0.0; float jagSlope = 0.0; float wave = max(len * 0.3, 14.0);
    float weight = uCrackle * (1.5 + len * 0.05) * (c == 0 ? 1.0 : 1.5);
    for (int o = 0; o < 3; o++) { mat2 jac;
      float n = drift(vec2(s / wave + info.z * 3.0, t * (1.4 + float(o) * 1.1)), seed + uint(o), jac).x;
      jag += n * weight; jagSlope += jac[0].x * weight / wave; wave *= 0.42; weight *= 0.4; }
    float offset = (info.x + jag) * taper; float offsetSlope = (info.x + jag) * bendSlope + jagSlope * taper;
    float across = (h - offset) / sqrt(1.0 + offsetSlope * offsetSlope);
    float gap = length(vec2(beyond, across)); float w = uThickness * (c == 0 ? 0.9 : 0.6);
    vec2 g = glowShape(gap, gap, w); float k = info.y * (c == 0 ? 1.0 : 0.45);
    light += (uColor * g.x + uGlowColor * g.y * uGlow) * k; energy += (g.x + g.y * uGlow) * k; } }
void main(){
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uResolution; float t = uTime;
  vec3 light = vec3(0.0); float energy = 0.0;
  float surge; vec2 pr = p - ripple(p, surge);
  float base = shape(pr);
  vec2 toHover = p - uHover.xy;
  float heat = min(uHover.z * exp(-dot(toHover, toHover) / (uHoverRadius * uHoverRadius)) + surge * 1.4, 2.0);
  float heatCap = min(uHover.z + uPulseBoost * 1.4, 2.0);
  float breath = 1.0 + uFlicker * 0.6 * wobble(vec2(t * 2.1, 7.0), 3u);
  float grow = uPresence; float edge = abs(base); vec2 halo = aura(pr);
  float bloom = (halo.x * 0.16 + halo.y * 0.08) * uGlow * (1.0 + heat * 1.2);
  float body = smoothstep(0.75, -0.75, base) * uFill * (0.06 + 1.2 * min(halo.x, 1.0)) * (1.0 + heat * 0.5);
  light += uGlowColor * bloom * grow * grow; energy += bloom * grow * grow;
  float reachScale = mix(0.15, 1.0, grow) * (1.0 + heat * 0.9);
  float reach = (uUnit * uBend * 16.0 + uCrackle * 3.0) * (1.0 + heatCap * 0.9) + uThickness * 20.0 + 8.0;
  if (edge < reach && grow > 0.0) {
    float fade = smoothstep(reach, reach * 0.55, edge); vec2 q = pr / uUnit;
    float count = min(uStrands + heat * 2.5, 6.0); float limit = min(uStrands + heatCap * 2.5, 6.0);
    for (int i = 0; i < 6; i++) {
      float fi = float(i); if (fi >= limit) break;
      float present = clamp(count - fi, 0.0, 1.0); if (present <= 0.0) continue;
      uint seed = uint(i) * 7u + 3u; mat2 jac; vec2 sway; float lead = i == 0 ? 1.0 : 0.0;
      vec2 warped = pr + wander(pr, t * (1.0 + fi * 0.19), seed, reachScale * mix(0.6 + fi * 0.2, 0.7, lead), jac, sway);
      float dw = shape(warped);
      vec2 slope = vec2(shape(warped + vec2(1.0, 0.0)), shape(warped + vec2(0.0, 1.0))) - dw;
      float d = dw / max(length(slope + jac * slope), 0.3);
      float spread = shape(pr + sway);
      float swell = 0.5 + 0.5 * wobble(q * 0.06 + vec2(t * 0.9, fi * 5.1 - t * 0.6), seed + 8u);
      float w = uThickness * mix(0.5, 1.0, lead) * (0.5 + swell);
      float vis = mix(0.3 + 0.45 * smoothstep(-0.25, 0.2, wobble(q * 0.035 + vec2(t * 0.21, fi * 3.7), seed + 5u)), 1.0, lead);
      float spark = 1.0 - uFlicker * 0.3 * (0.5 + 0.5 * wobble(vec2(t * 6.0, fi * 2.3), seed + 6u));
      float weight = max(vis, heat * 0.85) * spark * fade * present * (0.7 + 0.6 * swell);
      vec2 g = glowShape(d, spread, w) * weight;
      float haze = uGlow * (1.0 + heat);
      light += uColor * g.x + uGlowColor * g.y * haze; energy += g.x + g.y * haze;
    }
    light *= grow; energy *= grow;
  }
  for (int i = 0; i < ${ARCS}; i++) addArc(pr, uArcEnds[i], uArcShape[i], t, light, energy);
  float gain = uIntensity * breath * (1.0 + heat * 0.45) * (1.0 + uFlash * 0.3) * 1.4;
  float alpha = 1.0 - exp(-energy * gain);
  vec3 color = 1.0 - exp(-light * gain);
  float tint = (1.0 - exp(-body * gain * 1.2)) * grow * grow;
  color += uGlowColor * tint * (1.0 - alpha); alpha += tint * (1.0 - alpha);
  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  alpha = clamp(alpha + grain, 0.0, 1.0);
  fragColor = vec4(clamp(color + grain, 0.0, alpha), alpha);
}`;

  /* ---------- setup ---------- */
  const box = document.createElement("div");
  box.className = "wordmark__electric"; box.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  box.appendChild(canvas); wm.appendChild(box);
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) { box.remove(); return; }
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.bindAttribLocation(prog, 0, "position"); gl.linkProgram(prog);
  if (!(await linked(gl, prog))) { console.warn(gl.getProgramInfoLog(prog)); box.remove(); return; }
  const U = (n) => gl.getUniformLocation(prog, n);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const tField = tex(), tGlow = tex();
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  let shape = null, map = null; // map: placement of the traced field in canvas px
  let W = 1, H = 1, padX = 0, padY = 0;

  // Paint the letters where the DOM lays them out (offsets ignore the rise animation's transforms),
  // then trace them. Each glyph is fitted to its letter box and set on the letter's own baseline.
  function build() {
    const cs = getComputedStyle(wm);
    const fs = parseFloat(cs.fontSize), ls = parseFloat(cs.letterSpacing) || 0;
    const ww = wm.offsetWidth, wh = wm.offsetHeight;
    padY = Math.round(wh * 0.35); padX = Math.round(Math.min(60, ww * 0.04));
    W = ww + padX * 2; H = wh + padY * 2;
    box.style.cssText = `left:${-padX}px;top:${-padY}px;width:${W}px;height:${H}px`;
    const f = RASTER / Math.max(ww, wh);
    const rw = Math.max(2, Math.round(ww * f)), rh = Math.max(2, Math.round(wh * f));
    const m = document.createElement("canvas"); m.width = rw; m.height = rh;
    const mc = m.getContext("2d", { willReadFrequently: true });
    mc.scale(f, f);
    mc.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    try { mc.fontStretch = "condensed"; } catch (e) {}
    mc.fillStyle = "#fff"; mc.textBaseline = "alphabetic";
    wm.querySelectorAll(".ch > span").forEach((s) => {
      const ch = s.textContent; if (!ch.trim()) return;
      const mark = document.createElement("i");
      mark.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      s.appendChild(mark);
      const base = mark.offsetTop + mark.offsetHeight;   // relative to .wordmark (its offsetParent)
      mark.remove();
      const adv = mc.measureText(ch).width;
      mc.save(); mc.translate(s.offsetLeft, base); mc.scale((s.offsetWidth - ls) / Math.max(1, adv), 1); mc.fillText(ch, 0, 0); mc.restore();
    });
    const data = mc.getImageData(0, 0, rw, rh).data;
    const cov = new Float32Array(rw * rh);
    for (let i = 0; i < cov.length; i++) cov[i] = data[i * 4 + 3] / 255;
    // the distance-field trace is ~0.3-0.8 s of number crunching: do it in a worker so scrolling stays smooth
    const token = ++buildToken;
    traceAsync(cov, rw, rh).then((traced) => { if (token === buildToken && traced) apply(traced, f); });
  }
  let buildToken = 0;
  const tracer = (() => {
    try {
      const src = `const FAR = ${FAR}, CELL = ${CELL};
const transformLine = ${transformLine}; const transformGrid = ${transformGrid};
const blurLine = ${blurLine}; const blurGrid = ${blurGrid}; const traceShape = ${traceShape};
onmessage = ({ data }) => {
  const out = traceShape(data.cov, data.w, data.h);
  postMessage({ id: data.id, out }, out ? [out.field.buffer, out.glow.buffer] : []);
};`;
      const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      const w = new Worker(url); URL.revokeObjectURL(url); return w;
    } catch (e) { return null; }
  })();
  let traceId = 0; const waiting = new Map();
  if (tracer) tracer.onmessage = ({ data }) => { waiting.get(data.id)?.(data.out); waiting.delete(data.id); };
  const traceAsync = (cov, w, h) => {
    if (!tracer) return Promise.resolve(traceShape(cov, w, h));
    const id = ++traceId;
    return new Promise((res) => { waiting.set(id, res); tracer.postMessage({ id, cov, w, h }, [cov.buffer]); });
  };
  function apply(traced, f) {
    shape = traced;
    const fit = 1 / f;
    map = { fit, ox: (shape.left - shape.pad) * fit + padX, oy: (shape.top - shape.pad) * fit + padY, unit: (shape.logoHeight * 1.6 * fit) / 100 };
    gl.bindTexture(gl.TEXTURE_2D, tField);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, shape.width, shape.height, 0, gl.RED, gl.FLOAT, shape.field);
    gl.bindTexture(gl.TEXTURE_2D, tGlow);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, shape.glowWidth, shape.glowHeight, 0, gl.RG, gl.FLOAT, shape.glow);
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(PIXEL_BUDGET / (W * H)));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    start();
  }

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pointer = { x: 0, y: 0, over: false }, hover = { x: 0, y: 0, vx: 0, vy: 0, power: 0 };
  const sparks = [], pulses = [];
  const arcEnds = new Float32Array(ARCS * 4), arcShape = new Float32Array(ARCS * 4), pulseData = new Float32Array(PULSES * 4);
  let burst = null, progress = 0, time = 0, raf = 0, last = performance.now(), visible = false, started = false;
  const col = hexToRgb(OPT.color), glowCol = hexToRgb(OPT.glowColor);

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (shape && map) {
      if (started) progress = Math.min(1, progress + dt / 1.4);
      const presence = progress * progress * (3 - 2 * progress);
      const engaged = OPT.interactive && pointer.over;
      if (engaged && hover.power < 0.01) { hover.x = pointer.x; hover.y = pointer.y; hover.vx = hover.vy = 0; }
      hover.vx += ((pointer.x - hover.x) * 120 - hover.vx * 19) * dt; hover.vy += ((pointer.y - hover.y) * 120 - hover.vy * 19) * dt;
      hover.x += hover.vx * dt; hover.y += hover.vy * dt;
      hover.power += ((engaged ? 1 : 0) - hover.power) * (1 - Math.exp(-dt / (engaged ? 0.3 : 0.55)));
      time += dt * OPT.speed * (reduce ? 0.2 : 1);

      for (let i = sparks.length - 1; i >= 0; i--) if (time - sparks[i].born > sparks[i].life) sparks.splice(i, 1);
      const focus = (spot) => ({ x: (spot.x - map.ox) / map.fit, y: (spot.y - map.oy) / map.fit, radius: Math.max(1, OPT.cursorRadius) / map.fit });
      if (burst && OPT.arcs > 0) for (let i = 0; i < 3 && sparks.length < ARCS; i++) { const s = spawnArc(shape, time, focus(burst)); if (s) sparks.push(s); }
      burst = null;
      if (!reduce && presence > 0.8 && sparks.length < ARCS) {
        const chance = dt * OPT.speed * OPT.arcs;
        if (Math.random() < chance * 6 * hover.power * OPT.cursorIntensity) { const s = spawnArc(shape, time, focus(hover)); if (s) sparks.push(s); }
        else if (Math.random() < chance * 2.2) { const s = spawnArc(shape, time, null); if (s) sparks.push(s); }
      }
      for (let i = 0; i < ARCS; i++) {
        const o = i * 4, s = sparks[i];
        if (!s) { arcShape[o + 1] = 0; continue; }
        const k = (time - s.born) / s.life;
        arcEnds[o] = map.ox + s.ax * map.fit; arcEnds[o + 1] = map.oy + s.ay * map.fit;
        arcEnds[o + 2] = map.ox + s.bx * map.fit; arcEnds[o + 3] = map.oy + s.by * map.fit;
        arcShape[o] = s.bow * map.fit; arcShape[o + 1] = Math.sin(Math.PI * Math.min(1, Math.max(0, k))) * presence; arcShape[o + 2] = s.seed;
      }
      let boost = 0, flash = 0;
      for (let i = pulses.length - 1; i >= 0; i--) if ((now - pulses[i].born) / 1000 > 2) pulses.splice(i, 1);
      for (let i = 0; i < PULSES; i++) {
        const o = i * 4, p = pulses[i];
        if (!p) { pulseData[o + 3] = 0; continue; }
        const age = (now - p.born) / 1000;
        pulseData[o] = p.x; pulseData[o + 1] = p.y; pulseData[o + 2] = age; pulseData[o + 3] = 1;
        boost = Math.max(boost, Math.exp(-age * 1.7)); flash += Math.exp(-age * 7);
      }

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog); gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tField); gl.uniform1i(U("tField"), 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tGlow); gl.uniform1i(U("tGlow"), 1);
      gl.uniform4f(U("uMap"), map.ox, map.oy, map.fit, shape.glowOffset);
      gl.uniform4f(U("uSize"), shape.width, shape.height, shape.glowWidth, shape.glowHeight);
      gl.uniform2f(U("uResolution"), W, H);
      gl.uniform1f(U("uUnit"), map.unit); gl.uniform1f(U("uTime"), time); gl.uniform1f(U("uPresence"), presence);
      gl.uniform3f(U("uHover"), hover.x, hover.y, hover.power * OPT.cursorIntensity); gl.uniform1f(U("uHoverRadius"), OPT.cursorRadius);
      gl.uniform4fv(U("uPulses[0]"), pulseData); gl.uniform1f(U("uPulseBoost"), boost); gl.uniform1f(U("uFlash"), flash);
      gl.uniform3fv(U("uColor"), col); gl.uniform3fv(U("uGlowColor"), glowCol);
      gl.uniform1f(U("uIntensity"), OPT.intensity); gl.uniform1f(U("uGlow"), OPT.glow); gl.uniform1f(U("uThickness"), OPT.thickness);
      gl.uniform1f(U("uStrands"), OPT.strands); gl.uniform1f(U("uBend"), OPT.bend); gl.uniform1f(U("uCrackle"), OPT.crackle);
      gl.uniform1f(U("uFlicker"), reduce ? 0 : OPT.flicker); gl.uniform1f(U("uFill"), OPT.fill);
      gl.uniform4fv(U("uArcEnds[0]"), arcEnds); gl.uniform4fv(U("uArcShape[0]"), arcShape);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (visible) raf = requestAnimationFrame(frame);
  }
  const start = () => { if (raf || !visible) return; last = performance.now(); raf = requestAnimationFrame(frame); };

  const local = (e) => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  wm.addEventListener("pointermove", (e) => { const p = local(e); pointer.x = p.x; pointer.y = p.y; pointer.over = true; });
  wm.addEventListener("pointerleave", () => (pointer.over = false));
  wm.addEventListener("pointerdown", (e) => {
    const p = local(e); pointer.x = p.x; pointer.y = p.y; pointer.over = true;
    if (reduce) return;
    pulses.push({ x: p.x, y: p.y, born: performance.now() }); if (pulses.length > PULSES) pulses.shift();
    burst = { x: p.x, y: p.y };
  });

  const rebuild = () => { build(); start(); };
  (document.fonts?.ready || Promise.resolve()).then(() => {
    rebuild();
    let rt = 0;
    new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(rebuild, 150); }).observe(wm);
    // the lightning powers up once the word has mostly come into view
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (e.intersectionRatio > 0.6) started = true; start(); },
      { threshold: [0, 0.6] }).observe(wm);
  });
  });
})();

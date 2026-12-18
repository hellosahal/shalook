/* ==========================================================================
   lanyard.js — plain-JS port of React Bits' Lanyard (three.js, no React).
   Every [data-lanyards] row hangs its [data-card] children as ID cards in ONE shared scene:
   drag, stretch and throw it, click to flip it over. Settings come from
   data-* attributes: data-front, data-back, data-strap, data-top (card top, 0-1) and data-top-sm (phones).
   Loaded as an ES module; three.js comes from the jsDelivr CDN.
   ========================================================================== */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";

const CARD_SIZES = { portrait: [1.6, 2.25], landscape: [2.25, 1.6] };
const ANCHORS = { left: 0.27, center: 0.5, right: 0.73 };
const THICKNESS = 0.018, BEVEL = 0.007, JOINTS = 4, NODE_WEIGHT = 1 / 0.05, MAX_STEP = 1 / 960, ITERATIONS = 2;
const SAMPLES = 72, FOV = 24, STRAP_WIDTH = 0.36, RING_RADIUS = 0.095, RING_TUBE = 0.0135, EYELET_RADIUS = 0.036;
const CLAMP_BODY = 0.15, FACE_WIDTH = 768; // 768px faces: sharp at the shown size, ~half the GPU upload of 1024
const FINISHES = {
  glossy: { roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, foil: 0, anisotropy: 0 },
  matte: { roughness: 0.85, metalness: 0, clearcoat: 0, clearcoatRoughness: 0.6, foil: 0, anisotropy: 0 },
  holographic: { roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, foil: 1, anisotropy: 0 },
  metallic: { roughness: 0.36, metalness: 0.75, clearcoat: 0.5, clearcoatRoughness: 0.18, foil: 0, anisotropy: 0.7 },
};
const BAND_COLUMNS = [0, 0.07, 0.93, 1], BAND_BEND = [-0.95, -0.28, 0.28, 0.95], FLIP_SPIN = 9;

const FOIL_VERTEX_HEAD = `
varying vec2 vFoilUv; varying vec3 vFoilX; varying vec3 vFoilY;`;
const FOIL_VERTEX_BODY = `
vFoilUv = uv;
vFoilX = normalize((modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
vFoilY = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`;
const FOIL_FRAGMENT_HEAD = `
uniform float foilStrength; uniform float foilAspect; uniform vec3 foilKey; uniform vec3 foilFill; uniform vec3 foilTop;
varying vec2 vFoilUv; varying vec3 vFoilX; varying vec3 vFoilY;
float foilHash(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float foilBump(float t, float center, float width) { float x = (t - center) / width; return max(0.0, 1.0 - x * x); }
vec3 foilSpectrum(float t) { return vec3(foilBump(t, 0.82, 0.32) + 0.4 * foilBump(t, 0.02, 0.12), foilBump(t, 0.5, 0.26), foilBump(t, 0.18, 0.24)); }
vec3 foilGrating(float u, float spacing) { vec3 color = vec3(0.0);
  for (int m = 1; m <= 2; m++) { float order = float(m); float t = (spacing * abs(u) / order - 0.38) / 0.32; color += foilSpectrum(t) / order; }
  return color; }
vec3 foilShard(vec2 p) { vec2 base = floor(p); float best = 9.0; float edge = 9.0; vec2 id = base;
  for (int j = -1; j <= 1; j++) { for (int i = -1; i <= 1; i++) {
    vec2 cell = base + vec2(float(i), float(j)); vec2 site = cell + vec2(foilHash(cell), foilHash(cell + 7.31)) * 0.9 + 0.05;
    float d = length(site - p); if (d < best) { edge = best; best = d; id = cell; } else if (d < edge) { edge = d; } } }
  return vec3(foilHash(id + 3.17), foilHash(id + 11.73), edge - best); }`;
const FOIL_FRAGMENT_BODY = `
if (foilStrength > 0.0) {
  vec3 foilView = normalize(vViewPosition); vec3 foilNormal = normalize(normal);
  vec2 foilP = vec2(vFoilUv.x, vFoilUv.y * foilAspect); vec3 shard = foilShard(foilP * 26.0);
  vec2 ray = foilP - vec2(-1.6, 2.6 * foilAspect); float angle = atan(ray.y, ray.x) + (shard.x - 0.5) * 0.16;
  vec3 grating = normalize(vFoilX * cos(angle) + vFoilY * sin(angle)); float spacing = 1.7 * (0.95 + shard.y * 0.1);
  vec3 rainbow = foilGrating(dot(foilKey + foilView, grating), spacing);
  rainbow += 0.6 * foilGrating(dot(foilTop + foilView, grating), spacing);
  rainbow *= 0.8 + 0.2 * smoothstep(0.0, 0.04, shard.z);
  rainbow = max(rainbow - 0.35 * min(rainbow.r, min(rainbow.g, rainbow.b)), 0.0);
  vec2 grid = foilP * 64.0; vec2 cell = floor(grid); vec2 jitter = vec2(foilHash(cell + 1.7), foilHash(cell + 9.2));
  float flake = smoothstep(0.32, 0.06, length(fract(grid) - jitter * 0.6 - 0.2)) * step(0.45, foilHash(cell + 4.4));
  vec3 facet = normalize(foilNormal + (vFoilX * (jitter.x - 0.5) + vFoilY * (jitter.y - 0.5)) * 0.8);
  float glint = pow(max(dot(reflect(-foilKey, facet), foilView), 0.0), 28.0);
  glint += 0.7 * pow(max(dot(reflect(-foilTop, facet), foilView), 0.0), 28.0);
  float fine = 1.0 - smoothstep(0.35, 0.9, max(fwidth(grid.x), fwidth(grid.y)));
  vec3 sparkle = flake * glint * fine * (vec3(0.7) + foilGrating(dot(foilKey + foilView, grating) + jitter.x * 0.4, spacing));
  float ink = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float foil = foilStrength * (0.08 + 0.92 * smoothstep(0.04, 0.7, ink));
  float facing = clamp(dot(foilNormal, foilView), 0.0, 1.0); float tint = clamp(dot(rainbow, vec3(0.4)), 0.0, 1.0);
  outgoingLight = outgoingLight * (1.0 - foil * (0.3 + 0.32 * tint)) + (rainbow * 0.62 * (0.4 + 0.6 * facing) + sparkle * 1.6) * foil;
}`;
const METALS = { silver: { color: "#d9dce2", roughness: 0.16 }, gold: { color: "#e4b965", roughness: 0.2 }, graphite: { color: "#4d4f55", roughness: 0.28 } };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const parseColor = (value, fallback) => {
  const ctx = document.createElement("canvas").getContext("2d"); if (!ctx) return fallback;
  ctx.fillStyle = "#000000"; ctx.fillStyle = value; const r = ctx.fillStyle;
  if (r.startsWith("#")) { const n = parseInt(r.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  const p = r.match(/[\d.]+/g); return p && p.length >= 3 ? [p[0] / 255, p[1] / 255, p[2] / 255] : fallback;
};
const luminance = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const toCss = (c, a = 1) => `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;
const seeded = (start) => { let s = start >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const traceRoundedRect = (path, x, y, width, height, radius) => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2)), k = r * 0.4477;
  path.moveTo(x + r, y); path.lineTo(x + width - r, y);
  path.bezierCurveTo(x + width - k, y, x + width, y + k, x + width, y + r); path.lineTo(x + width, y + height - r);
  path.bezierCurveTo(x + width, y + height - k, x + width - k, y + height, x + width - r, y + height); path.lineTo(x + r, y + height);
  path.bezierCurveTo(x + k, y + height, x, y + height - k, x, y + height - r); path.lineTo(x, y + r);
  path.bezierCurveTo(x, y + k, x + k, y, x + r, y);
};
const imageCache = new Map();
const loadImage = (url) => {
  if (!url) return Promise.resolve(null);
  if (imageCache.has(url)) return imageCache.get(url);
  const p = new Promise((res) => { const im = new Image(); im.decoding = "async"; im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
  imageCache.set(url, p); return p;
};
const cardLayout = (orientation, cornerRadius) => {
  const [width, height] = CARD_SIZES[orientation] || CARD_SIZES.portrait;
  const radius = mix(0.03, Math.min(width, height) * 0.2, clamp(cornerRadius, 0, 1));
  const slot = { width: 0.34, height: 0.07, y: height / 2 - 0.13 };
  const ringY = height / 2 - 0.055;
  return { width, height, radius, slot, ringY, hangY: ringY + RING_RADIUS };
};
const buildCardGeometry = (layout) => {
  const { width, height, radius, slot } = layout;
  const outline = new THREE.Shape();
  traceRoundedRect(outline, -width / 2 + BEVEL, -height / 2 + BEVEL, width - BEVEL * 2, height - BEVEL * 2, Math.max(radius - BEVEL, 0.005));
  const hole = new THREE.Path();
  traceRoundedRect(hole, -slot.width / 2 - BEVEL, slot.y - slot.height / 2 - BEVEL, slot.width + BEVEL * 2, slot.height + BEVEL * 2, slot.height / 2 + BEVEL);
  outline.holes.push(hole);
  const body = new THREE.ExtrudeGeometry(outline, { depth: THICKNESS, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 5, curveSegments: 24 });
  body.translate(0, 0, -THICKNESS / 2);
  const face = new THREE.ShapeGeometry(outline, 24);
  const pos = face.getAttribute("position"), uv = face.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + width / 2) / width, (pos.getY(i) + height / 2) / height);
  uv.needsUpdate = true;
  return { body, face };
};
const buildClampGeometry = (width) => {
  const shape = new THREE.Shape(), w = width * 1.16;
  traceRoundedRect(shape, -w / 2 + 0.014, -CLAMP_BODY / 2 + 0.014, w - 0.028, CLAMP_BODY - 0.028, 0.024);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 6, curveSegments: 10 });
  g.translate(0, 0, -0.01); return g;
};
const buildBandGeometry = (count) => {
  const columns = BAND_COLUMNS.length, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * columns * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(count * columns * 3), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * columns * 2), 2));
  const index = [];
  for (let i = 0; i < count - 1; i++) for (let c = 0; c < columns - 1; c++) { const a = i * columns + c; index.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1); }
  g.setIndex(index); return g;
};
const buildEnvironment = (renderer) => {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0.035, 0.035, 0.04);
  const geometry = new THREE.PlaneGeometry(1, 1), materials = [];
  const panel = (intensity, position, scale, rotation = 0) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(intensity, intensity, intensity), side: THREE.DoubleSide }); materials.push(m);
    const mesh = new THREE.Mesh(geometry, m); mesh.position.set(...position); mesh.scale.set(scale[0], scale[1], 1); mesh.lookAt(0, 0, 0); mesh.rotateZ(rotation); scene.add(mesh);
  };
  panel(2.6, [0, 4.5, 8], [9, 4]); panel(6, [-5.5, 0.5, 7], [0.9, 14]); panel(4, [5, -0.5, 8], [0.6, 14]);
  panel(3.5, [0, -1, 9], [24, 0.35], Math.PI / 3); panel(2.5, [1, 2.5, 9], [24, 0.2], Math.PI / 3);
  panel(1.4, [0, 6, -6], [12, 4]); panel(0.5, [0, -7, 1], [16, 6]); panel(0.9, [8, 0, -2], [4, 10]);
  const pmrem = new THREE.PMREMGenerator(renderer), target = pmrem.fromScene(scene, 0.035);
  pmrem.dispose(); geometry.dispose(); materials.forEach((m) => m.dispose());
  return target;
};
const makeCanvasTexture = (canvas, anisotropy) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; return t; };
const buildGrainTexture = () => {
  const size = 128, canvas = document.createElement("canvas"); canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d"), random = seeded(7);
  const field = Float32Array.from({ length: size * size }, () => random());
  const height = (x, y) => { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += field[((y + j + size) % size) * size + ((x + i + size) % size)]; return (s / 9) * 1.6; };
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = height((x - 1 + size) % size, y) - height((x + 1) % size, y), ny = height(x, (y - 1 + size) % size) - height(x, (y + 1) % size);
    const l = Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
    image.data[i] = ((nx / l) * 0.5 + 0.5) * 255; image.data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255; image.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255; image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 7); return t;
};
const buildWeaveTexture = () => {
  const size = 128, threads = 8, random = seeded(19);
  const fiber = Float32Array.from({ length: size * size }, () => random());
  const profile = (f) => Math.sqrt(Math.max(0, 1 - 4 * f * f));
  const height = (x, y) => {
    const px = ((x % size) + size) % size, py = ((y % size) + size) % size;
    const u = (px / size) * threads, v = (py / size) * threads, cu = Math.floor(u), cv = Math.floor(v), fu = u - cu - 0.5, fv = v - cv - 0.5;
    const lift = (cu + cv) % 2 === 0;
    const warp = profile(fu) * (0.55 + 0.45 * Math.cos(fv * Math.PI * (lift ? 1 : 0.6)));
    const weft = profile(fv) * (0.55 + 0.45 * Math.cos(fu * Math.PI * (lift ? 0.6 : 1)));
    return (lift ? Math.max(warp, weft * 0.7) : Math.max(weft, warp * 0.7)) + fiber[py * size + px] * 0.08;
  };
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (height(x - 1, y) - height(x + 1, y)) * 1.6, ny = (height(x, y - 1) - height(x, y + 1)) * 1.6;
    const l = Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
    data[i] = ((nx / l) * 0.5 + 0.5) * 255; data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255; data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
};
const drawFitted = (ctx, image, width, height, fit) => {
  const s = (fit === "contain" ? Math.min : Math.max)(width / image.width, height / image.height);
  const w = image.width * s, h = image.height * s; ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
};
const paintFace = (canvas, image, color, fit) => {
  const ctx = canvas.getContext("2d"); ctx.fillStyle = toCss(color); ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (image) drawFitted(ctx, image, canvas.width, canvas.height, fit);
};
const paintStrap = (canvas, image, color) => {
  const across = 192, along = image ? Math.max(64, Math.round((image.width / image.height) * across)) : across * 2;
  canvas.width = across; canvas.height = along;
  const ctx = canvas.getContext("2d"); ctx.fillStyle = toCss(color); ctx.fillRect(0, 0, across, along);
  if (image) { ctx.save(); ctx.translate(across, 0); ctx.rotate(Math.PI / 2); ctx.drawImage(image, 0, 0, along, across); ctx.restore(); return along / across; }
  const ink = luminance(color) > 0.5 ? [0, 0, 0] : [1, 1, 1];
  ctx.fillStyle = toCss(ink, 0.05); for (let y = 0; y < along; y += 4) ctx.fillRect(0, y, across, 1);
  ctx.fillStyle = toCss(ink, 0.2); for (let y = 0; y < along; y += 14) { ctx.fillRect(across * 0.075, y, 2, 8); ctx.fillRect(across * 0.925 - 2, y, 2, 8); }
  return along / across;
};

/* ---------- physics (verbatim) ---------- */
const createSimulation = () => {
  const vectors = () => Array.from({ length: JOINTS + 1 }, () => new THREE.Vector3());
  return { nodes: vectors(), previous: vectors(), velocities: vectors(), lengths: new Float64Array(JOINTS), impulses: new Float64Array(JOINTS),
    rest: 1, anchor: new THREE.Vector3(),
    body: { position: new THREE.Vector3(), previous: new THREE.Vector3(), velocity: new THREE.Vector3(), quaternion: new THREE.Quaternion(),
      previousQuaternion: new THREE.Quaternion(), angular: new THREE.Vector3(), mass: 1, inverseInertia: new THREE.Vector3(1, 1, 1), hang: new THREE.Vector3() },
    grab: null, turn: 0, twist: 0, twistRaw: 0, calm: 0 };
};
const scratch = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), e: new THREE.Vector3(),
  f: new THREE.Vector3(), g: new THREE.Vector3(), pin: new THREE.Vector3(), q: new THREE.Quaternion(), r: new THREE.Quaternion() };
const applyInverseInertia = (body, vector, out) => {
  scratch.r.copy(body.quaternion).invert(); out.copy(vector).applyQuaternion(scratch.r);
  out.set(out.x * body.inverseInertia.x, out.y * body.inverseInertia.y, out.z * body.inverseInertia.z);
  return out.applyQuaternion(body.quaternion);
};
const rotateBody = (q, w) => {
  const { x: qx, y: qy, z: qz, w: qw } = q;
  q.x += 0.5 * (w.x * qw + w.y * qz - w.z * qy); q.y += 0.5 * (w.y * qw + w.z * qx - w.x * qz);
  q.z += 0.5 * (w.z * qw + w.x * qy - w.y * qx); q.w += 0.5 * (-w.x * qx - w.y * qy - w.z * qz); q.normalize();
};
const bodyWeight = (body, r, normal) => { const rn = scratch.c.crossVectors(r, normal); return 1 / body.mass + rn.dot(applyInverseInertia(body, rn, scratch.d)); };
const pushBody = (body, r, impulse) => {
  body.position.addScaledVector(impulse, 1 / body.mass);
  rotateBody(body.quaternion, applyInverseInertia(body, scratch.e.crossVectors(r, impulse), scratch.f));
};
const solveSegment = (sim, i, h, physics) => {
  const { nodes, body } = sim; const a = nodes[i]; const wa = i === 0 ? 0 : NODE_WEIGHT; const last = i === JOINTS - 1; const r = scratch.g;
  let b = nodes[i + 1];
  if (last) { r.copy(body.hang).applyQuaternion(body.quaternion); b = scratch.b.copy(body.position).add(r); }
  const delta = scratch.a.subVectors(b, a); const length = delta.length(); const stretch = length - sim.rest;
  if (stretch <= 0 || length < 1e-9) return;
  const normal = delta.divideScalar(length); const wb = last ? bodyWeight(body, r, normal) : NODE_WEIGHT;
  const rate = (length - sim.lengths[i]) / h;
  const tension = physics.hold * Math.tanh((physics.stiffness * stretch) / physics.hold) + physics.spring * stretch + physics.bandDamping * Math.max(0, rate);
  const room = tension * h * h - sim.impulses[i]; if (room <= 0) return;
  const lambda = Math.min(stretch / (wa + wb), room); sim.impulses[i] += lambda;
  if (wa) a.addScaledVector(normal, lambda * wa);
  if (last) pushBody(body, r, normal.multiplyScalar(-lambda)); else b.addScaledVector(normal, -lambda * wb);
};
const solvePin = (body, grab, target) => {
  const r = scratch.g.copy(grab.local).applyQuaternion(body.quaternion);
  const delta = scratch.a.copy(target).sub(body.position).sub(r); const distance = delta.length(); if (distance < 1e-9) return;
  const normal = delta.divideScalar(distance); const lambda = distance / bodyWeight(body, r, normal);
  pushBody(body, r, normal.multiplyScalar(lambda));
};
const placeHanging = (sim, layout, intro) => {
  const { nodes, previous, velocities, body, anchor } = sim;
  nodes[0].copy(anchor);
  for (let i = 1; i <= JOINTS; i++) { nodes[i].copy(nodes[i - 1]); if (intro) nodes[i].x += sim.rest; else nodes[i].y -= sim.rest; }
  body.quaternion.identity();
  if (intro) body.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  body.hang.set(0, layout.hangY, 0);
  const offset = scratch.a.copy(body.hang).applyQuaternion(body.quaternion);
  body.position.copy(nodes[JOINTS]).sub(offset); body.previous.copy(body.position); body.previousQuaternion.copy(body.quaternion);
  body.velocity.set(0, 0, 0); body.angular.set(0, 0, 0);
  for (let i = 0; i <= JOINTS; i++) { previous[i].copy(nodes[i]); velocities[i].set(0, 0, 0); }
  sim.lengths.fill(sim.rest); sim.turn = 0; sim.twist = 0; sim.twistRaw = 0; sim.calm = 0;
};
const configureSimulation = (sim, layout, length) => {
  sim.rest = length / JOINTS;
  const { width, height } = layout, body = sim.body, t = THICKNESS + BEVEL * 2;
  body.mass = 1;
  body.inverseInertia.set(12 / (height * height + t * t), 12 / (width * width + t * t), 12 / (width * width + height * height));
  body.hang.set(0, layout.hangY, 0);
};
const stepSimulation = (sim, dt, physics, time) => {
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-6)), h = dt / steps;
  const { nodes, previous, velocities, body } = sim;
  const windX = physics.breeze * (Math.sin(time * 0.53) * 0.7 + Math.sin(time * 1.31 + 1.7) * 0.3) * 3;
  const windZ = physics.breeze * Math.sin(time * 0.37 + 0.6) * 2;
  const grab = sim.grab, pin = scratch.pin;
  const nodeDrag = Math.exp(-physics.nodeDrag * h), linearDrag = Math.exp(-physics.linearDrag * h), angularDrag = Math.exp(-physics.angularDrag * h);
  for (let s = 0; s < steps; s++) {
    for (let i = 1; i < JOINTS; i++) { const v = velocities[i]; v.y -= physics.gravity * h; v.x += windX * h; v.z += windZ * h; previous[i].copy(nodes[i]); nodes[i].addScaledVector(v, h); }
    body.previous.copy(body.position); body.previousQuaternion.copy(body.quaternion);
    const q = body.quaternion;
    if (grab) {
      const turn = scratch.q.copy(grab.rotation).multiply(scratch.r.copy(q).invert());
      if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
      const torque = scratch.a.set(turn.x, turn.y, turn.z).multiplyScalar(2 * physics.grip);
      torque.addScaledVector(body.angular, -physics.gripDamping);
      body.angular.addScaledVector(applyInverseInertia(body, torque, scratch.b), h);
    }
    const up = scratch.a.set(0, 1, 0).applyQuaternion(q);
    const front = scratch.b.set(-up.x * up.z, -up.y * up.z, 1 - up.z * up.z);
    if (front.lengthSq() > 1e-3) {
      const facing = scratch.d.set(0, 0, 1).applyQuaternion(q);
      const raw = Math.atan2(scratch.e.crossVectors(front, facing).dot(up), front.dot(facing));
      let turned = raw - sim.twistRaw;
      if (turned > Math.PI) turned -= Math.PI * 2; else if (turned < -Math.PI) turned += Math.PI * 2;
      sim.twist += turned; sim.twistRaw = raw;
    }
    if (!grab) { const spin = body.angular.dot(up); body.angular.addScaledVector(up, (physics.twist * (sim.turn - sim.twist) - physics.twistDamping * spin) * h); }
    body.velocity.y -= physics.gravity * h; body.velocity.x += windX * 0.35 * h; body.velocity.z += windZ * 0.35 * h;
    body.position.addScaledVector(body.velocity, h);
    rotateBody(body.quaternion, scratch.f.copy(body.angular).multiplyScalar(h));
    sim.impulses.fill(0);
    if (grab) pin.lerpVectors(grab.from, grab.target, (s + 1) / steps);
    for (let it = 0; it < ITERATIONS; it++) { for (let i = 0; i < JOINTS; i++) solveSegment(sim, i, h, physics); if (grab) solvePin(body, grab, pin); }
    for (let i = 1; i < JOINTS; i++) {
      const v = velocities[i].subVectors(nodes[i], previous[i]).divideScalar(h).multiplyScalar(nodeDrag);
      v.multiplyScalar(1 / (1 + physics.nodeAir * v.length() * h));
    }
    body.velocity.subVectors(body.position, body.previous).divideScalar(h);
    const dq = scratch.q.copy(body.previousQuaternion).invert().premultiply(body.quaternion);
    body.angular.set(dq.x, dq.y, dq.z).multiplyScalar((2 / h) * (dq.w < 0 ? -1 : 1));
    const normal = scratch.a.set(0, 0, 1).applyQuaternion(body.quaternion);
    const across = body.velocity.dot(normal);
    const along = scratch.b.copy(body.velocity).addScaledVector(normal, -across);
    along.multiplyScalar(1 / (1 + physics.air * along.length() * h));
    body.velocity.copy(along).addScaledVector(normal, across / (1 + physics.broadside * Math.abs(across) * h)).multiplyScalar(linearDrag);
    body.angular.multiplyScalar(angularDrag / (1 + physics.spinAir * body.angular.length() * h));
    if (body.velocity.lengthSq() > 3600) body.velocity.setLength(60);
    if (body.angular.lengthSq() > 1600) body.angular.setLength(40);
    nodes[JOINTS].copy(body.hang).applyQuaternion(body.quaternion).add(body.position);
    for (let i = 0; i < JOINTS; i++) sim.lengths[i] = nodes[i].distanceTo(nodes[i + 1]);
  }
  if (grab) grab.from.copy(grab.target);
  let energy = body.velocity.lengthSq() + body.angular.lengthSq() * 0.3;
  for (let i = 1; i < JOINTS; i++) energy += velocities[i].lengthSq() * 0.05;
  sim.calm = energy < 2e-4 ? sim.calm + dt : 0;
};

/* ---------- all cards of one [data-lanyards] row share ONE scene and ONE canvas,
   so a swinging card or strap passes over its neighbours instead of being cut at a column edge ---------- */
const S = { imageFit: "cover", cardColor: "#1a1412", orientation: "portrait", finish: "glossy", cornerRadius: 0.3,
  strapColor: "#141110", strapWidth: 0.65, metal: "silver", gravity: 1, damping: 0.45, elasticity: 0.85, breeze: 0.35, intro: true };

function mountLanyards(container) {
  const specs = [...container.querySelectorAll("[data-card]")].map((el) => ({ ...el.dataset }));
  const n = specs.length; if (!n) return;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }); } catch { return; }
  // the strap is cut at the row's top line (as if it hangs from the ceiling), even though the canvas reaches higher
  renderer.localClippingEnabled = true;
  const strapClip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
  renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  const canvas = renderer.domElement; canvas.className = "lanyard-canvas"; canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);

  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(); const environment = buildEnvironment(renderer); scene.environment = environment.texture;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.6); keyLight.position.set(-2.5, 4, 6);
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.35); fillLight.position.set(3, -1, 4);
  scene.add(keyLight, fillLight);

  const layout = cardLayout(S.orientation, S.cornerRadius);
  const geo = buildCardGeometry(layout);
  const grain = buildGrainTexture(), weave = buildWeaveTexture();
  const finish = FINISHES[S.finish], card = parseColor(S.cardColor, [1, 1, 1]);
  const foilUniforms = { foilStrength: { value: finish.foil }, foilAspect: { value: layout.height / layout.width }, foilKey: { value: new THREE.Vector3() },
    foilFill: { value: new THREE.Vector3() }, foilTop: { value: new THREE.Vector3() } };
  const injectFoil = (shader) => {
    Object.assign(shader.uniforms, foilUniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${FOIL_VERTEX_HEAD}`).replace("#include <project_vertex>", `#include <project_vertex>\n${FOIL_VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${FOIL_FRAGMENT_HEAD}`).replace("#include <opaque_fragment>", `${FOIL_FRAGMENT_BODY}\n#include <opaque_fragment>`);
  };
  const edgeMaterial = new THREE.MeshPhysicalMaterial({ roughness: Math.min(finish.roughness, 0.35), metalness: finish.metalness, clearcoat: 1, clearcoatRoughness: 0.08 });
  edgeMaterial.color.setRGB(card[0] * 0.92, card[1] * 0.92, card[2] * 0.92, THREE.SRGBColorSpace);
  const metalLook = METALS[S.metal];
  const metalMaterial = new THREE.MeshStandardMaterial({ metalness: 1, color: metalLook.color, roughness: metalLook.roughness });
  const strapScale = STRAP_WIDTH * clamp(S.strapWidth, 0.4, 2);
  const clampGeometry = buildClampGeometry(strapScale);
  const ringGeometry = new THREE.TorusGeometry(RING_RADIUS, RING_TUBE, 18, 72), eyeletGeometry = new THREE.TorusGeometry(EYELET_RADIUS, 0.0105, 14, 40);
  const faceW = FACE_WIDTH, faceH = Math.round((FACE_WIDTH * layout.height) / layout.width);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // one rig = card + strap + clamp + its own physics
  // cards that share a back image share one back texture (one GPU upload instead of four)
  const backs = new Map();
  const backFor = (url) => {
    if (backs.has(url)) return backs.get(url);
    const c = document.createElement("canvas"); c.width = faceW; c.height = faceH; paintFace(c, null, card, S.imageFit);
    const t = makeCanvasTexture(c, anisotropy);
    const entry = { canvas: c, texture: t, ready: loadImage(url).then((im) => { if (im) { paintFace(c, im, card, S.imageFit); t.needsUpdate = true; } }) };
    backs.set(url, entry); return entry;
  };
  const rigs = specs.map((spec, index) => {
    const frontCanvas = document.createElement("canvas"), strapCanvas = document.createElement("canvas");
    // size the canvas before the first GPU upload (three.js keeps that size for the texture's life)
    frontCanvas.width = faceW; frontCanvas.height = faceH;
    paintFace(frontCanvas, null, card, S.imageFit);
    const back = backFor(spec.back || spec.front), backCanvas = back.canvas, backTexture = back.texture;
    const frontTexture = makeCanvasTexture(frontCanvas, anisotropy), strapTexture = makeCanvasTexture(strapCanvas, anisotropy);
    strapTexture.wrapS = THREE.ClampToEdgeWrapping; strapTexture.wrapT = THREE.RepeatWrapping;
    const faceMat = (map) => { const m = new THREE.MeshPhysicalMaterial({ map, normalMap: grain, normalScale: new THREE.Vector2(0.06, 0.06),
      roughness: finish.roughness, metalness: finish.metalness, clearcoat: finish.clearcoat, clearcoatRoughness: finish.clearcoatRoughness });
      m.onBeforeCompile = injectFoil; return m; };
    const frontMaterial = faceMat(frontTexture), backMaterial = faceMat(backTexture);
    const bandMaterial = new THREE.MeshPhysicalMaterial({ map: strapTexture, normalMap: weave, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.68,
      sheen: 1, sheenRoughness: 0.42, sheenColor: new THREE.Color(0.32, 0.32, 0.34), side: THREE.DoubleSide, clippingPlanes: [strapClip] });
    const cardGroup = new THREE.Group();
    const bodyMesh = new THREE.Mesh(geo.body, edgeMaterial), frontMesh = new THREE.Mesh(geo.face, frontMaterial), backMesh = new THREE.Mesh(geo.face, backMaterial);
    frontMesh.position.z = THICKNESS / 2 + BEVEL + 0.0006; backMesh.rotation.y = Math.PI; backMesh.position.z = -(THICKNESS / 2 + BEVEL + 0.0006);
    const ring = new THREE.Mesh(ringGeometry, metalMaterial); ring.rotation.y = Math.PI / 2 - 0.7; ring.position.set(0, layout.ringY, 0);
    cardGroup.add(bodyMesh, frontMesh, backMesh, ring); scene.add(cardGroup);
    const bandGeometry = buildBandGeometry(SAMPLES);
    const band = new THREE.Mesh(bandGeometry, bandMaterial); band.frustumCulled = false; scene.add(band);
    const clampGroup = new THREE.Group();
    const clampMesh = new THREE.Mesh(clampGeometry, metalMaterial); clampMesh.position.y = EYELET_RADIUS + CLAMP_BODY / 2 - 0.004;
    clampGroup.add(clampMesh, new THREE.Mesh(eyeletGeometry, metalMaterial)); scene.add(clampGroup);
    const rig = { index, spec, sim: createSimulation(), frontCanvas, backCanvas, strapCanvas, frontTexture, backTexture, strapTexture,
      cardGroup, bodyMesh, frontMesh, backMesh, band, bandGeometry, clampGroup, tileRatio: 2, placed: false,
      controls: [], mouth: new THREE.Vector3(), tuck: new THREE.Vector3(),
      points: Array.from({ length: SAMPLES }, () => new THREE.Vector3()), sides: Array.from({ length: SAMPLES }, () => new THREE.Vector3()) };
    rig.curve = new THREE.CatmullRomCurve3(rig.controls, false, "centripetal");
    rig.tileRatio = paintStrap(strapCanvas, null, parseColor(S.strapColor, [0.07, 0.07, 0.07]));
    rig.loaded = Promise.all([loadImage(spec.front), loadImage(spec.strap), back.ready]).then(([f, st]) => {
      paintFace(frontCanvas, f, card, S.imageFit); frontTexture.needsUpdate = true;
      rig.tileRatio = paintStrap(strapCanvas, st, parseColor(S.strapColor, [0.07, 0.07, 0.07]));
      strapTexture.dispose(); strapTexture.needsUpdate = true;
      weave.repeat.set(2, 2 * rig.tileRatio);
    });
    return rig;
  });

  /* framing: anchors spread across the width; on narrow screens the cards are staggered (short / long straps)
     so the long straps run down between the higher cards */
  const view = { width: 1, height: 1 };
  // how far the canvas reaches past the row, so a dragged or flung card flies over the page instead of being cut
  const bleed = { top: 0, bottom: 0 };
  let narrow = false;
  const frameView = () => {
    const aspect = view.width / view.height;
    narrow = view.width < 720;
    // fewer cards -> each card gets more of the row and they sit closer together
    const few = n <= 2;
    let viewHeight = layout.height / (narrow ? (few ? 0.56 : 0.4) : (few ? 0.66 : 0.58));
    const needWidth = n * layout.width * (narrow ? 0.78 : 1.32);
    if (viewHeight * aspect < needWidth) viewHeight = needWidth / aspect;
    const viewWidth = viewHeight * aspect;
    camera.aspect = aspect; camera.position.set(0, 0, viewHeight / 2 / Math.tan((FOV * Math.PI) / 360)); camera.lookAt(0, 0, 0);
    // the canvas is taller than the row (bleed above and below): keep the row's framing, just see more of it
    camera.setViewOffset(view.width, view.height, 0, -bleed.top, view.width, view.height + bleed.top + bleed.bottom);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    strapClip.constant = viewHeight / 2;
    foilUniforms.foilKey.value.set(-2.5, 4, 6).normalize().transformDirection(camera.matrixWorldInverse);
    foilUniforms.foilFill.value.set(3, -1, 4).normalize().transformDirection(camera.matrixWorldInverse);
    foilUniforms.foilTop.value.set(0.5, 4.5, 8).normalize().transformDirection(camera.matrixWorldInverse);
    rigs.forEach((rig, i) => {
      const anchorX = ((i + 0.5) / n - 0.5) * Math.min(viewWidth * (narrow ? 0.9 : 0.94), n * layout.width * (narrow ? 1.12 : 1.9)), anchorY = viewHeight / 2 + 0.2;
      // card top as a fraction of the height, from data-top / data-top-sm
      const topFrac = clamp(+(narrow ? rig.spec.topSm : rig.spec.top) || 0.2, 0.05, 0.7);
      const cardTop = viewHeight / 2 - viewHeight * topFrac;
      const hangTop = cardTop + (layout.hangY - layout.height / 2);
      // neighbours sit at slightly different depths so overlapping cards never z-fight
      rig.sim.anchor.set(anchorX, anchorY, (i % 2 ? -0.18 : 0.18) + i * 0.01);
      configureSimulation(rig.sim, layout, anchorY - hangTop);
      rig.sim.nodes[0].copy(rig.sim.anchor); rig.sim.previous[0].copy(rig.sim.anchor);
      if (!rig.placed) placeHanging(rig.sim, layout, false);
    });
  };

  const bends = BAND_BEND.map((a) => [Math.cos(a), Math.sin(a)]);
  const work = { tangent: new THREE.Vector3(), toCamera: new THREE.Vector3(), basis: new THREE.Matrix4(), up: new THREE.Vector3(), across: new THREE.Vector3(), facing: new THREE.Vector3(), end: new THREE.Vector3() };
  const updateBand = (rig) => {
    const { sim, controls, mouth, tuck, curve, points, sides, bandGeometry } = rig;
    const hang = sim.nodes[JOINTS], reach = EYELET_RADIUS + CLAMP_BODY + 0.05;
    let guide = JOINTS - 1;
    while (guide > 0 && sim.nodes[guide].distanceTo(hang) < reach * 1.1) guide--;
    const axis = work.up.subVectors(sim.nodes[guide], hang);
    if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0).applyQuaternion(sim.body.quaternion);
    axis.normalize();
    mouth.copy(hang).addScaledVector(axis, reach); tuck.copy(hang).addScaledVector(axis, EYELET_RADIUS + CLAMP_BODY * 0.35);
    controls.length = 0; for (let i = 0; i <= guide; i++) controls.push(sim.nodes[i]); controls.push(mouth, tuck);
    curve.updateArcLengths();
    for (let i = 0; i < SAMPLES; i++) curve.getPointAt(i / (SAMPLES - 1), points[i]);
    const length = curve.getLength(), held = 1 - mouth.distanceTo(tuck) / Math.max(length, 0.001);
    const position = bandGeometry.getAttribute("position"), normal = bandGeometry.getAttribute("normal"), uv = bandGeometry.getAttribute("uv");
    const columns = BAND_COLUMNS.length, restLength = sim.rest * JOINTS, repeats = restLength / (strapScale * rig.tileRatio);
    const width = strapScale / Math.pow(Math.max(1, length / Math.max(restLength, 0.001)), 0.35);
    const { tangent, toCamera, across, facing } = work;
    for (let i = 0; i < SAMPLES; i++) {
      tangent.subVectors(points[Math.min(SAMPLES - 1, i + 1)], points[Math.max(0, i - 1)]);
      if (tangent.lengthSq() < 1e-12) tangent.set(0, -1, 0);
      tangent.normalize(); toCamera.subVectors(camera.position, points[i]).normalize();
      const side = sides[i].crossVectors(toCamera, tangent);
      if (side.lengthSq() < 1e-10) side.copy(i > 0 ? sides[i - 1] : scratch.a.set(1, 0, 0));
      side.normalize(); if (i > 0 && side.dot(sides[i - 1]) < 0) side.negate();
      const angle = -sim.twist * Math.pow(Math.min(1, i / (SAMPLES - 1) / held), 1.3);
      facing.crossVectors(tangent, side);
      across.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(facing, Math.sin(angle));
      facing.crossVectors(tangent, across);
      const p = points[i], v = (1 - i / (SAMPLES - 1)) * repeats;
      for (let c = 0; c < columns; c++) {
        const k = i * columns + c, offset = (BAND_COLUMNS[c] - 0.5) * width, [bc, bs] = bends[c];
        position.setXYZ(k, p.x + across.x * offset, p.y + across.y * offset, p.z + across.z * offset);
        normal.setXYZ(k, facing.x * bc + across.x * bs, facing.y * bc + across.y * bs, facing.z * bc + across.z * bs);
        uv.setXY(k, BAND_COLUMNS[c], v);
      }
    }
    work.end.copy(across);
    position.needsUpdate = normal.needsUpdate = uv.needsUpdate = true;
    across.copy(work.end).addScaledVector(axis, -work.end.dot(axis)).normalize();
    facing.crossVectors(across, axis).normalize();
    work.basis.makeBasis(across, axis, facing);
    rig.clampGroup.quaternion.setFromRotationMatrix(work.basis); rig.clampGroup.position.copy(hang);
  };
  let warm = false;
  const render = () => {
    if (!warm) return;
    rigs.forEach((rig) => { rig.cardGroup.visible = rig.band.visible = rig.clampGroup.visible = rig.placed; rig.cardGroup.position.copy(rig.sim.body.position); rig.cardGroup.quaternion.copy(rig.sim.body.quaternion); updateBand(rig); });
    renderer.render(scene, camera);
  };
  const physicsFor = () => {
    const gravity = 40 * clamp(S.gravity, 0, 3), weight = Math.max(gravity, 20), springy = clamp(S.elasticity, 0, 1), settle = clamp(S.damping, 0, 1);
    return { gravity, hold: weight * mix(2.2, 5.5, springy), stiffness: weight * 10 * JOINTS, spring: weight * mix(0.1, 0.4, springy) * JOINTS,
      bandDamping: weight * mix(0.3, 0.08, springy) * JOINTS, linearDrag: 0.25 * Math.pow(16, settle), angularDrag: 0.5 * Math.pow(12, settle),
      air: 0.15, broadside: 0.5, spinAir: 0.03, nodeDrag: 2, nodeAir: 0.2, twist: 30, twistDamping: 3, grip: 40, gripDamping: 6,
      breeze: reducedMotion ? 0 : clamp(S.breeze, 0, 1) };
  };
  const physics = physicsFor();
  let raf = 0, last = performance.now(), time = 0, visible = false, introDone = false;
  const tick = (now) => {
    raf = 0;
    const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000)); last = now; time += dt;
    let resting = true;
    rigs.forEach((rig, i) => {
      if (!rig.placed) return;
      stepSimulation(rig.sim, dt, physics, time + i * 5.3); // each card gets its own gust of the breeze
      const b = rig.sim.body;
      if (!Number.isFinite(b.position.x + b.position.y + b.position.z + b.quaternion.w)) { rig.sim.grab = null; placeHanging(rig.sim, layout, false); }
      if (!(rig.sim.calm > 1.2 && !rig.sim.grab && physics.breeze === 0)) resting = false;
    });
    render();
    if (visible && !resting) raf = requestAnimationFrame(tick);
  };
  function start() { if (raf || !visible) return; rigs.forEach((r) => (r.sim.calm = 0)); last = performance.now(); raf = requestAnimationFrame(tick); }

  /* pointer: pick the nearest card under the cursor, across all rigs */
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  let grabbed = null, press = null, hovering = false;
  const toPointer = (e) => { const r = canvas.getBoundingClientRect(); pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); raycaster.setFromCamera(pointer, camera); };
  const pick = () => {
    let best = null;
    rigs.forEach((rig) => { if (!rig.placed) return; rig.cardGroup.updateMatrixWorld();
      const hit = raycaster.intersectObjects([rig.bodyMesh, rig.frontMesh, rig.backMesh], false)[0];
      if (hit && (!best || hit.distance < best.hit.distance)) best = { rig, hit }; });
    return best;
  };
    const flip = (rig, point) => {
    const sim = rig.sim, b = sim.body, up = scratch.a.set(0, 1, 0).applyQuaternion(b.quaternion);
    let dir = sim.turn > 0 ? -1 : 1;
    if (sim.turn === 0) { const away = scratch.c.subVectors(point, camera.position).normalize(); dir = scratch.b.subVectors(point, b.position).cross(away).dot(up) < 0 ? -1 : 1; }
    sim.turn = sim.turn === 0 ? Math.PI * dir : 0; b.angular.addScaledVector(up, FLIP_SPIN * dir);
  };
  // the canvas lets the mouse through (it overlaps the page above and below the row), so listen on the window
  // and only take the pointer when it lands on a card
  const inCanvas = (e) => { const r = canvas.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  const trail = [];
  let justDragged = false, activePointer = null;
  addEventListener("pointerdown", (e) => {
    if (e.button > 0 || !visible || !warm || grabbed || !inCanvas(e)) return;
    toPointer(e); const found = pick(); if (!found) return;
    const { rig, hit } = found, sim = rig.sim;
    sim.grab = { local: hit.point.clone().sub(sim.body.position).applyQuaternion(sim.body.quaternion.clone().invert()), rotation: sim.body.quaternion.clone(),
      reach: hit.distance, from: hit.point.clone(), target: hit.point.clone() };
    grabbed = rig; activePointer = e.pointerId; justDragged = false;
    press = { x: e.clientX, y: e.clientY, time: performance.now(), point: hit.point.clone() };
    trail.length = 0; trail.push({ t: performance.now(), p: hit.point.clone() });
    document.documentElement.classList.add("is-grabbing-card"); e.preventDefault(); e.stopPropagation();
    window.__lenis?.stop(); start();
  }, true);
  addEventListener("pointermove", (e) => {
    if (grabbed) {
      if (e.pointerId !== activePointer) return;
      toPointer(e);
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) { press = null; justDragged = true; }
      raycaster.ray.at(grabbed.sim.grab.reach, grabbed.sim.grab.target);
      const now = performance.now(); trail.push({ t: now, p: grabbed.sim.grab.target.clone() });
      while (trail.length > 2 && now - trail[0].t > 90) trail.shift();
      start(); return;
    }
    if (e.pointerType === "touch" || !visible || !warm) return;
    const over = inCanvas(e) && (toPointer(e), !!pick());
    if (over !== hovering) { hovering = over; document.documentElement.classList.toggle("is-over-card", over); }
  }, { passive: true });
  const onUp = (e) => {
    if (!grabbed || (e.pointerId !== undefined && e.pointerId !== activePointer)) return;
    const rig = grabbed, b = rig.sim.body; rig.sim.grab = null; grabbed = null; activePointer = null;
    if (press && e.type === "pointerup" && performance.now() - press.time < 450) flip(rig, press.point);
    else if (trail.length > 1) {
      // throw: carry the hand's speed over the last few frames into the card, so it flies off and the strap whips it back
      const a = trail[0], z = trail[trail.length - 1], dt = Math.max(0.016, (z.t - a.t) / 1000);
      const v = scratch.a.subVectors(z.p, a.p).divideScalar(dt);
      if (performance.now() - z.t < 120) { if (v.length() > 45) v.setLength(45); b.velocity.addScaledVector(v, 0.6); }
    }
    press = null; trail.length = 0;
    document.documentElement.classList.remove("is-grabbing-card");
    window.__lenis?.start(); start();
  };
  addEventListener("pointerup", onUp, true); addEventListener("pointercancel", onUp, true); addEventListener("blur", onUp);
  // a drag that ends over a link must not also click it
  addEventListener("click", (e) => { if (justDragged) { justDragged = false; e.preventDefault(); e.stopPropagation(); } }, true);
  // on touch, a finger that lands on a card drags the card; anywhere else it scrolls the page
  addEventListener("touchstart", (e) => { if (e.touches.length !== 1 || !visible || !warm || !inCanvas(e.touches[0])) return; toPointer(e.touches[0]); if (pick()) e.preventDefault(); }, { passive: false, capture: true });
  addEventListener("touchmove", (e) => { if (grabbed) e.preventDefault(); }, { passive: false, capture: true });

  const resize = () => {
    view.width = Math.max(1, container.clientWidth); view.height = Math.max(1, container.clientHeight);
    bleed.top = Math.round(view.height * 0.45); bleed.bottom = Math.round(view.height * 0.9);
    canvas.style.top = -bleed.top + "px"; canvas.style.height = view.height + bleed.top + bleed.bottom + "px";
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); /* tall canvas (row + bleed): 1.5x is sharp and far less GPU work than 2x */ renderer.setSize(view.width, view.height + bleed.top + bleed.bottom, false);
    frameView(); render(); start();
  };
  new ResizeObserver(resize).observe(container);
  // cards drop in one after another the first time the row comes into view
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !introDone) {
      introDone = true;
      rigs.forEach((rig, i) => setTimeout(() => { rig.placed = true; placeHanging(rig.sim, layout, S.intro && !reducedMotion); start(); }, reducedMotion ? 0 : i * 180));
    }
    if (visible) start();
  }, { threshold: 0.2 }).observe(container);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  view.width = Math.max(1, container.clientWidth); view.height = Math.max(1, container.clientHeight); frameView();
  // warm-up while the section is still off screen: compile the shaders in the background (parallel compile
  // where the GPU supports it) and upload every texture once, so the first visible frame has nothing heavy left
  // (the cards stay hidden until they drop in, and three.js only compiles what is visible, so show them
  // for the compile; the next render() hides them again until their intro)
  // ...but not during the page intro: the compile + uploads landed while the header bar was opening and made
  // it stutter. Wait until the intro is over (loader gone + the bar's ~2.2 s), or start at once if the
  // visitor scrolls near the row first; a 7 s fallback covers a page without the loader.
  const settled = new Promise((res) => {
    const go = () => setTimeout(res, 2300);
    if (document.body.classList.contains("is-loaded")) go();
    else new MutationObserver((m, o) => { if (document.body.classList.contains("is-loaded")) { o.disconnect(); go(); } })
      .observe(document.body, { attributes: true, attributeFilter: ["class"] });
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); res(); } }, { rootMargin: "120% 0px" }).observe(container);
    setTimeout(res, 7000);
  });
  Promise.all([settled, ...rigs.map((r) => r.loaded)]).then(() => {
    rigs.forEach((rig) => { rig.cardGroup.visible = rig.band.visible = rig.clampGroup.visible = true; });
    return renderer.compileAsync(scene, camera);
  }).catch(() => {}).then(() => {
    // upload one texture per idle slot, so no single frame carries all of them
    const textures = [...new Set([grain, weave, ...rigs.flatMap((r) => [r.frontTexture, r.strapTexture]), ...[...backs.values()].map((b) => b.texture)])];
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 16));
    const next = () => {
      const t = textures.shift();
      if (t) { renderer.initTexture(t); idle(next, { timeout: 300 }); }
      else {
        // one real draw while the row is still off screen: the strap's clipped variant (and anything else
        // compileAsync could not foresee) gets built now, in quiet time, instead of on the first visible frame
        if (!visible) { rigs.forEach((rig) => { rig.cardGroup.visible = rig.band.visible = rig.clampGroup.visible = true; }); renderer.render(scene, camera); }
        warm = true; resize();
      }
    };
    idle(next, { timeout: 300 });
  });
}

document.querySelectorAll("[data-lanyards]").forEach(mountLanyards);

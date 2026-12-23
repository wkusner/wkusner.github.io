/* Small helpers shared by the demos: vectors, circles, discs, boxes, balls and buttons for a panel. y is up. */
export const { PI, sin, cos, tan, sinh, cosh, tanh, exp, log, sqrt, abs, min, max, atan2, acos, asin, hypot, floor, round } = Math;
export const TAU = 2 * PI, DEG = PI / 180;
export const add = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
export const sub = (a, b) => add(a, b, -1);
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => hypot(a[0], a[1], a[2]);
export const unit = a => mul(a, 1 / (len(a) || 1));
export const clamp = (x, a, b) => min(b, max(a, x));
export const mix = (a, b, t) => add(mul(a, 1 - t), b, t);
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export const fmt = (x, d = 0) => x.toFixed(d).replace('-', '\u2212');

// two directions square to n
export function frame(n) {
  const w = unit(n), u = unit(cross(abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], w));
  return [u, cross(w, u), w];
}
export function circle(c, n, r, k = 72, from = 0, to = TAU) {
  const [u, v] = frame(n);
  return range(k + 1, i => { const t = from + ((to - from) * i) / k; return add(add(c, u, r * cos(t)), v, r * sin(t)); });
}
// a flat disc, or any flat convex sheet given by its rim
export const sheet = (rim, style = {}) => ({ vertices: rim, faces: [rim.map((_, i) => i)], ...style });
export function fan(c, rim, style = {}) {
  return { vertices: [c, ...rim], faces: rim.slice(1).map((_, i) => [0, i + 1, i + 2]), ...style };
}
export function box(lo, hi, style = {}) {
  const v = [];
  for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) v.push([x, y, z]);
  return { vertices: v, faces: [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], ...style };
}
// a rod with flat ends between two points
export function rod(a, b, r, style = {}, sides = 20) {
  const [u, v] = frame(sub(b, a)), V = [], F = [];
  for (const c of [a, b]) for (let i = 0; i < sides; i++) V.push(add(add(c, u, r * cos((TAU * i) / sides)), v, r * sin((TAU * i) / sides)));
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; F.push([i, j, sides + j, sides + i]); }
  F.push(range(sides, i => sides - 1 - i), range(sides, i => sides + i));
  return { vertices: V, faces: F, ...style };
}
export function cone(a, tip, r, style = {}, sides = 16) {
  const [u, v] = frame(sub(tip, a)), rim = range(sides, i => add(add(a, u, r * cos((TAU * i) / sides)), v, r * sin((TAU * i) / sides)));
  return { vertices: [...rim, tip], faces: [...range(sides, i => [i, (i + 1) % sides, sides]), range(sides, i => sides - 1 - i)], ...style };
}
export const arrow = (a, b, r, style) => { const h = mix(a, b, 1 - min(0.5, (5 * r) / len(sub(b, a)))); return [rod(a, h, r, style, 12), cone(h, b, 2.4 * r, style)]; };
// where a line of sight first meets a ball; null when it misses
export function hitBall(ray, c, r, far) {
  const m = sub(ray.o, c), b = dot(m, ray.d), q = b * b - dot(m, m) + r * r;
  return q < 0 ? null : add(ray.o, ray.d, -b + (far ? 1 : -1) * sqrt(q));
}
export function hitPlane(ray, c, n) {
  const k = dot(ray.d, n);
  return abs(k) < 1e-6 ? null : add(ray.o, ray.d, dot(sub(c, ray.o), n) / k);
}
export function awayFrom(ray, p) { const m = sub(p, ray.o); return len(sub(m, mul(ray.d, dot(m, ray.d)))); }

// a piece of panel: h('p', { class: 'big' }, 'text', otherNode)
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else if (v != null) e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(x => x != null));
  return e;
}
export const into = (el, ...kids) => el.append(...kids.filter(k => k != null));
export const button = (text, onclick, props = {}) => h('button', { type: 'button', class: 'b', onclick, ...props }, text);
export const buttons = (...b) => h('div', { class: 'btns' }, ...b);
// a longer explanation that opens on a click, and stays as the reader left it when the panel is filled again
const unfolded = new Set();
export const fold = (title, ...kids) => h('details', { open: unfolded.has(title), ontoggle: e => unfolded[e.target.open ? 'add' : 'delete'](title) }, h('summary', {}, title), ...kids);
// the same dice for the same seed, so that a link shows the same puzzle
export function dice(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* Solids given as lists of flat faces, each a list of corners in order. */
export function boxFaces(lo, hi) {
  const b = box(lo, hi);
  return b.faces.map(f => f.map(i => b.vertices[i]));
}
// the part of a flat face where dot(n, p) <= c
export function cutFace(f, n, c) {
  const out = [];
  f.forEach((p, i) => {
    const q = f[(i + 1) % f.length], a = dot(n, p) - c, b = dot(n, q) - c;
    if (a <= 1e-9) out.push(p);
    if ((a < -1e-9 && b > 1e-9) || (a > 1e-9 && b < -1e-9)) out.push(mix(p, q, a / (a - b)));
  });
  return out.length > 2 ? out : null;
}
// the same for a convex solid, closed again where it was cut; cap is the new face, if there is one
export function cutSolid(faces, n, c) {
  const kept = faces.map(f => cutFace(f, n, c)).filter(Boolean), rim = [];
  if (!kept.length) return { faces: [], cap: null };
  for (const f of kept) for (const p of f) if (abs(dot(n, p) - c) < 1e-7 && !rim.some(q => len(sub(p, q)) < 1e-7)) rim.push(p);
  if (rim.length < 3 || kept.some(f => f.every(p => abs(dot(n, p) - c) < 1e-7))) return { faces: kept, cap: null };
  const m = mul(rim.reduce((a, b) => add(a, b)), 1 / rim.length), [u, v] = frame(n);
  rim.sort((a, b) => atan2(dot(sub(a, m), v), dot(sub(a, m), u)) - atan2(dot(sub(b, m), v), dot(sub(b, m), u)));
  return { faces: kept, cap: rim };
}
export function soup(list, style = {}) {
  const vertices = [], faces = [];
  for (const f of list) faces.push(f.map(p => vertices.push(p) - 1));
  return { vertices, faces, ...style };
}
export const plain = (points, lines, mesh, radius, center = [0, 0, 0], more = {}) => ({ version: 1, guides: { axes: false, floor: false }, bounds: { center, radius }, points, lines, mesh, ...more });

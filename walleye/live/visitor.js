/* A solid from the fourth dimension passes through our space. We see one slice of it at a time. */
import { plain, h, range, fmt, sqrt, cos, sin, DEG, TAU, abs, max, min, round, dot, add, sub, mul, cross, unit, len, soup, atan2, button, buttons } from './kit.js';

const d4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const signs = v => { let out = [[]]; for (const x of v) out = out.flatMap(p => (x ? [[...p, x], [...p, -x]] : [[...p, 0]])); return out; };
const axes = range(4, i => range(4, j => (i === j ? 1 : 0)));
const V = {
  five: [[1, 1, 1, -1 / sqrt(5)], [1, -1, -1, -1 / sqrt(5)], [-1, 1, -1, -1 / sqrt(5)], [-1, -1, 1, -1 / sqrt(5)], [0, 0, 0, 4 / sqrt(5)]],
  eight: signs([1, 1, 1, 1]), sixteen: axes.flatMap(a => [a, a.map(x => -x)]),
  twentyfour: [0, 1, 2, 3].flatMap(i => range(3 - i, k => i + k + 1).flatMap(j => signs([0, 1, 2, 3].map(q => (q === i || q === j ? 1 : 0))))),
  six: (() => {
    const g = (1 + sqrt(5)) / 2, even = [], P = (a, n) => { if (!a.length) { let s = 0; n.forEach((x, i) => n.slice(i + 1).forEach(y => { if (y < x) s++; })); if (s % 2 === 0) even.push(n); } a.forEach((x, i) => P([...a.slice(0, i), ...a.slice(i + 1)], [...n, x])); };
    P([0, 1, 2, 3], []);
    return [...axes.flatMap(a => [a, a.map(x => -x)]), ...signs([0.5, 0.5, 0.5, 0.5]), ...signs([g / 2, 0.5, 1 / (2 * g), 0]).flatMap(v => even.map(e => e.map(i => v[i])))];
  })(),
};
const KINDS = [['five', 'the 5-cell', 'Five tetrahedra. The simplest there is.'], ['eight', 'the tesseract', 'Eight cubes. The cube of four dimensions.'], ['sixteen', 'the 16-cell', 'Sixteen tetrahedra, like an octahedron one dimension up.'], ['twentyfour', 'the 24-cell', 'Twenty-four octahedra. It has no cousin in any other dimension.'], ['six', 'the 600-cell', 'Six hundred tetrahedra, twenty round every corner.']];
const COLORS = ['#d98a6a', '#7fb0b6', '#e2be6e', '#8f9fc4', '#a9c08a', '#c79bb5'];
// the flat-sided pieces that bound the solid, each as its corners and the pairs of corners joined by an edge
const made = {};
export function solid(key) {
  if (made[key]) return made[key];
  const r = sqrt(d4(V[key][0], V[key][0])), v = V[key].map(p => p.map(x => x / r)), n = v.length, near = (a, b) => d4(v[a], v[b]);
  let top = -2; for (let j = 1; j < n; j++) top = max(top, near(0, j));
  const joined = (a, b) => a !== b && near(a, b) > top - 1e-9;
  let cells = [];
  if (key === 'five' || key === 'sixteen' || key === 'six') { // four corners, each joined to the others
    const N = range(n, a => range(n, b => b).filter(b => b > a && joined(a, b)));
    for (let a = 0; a < n; a++) for (const b of N[a]) for (const c of N[b]) if (joined(a, c)) for (const d of N[c]) if (joined(a, d) && joined(b, d)) cells.push([a, b, c, d]);
  } else { // the corners farthest out in the direction of each cell
    const out = key === 'eight' ? axes.flatMap(a => [a, a.map(x => -x)]) : [...axes.flatMap(a => [a, a.map(x => -x)]), ...signs([0.5, 0.5, 0.5, 0.5])];
    cells = out.map(o => { const s = v.map(p => d4(p, o)), m = max(...s); return range(n, i => i).filter(i => s[i] > m - 1e-9); });
  }
  return (made[key] = { v, cells: cells.map(c => ({ c, e: c.flatMap((a, i) => c.slice(i + 1).filter(b => joined(a, b)).map(b => [a, b])) })) });
}
// turn a direction of the solid to be the one in which it moves through our space
export const HEADS = [['Corner first', 'corner'], ['Edge first', 'edge'], ['Cell first', 'cell'], ['Askew', 'askew']];
function heading(key, how) {
  const { v, cells } = solid(key), sum = l => l.reduce((a, i) => a.map((x, k) => x + v[i][k]), [0, 0, 0, 0]);
  const d = how === 'corner' ? v[0] : how === 'edge' ? sum(cells[0].e[0]) : how === 'cell' ? sum(cells[0].c) : [0.83, 0.41, 0.27, 0.12], l = sqrt(d4(d, d));
  return d.map(x => x / l);
}
function basis(w) { // three directions square to w and to each other
  const out = [w];
  for (const a of [...axes].sort((p, q) => abs(d4(p, w)) - abs(d4(q, w)))) { let p = a; for (const o of out) { const k = d4(p, o); p = p.map((x, i) => x - k * o[i]); } const l = sqrt(d4(p, p)); if (l > 1e-6 && out.length < 4) out.push(p.map(x => x / l)); }
  return out.slice(1);
}
export function slice(key, w, at) {
  const { v, cells } = solid(key), B = basis(w), faces = [];
  let s = v.map(p => d4(p, w) - at);
  if (s.some(x => abs(x) < 1e-6)) s = s.map(x => x + 2e-6); // just beside a corner, where every cut is a clean one
  cells.forEach(({ c, e }, i) => {
    if (c.every(a => s[a] > 0) || c.every(a => s[a] < 0)) return;
    const pts = [];
    for (const [a, b] of e) if (s[a] * s[b] < 0) { const t = s[a] / (s[a] - s[b]), p = v[a].map((x, k) => x + t * (v[b][k] - x)); pts.push(B.map(q => d4(q, p))); }
    if (pts.length < 3) return;
    const m = mul(pts.reduce((a, b) => add(a, b)), 1 / pts.length);
    let n = [0, 0, 0]; for (let j = 1; j < pts.length; j++) { const q = cross(sub(pts[j], pts[0]), sub(pts[(j % (pts.length - 1)) + 1], pts[0])); if (len(q) > len(n)) n = q; }
    if (len(n) < 1e-9) return;
    n = unit(n); if (dot(n, m) < 0) n = mul(n, -1);
    const u = unit(sub(pts[0], m)), q = cross(n, u);
    faces.push({ i, pts: pts.map(p => [atan2(dot(sub(p, m), q), dot(sub(p, m), u)), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]) });
  });
  return faces;
}
export default host => {
  const S = { k: 1, how: 'corner', t: 0.42 };
  const reach = () => { const w = heading(KINDS[S.k][0], S.how), s = solid(KINDS[S.k][0]).v.map(p => d4(p, w)); return [w, min(...s), max(...s)]; };
  const now = () => { const [w, a, b] = reach(), e = 1e-4 * 1.37; return slice(KINDS[S.k][0], w, a + e + (b - a - 2 * e) * S.t); };
  const me = {
    view: { yaw: 24, pitch: 18 },
    alt: 'A many-sided solid that changes as a slider moves.',
    knobs: [{ label: 'Passing', min: 0, max: 1, step: 0.004, play: true, seconds: 9, get: () => S.t, set: v => (S.t = v), text: v => fmt(100 * v) + '%' }],
    count: () => [S.k, KINDS.length],
    step(d) { S.k = max(0, min(KINDS.length - 1, S.k + d)); host.panel(); },
    line() { const n = now().length, k = KINDS[S.k][1]; return S.t < 0.004 || S.t > 0.996 ? `${k[0].toUpperCase() + k.slice(1)} just touches our space.` : `A slice of ${k}. This one has ${n} sides, one for each cell it cuts.`; },
    save: () => S,
    load: o => { S.k = max(0, min(KINDS.length - 1, o.k | 0)); if (HEADS.some(q => q[1] === o.how)) S.how = o.how; S.t = max(0, min(1, +o.t || 0)); },
    scene() {
      const f = now(), M = COLORS.map((c, k) => [c, f.filter(q => q.i % COLORS.length === k).map(q => q.pts)]).filter(q => q[1].length).map(([c, l]) => soup(l, { color: c, back: c }));
      return plain([], f.map(q => ({ pts: q.pts, closed: true, color: 'ink', width: S.k === 4 ? 1 : 1.8 })), M, 1.04);
    },
    panel(el) {
      el.append(h('h2', {}, KINDS[S.k][1][0].toUpperCase() + KINDS[S.k][1].slice(1)), h('p', {}, KINDS[S.k][2]),
        h('p', {}, 'Which way does it come?'),
        buttons(...HEADS.map(([t, k]) => button(t, () => { S.how = k; host.refresh(); host.panel(); }, { 'aria-pressed': String(S.how === k) }))),
        h('p', {}, 'A ball dropped through a sheet of paper would look, to someone living in the sheet, like a dot that grows to a circle and shrinks away. This is the same with one more dimension: we are the sheet.'),
        h('p', { class: 'muted' }, 'Each face you see is a cut through one of the solids that make up its outside, and keeps its color all the way. The arrows beside the caption change the visitor.'));
    },
  };
  return me;
};

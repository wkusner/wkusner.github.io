/* Planes through a crystal, and the three small numbers that name them (Miller indices). */
import { plain, h, range, fmt, abs, max, min, round, sqrt, dot, mul, add, boxFaces, cutSolid, sheet, button, buttons, clamp } from './kit.js';

// in the books x comes toward you, y runs to the right and z goes up
const put = ([x, y, z]) => [y, z, x];
const CELLS = { simple: [[0, 0, 0]], 'body-centered': [[0, 0, 0], [0.5, 0.5, 0.5]], 'face-centered': [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]] };
const EX = { simple: 'polonium', 'body-centered': 'iron', 'face-centered': 'copper, gold and aluminum' };
export const PLANES = [[1, 0, 0], [1, 1, 0], [1, 1, 1], [2, 0, 0], [2, 1, 0], [2, 1, 1], [1, -1, 0], [1, 2, 3]];
const norm = p => sqrt(dot(p, p));
export const name = p => '(' + p.map(v => (v < 0 ? v.toString().slice(1) + '\u0305' : v)).join(' ') + ')';
// how far apart (in cell edges) the layers of atoms parallel to the plane are, and how many atoms lie in one cell-edge square of a layer
export function layers(kind, p) {
  const v = [];
  for (const b of CELLS[kind]) for (let x = -3; x < 4; x++) for (let y = -3; y < 4; y++) for (let z = -3; z < 4; z++) v.push(round(2 * dot(p, add(b, [x, y, z]))));
  const s = min(...v.filter(q => q > 0)) / 2; // in steps of h x + k y + l z
  return { step: s, gap: s / norm(p), crowd: (CELLS[kind].length * s) / norm(p) };
}
export default host => {
  const S = { p: [1, 1, 1], kind: 'face-centered', n: 1, t: 1 };
  const span = () => { const lo = S.p.reduce((s, v) => s + min(0, v), 0), hi = S.p.reduce((s, v) => s + max(0, v), 0); return [lo * S.n, hi * S.n]; };
  const knob = { label: 'Slide', min: 0, max: 1, step: 0.005, play: true, seconds: 8, text: v => fmt(100 * v) + '%', get: () => { const [a, b] = span(); return (S.t - a) / (b - a); }, set: v => { const [a, b] = span(); let t = a + v * (b - a); const s = layers(S.kind, S.p).step, q = round(t / s) * s; if (abs(t - q) < 0.012 * (b - a)) t = q; S.t = t; } };
  const first = () => { const [a, b] = span(); S.t = a < 0 ? (b > 0 ? 0 : a) : min(1, b); if (S.t === 0) S.t = min(1, b); };
  const pick = p => { S.p = p; first(); host.play(false); host.refresh(); host.panel(); };
  const atoms = () => { const out = []; for (const b of CELLS[S.kind]) for (let x = 0; x <= S.n; x++) for (let y = 0; y <= S.n; y++) for (let z = 0; z <= S.n; z++) { const q = add(b, [x, y, z]); if (max(...q) <= S.n + 1e-9) out.push(q); } return out; };
  const me = {
    view: { yaw: 32, pitch: 22 },
    alt: 'A cube of atoms with a flat colored plane cut through it.',
    knobs: [knob],
    count: () => { const i = PLANES.findIndex(p => p.join() === S.p.join()); return [max(0, i), PLANES.length]; },
    step(d) { const i = PLANES.findIndex(p => p.join() === S.p.join()); pick(PLANES[clamp((i < 0 ? 0 : i) + (i < 0 ? 0 : d), 0, PLANES.length - 1)]); },
    line() {
      const p = S.p, on = atoms().filter(q => abs(dot(p, q) - S.t) < 1e-6).length;
      if (abs(S.t - 1) < 1e-6) {
        const c = p.map((v, i) => (v ? `${'xyz'[i]} at ${v < 0 ? '\u2212' : ''}${abs(v) === 1 ? '1' : '1/' + abs(v)}` : null)).filter(Boolean);
        return `${name(p)}: the plane cuts ${c.join(', ').replace(/, ([^,]*)$/, ' and $1')}${c.length < 3 ? ', and misses the rest' : ''}.`;
      }
      return on ? `${name(p)}: the plane goes through ${on} of the atoms drawn.` : `${name(p)}: between two layers. There are no atoms on the plane here.`;
    },
    save: () => ({ ...S, t: +S.t.toFixed(4) }),
    load: o => {
      if (Array.isArray(o.p) && o.p.length === 3 && o.p.some(v => +v)) S.p = o.p.map(v => clamp(v | 0, -4, 4));
      if (!S.p.some(Boolean)) S.p = [1, 1, 1];
      if (Object.hasOwn(CELLS, o.kind)) S.kind = o.kind;
      S.n = o.n === 2 ? 2 : 1;
      const [a, b] = span(); S.t = clamp(Number.isFinite(+o.t) ? +o.t : 1, a, b);
    },
    scene() {
      const { p, n, t } = S, L = [], M = [], P = [], N = norm(p), c = [n / 2, n / 2, n / 2], R = 0.98 * n;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) for (const f of [q => [q, i, j], q => [i, q, j], q => [i, j, q]]) L.push({ pts: [put(f(0)), put(f(n))], color: 'muted', width: 1.4 });
      // the axes, a little longer than the cell
      [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((e, i) => { L.push({ pts: [[0, 0, 0], put(mul(e, n + 0.3))], color: 'ink', width: 2.4 }); P.push({ at: put(mul(e, n + 0.36)), radius: 0.6, color: 'ink', label: 'xyz'[i] }); });
      const u = mul(p, 1 / N), cap = cutSolid(boxFaces([0, 0, 0], [n, n, n]), u, t / N).cap;
      let face = cap;
      if (!face) { // the plane lies along a side of the block
        const k = p.findIndex(Boolean);
        if (p.filter(Boolean).length === 1) { const v = clamp(t / p[k], 0, n), [a, b] = [0, 1, 2].filter(i => i !== k); face = [[0, 0], [n, 0], [n, n], [0, n]].map(([x, y]) => { const q = [0, 0, 0]; q[k] = v; q[a] = x; q[b] = y; return q; }); }
      }
      if (face) { M.push(sheet(face.map(put), { color: '#e6b566', back: '#e6b566', alpha: 0.6, flat: true })); L.push({ pts: face.map(put), closed: true, color: '#a8752a', width: 2 }); }
      for (const q of atoms()) { const on = abs(dot(p, q) - t) < 1e-6; P.push({ at: put(q), radius: (n === 1 ? 10 : 7) * (on ? 1.25 : 1), color: on ? 'up' : 'accent' }); }
      // where the plane named by the three numbers meets the axes
      if (abs(t - 1) < 1e-6) p.forEach((v, i) => { if (v > 0) { const q = [0, 0, 0]; q[i] = 1 / v; P.push({ at: put(q), radius: 4, color: 'ink' }); } });
      return plain(P, L, M, R, put(c));
    },
    panel(el) {
      const w = layers(S.kind, S.p), best = ['simple', 'body-centered', 'face-centered'].includes(S.kind) && PLANES.map(p => [layers(S.kind, p).crowd, p]).sort((a, b) => b[0] - a[0])[0];
      const nums = S.p.map((v, i) => h('input', { type: 'number', min: '-4', max: '4', step: '1', value: String(v), 'aria-label': 'Number for ' + 'xyz'[i], style: 'width:4.2em', onchange: () => { const p = nums.map(e => clamp(parseInt(e.value, 10) || 0, -4, 4)); if (p.some(Boolean)) pick(p); else host.panel(); } }));
      const kind = h('select', { 'aria-label': 'Kind of crystal', onchange: () => { S.kind = kind.value; host.refresh(); host.panel(); } }, ...Object.keys(CELLS).map(k => h('option', { value: k }, k[0].toUpperCase() + k.slice(1) + ' cubic')));
      kind.value = S.kind;
      el.append(h('h2', {}, 'The plane ', name(S.p)),
        h('div', { class: 'btns' }, ...nums),
        h('label', {}, 'Crystal', kind),
        buttons(button(S.n === 1 ? 'Show eight cells' : 'Show one cell', () => { S.n = 3 - S.n; first(); host.refresh(); host.panel(); }), button('Back to the plane itself', () => { host.play(false); first(); host.refresh(); })),
        h('p', {}, `Layers like this are ${fmt(w.gap, 3)} of a cell edge apart, with ${fmt(w.crowd, 2)} atoms on each square of one cell edge.` + (best && best[0] - w.crowd < 1e-9 ? ' No plane in the list is more crowded.' : ` The most crowded plane in the list is ${name(best[1])}, with ${fmt(best[0], 2)}.`)),
        h('h3', {}, 'Where the numbers come from'),
        h('p', {}, 'See where the plane cuts the three edges that start at one corner. Turn each length upside down: a cut at 1/2 gives a 2, and an edge that is never cut gives 0.'),
        h('p', {}, 'A line over a number means a minus: that edge is cut on the far side of the corner.'),
        h('p', { class: 'muted' }, `${S.kind[0].toUpperCase() + S.kind.slice(1)} cubic, as in ${EX[S.kind]}. The numbers are Miller indices, after William Hallowes Miller, 1839.`));
    },
  };
  return me;
};

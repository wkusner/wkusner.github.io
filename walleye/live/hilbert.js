/* A line that visits every room of a cube, one step at a time: the Hilbert curve in space. */
import { plain, range, round, h, min, floor } from './kit.js';

// John Skilling's way from a number along the curve to a place in the cube
function place(i, bits) {
  const X = [0, 0, 0];
  for (let b = 0; b < bits * 3; b++) X[2 - (b % 3)] |= ((i >> b) & 1) << floor(b / 3);
  let t = X[2] >> 1;
  for (let k = 2; k > 0; k--) X[k] ^= X[k - 1];
  X[0] ^= t;
  for (let q = 2; q !== 2 << (bits - 1); q <<= 1) {
    const p = q - 1;
    for (let k = 2; k >= 0; k--) {
      if (X[k] & q) X[0] ^= p;
      else { t = (X[0] ^ X[k]) & p; X[0] ^= t; X[k] ^= t; }
    }
  }
  return X;
}
export const walk = bits => { const n = 1 << bits; return range(n ** 3, i => place(i, bits).map(v => (2 * (v + 0.5)) / n - 1)); };
// corners taken in a small bend, so that a tube keeps its thickness
const bends = q => q.flatMap((p, i) => {
  if (!i || i === q.length - 1) return [p];
  const a = p.map((v, k) => (q[i - 1][k] - v) * 0.36), b = p.map((v, k) => (q[i + 1][k] - v) * 0.36);
  return range(6, k => { const t = k / 5; return p.map((v, j) => v + a[j] * (1 - t) ** 2 + b[j] * t * t); });
});
const COL = ['accent', '#5f9e6e', '#e0a53c', 'up', '#a9609a', 'low', 'accent', '#5f9e6e'];

export default host => {
  const S = { n: 2, t: 1 }, made = {};
  const pts = () => (made[S.n] ??= walk(S.n));
  const me = {
    view: { yaw: 28, pitch: 22 },
    baseline: 1.1,
    alt: 'A tube bent at right angles that fills a cube without crossing itself.',
    knobs: [{ label: 'Draw', min: 0, max: 1, step: 0.002, play: true, loop: 'once', seconds: 14, get: () => S.t, set: v => (S.t = v), text: v => round(100 * v) + '%' }],
    count: () => [S.n - 1, 4],
    step(d) { S.n = Math.max(1, min(4, S.n + d)); S.t = 1; },
    line() {
      const n = 1 << S.n;
      return `${n} by ${n} by ${n}: ${(n ** 3).toLocaleString('en')} rooms, each visited once, always by stepping next door.`;
    },
    save: () => S,
    load: o => { S.n = Math.max(1, min(4, o.n | 0)); S.t = +o.t || 1; },
    scene() {
      const p = pts(), N = p.length, end = S.t * (N - 1), k = floor(end), L = [], n = 1 << S.n;
      const tip = k < N - 1 ? p[k].map((v, i) => v + (p[k + 1][i] - v) * (end - k)) : p[N - 1];
      for (let c = 0; c < 8; c++) { // one color for each eighth of the cube
        const a = (c * N) / 8, b = min((c + 1) * (N / 8), N - 1);
        if (a > k) break;
        const q = p.slice(a, min(b, k) + 1);
        if (k < b) q.push(tip);
        if (q.length > 1) L.push(S.n < 4 ? { pts: bends(q), color: COL[c], tube: 0.42 / n, sides: S.n < 3 ? 10 : 6 } : { pts: q, color: COL[c], width: 3 });
      }
      const e = [-1, 1], edge = [];
      for (const a of e) for (const b of e) edge.push([[-1, a, b], [1, a, b]], [[a, -1, b], [a, 1, b]], [[a, b, -1], [a, b, 1]]);
      for (const g of edge) L.push({ pts: g, color: 'faint', width: 1 });
      return plain([{ at: p[0], radius: 0.5 + 9 / n, color: 'ink' }, { at: tip, radius: 0.5 + 9 / n, color: 'up' }], L, [], 1.6);
    },
    panel(el) {
      el.append(h('h2', {}, 'What to try'),
        h('p', {}, 'The arrows beside the caption halve the rooms and thread them again. Each eighth of the cube has its own color: the line finishes one before it starts the next.'),
        h('p', {}, 'Flat on a page the finest one is a tangle. With both eyes you can go inside and follow one strand.'),
        h('p', { class: 'muted' }, 'Places close on the line are close in the cube, so computers use it to store pictures, maps and scans.'));
    },
  };
  return me;
};

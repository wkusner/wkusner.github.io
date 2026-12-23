/* Two solids whose slices at every height have the same area. So they hold the same amount (Cavalieri). */
import { plain, h, range, fmt, TAU, PI, cos, sin, sqrt, abs, max, min } from './kit.js';

const K = 72, ring = r => range(K, i => [r * cos((TAU * i) / K), r * sin((TAU * i) / K)]);
const square = s => range(K, i => { // the same number of corners as a ring, so that a stack of slices can be joined
  const a = (TAU * i) / K + 1e-9, c = cos(a), q = sin(a), m = max(abs(c), abs(q)); return [(s * c) / m, (s * q) / m];
});
const moved = (p, x, z) => p.map(q => [q[0] + x, q[1] + z]);
const star = r => range(K, i => { const a = (TAU * i) / K, q = r * (1 + 0.28 * cos(5 * a)); return [q * cos(a), q * sin(a)]; });
const area2 = p => abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
// lo and hi are heights; at(y) gives the rim of the slice, and the rim of the hole in it if there is one
export const PAIRS = [
  { lo: 0, hi: 1, name: 'Half a ball, and a drum with a cone cut out of it', say: 'So half a ball holds a drum less a cone: two thirds of the drum.', a: y => [ring(sqrt(max(0, 1 - y * y)))], b: y => [ring(1), ring(y)] },
  { lo: -0.6, hi: 0.6, name: 'Two napkin rings, equally tall, one from a larger ball', say: 'What is left of a drilled ball depends only on the height of the hole.', a: y => [ring(sqrt(max(0, 1 - y * y))), ring(0.8)], b: y => [ring(sqrt(max(0, 0.4225 - y * y))), ring(0.25)] },
  { lo: -1, hi: 1, name: 'Two crossed round bars, and a block less two pyramids', say: 'So the part common to both bars is two thirds of the block round it.', a: y => [square(sqrt(max(0, 1 - y * y)))], b: y => [square(1), square(abs(y))] },
  { lo: -0.9, hi: 0.9, name: 'A straight stack, and the same stack pushed askew', say: 'Pushing a stack of cards askew changes its shape, not how much there is.', a: () => [star(0.62)], b: y => [moved(star(0.62), 0.32 * sin(3.2 * y), 0.32 * cos(2.6 * y) - 0.16)] },
];
export const at = (p, side, y) => { const [o, i] = p[side](y); return { o, i, area: area2(o) - (i ? area2(i) : 0) }; };
export const volume = (p, side, n = 2000) => { let s = 0; for (let k = 0; k < n; k++) s += at(p, side, p.lo + ((p.hi - p.lo) * (k + 0.5)) / n).area; return (s * (p.hi - p.lo)) / n; };

export default host => {
  const S = { n: 0, t: 0.55 };
  const me = {
    view: { yaw: 12, pitch: 26 },
    alt: 'Two solids side by side, cut through at the same height, with the cut faces colored.',
    knobs: [{ label: 'Height', min: 0, max: 1, step: 0.005, play: true, seconds: 7, get: () => S.t, set: v => (S.t = v), text: v => fmt(100 * v) + '%' }],
    count: () => [S.n, PAIRS.length],
    step(d) { S.n = max(0, min(PAIRS.length - 1, S.n + d)); host.panel(); },
    line() {
      const p = PAIRS[S.n], y = p.lo + (p.hi - p.lo) * S.t, a = at(p, 'a', y).area, b = at(p, 'b', y).area;
      return S.t > 0.995 ? p.say : `Slice on the left: ${fmt(a, 2)}. Slice on the right: ${fmt(b, 2)}.`;
    },
    save: () => S,
    load: o => { S.n = max(0, min(PAIRS.length - 1, o.n | 0)); S.t = max(0, min(1, +o.t || 0)); },
    scene() {
      const p = PAIRS[S.n], L = [], M = [], y1 = p.lo + (p.hi - p.lo) * S.t, mid = (p.lo + p.hi) / 2, n = 40;
      ['a', 'b'].forEach((side, s) => {
        const x = s ? 1.18 : -1.18, put = (q, y) => q.map(c => [c[0] + x, y - mid, c[1]]);
        const levels = range(n + 1, k => p.lo + ((y1 - p.lo) * k) / n).map(y => ({ y, ...at(p, side, y) }));
        const wall = (key, style) => {
          const v = levels.flatMap(l => put(l[key], l.y)), f = [];
          for (let k = 0; k < n; k++) for (let i = 0; i < K; i++) { const j = (i + 1) % K; f.push([k * K + i, (k + 1) * K + i, (k + 1) * K + j, k * K + j]); }
          M.push({ vertices: v, faces: f, ...style });
        };
        if (S.t > 0) { wall('o', { color: 'surface', back: 'surface' }); if (levels[0].i) wall('i', { color: 'low', back: 'low' }); }
        const cap = (l, dy, color) => {
          const o = put(l.o, l.y + dy), f = [];
          if (l.i && area2(l.i) > 1e-6) { const q = put(l.i, l.y + dy); for (let i = 0; i < K; i++) f.push([i, (i + 1) % K, K + ((i + 1) % K), K + i]); M.push({ vertices: [...o, ...q], faces: f, color, back: color, flat: color === 'up' }); L.push({ pts: q, closed: true, color: 'ink', width: 1.6 }); }
          else { const c = o.reduce((a, b) => [a[0] + b[0] / K, b[1], a[2] + b[2] / K], [0, 0, 0]); for (let i = 0; i < K; i++) f.push([i, (i + 1) % K, K]); M.push({ vertices: [...o, c], faces: f, color, back: color, flat: color === 'up' }); }
          L.push({ pts: o, closed: true, color: 'ink', width: 1.6 });
        };
        cap(levels[0], 0, 'surface');
        cap(levels[n], 0.002, 'up');
        // what is still to come, in thin lines
        for (let k = 1; k <= 8; k++) { const y = p.lo + ((p.hi - p.lo) * k) / 8; if (y <= y1 + 0.02) continue; const q = at(p, side, y); L.push({ pts: put(q.o, y), closed: true, color: 'muted', width: 1 }); if (q.i) L.push({ pts: put(q.i, y), closed: true, color: 'low', width: 0.8 }); }
      });
      return plain([], L, M, 2.15);
    },
    panel(el) {
      const p = PAIRS[S.n], a = volume(p, 'a'), b = volume(p, 'b');
      el.append(h('h2', {}, p.name), h('p', { class: 'big' }, `${fmt(a, 2)} and ${fmt(b, 2)}`), h('p', {}, 'That is how much each one holds, added up slice by slice. ' + p.say),
        h('p', {}, 'If two solids have slices of the same area at every height, they have the same volume. The slices need not have the same shape.'),
        h('p', { class: 'muted' }, 'The rule carries the name of Bonaventura Cavalieri, who published it in 1635. The arrows beside the caption change the pair.'));
    },
  };
  return me;
};

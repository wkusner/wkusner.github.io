/* Knotted or not? A closed loop, bent out of shape without ever passing through itself. Then it is bent back, in one smooth movement. */
import { TAU, PI, plain, range, dice, sin, cos, h, round, sub, len, mul, add, dot } from './kit.js';

const torus = (p, q) => t => { const a = 2 + cos(q * t); return [a * cos(p * t), sin(q * t), a * sin(p * t)].map(v => v / 2.7); };
const KINDS = [
  { name: 'It was only a round loop', knot: false, f: t => [cos(t), 0, sin(t)] },
  { name: 'It is a trefoil, the simplest knot', knot: true, f: torus(2, 3) },
  { name: 'It is a figure-eight knot', knot: true, f: t => [(2 + cos(2 * t)) * cos(3 * t), sin(4 * t), (2 + cos(2 * t)) * sin(3 * t)].map(v => v / 2.8) },
  { name: 'It is a five-fold knot', knot: true, f: torus(2, 5) },
];
// each bend moves whole flat layers of space, so nothing can ever cross: slides, and turns about an axis
const bend = (b, k) => p => {
  const s = b.size * k, q = p.slice(), [i, j, l] = b.ax, w = b.rate * p[i] + b.at;
  if (b.turn) { const a = 1.6 * s * sin(w), c = cos(a), e = sin(a); q[j] = c * p[j] - e * p[l]; q[l] = e * p[j] + c * p[l]; }
  else q[j] = p[j] + 0.55 * s * sin(w);
  return q;
};
const AX = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [1, 0, 2], [2, 1, 0]];
const M = 260;
const shape = (kind, bends, k) => {
  // the bends open one after another from the last, so that the way back is easy to follow
  const f = bends.map((b, i) => bend(b, Math.min(1, Math.max(0, k * bends.length * 0.62 - i * 0.62 + 0.38 * k))));
  const pts = range(M, i => f.reduce((p, g) => g(p), kind.f((TAU * i) / M)));
  const mid = mul(pts.reduce((a, b) => add(a, b)), 1 / M), r = Math.max(...pts.map(p => len(sub(p, mid))));
  return pts.map(p => mul(sub(p, mid), 1 / r));
};
const room = pts => { // how near two different parts come to each other
  let d = 9;
  for (let i = 0; i < M; i += 2) for (let j = i + 2; j < M; j += 2) {
    const g = Math.min(j - i, M - j + i);
    if (g < 14) continue;
    d = Math.min(d, len(sub(pts[i], pts[j])));
  }
  return d;
};
const crossings = pts => { // seen from the front
  let n = 0;
  for (let i = 0; i < M; i += 1) for (let j = i + 2; j < M; j += 1) {
    if (i === 0 && j === M - 1) continue;
    const a = pts[i], b = pts[(i + 1) % M], c = pts[j], d = pts[(j + 1) % M], o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0;
    if (o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)) n++;
  }
  return n;
};
export function puzzle(seed) {
  const r = dice(seed * 7919 + 13), kind = r() < 0.5 ? KINDS[0] : KINDS[1 + Math.floor(3 * r())];
  let best = null;
  for (let go = 0; go < 240; go++) {
    const bends = range(kind.knot ? 3 : 7, k => ({ ax: AX[(k + Math.floor(6 * r())) % 6], turn: r() < 0.75, size: (kind.knot ? 0.8 : 1) + 0.6 * r(), rate: 2.6 + 1.6 * r(), at: TAU * r() }));
    const pts = shape(kind, bends, 1), n = crossings(pts), d = n < 6 || n > 15 ? 0 : Math.min(...[1, 0.8, 0.6, 0.4, 0.2, 0].map(k => room(shape(kind, bends, k)))); // all the way back
    const v = Math.min(d, 0.1) * 10 - Math.abs(n - 10) * 0.06;
    if (!best || v > best.v) best = { v, d, n, kind, bends };
    if (d > 0.085 && n >= 7 && n <= 13) break;
  }
  return best;
}
export default host => {
  const S = { n: 1 + Math.floor(9999 * Math.random()), t: 0, said: null };
  let made = null, right = 0, total = 0;
  const now = () => (made?.n === S.n ? made : (made = { n: S.n, ...puzzle(S.n) }));
  const me = {
    view: { yaw: 20, pitch: 18 },
    baseline: 1.1,
    alt: 'A tangled closed loop of rope.',
    knobs: [{ label: 'Untangle', min: 0, max: 1, step: 0.005, play: true, loop: 'once', seconds: 9, get: () => S.t, set: v => (S.t = v), text: v => round(100 * v) + '%' }],
    line() {
      const p = now();
      if (S.said === null) return 'Is this rope knotted, or would it shake out into a ring?';
      return `${S.said === p.kind.knot ? 'Right.' : 'No.'} ${p.kind.name}.`;
    },
    buttons: () => (S.said === null ? ['Just a ring', 'Knotted'] : [null, 'Next']),
    step(d) {
      if (S.said === null) { S.said = d > 0; total++; if (S.said === now().kind.knot) right++; host.play(true); }
      else { host.play(false); S.n++; S.t = 0; S.said = null; }
      host.panel();
    },
    save: () => ({ n: S.n }),
    load: o => { S.n = Math.max(1, o.n | 0); },
    scene() {
      const p = now(), pts = shape(p.kind, p.bends, 1 - S.t), c = S.said === null ? 'accent' : p.kind.knot ? 'up' : 'accent';
      return plain([], [{ pts, closed: true, tube: Math.max(0.02, Math.min(0.045, p.d * 0.42)), sides: 12, color: c }], [], 1.06);
    },
    panel(el) {
      el.append(h('h2', {}, `${right} right out of ${total}`),
        h('p', {}, 'Follow the rope with your eyes. Look for a loose end of the tangle that can be lifted over the rest.'),
        h('p', {}, 'After you answer, the rope is bent back into its plain shape. It never passes through itself, so what you see at the end was there all along.'),
        h('p', { class: 'muted' }, 'Telling whether a loop is knotted is hard for computers too. No quick method that always works is known.'));
    },
  };
  return me;
};

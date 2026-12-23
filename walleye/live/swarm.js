/* Two hundred starts that you cannot tell apart, on the Lorenz attractor. After a while they are everywhere. */
import { plain, h, range, fmt, dice, hypot, min, max, round, log } from './kit.js';

const N = 200, DT = 0.005, EVERY = 8, END = 36; // one picture every 0.04
const f = (x, y, z) => [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z];
function rk(p, d) {
  const [x, y, z] = p, a = f(x, y, z), b = f(x + (d / 2) * a[0], y + (d / 2) * a[1], z + (d / 2) * a[2]), c = f(x + (d / 2) * b[0], y + (d / 2) * b[1], z + (d / 2) * b[2]), e = f(x + d * c[0], y + d * c[1], z + d * c[2]);
  return [x + (d / 6) * (a[0] + 2 * b[0] + 2 * c[0] + e[0]), y + (d / 6) * (a[1] + 2 * b[1] + 2 * c[1] + e[1]), z + (d / 6) * (a[2] + 2 * b[2] + 2 * c[2] + e[2])];
}
let START = [1, 1, 20];
for (let i = 0; i < 4000; i++) START = rk(START, DT);
const PATH = (() => { let p = START; const out = [p]; for (let i = 0; i < 9000; i++) { p = rk(p, DT); if (i % 4 === 0) out.push(p); } return out; })();
export const FIRST = [1, 0.1, 0.01, 0.001, 0.0001, 0.00001]; // how far apart the first and last of them start
const made = {};
export function swarm(k) {
  if (made[k]) return made[k];
  const r = dice(11), steps = round(END / DT / EVERY), out = new Float32Array(3 * N * (steps + 1)), wide = [];
  const ps = range(N, () => { let v; do v = [r() - 0.5, r() - 0.5, r() - 0.5]; while (hypot(...v) > 0.5); return START.map((s, i) => s + FIRST[k] * v[i]); });
  for (let s = 0; s <= steps; s++) {
    const m = [0, 0, 0];
    ps.forEach((p, i) => { for (let j = 0; j < 3; j++) { out[3 * (s * N + i) + j] = p[j]; m[j] += p[j] / N; } });
    wide.push(2 * Math.sqrt(ps.reduce((a, p) => a + (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2, 0) / N)); // twice the typical distance from their middle
    if (s < steps) for (let i = 0; i < N; i++) for (let q = 0; q < EVERY; q++) ps[i] = rk(ps[i], DT);
  }
  return (made[k] = { out, wide, steps, lost: (wide.findIndex(w => w > 10) * EVERY * DT) }); // the attractor is about 40 across; 10 means the guess is worth nothing
}
const turn = p => [(p[0] - 0) / 25, (p[2] - 25) / 25, -p[1] / 25];
const small = x => (x >= 1 ? '1' : x.toFixed(round(-log(x) / log(10))));
export default host => {
  const S = { k: 3, t: 0 };
  const knob = { label: 'Time', min: 0, max: END, step: 0.04, play: true, loop: 'once', seconds: 24, get: () => S.t, set: v => (S.t = v), text: v => fmt(v, 1) };
  const me = {
    view: { yaw: 28, pitch: 12 },
    baseline: 1.1,
    alt: 'A thin butterfly-shaped curve with a swarm of dots on it.',
    knobs: [knob],
    count: () => [S.k, FIRST.length],
    step(d) { S.k = max(0, min(FIRST.length - 1, S.k + d)); S.t = 0; host.panel(); },
    line() {
      const w = swarm(S.k), v = w.wide[round(S.t / DT / EVERY)];
      if (S.t < 0.01) return `${N} dots, all within ${small(FIRST[S.k])} of each other. Press play.`;
      return S.t >= w.lost ? `They are all over the place. Where one is says nothing about the next.` : v > 1 ? 'Now you can see them draw apart.' : 'Still together, as far as anyone can see.';
    },
    save: () => S,
    load: o => { S.k = max(0, min(FIRST.length - 1, o.k | 0)); S.t = max(0, min(END, +o.t || 0)); },
    scene() {
      const w = swarm(S.k), s = min(w.steps, round(S.t / DT / EVERY)), P = [];
      for (let i = 0; i < N; i++) { const a = 3 * (s * N + i), q = [w.out[a], w.out[a + 1], w.out[a + 2]]; P.push({ at: turn(q), radius: 2.7, color: i % 2 ? 'up' : 'low' }); }
      return plain(P, [{ pts: PATH.map(turn), color: 'muted', width: 0.8, alpha: 0.55 }], [], 1.12);
    },
    panel(el) {
      const row = FIRST.map((d, k) => [d, swarm(k).lost]);
      el.append(h('h2', {}, 'How long can you foretell?'),
        h('p', {}, 'Every dot obeys the same three simple rules, with no chance in them. The arrows beside the caption start them closer together, ten times closer each time.'),
        h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Apart at the start'), h('th', {}, 'Lost after'))), h('tbody', {}, ...row.map(([d, t], k) => h('tr', k === S.k ? { class: 'on' } : {}, h('td', {}, small(d)), h('td', {}, fmt(t, 1)))))),
        h('p', {}, 'Knowing the start ten times better does not let you see ten times farther ahead. Here each step buys about three more ticks, sometimes hardly any.'),
        h('p', { class: 'muted' }, 'Edward Lorenz met this in 1961 in a small model of the weather, when he typed a number back in with fewer decimals. The model here is his of 1963. \u201cLost\u201d means spread over about a quarter of the butterfly.'));
    },
  };
  return me;
};

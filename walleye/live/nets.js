/* Six squares joined edge to edge: does the piece fold up into a cube? All 35 of them, worked out here, not listed. */
import { DEG, add, mul, len, sub, plain, sin, cos, round, h, into, dice, range } from './kit.js';

const key = c => c.map(p => p.join()).sort().join(';');
const norm = c => { const x = Math.min(...c.map(p => p[0])), y = Math.min(...c.map(p => p[1])); return c.map(p => [p[0] - x, p[1] - y]); };
const turned = c => range(8, k => norm(c.map(([x, y]) => { if (k > 3) x = -x; for (let i = 0; i < k % 4; i++) [x, y] = [-y, x]; return [x, y]; })));
const same = c => turned(c).map(key).sort()[0];
const STEP = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function pieces() {
  let all = new Map([['0,0', [[0, 0]]]]);
  for (let n = 1; n < 6; n++) {
    const next = new Map();
    for (const c of all.values()) for (const [x, y] of c) for (const [a, b] of STEP) {
      const q = [x + a, y + b];
      if (!c.some(p => p[0] === q[0] && p[1] === q[1])) { const d = [...c, q], k = same(d); if (!next.has(k)) next.set(k, norm(d)); }
    }
    all = next;
  }
  return [...all.values()];
}
// each square is hinged to one that is already placed
function fold(cells, t) {
  const root = cells.map(c => [c, cells.filter(d => Math.abs(c[0] - d[0]) + Math.abs(c[1] - d[1]) === 1).length]).sort((a, b) => b[1] - a[1])[0][0];
  const place = new Map([[root.join(), { c: [0, 0, 0], x: [1, 0, 0], y: [0, 0, 1], n: [0, 1, 0] }]]), todo = [root], a = t * 90 * DEG;
  while (todo.length) {
    const p = todo.shift(), f = place.get(p.join());
    for (const [i, j] of STEP) {
      const q = [p[0] + i, p[1] + j].join();
      if (place.has(q) || !cells.some(c => c.join() === q)) continue;
      const d = i ? mul(f.x, i) : mul(f.y, j), e = add(mul(d, cos(a)), f.n, sin(a)), n = add(mul(f.n, cos(a)), d, -sin(a));
      place.set(q, { c: add(add(f.c, d, 0.5), e, 0.5), x: i ? mul(e, i) : f.x, y: j ? mul(e, j) : f.y, n });
      todo.push(q.split(',').map(Number));
    }
  }
  return [...place.values()];
}
const clash = c => { const f = fold(c, 1); return f.reduce((n, a, i) => n + (f.slice(0, i).some(b => len(sub(a.c, b.c)) < 0.1) ? 1 : 0), 0); };
const COL = ['accent', 'up', '#e0a53c', 'low', '#5f9e6e', '#a9609a'];

export default host => {
  const rnd = dice(7), all = pieces().map(c => [rnd(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]); // mixed, but the same for everyone
  const S = { n: 0, t: 0 };
  let good = 0, seen = new Set(), guess = null;
  const tell = yes => { guess = yes; host.panel(); host.play(true); };
  const me = {
    view: { yaw: 24, pitch: 40 },
    alt: 'Six joined squares, partly folded.',
    knobs: [{ label: 'Fold', min: 0, max: 1, step: 0.01, play: true, seconds: 3, loop: 'once', get: () => S.t, set: v => { S.t = v; if (v >= 0.995) me.judge(); }, text: v => round(100 * v) + '%' }],
    buttons: () => (S.t >= 0.995 ? [S.n ? 'Back' : null, S.n < all.length - 1 ? 'Next' : null] : guess === null ? ['No', 'Yes'] : [null, null]),
    step(d) {
      if (S.t < 0.995) return tell(d > 0);
      S.n = Math.max(0, Math.min(all.length - 1, S.n + d)); S.t = 0; guess = null; host.play(false); host.panel();
    },
    judge() {
      if (seen.has(S.n) || guess === null) return void host.panel();
      seen.add(S.n);
      if (guess === !clash(all[S.n])) good++;
      host.panel();
    },
    line() {
      const k = `Piece ${S.n + 1} of ${all.length}. `;
      if (S.t < 0.995) return k + 'Does it fold into a cube?';
      const c = clash(all[S.n]);
      return k + (c ? `No. ${c === 1 ? 'Two squares land' : 'Several squares land'} on the same side, so a side stays open.` : 'Yes. Every side is covered once.');
    },
    save: () => S,
    load: o => { S.n = Math.min(all.length - 1, Math.max(0, o.n | 0)); S.t = +o.t || 0; },
    scene() {
      const f = fold(all[S.n], S.t), w = 0.47;
      const M = f.map((q, i) => ({ vertices: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(add(q.c, q.x, a * w), q.y, b * w)), faces: [[0, 1, 2, 3]], color: COL[i], back: COL[i], wire: true, edgeColor: 'ink' }));
      const flat = fold(all[S.n], 0), m = mul(flat.reduce((s, q) => add(s, q.c), [0, 0, 0]), 1 / 6), k = 1 - S.t;
      return plain([], [], M, 2.6, add(mul(m, k), [0, 0.5, 0], S.t));
    },
    panel(el) {
      const known = S.t >= 0.995;
      into(el, h('h2', {}, 'Will it close?'),
        guess === null ? null : h('p', {}, `You said ${guess ? 'yes' : 'no'}.${known ? (guess === !clash(all[S.n]) ? ' Right.' : ' Not this time.') : ''}`),
        h('p', { class: 'big' }, `${good} right out of ${seen.size}`),
        h('p', {}, 'Six squares can be joined edge to edge in 35 ways, not counting turns and flips. Only 11 of them fold into a cube.'),
        h('p', { class: 'muted' }, 'Four squares around one corner never work. Neither do five in a row.'));
    },
  };
  return me;
};
export const check = () => { const a = pieces(); return [a.length, a.filter(c => !clash(c)).length]; };

/* Five rings, and just two of them are linked. */
import { plain, h, range, dice, add, sub, mul, dot, unit, len, sqrt, cos, sin, acos, TAU, frame, awayFrom, circle } from './kit.js';

const K = 60;
const rim = r => { const [u, v] = frame(r.n); return range(K, i => add(add(r.c, u, r.r * cos((TAU * i) / K)), v, r.r * sin((TAU * i) / K))); };
// where a ring goes through the flat disc of another: linked when that happens once
export function linked(a, b) {
  const [u, v] = frame(b.n), A = b.r * dot(u, a.n), B = b.r * dot(v, a.n), C = dot(sub(a.c, b.c), a.n), q = sqrt(A * A + B * B);
  if (Math.abs(C) >= q) return false;
  const m = Math.atan2(B, A), w = acos(C / q);
  return [m + w, m - w].filter(t => len(sub(add(add(b.c, u, b.r * cos(t)), v, b.r * sin(t)), a.c)) < a.r).length === 1;
}
const apart = (p, q) => { let d = 9; for (const a of p) for (const b of q) d = Math.min(d, len(sub(a, b))); return d; };
export function puzzle(seed) {
  const r = dice(seed * 6007 + 5), dir = () => { let v; do v = [2 * r() - 1, 2 * r() - 1, 2 * r() - 1]; while (len(v) > 1 || len(v) < 0.2); return unit(v); };
  let best = null;
  for (let go = 0; go < 6000; go++) {
    const R = range(5, () => ({ c: mul(dir(), 0.44 * Math.cbrt(r())), n: dir(), r: 0.44 + 0.2 * r() })), on = [];
    for (let i = 0; i < 5 && on.length < 2; i++) for (let j = 0; j < i; j++) if (linked(R[i], R[j])) on.push([j, i]);
    if (on.length !== 1) continue;
    const rims = R.map(rim);
    let d = 9;
    for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) d = Math.min(d, apart(rims[i], rims[j]));
    if (!best || d > best.d) best = { d, rings: R, pair: on[0] };
    if (d > 0.1) break;
  }
  return best;
}
export default host => {
  const S = { n: 1 + Math.floor(9999 * Math.random()) };
  let made = null, pick = [], done = false, right = 0, total = 0, aim = -1;
  const now = () => (made?.n === S.n ? made : (made = { n: S.n, ...puzzle(S.n) }));
  const near = ray => { let best = 0.075, k = -1; now().rings.forEach((g, i) => { for (const p of rim(g)) { const d = awayFrom(ray, p) + 0.004 * dot(sub(p, ray.o), ray.d); if (d < best) { best = d; k = i; } } }); return k; };
  const me = {
    view: { yaw: 20, pitch: 18 },
    baseline: 1.15,
    alt: 'Five rings that seem to go through one another.',
    line() {
      if (done) return pick.slice().sort().join() === now().pair.join() ? 'Right. Those two cannot be pulled apart.' : 'No. The linked pair is the one in red.';
      return pick.length ? 'And which one is it linked to?' : 'Just two of these five rings are linked. Tap them both.';
    },
    buttons: () => (done ? [null, 'Next'] : [null, 'Show me']),
    step() { if (done) { S.n++; pick = []; done = false; } else { pick = []; done = true; total++; } host.panel(); },
    hover(ray) { const i = done ? -1 : near(ray); if (i === aim) return false; aim = i; return true; },
    press(ray) {
      if (done) return false;
      const i = near(ray);
      if (i < 0) return false;
      pick = pick.includes(i) ? pick.filter(k => k !== i) : [...pick, i];
      aim = -1;
      if (pick.length === 2) { done = true; total++; if (pick.slice().sort().join() === now().pair.join()) right++; host.panel(); }
      return true;
    },
    save: () => ({ n: S.n }),
    load: o => { S.n = Math.max(1, o.n | 0); pick = []; done = false; },
    scene() {
      const p = now(), t = Math.max(0.02, Math.min(0.04, p.d * 0.36));
      return plain([], p.rings.map((g, i) => {
        const hot = done ? p.pair.includes(i) : pick.includes(i);
        return done && !hot ? { pts: rim(g), closed: true, color: 'muted', width: 2 } : { pts: rim(g), closed: true, tube: hot || aim === i ? t * 1.15 : t, sides: 10, color: hot ? 'up' : aim === i ? 'low' : 'accent' };
      }), [], 1.06);
    },
    panel(el) {
      el.append(h('h2', {}, `${right} right out of ${total}`),
        h('p', {}, 'Two rings are linked when one goes through the hole of the other. Crossing in the picture is not enough: it may only pass in front.'),
        h('p', {}, 'Take one ring at a time. Picture a sheet of paper stretched across it, and count how often another ring pokes through. Once means linked. Twice means it goes in and comes out again.'),
        h('p', { class: 'muted' }, 'You may turn them. The hard way is to answer without turning.'));
    },
  };
  return me;
};

/* Twelve balls touch one of the same size, with room to spare. Push them about: is there ever room for a thirteenth? */
import { plain, h, fmt, sub, add, mul, dot, cross, unit, len, sqrt, max, cos, sin, acos, clamp, hitBall, awayFrom, circle, button, buttons } from './kit.js';

const G = (1 + sqrt(5)) / 2;
export const ICO = [[0, 1, G], [0, -1, G], [0, 1, -G], [0, -1, -G], [1, G, 0], [-1, G, 0], [1, -G, 0], [-1, -G, 0], [G, 0, 1], [-G, 0, 1], [G, 0, -1], [-G, 0, -1]].map(unit);
export const FCC = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]].map(unit);
const COLORS = ['accent', 'accent', '#d8a13a', '#d8a13a', 'low', 'low', 'accent', 'accent', '#d8a13a', '#d8a13a', 'low', 'low'];
const WIDE = 0.5; // two balls touch when the lines to them open 60 degrees, whose cosine is a half
export const tightest = q => { let m = -1; for (let i = 0; i < q.length; i++) for (let j = 0; j < i; j++) m = max(m, dot(q[i], q[j])); return m; };
// push overlapping balls apart along the surface until none overlap. The one that is held stays; with a pole, all keep clear of it by an angle whose cosine is edge
export function settle(q, held = -1, cosw = WIDE, turns = 600, pole = null, edge = 1) {
  q = q.slice();
  const wide = acos(cosw);
  for (let k = 0; k < turns; k++) {
    let bad = 0;
    if (pole) q.forEach((p, i) => { const c = dot(p, pole); if (c > edge + 1e-7) { bad = max(bad, c - edge); q[i] = add(mul(pole, edge), unit(sub(p, mul(pole, c))), sqrt(1 - edge * edge)); } });
    for (let i = 0; i < q.length; i++) for (let j = 0; j < i; j++) {
      const c = dot(q[i], q[j]);
      if (c <= cosw + 1e-7) continue;
      bad = max(bad, c - cosw);
      const miss = (wide - acos(clamp(c, -1, 1))) * 1.02, u = unit(sub(q[i], mul(q[j], c))), v = unit(sub(q[j], mul(q[i], c))), a = i === held ? 0 : j === held ? 1 : 0.5;
      q[i] = unit(add(q[i], u, miss * a));
      q[j] = unit(add(q[j], v, miss * (1 - a)));
    }
    if (bad < 1e-5) return q;
  }
  return null;
}
// the widest opening: the direction farthest from every ball, and the size of ball that would fit there against the middle one
export function hole(q) {
  let best = 2, at = null;
  const FRONT = [0.35, 0.3, 0.89]; // of several just as wide, the one in front
  for (let i = 0; i < q.length; i++) for (let j = 0; j < i; j++) for (let k = 0; k < j; k++) {
    const n = cross(sub(q[j], q[i]), sub(q[k], q[i]));
    if (len(n) < 1e-9) continue;
    for (const s of [1, -1]) { const d = mul(unit(n), s), c = dot(d, q[i]); if (c > best + 1e-7 || (c > best - 1e-7 && at && dot(d, FRONT) <= dot(at, FRONT))) continue; let ok = true; for (const p of q) if (dot(p, d) > c + 1e-9) { ok = false; break; } if (ok) { best = Math.min(best, c); at = d; } }
  }
  return { at, size: best <= 0 ? 9 : 1 / best - 1 };
}
export default host => {
  const S = { q: ICO };
  let held = -1, most = hole(ICO).size, stuck = false;
  const toward = (a, b, w) => { const c = clamp(dot(a, b), -1, 1), g = acos(c); return g <= w ? b : unit(add(mul(a, cos(w)), unit(sub(b, mul(a, c))), sin(w))); };
  const put = q => () => { S.q = q.slice(); held = -1; stuck = false; host.refresh(); host.panel(); };
  const R = 3.08, ball = r => (r / R / 2.47) * 300;
  // push all the balls away from the widest opening, as far as they will go from here
  function widen() {
    const { at, size } = hole(S.q);
    let q = S.q, w = acos(1 / (1 + size));
    for (let step = 0.03; step > 1e-4;) { const n = settle(q, -1, WIDE, 900, at, cos(w + step)); if (n) { q = n; w += step; } else step /= 2; }
    if (hole(q).size > size + 5e-4) S.q = q; else host.say('They will not give way any further from here.');
    most = max(most, hole(S.q).size);
    host.refresh(); host.panel();
  }
  const me = {
    view: { yaw: 20, pitch: 16 },
    baseline: 1.1,
    alt: 'Twelve balls around a red one, with a pale ball in the widest gap between them.',
    line() {
      const s = hole(S.q).size;
      if (stuck) return 'Jammed. The others have nowhere left to go.';
      return held >= 0 || S.q !== ICO ? `The widest opening takes a ball ${fmt(100 * s)}% as wide. Best so far: ${fmt(100 * max(most, s))}%.` : 'Drag a ball. The rest make way, and all keep touching the red one.';
    },
    buttons: () => ['Start again', 'Push it wider'],
    step(d) { if (d > 0) widen(); else { most = hole(ICO).size; put(ICO)(); } },
    grab(ray) {
      let best = 1e9;
      held = -1;
      S.q.forEach((p, i) => { const c = mul(p, 2); if (awayFrom(ray, c) < 1) { const x = hitBall(ray, c, 1); const t = dot(sub(x, ray.o), ray.d); if (t < best) { best = t; held = i; } } });
      const red = hitBall(ray, [0, 0, 0], 1);
      if (red && dot(sub(red, ray.o), ray.d) < best) held = -1;
      return held >= 0;
    },
    drag(ray) {
      let g = hitBall(ray, [0, 0, 0], 2.5);
      if (!g) g = sub(mul(ray.d, -dot(ray.o, ray.d)), mul(ray.o, -1));
      g = unit(g);
      stuck = false;
      for (let k = 0; k < 24 && dot(S.q[held], g) < 1 - 1e-8; k++) {
        const t = S.q.slice(); t[held] = toward(t[held], g, 0.03);
        let n = settle(t, held);
        if (!n) { // try a smaller step before giving up
          t[held] = toward(S.q[held], g, 0.006); n = settle(t, held);
          if (!n) { stuck = true; break; }
        }
        S.q = n;
      }
      most = max(most, hole(S.q).size);
    },
    drop() { held = -1; stuck = false; host.panel(); host.refresh(); },
    save: () => ({ q: S.q.map(p => p.map(v => +v.toFixed(4))) }),
    load: o => { if (o.q?.length === 12 && o.q.every(p => p?.length === 3 && p.every(v => Number.isFinite(+v)) && len(p.map(Number)) > 0.1)) { const n = settle(o.q.map(p => unit(p.map(Number)))); if (n) S.q = n; most = max(most, hole(S.q).size); } },
    scene() {
      const P = [{ at: [0, 0, 0], radius: ball(1), color: 'up' }], L = [], s = hole(S.q);
      S.q.forEach((p, i) => P.push({ at: mul(p, 2), radius: ball(1), color: COLORS[i] }));
      for (let i = 0; i < 12; i++) for (let j = 0; j < i; j++) if (dot(S.q[i], S.q[j]) > 0.5 - 2e-4) P.push({ at: add(S.q[i], S.q[j]), radius: ball(0.09), color: 'ink' }); // where two of them touch
      if (s.at) {
        const c = mul(s.at, 1 + s.size);
        P.push({ at: c, radius: ball(s.size), color: '#ffffff', hollow: true });
        for (const n of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) L.push({ pts: circle(c, n, s.size, 40), color: 'ink', width: 1.4 });
      }
      return plain(P, L, [], R);
    },
    panel(el) {
      const s = hole(S.q).size;
      el.append(h('h2', {}, 'Make room for one more'),
        h('p', { class: 'big' }, `Widest opening now: ${fmt(100 * s, 1)}%. Best: ${fmt(100 * max(most, s), 1)}%.`),
        h('p', {}, 'The pale ball is the largest that fits. At 100% it would be a thirteenth ball of the same size, touching the red one.'),
        buttons(button('Spread out evenly', put(ICO)), button('As in a pile of oranges', put(FCC))),
        h('p', {}, 'Isaac Newton and David Gregory talked about this in 1694. The twelve sit so loosely that it is hard to believe there is no room for another. The first full proof came in 1953, from Kurt Sch\u00fctte and Bartel van der Waerden.'),
        h('p', { class: 'muted' }, 'Small dark dots mark where two balls touch. \u201cPush it wider\u201d only pushes from where things stand, so a better start may end wider. A search by computer from many random starts found nothing wider than 48.5%.'));
    },
  };
  return me;
};

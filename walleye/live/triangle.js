/* A triangle on a ball. Its corners add up to more than 180 degrees, and the extra is its area. */
import { DEG, PI, TAU, add, mul, dot, cross, unit, clamp, acos, circle, soup, range, plain, sin, cos, fmt, h, button, buttons, hitBall, awayFrom, sub, len } from './kit.js';

const START = [[0.1, 0.92, 0.3], [-0.72, -0.25, 0.62], [0.66, -0.2, 0.7]].map(unit);
const between = (a, b, t) => { const w = acos(clamp(dot(a, b), -1, 1)); return w < 1e-6 ? a : add(mul(a, sin((1 - t) * w) / sin(w)), b, sin(t * w) / sin(w)); };
export const corners = p => p.map((a, i) => {
  const b = p[(i + 1) % 3], c = p[(i + 2) % 3], u = sub(b, mul(a, dot(a, b))), v = sub(c, mul(a, dot(a, c)));
  return acos(clamp(dot(unit(u), unit(v)), -1, 1)) / DEG;
});
export default host => {
  const S = { q: START, size: 1 };
  let held = -1;
  const mid = () => unit(add(add(S.q[0], S.q[1]), S.q[2]));
  const pts = () => { const m = mid(); return S.q.map(p => unit(between(m, p, S.size))); };
  const preset = (q, view) => () => { S.q = q.map(unit); S.size = 1; host.refresh(); if (view) host.ease({ ...view, zoom: 1 }); tell(); };
  let tell = () => {};
  const me = {
    view: { yaw: 14, pitch: 22 },
    alt: 'A ball with a three-sided patch on it whose corners can be dragged.',
    knobs: [{ label: 'Size', min: 0.04, max: 1, step: 0.01, play: true, seconds: 5, get: () => S.size, set: v => { S.size = v; tell(); }, text: v => fmt(100 * v) + '%' }],
    line() {
      const a = corners(pts()), s = a[0] + a[1] + a[2];
      return `The corners add up to ${fmt(s, s < 181 ? 1 : 0)}\u00b0. ${s < 181 ? 'Small enough, it is nearly flat: 180\u00b0.' : `On paper it is 180\u00b0. The extra ${fmt(s - 180)}\u00b0 is its area.`}`;
    },
    grab(ray) {
      const p = pts();
      let best = 0.17;
      held = -1;
      p.forEach((v, i) => { const d = awayFrom(ray, v); if (d < best && dot(sub(ray.o, v), v) > 0) { best = d; held = i; } });
      return held >= 0;
    },
    drag(ray) {
      let q = hitBall(ray, [0, 0, 0], 1);
      if (!q) { const m = sub(mul(ray.d, dot(mul(ray.o, -1), ray.d)), mul(ray.o, -1)); q = m; } // off the edge: the nearest place on the rim
      const p = pts();
      q = unit(q);
      if (p.some((v, i) => i !== held && (len(sub(v, q)) < 0.12 || len(add(v, q)) < 0.12))) return;
      p[held] = q;
      if (Math.abs(dot(p[0], cross(p[1], p[2]))) < 0.004) return;
      S.q = p; S.size = 1;
      tell();
    },
    save: () => ({ q: S.q.map(p => p.map(v => +v.toFixed(3))), z: S.size }),
    load: o => { if (o.q?.length === 3) S.q = o.q.map(p => unit(p.map(Number))); S.size = clamp(+o.z || 1, 0.04, 1); },
    scene() {
      const p = pts(), a = corners(p), L = [], M = [], n = 18, P = [];
      // the ball
      const ball = [];
      for (let i = 0; i < 24; i++) for (let j = 0; j < 48; j++) {
        const at = (x, y) => { const t = (PI * x) / 24, f = (TAU * y) / 48; return [sin(t) * cos(f), cos(t), sin(t) * sin(f)]; };
        ball.push(i === 0 ? [at(0, 0), at(1, j + 1), at(1, j)] : i === 23 ? [at(i, j), at(i, j + 1), at(24, 0)] : [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
      }
      M.push(soup(ball, { color: 'surface' }));
      for (const f of [0, 45, 90, 135]) L.push({ pts: circle([0, 0, 0], [sin(f * DEG), 0, cos(f * DEG)], 1.002, 72), color: 'faint', width: 0.8 });
      for (const y of [-0.5, 0, 0.5]) L.push({ pts: circle([0, y, 0], [0, 1, 0], 1.002 * Math.sqrt(1 - y * y), 72), color: 'faint', width: 0.8 });
      // the patch
      const at = (i, j) => mul(unit(j === 0 && i === 0 ? p[0] : between(between(p[0], p[1], i / n), between(p[0], p[2], i / n), i ? j / i : 0)), 1.006), patch = [];
      for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { patch.push([at(i, j), at(i + 1, j), at(i + 1, j + 1)]); if (j < i) patch.push([at(i, j), at(i + 1, j + 1), at(i, j + 1)]); }
      M.push(soup(patch, { color: '#e6b566', back: '#e6b566' }));
      p.forEach((v, i) => {
        L.push({ pts: range(41, k => mul(unit(between(v, p[(i + 1) % 3], k / 40)), 1.012)), color: 'accent', width: 4 });
        // the angle, drawn as a small arc
        const b = p[(i + 1) % 3], c = p[(i + 2) % 3], r = Math.min(0.26, 0.4 * len(sub(b, v)), 0.4 * len(sub(c, v)));
        const u = unit(sub(b, mul(v, dot(v, b)))), w0 = sub(c, mul(v, dot(v, c))), w = unit(sub(w0, mul(u, dot(w0, u))));
        L.push({ pts: range(25, k => { const t = (a[i] * DEG * k) / 24; return mul(unit(add(add(mul(v, cos(r)), u, sin(r) * cos(t)), w, sin(r) * sin(t))), 1.014); }), color: 'up', width: 2.4 });
        P.push({ at: mul(v, 1.01), radius: S.size < 0.25 ? 3 : 6, color: 'up', label: `${fmt(a[i])}\u00b0` });
      });
      return plain(P, L, M, 1.12);
    },
    panel(el) {
      const say = h('p', { class: 'big' }), part = h('p');
      tell = () => {
        const a = corners(pts()).map(x => Math.round(10 * x) / 10), s = a[0] + a[1] + a[2] - 180; // so that the sum shown is the sum of what is shown
        say.textContent = `${a.map(x => fmt(x, 1) + '\u00b0').join(' + ')} = ${fmt(s + 180, 1)}\u00b0`;
        part.textContent = `It covers ${fmt((100 * s) / 720, s < 7 ? 2 : 1)}% of the ball. That is the extra ${fmt(s, 1)}\u00b0 divided by 720\u00b0, whatever its shape.`;
      };
      tell();
      el.append(h('h2', {}, 'Drag a red corner'), say, part,
        buttons(
          button('Three square corners', preset([[0, 1, 0], [-0.7071, 0, 0.7071], [0.7071, 0, 0.7071]], { yaw: 0, pitch: 28 })),
          button('Half the ball, nearly', preset([[0, 0.1, -1], [-0.866, 0.1, 0.5], [0.866, 0.1, 0.5]], { yaw: 0, pitch: 60 })),
          button('Long and thin', preset([[0, 0.98, 0.2], [-0.12, -0.8, 0.6], [0.12, -0.8, 0.6]], { yaw: 0, pitch: 0 })),
        ),
        h('p', {}, 'The sides are the straightest lines there are on a ball: parts of the largest circles, as an airplane flies.'),
        h('p', { class: 'muted' }, 'Thomas Harriot found the rule in 1603; Albert Girard was first to print it, in 1629.'));
    },
  };
  return me;
};

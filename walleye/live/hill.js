/* Walk on a hillside: how steep is it in this direction? Slope, steepest way, contour and tangent plane in one picture. */
import { plain, h, range, fmt, DEG, TAU, cos, sin, exp, hypot, atan2, floor, max, min, clamp, add, mul, sub, dot, cross, unit, button, buttons, rod, cone, arrow, sheet } from './kit.js';

const W = 1.15;
const BUMPS = [[0.42, -0.25, 0.78, 0.2], [-0.52, 0.32, 0.5, 0.14], [0.35, 0.72, -0.22, 0.1], [-0.6, -0.65, 0.16, 0.18]];
export const up = (x, z) => BUMPS.reduce((s, [a, b, k, w]) => s + k * exp(-((x - a) ** 2 + (z - b) ** 2) / w), 0);
export const slope = (x, z) => BUMPS.reduce((s, [a, b, k, w]) => { const e = (-2 * k * exp(-((x - a) ** 2 + (z - b) ** 2) / w)) / w; return [s[0] + e * (x - a), s[1] + e * (z - b)]; }, [0, 0]);
const NAMES = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const way = a => NAMES[Math.round((((a % 360) + 360) % 360) / 45) % 8];
const dir = a => [sin(a * DEG), -cos(a * DEG)]; // north is away from you
// where the ground is level in every direction, found from a start nearby
const settle = (x, z) => { for (let i = 0; i < 60; i++) { const g = slope(x, z), e = 1e-4, a = slope(x + e, z), b = slope(x, z + e), A = (a[0] - g[0]) / e, B = (b[0] - g[0]) / e, C = (b[1] - g[1]) / e, D = A * C - B * B; if (Math.abs(D) < 1e-9) break; x -= (C * g[0] - B * g[1]) / D; z -= (A * g[1] - B * g[0]) / D; } return [x, z]; };
export const TOP = settle(0.42, -0.25), PASS = settle(0.0, 0.05);
const G = 56, H = range(G + 1, i => range(G + 1, j => up(-W + (2 * W * i) / G, -W + (2 * W * j) / G)));
function contour(v) { // short pieces, one or two in each square of the net
  const out = [], at = i => -W + (2 * W * i) / G;
  for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], c = [];
    q.forEach(([a, b], k) => { const [d, e] = q[(k + 1) % 4], f = H[a][b] - v, g = H[d][e] - v; if (f * g < 0) { const t = f / (f - g); c.push([at(a + (d - a) * t), v, at(b + (e - b) * t)]); } });
    for (let k = 0; k + 1 < c.length; k += 2) out.push([c[k], c[k + 1]]);
  }
  return out;
}
const joined = v => { // the pieces in one line with breaks
  const pts = [];
  for (const [a, b] of contour(v)) pts.push([a[0], v + 0.008, a[2]], [b[0], v + 0.008, b[2]], null);
  return pts;
};
const GROUND = { vertices: range((G + 1) ** 2, k => { const i = floor(k / (G + 1)), j = k % (G + 1); return [-W + (2 * W * i) / G, H[i][j], -W + (2 * W * j) / G]; }), faces: range(G * G, k => { const i = floor(k / G), j = k % G, a = i * (G + 1) + j; return [a, a + 1, a + G + 2, a + G + 1]; }), color: 'surface', back: 'surface' };
const RINGS = range(8, k => ({ pts: joined(0.08 + 0.09 * k), color: 'muted', width: 1 })).filter(l => l.pts.length);

export default host => {
  const S = { x: 0.3, z: 0.06, a: 45, plane: true };
  const steep = () => { const g = slope(S.x, S.z); return hypot(...g); }, rise = () => { const g = slope(S.x, S.z), d = dir(S.a); return g[0] * d[0] + g[1] * d[1]; };
  const best = () => { const g = slope(S.x, S.z); return (atan2(g[0], -g[1]) / DEG + 360) % 360; };
  const ground = ray => { // where the line of sight first goes under the ground
    let was = null;
    for (let t = 0; t < 14; t += 0.02) { const p = add(ray.o, ray.d, t); if (Math.abs(p[0]) <= W && Math.abs(p[2]) <= W && p[1] <= up(p[0], p[2])) return p; was = p; }
    return null;
  };
  const go = (x, z, a) => () => { S.x = x; S.z = z; if (a !== undefined) S.a = a; host.refresh(); };
  let held = false;
  const move = ray => { const p = ground(ray); if (p) { S.x = clamp(p[0], -1, 1); S.z = clamp(p[2], -1, 1); } };
  const me = {
    view: { yaw: 14, pitch: 40 },
    views: [{ name: 'As a map', yaw: 0, pitch: 85 }, { name: 'From the ground', yaw: 0, pitch: 8 }],
    alt: 'Hilly ground with a red dot on it, an arrow showing which way you walk and one that points straight uphill.',
    knobs: [{ label: 'Walk', min: 0, max: 360, step: 1, play: true, loop: 'wrap', seconds: 10, get: () => S.a, set: v => (S.a = v), text: v => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(v / 45) % 8] }],
    line() {
      const s = steep(), r = rise();
      if (s < 0.02) { const h1 = up(S.x, S.z), n = range(16, k => up(S.x + 0.06 * cos((TAU * k) / 16), S.z + 0.06 * sin((TAU * k) / 16)) - h1); return n.every(v => v < 0) ? 'The very top: level whichever way you turn, and then down.' : n.every(v => v > 0) ? 'The bottom of a hollow: level here, and up all round.' : 'A pass: level here, up two ways and down two ways.'; }
      if (Math.abs(r) < 0.03 * Math.max(1, s)) return `Going ${way(S.a)} here you stay level. You are on the blue line.`;
      return `Going ${way(S.a)}: ${r > 0 ? 'up' : 'down'} ${fmt(100 * Math.abs(r))} for each 100 forward. Steepest is ${way(best())}, ${fmt(100 * s)}.`;
    },
    grab(ray) { const p = [S.x, up(S.x, S.z), S.z], m = sub(p, ray.o); held = Math.sqrt(max(0, dot(m, m) - dot(m, ray.d) ** 2)) < 0.14; return held; },
    drag: move,
    press(ray) { const p = ground(ray); if (!p) return false; move(ray); host.refresh(); return true; },
    save: () => ({ x: +S.x.toFixed(4), z: +S.z.toFixed(4), a: S.a, plane: S.plane }),
    load: o => { S.x = clamp(+o.x || 0, -1, 1); S.z = clamp(+o.z || 0, -1, 1); S.a = clamp(+o.a || 0, 0, 360); S.plane = o.plane !== false; },
    scene() {
      const y = up(S.x, S.z), p = [S.x, y, S.z], g = slope(S.x, S.z), s = hypot(...g), n = unit([-g[0], 1, -g[1]]), L = [...RINGS], M = [GROUND], lift = q => add(q, n, 0.02);
      const along = d => unit([d[0], g[0] * d[0] + g[1] * d[1], d[1]]); // that direction, lying on the slope
      L.push({ pts: joined(y), color: 'low', width: 3.6 });
      if (S.plane) { const u = s > 0.02 ? along([g[0] / s, g[1] / s]) : [1, 0, 0], v = cross(n, u), r = 0.36, q = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => lift(add(add(p, u, a), v, b))); M.push(sheet(q, { color: '#e6b566', back: '#e6b566', alpha: 0.55 })); L.push({ pts: q, closed: true, color: '#a8752a', width: 1.4 }); }
      const w = add(lift(p), along(dir(S.a)), 0.46);
      M.push(...arrow(lift(p), w, 0.014, { color: 'ink' }));
      if (s > 0.02) M.push(...arrow(lift(p), add(lift(p), along([g[0] / s, g[1] / s]), 0.16 + 0.24 * min(1, s / 1.6)), 0.014, { color: 'up' }));
      const P = [{ at: lift(p), radius: 7, color: 'up' }];
      for (const [t, q] of [['N', [0, 0.02, -W - 0.12]], ['S', [0, 0.02, W + 0.12]], ['E', [W + 0.12, 0.02, 0]], ['W', [-W - 0.12, 0.02, 0]]]) P.push({ at: q, radius: 1, color: 'muted', label: t });
      return plain(P, L, M, 1.55, [0, 0.12, 0]);
    },
    panel(el) {
      const b = h('input', { type: 'checkbox', checked: S.plane, onchange: () => { S.plane = b.checked; host.refresh(); } });
      el.append(h('h2', {}, 'Click the ground to stand there'),
        h('p', {}, 'The black arrow is the way you walk. The red one points straight uphill, and is longer where the hill is steeper. The blue line joins all the places at your height.'),
        buttons(button('The top', go(...TOP)), button('The pass', go(...PASS)), button('A steep side', go(0.55, 0.02, 0))),
        h('label', { class: 'check' }, b, ' Show the flat sheet that just touches the ground'),
        h('h3', {}, 'Things to find'),
        h('ul', {}, h('li', {}, 'Turn until you stay level. Which way is uphill then? Always a quarter turn from there.'), h('li', {}, 'Go to the pass. Everything is level, yet it is not a top.'), h('li', {}, 'Halfway between uphill and level, how steep is it?')),
        h('p', { class: 'muted' }, 'In calculus the red arrow is the gradient, the black one a directional derivative and the sheet the tangent plane. The numbers come from the exact slope, not from the net that is drawn.'));
    },
  };
  return me;
};

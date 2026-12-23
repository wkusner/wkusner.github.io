/* How a stereonet works, in eight steps: rock, bowl, rays, lid, pencil, paper, and a try. Turn the knobs or drag the pencil at any time. */
import { DEG, TAU, add, mul, dot, circle, fan, sheet, rod, cone, arrow, range, unit, clamp, sin, cos, atan2, asin, hypot, PI, h, button, buttons, hitBall, abs, acos, round, max, min } from './kit.js';

// compass: x east, y up, z south
const along = (trend, plunge) => [sin(trend * DEG) * cos(plunge * DEG), -sin(plunge * DEG), -cos(trend * DEG) * cos(plunge * DEG)];
const ROCK = '#c9a45c';
const EYE = [0, 1, 0];
const flat = p => [p[0] / (1 - p[1]), 0, p[2] / (1 - p[1])]; // from the top of the ball, through p, to the lid
const three = a => String(((round(a) % 360) + 360) % 360).padStart(3, '0') + '\u00b0';
const WIND = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const wind = a => WIND[round((((a % 360) + 360) % 360) / 45) % 8];

const STEPS = [
  { say: 'A tilted layer of rock. Which way does it lie? Two numbers will say.', view: { yaw: 24, pitch: 22 } },
  { say: 'Strike: the compass direction of a level line on it. Dip: how steeply it falls away.', view: { yaw: 24, pitch: 34 } },
  { say: 'Set the layer in the middle of a bowl. It cuts the bowl along a curve.', view: { yaw: 24, pitch: 26 } },
  { say: 'Put your eye at the top of the ball. Look down at the curve, one ray to each point.', view: { yaw: 24, pitch: 12 } },
  { say: 'The rays cross the flat lid. Their crossings draw an arc on the lid.', view: { yaw: 24, pitch: 30 } },
  { say: 'Now a pencil, square to the layer. It pokes the bowl at one point: the pole.', view: { yaw: 24, pitch: 16 } },
  { say: 'From straight above you see only the lid. That is the stereonet.', view: { yaw: 0, pitch: 85 } },
  { say: '', view: { yaw: 0, pitch: 72 } },
];

export default host => {
  const S = { strike: 40, dip: 35, step: 0, goal: null, done: false };
  const dd = () => S.strike + 90;
  const curve = (st, dip, n = 60) => {
    const s = along(st, 0), d = along(st + 90, dip);
    return range(n + 1, i => add(mul(s, cos((PI * i) / n)), d, sin((PI * i) / n)));
  };
  const pole = (st = S.strike, dip = S.dip) => along(st - 90, 90 - dip); // downward end of the pencil
  const gap = () => acos(min(1, abs(dot(pole(), pole(S.goal.strike, S.goal.dip))))) / DEG;
  const task = () => {
    if (S.done) return `That is it: ${three(S.goal.strike)} and ${round(S.goal.dip)}\u00b0. Next step gives you another.`;
    return 'Your turn. Move strike and dip until your arc lies on the blue one.';
  };
  const newGoal = () => {
    S.done = false;
    do S.goal = { strike: 10 * Math.floor(36 * Math.random()), dip: 15 + 5 * Math.floor(13 * Math.random()) };
    while (gap() < 25);
  };

  function net(lines, faint) {
    // the ruled lid: planes striking north every 10 degrees, and the small circles
    for (let k = 10; k < 180; k += 10) {
      const a = k * DEG;
      lines.push({ pts: range(37, i => { const t = -PI / 2 + (PI * i) / 36; return flat([cos(t) * cos(a), -cos(t) * sin(a), -sin(t)]); }), color: faint, width: k === 90 ? 1 : 0.6, alpha: 0.75 });
      const c = cos(a), r = sin(a);
      lines.push({ pts: range(37, i => { const t = (PI * i) / 36; return flat([r * cos(t), -r * sin(t), -c]); }), color: faint, width: k === 90 ? 1 : 0.6, alpha: 0.75 });
    }
  }

  const me = {
    view: STEPS[0].view,
    views: [{ name: 'As on paper', yaw: 0, pitch: 85 }, { name: 'From the side', yaw: 24, pitch: 12 }],
    alt: 'A tilted layer inside a ball, with rays from the top of the ball drawing an arc on the flat lid of the lower half.',
    knobs: [
      { label: 'Strike', min: 0, max: 360, step: 1, get: () => S.strike, set: v => { S.strike = v % 360; me.check(); }, text: three },
      { label: 'Dip', min: 0, max: 90, step: 1, unit: '\u00b0', get: () => S.dip, set: v => { S.dip = v; me.check(); } },
    ],
    line: () => STEPS[S.step].say || task(),
    count: () => [S.step, STEPS.length + (S.done ? 1 : 0)],
    step(d) {
      if (d > 0 && S.step === STEPS.length - 1) { newGoal(); return host.panel(); }
      S.step = clamp(S.step + d, 0, STEPS.length - 1);
      if (S.step === STEPS.length - 1) newGoal();
      host.ease({ ...STEPS[S.step].view, zoom: 1 });
      host.panel();
    },
    check() {
      if (S.step === STEPS.length - 1 && !S.done && gap() < 3) { S.done = true; host.steps(); }
      me.drawPaper?.();
    },
    // the pencil can be taken by its point
    grab(ray) {
      if (S.step < 5) return false;
      const p = pole();
      return [false, true].some(far => { const q = hitBall(ray, [0, 0, 0], 1, far); return q && dot(q, p) > cos(14 * DEG); });
    },
    drag(ray) {
      const a = hitBall(ray, [0, 0, 0], 1, true), b = hitBall(ray, [0, 0, 0], 1, false), old = pole();
      if (!a) return;
      let q = dot(a, old) > dot(b, old) ? a : b;
      if (q[1] > 0) q = unit([q[0], -0.001, q[2]]);
      S.dip = round(90 - asin(-q[1]) / DEG);
      if (hypot(q[0], q[2]) > 0.02) S.strike = (round(atan2(q[0], -q[2]) / DEG) + 90 + 360) % 360;
      me.check();
    },
    save: () => ({ s: S.strike, d: S.dip, n: S.step }),
    load(o) {
      S.strike = clamp(+o.s || 0, 0, 360); S.dip = clamp(+o.d || 0, 0, 90); S.step = clamp(o.n | 0, 0, STEPS.length - 1);
      if (S.step === STEPS.length - 1) newGoal();
    },
    scene() {
      const n = S.step, L = [], M = [], P = [], st = along(S.strike, 0), dn = along(dd(), S.dip), up = mul(pole(), -1);
      const lid = n >= 4, bowl = n >= 2;
      // the horizon with its letters
      L.push({ pts: circle([0, 0, 0], [0, 1, 0], 1, 96), color: 'ink', width: 1.4 });
      [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([t, a]) => {
        const v = along(a, 0);
        L.push({ pts: [v, mul(v, 1.06)], color: 'ink', width: 2 });
        P.push({ at: mul(v, 1.14), radius: 0.01, color: t === 'N' ? 'up' : 'ink', label: t });
      });
      if (bowl) {
        // the bowl: the lower half of the ball
        const V = [], F = [], a = 40, b = 10;
        for (let i = 0; i <= b; i++) for (let j = 0; j < a; j++) { const t = (PI / 2) * (i / b), f = (TAU * j) / a; V.push([cos(t) * cos(f), -sin(t), cos(t) * sin(f)]); }
        for (let i = 0; i < b; i++) for (let j = 0; j < a; j++) { const k = (j + 1) % a; F.push([i * a + j, i * a + k, (i + 1) * a + k, (i + 1) * a + j]); }
        M.push({ vertices: V, faces: F, color: 'surface', back: 'surface', alpha: n === 6 ? 0.12 : 0.28 });
        for (const f of [0, 45, 90, 135]) L.push({ pts: curve(f, 90, 40), color: 'faint', width: 0.8 });
        L.push({ pts: circle([0, -0.5, 0], [0, 1, 0], sin(60 * DEG), 60), color: 'faint', width: 0.8 });
      }
      // the layer
      if (!bowl) {
        const w = 0.74, l = 0.62, th = 0.13, c = [];
        for (const k of [0, -1]) for (const [a, b] of [[-w, -l], [w, -l], [w, l], [-w, l]]) c.push(add(add(mul(st, a), dn, b), up, k * th));
        M.push({ vertices: c, faces: [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], color: ROCK, back: ROCK, wire: true, edgeColor: 'ink' });
        if (n === 1) {
          const off = 0.012;
          L.push({ pts: [add(mul(st, -1), up, off), add(st, up, off)], color: 'accent', width: 4 });
          M.push(...arrow(mul(up, 0.03), add(mul(dn, 0.62), up, 0.03), 0.02, { color: 'up' }));
          const fall = along(dd(), 0);
          L.push({ pts: [[0, 0, 0], fall], color: 'muted', width: 1.4 });
          L.push({ pts: range(25, i => mul(along(dd(), (S.dip * i) / 24), 0.82)), color: 'up', width: 2 });
          P.push({ at: mul(along(dd(), S.dip / 2), 0.92), radius: 0.01, color: 'up', label: `dip ${round(S.dip)}\u00b0` });
          L.push({ pts: range(41, i => mul(along((S.strike * i) / 40, 0), 1.0)), color: 'accent', width: 3.4 });
          P.push({ at: add(mul(along(S.strike / 2, 0), 1.02), up, 0.05), radius: 0.01, color: 'accent', label: `strike ${three(S.strike)}` });
        }
      } else if (n !== 6) {
        const half = curve(S.strike, S.dip, 48);
        M.push(sheet(half, { color: ROCK, back: ROCK, alpha: n >= 5 ? 0.4 : n >= 3 ? 0.35 : 0.9 }));
        if (n === 2) { const top = half.map(p => mul(p, -1)); L.push({ pts: top, color: 'plain', width: 1, alpha: 0.7 }); }
      }
      if (bowl) L.push({ pts: curve(S.strike, S.dip), color: 'accent', width: n === 6 ? 1.2 : 4, alpha: n === 6 ? 0.4 : 1 });
      // the lid, ruled once it is the net
      if (lid) {
        M.push(sheet(circle([0, 0, 0], [0, 1, 0], 1, 64).slice(0, 64), { color: 'surface', back: 'surface', alpha: n >= 6 ? 0.8 : 0.3 }));
        if (n >= 6) net(L, 'muted');
      }
      if (n >= 3 && n < 5) {
        const rays = curve(S.strike, S.dip, 14);
        rays.forEach(p => {
          const f = flat(p);
          L.push({ pts: [EYE, lid ? f : p], color: 'low', width: 1.1 });
          if (lid) { L.push({ pts: [f, p], color: 'low', width: 0.8, alpha: 0.4 }); P.push({ at: f, radius: 2, color: 'accent' }); }
        });
      }
      if (n >= 3 && n < 6) P.push({ at: EYE, radius: 4, color: 'low', label: 'your eye' });
      const lift = p => [p[0], 0.006, p[2]];
      if (lid) L.push({ pts: curve(S.strike, S.dip).map(flat).map(lift), color: 'accent', width: 4.4 });
      if (n >= 5) {
        const p = pole(), f = lift(flat(p));
        if (n === 5) {
          const a = mul(p, -0.42), b = mul(p, 0.88);
          M.push(rod(a, b, 0.028, { color: '#c98a1b' }, 6), cone(b, mul(p, 0.995), 0.028, { color: 'ink' }, 6));
          L.push({ pts: [EYE, p], color: 'low', width: 1.2 });
        }
        P.push({ at: p, radius: n === 6 ? 0.01 : 3.5, color: 'up', label: n === 5 ? 'pole' : undefined }, { at: f, radius: 4, color: 'up', label: n === 6 ? 'pole' : undefined });
      }
      if (n === 7 && S.goal) L.push({ pts: curve(S.goal.strike, S.goal.dip).map(flat).map(q => [q[0], 0.003, q[2]]), color: 'low', width: 7, alpha: 0.55 });
      return { version: 1, guides: { axes: false, floor: false }, bounds: { center: [0, 0, 0], radius: 1.26 }, points: P, lines: L, mesh: M };
    },
    panel(el) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), read = h('p', { class: 'big' });
      svg.setAttribute('viewBox', '-118 -118 236 236');
      svg.setAttribute('role', 'img');
      const path = pts => 'M' + pts.map(p => `${(100 * p[0]).toFixed(1)} ${(100 * p[2]).toFixed(1)}`).join('L');
      const ruled = [];
      net(ruled, '');
      const grid = ruled.map(l => `<path d="${path(l.pts)}" fill="none" stroke="var(--line)" stroke-width="${l.width}"/>`).join('') +
        '<circle r="100" fill="none" stroke="var(--ink)" stroke-width="1.4"/>' +
        [['N', 0, -107], ['E', 110, 4], ['S', 0, 115], ['W', -110, 4]].map(([t, x, y]) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="11" fill="var(--ink)">${t}</text>`).join('');
      me.drawPaper = () => {
        const p = flat(pole());
        svg.innerHTML = grid +
          (S.step === 7 && S.goal ? `<path d="${path(curve(S.goal.strike, S.goal.dip).map(flat))}" fill="none" stroke="var(--wy-scene-low, #3d57a8)" stroke-width="6" opacity=".45"/>` : '') +
          `<path d="${path(curve(S.strike, S.dip).map(flat))}" fill="none" stroke="var(--far)" stroke-width="3"/><circle cx="${100 * p[0]}" cy="${100 * p[2]}" r="4.5" fill="var(--near)"/>`;
        svg.setAttribute('aria-label', `The net on paper: strike ${three(S.strike)}, dip ${S.dip} degrees.`);
        read.textContent = S.dip === 0 ? 'Level: it has no strike' : `Strike ${three(S.strike)}, dip ${round(S.dip)}\u00b0` + (S.dip === 90 ? ', upright' : ` to the ${wind(dd())}`);
      };
      me.drawPaper();
      el.append(
        h('h2', {}, 'The same thing on paper'), svg, read,
        h('ul', {},
          h('li', {}, 'The arc is the layer. Its two ends on the rim point along the strike.'),
          h('li', {}, 'A steep layer passes near the middle. A gentle one hugs the rim, on the side it falls toward.'),
          h('li', {}, 'The dot is the pole. It sits on the other side, 90\u00b0 from the layer.')),
        buttons(
          ...[['Nearly flat', 40, 8], ['Gentle, east', 0, 30], ['Steep, south', 90, 75], ['Upright', 40, 90]].map(([t, s, d]) => button(t, () => { S.strike = s; S.dip = d; me.check(); host.refresh(); }))),
        h('p', { class: 'muted' }, 'Ready to practise? The ', h('a', { href: '/sliderulers/stereonet/' }, 'stereonet trainer'), ' has drills with a turning overlay, as with tracing paper.'),
      );
    },
  };
  return me;
};

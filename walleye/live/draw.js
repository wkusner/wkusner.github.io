/* Drawing in the air. The pen draws on a sheet of glass that you push nearer or farther; copies turn round the middle. */
import { DEG, plain, range, add, mul, dot, hitPlane, sin, cos, h, button, buttons, round, clamp, fmt, frame } from './kit.js';

const INK = ['accent', 'up', 'low', '#e0a53c', '#5f9e6e', 'ink'], NAMES = ['teal', 'red', 'blue', 'yellow', 'green', 'black'];
const spun = (p, a) => [cos(a) * p[0] + sin(a) * p[2], p[1], cos(a) * p[2] - sin(a) * p[0]];
export default host => {
  const S = { s: [], deep: 0, copies: 6, mirror: false, ink: 0, pen: true };
  let live = null, glass = null;
  const example = () => { S.s = [{ c: 0, n: 6, m: false, p: range(60, i => { const t = i / 59; return [0.75 * sin(3.1 * t) * cos(2 * t), 0.8 - 1.5 * t, 0.55 * sin(3.1 * t) * sin(4 * t)]; }) }, { c: 1, n: 6, m: true, p: range(30, i => { const t = i / 29; return [0.2 + 0.5 * t, -0.7 + 0.45 * sin(3 * t), 0.15 * sin(6 * t)]; }) }]; };
  example();
  let fresh = true; // the example goes away at the first stroke
  const me = {
    view: { yaw: 20, pitch: 22 },
    baseline: 1.15,
    alt: 'Colored lines drawn in space, repeated around the middle.',
    knobs: [
      { label: 'Depth', min: -0.9, max: 0.9, step: 0.02, get: () => S.deep, set: v => (S.deep = v), text: v => (Math.abs(v) < 0.01 ? 'middle' : `${fmt(Math.abs(100 * v))} ${v > 0 ? 'near' : 'far'}`) },
      { label: 'Copies', min: 1, max: 16, step: 1, get: () => S.copies, set: v => (S.copies = v) },
    ],
    line: () => (S.pen ? (fresh ? 'Draw on it. Move Depth to draw nearer or farther.' : 'Drawing. The gray square is the glass you draw on.') : 'Turning. Drag to look round what you drew.'),
    buttons: () => [S.s.length && !fresh ? 'Undo' : null, S.pen ? 'Turn it' : 'Draw'],
    step(d) { if (d < 0) S.s.pop(); else S.pen = !S.pen; },
    key(k) { if (k === 'z' || k === 'Backspace') { if (!fresh) S.s.pop(); host.refresh(); return true; } if (k === 'd') { S.pen = !S.pen; host.refresh(); return true; } return false; },
    grab(ray) {
      if (!S.pen) return false;
      if (fresh) { S.s = []; fresh = false; }
      glass = { c: mul(ray.back, S.deep), n: ray.back };
      live = { c: S.ink, n: S.copies, m: S.mirror, p: [] };
      S.s.push(live);
      me.drag(ray);
      return 'only';
    },
    drag(ray) {
      const p = hitPlane(ray, glass.c, glass.n), q = live.p[live.p.length - 1];
      if (!p || dot(p, p) > 4) return;
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.02) live.p.push(p.map(v => +v.toFixed(3)));
    },
    drop() { if (live && live.p.length < 2) S.s.pop(); live = null; },
    save: () => ({ s: S.s.map(x => ({ ...x, p: x.p.filter((_, i) => i % Math.ceil(x.p.length / 60) === 0 || i === x.p.length - 1).map(p => p.map(v => +v.toFixed(2))) })).slice(-24) }),
    load: o => { S.s = (o.s || []).map(x => ({ c: clamp(x.c | 0, 0, 5), n: clamp(x.n | 0, 1, 16), m: !!x.m, p: x.p.map(p => p.map(Number)) })); fresh = false; S.pen = false; },
    scene() {
      const L = [], P = [];
      for (const s of S.s) for (let k = 0; k < s.n; k++) for (const m of s.m ? [1, -1] : [1]) {
        const pts = s.p.map(p => spun([m * p[0], p[1], p[2]], (360 * k * DEG) / s.n));
        L.push({ pts, color: INK[s.c], width: 4.5 });
      }
      if (S.pen) {
        const v = host.view(), a = v.yaw * DEG, b = v.pitch * DEG, n = live ? glass.n : [cos(b) * sin(a), sin(b), cos(b) * cos(a)], c = mul(n, S.deep), [u, w] = frame(n), g = 0.85;
        L.push({ pts: [[-g, -g], [g, -g], [g, g], [-g, g], [-g, -g]].map(([x, y]) => add(add(c, u, x), w, y)), color: 'muted', width: 1.2 });
        for (const t of [-0.425, 0, 0.425]) L.push({ pts: [add(add(c, u, t), w, -g), add(add(c, u, t), w, g)], color: 'faint', width: 0.8 }, { pts: [add(add(c, w, t), u, -g), add(add(c, w, t), u, g)], color: 'faint', width: 0.8 });
      }
      L.push({ pts: [[0, -1, 0], [0, 1, 0]], color: 'faint', width: 1 });
      return plain(P, L, [], 1.2);
    },
    panel(el) {
      const inks = h('div', { class: 'pick', role: 'group', 'aria-label': 'Color' }, ...INK.map((c, i) => h('button', { type: 'button', class: 'sw', style: `--c:${host.colour(c)}`, 'aria-label': NAMES[i], 'aria-pressed': String(i === S.ink), onclick: () => { S.ink = i; host.panel(); } })));
      el.append(h('h2', {}, 'Pen'), inks,
        buttons(button('Mirror each copy', () => { S.mirror = !S.mirror; host.panel(); }, { 'aria-pressed': String(S.mirror) }), button('Clear', () => { S.s = []; fresh = false; S.pen = true; host.refresh(); }), button('Show the example', () => { example(); fresh = true; host.refresh(); })),
        h('p', {}, 'Draw a bit, move the glass, and draw on. With 6 or 8 copies almost anything turns into a flower, a lamp or a crown.'),
        h('p', { class: 'muted' }, 'Copy the link and it keeps your drawing. On a keyboard, D changes between drawing and turning, and Z takes back a stroke.'));
    },
  };
  return me;
};

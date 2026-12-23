/* Three swings at once: left and right, up and down, to and fro. From each side it is a flat curve; in depth it is a loop, often a knot. */
import { plain, h, range, TAU, DEG, sin, cos, fmt, round, clamp, button, buttons } from './kit.js';

const SETS = [[1, 1, 1], [2, 1, 1], [3, 2, 1], [2, 3, 5], [3, 2, 7], [3, 4, 7], [5, 6, 7]];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const curve = (n, a, b, k) => range(k, i => { const t = (TAU * i) / k; return [0.78 * sin(n[0] * t + a), 0.78 * sin(n[1] * t + b), 0.78 * sin(n[2] * t)]; });
export default host => {
  const S = { n: [3, 2, 7], a: 40, b: 12, walls: true };
  const me = {
    view: { yaw: 28, pitch: 18 },
    views: [{ name: 'From the front', yaw: 0, pitch: 0 }, { name: 'From the side', yaw: 90, pitch: 0 }, { name: 'From above', yaw: 0, pitch: 85 }],
    baseline: 1.1,
    alt: 'A smooth closed curve in a box, with its shadows on three walls.',
    knobs: [{ label: 'Head start', min: 0, max: 360, step: 1, unit: '\u00b0', play: true, loop: 'wrap', seconds: 16, get: () => S.a, set: v => (S.a = v) }],
    count: () => [Math.max(0, SETS.findIndex(s => s.join() === S.n.join())), SETS.length],
    step(d) { const i = SETS.findIndex(s => s.join() === S.n.join()); S.n = SETS[clamp(i < 0 ? 0 : i + d, 0, SETS.length - 1)]; host.panel(); },
    line: () => `${S.n[0]} swings across, ${S.n[1]} up and down and ${S.n[2]} to and fro in the same time.`,
    save: () => S,
    load: o => { if (Array.isArray(o.n) && o.n.length === 3) S.n = o.n.map(v => clamp(v | 0, 1, 12)); S.a = clamp(+o.a || 0, 0, 360); S.b = clamp(+o.b || 0, 0, 360); S.walls = o.walls !== false; },
    scene() {
      const p = curve(S.n, S.a * DEG, S.b * DEG, 80 * Math.max(...S.n)), L = [{ pts: p, closed: true, tube: 0.024, sides: 10, color: 'accent' }], w = 0.98;
      if (S.walls) {
        L.push({ pts: p.map(q => [q[0], q[1], -w]), closed: true, color: 'up', width: 1.6 }, { pts: p.map(q => [-w, q[1], q[2]]), closed: true, color: 'low', width: 1.6 }, { pts: p.map(q => [q[0], -w, q[2]]), closed: true, color: 'muted', width: 1.6 });
        L.push({ pts: [[-w, -w, w], [-w, -w, -w], [w, -w, -w], [w, w, -w], [-w, w, -w], [-w, -w, -w]], color: 'faint', width: 1.4 }, { pts: [[-w, -w, w], [-w, w, w], [-w, w, -w]], color: 'faint', width: 1.4 }, { pts: [[-w, -w, w], [w, -w, w], [w, -w, -w]], color: 'faint', width: 1.4 });
      }
      return plain([], L, [], 1.55);
    },
    panel(el) {
      const names = ['Across', 'Up and down', 'To and fro'];
      const box = S.n.map((v, i) => { const e = h('input', { type: 'number', min: '1', max: '12', step: '1', value: String(v), onchange: () => { S.n = S.n.slice(); S.n[i] = clamp(parseInt(e.value, 10) || 1, 1, 12); host.refresh(); host.panel(); } }); return h('label', {}, names[i], e); });
      const b = h('input', { type: 'checkbox', checked: S.walls, onchange: () => { S.walls = b.checked; host.refresh(); } });
      const g = gcd(gcd(S.n[0], S.n[1]), S.n[2]);
      el.append(h('h2', {}, 'How many swings?'), ...box, h('label', { class: 'check' }, b, ' Show the shadows on the walls'),
        h('p', {}, 'Each number is one plain swing, like a weight on a spring. The curve does all three together. Turn it to look straight at a wall and the depth folds away into the flat figure drawn there.'),
        h('p', {}, g > 1 ? `All three numbers can be divided by ${g}, so the curve runs over itself ${g} times.` : 'If no two of the numbers share a factor, the loop can close up into a knot. The slider changes which strand is in front.'),
        h('p', { class: 'muted' }, 'The flat figures are named after Jules Lissajous, who drew them with light and tuning forks in 1857. Nathaniel Bowditch had studied them in 1815.'));
    },
  };
  return me;
};

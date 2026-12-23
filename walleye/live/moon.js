/* Why the Moon changes shape: half of it is always lit, and we see that half from the side. */
import { plain, h, range, fmt, TAU, DEG, PI, cos, sin, frame, add, mul, unit, arrow, circle, round, button, buttons } from './kit.js';

export const MONTH = 29.53; // days from new moon to new moon
const LIT = '#e3c56a', DARK = '#39424c', SEA = '#4f8fb8', NIGHT = '#22364a';
// half a ball, bulging toward d
function half(c, r, d, color) {
  const [u, v, w] = frame(d), n = 12, m = 40, V = [], F = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) { const a = (PI / 2) * (i / n), b = (TAU * j) / m; V.push(add(c, add(add(mul(u, r * sin(a) * cos(b)), v, r * sin(a) * sin(b)), w, r * cos(a)))); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m, q = [i * m + j, (i + 1) * m + j, (i + 1) * m + k, i * m + k]; F.push(i ? q : [q[1], q[2], q[0]]); }
  return { vertices: V, faces: F, color, back: color, flat: true };
}
const NAMES = [[0.03, 'New moon'], [0.22, 'Waxing crescent'], [0.28, 'First quarter'], [0.47, 'Waxing gibbous'], [0.53, 'Full moon'], [0.72, 'Waning gibbous'], [0.78, 'Last quarter'], [0.97, 'Waning crescent'], [2, 'New moon']];
export const phase = t => NAMES.find(n => t < n[0])[1];
export const lit = t => (1 - cos(TAU * t)) / 2;
export const high = t => { const x = (12 + 24 * t) % 24, q = round(x) % 24; return q === 0 ? 'midnight' : q === 12 ? 'noon' : q < 12 ? `${q} in the morning` : q < 18 ? `${q - 12} in the afternoon` : `${q - 12} in the evening`; };

export default host => {
  const S = { t: 0.14 };
  const me = {
    view: { yaw: 0, pitch: 24 },
    views: [{ name: 'From above', yaw: 0, pitch: 84 }],
    alt: 'The Earth with the Moon going round it, lit from the right, and above them the Moon as it looks from the Earth.',
    knobs: [{ label: 'Day', min: 0, max: 1, step: 0.002, play: true, loop: 'wrap', seconds: 14, get: () => S.t, set: v => (S.t = v), text: v => fmt(v * MONTH, 1) }],
    step(d) { host.play(false); S.t = (((round(S.t * 8) + d) % 8) + 8) % 8 / 8; },
    line: () => `${phase(S.t)}, ${fmt(100 * lit(S.t))}% lit. Highest in the sky about ${high(S.t)}.`,
    save: () => S,
    load: o => { S.t = Math.max(0, Math.min(1, +o.t || 0)); },
    scene() {
      const f = TAU * S.t, y0 = -0.42, E = [0, y0, 0], m = [cos(f), 0, -sin(f)], A = add(E, m), sun = [1, 0, 0], away = [-1, 0, 0], p = 24 * DEG, L = [], M = [], P = [];
      M.push(half(E, 0.2, sun, SEA), half(E, 0.2, away, NIGHT), half(A, 0.1, sun, LIT), half(A, 0.1, away, DARK));
      L.push({ pts: circle(E, [0, 1, 0], 1, 96), closed: true, color: 'muted', width: 1.4 });
      // the lines of sight that just hold the Moon, up to the ones that count: its rim as seen from here
      const side = [sin(f), 0, cos(f)];
      for (const s of [-1, 1]) L.push({ pts: [add(E, m, 0.2), add(A, side, 0.1 * s)], color: 'up', width: 1.4 });
      L.push({ pts: circle(A, m, 0.103, 48), color: 'up', width: 2 });
      P.push({ at: add(A, m, -0.1), radius: 2.6, color: 'up' }); // the same place on the Moon faces us always
      for (const z of [-0.66, 0, 0.66]) M.push(...arrow([1.62, y0, z], [1.3, y0, z], 0.012, { color: '#d99a1c' }));
      P.push({ at: [1.3, y0 - 0.02, 1.02], radius: 0.5, color: 'ink', label: 'Sun' });
      // the Moon as it looks from the Earth, hung up facing the front
      const back = [0, sin(p), cos(p)], C = [0, 0.62, 0], look = unit(add([sin(f), 0, 0], back, -cos(f))), r = 0.4;
      M.push(half(C, r, look, LIT), half(C, r, mul(look, -1), DARK));
      L.push({ pts: circle(C, back, r * 1.01, 72), color: 'up', width: 2 });
      P.push({ at: add(C, back, r), radius: 3, color: 'up' });
      return plain(P, L, M, 1.62, [0.16, 0, 0]);
    },
    panel(el) {
      el.append(h('h2', {}, 'Two pictures of one Moon'),
        h('p', {}, 'Below, the Moon goes round the Earth. Sunlight comes from the right, so the right half of each is always lit. Above, the same Moon as it looks from the Earth\u2019s northern half.'),
        h('p', {}, 'The red ring is the edge of what we can see. When the lit half is inside it the Moon is full. When it is outside, the Moon is new.'),
        buttons(...[['New', 0], ['First quarter', 0.25], ['Full', 0.5], ['Last quarter', 0.75]].map(([t, v]) => button(t, () => { host.play(false); S.t = v; host.refresh(); }))),
        h('p', {}, 'The red dot is a place on the Moon. It faces us all month, because the Moon turns once on its axis for each trip round.'),
        h('p', { class: 'muted' }, 'Not to scale: the real Moon is about 30 Earths away. Its path is also tilted by about 5 degrees, so at full moon it mostly passes above or below the Earth\u2019s shadow. That is why there is no eclipse each month.'));
    },
  };
  return me;
};

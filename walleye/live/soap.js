/* A soap film between two rings. Pull them apart: the waist narrows, and at one exact gap the film lets go. */
import { plain, h, circle, range, fmt, TAU, PI, cos, sin, sqrt, tanh, cosh, sinh, button, buttons, acos, DEG } from './kit.js';

// The film is the surface r = c cosh(y / c). Rings of radius 1 at y = +g and -g ask for c cosh(g / c) = 1, or t / cosh t = g with t = g / c.
const root = (f, a, b) => { for (let i = 0; i < 70; i++) { const m = (a + b) / 2; if (f(a) * f(m) <= 0) b = m; else a = m; } return (a + b) / 2; };
export const T = root(t => t * tanh(t) - 1, 1, 1.5), LAST = T / cosh(T); // t / cosh t is largest here: no film beyond this gap
export const film = g => { const t = root(x => x / cosh(x) - g, 1e-9, T); return { t, c: g / t }; }; // the one that holds
const other = g => { const t = root(x => x / cosh(x) - g, T, 20); return { t, c: g / t }; }; // the thin one, which never lasts
export const area = ({ t, c }) => TAU * c * c * (t + sinh(t) * cosh(t));
// at the ring: the angle between the film and the line out from the middle. Where it is 0 the film meets the ball through both rings squarely.
export const meets = (g, { t }) => acos((g + sinh(t)) / (sqrt(1 + g * g) * cosh(t))) / DEG;

export default host => {
  const S = { g: 0.36, whole: true, ball: false, thin: false };
  let pop = 0, raf = 0;
  const TOP = 0.8;
  function burst() {
    S.whole = false;
    cancelAnimationFrame(raf);
    if (host.still()) { pop = 1; return; }
    const t0 = performance.now(), tick = t => { pop = Math.min(1, (t - t0) / 650); host.refresh(); if (pop < 1) raf = requestAnimationFrame(tick); };
    pop = 0; raf = requestAnimationFrame(tick);
  }
  const renew = () => { cancelAnimationFrame(raf); host.play(false); S.g = 0.36; S.whole = true; host.refresh(); };
  const turned = (prof, style) => { // a profile of [r, y] turned about the upright axis
    const n = 72, vertices = prof.flatMap(([r, y]) => range(n, i => [r * cos((TAU * i) / n), y, r * sin((TAU * i) / n)])), faces = [];
    for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j]); }
    return { vertices, faces, ...style };
  };
  const me = {
    view: { yaw: 20, pitch: 16 },
    alt: 'Two rings, one above the other, joined by a soap film with a narrow waist.',
    knobs: [{
      label: 'Gap', min: 0.05, max: TOP, step: 0.002, play: true, seconds: 8, get: () => S.g, text: v => round1(v),
      set: v => { S.g = v; if (S.whole && v > LAST) burst(); else if (!S.whole && v < 0.07) { cancelAnimationFrame(raf); S.whole = true; } },
    }],
    line() {
      if (!S.whole) return 'It let go. Each ring keeps a flat film. Push the rings together to join them again.';
      if (S.ball && LAST - S.g < 0.004) return 'About to let go, and just here the film meets the ball at a right angle.';
      const f = film(S.g), a = area(f) / TAU;
      return a > 1 ? `Two flat films would need ${fmt(100 - 100 / a)}% less soap, but it has no way to get there.` : `The waist is ${fmt(100 * f.c)}% as wide as the rings. The film lets go at ${round1(LAST)}.`;
    },
    buttons: () => [null, S.whole ? null : 'New film'],
    step: renew,
    leave: () => cancelAnimationFrame(raf),
    save: () => ({ ...S, g: +S.g.toFixed(4) }),
    load: o => { S.g = Math.max(0.05, Math.min(TOP, +o.g || 0.36)); S.whole = o.whole !== false && S.g <= LAST; S.ball = !!o.ball; S.thin = !!o.thin; pop = 1; },
    scene() {
      const g = S.g, L = [], M = [], skin = { color: 'accent', back: 'low', alpha: 0.72 }, n = 36;
      for (const y of [-g, g]) L.push({ pts: circle([0, y, 0], [0, 1, 0], 1, 96), color: 'ink', tube: 0.022, sides: 10 });
      const f = film(Math.min(g, LAST)), r = y => f.c * cosh(y / f.c);
      const ribs = (at, y0, y1) => { for (let i = 0; i < 12; i++) { const a = (TAU * i) / 12; L.push({ pts: range(25, k => { const y = y0 + ((y1 - y0) * k) / 24, q = at(y); return [q * cos(a), y, q * sin(a)]; }), color: 'ink', width: 0.8, alpha: 0.5 }); } };
      if (S.whole) {
        M.push(turned(range(n + 1, k => { const y = -g + (2 * g * k) / n; return [r(y), y]; }), skin));
        ribs(r, -g, g);
        L.push({ pts: circle([0, 0, 0], [0, 1, 0], f.c, 72), color: 'up', width: 3 });
        if (S.thin && g < LAST - 1e-4) { const o = other(g); for (let i = 0; i < 24; i++) { const a = (TAU * i) / 24; L.push({ pts: range(41, k => { const y = -g + (2 * g * k) / 40, q = o.c * cosh(y / o.c); return [q * cos(a), y, q * sin(a)]; }), color: 'low', width: 1.6 }); } }
      } else if (pop < 0.45) { // the waist closes
        const s = 1 - pop / 0.45, w = y => Math.max(0.004, 1 - (1 - r(y) / r(g)) - (1 - s) * f.c * (1 - (y / g) ** 2) ** 2);
        M.push(turned(range(n + 1, k => { const y = -g + (2 * g * k) / n; return [w(y), y]; }), skin));
      } else { // and the two ends draw back into flat films
        const s = 1 - (pop - 0.45) / 0.55, deep = 0.92 * g * s * s;
        for (const e of [-1, 1]) M.push(turned(range(17, k => { const q = Math.max(0.004, k / 16); return [q, e * (g - deep * (1 - q) ** 2)]; }), skin));
      }
      if (S.ball) {
        const R = sqrt(1 + g * g);
        for (const a of [0, 30, 60, 90, 120, 150]) L.push({ pts: circle([0, 0, 0], [sin(a * DEG), 0, cos(a * DEG)], R, 72), color: 'muted', width: 1 });
        for (const y of [-0.6, 0, 0.6]) L.push({ pts: circle([0, y * R, 0], [0, 1, 0], R * sqrt(1 - y * y), 72), color: 'muted', width: 1 });
      }
      return plain([], L, M, 1.32);
    },
    panel(el) {
      const tick = (k, t) => { const b = h('input', { type: 'checkbox', checked: S[k], onchange: () => { S[k] = b.checked; host.refresh(); } }); return h('label', { class: 'check' }, b, ' ' + t); };
      el.append(h('h2', {}, 'Pull, and watch the waist'),
        h('p', {}, `A soap film takes the shape with the least area near it. Between two rings that is a catenoid. When the gap reaches ${fmt(100 * LAST, 1)}% of the width of the rings there is no such shape any more, and the film breaks into two flat ones.`),
        buttons(button('Just before it lets go', () => { host.play(false); cancelAnimationFrame(raf); S.whole = true; S.g = LAST - 0.0005; host.refresh(); }), button('New film', renew)),
        tick('ball', 'Show the ball through both rings'), tick('thin', 'Show the thin film that never lasts'),
        h('p', {}, 'With the ball showing, go to the last moment. There, and only there, the film meets the ball at a right angle. That piece is the critical catenoid.'),
        h('p', { class: 'muted' }, 'The thin film, in blue, fits the rings too, but the least touch makes it close or widen. At the last moment the two are one.'));
    },
  };
  return me;
};
const round1 = v => fmt(100 * v, 1) + '%';

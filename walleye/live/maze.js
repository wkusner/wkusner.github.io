/* A maze in a glass cube. Tubes join some of the rooms; there is one way through. */
import { plain, h, range, dice, sub, dot, awayFrom, floor, button, buttons, max } from './kit.js';

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export function maze(seed, n) {
  const r = dice(seed * 3571 + n), id = (x, y, z) => x + n * (y + n * z), at = i => [i % n, floor(i / n) % n, floor(i / n / n)], to = range(n ** 3, () => []);
  const seen = new Set([0]), stack = [0];
  while (stack.length) { // walk at random, and go back when there is nowhere new
    const a = stack[stack.length - 1], p = at(a), free = DIRS.map(d => p.map((v, k) => v + d[k])).filter(q => q.every(v => v >= 0 && v < n)).map(q => id(...q)).filter(q => !seen.has(q));
    if (!free.length) { stack.pop(); continue; }
    const b = free[floor(r() * free.length)];
    to[a].push(b); to[b].push(a); seen.add(b); stack.push(b);
  }
  return { to, at, n };
}
export function way(m, a, b) {
  const from = { [a]: a }, q = [a];
  while (q.length) { const x = q.shift(); if (x === b) break; for (const y of m.to[x]) if (!(y in from)) { from[y] = x; q.push(y); } }
  const out = [b]; while (out[0] !== a) out.unshift(from[out[0]]);
  return out;
}
export default host => {
  const S = { s: 1 + Math.floor(9999 * Math.random()), n: 3, path: [0] };
  let made = null, aim = -1, hint = false;
  const now = () => (made?.key === S.s + ',' + S.n ? made : (made = { key: S.s + ',' + S.n, ...maze(S.s, S.n) }));
  const end = () => S.n ** 3 - 1, here = () => S.path[S.path.length - 1], place = i => now().at(i).map((v, k) => (k === 2 ? -1 : 1) * (v - (S.n - 1) / 2)).map(v => v / (S.n - 1));
  // the rooms that can be reached in a straight line from here
  const reach = () => { const m = now(), out = new Map(); for (const b of m.to[here()]) { const d = sub(m.at(b), m.at(here())); let run = [b], x = b; for (;;) { out.set(x, run); const nx = m.to[x].find(y => sub(m.at(y), m.at(x)).join() === d.join()); if (nx === undefined) break; x = nx; run = [...run, x]; } } return out; };
  const near = ray => { let best = 0.16, k = -1; for (const i of reach().keys()) { const d = awayFrom(ray, place(i)); if (d < best) { best = d; k = i; } } return k; };
  const fresh = (s, n) => { S.s = s; S.n = n; S.path = [0]; hint = false; aim = -1; host.refresh(); host.panel(); };
  const go = i => { for (const x of reach().get(i) || []) { if (S.path[S.path.length - 2] === x) S.path.pop(); else S.path.push(x); } hint = false; aim = -1; if (here() === end()) host.panel(); };
  const me = {
    view: { yaw: 24, pitch: 20 },
    baseline: 1.2,
    alt: 'A cube of small rooms joined by tubes, with a red ball in one corner and a ring at the opposite one.',
    line() {
      const k = S.path.length - 1;
      if (here() === end()) return `Out, in ${k} steps. There is no shorter way.`;
      return k ? `${k} steps in. ${now().to[here()].length === 1 ? 'A dead end: go back.' : 'Tap where the tube leads.'}` : 'Bring the red ball to the ring in the far corner. Tap the next room along a tube.';
    },
    buttons: () => (here() === end() ? [null, 'Next maze'] : [S.path.length > 1 ? 'Back' : null, 'Hint']),
    step(d) { if (here() === end()) return fresh(S.s + 1, S.n); if (d < 0) { S.path.pop(); hint = false; } else hint = true; },
    hover(ray) { const i = near(ray); if (i === aim) return false; aim = i; return true; },
    press(ray) { if (here() === end()) return false; const i = near(ray); if (i < 0) return false; go(i); return true; },
    save: () => ({ s: S.s, n: S.n, p: S.path }),
    load: o => {
      S.n = [3, 4, 5].includes(o.n) ? o.n : 3; S.s = max(1, o.s | 0); S.path = [0];
      for (const x of Array.isArray(o.p) ? o.p.slice(1, 200) : []) if (now().to[here()].includes(x)) S.path.push(x); else break;
    },
    scene() {
      const m = now(), L = [], P = [], w = 0.62 / S.n, big = { 3: 9, 4: 7, 5: 5.5 }[S.n], done = here() === end(), next = hint ? way(m, here(), end())[1] : -1;
      m.to.forEach((l, a) => l.forEach(b => { if (b > a) L.push({ pts: [place(a), place(b)], color: 'muted', width: 9 * w, tube: 0.06 * w, sides: 8 }); }));
      for (let k = 1; k < S.path.length; k++) L.push({ pts: [place(S.path[k - 1]), place(S.path[k])], color: 'up', tube: 0.13 * w, sides: 10 });
      if (next >= 0) L.push({ pts: [place(here()), place(next)], color: '#d8a13a', tube: 0.16 * w, sides: 10 });
      const can = done ? new Map() : reach();
      for (let i = 0; i <= end(); i++) if (i !== here() && i !== end()) P.push({ at: place(i), radius: i === aim ? big : can.has(i) ? big * 0.75 : big * 0.42, color: i === aim ? 'up' : can.has(i) ? 'low' : 'muted' });
      P.push({ at: place(here()), radius: big * 1.35, color: 'up' });
      if (!done) P.push({ at: place(end()), radius: big * 1.7, color: 'accent', hollow: true }, { at: place(end()), radius: big * 0.6, color: 'accent' });
      const e = 0.5; for (const a of [-e, e]) for (const b of [-e, e]) L.push({ pts: [[-e, a, b], [e, a, b]], color: 'faint', width: 1 }, { pts: [[a, -e, b], [a, e, b]], color: 'faint', width: 1 }, { pts: [[a, b, -e], [a, b, e]], color: 'faint', width: 1 });
      return plain(P, L, [], 0.94);
    },
    panel(el) {
      el.append(h('h2', {}, `${S.n} by ${S.n} by ${S.n} rooms`),
        buttons(button('Small', () => fresh(S.s, 3)), button('Medium', () => fresh(S.s, 4)), button('Large', () => fresh(S.s, 5)), button('Another maze', () => fresh(S.s + 1, S.n))),
        h('p', {}, 'The blue rooms are the ones you can reach straight from where you are. The red tube is the way you came.'),
        h('p', {}, 'Every room can be reached, and by one way only: the tubes never make a loop. So a dead end always means going back.'),
        h('p', { class: 'muted' }, 'On a flat picture you cannot tell which tubes meet and which only pass in front of each other. Copy the link to send somebody this very maze.'));
    },
  };
  return me;
};

/* Ready-made moves for the twelve balls round one: each starts and ends spread out evenly, and no two balls overlap on the way. */
import { add, sub, mul, dot, cross, unit, len, sqrt, sin, cos, asin, acos, abs, clamp, mix, range, DEG, PI, TAU } from './kit.js';
import { ICO, settle } from './twelve.js';

export const turned = (p, a, w) => add(add(mul(p, cos(w)), cross(a, p), sin(w)), a, dot(a, p) * (1 - cos(w)));
const { sign } = Math;
const ease = t => t * t * (3 - 2 * t);
const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
// a turn given by where two directions go: apply it, or undo it
const legs = (a, b) => { const x = unit(a), z = unit(cross(a, b)); return [x, cross(z, x), z]; };
function turnTo(a, b, a2, b2) {
  const f = legs(a, b), g = legs(a2, b2);
  return p => range(3, i => dot(p, f[i])).reduce((s, c, i) => add(s, g[i], c), [0, 0, 0]);
}
// the same as one turn about one axis, so that it can be done little by little
function asTurn(go) {
  const e = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(go), w = acos(clamp((e[0][0] + e[1][1] + e[2][2] - 1) / 2, -1, 1));
  let a = [e[1][2] - e[2][1], e[2][0] - e[0][2], e[0][1] - e[1][0]];
  if (len(a) < 1e-6) a = e.map((v, i) => { const u = [0, 0, 0]; u[i] = 1; return add(v, u); }).sort((p, q) => len(q) - len(p))[0];
  return [unit(a), w];
}
const spot = p => { let k = -1; ICO.forEach((s, i) => { if (dot(s, p) > 1 - 1e-6) k = i; }); return k; };

/* The three ways to move. Each: at(t) gives twelve directions, one for each place of the evenly spread twelve; to[i] is the
   place that the ball from place i ends in, once the whole is turned back by home. */
function twist(way) { // both rings of five draw apart to 30 degrees; then the upper one is free to turn
  const N = ICO[0], c = ICO.map(p => dot(p, N)), up = c.map(v => v > 0.3 && v < 0.9), down = c.map(v => v < -0.3 && v > -0.9), low = asin(1 / sqrt(5));
  const at = t => {
    const lat = low + (30 * DEG - low) * (ease(part(t, 0, 0.2)) - ease(part(t, 0.8, 1))), w = (way * TAU * ease(part(t, 0.2, 0.8))) / 5;
    return ICO.map((p, i) => {
      if (!up[i] && !down[i]) return p;
      const q = add(mul(N, sin(lat) * sign(c[i])), unit(sub(p, mul(N, c[i]))), cos(lat));
      return up[i] ? turned(q, N, w) : q;
    });
  };
  return { at, to: at(1).map(spot), home: p => p };
}
function squash() { // the jitterbug: through the pile of oranges, and out on the other side
  const a = asin(ICO[0][1]);
  const at = t => { const w = a + (PI / 2 - 2 * a) * t; return ICO.map(p => p.map(v => (abs(v) < 1e-9 ? 0 : sign(v) * (abs(v) < 0.7 ? sin(w) : cos(w))))); };
  const home = p => [p[0], -p[2], p[1]];
  return { at, to: at(1).map(p => spot(home(p))), home };
}
const PAST = [1, 0, 2, 3, 5, 9, 8, 6, 4, 7, 10, 11];
function past(way) { // balls 0 and 1 close up and turn half way round each other, and the rest are pushed aside
  const m = unit(add(ICO[0], ICO[1])), e = unit(sub(ICO[0], ICO[1])), film = [ICO], held = new Set([0, 1]), to = PAST.slice();
  if (way < 0) PAST.forEach((x, i) => (to[x] = i));
  const near = asin(dot(e, ICO[0]));
  let q = ICO;
  const put = (w, turn) => { const n = q.slice(); [0, 1].forEach(i => { n[i] = turned(add(mul(m, cos(w)), e, i ? -sin(w) : sin(w)), m, turn); }); q = settle(n, held, 0.5, 6000) || n; film.push(q); };
  for (let k = 1; k <= 8; k++) put(near + ((30 * DEG - near) * k) / 8, 0);
  for (let k = 1; k <= 180; k++) put(30 * DEG, way * k * DEG);
  for (let k = 1; k <= 24; k++) { const n = settle(q, -1, cos((60 + (3.42 * k) / 24) * DEG), 6000); if (n) film.push((q = n)); }
  // the last hair's breadth, to the exact places
  const go = turnTo(ICO[to[0]], ICO[to[1]], q[0], add(q[0], unit(sub(q[1], q[0])))), end = to.map(k => go(ICO[k]));
  for (let k = 1; k <= 6; k++) film.push(q.map((p, i) => unit(mix(p, end[i], k / 6))));
  const at = t => { const x = t * (film.length - 1), k = Math.min(film.length - 2, Math.floor(x)); return film[k].map((p, i) => unit(mix(p, film[k + 1][i], x - k))); };
  const back = turnTo(q[0], add(q[0], unit(sub(q[1], q[0]))), ICO[to[0]], ICO[to[1]]);
  return { at, to, home: back };
}
const kept = {};
const base = k => (kept[k] ||= { twist: () => twist(1), untwist: () => twist(-1), squash, past: () => past(1), pastBack: () => past(-1) }[k]());

/* One after another. `word` lists the ways to move; with each, the places that stand in for places 0 and 4 of the way as written above. */
function chain(word, last) {
  const legsOf = [];
  let A = p => p, s = range(12, i => i); // ball b is now at A(ICO[s[b]])
  for (const [kind, a, b] of word) {
    const g = base(kind), r = turnTo(ICO[0], ICO[4], ICO[a], ICO[b]), un = turnTo(ICO[a], ICO[b], ICO[0], ICO[4]), R = ICO.map(p => spot(r(p))), A0 = A, s0 = s;
    legsOf.push(t => { const q = g.at(t); return s0.map(x => A0(un(q[R[x]]))); });
    const inv = asInverse(g.home);
    A = p => A0(un(inv(r(p))));
    s = s0.map(x => R.indexOf(g.to[R[x]]));
  }
  if (last) { // turn the whole cluster until the balls named in `last` are where they should be
    const q = s.map(x => A(ICO[x])), [[b1, p1], [b2, p2]] = last, [axis, w] = asTurn(turnTo(q[b1], q[b2], ICO[p1], ICO[p2]));
    legsOf.push(t => q.map(p => turned(p, axis, w * ease(t))));
  }
  return legsOf;
}
function asInverse(go) { const e = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(go); return p => e.map(v => dot(v, p)); }

const GOLD = '#d8a13a', paint = (blue, ...more) => Object.fromEntries([...blue.map(i => [i, 'low']), ...more]);
// for the swap, all twelve can be told apart: gold and teal, and five pale colors, each on one plain ball and on one with a belt, across from it
const EACH = { ...paint([], [0, GOLD], [8, 'accent']), 1: '#a98bc9', 2: '#a98bc9', 4: '#8fbfe0', 7: '#8fbfe0', 5: '#e3a3b5', 6: '#e3a3b5', 9: '#a9c58a', 10: '#a9c58a', 3: '#cfc9bb', 11: '#cfc9bb' };
// paint: the color of each ball that matters; the others are gray. belt: balls with a belt. rings: the last step marks where each color began
export const MOVES = [
  { id: 'past', title: 'Past a neighbor', seconds: 9, paint: paint([1, 4, 5, 6, 9, 10], [0, GOLD], [8, 'accent']), word: [['past', 0, 8]], times: [1],
    says: ['Gold and teal turn half way round each other.'], end: 'Gold and teal have swapped. The blue ones moved on one place.' },
  { id: 'swap', title: 'Swap just two', seconds: 26, paint: EACH, belt: [2, 4, 6, 9, 11], rings: true, word: [['twist', 0, 4], ['untwist', 10, 4], ['squash', 0, 5], ['pastBack', 0, 8]], times: [1, 1, 1, 1.7, 0.9],
    says: ['Step 1 of 5: twist a ring of five.', 'Step 2 of 5: twist another ring.', 'Step 3 of 5: squash and out again.', 'Step 4 of 5: gold and teal pass each other.', 'Step 5 of 5: turn it back. A ring marks where each color began.'], end: 'All are back in their own rings, except gold and teal.' },
  { id: 'twist', title: 'Twist five', seconds: 6, paint: paint([1, 4, 5, 9], [0, GOLD], [8, 'accent']), word: [['twist', 0, 4]], times: [1],
    says: ['The five round the gold ball draw in, then turn.'], end: 'The five have each moved on one place.' },
  { id: 'squash', title: 'Squash', seconds: 6, paint: null, word: [['squash', 0, 4]], times: [1],
    says: ['Half way, it is a pile of oranges.'], end: 'Spread out again, each with one new neighbor.' },
];
// the balls of a move at t from 0 to 1, and which step of it that is
export function moveAt(m, t) {
  const legsOf = (m.legs ||= chain(m.word, m.id === 'swap' ? [[4, 4], [6, 6]] : null)), all = m.times.reduce((a, b) => a + b);
  let x = clamp(t, 0, 1) * all, k = 0;
  while (k < m.times.length - 1 && x > m.times[k]) x -= m.times[k++];
  return { q: legsOf[k](clamp(x / m.times[k], 0, 1)), step: k };
}

/* Twenty regular tetrahedra do not close up round a point: a proof by turning one ring of balls against another. */
import { plain, h, fmt, sub, add, mul, dot, cross, unit, len, sqrt, cos, sin, acos, range, circle, sheet, soup, fold, DEG } from './kit.js';
import { ICO } from './twelve.js';

// a direction by its height above the middle and its place round the axis, in degrees; one unit is an edge
const at = (lat, lon) => [cos(lat * DEG) * sin(lon * DEG), sin(lat * DEG), cos(lat * DEG) * cos(lon * DEG)];
const N = [0, 1, 0], O = [0, 0, 0], BOTTOM = [0, -1, 0];
export const upper = k => at(30, 72 * k), lower = (k, turn) => at(-30, 72 * k - 36 + turn);
// from ball 0 of the upper ring to its two neighbors below: one comes under it, the other goes to the far corner
export const reds = turn => [len(sub(upper(0), lower(0, turn))), len(sub(upper(0), lower(1, turn)))];
// the faces of the icosahedron, as threes of its corners
const FACES = [];
for (let i = 0; i < 12; i++) for (let j = 0; j < i; j++) for (let k = 0; k < j; k++) if (dot(ICO[i], ICO[j]) > 0.4 && dot(ICO[j], ICO[k]) > 0.4 && dot(ICO[i], ICO[k]) > 0.4) FACES.push([i, j, k].map(a => ICO[a]));
// a regular tetrahedron with one corner in the middle, set squarely under each face
export const TWENTY = FACES.map(f => { const m = unit(f.reduce((a, b) => add(a, b))); return f.map(p => add(mul(m, sqrt(2 / 3)), unit(sub(p, mul(m, dot(p, m)))), 1 / sqrt(3))); });
export const ANGLE = acos(1 / 3) / DEG; // between two faces of a regular tetrahedron
// five round the upright edge from the middle to N, side by side, and the gap that is left
export const FIVE = range(5, k => [N, at(30, k * ANGLE), at(30, (k + 1) * ANGLE)]);
const solid = t => [[O, t[0], t[1]], [O, t[1], t[2]], [O, t[2], t[0]], [t[0], t[2], t[1]]];
const rims = list => list.map(t => ({ pts: [O, t[0], t[1], O, t[2], t[0], null, t[1], t[2]], color: 'ink', width: 1.5 }));

const STEPS = [
  { view: { yaw: 20, pitch: 16 }, say: () => 'Can twenty regular tetrahedra fill the space round a point?', more: 'With five round every edge it would take twenty, and they come very close. Aristotle wrote that they fit.' },
  { view: { yaw: 36, pitch: 14 }, say: () => 'Suppose they do. Then all of these lengths are 1.', more: 'One corner is on top and one at the bottom, with a ring of five near each. A corner of one ring is half way between two corners of the other.' },
  { view: { yaw: 36, pitch: 14 }, say: () => 'Put a ball 1 wide on each corner, so neighbors touch.', more: 'The top ball touches its ring of five, and the bottom ball touches its own. The two rings are supposed to touch each other as well. Drawn to true measure, they do not.' },
  { view: { yaw: 36, pitch: 14 }, turn: 0, say: t => `Turn the lower ring. Red ${fmt(reds(t)[0], 3)}, blue ${fmt(reds(t)[1], 3)}.`, more: 'Both were supposed to start at 1. Nothing is in the way of the turn. After 36\u00b0 each lower ball is right below an upper one.' },
  { view: { yaw: 62, pitch: 12 }, turn: 36, say: () => 'Top to bottom is now half a ring of six, so red is 1.', more: 'Six equal triangles fit exactly round a point in a plane. So the upper ball and the one below it touch.' },
  { view: { yaw: 36, pitch: 6 }, turn: 36, say: () => 'Red was to start at 1 too. So turning does nothing, and blue is 1.', more: 'Red and blue depend only on how far round from each other two balls are: 0\u00b0 for red now, 36\u00b0 for both at the start, 72\u00b0 for blue now. On a true circle, farther round is farther away. If 0\u00b0 and 36\u00b0 give the same, the circle has no width, and 72\u00b0 gives the same too.' },
  { view: { yaw: 36, pitch: 6 }, turn: 36, say: () => 'But blue is the diagonal of a square: 1.414, not 1.', more: 'So the twenty cannot close up. Drawn to true measure the square is a little wide, 1.018 by 1, and blue is 1.427.' },
  { view: { yaw: -4, pitch: 38 }, say: () => `In truth, five round an edge leave ${fmt(360 - 5 * ANGLE, 1)}\u00b0 open.`, more: `Two faces of a regular tetrahedron meet at ${fmt(ANGLE, 2)}\u00b0, a little less than the 72\u00b0 it would take.` },
];
export default host => {
  const S = { n: 0, turn: 0 };
  const go = n => { S.n = n; const s = STEPS[n]; host.play(false); S.turn = s.turn ?? 0; host.ease(s.view); host.refresh(); host.panel(); if (n === 3 && !host.still()) host.play(true); };
  const R = 1.55, ball = r => (r / R / 2.47) * 300;
  const me = {
    view: STEPS[0].view,
    baseline: 1.1,
    alt: 'Twenty tetrahedra with a common corner, and narrow gaps between them.',
    knobs: [{ label: 'Turn', min: 0, max: 36, step: 1, unit: '\u00b0', play: true, loop: 'once', seconds: 5, get: () => S.turn, set: v => { if (S.n !== 3 && !(S.n > 3 && S.n < 7 && v >= 36)) { S.n = 3; host.panel(); } S.turn = v; } }],
    line: () => STEPS[S.n].say(S.turn),
    count: () => [S.n, STEPS.length],
    step: d => go(Math.max(0, Math.min(STEPS.length - 1, S.n + d))),
    save: () => ({ n: S.n, turn: S.turn }),
    load: o => { S.n = Math.max(0, Math.min(STEPS.length - 1, o.n | 0)); const t = +o.turn; S.turn = S.n === 3 && t >= 0 && t <= 36 ? t : STEPS[S.n].turn ?? 0; me.view = STEPS[S.n].view; },
    scene() {
      const P = [], L = [], M = [], n = S.n, dotAt = (p, color, r = 0.07) => P.push({ at: p, radius: ball(r), color }), full = (p, color, hollow) => P.push({ at: p, radius: ball(0.5), color, hollow });
      const line = (a, b, color, width = 2) => L.push({ pts: [a, b], color, width }), bar = (a, b, color) => L.push({ pts: [a, b], tube: 0.03, sides: 10, color });
      if (n === 0) { M.push(soup(TWENTY.flatMap(solid), { color: 'accent' })); L.push(...rims(TWENTY)); return plain(P, L, M, 1.2); }
      if (n === 7) {
        FIVE.forEach((t, k) => M.push(soup(solid(t), { color: k % 2 ? '#d8a13a' : 'accent' }))); L.push(...rims(FIVE));
        const a = 5 * ANGLE, arc = range(13, i => at(30, a + ((360 - a) * i) / 12));
        M.push(sheet([O, ...arc], { color: 'up', flat: true })); bar(O, mul(N, 1.15), 'ink');
        return plain(P, L, M, 1, [0, 0.4, 0]);
      }
      const U = range(5, upper), D = range(5, k => lower(k, S.turn)), square = n >= 5, ring = n === 4;
      full(O, 'up', ring || square);
      const show = (p, color, key) => (n <= 2 ? n === 2 && full(p, color) : key ? full(p, color, square || n === 3) : n === 3 ? full(p, color, true) : dotAt(p, color, 0.05));
      if (n === 1) {
        P.length = 0; dotAt(O, 'up', 0.09);
        [N, BOTTOM].forEach(p => dotAt(p, 'ink')); U.forEach(p => dotAt(p, 'accent')); D.forEach(p => dotAt(p, '#d8a13a'));
        for (const p of [N, BOTTOM, ...U, ...D]) line(O, p, 'muted', 1.4);
        range(5, k => { line(N, U[k], 'ink'); line(BOTTOM, D[k], 'ink'); line(U[k], U[(k + 1) % 5], 'accent', 2.6); line(D[k], D[(k + 1) % 5], '#d8a13a', 2.6); line(U[k], D[k], 'ink'); line(U[k], D[(k + 1) % 5], 'ink'); });
        return plain(P, L, M, R);
      }
      show(N, 'muted', ring); show(BOTTOM, 'muted', ring);
      U.forEach((p, k) => show(p, 'accent', k === 0 || (square && k === 1)));
      D.forEach((p, k) => show(p, '#d8a13a', k === 0 || (k === 1 && !ring)));
      if (n >= 3) {
        bar(U[0], D[0], 'up');
        if (!ring) bar(U[0], D[1], 'low');
        for (const y of [30, -30]) L.push({ pts: circle([0, sin(y * DEG), 0], N, cos(y * DEG), 72), color: y > 0 ? 'accent' : '#d8a13a', width: 1.8 });
      }
      if (ring) { // all six, three of them only as an outline
        const H = range(6, k => at(90 - 60 * k, 0)); M.push(sheet([H[0], H[1], H[2], H[3]], { color: 'surface', alpha: 0.5 }));
        L.push({ pts: [...H, H[0]], color: 'ink', width: 2 }); H.forEach(p => line(O, p, 'ink', 1.4));
      }
      if (square) { M.push(sheet([U[0], U[1], D[1], D[0]], { color: 'surface', alpha: 0.5 })); line(U[0], U[1], 'ink', 2.4); line(D[0], D[1], 'ink', 2.4); line(U[1], D[1], 'ink', 2.4); }
      return plain(P, L, M, R);
    },
    panel(el) {
      el.append(h('h2', {}, `Step ${S.n + 1} of ${STEPS.length}`), h('p', {}, STEPS[S.n].more),
        fold('What this proves, and what is left',
          h('p', {}, 'It shows that twenty regular tetrahedra, five round every edge, cannot close up round a point. It needs no measuring, only the ring of six.'),
          h('p', {}, 'Other numbers round an edge have to go too. With 3, 4 or 6, evenly spaced balls on the ring would be ' + [3, 4, 6].map(k => fmt(sqrt(3) * sin(Math.PI / k), 3)).join(', ').replace(/, ([\d.]+)$/, ' or $1') + ` apart, not 1. If faces need not match, a whole number of angles would have to make 180\u00b0 or 360\u00b0, and ${fmt(ANGLE, 2)}\u00b0 never does.`)));
    },
  };
  return me;
};

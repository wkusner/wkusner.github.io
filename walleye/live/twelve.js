/* Twelve balls touch one of the same size, with room to spare. Push them about: is there ever room for a thirteenth? */
import { plain, h, fmt, sub, add, mul, dot, cross, unit, len, sqrt, max, cos, sin, acos, clamp, hitBall, awayFrom, circle, button, fold, DEG } from './kit.js';
import { MOVES, moveAt, turned } from './moves.js';

const G = (1 + sqrt(5)) / 2;
export const ICO = [[0, 1, G], [0, -1, G], [0, 1, -G], [0, -1, -G], [1, G, 0], [-1, G, 0], [1, -G, 0], [-1, -G, 0], [G, 0, 1], [-G, 0, 1], [G, 0, -1], [-G, 0, -1]].map(unit);
export const FCC = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]].map(unit);
const COLORS = ['accent', 'accent', '#d8a13a', '#d8a13a', 'low', 'low', 'accent', 'accent', '#d8a13a', '#d8a13a', 'low', 'low'];
const WIDE = 0.5; // two balls touch when the lines to them open 60 degrees, whose cosine is a half
export const tightest = q => { let m = -1; for (let i = 0; i < q.length; i++) for (let j = 0; j < i; j++) m = max(m, dot(q[i], q[j])); return m; };
// a small turn that carries the balls of a tied group as near as can be to where they have been pushed, keeping its shape
function asOne(shape, now) {
  const T = [0, 0, 0], M = [[1e-6, 0, 0], [0, 1e-6, 0], [0, 0, 1e-6]];
  shape.forEach((r, i) => { cross(r, sub(now[i], r)).forEach((v, k) => { T[k] += v; }); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) M[a][b] += (a === b ? dot(r, r) : 0) - r[a] * r[b]; });
  const D = dot(M[0], cross(M[1], M[2])), w = mul(add(add(mul(cross(M[1], M[2]), T[0]), cross(M[2], M[0]), T[1]), cross(M[0], M[1]), T[2]), 1 / D), g = len(w);
  return g < 1e-12 ? shape : shape.map(r => unit(turned(r, mul(w, 1 / g), g)));
}
// push overlapping balls apart along the surface until none overlap. Balls that are held stay (one, or a set of them), and balls that are tied
// keep their places in the group; with a pole, all keep clear of it by an angle whose cosine is edge
export function settle(q, held = -1, cosw = WIDE, turns = 600, pole = null, edge = 1, tied = []) {
  q = q.slice();
  const wide = acos(cosw), still = held instanceof Set ? held : new Set([held]), group = tied.length > 1 && !tied.some(i => still.has(i)) ? tied : null;
  let shape = group?.map(i => q[i]);
  for (let k = 0; k < turns; k++) {
    let bad = 0;
    if (pole) for (let i = 0; i < q.length; i++) {
      const p = q[i], c = dot(p, pole);
      if (c <= edge + 1e-7) continue;
      if (still.has(i)) { if (c > edge + 1e-5) return null; continue; }
      bad = max(bad, c - edge); q[i] = add(mul(pole, edge), unit(sub(p, mul(pole, c))), sqrt(1 - edge * edge));
    }
    for (let i = 0; i < q.length; i++) for (let j = 0; j < i; j++) {
      const c = dot(q[i], q[j]);
      if (c <= cosw + 1e-7) continue;
      const a = still.has(i), b = still.has(j);
      if (a && b) { if (c > cosw + 1e-5) return null; continue; }
      bad = max(bad, c - cosw);
      const miss = (wide - acos(clamp(c, -1, 1))) * 1.02, u = unit(sub(q[i], mul(q[j], c))), v = unit(sub(q[j], mul(q[i], c))), w = a ? 0 : b ? 1 : 0.5;
      q[i] = unit(add(q[i], u, miss * w));
      q[j] = unit(add(q[j], v, miss * (1 - w)));
    }
    if (group) { shape = asOne(shape, group.map(i => q[i])); group.forEach((i, k) => { q[i] = shape[k]; }); }
    if (bad < 1e-5) return q;
  }
  return null;
}
// the widest opening: the direction farthest from every ball, and the size of ball that would fit there against the middle one
export function hole(q) {
  let best = 2, at = null;
  const FRONT = [0.35, 0.3, 0.89]; // of several just as wide, the one in front
  for (let i = 0; i < q.length; i++) for (let j = 0; j < i; j++) for (let k = 0; k < j; k++) {
    const n = cross(sub(q[j], q[i]), sub(q[k], q[i]));
    if (len(n) < 1e-9) continue;
    for (const s of [1, -1]) { const d = mul(unit(n), s), c = dot(d, q[i]); if (c > best + 1e-7 || (c > best - 1e-7 && at && dot(d, FRONT) <= dot(at, FRONT))) continue; let ok = true; for (const p of q) if (dot(p, d) > c + 1e-9) { ok = false; break; } if (ok) { best = Math.min(best, c); at = d; } }
  }
  return { at, size: best <= 0 ? 9 : 1 / best - 1 };
}
// numbers as strokes in a box one wide and one high, painted on the outside of the balls
const DIGITS = ['.5 1 .22 .86 .12 .5 .22 .14 .5 0 .78 .14 .88 .5 .78 .86 .5 1', '.25 .8 .55 1 .55 0', '.15 .75 .3 .95 .6 .98 .8 .78 .72 .55 .15 0 .87 0', '.15 .87 .4 1 .7 .95 .8 .75 .68 .57 .42 .52 .7 .47 .85 .25 .7 .05 .4 0 .12 .15',
  '.65 0 .65 1 .1 .3 .9 .3', '.8 1 .25 1 .2 .55 .5 .62 .78 .5 .85 .28 .7 .06 .4 0 .13 .13', '.75 .92 .5 1 .25 .8 .15 .4 .22 .12 .5 0 .78 .12 .84 .33 .7 .55 .45 .6 .17 .38', '.12 1 .88 1 .4 0',
  '.5 .53 .2 .7 .25 .92 .5 1 .75 .92 .8 .7 .5 .53 .15 .32 .2 .08 .5 0 .8 .08 .85 .32 .5 .53', '.25 .08 .5 0 .75 .2 .85 .6 .78 .88 .5 1 .22 .88 .16 .67 .3 .45 .55 .4 .83 .62']
  .map(t => { const v = t.split(' ').map(Number); return v.filter((_, i) => i % 2 === 0).map((x, i) => [x - 0.5, v[2 * i + 1] - 0.5]); });
// on three sides of each ball, so that one of them always faces you more or less
const SIDES = [20, 140, 260].map(a => [[sin(a * DEG), 0, cos(a * DEG)], [cos(a * DEG), 0, -sin(a * DEG)]]);
const fine = l => l.flatMap((p, i) => (i ? [0.25, 0.5, 0.75, 1].map(t => [l[i - 1][0] + (p[0] - l[i - 1][0]) * t, l[i - 1][1] + (p[1] - l[i - 1][1]) * t]) : [p]));
const NUMBERS = Array.from({ length: 12 }, (_, i) => { const t = String(i + 1); return SIDES.map(([out, x]) => [...t].flatMap((d, k) => [...(k ? [null] : []), ...fine(DIGITS[+d]).map(([a, b]) => { const u = 0.42 * a + (k - (t.length - 1) / 2) * 0.46, v = 0.66 * b; return add(add(mul(out, 1.025 * sqrt(1 - u * u - v * v)), x, 1.025 * u), [0, 1, 0], 1.025 * v); })])); });
const number = (p, i) => NUMBERS[i].map(pts => ({ pts: pts.map(v => v && add(v, p, 2)), color: 'ink', width: 2.4 }));
export default host => {
  const S = { q: ICO, hold: new Set(), tie: [], turn: 0, move: -1, t: 0, next: 0 };
  let held = -1, most = hole(ICO).size, stuck = false, hint = '', past = [], axis = null, asked = null;
  const toward = (a, b, w) => { const c = clamp(dot(a, b), -1, 1), g = acos(c); return g <= w ? b : unit(add(mul(a, cos(w)), unit(sub(b, mul(a, c))), sin(w))); };
  const remember = () => { past.push({ q: S.q, hold: new Set(S.hold), tie: S.tie.slice(), turn: S.turn }); if (past.length > 60) past.shift(); };
  const calm = () => { held = -1; stuck = false; hint = ''; axis = null; asked = null; };
  const show = () => { host.refresh(); host.panel(); };
  const put = q => () => { remember(); S.q = q; S.hold = new Set(); S.tie = []; S.turn = 0; S.move = -1; calm(); show(); };
  const undo = () => { const o = past.pop(); if (!o) return; Object.assign(S, o, { move: -1 }); calm(); show(); };
  const R = 3.08, ball = r => (r / R / 2.47) * 300;
  const names = l => l.map(i => i + 1).sort((a, b) => a - b).join(', ').replace(/, (\d+)$/, ' and $1');
  const mean = l => { const m = l.reduce((s, i) => add(s, S.q[i]), [0, 0, 0]); return len(m) > 0.15 ? unit(m) : null; };

  // which balls the slider turns, and about what
  function turning() {
    const h = [...S.hold];
    if (S.tie.length > 1 && h.length !== 1) return { who: S.tie, about: mean(S.tie), words: `Turning ${names(S.tie)}.` };
    if (S.tie.length && h.length) return { who: S.tie, about: mean(h), words: `Turning ${names(S.tie)} round ${names(h)}.` };
    if (!S.tie.length && h.length === 1) return { who: S.q.map((_, i) => i).filter(i => i !== h[0] && dot(S.q[i], S.q[h[0]]) > 0.2), about: S.q[h[0]], words: `Turning the neighbors of ${h[0] + 1}.` };
    return null;
  }
  // draw a group in towards its middle, as far as the balls let it, but no more than a few degrees: a tight group turns more easily
  function snug(who, about) {
    const still = new Set([...who, ...S.hold]);
    for (let step = 0.004, sum = 0; step > 1e-6 && sum < 0.08;) {
      const n = S.q.slice();
      for (const i of who) n[i] = toward(n[i], about, step);
      const m = settle(n, still, WIDE, 300);
      if (m) { S.q = m; sum += step; } else step /= 2;
    }
  }
  function turnBy(v) {
    leave();
    const g = turning();
    if (g && !g.about) { hint = `${names(S.tie)} have no middle to turn about.`; return; }
    if (!g?.who.length) { hint = 'Tap a ball to hold it, twice to tie it.'; return; }
    if (!axis) { remember(); snug(g.who, g.about); axis = g.about; }
    const still = new Set([...g.who, ...S.hold]);
    stuck = false; hint = '';
    for (let k = 0; k < 400 && Math.abs(v - S.turn) > 1e-9; k++) {
      let step = clamp(v - S.turn, -0.5, 0.5), n = null;
      for (let go = 0; go < 3 && !n; go++) { const t = S.q.slice(); for (const i of g.who) t[i] = unit(turned(t[i], axis, step * DEG)); n = settle(t, still, WIDE, go ? 5000 : 900); if (!n) step /= 4; }
      if (!n) { stuck = true; break; }
      S.q = n; S.turn += step;
    }
    asked = g.words;
    most = max(most, hole(S.q).size);
  }
  // a ready-made move ends here, with the balls where they are
  function leave() { if (S.move < 0) return; S.move = -1; S.t = 0; S.turn = 0; S.hold = new Set(); S.tie = []; axis = null; }
  function start(k, t = 0) {
    if (S.move < 0) remember();
    calm(); S.next = k; S.move = k; S.t = t; S.hold = new Set(); S.tie = []; S.turn = 0;
    S.q = moveAt(MOVES[k], t).q;
  }
  // push all the balls away from the widest opening, as far as they will go from here
  function widen() {
    remember();
    const { at, size } = hole(S.q);
    let q = S.q, w = acos(1 / (1 + size));
    for (let step = 0.03; step > 1e-4;) { const n = settle(q, S.hold, WIDE, 900, at, cos(w + step), S.tie); if (n) { q = n; w += step; } else step /= 2; }
    if (hole(q).size > size + 5e-4) S.q = q; else { past.pop(); host.say('They will not give way any further from here.'); }
    most = max(most, hole(S.q).size); S.turn = 0; axis = null; hint = ''; asked = null;
    show();
  }
  // a tap goes round: free, held still, tied, free
  function tap(i) {
    remember(); calm(); S.turn = 0;
    if (S.hold.has(i)) { S.hold.delete(i); S.tie.push(i); hint = S.tie.length > 1 ? `${names(S.tie)} are tied. The slider turns them.` : `Now tap another ball twice, to tie it to ${i + 1}.`; } else if (S.tie.includes(i)) { S.tie = S.tie.filter(k => k !== i); hint = `${i + 1} is free again.`; } else { S.hold.add(i); hint = `${i + 1} is held. Tap it again to tie it instead.`; }
    show();
  }
  const ready = (hold, tie, words) => () => { remember(); S.q = ICO; S.move = -1; S.turn = 0; S.hold = new Set(hold); S.tie = tie; calm(); hint = words; show(); };
  function which(ray) {
    let best = 1e9, k = -1;
    S.q.forEach((p, i) => { const c = mul(p, 2); if (awayFrom(ray, c) < 1) { const x = hitBall(ray, c, 1), t = dot(sub(x, ray.o), ray.d); if (t < best) { best = t; k = i; } } });
    const red = hitBall(ray, [0, 0, 0], 1);
    return red && dot(sub(red, ray.o), ray.d) < best ? -1 : k;
  }
  const me = {
    view: { yaw: 20, pitch: 16 },
    baseline: 1.1,
    alt: 'Twelve numbered balls around a red one, with a pale ball in the widest gap between them.',
    knobs: [
      { label: 'Move', min: 0, max: 1, step: 0.005, play: true, loop: 'once', hide: () => S.move < 0 && S.hold.size + S.tie.length > 0, seconds: () => MOVES[S.next].seconds, get: () => (S.move < 0 ? 0 : S.t),
        set(v) { if (S.move < 0) { if (v <= 0) return; start(S.next, v); host.panel(); host.steps(); } else { S.t = v; S.q = moveAt(MOVES[S.move], v).q; } },
        text: v => (S.move < 0 ? '' : `${Math.round(100 * v)}%`) },
      { label: 'Turn', min: -180, max: 180, step: 1, unit: '\u00b0', hide: () => S.move >= 0 || S.hold.size + S.tie.length === 0, get: () => S.turn, set: v => { const was = S.move; turnBy(v); if (was >= 0) host.panel(); } },
    ],
    line() {
      if (S.move >= 0) { const m = MOVES[S.move]; return S.t >= 1 ? m.end : m.says[moveAt(m, S.t).step]; }
      if (stuck) return 'Jammed. The others have nowhere to go.';
      if (hint) return hint;
      if (asked) return asked;
      const s = hole(S.q).size;
      return held >= 0 || S.q !== ICO ? `Widest gap ${fmt(100 * s)}%, best so far ${fmt(100 * max(most, s))}%.` : 'Drag a ball, or tap it to hold it still.';
    },
    buttons: () => (S.move >= 0 ? ['Stop', 'Next'] : ['Restart', 'Widen']),
    step(d) {
      if (S.move >= 0) { host.play(false); if (d > 0) { start((S.move + 1) % MOVES.length); show(); host.play(true); } else { leave(); calm(); show(); } return; }
      if (d > 0) widen(); else { most = hole(ICO).size; put(ICO)(); }
    },
    grab(ray) {
      if (S.move >= 0) return false;
      const i = which(ray);
      if (i < 0 || S.hold.has(i)) return false; // a ball that is held stays, and the drag turns the picture
      held = i; hint = ''; asked = null; remember();
      return true;
    },
    drag(ray) {
      let g = hitBall(ray, [0, 0, 0], 2.5);
      if (!g) g = sub(mul(ray.d, -dot(ray.o, ray.d)), mul(ray.o, -1));
      g = unit(g);
      stuck = false;
      const who = S.tie.length > 1 && S.tie.includes(held) ? S.tie : [held], still = new Set([...who, ...S.hold]), others = who.length > 1 ? [] : S.tie;
      const go = (from, w) => { // the ball that is held goes towards the pointer, and what is tied to it goes along
        const to = toward(from[held], g, w), t = from.slice(), c = cross(from[held], to), s = len(c);
        for (const i of who) t[i] = i === held ? to : s < 1e-12 ? t[i] : unit(turned(t[i], mul(c, 1 / s), Math.atan2(s, dot(from[held], to))));
        return settle(t, still, WIDE, 600, null, 1, others);
      };
      for (let k = 0; k < 24 && dot(S.q[held], g) < 1 - 1e-8; k++) {
        const n = go(S.q, 0.03) || go(S.q, 0.006); // try a smaller step before giving up
        if (!n) { stuck = true; break; }
        S.q = n;
      }
      S.turn = 0; axis = null;
      most = max(most, hole(S.q).size);
    },
    drop(moved) { held = -1; stuck = false; if (!moved) past.pop(); show(); },
    press(ray) { if (S.move >= 0) return false; const i = which(ray); if (i < 0) return false; tap(i); return true; },
    save: () => ({ q: S.q.map(p => p.map(v => +v.toFixed(4))), ...(S.hold.size ? { hold: [...S.hold] } : {}), ...(S.tie.length ? { tie: S.tie } : {}), ...(S.move >= 0 ? { move: MOVES[S.move].id, t: +S.t.toFixed(3) } : {}) }),
    load(o) {
      leave(); calm(); S.turn = 0;
      const k = MOVES.findIndex(m => m.id === o.move);
      if (k >= 0) return start(k, clamp(+o.t || 0, 0, 1));
      if (o.q?.length === 12 && o.q.every(p => p?.length === 3 && p.every(v => Number.isFinite(+v)) && len(p.map(Number)) > 0.1)) { const n = settle(o.q.map(p => unit(p.map(Number)))); if (n) S.q = n; most = max(most, hole(S.q).size); }
      const some = l => (Array.isArray(l) ? [...new Set(l.filter(i => Number.isInteger(i) && i >= 0 && i < 12))] : []);
      S.hold = new Set(some(o.hold)); S.tie = some(o.tie).filter(i => !S.hold.has(i));
    },
    scene() {
      const P = [{ at: [0, 0, 0], radius: ball(1), color: 'up' }], L = [], m = S.move >= 0 ? MOVES[S.move] : null, s = m ? {} : hole(S.q), q = S.q;
      q.forEach((p, i) => { P.push({ at: mul(p, 2), radius: ball(1), color: m?.movers.length ? (m.movers.includes(i) ? (i ? 'accent' : '#d8a13a') : 'muted') : COLORS[i] }); L.push(...number(p, i)); });
      for (let i = 0; i < 12; i++) for (let j = 0; j < i; j++) if (dot(q[i], q[j]) > 0.5 - 2e-4) P.push({ at: add(q[i], q[j]), radius: ball(0.09), color: 'ink' }); // where two of them touch
      const cap = (p, a, r = 1.015) => circle(mul(p, 2 + r * cos(a)), p, r * sin(a), 48);
      for (const i of S.hold) for (const a of [0.55, 0.68]) L.push({ pts: cap(q[i], a), color: 'ink', width: 3.2 }); // held: a double ring
      for (const i of S.tie) L.push({ pts: cap(q[i], 0.62), closed: true, tube: 0.05, sides: 8, color: 'up' });
      // tied: a bar from ring to ring, from each ball to the nearest one already in the group
      S.tie.slice(1).forEach((i, k) => {
        const j = S.tie.slice(0, k + 1).sort((a, b) => dot(q[b], q[i]) - dot(q[a], q[i]))[0], on = (a, b) => add(mul(a, 2), turned(a, unit(cross(a, b)), 0.62));
        if (len(cross(q[i], q[j])) > 1e-6) L.push({ pts: [on(q[i], q[j]), on(q[j], q[i])], tube: 0.09, sides: 10, color: 'up' });
      });
      if (axis) L.push({ pts: [axis, mul(axis, 3.3)], tube: 0.05, sides: 8, color: 'ink' });
      if (s.at) {
        const c = mul(s.at, 1 + s.size);
        P.push({ at: c, radius: ball(s.size), color: '#ffffff', hollow: true });
        for (const n of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) L.push({ pts: circle(c, n, s.size, 40), color: 'ink', width: 1.4 });
      }
      return plain(P, L, [], R);
    },
    panel(el) {
      const s = hole(S.q).size, on = S.move, row = (...b) => h('div', { class: 'btns even' }, ...b);
      el.append(h('p', {}, 'Tap a ball to hold it, twice to tie it to others, three times to let it go. The slider turns what is tied, or the neighbors of a ball you hold.'),
        row(button('Tie two', ready([], [0, 8], 'A half turn makes 1 and 9 change places.')), button('Tie three', ready([], [0, 8, 1], 'A third of a turn moves each on by one.')), button('Turn five', ready([0], [], '1 is held. Turn its five neighbors.')),
          button('Let go', () => { remember(); S.hold = new Set(); S.tie = []; S.turn = 0; calm(); show(); }), button('Undo', undo)),
        h('h2', {}, 'Moves'),
        h('div', { class: 'btns even two' }, ...MOVES.map((m, k) => button(m.title, () => { start(k); show(); host.play(true); }, { 'aria-pressed': String(on === k) }))),
        h('h2', {}, 'Room for one more'),
        h('p', {}, `Widest gap ${fmt(100 * s, 1)}%, best so far ${fmt(100 * max(most, s), 1)}%. A thirteenth ball needs 100%.`),
        h('div', { class: 'btns even two' }, button('Spread evenly', put(ICO)), button('Pile of oranges', put(FCC))),
        fold('More about the moves',
          h('p', {}, 'No two balls overlap at any moment, and all twelve keep touching the red one.'),
          h('p', {}, 'Any two neighbors can be swapped like this, so the twelve can be put in any order. John Conway and Neil Sloane sketched why; a full proof is in \u201cThe twelve spheres problem\u201d by Kusner, Kusner, Lagarias and Shlosman. The five steps shown here were found by a computer search for this page.')),
        fold('More about the thirteenth ball',
          h('p', {}, 'Isaac Newton and David Gregory talked about it in 1694. The first full proof that it never fits came in 1953, from Kurt Sch\u00fctte and Bartel van der Waerden.'),
          h('p', {}, '\u201cWiden\u201d only pushes from where things stand, so a better start may end wider. A search from many random starts found nothing wider than 48.5%.')));
    },
  };
  return me;
};

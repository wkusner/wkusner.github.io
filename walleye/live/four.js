/* Four in a row in space: a 4 by 4 board of pegs, four balls high, against the computer. */
import { plain, range, h, button, buttons, awayFrom, box, floor } from './kit.js';

const N = 4, GAP = 0.52, R = 1.42, BALL = 24.5;
const id = (x, y, z) => x + 4 * z + 16 * y; // y is the height
export const LINES = (() => {
  const out = [], ok = v => v >= 0 && v < N;
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (let z = 0; z < N; z++)
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
      if (a * 9 + b * 3 + c <= 0) continue;
      if (ok(x - a) && ok(y - b) && ok(z - c)) continue; // not where the line begins
      if (ok(x + 3 * a) && ok(y + 3 * b) && ok(z + 3 * c)) out.push(range(4, k => id(x + k * a, y + k * b, z + k * c)));
    }
  return out;
})();
const THROUGH = range(64, i => LINES.filter(l => l.includes(i)));
const at = i => [((i % 4) - 1.5) * GAP, (floor(i / 16) - 1.5) * GAP + 0.06, ((floor(i / 4) % 4) - 1.5) * GAP];
export const top = (B, peg) => { for (let y = 0; y < 4; y++) if (!B[peg + 16 * y]) return peg + 16 * y; return -1; };
export const won = (B, i) => THROUGH[i].find(l => l.every(k => B[k] === B[i])) || null;
const WORTH = [0, 1, 8, 60];
const score = (B, me) => {
  let s = 0;
  for (const l of LINES) { let a = 0, b = 0; for (const k of l) if (B[k] === me) a++; else if (B[k]) b++; if (!b) s += WORTH[a] || 0; if (!a) s -= WORTH[b] || 0; }
  return s;
};
function look(B, me, deep, lo, hi) {
  let best = -1e9, any = false;
  for (const p of ORDER) {
    const i = top(B, p);
    if (i < 0) continue;
    any = true;
    B[i] = me;
    const v = won(B, i) ? 1e6 + deep : deep ? -look(B, 3 - me, deep - 1, -hi, -lo) : score(B, me);
    B[i] = 0;
    if (v > best) best = v;
    if (v > lo) lo = v;
    if (lo >= hi) break;
  }
  return any ? best : 0;
}
const ORDER = range(16, p => p).sort((a, b) => THROUGH[b].length - THROUGH[a].length);
export function choose(B, me, level, rnd = Math.random) {
  const moves = ORDER.map(p => top(B, p)).filter(i => i >= 0).map(i => {
    B[i] = me;
    let v = won(B, i) ? 1e7 : -look(B, 3 - me, level, -1e9, 1e9);
    B[i] = 0;
    return [v + rnd() * (level ? 2 : 14), i];
  });
  return moves.sort((a, b) => b[0] - a[0])[0]?.[1] ?? -1;
}
export default host => {
  const S = { log: [], level: 1, first: 1 };
  let B, end, line, aim = -1, busy = 0, ready = 0;
  const wins = [0, 0];
  const turn = () => (S.log.length % 2 ? 3 - S.first : S.first); // 1 is you, 2 the computer
  function replay() {
    B = new Array(64).fill(0); end = 0; line = null;
    S.log.forEach((i, k) => { B[i] = k % 2 ? 3 - S.first : S.first; line = won(B, i); if (line) end = B[i]; });
    if (!end && S.log.length === 64) end = 3;
  }
  function put(i) { S.log.push(i); replay(); if (end === 1 || end === 2) wins[end - 1]++; aim = -1; if (end) host.panel(); }
  function reply() {
    clearTimeout(busy);
    if (end || turn() !== 2) return;
    busy = setTimeout(() => { if (S.log.length && turn() === 1) return; put(choose(B, 2, S.level)); host.refresh(); }, 450);
  }
  const start = () => { clearTimeout(busy); S.log = []; replay(); aim = -1; host.refresh(); host.panel(); reply(); };
  const point = ray => {
    let best = 0.2, i = -1;
    for (let p = 0; p < 16; p++) {
      const t = top(B, p);
      if (t < 0) continue;
      for (let y = floor(t / 16); y < 4.5; y += 0.5) { const q = at(p); q[1] += y * GAP; const d = awayFrom(ray, q) + (y === floor(t / 16) ? 0 : 0.03); if (d < best) { best = d; i = t; } }
    }
    return i;
  };
  replay();
  const me = {
    view: { yaw: 26, pitch: 30 },
    views: [{ name: 'From above', yaw: 0, pitch: 82 }, { name: 'From the side', yaw: 0, pitch: 6 }],
    baseline: 1.15,
    alt: 'Sixteen pegs on a board, with balls of two colors on them.',
    line() {
      if (end === 1) return 'Four in a row. You win!';
      if (end === 2) return 'The computer has four in a row.';
      if (end === 3) return 'The board is full. Nobody wins.';
      if (turn() === 2) return 'The computer is thinking.';
      return S.log.length ? 'Your turn. You are red.' : 'You are red. Tap a peg to drop a ball. Four in a line wins, in any direction.';
    },
    buttons: () => [S.log.length > 1 ? 'Undo' : null, end ? 'New game' : null],
    step(d) {
      if (d > 0) return start();
      clearTimeout(busy);
      if (end === 1 || end === 2) wins[end - 1]--;
      do S.log.pop(); while (S.log.length && turn() !== 1);
      replay();
      host.panel();
      if (turn() === 2) reply();
    },
    hover(ray) { const i = end || turn() !== 1 ? -1 : point(ray); if (i === aim) return false; aim = i; return true; },
    press(ray, how) {
      if (end || turn() !== 1) return false;
      const i = point(ray);
      if (i < 0) return false;
      if (how !== 'mouse' && i !== ready) { ready = aim = i; host.say('Tap the same peg again to drop it.'); return true; } // a finger hides what it points at
      ready = -1;
      put(i);
      reply();
      return true;
    },
    enter() { reply(); },
    leave() { clearTimeout(busy); },
    save: () => S,
    load: o => { S.level = +o.level || 0; S.first = o.first === 2 ? 2 : 1; S.log = (o.log || []).filter(i => i >= 0 && i < 64).slice(0, 64); replay(); },
    scene() {
      const P = [], L = [], y0 = -1.5 * GAP - 0.17, e = 2 * GAP;
      B.forEach((v, i) => { if (v) P.push({ at: at(i), radius: line?.includes(i) ? BALL * 1.12 : BALL, color: v === 1 ? 'up' : 'low' }); });
      if (aim >= 0) P.push({ at: at(aim), radius: BALL, color: 'up', hollow: true });
      const last = S.log[S.log.length - 1];
      if (last !== undefined && !end) P.push({ at: [at(last)[0], at(last)[1] + 0.215, at(last)[2]], radius: 4, color: 'ink' });
      for (let p = 0; p < 16; p++) { const q = at(p); L.push({ pts: [[q[0], y0, q[2]], [q[0], 1.5 * GAP + 0.3, q[2]]], color: aim >= 0 && aim % 16 === p ? 'up' : 'muted', width: aim >= 0 && aim % 16 === p ? 4 : 3 }); }
      if (line) L.push({ pts: [at(line[0]), at(line[3])], color: 'ink', width: 5 });
      return plain(P, L, [box([-e, y0 - 0.08, -e], [e, y0, e], { color: '#c9a45c', back: '#c9a45c' })], R);
    },
    panel(el) {
      const lv = h('select', { 'aria-label': 'How well the computer plays', onchange: () => { S.level = +lv.value; } }, ...['Easy', 'Medium', 'Hard'].map((t, i) => h('option', { value: String(i) }, t)));
      lv.value = String(S.level);
      el.append(h('h2', {}, `You ${wins[0]}, computer ${wins[1]}`),
        h('label', {}, 'How well the computer plays', lv),
        buttons(button('New game', start), button(S.first === 1 ? 'Let the computer start' : 'Let me start', () => { S.first = 3 - S.first; start(); })),
        h('p', {}, 'A ball falls to the lowest free place on its peg. There are 76 ways to get four in a line: along the board, up a peg, and slanting through all the levels at once.'),
        h('p', { class: 'muted' }, 'The slanting lines are the ones people miss on a flat picture. The dot marks the last ball played.'));
    },
  };
  return me;
};

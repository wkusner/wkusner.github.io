// Bogodoku: a word game of letter cubes inside letter cubes.
// Code MIT. Word list: ENABLE (public domain), see words-LICENSE.txt.
'use strict';

/* ---------- words ---------- */

let WORDS = [];            // sorted, lowercase, 3..16 letters
let WSET = new Set();

function loadWords(text) {
  WORDS = text.split('\n').filter(Boolean);
  WSET = new Set(WORDS);
}

// true if some word starts with p (binary search on the sorted list)
function hasPrefix(p) {
  let lo = 0, hi = WORDS.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (WORDS[mid] < p) lo = mid + 1; else hi = mid;
  }
  return lo < WORDS.length && WORDS[lo].startsWith(p);
}

function neighbours(i, n) {
  const r = Math.floor(i / n), c = i % n, out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
  }
  return out;
}

// letters: array of n*n strings ('' or null for a blank cube); returns Map word -> path
function solve(letters, n) {
  const found = new Map();
  const used = new Array(n * n).fill(false);
  const path = [];
  function go(i, s) {
    const t = letters[i];
    if (!t) return;
    s += t;
    if (!hasPrefix(s)) return;
    used[i] = true; path.push(i);
    if (s.length >= 3 && WSET.has(s) && !found.has(s)) found.set(s, path.slice());
    for (const j of neighbours(i, n)) if (!used[j]) go(j, s);
    used[i] = false; path.pop();
  }
  for (let i = 0; i < n * n; i++) go(i, '');
  return found;
}

// find a path on the board that spells word (typed input); null if none
function pathFor(word, letters, n) {
  const used = new Array(n * n).fill(false);
  const path = [];
  function go(i, k) {
    const t = letters[i];
    if (!t || used[i] || !word.startsWith(t, k)) return false;
    used[i] = true; path.push(i);
    const k2 = k + t.length;
    if (k2 === word.length) return true;
    for (const j of neighbours(i, n)) if (go(j, k2)) return true;
    used[i] = false; path.pop();
    return false;
  }
  for (let i = 0; i < n * n; i++) if (go(i, 0)) return path;
  return null;
}

/* ---------- scoring ---------- */

const POINTS = [0, 0, 0, 1, 2, 3, 5, 8];   // by length; 8+ letters: 13
function points(word) { return word.length >= 8 ? 13 : POINTS[word.length]; }
// a word on a board h levels above the dice is worth 3^h times as much
function weight(h) { return Math.pow(3, h); }

/* ---------- dice ---------- */

function rng(seed) {            // mulberry32
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VOWELS = { a: 9, e: 12, i: 8, o: 8, u: 4 };
const CONSONANTS = { b: 2, c: 3, d: 4, f: 2, g: 3, h: 3, j: 0.5, k: 1, l: 5, m: 3, n: 7,
  p: 3, qu: 0.6, r: 7, s: 7, t: 8, v: 1.2, w: 1.5, x: 0.5, y: 2, z: 0.4 };

function pick(table, r) {
  const keys = Object.keys(table);
  let total = 0; for (const k of keys) total += table[k];
  let x = r() * total;
  for (const k of keys) { x -= table[k]; if (x < 0) return k; }
  return keys[keys.length - 1];
}

// roll an n×n tray of dice that has enough words to be worth opening
function rollTray(n, r) {
  let best = null, bestScore = -1;
  for (let tries = 0; tries < 300; tries++) {
    const cells = n * n;
    const v = n === 3 ? 3 + Math.floor(r() * 2) : Math.round(cells * 0.38) + Math.floor(r() * 2);
    const letters = [];
    for (let i = 0; i < cells; i++) letters.push(i < v ? pick(VOWELS, r) : pick(CONSONANTS, r));
    for (let i = cells - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [letters[i], letters[j]] = [letters[j], letters[i]]; }
    const words = solve(letters, n);
    const starts = new Set([...words.keys()].map(firstTile));
    const mid = centre(n).map(i => letters[i]);
    const midOk = mid.some(t => t in VOWELS) && mid.some(t => !(t in VOWELS));
    const hub = letters[centre(n)[0]];      // the middle die is where words jump, so keep it friendly
    const hubOk = hub in VOWELS || 'rstlnd'.includes(hub);
    const enough = n === 3 ? (words.size >= 6 && starts.size >= 3 && hubOk) : (words.size >= 30 && midOk);
    const score = words.size + 4 * starts.size;
    if (score > bestScore) { best = letters; bestScore = score; }
    if (enough) return letters;
  }
  return best;
}

// the middle four cubes of an even board (the middle one of an odd board)
function centre(n) {
  if (n % 2) { const m = (n - 1) / 2; return [m * n + m]; }
  const a = n / 2 - 1, b = n / 2;
  return [a * n + a, a * n + b, b * n + a, b * n + b];
}

function firstTile(word) { return word.startsWith('qu') ? 'qu' : word[0]; }
function show(t) { return t === 'qu' ? 'Qu' : t.toUpperCase(); }

/* ---------- the nested board ---------- */

// A cube is either a die (leaf: its letter is rolled) or holds a board of
// cubes. A board-cube shows the first letter of one word found on its board.
function makeCube(sizes, depth, r, parent, index) {
  const cube = { parent, index, depth, letter: null, found: new Map(), secret: -1, out: [] };
  if (depth === sizes.length) { cube.die = true; return cube; }
  const n = sizes[depth];
  cube.n = n;
  cube.children = [];
  if (depth === sizes.length - 1) {
    const letters = rollTray(n, r);
    for (let i = 0; i < n * n; i++) cube.children.push({ parent: cube, index: i, die: true, letter: letters[i] });
  } else {
    for (let i = 0; i < n * n; i++) cube.children.push(makeCube(sizes, depth + 1, r, cube, i));
    hideFaces(cube, sizes, r);
  }
  return cube;
}

// The letter a cube will show once its face is found.
function secretLetter(c) { return c.die ? (c.letter || c.truth) : secretLetter(c.children[c.secret]); }

// Each cube on this board hides its face behind one of its middle four.
// With the doku rule, the hidden faces never repeat a letter in a row or
// column, so found faces help you work out the rest.
function hideFaces(board, sizes, r) {
  const kids = board.children, n = board.n;
  const options = () => kids.map(c => shuffle(faceCells(c.n), r));
  if (!G.doku) { options().forEach((o, j) => { kids[j].secret = o[0]; }); return; }
  for (let attempt = 0; attempt < 60; attempt++) {
    const opts = options(), pick = new Array(kids.length).fill(-1);
    let steps = 0;
    const fits = (j, t) => {
      const rr = Math.floor(j / n), cc = j % n;
      for (let k = 0; k < j; k++) if (secretLetter(kids[k].children[pick[k]]) === t && (Math.floor(k / n) === rr || k % n === cc)) return false;
      return true;
    };
    const go = j => {
      if (j === kids.length) return true;
      if (++steps > 4000) return false;
      for (const o of opts[j]) {
        if (fits(j, secretLetter(kids[j].children[o]))) { pick[j] = o; if (go(j + 1)) return true; }
      }
      return false;
    };
    if (go(0)) { pick.forEach((o, j) => { kids[j].secret = o; }); return; }
    if (board.sudoku) continue;
    // no way to hide them: roll one cube again and retry
    const j = Math.floor(r() * kids.length);
    kids[j] = makeCube(sizes, board.depth + 1, r, board, j);
  }
  kids.forEach(c => { c.secret = 0; });   // give up on the rule (never seen)
}

// any die of a cube may hide its face
function faceCells(n) { return [...Array(n * n).keys()]; }

function shuffle(a, r) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const MODES = {
  shallow: { sizes: [4], label: 'Shallow', minutes: 3 },
  doku: { sizes: [3, 3], label: '3×3 in 3×3', minutes: 6, flat: true },
  cube: { shape: 'cube', label: 'Cube', minutes: 4 },
  hyper: { shape: 'hyper', label: 'Hypercube', minutes: 8 },
  twisty: { shape: 'twisty', label: 'Twisty cube', minutes: 6 },
  sudoku: { sizes: [3, 3], label: 'Full sudoku', minutes: 15, flat: true, sudoku: true },
  nested: { sizes: [4, 3], label: '3×3 in 4×4', minutes: 10, flat: true },
  deep: { sizes: [3, 3, 3], label: 'Deep', minutes: 15 },
  // new modes go last: a mode's place in this list seeds its boards, so shared links keep working
  corner: { shape: 'corner', label: 'Corner cube', minutes: 6 },
};

const G = {
  mode: 'nested', seed: 0, root: null, view: null, score: 0,
  endsAt: 0, timed: true, doku: false, over: false, sel: [], tapMode: false, timer: null,
  flat: false, guessing: false, autoTurn: true, stereo: '', log: [], jumps: new Set(),
};

function heightOf(board) {           // levels above the dice
  let h = 0, c = board;
  while (!c.children[0].die) { c = c.children[0]; h++; }
  return h;
}
function lettersOf(board) { return board.children.map(c => c.letter); }
function pathName(board) {
  const parts = [];
  for (let c = board; c.parent; c = c.parent) parts.unshift(cellName(c.index, c.parent.n));
  return parts;
}
function cellName(i, n) { return 'ABCD'[i % n] + (Math.floor(i / n) + 1); }

function allBoards(c = G.root, out = []) {
  if (c.die) return out;
  out.push(c);
  for (const k of c.children) allBoards(k, out);
  return out;
}


/* ---------- full sudoku ---------- */

// Nine different letters, each once in every cube, row and column of the
// 9×9. Some dice start hidden; work them out like a sudoku to use them.
function makeSudoku(r) {
  const pool = WORDS.filter(w => w.length === 9 && new Set(w).size === 9 && !/[jqxz]/.test(w) &&
    (w.match(/[aeiou]/g) || []).length >= 3);
  const key = pool[Math.floor(r() * pool.length)];
  const letters = shuffle(key.split(''), r);
  // a solved grid: the standard pattern, shuffled within its symmetries
  const bands = shuffle([0, 1, 2], r), stacks = shuffle([0, 1, 2], r);
  const rows = [], cols = [];
  for (const b of bands) for (const k of shuffle([0, 1, 2], r)) rows.push(b * 3 + k);
  for (const s of stacks) for (const k of shuffle([0, 1, 2], r)) cols.push(s * 3 + k);
  const grid = [];
  for (let R = 0; R < 9; R++) for (let C = 0; C < 9; C++) {
    const rr = rows[R], cc = cols[C];
    grid.push((rr * 3 + Math.floor(rr / 3) + cc) % 9);
  }
  // hide dice while the answer stays the only one
  const shown = new Array(81).fill(true);
  for (const f of shuffle([...Array(81).keys()], r)) {
    shown[f] = false;
    if (countSolutions(grid.map((v, i) => shown[i] ? v : -1), 2) !== 1) shown[f] = true;
    if (shown.filter(x => !x).length >= 30) break;
  }
  const root = { parent: null, index: 0, depth: 0, letter: null, found: new Map(), secret: -1, out: [], n: 3, children: [], sudoku: true, key };
  for (let box = 0; box < 9; box++) {
    const cube = { parent: root, index: box, depth: 1, letter: null, found: new Map(), secret: -1, out: [], n: 3, children: [] };
    for (let local = 0; local < 9; local++) {
      const R = Math.floor(box / 3) * 3 + Math.floor(local / 3), C = (box % 3) * 3 + local % 3;
      const t = letters[grid[R * 9 + C]];
      cube.children.push({ parent: cube, index: local, die: true, truth: t, letter: shown[R * 9 + C] ? t : null, wrong: [] });
    }
    root.children.push(cube);
  }
  hideFaces(root, [3, 3], r);
  return root;
}

// number of ways to finish a 9×9 sudoku (values 0..8, -1 empty), up to limit
function countSolutions(g, limit) {
  g = g.slice();
  let count = 0;
  const ok = (f, v) => {
    const R = Math.floor(f / 9), C = f % 9, bR = R - R % 3, bC = C - C % 3;
    for (let k = 0; k < 9; k++) {
      if (g[R * 9 + k] === v || g[k * 9 + C] === v) return false;
      if (g[(bR + Math.floor(k / 3)) * 9 + bC + k % 3] === v) return false;
    }
    return true;
  };
  (function go() {
    if (count >= limit) return;
    let best = -1, bestOpts = null;
    for (let f = 0; f < 81; f++) if (g[f] < 0) {
      const opts = [];
      for (let v = 0; v < 9; v++) if (ok(f, v)) opts.push(v);
      if (!bestOpts || opts.length < bestOpts.length) { best = f; bestOpts = opts; if (!opts.length) break; }
    }
    if (best < 0) { count++; return; }
    for (const v of bestOpts) { g[best] = v; go(); g[best] = -1; if (count >= limit) return; }
  })();
  return count;
}

// fill in a hidden die
function fillIn(f, t) {
  const S = surface(), c = S.cells[f], die = c.board.children[c.local];
  if (G.over || die.letter) return;
  if (t === die.truth) {
    die.letter = t;
    G.score += 3;
    let msg = show(t) + ' it is. +3';
    if (allBoards().every(b => b === G.root || b.children.every(d => d.letter))) { G.score += 50; msg += ' · the sudoku is solved! +50'; }
    G.pending = -1;
    say(msg, 'good');
  } else {
    if (!die.wrong.includes(t)) die.wrong.push(t);
    G.score = Math.max(0, G.score - 2);
    say('Not ' + show(t) + '. −2', 'bad');
  }
  render(null, t === die.truth ? [f] : null);
}

/* ---------- shapes: cube, hypercube, twisty cube ---------- */

// A shape is one board of dice with its own idea of touching, drawn as
// blocks on a grid. `place` gives each die its grid row and column.
function makeShape(kind, r) {
  const sh = { kind, dice: [] };
  const roll = n => {
    const v = Math.round(n * 0.4);
    const L = [];
    for (let i = 0; i < n; i++) L.push(i < v ? pick(VOWELS, r) : pick(CONSONANTS, r));
    return shuffle(L, r);
  };
  if (kind === 'cube') {                       // 3×3×3, touching through space
    for (let z = 0; z < 3; z++) for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) sh.dice.push({ p: [x, y, z] });
    sh.touch = (a, b) => a.p.every((v, k) => Math.abs(v - b.p[k]) <= 1);
    sh.place = d => ({ row: d.p[1], col: d.p[2] * 4 + d.p[0] });
    sh.rows = 3; sh.cols = 11; sh.blocks = ['top layer', 'middle layer', 'bottom layer'];
  } else if (kind === 'hyper') {               // 3×3×3×3: slices of slices
    for (let w = 0; w < 3; w++) for (let z = 0; z < 3; z++) for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) sh.dice.push({ p: [x, y, z, w] });
    sh.touch = (a, b) => {
      const d = a.p.map((v, k) => Math.abs(v - b.p[k]));
      if (d[2] === 0 && d[3] === 0) return d[0] <= 1 && d[1] <= 1;        // same slice: as usual
      return d[0] === 0 && d[1] === 0 && d[2] + d[3] === 1;               // same spot, next slice
    };
    sh.place = d => ({ row: d.p[3] * 4 + d.p[1], col: d.p[2] * 4 + d.p[0] });
    sh.rows = 11; sh.cols = 11;
  } else {                                     // twisty cube (flat or from a corner): 54 stickers
    const axes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const n of axes) {
      const k = n.findIndex(v => v), o = [0, 1, 2].filter(j => j !== k);
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
        const p = [0, 0, 0]; p[k] = 1.5 * n[k]; p[o[0]] = a; p[o[1]] = b;
        sh.dice.push({ p, n: n.slice() });
      }
    }
    sh.touch = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) < 1.42;
    sh.place = d => {
      const [x, y, z] = d.p, [nx, ny, nz] = d.n;
      if (nz > 0) return { row: 4 + 1 - y, col: 4 + x + 1 };          // front
      if (nx > 0) return { row: 4 + 1 - y, col: 8 + 1 - z };          // right
      if (nz < 0) return { row: 4 + 1 - y, col: 12 + 1 - x };         // back
      if (nx < 0) return { row: 4 + 1 - y, col: z + 1 };              // left
      if (ny > 0) return { row: z + 1, col: 4 + x + 1 };              // top
      return { row: 8 + 1 - z, col: 4 + x + 1 };                      // bottom
    };
    sh.rows = 11; sh.cols = 15;
  }
  const letters = roll(sh.dice.length);
  sh.dice.forEach((d, i) => { d.letter = letters[i]; });
  sh.root = { parent: null, index: 0, depth: 0, letter: null, found: new Map(), secret: -1, out: [], n: 0,
    children: sh.dice.map((d, i) => ({ die: true, index: i, letter: d.letter })) };
  linkShape(sh);
  return sh;
}

function linkShape(sh) {
  sh.adj = sh.dice.map(a => sh.dice.map((b, j) => j).filter(j => sh.dice[j] !== a && sh.touch(a, sh.dice[j])));
}

// turn one face of the twisty cube a quarter turn clockwise (as seen from it)
function twist(axis, side, times = 1) {
  const sh = G.shape;
  const moved = new Set();
  for (let t = 0; t < times; t++) turnFace(sh, axis, side).forEach(i => moved.add(i));
  linkShape(sh);
  G.sel = [];
  G.twists = (G.twists || 0) + 1;
  render(null, [...moved]);
}

// turn the whole cube a quarter turn about an axis
function spin(axis, side) {
  const sh = G.shape;
  const moved = turnFace(sh, axis, side, true);
  linkShape(sh);
  G.sel = [];
  render(null, moved);
}

function turnFace(sh, axis, side, whole) {
  const turn = v => {          // a quarter turn about +axis, right-handed, then flipped for clockwise
    const [x, y, z] = v, s = -side;
    if (axis === 0) return [x, -s * z, s * y];
    if (axis === 1) return [s * z, y, -s * x];
    return [-s * y, s * x, z];
  };
  const moved = [];
  sh.dice.forEach((d, i) => {
    if (whole || side * d.p[axis] > 0.5) { d.p = turn(d.p); d.n = turn(d.n); moved.push(i); }
  });
  return moved;
}

// On the twisty cube a found word turns the face its last letter is on:
// 3 letters a quarter turn, 4 a half turn, 5 three quarters, 6 a quarter...
function wordTurn(path, word) {
  const d = G.shape.dice[path[path.length - 1]];
  const axis = d.n.findIndex(v => v), side = Math.sign(d.n[axis]);
  const times = ((word.length - 3) % 3) + 1;
  const names = G.shape.kind === 'corner' ? { '1,1': 'top', '2,1': 'left face', '0,1': 'right face' } :
    { '1,1': 'top', '1,-1': 'bottom', '2,1': 'front', '2,-1': 'back', '0,1': 'right', '0,-1': 'left' };
  twist(axis, side, times);
  return ' · the ' + names[axis + ',' + side] + ' turns ' + ['a quarter', 'a half', 'three quarters'][times - 1];
}

/* ---------- surfaces: what is on screen to spell on ---------- */

// A surface is the grid on screen: either one board of cubes (zoomed
// view), or every die of a two-level game laid out at once (dice view),
// where a word may jump from the middle die of a cube to the middle die
// of a cube touching it.
function surface() {
  if (G.shape && G.shape.kind === 'corner') {
    // only the three faces seen from the (+,+,+) corner can be used
    const sh = G.shape;
    const vis = sh.dice.map((d, i) => i).filter(i => { const n = sh.dice[i].n; return n[0] + n[1] + n[2] > 0; });
    const at = new Map(vis.map((j, k) => [j, k]));
    return { shape: true, corner: true, n: vis.length, vis, letters: vis.map(j => sh.dice[j].letter),
      cells: vis.map(j => ({ board: sh.root, local: j })), adj: k => sh.adj[vis[k]].filter(j => at.has(j)).map(j => at.get(j)) };
  }
  if (G.shape) {
    const sh = G.shape;
    return { shape: true, n: sh.dice.length, letters: sh.dice.map(d => d.letter),
      cells: sh.dice.map((d, i) => ({ board: sh.root, local: i, ...sh.place(d) })), adj: i => sh.adj[i] };
  }
  if (G.flat) {
    const root = G.root, O = root.n, I = root.children[0].n, N = O * I;
    const hub = centre(I)[0];
    const cells = [], letters = [];
    for (let f = 0; f < N * N; f++) {
      const R = Math.floor(Math.floor(f / N) / I), C = Math.floor((f % N) / I);
      const r = Math.floor(f / N) % I, c = (f % N) % I;
      const board = root.children[R * O + C], local = r * I + c;
      cells.push({ board, local, box: R * O + C, row: Math.floor(f / N), col: f % N });
      letters.push(board.children[local].letter);
    }
    const flatOf = (box, local) => {
      const R = Math.floor(box / O), C = box % O, r = Math.floor(local / I), c = local % I;
      return (R * I + r) * N + (C * I + c);
    };
    const adj = f => {
      const { box, local } = cells[f];
      const out = neighbours(local, I).map(l => flatOf(box, l));
      if (local === hub) for (const b of neighbours(box, O)) out.push(flatOf(b, hub));
      return out;
    };
    return { flat: true, n: N, O, I, cells, letters, adj, hub };
  }
  const b = G.view;
  return { flat: false, n: b.n, cells: b.children.map((k, i) => ({ board: b, local: i })),
    letters: lettersOf(b), adj: i => neighbours(i, b.n) };
}

// every word on a surface, jumps included: Map word -> path
function solveSurface(S) {
  const found = new Map(), used = new Set(), path = [];
  function go(i, w) {
    const t = S.letters[i];
    if (!t) return;
    w += t;
    if (!hasPrefix(w)) return;
    used.add(i); path.push(i);
    if (w.length >= 3 && WSET.has(w) && !found.has(w)) found.set(w, path.slice());
    for (const j of S.adj(i)) if (!used.has(j)) go(j, w);
    used.delete(i); path.pop();
  }
  for (let i = 0; i < S.letters.length; i++) go(i, '');
  return found;
}

// find a path on the surface that spells word (typed input); null if none
function pathFor(word, S) {
  const used = new Set(), path = [];
  function go(i, k) {
    const t = S.letters[i];
    if (!t || used.has(i) || !word.startsWith(t, k)) return false;
    used.add(i); path.push(i);
    const k2 = k + t.length;
    if (k2 === word.length) return true;
    for (const j of S.adj(i)) if (go(j, k2)) return true;
    used.delete(i); path.pop();
    return false;
  }
  for (let i = 0; i < S.letters.length; i++) if (go(i, 0)) return path;
  return null;
}

/* ---------- game flow ---------- */

function newGame(mode, seed) {
  G.mode = mode;
  G.seed = seed >>> 0;
  const r = rng(G.seed ^ (Object.keys(MODES).indexOf(mode) * 0x9E3779B9) ^ (G.doku ? 0x5bd1e995 : 0));
  G.shape = MODES[mode].shape ? makeShape(MODES[mode].shape, r) : null;
  G.twists = 0;
  G.root = G.shape ? G.shape.root : MODES[mode].sudoku ? makeSudoku(r) : makeCube(MODES[mode].sizes, 0, r, null, 0);
  G.pending = -1;
  G.view = G.root;
  G.flat = !!MODES[mode].flat;
  G.score = 0;
  G.over = false;
  G.sel = [];
  G.log = [];
  G.jumps = new Set();
  G.guessing = false;
  G.endsAt = Date.now() + MODES[mode].minutes * 60000;
  const u = new URL(location.href);
  u.searchParams.set('mode', mode); u.searchParams.set('seed', G.seed.toString(36));
  if (G.doku) u.searchParams.set('doku', ''); else u.searchParams.delete('doku');
  try { history.replaceState(null, '', u); } catch (e) { /* some frames refuse */ }
  $('#results').hidden = true;
  render(null);
  tick();
}

// try the selected path on the current surface
function submit(path) {
  const S = surface();
  const cells = path.map(i => S.cells[i]);
  const word = path.map(i => S.letters[i]).join('');
  if (word.length < 3) return say('Too short', 'bad');
  if (!WSET.has(word)) return say(show(word[0]) + word.slice(1) + ' is not in the list', 'bad');
  const boards = new Set(cells.map(c => c.board));
  let msg;
  if (boards.size === 1) {
    const board = cells[0].board;
    if (board.found.has(word)) return say('Already found', 'old');
    const p = points(word) * weight(heightOf(board));
    board.found.set(word, cells.map(c => c.local));
    G.score += p;
    msg = word.toUpperCase() + ' +' + p;
    msg += probe(board, cells[0].local);
    if (G.shape && (G.shape.kind === 'twisty' || G.shape.kind === 'corner') && G.autoTurn) {
      G.log.push(word);
      msg += wordTurn(path, word);
      say(msg, 'good');
      return true;
    }
  } else {
    // a word that jumps between cubes counts double
    if (G.jumps.has(word)) return say('Already found', 'old');
    G.jumps.add(word);
    const p = 2 * points(word) * weight(heightOf(cells[0].board));
    G.score += p;
    msg = word.toUpperCase() + ' jumps ' + boards.size + ' cubes +' + p;
    msg += probe(cells[0].board, cells[0].local);
  }
  G.log.push(word);
  say(msg, 'good');
  render(null, path);
  return true;
}

// a word that starts on a cube's hidden die reveals its face;
// starting anywhere else crosses that die out
function probe(board, first) {
  if (!board.parent || board.letter !== null) return '';
  if (first === board.secret) { reveal(board); return ' · ' + where(board) + ' shows ' + show(board.letter) + '!'; }
  if (!board.out.includes(first)) board.out.push(first);
  return '';
}

function where(board) { return 'cube ' + pathName(board).join('›'); }

function reveal(board) {
  board.letter = board.children[board.secret].letter;
}

// guess a hidden face: right earns a bonus, wrong costs a little
function guess(board, i) {
  if (G.over || !board.parent) return;
  if (board.letter !== null) return say(where(board) + ' already shows ' + show(board.letter), 'old');
  if (board.out.includes(i)) return say('That one is crossed out', 'old');
  if (!board.children[i].letter) return say('That cube has no face yet', 'old');
  const h = heightOf(board) + 1;
  if (i === board.secret) {
    reveal(board);
    G.score += 5 * weight(h);
    say('Right: ' + where(board) + ' shows ' + show(board.letter) + '. +' + 5 * weight(h), 'good');
  } else {
    board.out.push(i);
    G.score = Math.max(0, G.score - 2 * weight(h));
    say('Not that one. −' + 2 * weight(h), 'bad');
  }
  render(null);
}

function zoomIn(i) {
  const cube = G.view.children[i];
  if (cube.die) return;
  const cell = cellEls()[i];
  G.view = cube;
  G.sel = [];
  render(cell.getBoundingClientRect());
}

function zoomOut() {
  if (!G.view.parent) return;
  const from = G.view.index;
  G.view = G.view.parent;
  G.sel = [];
  render('out', null, from);
}

// two-level games: switch between all the dice and the faces
function toggleView(box) {
  G.sel = []; G.tapMode = false;
  G.flat = !G.flat;
  G.view = G.root;
  render(null);
  if (G.flat && box !== undefined) {
    const S = surface();
    S.cells.forEach((c, f) => { if (c.box === box) cellsOf(f).forEach(e => e.classList.add('flash')); });
  }
}

function endGame() {
  if (G.over) return;
  G.over = true;
  G.guessing = false;
  clearTimeout(G.timer);
  const boards = G.shape ? [] : allBoards();
  let missed = [];
  if (G.shape) for (const [w] of solveSurface(surface())) if (!G.root.found.has(w)) missed.push({ w, b: G.root });
  for (const b of boards) {
    const all = solve(lettersOf(b), b.n);
    for (const [w] of all) if (!b.found.has(w)) missed.push({ w, b });
  }
  missed.sort((a, b) => b.w.length - a.w.length || (a.w < b.w ? -1 : 1));
  const top = G.root;
  const topAll = G.shape ? new Map() : solve(lettersOf(top), top.n);
  const res = $('#results-body');
  res.innerHTML = '';
  let best = 0;
  try { best = Number(localStorage.getItem('bogodoku-best-' + G.mode) || 0);
    if (G.score > best) localStorage.setItem('bogodoku-best-' + G.mode, G.score); } catch (e) { /* no storage */ }
  res.append(
    el('p', { class: 'big' }, G.score + ' points'),
    el('p', {}, `${G.log.length} words found` + (G.jumps.size ? `, ${G.jumps.size} of them jumping` : '') +
      (G.score > best ? ' · a new best' : ` · best ${best}`)),
  );
  if (top.sudoku) res.append(el('p', {}, 'The nine letters spell ' + top.key.toUpperCase() + '.'));
  if (G.shape && G.twists) res.append(el('p', {}, `${G.twists} turns.`));
  if (!top.children[0].die) {
    const faces = top.children.filter(c => c.letter).length;
    res.append(el('p', {}, `${faces} of ${top.children.length} cubes had their face found. With those faces the big board held ${topAll.size} words; you found ${top.found.size}.`));
  }
  if (missed.length) {
    res.append(el('h3', {}, 'Longest words you passed by'));
    const ul = el('ul', { class: 'missed' });
    for (const m of missed.slice(0, 24)) {
      const nm = pathName(m.b).join(' › ') || 'big board';
      ul.append(el('li', {}, el('b', {}, m.w), ' ', el('span', {}, nm)));
    }
    res.append(ul);
  }
  // show every hidden face now
  for (const b of boards) {
    if (b.parent && b.letter === null) { b.letter = secretLetter(b.children[b.secret]); b.late = true; }
    if (top.sudoku && b.parent) for (const d of b.children) if (!d.letter) { d.letter = d.truth; d.late = true; }
  }
  G.pending = -1;
  $('#results').hidden = false;
  render(null);
}

function tick() {
  clearTimeout(G.timer);
  if (G.over) return;
  const t = $('#clock');
  if (!G.timed) { t.textContent = '∞'; return; }
  const left = Math.max(0, G.endsAt - Date.now());
  const s = Math.ceil(left / 1000);
  t.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  t.classList.toggle('low', s <= 30);
  if (left <= 0) return endGame();
  G.timer = setTimeout(tick, 250);
}

/* ---------- drawing ---------- */

function $(q) { return document.querySelector(q); }
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  for (const k of kids) e.append(k);
  return e;
}
function cellEls() { return $('#board').querySelectorAll('.cube'); }
function cellsOf(i) { return $('#board').querySelectorAll(`[data-i="${i}"]`); }

// the corner cube, drawn in SVG from the (+,+,+) corner; yaw turns it a
// little for one eye of a stereo pair
function cornerSvg(S, yaw) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-3.1 -3.3 6.2 6.6');
  svg.setAttribute('class', 'cornerpic');
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const proj = ([x, y, z]) => {
    const X = x * cy + z * sy, Z = -x * sy + z * cy;        // turn about the vertical
    return [(X - Z) * 0.866, -y + (X + Z) * 0.5];
  };
  const sh = G.shape;
  S.vis.forEach((j, k) => {
    const d = sh.dice[j], ax = d.n.findIndex(v => v);
    const [u, w] = [0, 1, 2].filter(a => a !== ax);
    const corner = (a, b) => { const p = d.p.slice(); p[u] += a * 0.45; p[w] += b * 0.45; return proj(p); };
    const pts = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'cube st f' + ax);
    g.setAttribute('data-i', k);
    const poly = document.createElementNS(NS, 'polygon');
    poly.setAttribute('points', pts.map(p => p.map(v => v.toFixed(3)).join(',')).join(' '));
    const c = proj(d.p);
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', c[0].toFixed(3)); t.setAttribute('y', (c[1] + 0.2).toFixed(3));
    t.textContent = show(d.letter);
    g.append(poly, t);
    svg.append(g);
  });
  return svg;
}

let sayTimer = null;
function say(text, kind) {
  const m = $('#msg');
  m.textContent = text;
  m.className = kind || '';
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => { m.textContent = ''; m.className = ''; }, 2800);
  return false;
}

function dieEl(letter) {
  const d = el('div', { class: 'cube die', role: 'button' });
  d.append(el('span', { class: 'face' }, show(letter)));
  d.setAttribute('aria-label', 'die ' + show(letter));
  return d;
}

function nestEl(c) {
  const d = el('div', { class: 'cube nest', role: 'button' });
  const mini = el('div', { class: 'mini', style: `--m:${c.n}` });
  for (const [j, k] of c.children.entries()) {
    const s = el('span', {}, k.letter ? show(k.letter) : '');
    if (!k.die) s.classList.add(k.letter ? 'set' : 'unset');
    if (c.out.includes(j)) s.classList.add('out');
    if (c.letter && j === c.secret) s.classList.add('shown');
    mini.append(s);
  }
  d.append(mini);
  if (c.letter) {
    d.classList.add('has');
    if (c.late) d.classList.add('late');
    d.append(el('span', { class: 'face' }, show(c.letter)));
    d.setAttribute('aria-label', 'cube showing ' + show(c.letter) + '; tap to open');
  } else {
    d.append(el('span', { class: 'q' }, '?'));
    d.setAttribute('aria-label', 'cube with a hidden face; tap to open');
  }
  return d;
}

function render(anim, flash, fromIndex) {
  const S = surface();
  const b = G.view;
  const board = $('#board');
  board.innerHTML = '';
  board.style.gridTemplateColumns = '';
  board.style.gridTemplateRows = '';
  board.style.aspectRatio = '';
  if (S.corner) {
    board.className = 'board corner' + (G.stereo ? ' stereo' : '');
    board.style.aspectRatio = G.stereo ? '2 / 1' : '1 / 1';
    // cross-eyed: the left picture is what the right eye sees
    const eyes = !G.stereo ? [0] : G.stereo === 'cross' ? [1, -1] : [-1, 1];
    for (const eye of eyes) board.append(cornerSvg(S, eye * 0.07));
  } else if (S.shape) {
    const sh = G.shape;
    board.className = 'board shape k-' + sh.kind;
    board.style.setProperty('--n', Math.max(sh.rows, sh.cols) * 0.8);
    const tracks = (n) => Array.from({ length: n }, (_, k) => (k % 4 === 3 ? 'var(--gut)' : 'minmax(0, 1fr)')).join(' ');
    board.style.gridTemplateColumns = tracks(sh.cols);
    board.style.gridTemplateRows = tracks(sh.rows);
    board.style.aspectRatio = sh.cols + ' / ' + sh.rows;
    S.cells.forEach((c, f) => {
      const d = dieEl(S.letters[f]);
      d.style.gridColumn = String(c.col + 1);
      d.style.gridRow = String(c.row + 1);
      board.append(d);
    });
  } else if (S.flat) {
    // every die at once, with a gutter between cubes
    board.className = 'board flat';
    board.style.setProperty('--n', S.n);
    const track = Array.from({ length: S.O }, () => `repeat(${S.I}, minmax(0, 1fr))`).join(' var(--gut) ');
    board.style.gridTemplateColumns = track;
    board.style.gridTemplateRows = track;
    S.cells.forEach((c, f) => {
      const d = S.letters[f] ? dieEl(S.letters[f]) : el('div', { class: 'cube die blank', role: 'button', 'aria-label': 'hidden die; tap to fill in' });
      if (!S.letters[f] && G.pending === f) d.classList.add('pending');
      d.style.gridColumn = String(c.col + Math.floor(c.col / S.I) + 1);
      d.style.gridRow = String(c.row + Math.floor(c.row / S.I) + 1);
      if (c.local === S.hub) d.classList.add('hub');
      if (c.board.out.includes(c.local)) d.classList.add('out');
      if (c.board.letter && c.board.secret === c.local) d.classList.add(c.board.late ? 'shown late' : 'shown');
      board.append(d);
    });
  } else {
    board.className = 'board' + (b.children[0].die ? ' dice' : ' nests');
    board.style.setProperty('--n', b.n);
    b.children.forEach((c, i) => {
      const d = c.die ? dieEl(c.letter) : nestEl(c);
      if (c.die && b.parent) {
        if (b.out.includes(i)) d.classList.add('out');
        if (b.letter && b.secret === i) d.classList.add('shown');
        if (i === centre(b.n)[0]) d.classList.add('hub');
      }
      board.append(d);
    });
  }
  if (!S.corner) cellEls().forEach((e, i) => { e.dataset.i = i; });
  if (flash) {
    const idx = S.corner ? flash.map(j => S.vis.indexOf(j)).filter(k => k >= 0) : flash;
    for (const i of idx) cellsOf(i).forEach(e => e.classList.add('flash'));
  }
  board.classList.toggle('guessing', G.guessing);

  // where am I
  const crumbs = $('#crumbs');
  crumbs.innerHTML = '';
  if (S.shape) crumbs.append(el('span', {}, MODES[G.mode].label));
  else if (S.flat) crumbs.append(el('span', {}, 'All the dice'));
  else {
    crumbs.append(el('span', {}, MODES[G.mode].flat ? 'Faces (big board)' : 'Big board'));
    pathName(b).forEach(nm => crumbs.append(' › ', el('span', {}, 'cube ' + nm)));
  }
  $('#out').hidden = S.flat || !b.parent;
  const two = !!MODES[G.mode].flat;
  $('#swap').hidden = !two;
  $('#swap').textContent = S.flat ? 'Faces ›' : '‹ Dice';
  $('#twists').hidden = !(G.shape && G.shape.kind === 'twisty');
  $('#cornerctl').hidden = !(G.shape && G.shape.kind === 'corner');
  $('#stereo').textContent = 'Stereo: ' + (G.stereo === 'parallel' ? 'parallel' : G.stereo === 'cross' ? 'cross-eyed' : 'off');
  const canGuess = S.shape ? false : S.flat || (b.parent && b.children[0].die) || (b.parent && !G.root.children[0].die && b !== G.root);
  $('#guess').hidden = !canGuess || G.over;
  $('#guess').classList.toggle('on', G.guessing);
  $('#guess').textContent = G.guessing ? 'Guessing: tap a die' : 'Guess a face';

  const hint = $('#hint');
  if (G.over) hint.textContent = 'Game over. You can still look around.';
  else if (G.guessing) hint.textContent = 'Tap the die you think is its cube\'s hidden face. Right +, wrong −.';
  else if (S.shape && G.shape.kind === 'cube') hint.textContent = 'A 3×3×3 cube of dice, shown as its three layers. A die touches every die around it in space, including the layers above and below, straight or diagonal.';
  else if (S.shape && G.shape.kind === 'hyper') hint.textContent = 'A 3×3×3×3 hypercube: nine slices. A die touches its neighbours in its slice, and the die in the same spot of the slice next to it (left, right, up or down).';
  else if (S.corner) hint.textContent = 'The twisty cube seen from a corner: three faces show, and words wrap round the edges between them. Each word turns the face of its last letter. Turn the cube to bring other faces round.';
  else if (S.shape) hint.textContent = 'Letters on the six faces of a cube, unfolded. Words wrap round the edges. Each word you find turns the face of its last letter: longer words turn it further.';
  else if (S.flat) hint.textContent = 'Spell words in a cube. Each cube\'s face is one of its dice, hidden: start a word on it to find it. Middle dice (dotted) let a word jump to a touching cube.';
  else if (b.children[0].die && !b.parent) hint.textContent = 'Drag across touching dice to spell words, or tap them one by one and tap the last again.';
  else if (b.children[0].die) hint.textContent = 'This cube\'s face is one of its dice, hidden. Start a word on it to reveal it.';
  else {
    const set = b.children.filter(c => c.letter).length;
    hint.textContent = (two ? '' : 'Tap a cube to open it. ') + `Drag across found faces to spell words worth ×${weight(heightOf(b))}. ${set} of ${b.children.length} found.`;
  }

  // face line (zoomed into a cube)
  const face = $('#face');
  if (S.flat && G.root.sudoku) {
    face.hidden = false;
    face.innerHTML = '';
    const letters = [...new Set(G.root.children[0].children.map(d => d.truth))].sort();
    if (G.pending >= 0) {
      const c = S.cells[G.pending], die = c.board.children[c.local];
      face.append('Which letter? ');
      for (const t of letters) {
        const btn = el('button', { class: 'pick', type: 'button' }, show(t));
        if (die.wrong.includes(t)) btn.disabled = true;
        btn.onclick = () => fillIn(G.pending, t);
        face.append(btn, ' ');
      }
    } else {
      face.append('Letters: ', ...letters.map(t => el('b', { class: 'tile' }, show(t))), ' · tap a blank die to fill it in');
    }
  } else if (!S.flat && b.parent) {
    face.hidden = false;
    face.innerHTML = '';
    face.append('This cube shows ', el('b', { class: 'tile' }, b.letter ? show(b.letter) : '?'));
  } else face.hidden = true;

  // words found
  const list = $('#found');
  list.innerHTML = '';
  const words = (S.flat || S.shape) ? G.log : [...b.found.keys()];
  $('#found-head').textContent = words.length ? `Found (${words.length})` : 'Nothing found here yet';
  for (const w of words.slice().reverse()) {
    const chip = el('span', { class: 'chip' }, w.toUpperCase());
    if (G.jumps.has(w)) chip.classList.add('jump');
    list.append(chip);
  }
  $('#score').textContent = G.score;

  // zoom
  if (anim && anim !== 'out' && anim.width) {
    const to = board.getBoundingClientRect();
    board.style.transition = 'none';
    board.style.transformOrigin = '0 0';
    board.style.transform = `translate(${anim.left - to.left}px, ${anim.top - to.top}px) scale(${anim.width / to.width})`;
    board.style.opacity = '0.4';
    board.getBoundingClientRect();
    board.style.transition = '';
    board.style.transform = '';
    board.style.opacity = '';
  } else if (anim === 'out') {
    const n = b.n, i = fromIndex;
    board.style.transition = 'none';
    board.style.transformOrigin = `${(i % n + 0.5) / n * 100}% ${(Math.floor(i / n) + 0.5) / n * 100}%`;
    board.style.transform = `scale(${n})`;
    board.style.opacity = '0.3';
    board.getBoundingClientRect();
    board.style.transition = '';
    board.style.transform = '';
    board.style.opacity = '';
  }
  showSelection();
}

function showSelection() {
  for (const c of $('#board').querySelectorAll('[data-i]')) c.classList.remove('sel', 'last');
  G.sel.forEach(i => cellsOf(i).forEach(e => e.classList.add('sel')));
  if (G.sel.length) cellsOf(G.sel[G.sel.length - 1]).forEach(e => e.classList.add('last'));
  const S = surface();
  $('#word').textContent = G.sel.map(i => show(S.letters[i])).join('');
}

/* ---------- input ---------- */

// which cell is under the point; strict: only near the middle of a cell,
// so diagonals are easy to drag through
function cellAt(x, y, strict) {
  let best = -1, bestD = Infinity;
  $('#board').querySelectorAll('[data-i]').forEach(e => {
    const r = e.getBoundingClientRect();
    const dx = (x - (r.left + r.width / 2)) / r.width, dy = (y - (r.top + r.height / 2)) / r.height;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = Number(e.dataset.i); }
  });
  if (best < 0) return -1;
  if (bestD > (strict ? 0.42 * 0.42 : 0.75 * 0.75)) return -2;
  return best;
}

function canAdd(i, S) {
  if (i < 0 || !S.letters[i] || G.sel.includes(i)) return false;
  if (!G.sel.length) return true;
  return S.adj(G.sel[G.sel.length - 1]).includes(i);
}

// The finger passes over dice it does not mean, most of all on a jump.
// If the live selection is not a new word, look for the longest new word
// along the trail that starts and ends where the drag did and keeps its order.
function bestFromTrail(trail, S) {
  const spell = p => p.map(i => S.letters[i]).join('');
  const isNew = w => WSET.has(w) && !G.log.includes(w);
  if (G.sel.length && isNew(spell(G.sel))) return null;
  if (trail.length > 40) return null;
  let best = null, steps = 0;
  const end = trail[trail.length - 1];
  const go = (k, path, w) => {
    if (++steps > 200000) return;
    if (w.length >= 3 && path[path.length - 1] === end && isNew(w) && (!best || w.length > best.w.length)) best = { p: path.slice(), w };
    for (let j = k + 1; j < trail.length; j++) {
      const c = trail[j];
      if (path.includes(c) || !S.letters[c] || !S.adj(path[path.length - 1]).includes(c)) continue;
      const w2 = w + S.letters[c];
      if (!hasPrefix(w2)) continue;
      path.push(c); go(j, path, w2); path.pop();
    }
  };
  if (S.letters[trail[0]]) go(0, [trail[0]], S.letters[trail[0]]);
  return best ? best.p : null;
}

function clearSel() { G.sel = []; G.tapMode = false; showSelection(); }

let drag = null;   // {start, moved, x, y}

function onDown(e) {
  if (G.over) return;
  const i = cellAt(e.clientX, e.clientY, false);
  if (i < 0) return;
  e.preventDefault();
  try { $('#board').setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
  drag = { start: i, moved: false, x: e.clientX, y: e.clientY, wasTap: G.tapMode, t: [performance.now()], trail: [i] };
  if (G.tapMode || G.guessing) return;               // decided on pointer up
  if (surface().letters[i]) { G.sel = [i]; showSelection(); }
}

function onMove(e) {
  if (!drag || G.guessing) return;
  const S = surface();
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
    drag.moved = true;
    if (drag.wasTap) { G.tapMode = false; G.sel = S.letters[drag.start] ? [drag.start] : []; }
    drag.t = G.sel.map(() => performance.now());
  }
  if (!drag.moved) return;
  const i = cellAt(e.clientX, e.clientY, true);
  if (i < 0) return;
  if (drag.trail[drag.trail.length - 1] !== i) drag.trail.push(i);
  // dragging back onto the previous cube undoes one step
  const T = drag.t;
  if (G.sel.length > 1 && i === G.sel[G.sel.length - 2]) { G.sel.pop(); T.pop(); showSelection(); return; }
  if (canAdd(i, S)) { G.sel.push(i); T.push(performance.now()); showSelection(); return; }
  // A jump (between cubes, layers or slices) drags over the dice in
  // between. If some got picked up on the way in the last moment, drop
  // them in favour of the jump.
  if (G.sel.includes(i) || !S.letters[i]) return;
  const now = performance.now();
  for (let back = 1; back <= 3 && G.sel.length - back >= 1; back++) {
    if (now - T[T.length - back] > 400) break;
    const prev = G.sel[G.sel.length - back - 1];
    if (S.adj(prev).includes(i)) {
      G.sel.splice(G.sel.length - back, back, i);
      T.splice(T.length - back, back, now);
      showSelection();
      return;
    }
  }
}

function onUp(e) {
  if (!drag) return;
  const d = drag; drag = null;
  const i = d.start;
  const S = surface();
  const cell = S.cells[i];
  if (G.guessing) {
    G.guessing = false;
    if (S.flat || cell.board.parent) guess(cell.board, cell.local); else render(null);
    return;
  }
  if (d.moved) {
    const p = bestFromTrail(d.trail, S);
    if (p) submit(p); else if (G.sel.length) submit(G.sel);
    clearSel();
    return;
  }
  if (G.root.sudoku && S.flat && !S.letters[i]) {
    G.pending = G.pending === i ? -1 : i; clearSel(); render(null); return;
  }
  if (G.pending >= 0) { G.pending = -1; render(null); }
  const cube = S.flat ? null : G.view.children[i];
  const isNest = cube && !cube.die;
  // a tap
  if (G.tapMode) {
    const last = G.sel[G.sel.length - 1];
    if (i === last) { submit(G.sel); clearSel(); return; }
    if (canAdd(i, S)) G.sel.push(i);
    else if (isNest && !G.sel.length) { G.tapMode = false; openCube(i); return; }
    else { G.sel = S.letters[i] ? [i] : []; if (!G.sel.length) G.tapMode = false; }
    showSelection();
    return;
  }
  if (isNest) { clearSel(); openCube(i); return; }
  // start tapping out a word
  G.tapMode = true;
  G.sel = [i];
  showSelection();
}

function openCube(i) {
  if (MODES[G.mode].flat && G.view === G.root) toggleView(i);
  else zoomIn(i);
}

let typed = '';
function onKey(e) {
  if (e.target.tagName === 'INPUT' || G.over || !$('#results').hidden) return;
  if (e.key === 'Escape' || (e.key === 'Backspace' && !typed)) {
    if (G.sel.length) clearSel(); else if (G.guessing) { G.guessing = false; render(null); } else zoomOut();
    return;
  }
  if (e.key === 'Backspace') { typed = typed.slice(0, -1); return typedShow(); }
  if (e.key === 'Enter') {
    if (typed) {
      const p = pathFor(typed, surface());
      if (p) submit(p); else say(typed.toUpperCase() + ' is not on the board', 'bad');
      typed = ''; clearSel();
    } else if (G.sel.length) { submit(G.sel); clearSel(); }
    return;
  }
  if (/^[a-zA-Z]$/.test(e.key) && !e.metaKey && !e.ctrlKey) { typed += e.key.toLowerCase(); typedShow(); }
}
function typedShow() {
  const p = typed ? pathFor(typed, surface()) : null;
  G.sel = p || [];
  showSelection();
  if (typed && !p) $('#word').textContent = typed.toUpperCase() + ' ?';
}

/* ---------- start ---------- */

function wire() {
  const board = $('#board');
  board.addEventListener('pointerdown', onDown);
  board.addEventListener('pointermove', onMove);
  board.addEventListener('pointerup', onUp);
  board.addEventListener('pointercancel', () => { drag = null; clearSel(); });
  document.addEventListener('keydown', onKey);
  $('#out').onclick = zoomOut;
  $('#swap').onclick = () => toggleView();
  $('#guess').onclick = () => { if (G.over) return; G.guessing = !G.guessing; clearSel(); render(null); };
  $('#new').onclick = () => { $('#menu').hidden = false; };
  $('#menu-close').onclick = () => { $('#menu').hidden = true; };
  $('#stop').onclick = () => { if (!G.over && confirmStop()) endGame(); };
  $('#again').onclick = () => { $('#results').hidden = true; $('#menu').hidden = false; };
  $('#look').onclick = () => { $('#results').hidden = true; };
  for (const b of document.querySelectorAll('[data-mode]')) {
    b.onclick = () => {
      G.timed = $('#timed').checked;
      G.doku = $('#doku').checked;
      G.autoTurn = $('#autoturn').checked;
      $('#menu').hidden = true;
      newGame(b.dataset.mode, (Math.random() * 2 ** 32) >>> 0);
    };
  }
  for (const b of document.querySelectorAll('[data-spin]')) {
    b.onclick = () => { if (G.over) return; const [ax, sd] = b.dataset.spin.split(',').map(Number); spin(ax, sd); };
  }
  $('#stereo').onclick = () => {
    G.stereo = G.stereo === '' ? 'parallel' : G.stereo === 'parallel' ? 'cross' : '';
    try { localStorage.setItem('bogodoku-stereo', G.stereo); } catch (e) { /* fine */ }
    render(null);
  };
  for (const b of document.querySelectorAll('[data-twist]')) {
    b.onclick = () => { if (G.over) return; const [ax, sd] = b.dataset.twist.split(',').map(Number); twist(ax, sd); };
  }
  $('#share').onclick = async () => {
    try { await navigator.clipboard.writeText(location.href); say('Link to this exact game copied', 'good'); }
    catch (e) { say(location.href, 'old'); }
  };
}

let stopArmed = 0;
function confirmStop() {           // two taps within 3 s, no dialog
  if (Date.now() - stopArmed < 3000) return true;
  stopArmed = Date.now();
  say('Tap “Finish” again to end the game', 'old');
  return false;
}

async function start() {
  wire();
  const res = await fetch('words.txt');
  loadWords(await res.text());
  const q = new URLSearchParams(location.search);
  const mode = MODES[q.get('mode')] ? q.get('mode') : 'doku';
  const seed = q.get('seed') ? parseInt(q.get('seed'), 36) : (Math.random() * 2 ** 32) >>> 0;
  if (q.get('untimed') !== null) G.timed = false;
  if (q.get('doku') !== null) G.doku = true;
  $('#timed').checked = G.timed;
  $('#doku').checked = G.doku;
  try { G.stereo = localStorage.getItem('bogodoku-stereo') || ''; } catch (e) { /* fine */ }
  $('#loading').hidden = true;
  newGame(mode, seed);
}

if (typeof window !== 'undefined') {
  window.Bogodoku = { G, twist, spin, makeShape, solveSurface, centre, fillIn, countSolutions, guess, reveal, secretLetter, solve, surface, pathFor, submit,
    zoomIn, zoomOut, toggleView, newGame, endGame, MODES, lettersOf };
  window.addEventListener('DOMContentLoaded', start);
}

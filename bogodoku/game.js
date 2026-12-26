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
    const enough = n === 3 ? (words.size >= 6 && starts.size >= 3) : (words.size >= 30 && midOk);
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
function secretLetter(c) { return c.die ? c.letter : secretLetter(c.children[c.secret]); }

// Each cube on this board hides its face behind one of its middle four.
// With the doku rule, the hidden faces never repeat a letter in a row or
// column, so found faces help you work out the rest.
function hideFaces(board, sizes, r) {
  const kids = board.children, n = board.n;
  const options = () => kids.map(c => shuffle(centre(c.n).slice(), r));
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
    // no way to hide them: roll one cube again and retry
    const j = Math.floor(r() * kids.length);
    kids[j] = makeCube(sizes, board.depth + 1, r, board, j);
  }
  kids.forEach(c => { c.secret = centre(c.n)[0]; });   // give up on the rule (never seen)
}

function shuffle(a, r) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const MODES = {
  shallow: { sizes: [4], label: 'Shallow', minutes: 3 },
  nested: { sizes: [4, 4], label: 'Nested', minutes: 10 },
  deep: { sizes: [3, 4, 4], label: 'Deep', minutes: 20 },
};

const G = {
  mode: 'nested', seed: 0, root: null, view: null, score: 0,
  endsAt: 0, timed: true, doku: false, over: false, sel: [], tapMode: false, timer: null,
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

/* ---------- game flow ---------- */

function newGame(mode, seed) {
  G.mode = mode;
  G.seed = seed >>> 0;
  const r = rng(G.seed ^ (Object.keys(MODES).indexOf(mode) * 0x9E3779B9));
  G.root = makeCube(MODES[mode].sizes, 0, r, null, 0);
  G.view = G.root;
  G.score = 0;
  G.over = false;
  G.sel = [];
  G.endsAt = Date.now() + MODES[mode].minutes * 60000;
  const u = new URL(location.href);
  u.searchParams.set('mode', mode); u.searchParams.set('seed', G.seed.toString(36));
  if (G.doku) u.searchParams.set('doku', ''); else u.searchParams.delete('doku');
  try { history.replaceState(null, '', u); } catch (e) { /* some frames refuse */ }
  $('#results').hidden = true;
  render(null);
  tick();
}

// try the word on the current board; returns a short message
function submit(path) {
  const board = G.view;
  const letters = lettersOf(board);
  const word = path.map(i => letters[i]).join('');
  if (word.replace('qu', 'qq').length < 3 && word.length < 3) return say('Too short', 'bad');
  if (word.length < 3) return say('Too short', 'bad');
  if (!WSET.has(word)) return say(show(word[0]) + word.slice(1) + ' is not in the list', 'bad');
  if (board.found.has(word)) return say('Already found', 'old');
  const h = heightOf(board);
  const p = points(word) * weight(h);
  board.found.set(word, path.slice());
  G.score += p;
  let msg = word.toUpperCase() + ' +' + p;
  if (board.parent && board.letter === null) {
    // only a word that starts on a middle die tests it
    const first = path[0];
    if (first === board.secret) { reveal(board); msg += ' · the face is ' + show(board.letter) + '!'; }
    else if (centre(board.n).includes(first) && !board.out.includes(first)) {
      board.out.push(first); msg += ' · the face is not ' + show(board.children[first].letter);
    }
  }
  say(msg, 'good');
  render(null, path);
  return true;
}

function reveal(board) {
  board.letter = board.children[board.secret].letter;
}

// guess a hidden face: right earns a bonus, wrong costs a little
function guess(board, i) {
  if (G.over || board.letter !== null || board.out.includes(i)) return;
  const h = heightOf(board) + 1;
  if (i === board.secret) {
    reveal(board);
    G.score += 5 * weight(h);
    say('Right, the face is ' + show(board.letter) + '. +' + 5 * weight(h), 'good');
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
  const cell = $('#board').children[i];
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

function endGame() {
  if (G.over) return;
  G.over = true;
  clearTimeout(G.timer);
  const boards = allBoards();
  let foundN = 0, missed = [];
  for (const b of boards) {
    foundN += b.found.size;
    const all = solve(lettersOf(b), b.n);
    for (const [w] of all) if (!b.found.has(w)) missed.push({ w, b });
  }
  missed.sort((a, b) => b.w.length - a.w.length || (a.w < b.w ? -1 : 1));
  const top = G.root;
  const topAll = solve(lettersOf(top), top.n);
  const res = $('#results-body');
  res.innerHTML = '';
  const best = Number(localStorage.getItem('bogodoku-best-' + G.mode) || 0);
  if (G.score > best) localStorage.setItem('bogodoku-best-' + G.mode, G.score);
  res.append(
    el('p', { class: 'big' }, G.score + ' points'),
    el('p', {}, `${foundN} words found` + (G.score > best ? ' · a new best' : ` · best ${best}`)),
  );

  if (top.children[0].die === undefined || !top.children[0].die) {
    const faces = top.children.filter(c => c.letter).length;
    res.append(el('p', {}, `${faces} of ${top.children.length} outer cubes had a face. With those faces the outer board held ${topAll.size} words; you found ${top.found.size}.`));
  }
  if (missed.length) {
    res.append(el('h3', {}, 'Longest words you passed by'));
    const ul = el('ul', { class: 'missed' });
    for (const m of missed.slice(0, 24)) {
      const where = pathName(m.b).join(' › ') || 'outer board';
      ul.append(el('li', {}, el('b', {}, m.w), ' ', el('span', {}, where)));
    }
    res.append(ul);
  }
  // show every hidden face now
  for (const b of boards) if (b.parent && b.letter === null) { b.letter = b.children[b.secret].letter || secretLetter(b.children[b.secret]); b.late = true; }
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

let sayTimer = null;
function say(text, kind) {
  const m = $('#msg');
  m.textContent = text;
  m.className = kind || '';
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => { m.textContent = ''; m.className = ''; }, 2600);
  return false;
}

function cubeEl(c, i, n) {
  const d = el('div', { class: 'cube', 'data-i': i, role: 'button' });
  if (c.die) {
    d.classList.add('die');
    d.append(el('span', { class: 'face' }, show(c.letter)));
    d.setAttribute('aria-label', 'die ' + show(c.letter));
    return d;
  }
  d.classList.add('nest');
  const mini = el('div', { class: 'mini', style: `--m:${c.n}` });
  const mids = centre(c.n);
  for (const [j, k] of c.children.entries()) {
    const s = el('span', {}, k.letter ? show(k.letter) : '');
    if (mids.includes(j)) s.classList.add('mid');
    if (c.out.includes(j)) s.classList.add('out');
    if (c.letter && j === c.secret) s.classList.add('shown');
    if (!k.die) s.classList.add(k.letter ? 'set' : 'unset');
    mini.append(s);
  }
  d.append(mini);
  if (c.letter) {
    d.classList.add('has');
    if (c.late) d.classList.add('late');
    d.append(el('span', { class: 'face' }, show(c.letter)));
    d.setAttribute('aria-label', 'cube showing ' + show(c.letter) + ', ' + c.found.size + ' words inside; tap to open');
  } else {
    d.append(el('span', { class: 'q' }, '?'));
    d.setAttribute('aria-label', 'cube with a hidden face; tap to open');
  }
  if (c.found.size) d.append(el('span', { class: 'count' }, String(c.found.size)));
  return d;
}

function render(anim, flash, fromIndex) {
  const b = G.view;
  const board = $('#board');
  board.style.setProperty('--n', b.n);
  board.className = 'board' + (b.children[0].die ? ' dice' : ' nests');
  board.innerHTML = '';
  b.children.forEach((c, i) => board.append(cubeEl(c, i, b.n)));
  if (b.parent) for (const i of centre(b.n)) {
    board.children[i].classList.add('mid');
    if (b.out.includes(i)) board.children[i].classList.add('out');
    if (b.letter && b.secret === i) board.children[i].classList.add('shown');
  }
  if (flash) for (const i of flash) board.children[i].classList.add('flash');

  // where am I
  const crumbs = $('#crumbs');
  crumbs.innerHTML = '';
  const names = pathName(b);
  crumbs.append(el('span', {}, 'Outer board'));
  names.forEach(nm => crumbs.append(' › ', el('span', {}, 'cube ' + nm)));
  $('#out').hidden = !b.parent;

  const h = heightOf(b);
  const hint = $('#hint');
  if (G.over) hint.textContent = 'Game over. You can still look around.';
  else if (b.children[0].die && !b.parent) hint.textContent = 'Drag across neighbouring dice to spell words, or tap them one by one and tap the last again.';
  else if (b.children[0].die) hint.textContent = 'This cube\'s face is one of the four ringed middle dice. Start a word on the right one to reveal it.';
  else {
    const set = b.children.filter(c => c.letter).length;
    hint.textContent = (b.parent ? 'This cube\'s face is one of the ringed middle cubes. ' : '') +
      `Tap a cube to open it; drag across faces to spell words worth ×${weight(h)}. ${set} of ${b.children.length} have faces.`;
  }

  // face line (inside a cube)
  const face = $('#face');
  if (b.parent) {
    face.hidden = false;
    face.innerHTML = '';
    face.append('This cube shows ', el('b', { class: 'tile' }, b.letter ? show(b.letter) : '?'));
    if (!b.letter) {
      face.append(' · guess: ');
      for (const i of centre(b.n)) {
        const t = b.children[i].letter;
        const btn = el('button', { class: 'pick', type: 'button' }, t ? show(t) : '?');
        if (b.out.includes(i) || !t) btn.disabled = true;
        btn.onclick = () => guess(b, i);
        face.append(btn, ' ');
      }
    }
  } else face.hidden = true;

  // words found here
  const list = $('#found');
  list.innerHTML = '';
  const words = [...b.found.keys()];
  $('#found-head').textContent = words.length ? `Found here (${words.length})` : 'Nothing found here yet';
  for (const w of words.reverse()) {
    const chip = el('button', { class: 'chip', type: 'button' }, w.toUpperCase());
    chip.onclick = () => { G.sel = b.found.get(w).slice(); showSelection(); setTimeout(() => { G.sel = []; showSelection(); }, 900); };
    list.append(chip);
  }
  $('#score').textContent = G.score;

  // zoom
  board.classList.remove('zoom');
  if (anim && anim !== 'out' && anim.width) {
    const to = board.getBoundingClientRect();
    const sx = anim.width / to.width;
    board.style.transition = 'none';
    board.style.transformOrigin = '0 0';
    board.style.transform = `translate(${anim.left - to.left}px, ${anim.top - to.top}px) scale(${sx})`;
    board.style.opacity = '0.4';
    board.getBoundingClientRect();
    board.style.transition = '';
    board.style.transform = '';
    board.style.opacity = '';
  } else if (anim === 'out') {
    const n = b.n;
    const i = fromIndex;
    board.style.transition = 'none';
    board.style.transformOrigin = `${(i % n + 0.5) / n * 100}% ${(Math.floor(i / n) + 0.5) / n * 100}%`;
    board.style.transform = `scale(${n})`;
    board.style.opacity = '0.3';
    board.getBoundingClientRect();
    board.style.transition = '';
    board.style.transform = '';
    board.style.opacity = '';
  }
}

function showSelection() {
  const cells = $('#board').children;
  for (const c of cells) c.classList.remove('sel', 'last');
  G.sel.forEach((i, k) => cells[i].classList.add('sel'));
  if (G.sel.length) cells[G.sel[G.sel.length - 1]].classList.add('last');
  const letters = lettersOf(G.view);
  $('#word').textContent = G.sel.map(i => show(letters[i])).join('');
}

/* ---------- input ---------- */

function cellAt(x, y, strict) {
  const board = $('#board');
  const r = board.getBoundingClientRect();
  const n = G.view.n;
  const cw = r.width / n;
  const cx = (x - r.left) / cw, cy = (y - r.top) / cw;
  if (cx < 0 || cy < 0 || cx >= n || cy >= n) return -1;
  const c = Math.floor(cx), rr = Math.floor(cy);
  if (strict) {   // only the middle of a cell counts, so diagonals are easy
    const dx = cx - c - 0.5, dy = cy - rr - 0.5;
    if (dx * dx + dy * dy > 0.36 * 0.36 * 2) return -2;
  }
  return rr * n + c;
}

function canAdd(i) {
  const letters = lettersOf(G.view);
  if (i < 0 || !letters[i] || G.sel.includes(i)) return false;
  if (!G.sel.length) return true;
  return neighbours(G.sel[G.sel.length - 1], G.view.n).includes(i);
}

let drag = null;   // {start, moved, x, y}

function onDown(e) {
  if (G.over) return;
  const i = cellAt(e.clientX, e.clientY, false);
  if (i < 0) return;
  e.preventDefault();
  $('#board').setPointerCapture(e.pointerId);
  drag = { start: i, moved: false, x: e.clientX, y: e.clientY, wasTap: G.tapMode };
  const letters = lettersOf(G.view);
  if (G.tapMode) return;               // decided on pointer up
  if (letters[i]) { G.sel = [i]; showSelection(); }
}

function onMove(e) {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
    drag.moved = true;
    if (drag.wasTap) { G.tapMode = false; G.sel = []; if (lettersOf(G.view)[drag.start]) G.sel = [drag.start]; }
  }
  if (!drag.moved) return;
  const i = cellAt(e.clientX, e.clientY, true);
  if (i < 0) return;
  // dragging back onto the previous cube undoes one step
  if (G.sel.length > 1 && i === G.sel[G.sel.length - 2]) { G.sel.pop(); showSelection(); return; }
  if (canAdd(i)) { G.sel.push(i); showSelection(); }
}

function onUp(e) {
  if (!drag) return;
  const d = drag; drag = null;
  const i = d.start;
  const cube = G.view.children[i];
  if (d.moved) {
    if (G.sel.length) submit(G.sel);
    G.sel = []; G.tapMode = false; showSelection();
    return;
  }
  // a tap
  if (G.tapMode) {
    const last = G.sel[G.sel.length - 1];
    if (i === last) { submit(G.sel); G.sel = []; G.tapMode = false; }
    else if (canAdd(i)) G.sel.push(i);
    else if (!cube.die && !G.sel.length) { G.tapMode = false; zoomIn(i); return; }
    else { G.sel = cube.letter ? [i] : []; if (!G.sel.length) G.tapMode = false; }
    showSelection();
    return;
  }
  if (!cube.die) { G.sel = []; showSelection(); zoomIn(i); return; }
  // start tapping out a word on dice
  G.tapMode = true;
  G.sel = [i];
  showSelection();
}

function onKey(e) {
  if (e.target.tagName === 'INPUT' || G.over || !$('#results').hidden) return;
  if (e.key === 'Escape' || e.key === 'Backspace' && !typed) { if (G.sel.length) { G.sel = []; G.tapMode = false; showSelection(); } else zoomOut(); return; }
  if (e.key === 'Backspace') { typed = typed.slice(0, -1); return typedShow(); }
  if (e.key === 'Enter') {
    if (typed) {
      const p = pathFor(typed, lettersOf(G.view), G.view.n);
      if (p) submit(p); else say(typed.toUpperCase() + ' is not on this board', 'bad');
      typed = ''; typedShow();
    } else if (G.sel.length) { submit(G.sel); G.sel = []; G.tapMode = false; showSelection(); }
    return;
  }
  if (/^[a-zA-Z]$/.test(e.key) && !e.metaKey && !e.ctrlKey) { typed += e.key.toLowerCase(); typedShow(); }
}
let typed = '';
function typedShow() {
  const p = typed ? pathFor(typed, lettersOf(G.view), G.view.n) : null;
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
  board.addEventListener('pointercancel', () => { drag = null; G.sel = []; showSelection(); });
  document.addEventListener('keydown', onKey);
  $('#out').onclick = zoomOut;
  $('#new').onclick = () => { $('#menu').hidden = false; };
  $('#menu-close').onclick = () => { $('#menu').hidden = true; };
  $('#stop').onclick = () => { if (!G.over && confirmStop()) endGame(); };
  $('#again').onclick = () => { $('#results').hidden = true; $('#menu').hidden = false; };
  $('#look').onclick = () => { $('#results').hidden = true; };
  for (const b of document.querySelectorAll('[data-mode]')) {
    b.onclick = () => {
      G.timed = $('#timed').checked;
      G.doku = $('#doku').checked;
      $('#menu').hidden = true;
      newGame(b.dataset.mode, (Math.random() * 2 ** 32) >>> 0);
    };
  }
  $('#share').onclick = async () => {
    try { await navigator.clipboard.writeText(location.href); say('Link to this exact game copied', 'good'); }
    catch { say(location.href, 'old'); }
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
  const mode = MODES[q.get('mode')] ? q.get('mode') : 'nested';
  const seed = q.get('seed') ? parseInt(q.get('seed'), 36) : (Math.random() * 2 ** 32) >>> 0;
  if (q.get('untimed') !== null) G.timed = false;
  if (q.get('doku') !== null) G.doku = true;
  $('#loading').hidden = true;
  newGame(mode, seed);
}

if (typeof window !== 'undefined') {
  window.Bogodoku = { G, centre, guess, reveal, secretLetter, solve, pathFor, submit, zoomIn, zoomOut, newGame, endGame, MODES, lettersOf };
  window.addEventListener('DOMContentLoaded', start);
}

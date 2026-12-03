/* The abacus.
 *
 * Three plates:
 *   1. Soroban: one heaven bead (5) and four earth beads (1) on each rod, base ten. Adding a
 *      digit is direct, or uses the complement of 5 (add 5, take away the rest) or of 10 (take
 *      away the rest here, carry 1 to the left).
 *   2. Suanpan: two heaven beads and five earth beads, so a rod can hold 15, and the frame
 *      worked in base sixteen as well as ten (sixteen liang to the jin).
 *   3. Counting board: loose counters (calculi) on lines worth 1, 10, 100, ... and on the spaces
 *      between, worth 5, 50, 500, ... Carrying is tidying the board: five on a line become one
 *      in the space above, two in a space become one on the line above.
 *
 * The maths (window.Abacus, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  // ---------- rods ----------
  // A frame: H heaven beads worth 5, E earth beads worth 1 per rod, in base B.
  var FRAMES = {
    soroban: { H: 1, E: 4, B: 10, name: 'Soroban' },
    suanpan: { H: 2, E: 5, B: 10, name: 'Suanpan' },
    suanpan16: { H: 2, E: 5, B: 16, name: 'Suanpan, base sixteen' }
  };
  // The usual bead setting of a digit: as many heaven beads as fit, the rest on earth.
  function beadsOf(v, f) { var h = Math.min(f.H, Math.floor(v / 5)); return { h: h, e: v - 5 * h }; }
  function valueOf(b) { return 5 * b.h + b.e; }
  function digits(n, B, rods) { var out = []; for (var i = 0; i < rods; i++) { out.unshift(n % B); n = Math.floor(n / B); } return out; }
  function number(ds, B) { return ds.reduce(function (s, d) { return s * B + d; }, 0); }

  // How to add digit d to a rod holding v, by the rule a soroban student says aloud.
  // Returns the rule and the bead moves, in words; the carry is handled by the caller.
  function addRule(v, d, f) {
    var B = f.B;
    if (d === 0) return { rule: 'nothing', words: 'nothing to add' };
    if (v + d < B) {
      var b0 = beadsOf(v, f), b1 = beadsOf(v + d, f);
      if (f.H === 1 && v < 5 && v + d >= 5 && d < 5) return { rule: 'five', words: 'complement of 5: bring down the heaven bead and take away ' + (5 - d) + ' earth bead' + (5 - d === 1 ? '' : 's') };
      return { rule: 'direct', words: 'direct: ' + moveWords(b0, b1) };
    }
    var take = B - d;
    return { rule: 'ten', words: 'complement of ' + B + ': take away ' + take + ' here and carry 1 to the rod on the left' };
  }
  function moveWords(b0, b1) {
    var parts = [];
    if (b1.h > b0.h) parts.push('bring down ' + (b1.h - b0.h) + ' heaven bead' + (b1.h - b0.h === 1 ? '' : 's'));
    if (b1.h < b0.h) parts.push('push up ' + (b0.h - b1.h) + ' heaven bead' + (b0.h - b1.h === 1 ? '' : 's'));
    if (b1.e > b0.e) parts.push('push up ' + (b1.e - b0.e) + ' earth bead' + (b1.e - b0.e === 1 ? '' : 's'));
    if (b1.e < b0.e) parts.push('bring down ' + (b0.e - b1.e) + ' earth bead' + (b0.e - b1.e === 1 ? '' : 's'));
    return parts.join(' and ') || 'no beads move';
  }

  // The whole addition a + b, left to right as on a soroban: a list of steps, each with the rod,
  // the rule, and the digits of the frame after it. A carry that runs into a full rod ripples left.
  function addSteps(a, b, f, rods) {
    var B = f.B, ds = digits(a, B, rods), bd = digits(b, B, rods), steps = [];
    for (var i = 0; i < rods; i++) {
      var d = bd[i]; if (!d) continue;
      var v = ds[i], r = addRule(v, d, f);
      if (v + d < B) ds[i] = v + d;
      else {
        ds[i] = v + d - B;
        var j = i - 1, ripple = [];
        while (j >= 0 && ds[j] === B - 1) { ds[j] = 0; ripple.push(j); j--; }
        if (j >= 0) ds[j] += 1;
        if (ripple.length) r.words += '; the rod' + (ripple.length > 1 ? 's' : '') + ' to the left ' + (ripple.length > 1 ? 'are' : 'is') + ' full, so the carry runs on';
      }
      steps.push({ rod: i, digit: d, rule: r.rule, words: r.words, after: ds.slice() });
    }
    return { steps: steps, result: number(ds, B), overflow: a + b >= Math.pow(B, rods) };
  }

  // ---------- counting board ----------
  // Positions 0..2L: even positions are lines worth 10^(p/2), odd ones the spaces worth 5*10^((p-1)/2).
  function posValue(p) { return p % 2 === 0 ? Math.pow(10, p / 2) : 5 * Math.pow(10, (p - 1) / 2); }
  function boardValue(c) { return c.reduce(function (s, n, p) { return s + n * posValue(p); }, 0); }
  // Lay n down tidily: at most 4 on a line and 1 in a space.
  function layDown(n, P) {
    var c = []; for (var p = 0; p < P; p++) c.push(0);
    for (p = P - 1; p >= 0; p--) { var v = posValue(p), k = Math.floor(n / v); if (p === P - 1) { c[p] = k; } else { c[p] = Math.min(k, p % 2 ? 1 : 4); } n -= c[p] * v; }
    return c;
  }
  // One tidying move, the lowest first: five on a line make one in the space above; two in a
  // space make one on the line above. Returns null when the board is tidy.
  function tidyStep(c) {
    for (var p = 0; p < c.length - 1; p++) {
      if (p % 2 === 0 && c[p] >= 5) { var n = c.slice(); n[p] -= 5; n[p + 1] += 1; return { board: n, from: p, words: 'five counters on the ' + posValue(p) + ' line make one in the ' + posValue(p + 1) + ' space' }; }
      if (p % 2 === 1 && c[p] >= 2) { n = c.slice(); n[p] -= 2; n[p + 1] += 1; return { board: n, from: p, words: 'two counters in the ' + posValue(p) + ' space make one on the ' + posValue(p + 1) + ' line' }; }
    }
    return null;
  }

  var AB = { FRAMES: FRAMES, beadsOf: beadsOf, valueOf: valueOf, digits: digits, number: number, addRule: addRule, addSteps: addSteps,
    posValue: posValue, boardValue: boardValue, layDown: layDown, tidyStep: tidyStep };
  global.Abacus = AB;
  if (typeof module === 'object' && module.exports) module.exports = AB;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }
  var PLACE = ['ones', 'tens', 'hundreds', 'thousands', 'ten thousands', 'hundred thousands', 'millions', 'ten millions', 'hundred millions'];
  var HEX = '0123456789ABCDEF';
  function fmt(n, B) { return B === 16 ? n.toString(16).toUpperCase() + ' (hex) = ' + n : String(n); }

  // ---------- the frame (plates 1 and 2) ----------
  function Frame(svgId, readId, f, rods) {
    this.svg = $(svgId); this.read = $(readId); this.f = f; this.rods = rods;
    this.beads = []; for (var i = 0; i < rods; i++) this.beads.push({ h: 0, e: 0 });
    this.mark = -1;
  }
  Frame.prototype.value = function () { var B = this.f.B; return this.beads.reduce(function (s, b) { return s * B + valueOf(b); }, 0); };
  Frame.prototype.set = function (n) { var ds = digits(n, this.f.B, this.rods), f = this.f; this.beads = ds.map(function (d) { return beadsOf(d, f); }); this.draw(); };
  Frame.prototype.setDigits = function (ds) { var f = this.f; this.beads = ds.map(function (d) { return beadsOf(d, f); }); this.draw(); };
  Frame.prototype.draw = function () {
    var self = this, f = this.f, svg = this.svg, R = this.rods;
    var W = 64, X0 = 30, top = 20, beamY = 20 + 28 * f.H + 40, bot = beamY + 14 + 28 * f.E + 40, bh = 26, bw = 52;
    svg.setAttribute('viewBox', '0 0 ' + (2 * X0 + R * W) + ' ' + (bot + 46));
    svg.innerHTML = '';
    E('rect', { x: 8, y: 8, width: 2 * X0 + R * W - 16, height: bot - 8 + 10, rx: 8, class: 'frame' }, svg);
    for (var i = 0; i < R; i++) {
      var cx = X0 + W * i + W / 2, b = this.beads[i];
      var g = E('g', { class: 'rod' + (i === this.mark ? ' marked' : ''), tabindex: 0, role: 'slider', 'aria-valuemin': 0, 'aria-valuemax': f.B - 1, 'aria-valuenow': valueOf(b), 'aria-label': 'Rod ' + (R - i) + ', ' + (PLACE[R - 1 - i] || '') + (f.B === 16 ? ' (base sixteen)' : '') }, svg);
      E('rect', { x: cx - W / 2, y: top, width: W, height: bot - top, class: 'hit' }, g);
      E('line', { x1: cx, y1: top, x2: cx, y2: bot, class: 'wire' }, g);
      // heaven beads: active ones rest against the beam
      for (var k = 0; k < f.H; k++) {
        var on = k < b.h, y = on ? beamY - 7 - bh * (k + 1) : top + 4 + bh * (f.H - 1 - k);
        bead(g, cx, y, on, 'h', k, i);
      }
      for (k = 0; k < f.E; k++) {
        on = k < b.e; y = on ? beamY + 7 + bh * k : bot - 4 - bh * (f.E - k);
        bead(g, cx, y, on, 'e', k, i);
      }
      var v = valueOf(b);
      T(f.B === 16 ? HEX[v] : String(v), { x: cx, y: bot + 30, 'text-anchor': 'middle', class: 'digit' + (v >= 10 && f.B === 10 ? ' over' : '') }, svg);
      g.addEventListener('keydown', keyer(i));
    }
    E('rect', { x: 8, y: beamY - 7, width: 2 * X0 + R * W - 16, height: 14, class: 'beam' }, svg);
    for (i = R - 1; i >= 0; i -= 3) E('circle', { cx: X0 + W * i + W / 2, cy: beamY, r: 2.5, class: 'unit' }, svg);
    function bead(g, cx, y, on, kind, k, rod) {
      var el = E('rect', { x: cx - bw / 2, y: y, width: bw, height: bh - 2, rx: 12, class: 'bead ' + kind + (on ? ' on' : '') }, g);
      el.addEventListener('pointerdown', function (ev) { ev.preventDefault(); self.toggle(rod, kind, k); });
    }
    function keyer(rod) { return function (ev) {
      var b = self.beads[rod], v = valueOf(b), max = 5 * f.H + f.E;
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowRight') v = Math.min(max, v + 1);
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowLeft') v = Math.max(0, v - 1);
      else if (/^[0-9a-fA-F]$/.test(ev.key) && parseInt(ev.key, 16) <= max) v = parseInt(ev.key, 16);
      else return;
      ev.preventDefault(); self.beads[rod] = beadsOf(v, f); self.draw(); self.svg.querySelectorAll('.rod')[rod].focus(); self.changed();
    }; }
    var total = this.value();
    this.read.innerHTML = '<span class="big">' + fmt(total, f.B) + '</span>';
  };
  // A bead pushed moves the beads between it and the beam with it, as on a real frame.
  Frame.prototype.toggle = function (rod, kind, k) {
    var b = this.beads[rod];
    if (kind === 'h') b.h = k < b.h ? k : k + 1; else b.e = k < b.e ? k : k + 1;
    this.draw(); this.changed();
  };
  Frame.prototype.changed = function () { if (this.onchange) this.onchange(); };

  // ---------- guided addition ----------
  function Guide(frame, ids) {
    this.fr = frame; this.ids = ids; this.plan = null; this.at = 0;
    var self = this;
    $(ids.go).addEventListener('click', function () { self.start(); });
    $(ids.next).addEventListener('click', function () { self.step(); });
    $(ids.all).addEventListener('click', function () { while (self.plan && self.at < self.plan.steps.length) self.step(); });
  }
  Guide.prototype.parse = function (id) { var B = this.fr.f.B, s = $(id).value.trim(); var n = B === 16 ? parseInt(s, 16) : parseInt(s, 10); return isFinite(n) && n >= 0 ? n : null; };
  Guide.prototype.start = function () {
    var a = this.parse(this.ids.a), b = this.parse(this.ids.b), fr = this.fr, max = Math.pow(fr.f.B, fr.rods) - 1;
    var out = $(this.ids.steps), st = $(this.ids.status);
    if (a === null || b === null || a > max || b > max) { st.textContent = 'Enter two numbers from 0 to ' + fmt(max, fr.f.B).split(' ')[0] + '.'; st.className = 'status warn'; return; }
    this.plan = addSteps(a, b, fr.f, fr.rods); this.at = 0; this.a = a; this.b = b;
    fr.set(a); fr.mark = -1; fr.draw();
    out.innerHTML = this.plan.steps.map(function (s, i) { return '<li id="' + out.id + '-' + i + '">' + s.words.replace(/^./, function (c) { return c.toUpperCase(); }) + '</li>'; }).join('') || '<li>Nothing to add.</li>';
    st.className = 'status'; st.textContent = 'Set ' + fmt(a, fr.f.B).split(' ')[0] + ' on the frame. Now add ' + fmt(b, fr.f.B).split(' ')[0] + ', from the left, one rod at a time.' + (this.plan.overflow ? ' (The sum is too big for the frame; the last carry falls off.)' : '');
    this.show();
  };
  Guide.prototype.show = function () {
    var out = $(this.ids.steps);
    for (var i = 0; i < out.children.length; i++) out.children[i].className = i < this.at ? 'done' : i === this.at ? 'now' : '';
    if (this.plan && this.at < this.plan.steps.length) { var s = this.plan.steps[this.at]; this.fr.mark = s.rod; this.fr.draw(); $(this.ids.status).textContent = 'Next: add ' + (this.fr.f.B === 16 ? HEX[s.digit] : s.digit) + ' on the ' + (PLACE[this.fr.rods - 1 - s.rod] || 'rod ' + (this.fr.rods - s.rod)) + ' rod.'; }
  };
  Guide.prototype.step = function () {
    if (!this.plan || this.at >= this.plan.steps.length) return;
    var s = this.plan.steps[this.at]; this.at++;
    this.fr.setDigits(s.after);
    if (this.at >= this.plan.steps.length) {
      this.fr.mark = -1; this.fr.draw(); this.show();
      var st = $(this.ids.status), B = this.fr.f.B;
      st.className = 'status good'; st.textContent = 'Done: ' + fmt(this.a, B).split(' ')[0] + ' + ' + fmt(this.b, B).split(' ')[0] + ' = ' + fmt(this.fr.value(), B) + '.';
    } else this.show();
  };

  // ---------- counting board (plate 3) ----------
  var P = 9, board = layDown(0, P), boardMsg = '';
  function drawBoard(fromPos) {
    var svg = $('cb-svg'); svg.innerHTML = '';
    var X0 = 120, W = 520, Y0 = 30, gap = 34;
    var y = function (p) { return Y0 + (P - 1 - p) * gap; };
    E('rect', { x: 10, y: 10, width: X0 + W + 20, height: (P - 1) * gap + 40, rx: 6, class: 'cloth' }, svg);
    for (var p = P - 1; p >= 0; p--) {
      var yy = y(p);
      if (p % 2 === 0) { E('line', { x1: X0, y1: yy, x2: X0 + W, y2: yy, class: 'bline' }, svg); if (p === 6) E('text', { x: X0 + W / 2, y: yy + 4, 'text-anchor': 'middle', class: 'thou' }, svg).textContent = '×'; }
      T(posValue(p).toLocaleString('en'), { x: X0 - 12, y: yy + 5, 'text-anchor': 'end', class: p % 2 ? 'tm' : 'tl', 'font-size': p % 2 ? 12 : 14, 'font-weight': p % 2 ? 400 : 600 }, svg);
      var hit = E('rect', { x: X0, y: yy - gap / 2, width: W, height: gap, class: 'hit', tabindex: 0, role: 'button', 'aria-label': (p % 2 ? 'Space' : 'Line') + ' worth ' + posValue(p) + ', ' + board[p] + ' counter' + (board[p] === 1 ? '' : 's') + '. Enter adds one, Delete takes one away.' }, svg);
      (function (p) {
        hit.addEventListener('pointerdown', function (ev) { ev.preventDefault(); if (ev.button === 2 || ev.shiftKey) take(p); else give(p); });
        hit.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
        hit.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ' || ev.key === '+') { ev.preventDefault(); give(p, true); } else if (ev.key === 'Delete' || ev.key === 'Backspace' || ev.key === '-') { ev.preventDefault(); take(p, true); } });
      })(p);
      for (var k = 0; k < board[p]; k++) E('circle', { cx: X0 + 30 + k * 26, cy: yy, r: 10, class: 'calc' + (p === fromPos ? ' moved' : '') }, svg);
    }
    $('cb-read').innerHTML = '<span class="big">' + boardValue(board).toLocaleString('en') + '</span>' + (boardMsg ? '<br><span class="small">' + boardMsg + '</span>' : '');
    $('cb-tidy').disabled = !tidyStep(board);
  }
  function refocus(p) { var hits = $('cb-svg').querySelectorAll('.hit'); var el = hits[P - 1 - p]; if (el) el.focus(); }
  function give(p, kb) { if (board[p] >= 20) return; board[p]++; boardMsg = ''; drawBoard(); if (kb) refocus(p); }
  function take(p, kb) { if (board[p] > 0) { board[p]--; boardMsg = ''; } else boardMsg = 'Nothing to take from there: break a counter from above first.'; drawBoard(); if (kb) refocus(p); }

  // ---------- plates and start-up ----------
  var names = ['soroban', 'suanpan', 'board'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'soroban';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function start() {
    var so = new Frame('so-svg', 'so-read', FRAMES.soroban, 9);
    so.set(0);
    new Guide(so, { a: 'so-a', b: 'so-b', go: 'so-go', next: 'so-next', all: 'so-all', steps: 'so-steps', status: 'so-status' });
    $('so-clear').addEventListener('click', function () { so.mark = -1; so.set(0); });

    var sp = new Frame('sp-svg', 'sp-read', FRAMES.suanpan, 7);
    sp.set(0);
    var spGuide = new Guide(sp, { a: 'sp-a', b: 'sp-b', go: 'sp-go', next: 'sp-next', all: 'sp-all', steps: 'sp-steps', status: 'sp-status' });
    $('sp-base').addEventListener('change', function () {
      var hex = $('sp-base').value === '16'; sp.f = hex ? FRAMES.suanpan16 : FRAMES.suanpan; sp.mark = -1; sp.set(0); spGuide.plan = null;
      $('sp-steps').innerHTML = ''; $('sp-status').textContent = '';
      $('sp-a').value = hex ? 'BEE' : '486'; $('sp-b').value = hex ? '3A7' : '739';
      $('sp-hint').textContent = hex ? 'Numbers in hexadecimal: 0 to 9, then A to F for ten to fifteen.' : 'In base ten a rod can still be pushed past 9 by hand: the suanpan lets a rod hold up to 15 while you work, and you tidy the carry afterwards.';
    });
    $('sp-clear').addEventListener('click', function () { sp.mark = -1; sp.set(0); });

    $('cb-tidy').addEventListener('click', function () { var s = tidyStep(board); if (!s) return; board = s.board; boardMsg = s.words.replace(/^./, function (c) { return c.toUpperCase(); }) + '.'; drawBoard(s.from + 1); });
    $('cb-tidyall').addEventListener('click', function () { var s, n = 0; while ((s = tidyStep(board))) { board = s.board; n++; } boardMsg = n ? 'Tidied in ' + n + ' move' + (n === 1 ? '' : 's') + '.' : 'Already tidy.'; drawBoard(); });
    $('cb-clear').addEventListener('click', function () { board = layDown(0, P); boardMsg = ''; drawBoard(); });
    $('cb-lay').addEventListener('click', function () {
      var a = parseInt($('cb-a').value, 10), b = parseInt($('cb-b').value, 10);
      if (!(a >= 0 && b >= 0 && a + b < 100000)) { boardMsg = 'Enter two whole numbers whose sum is under 100,000.'; drawBoard(); return; }
      var A = layDown(a, P), Bc = layDown(b, P); board = A.map(function (n, i) { return n + Bc[i]; });
      boardMsg = 'Both numbers laid down together: the board already shows ' + (a + b).toLocaleString('en') + ', untidily. Tidy it to read it.'; drawBoard();
    });
    drawBoard();

    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.t); try { history.replaceState(null, '', '#' + b.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

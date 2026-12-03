/* Gates and adders.
 *
 * Three plates:
 *   1. Switches: AND is two switches in series, OR two in parallel, NOT a relay whose contact
 *      opens when it is energised, XOR the two-way switches on a staircase. Shannon's 1937
 *      thesis: relay circuits are Boolean algebra.
 *   2. The ripple adder: four full adders in a row. Each adds two bits and a carry and passes
 *      a carry on, so the last sum bit has to wait for every carry before it.
 *   3. The marble counter: a column of toggles. A marble flips the first; if that toggle goes
 *      from 1 to 0 the marble rolls on and flips the next. That is counting in binary, and the
 *      marble that rolls on is the carry.
 *
 * The maths (window.Gates, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  var GATES = {
    and: { name: 'AND', f: function (a, b) { return a & b; }, inputs: 2, how: 'two switches in series: the lamp lights only if both are closed' },
    or: { name: 'OR', f: function (a, b) { return a | b; }, inputs: 2, how: 'two switches side by side: either one closed lights the lamp' },
    not: { name: 'NOT', f: function (a) { return 1 - a; }, inputs: 1, how: 'a relay whose contact is closed at rest: energise its coil and the contact opens' },
    xor: { name: 'XOR', f: function (a, b) { return a ^ b; }, inputs: 2, how: 'two two-way switches, as on a staircase: flipping either one changes the lamp' },
    nand: { name: 'NAND', f: function (a, b) { return 1 - (a & b); }, inputs: 2, how: 'two relay contacts side by side, each closed at rest: the lamp goes out only when both coils are energised' }
  };
  function truthTable(g) {
    var rows = [];
    if (g.inputs === 1) { rows.push([0, g.f(0)]); rows.push([1, g.f(1)]); }
    else for (var a = 0; a <= 1; a++) for (var b = 0; b <= 1; b++) rows.push([a, b, g.f(a, b)]);
    return rows;
  }

  // A full adder from gates: s = a xor b xor c, carry = majority(a, b, c).
  function fullAdder(a, b, c) { var x = a ^ b; return { s: x ^ c, c: (a & b) | (x & c) }; }
  // Add two n-bit numbers with a ripple of full adders. The carry out of bit i is ready after
  // 2(i + 1) gate delays (one xor-and pair per stage); the sum bit i one delay after its carry in.
  function ripple(A, B, n) {
    var c = 0, bits = [];
    for (var i = 0; i < n; i++) { var a = (A >> i) & 1, b = (B >> i) & 1, r = fullAdder(a, b, c); bits.push({ a: a, b: b, cin: c, s: r.s, cout: r.c, carryAt: 2 * (i + 1), sumAt: 2 * i + 1 }); c = r.c; }
    var sum = bits.reduce(function (t, x, i) { return t + (x.s << i); }, 0) + (c << n);
    return { bits: bits, sum: sum, carry: c, settle: 2 * n };
  }

  // The marble counter: drop one marble into toggles t (least significant first).
  function drop(t) {
    var n = t.slice(), path = [];
    for (var i = 0; i < n.length; i++) { path.push(i); if (n[i] === 0) { n[i] = 1; return { t: n, path: path, overflow: false }; } n[i] = 0; }
    return { t: n, path: path, overflow: true };
  }
  function countOf(t) { return t.reduce(function (s, x, i) { return s + (x << i); }, 0); }

  var GA = { GATES: GATES, truthTable: truthTable, fullAdder: fullAdder, ripple: ripple, drop: drop, countOf: countOf };
  global.Gates = GA;
  if (typeof module === 'object' && module.exports) module.exports = GA;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- plate 1: switches ----------
  var sw = { gate: 'and', a: 0, b: 0 };
  function wire(svg, pts, live) { E('polyline', { points: pts.map(function (p) { return p.join(','); }).join(' '), class: 'wire' + (live ? ' live' : '') }, svg); }
  function knife(svg, x, y, closed, live, label) { // a switch from (x,y) to (x+50,y)
    E('circle', { cx: x, cy: y, r: 4, class: 'term' }, svg); E('circle', { cx: x + 50, cy: y, r: 4, class: 'term' }, svg);
    E('line', { x1: x, y1: y, x2: closed ? x + 50 : x + 42, y2: closed ? y : y - 26, class: 'blade' + (live ? ' live' : '') }, svg);
    if (label) T(label, { x: x + 25, y: y + 24, 'text-anchor': 'middle', class: 'tl', 'font-size': 14, 'font-weight': 600 }, svg);
  }
  function lamp(svg, x, y, on) {
    E('circle', { cx: x, cy: y, r: 22, class: 'lamp' + (on ? ' on' : '') }, svg);
    E('path', { d: 'M' + (x - 10) + ',' + (y + 6) + ' q5,-16 10,0 q5,16 10,0', class: 'filament' }, svg);
  }
  function battery(svg, x, y) { E('line', { x1: x - 12, y1: y - 10, x2: x - 12, y2: y + 10, class: 'cell' }, svg); E('line', { x1: x - 4, y1: y - 5, x2: x - 4, y2: y + 5, class: 'cell thick' }, svg); }
  function drawSwitches() {
    var g = GATES[sw.gate], out = g.inputs === 1 ? g.f(sw.a) : g.f(sw.a, sw.b), svg = $('sw-svg'); svg.innerHTML = '';
    var L = 60, R = 560, Y = 70, Yb = 256;
    battery(svg, L, (Y + Yb) / 2);
    wire(svg, [[L - 12, (Y + Yb) / 2 - 10], [L - 12, Y], [L + 20, Y]], out);
    wire(svg, [[L - 4, (Y + Yb) / 2 + 5], [L - 4, Yb], [R, Yb], [R, Y + 44]], out);
    lamp(svg, R, Y + 22, out);
    if (sw.gate === 'and') { wire(svg, [[L + 20, Y], [140, Y]], out); knife(svg, 140, Y, sw.a, out, 'a'); wire(svg, [[190, Y], [300, Y]], out); knife(svg, 300, Y, sw.b, out, 'b'); wire(svg, [[350, Y], [R - 22, Y], [R - 22, Y + 22]], out); }
    if (sw.gate === 'or') {
      wire(svg, [[L + 20, Y], [180, Y], [180, Y + 70], [220, Y + 70]], out); wire(svg, [[180, Y], [220, Y]], out);
      knife(svg, 220, Y, sw.a, sw.a, 'a'); knife(svg, 220, Y + 70, sw.b, sw.b, 'b');
      wire(svg, [[270, Y], [330, Y], [R - 22, Y], [R - 22, Y + 22]], out); wire(svg, [[270, Y + 70], [330, Y + 70], [330, Y]], out);
    }
    if (sw.gate === 'xor') { // staircase: each switch chooses the upper or lower traveller
      var y1 = Y - 10, y2 = Y + 50;
      wire(svg, [[L + 20, Y], [150, Y]], out); E('circle', { cx: 150, cy: Y, r: 4, class: 'term' }, svg);
      E('line', { x1: 150, y1: Y, x2: 200, y2: sw.a ? y2 : y1, class: 'blade' + (out ? ' live' : '') }, svg);
      wire(svg, [[200, y1], [380, y1]], out && !sw.a); wire(svg, [[200, y2], [380, y2]], out && sw.a);
      [y1, y2].forEach(function (yy) { E('circle', { cx: 200, cy: yy, r: 4, class: 'term' }, svg); E('circle', { cx: 380, cy: yy, r: 4, class: 'term' }, svg); });
      E('line', { x1: 430, y1: Y, x2: 380, y2: sw.b ? y1 : y2, class: 'blade' + (out ? ' live' : '') }, svg); E('circle', { cx: 430, cy: Y, r: 4, class: 'term' }, svg);
      wire(svg, [[430, Y], [R - 22, Y], [R - 22, Y + 22]], out);
      T('a', { x: 175, y: Y + 86, 'text-anchor': 'middle', class: 'tl', 'font-size': 14, 'font-weight': 600 }, svg); T('b', { x: 405, y: Y + 86, 'text-anchor': 'middle', class: 'tl', 'font-size': 14, 'font-weight': 600 }, svg);
      T('downstairs', { x: 175, y: Y + 104, 'text-anchor': 'middle', class: 'tm', 'font-size': 11 }, svg); T('upstairs', { x: 405, y: Y + 104, 'text-anchor': 'middle', class: 'tm', 'font-size': 11 }, svg);
    }
    if (sw.gate === 'not' || sw.gate === 'nand') {
      var relays = sw.gate === 'not' ? [['a', sw.a, 180]] : [['a', sw.a, 160], ['b', sw.b, 320]];
      // NOT: the lamp circuit runs through a normally-closed contact; NAND: two such contacts in parallel
      if (sw.gate === 'not') { wire(svg, [[L + 20, Y], [180, Y]], out); wire(svg, [[230, Y], [R - 22, Y], [R - 22, Y + 22]], out); }
      else { wire(svg, [[L + 20, Y], [130, Y], [130, Y + 90], [320, Y + 90]], out); wire(svg, [[130, Y], [160, Y]], out); wire(svg, [[210, Y], [400, Y], [R - 22, Y], [R - 22, Y + 22]], out); wire(svg, [[370, Y + 90], [400, Y + 90], [400, Y]], out); }
      relays.forEach(function (r, k) {
        var x = r[2], y = sw.gate === 'nand' && k === 1 ? Y + 90 : Y, on = r[1];
        E('circle', { cx: x, cy: y, r: 4, class: 'term' }, svg); E('circle', { cx: x + 50, cy: y, r: 4, class: 'term' }, svg);
        E('line', { x1: x, y1: y, x2: on ? x + 42 : x + 50, y2: on ? y + 22 : y, class: 'blade' + (out ? ' live' : '') }, svg);
        E('rect', { x: x + 8, y: y + 30, width: 34, height: 22, rx: 4, class: 'coil' + (on ? ' live' : '') }, svg);
        T('coil ' + r[0], { x: x + 25, y: y + 68, 'text-anchor': 'middle', class: 'tm', 'font-size': 11 }, svg);
      });
    }
    // switch buttons and the truth table
    $('sw-a').textContent = (g.inputs === 1 || sw.gate === 'nand' ? 'Coil a: ' : 'Switch a: ') + (sw.a ? 'on (1)' : 'off (0)'); $('sw-a').setAttribute('aria-pressed', sw.a ? 'true' : 'false');
    $('sw-b').hidden = g.inputs === 1; $('sw-b').textContent = (sw.gate === 'nand' ? 'Coil b: ' : 'Switch b: ') + (sw.b ? 'on (1)' : 'off (0)'); $('sw-b').setAttribute('aria-pressed', sw.b ? 'true' : 'false');
    $('sw-how').textContent = g.name + ': ' + g.how + '.';
    var rows = truthTable(g);
    $('sw-table').innerHTML = '<thead><tr>' + (g.inputs === 1 ? '<th>a</th>' : '<th>a</th><th>b</th>') + '<th>lamp</th></tr></thead><tbody>' + rows.map(function (r) {
      var now = g.inputs === 1 ? r[0] === sw.a : r[0] === sw.a && r[1] === sw.b;
      return '<tr' + (now ? ' class="now"' : '') + '>' + r.map(function (v) { return '<td>' + v + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody>';
    $('sw-read').textContent = 'The lamp is ' + (out ? 'on (1).' : 'off (0).');
  }

  // ---------- plate 2: ripple adder ----------
  var N = 4, ad = { A: 11, B: 7, t: 99, timer: 0 };
  function drawAdder() {
    var svg = $('ad-svg'); svg.innerHTML = '';
    var r = ripple(ad.A, ad.B, N), W = 140, X0 = 600;
    for (var i = 0; i < N; i++) {
      var x = X0 - i * W, bit = r.bits[i], carryReady = ad.t >= bit.carryAt, sumReady = ad.t >= bit.sumAt;
      E('rect', { x: x - 45, y: 90, width: 90, height: 70, rx: 8, class: 'fa' + (ad.t >= 2 * i && ad.t < bit.carryAt ? ' busy' : '') }, svg);
      T('full adder', { x: x, y: 116, 'text-anchor': 'middle', class: 'tm', 'font-size': 11 }, svg);
      T(bit.a + ' + ' + bit.b + ' + ' + (i === 0 || ad.t >= r.bits[i - 1].carryAt ? bit.cin : '?'), { x: x, y: 142, 'text-anchor': 'middle', class: 'tl', 'font-size': 15, 'font-family': 'IBM Plex Mono, monospace' }, svg);
      // inputs
      T('a' + i + ' = ' + bit.a, { x: x - 22, y: 60, 'text-anchor': 'middle', class: 'tl bitlab', 'font-size': 13 }, svg); E('line', { x1: x - 22, y1: 66, x2: x - 22, y2: 90, class: 'wire live' }, svg);
      T('b' + i + ' = ' + bit.b, { x: x + 22, y: 40, 'text-anchor': 'middle', class: 'tl bitlab', 'font-size': 13 }, svg); E('line', { x1: x + 22, y1: 46, x2: x + 22, y2: 90, class: 'wire live' }, svg);
      // sum out
      E('line', { x1: x, y1: 160, x2: x, y2: 196, class: 'wire' + (sumReady ? ' live' : '') }, svg);
      E('rect', { x: x - 18, y: 196, width: 36, height: 36, rx: 6, class: 'sbit' + (sumReady && bit.s ? ' one' : '') }, svg);
      T(sumReady ? String(bit.s) : '?', { x: x, y: 220, 'text-anchor': 'middle', class: 'tl', 'font-size': 18, 'font-weight': 600 }, svg);
      T('s' + i, { x: x, y: 250, 'text-anchor': 'middle', class: 'tm', 'font-size': 11 }, svg);
      // carry to the left
      E('line', { x1: x - 45, y1: 125, x2: x - W + 45, y2: 125, class: 'wire carry' + (carryReady ? ' live' : '') }, svg);
      T(carryReady ? 'c=' + bit.cout : 'c=?', { x: x - W / 2, y: 118, 'text-anchor': 'middle', class: 'tm', 'font-size': 12 }, svg);
    }
    var xL = X0 - N * W, carryOut = ad.t >= r.bits[N - 1].carryAt;
    E('rect', { x: xL + 27, y: 196, width: 36, height: 36, rx: 6, class: 'sbit' + (carryOut && r.carry ? ' one' : '') }, svg);
    T(carryOut ? String(r.carry) : '?', { x: xL + 45, y: 220, 'text-anchor': 'middle', class: 'tl', 'font-size': 18, 'font-weight': 600 }, svg);
    T('carry out', { x: xL + 45, y: 250, 'text-anchor': 'middle', class: 'tm', 'font-size': 11 }, svg);
    var done = ad.t >= r.settle;
    $('ad-read').innerHTML = (done ? '<span class="big">' + ad.A + ' + ' + ad.B + ' = ' + r.sum + '</span><br>' : '') + '<span class="small">Time: ' + Math.min(ad.t, r.settle) + ' of ' + r.settle + ' gate delays. ' + (done ? 'Every carry has arrived.' : 'The carries are still rippling to the left.') + '</span>';
    ['A', 'B'].forEach(function (k) { var box = $('ad-' + k); box.querySelectorAll('button').forEach(function (bt) { var i = +bt.dataset.i, v = (ad[k] >> i) & 1; bt.textContent = v; bt.classList.toggle('on', !!v); bt.setAttribute('aria-pressed', v ? 'true' : 'false'); }); $('ad-' + k + 'v').textContent = '= ' + ad[k]; });
  }
  function runAdder() {
    clearInterval(ad.timer); var settle = 2 * N;
    if (reduce) { ad.t = settle; drawAdder(); return; }
    ad.t = 0; drawAdder();
    ad.timer = setInterval(function () { ad.t++; drawAdder(); if (ad.t >= settle) clearInterval(ad.timer); }, 450);
  }

  // ---------- plate 3: marble counter ----------
  var mc = { t: [0, 0, 0, 0, 0, 0], path: [], count: 0, over: false };
  function drawMarbles() {
    var svg = $('mc-svg'); svg.innerHTML = '';
    var n = mc.t.length, X = 160, Y0 = 50, dy = 62;
    E('path', { d: 'M40,20 L' + (X - 30) + ',' + (Y0 - 20), class: 'chute' }, svg);
    for (var i = 0; i < n; i++) {
      var y = Y0 + i * dy, v = mc.t[i], hit = mc.path.indexOf(i) >= 0;
      E('rect', { x: X - 50, y: y - 18, width: 100, height: 36, rx: 6, class: 'slot' + (hit ? ' hit' : '') }, svg);
      E('line', { x1: X, y1: y, x2: X + (v ? 34 : -34), y2: y + 14, class: 'flip' }, svg);
      E('circle', { cx: X, cy: y, r: 5, class: 'term' }, svg);
      T(String(v), { x: X + 80, y: y + 6, 'text-anchor': 'middle', class: 'tl', 'font-size': 20, 'font-weight': 600 }, svg);
      T('2^' + i + ' = ' + (1 << i), { x: X + 160, y: y + 6, 'text-anchor': 'middle', class: 'tm', 'font-size': 15 }, svg);
      if (i < n - 1) E('line', { x1: X - 40, y1: y + 18, x2: X - 40, y2: y + dy - 18, class: 'chute thin' }, svg);
      if (mc.path.length && i === mc.path[mc.path.length - 1]) E('circle', { cx: X + (v ? -26 : 26), cy: y + 26, r: 8, class: 'marble' }, svg);
    }
    $('mc-read').innerHTML = '<span class="big">' + mc.count + '</span> marble' + (mc.count === 1 ? '' : 's') + ' dropped; the toggles read <b>' + mc.t.slice().reverse().join('') + '</b> in binary = ' + countOf(mc.t) + (mc.over ? ' (the last marble rolled off the bottom: the counter has wrapped round to 0).' : '.') +
      (mc.path.length ? '<br><span class="small">The last marble flipped ' + mc.path.length + ' toggle' + (mc.path.length === 1 ? '' : 's') + (mc.path.length > 1 ? ': every 1 it met became 0 and sent it on, the carry, until a 0 caught it' : '') + '.</span>' : '');
  }
  function dropOne() { var r = drop(mc.t); mc.t = r.t; mc.path = r.path; mc.count++; mc.over = r.overflow; drawMarbles(); }

  // ---------- plates and start-up ----------
  var names = ['switches', 'adder', 'marbles'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'switches';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function start() {
    $('sw-gate').addEventListener('change', function () { sw.gate = $('sw-gate').value; drawSwitches(); });
    $('sw-a').addEventListener('click', function () { sw.a ^= 1; drawSwitches(); });
    $('sw-b').addEventListener('click', function () { sw.b ^= 1; drawSwitches(); });
    drawSwitches();
    ['A', 'B'].forEach(function (k) {
      var box = $('ad-' + k);
      for (var i = N - 1; i >= 0; i--) (function (i) { var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'bit'; bt.dataset.i = i; bt.setAttribute('aria-label', k.toLowerCase() + i + ', worth ' + (1 << i)); bt.addEventListener('click', function () { ad[k] ^= 1 << i; ad.t = 99; clearInterval(ad.timer); drawAdder(); }); box.appendChild(bt); })(i);
    });
    $('ad-run').addEventListener('click', runAdder);
    drawAdder();
    $('mc-drop').addEventListener('click', dropOne);
    $('mc-drop8').addEventListener('click', function () { for (var i = 0; i < 8; i++) dropOne(); });
    $('mc-reset').addEventListener('click', function () { mc.t = mc.t.map(function () { return 0; }); mc.path = []; mc.count = 0; mc.over = false; drawMarbles(); });
    drawMarbles();
    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.t); try { history.replaceState(null, '', '#' + b.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

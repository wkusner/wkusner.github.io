/* Tallies and knots.
 *
 * Three plates:
 *   1. Tally marks: one mark per thing, grouped so the eye can count: the five-bar gate, the
 *      Chinese 正 (five strokes), and the dot-and-line square that counts ten.
 *   2. The split tally: the Exchequer cut notches of set widths for pounds, shillings and pence
 *      across a hazel stick, then split it lengthways; each party kept a half, and the halves
 *      had to match, so neither could add or cut away a notch alone.
 *   3. The quipu: knotted cords, a base-ten place system. Single knots in a cluster for each
 *      power of ten, a long knot of 2 to 9 turns for the units, a figure-eight for a unit of 1,
 *      and an empty place for zero; a top cord can carry the sum of its pendants.
 *
 * The maths (window.Tallies, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  // ---------- tally marks ----------
  function groups(n, size) { var g = []; while (n > 0) { g.push(Math.min(size, n)); n -= size; } return g; }

  // ---------- the Exchequer tally ----------
  // Notches by value, widest first, as the Dialogue concerning the Exchequer (about 1179) describes:
  // a palm's breadth for £1000, a thumb's for £100, a little finger's for £20, a swollen barleycorn
  // for £1, a smaller cut for a shilling, and a bare slit for a penny.
  var NOTCHES = [
    { key: 'k', value: 240000, name: '£1,000', width: 34, depth: 26 },
    { key: 'h', value: 24000, name: '£100', width: 18, depth: 22 },
    { key: 't', value: 4800, name: '£20', width: 11, depth: 18 },
    { key: 'p', value: 240, name: '£1', width: 6, depth: 13 },
    { key: 's', value: 12, name: '1s', width: 3, depth: 8 },
    { key: 'd', value: 1, name: '1d', width: 0, depth: 6 }
  ];
  function toPence(L, s, d) { return Math.round(L) * 240 + Math.round(s) * 12 + Math.round(d); }
  function notchesFor(pence) {
    var out = [];
    NOTCHES.forEach(function (n) { var k = Math.floor(pence / n.value); for (var i = 0; i < k; i++) out.push(n.key); pence -= k * n.value; });
    return out;
  }
  function valueOfNotches(keys) { return keys.reduce(function (s, k) { return s + NOTCHES.find(function (n) { return n.key === k; }).value; }, 0); }
  function lsd(pence) { var L = Math.floor(pence / 240), s = Math.floor((pence % 240) / 12), d = pence % 12; return '£' + L.toLocaleString('en') + ' ' + s + 's ' + d + 'd'; }

  // ---------- the quipu ----------
  // A cord, top to bottom: for each place from the highest down to the tens, a cluster of that
  // many single knots (or a gap for 0); then the units as a long knot (2..9 turns), a figure-eight
  // (1), or nothing (0).
  function knots(n, places) {
    var ds = String(n).split('').map(Number);
    while (ds.length < places) ds.unshift(0);
    return ds.map(function (d, i) {
      var units = i === ds.length - 1;
      if (!units) return { place: ds.length - 1 - i, kind: d ? 'single' : 'none', count: d };
      return { place: 0, kind: d === 0 ? 'none' : d === 1 ? 'eight' : 'long', count: d };
    });
  }
  function readKnots(ks) { return ks.reduce(function (s, k) { return s * 10 + k.count; }, 0); }

  var TA = { groups: groups, NOTCHES: NOTCHES, toPence: toPence, notchesFor: notchesFor, valueOfNotches: valueOfNotches, lsd: lsd, knots: knots, readKnots: readKnots };
  global.Tallies = TA;
  if (typeof module === 'object' && module.exports) module.exports = TA;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }

  // ---------- plate 1 ----------
  function drawMarks() {
    var n = +$('tm-n').value; $('tm-no').value = n;
    var svg = $('tm-svg'); svg.innerHTML = ''; layoutTall(svg, n);
    $('tm-read').textContent = n + ' = ' + Math.floor(n / 5) + ' gate' + (Math.floor(n / 5) === 1 ? '' : 's') + (n % 5 ? ' and ' + (n % 5) : '') + '; ' + Math.floor(n / 10) + ' square' + (Math.floor(n / 10) === 1 ? '' : 's') + (n % 10 ? ' and ' + (n % 10) : '') + '.';
  }
  function layoutTall(svg, n) {
    var y0 = 0;
    function block(title, size, perRow, cellW, cellH, draw) {
      T(title, { x: 10, y: y0 + 20, class: 'tm', 'font-size': 13 }, svg);
      var gs = groups(n, size);
      gs.forEach(function (g, i) { draw(g, 16 + (i % perRow) * cellW, y0 + 36 + Math.floor(i / perRow) * cellH); });
      y0 += 36 + Math.ceil(gs.length / perRow) * cellH + 10;
    }
    block('Five-bar gate', 5, 10, 66, 56, function (g, gx, gy) { for (var k = 0; k < Math.min(g, 4); k++) E('line', { x1: gx + 2 + k * 11, y1: gy, x2: gx + 2 + k * 11, y2: gy + 40, class: 'mark' }, svg); if (g === 5) E('line', { x1: gx - 6, y1: gy + 34, x2: gx + 44, y2: gy + 6, class: 'mark' }, svg); });
    var Z = [[0, 0, 40, 0], [20, 0, 20, 40], [20, 20, 36, 20], [6, 18, 6, 40], [-2, 40, 42, 40]];
    block('正', 5, 12, 54, 54, function (g, gx, gy) { for (var k = 0; k < g; k++) { var s = Z[k]; E('line', { x1: gx + s[0], y1: gy + s[1], x2: gx + s[2], y2: gy + s[3], class: 'mark' }, svg); } });
    var C = [[0, 0], [40, 0], [0, 40], [40, 40]], S = [[0, 0, 40, 0], [40, 0, 40, 40], [40, 40, 0, 40], [0, 40, 0, 0], [0, 0, 40, 40], [40, 0, 0, 40]];
    block('Dot and line (tens)', 10, 12, 56, 56, function (g, gx, gy) { for (var k = 0; k < Math.min(g, 4); k++) E('circle', { cx: gx + C[k][0], cy: gy + C[k][1], r: 4, class: 'dot' }, svg); for (k = 4; k < g; k++) { var s = S[k - 4]; E('line', { x1: gx + s[0], y1: gy + s[1], x2: gx + s[2], y2: gy + s[3], class: 'mark thin' }, svg); } });
    svg.setAttribute('viewBox', '0 0 680 ' + y0);
  }

  // ---------- plate 2 ----------
  var stick = { keys: [], stock: [], foil: [], split: false };
  function drawStick() {
    var svg = $('st-svg'); svg.innerHTML = '';
    var X0 = 30, len = 620, top = 60, h = 34, gap = stick.split ? 40 : 0;
    // the notches, laid along the stick, largest at the left, a space between kinds
    var xs = [], x = X0 + 30, prev = null;
    stick.keys.forEach(function (k) { var n = NOTCHES.find(function (q) { return q.key === k; }); if (prev && prev !== k) x += 10; xs.push({ x: x, n: n }); x += Math.max(4, n.width) + 6; prev = k; });
    function half(y, notches, label, flip) {
      E('rect', { x: X0, y: y, width: len, height: h, rx: 6, class: 'wood' }, svg);
      notches.forEach(function (q) {
        var n = q.n, cx = q.x + n.width / 2, edge = flip ? y + h : y;
        if (n.width === 0) E('line', { x1: cx, y1: edge, x2: cx, y2: edge + (flip ? -1 : 1) * n.depth, class: 'slit' }, svg);
        else E('polygon', { points: (cx - n.width / 2) + ',' + edge + ' ' + (cx + n.width / 2) + ',' + edge + ' ' + cx + ',' + (edge + (flip ? -1 : 1) * n.depth), class: 'notch' }, svg);
      });
      T(label, { x: X0 + len + 6, y: y + h / 2 + 4, class: 'tm', 'font-size': 12 }, svg);
    }
    if (!stick.split) {
      half(top, xs, '', false);
    } else {
      var place = function (keys) { var out = [], x = X0 + 30, prev = null; keys.forEach(function (k) { var n = NOTCHES.find(function (q) { return q.key === k; }); if (prev && prev !== k) x += 10; out.push({ x: x, n: n }); x += Math.max(4, n.width) + 6; prev = k; }); return out; };
      half(top - gap / 2 - 6, place(stick.stock), 'stock', false);
      half(top + h / 2 + gap / 2, place(stick.foil), 'foil', false);
    }
    var match = stick.stock.join() === stick.foil.join();
    $('st-read').innerHTML = '<span class="big">' + lsd(valueOfNotches(stick.split ? stick.stock : stick.keys)) + '</span>' +
      (stick.split ? '<br><span class="small">Stock reads ' + lsd(valueOfNotches(stick.stock)) + ', foil reads ' + lsd(valueOfNotches(stick.foil)) + '.</span>' : '');
    var st = $('st-status');
    if (stick.split && stick.joined) { st.className = 'status ' + (match ? 'good' : 'warn'); st.textContent = match ? 'The halves fit: the notches run straight across both. The debt stands as cut.' : 'The halves do not fit: a notch on one has no partner on the other. The forgery shows at once.'; }
    else if (stick.split) { st.className = 'status'; st.textContent = 'Split. The stock (the longer half) goes to the one who paid, the foil stays with the Exchequer.'; }
    else { st.className = 'status'; st.textContent = stick.keys.length + ' notches.'; }
    $('st-split').disabled = stick.split || !stick.keys.length; $('st-forge').disabled = !stick.split; $('st-join').disabled = !stick.split;
  }
  function cut() {
    var L = +$('st-l').value || 0, s = +$('st-s').value || 0, d = +$('st-d').value || 0, pence = toPence(L, s, d);
    if (pence <= 0 || pence > 240 * 9999) { $('st-status').className = 'status warn'; $('st-status').textContent = 'Enter a sum from 1d to £9,999.'; return; }
    stick.keys = notchesFor(pence); stick.split = false; stick.joined = false; drawStick();
  }

  // ---------- plate 3 ----------
  var q = { cords: [], top: 0, answer: null };
  function drawQuipu() {
    var svg = $('qu-svg'); svg.innerHTML = '';
    var places = 4, X0 = 70, dx = 120, topY = 40, placeY = function (p) { return topY + 50 + (places - 1 - p) * 70; };
    var cords = q.cords.concat(q.showSum ? [q.cords.reduce(function (a, b) { return a + b; }, 0)] : []);
    E('line', { x1: 20, y1: topY, x2: X0 + dx * (cords.length - 0.5), y2: topY, class: 'topcord' }, svg);
    for (var p = 0; p < places; p++) { E('line', { x1: 20, y1: placeY(p), x2: X0 + dx * (cords.length - 0.5), y2: placeY(p), class: 'guide' }, svg); T(['ones', 'tens', 'hundreds', 'thousands'][p], { x: 8, y: placeY(p) - 6, class: 'tm', 'font-size': 10 }, svg); }
    cords.forEach(function (n, i) {
      var cx = X0 + dx * i, sum = q.showSum && i === cords.length - 1, hide = q.answer !== null && i === q.answer;
      E('path', { d: 'M' + cx + ',' + topY + ' C' + (cx + 4) + ',' + (topY + 120) + ' ' + (cx - 4) + ',' + (topY + 240) + ' ' + cx + ',' + (topY + 330), class: 'cord' + (sum ? ' sumcord' : '') }, svg);
      knots(n, places).forEach(function (k) {
        var y = placeY(k.place);
        if (k.kind === 'single') for (var j = 0; j < k.count; j++) E('circle', { cx: cx, cy: y - (k.count - 1) * 6 + j * 12, r: 5, class: 'knot' }, svg);
        if (k.kind === 'long') { var hgt = 8 + k.count * 5; E('rect', { x: cx - 6, y: y - hgt / 2, width: 12, height: hgt, rx: 6, class: 'knot' }, svg); for (j = 1; j < k.count; j++) E('line', { x1: cx - 6, y1: y - hgt / 2 + j * hgt / k.count, x2: cx + 6, y2: y - hgt / 2 + j * hgt / k.count - 3, class: 'turn' }, svg); }
        if (k.kind === 'eight') { E('path', { d: 'M' + cx + ',' + (y - 10) + ' c 9,0 9,10 0,10 c -9,0 -9,10 0,10 c 9,0 9,-10 0,-10 c -9,0 -9,-10 0,-10', class: 'eight' }, svg); }
      });
      T(hide ? '?' : String(n), { x: cx, y: topY + 360, 'text-anchor': 'middle', class: sum ? 'tl sumlab' : 'tl', 'font-size': 15, 'font-weight': 600 }, svg);
      if (sum) T('sum cord', { x: cx, y: topY + 378, 'text-anchor': 'middle', class: 'tm', 'font-size': 11 }, svg);
    });
    svg.setAttribute('viewBox', '0 0 ' + Math.max(520, X0 + dx * cords.length) + ' 430');
  }
  function quNew() {
    var k = 4; q.cords = []; for (var i = 0; i < k; i++) q.cords.push(Math.floor(Math.random() * (i === 0 ? 2000 : 900)) + (Math.random() < 0.3 ? 0 : 1));
    q.cords[1] = q.cords[1] - (q.cords[1] % 10) + 1; // one cord shows a figure-eight
    q.cords[2] = q.cords[2] - (q.cords[2] % 100) % 100 + (q.cords[2] % 10);  // and one has a zero place
    q.answer = Math.floor(Math.random() * k); q.showSum = $('qu-sum').checked;
    $('qu-guess').value = ''; $('qu-status').className = 'status'; $('qu-status').textContent = 'Read the cord marked ? and type its number.';
    drawQuipu();
  }
  function quCheck() {
    var g = parseInt($('qu-guess').value, 10), want = q.cords[q.answer], st = $('qu-status');
    if (g === want) { st.className = 'status good'; st.textContent = 'Right: ' + want + '.'; q.answer = null; drawQuipu(); }
    else { st.className = 'status warn'; st.textContent = 'Not quite. Count the clusters place by place, top to bottom; a long knot’s turns are the units.'; }
  }
  function quTie() {
    var vals = $('qu-tie').value.split(/[\s,]+/).map(function (s) { return parseInt(s, 10); }).filter(function (n) { return n >= 0 && n <= 9999; }).slice(0, 6);
    if (!vals.length) return;
    q.cords = vals; q.answer = null; q.showSum = $('qu-sum').checked; drawQuipu();
    $('qu-status').className = 'status'; $('qu-status').textContent = 'Tied: ' + vals.join(', ') + (q.showSum ? '; the sum cord holds ' + vals.reduce(function (a, b) { return a + b; }, 0) + ' (up to 9,999 shows on this frame of four places).' : '.');
  }

  // ---------- plates and start-up ----------
  var names = ['marks', 'split', 'quipu'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'marks';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function start() {
    $('tm-n').addEventListener('input', drawMarks); drawMarks();
    $('st-cut').addEventListener('click', cut);
    $('st-split').addEventListener('click', function () { stick.split = true; stick.joined = false; stick.stock = stick.keys.slice(); stick.foil = stick.keys.slice(); drawStick(); });
    $('st-forge').addEventListener('click', function () { stick.stock.unshift('h'); stick.stock.sort(function (a, b) { return 'khtpsd'.indexOf(a) - 'khtpsd'.indexOf(b); }); stick.joined = false; drawStick(); $('st-status').textContent = 'Someone has cut an extra £100 notch into the stock alone. Now join the halves.'; });
    $('st-join').addEventListener('click', function () { stick.joined = true; drawStick(); });
    cut();
    $('qu-new').addEventListener('click', quNew);
    $('qu-check').addEventListener('click', quCheck);
    $('qu-guess').addEventListener('keydown', function (e) { if (e.key === 'Enter') quCheck(); });
    $('qu-tiebtn').addEventListener('click', quTie);
    $('qu-sum').addEventListener('change', function () { q.showSum = $('qu-sum').checked; drawQuipu(); });
    quNew();
    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.t); try { history.replaceState(null, '', '#' + b.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

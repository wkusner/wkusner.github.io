/* The table of logarithms.
 *
 * Three plates:
 *   1. Look it up: a four-figure table of common logarithms with proportional parts, used to
 *      multiply and divide by adding and subtracting, as a slide rule does by sliding.
 *   2. Before logarithms: multiplying with a cosine table (prosthaphaeresis) and with a table
 *      of quarter squares.
 *   3. The first page wears out: the first digits of much real data are not uniform but
 *      log-uniform (Newcomb 1881, Benford 1938), which is the spacing of the slide rule's D scale.
 *
 * The maths (window.LogTables, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  // ---------- the four-figure table ----------
  // entry(r, c): the mantissa of the three-figure number r.c (r = 10..99, c = 0..9), in units of
  // 1/10000, rounded as a printed table rounds it. entry(100, 0) is 10000, the next page's 1.
  function entry(r, c) { return Math.round(10000 * Math.log10((10 * r + c) / 100)); }

  // The proportional part for a fourth figure d on row r: d tenths of the row's mean difference
  // (the mean step from one column to the next).
  // A printed table gives one set per row; rows 10..19 are where it is least accurate.
  function meanDiff(r) { return (entry(r + 1, 0) - entry(r, 0)) / 10; }
  function pp(r, d) { return Math.round(d * meanDiff(r) / 10); }

  // Split x > 0 into four significant figures: x = (row.col d) x 10^k, with row 10..99.
  function figures(x) {
    if (!(x > 0) || !isFinite(x)) return null;
    var k = Math.floor(Math.log10(x));
    var n = Math.round(x / Math.pow(10, k) * 1000);  // 1000..10000
    if (n >= 10000) { n = 1000; k += 1; }
    return { k: k, row: Math.floor(n / 100), col: Math.floor(n / 10) % 10, d: n % 10, n: n };
  }

  // Look x up: characteristic k and the mantissa as the table gives it (entry + proportional part).
  function lookUp(x) {
    var f = figures(x);
    if (!f) return null;
    var e = entry(f.row, f.col), p = pp(f.row, f.d);
    return {
      x: x, k: f.k, row: f.row, col: f.col, d: f.d, entry: e, pp: p, mantissa: e + p,
      log: f.k + (e + p) / 10000, trueLog: Math.log10(x), rounded: f.n / 1000 * Math.pow(10, f.k)
    };
  }

  // Antilogarithm read backwards from the same table: find the last body entry not above the
  // mantissa, then the fourth figure whose proportional part comes nearest to what is left.
  function antiLog(L) {
    var k = Math.floor(L), m = Math.round((L - k) * 10000);
    if (m >= 10000) { m -= 10000; k += 1; }
    var row = 10, col = 0;
    for (var r = 10; r <= 99; r++) for (var c = 0; c <= 9; c++) if (entry(r, c) <= m) { row = r; col = c; }
    var left = m - entry(row, col), d = 0, best = Infinity;
    for (var dd = 0; dd <= 9; dd++) { var gap = Math.abs(pp(row, dd) - left); if (gap < best) { best = gap; d = dd; } }
    var digits = row * 100 + col * 10 + d;  // 1000..9999
    return { k: k, mantissa: m, row: row, col: col, left: left, d: d, pp: pp(row, d), digits: digits, value: digits / 1000 * Math.pow(10, k) };
  }

  // Multiply or divide two positive numbers with the table.
  function compute(a, b, op) {
    var A = lookUp(a), B = lookUp(b);
    if (!A || !B) return null;
    var sum = op === 'div' ? A.log - B.log : A.log + B.log;
    var R = antiLog(sum);
    var exact = op === 'div' ? a / b : a * b;
    return { a: A, b: B, op: op, sum: sum, result: R, exact: exact, relErr: R.value / exact - 1 };
  }

  // ---------- before logarithms ----------
  // Prosthaphaeresis: scale a and b into (0.1, 1], read their angles from a cosine table, and use
  // cos A cos B = (cos(A - B) + cos(A + B)) / 2. The table here is to four figures, angles to 0.1 degree.
  var DEG = Math.PI / 180;
  function cos4(deg) { return Math.round(10000 * Math.cos(deg * DEG)) / 10000; }
  function arccosTable(v) {  // the table angle, to 0.1 degree, whose cosine is nearest v
    var best = 0, gap = Infinity;
    for (var t = 0; t <= 900; t++) { var g = Math.abs(cos4(t / 10) - v); if (g < gap) { gap = g; best = t / 10; } }
    return best;
  }
  function scaleUnit(x) { var k = Math.ceil(Math.log10(x)); var s = x / Math.pow(10, k); if (s > 1) { s /= 10; k += 1; } return { s: s, k: k }; }
  function prosthaphaeresis(a, b) {
    if (!(a > 0 && b > 0)) return null;
    var sa = scaleUnit(a), sb = scaleUnit(b);
    var A = arccosTable(sa.s), B = arccosTable(sb.s);
    var cm = cos4(Math.abs(A - B)), cp = cos4(A + B);
    var half = (cm + cp) / 2, value = half * Math.pow(10, sa.k + sb.k);
    return { sa: sa, sb: sb, A: A, B: B, diff: Math.round(Math.abs(A - B) * 10) / 10, sumAng: Math.round((A + B) * 10) / 10, cm: cm, cp: cp, half: half, value: value, exact: a * b, relErr: value / (a * b) - 1 };
  }
  // Quarter squares: ab = q(a + b) - q(a - b), with q(n) = floor(n^2 / 4), exact for whole numbers.
  function q(n) { return Math.floor(n * n / 4); }
  function quarterSquares(a, b) {
    if (!(Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= 0)) return null;
    return { s: a + b, t: Math.abs(a - b), qs: q(a + b), qt: q(Math.abs(a - b)), value: q(a + b) - q(Math.abs(a - b)) };
  }

  // ---------- first digits ----------
  function firstDigit(x) { x = Math.abs(x); if (!(x > 0) || !isFinite(x)) return 0; return Math.floor(x / Math.pow(10, Math.floor(Math.log10(x)))); }
  function benford(d) { return Math.log10(1 + 1 / d); }
  // A small seeded generator, so a sample can be drawn again.
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  // Sources of numbers. Each returns the mantissa log10(x) mod 1 for n numbers (enough for digits,
  // pages and units, and it never overflows: 2^5000 is fine as 5000 log10 2).
  var SOURCES = {
    powers2: { name: 'Powers of 2', note: '2, 4, 8, 16, ... Benford exactly in the long run, because log 2 is irrational.',
      logs: function (n) { var out = []; for (var i = 1; i <= n; i++) out.push(i * Math.LOG10E * Math.LN2); return out; } },
    fib: { name: 'Fibonacci numbers', note: '1, 1, 2, 3, 5, 8, ... they grow like a power of the golden ratio, so they are Benford too.',
      logs: function (n) { var out = [], phi = (1 + Math.sqrt(5)) / 2, l5 = Math.log10(Math.sqrt(5)); var a = 1, b = 1;
        for (var i = 1; i <= n; i++) { if (i <= 70) { out.push(Math.log10(a)); var t = a + b; a = b; b = t; } else out.push(i * Math.log10(phi) - l5); } return out; } },
    products: { name: 'Products of random numbers', note: 'Each number is a product of k numbers drawn evenly from 1 to 10. One factor is flat; a few already look like Benford.',
      logs: function (n, k, seed) { var r = rng(seed), out = []; for (var i = 0; i < n; i++) { var L = 0; for (var j = 0; j < k; j++) L += Math.log10(1 + 9 * r()); out.push(L); } return out; } },
    uniform: { name: 'Whole numbers 1 to 999, evenly', note: 'Every first digit equally likely: not Benford, and changing units moves it.',
      logs: function (n, k, seed) { var r = rng(seed), out = []; for (var i = 0; i < n; i++) out.push(Math.log10(1 + Math.floor(999 * r()))); return out; } }
  };

  // Count first digits (and the table's nine pages: the page is the first digit) after a change of
  // units by the factor c, i.e. adding log10 c to every logarithm.
  function digitCounts(logs, c) {
    var shift = Math.log10(c || 1), counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (var i = 0; i < logs.length; i++) { var m = logs[i] + shift; m -= Math.floor(m); var d = Math.floor(Math.pow(10, m) + 1e-12); if (d > 9) d = 9; counts[d]++; }
    return counts;
  }

  var LT = {
    entry: entry, meanDiff: meanDiff, pp: pp, figures: figures, lookUp: lookUp, antiLog: antiLog, compute: compute,
    cos4: cos4, arccosTable: arccosTable, prosthaphaeresis: prosthaphaeresis, q: q, quarterSquares: quarterSquares,
    firstDigit: firstDigit, benford: benford, rng: rng, SOURCES: SOURCES, digitCounts: digitCounts
  };
  global.LogTables = LT;
  if (typeof module === 'object' && module.exports) module.exports = LT;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }
  function m4(m) { return String(m).padStart(4, '0'); }
  function sci(k) { return k === 0 ? '' : ' × 10<sup>' + (k < 0 ? '−' + (-k) : k) + '</sup>'; }
  function num(x, d) { if (!isFinite(x)) return '—'; var s = Number(x.toPrecision(d || 6)); return Math.abs(s) >= 1e6 || (Math.abs(s) < 1e-4 && s !== 0) ? s.toExponential(3) : String(s); }
  function pct(x, d) { return (100 * x).toFixed(d === undefined ? 1 : d) + '%'; }
  function bar(k) { return k < 0 ? '<span class="barc">' + (-k) + '</span>' : String(k); }  // bar notation for a negative characteristic

  // ---------- plate 1: the table ----------
  function buildTable() {
    var t = $('lt-table');
    var head = '<caption>Mantissas · proportional parts for the fourth figure</caption><thead><tr><th scope="col" class="rowh">N</th>';
    for (var c = 0; c <= 9; c++) head += '<th scope="col">' + c + '</th>';
    for (var d = 1; d <= 9; d++) head += '<th scope="col" class="ppcol" data-d="' + d + '" aria-label="proportional part for ' + d + '">' + d + '</th>';
    head += '</tr></thead>';
    var body = '<tbody>';
    for (var r = 10; r <= 99; r++) {
      body += '<tr id="lt-r' + r + '"' + (r % 5 === 4 ? ' class="gap"' : '') + '><th scope="row" class="rowh">' + r + '</th>';
      for (c = 0; c <= 9; c++) body += '<td data-c="' + c + '">' + m4(entry(r, c)) + '</td>';
      for (d = 1; d <= 9; d++) body += '<td class="ppcol" data-d="' + d + '">' + pp(r, d) + '</td>';
      body += '</tr>';
    }
    t.innerHTML = head + body + '</tbody>';
  }
  function mark(row, col, d, cls) {
    var tr = $('lt-r' + row); if (!tr) return;
    tr.classList.add(cls + '-row');
    var cell = tr.querySelector('td[data-c="' + col + '"]'); if (cell) cell.classList.add(cls);
    if (d) { var p = tr.querySelector('td[data-d="' + d + '"]'); if (p) p.classList.add(cls); }
  }
  function clearMarks() {
    document.querySelectorAll('#lt-table .ma,#lt-table .mb,#lt-table .mr').forEach(function (e) { e.classList.remove('ma', 'mb', 'mr'); });
    document.querySelectorAll('#lt-table tr').forEach(function (e) { e.classList.remove('ma-row', 'mb-row', 'mr-row'); });
  }
  function lookLine(L, name, cls) {
    return '<span class="' + cls + '">' + name + ' = ' + num(L.x) + '</span>: four figures ' + (L.row / 10).toFixed(1) + L.col + L.d + sci(L.k) +
      '. Row ' + L.row + ', column ' + L.col + ': ' + m4(L.entry) + (L.d ? '; proportional part for ' + L.d + ': ' + L.pp : '') +
      '. So log ' + name + ' = ' + bar(L.k) + '.' + m4(L.mantissa) + '.';
  }
  function plate1() {
    var a = +$('lt-a').value, b = +$('lt-b').value, op = $('lt-op').value;
    clearMarks();
    var out = $('lt-steps');
    var R = compute(a, b, op);
    if (!R) { out.innerHTML = 'Enter two positive numbers.'; return; }
    mark(R.a.row, R.a.col, R.a.d, 'ma'); mark(R.b.row, R.b.col, R.b.d, 'mb'); mark(R.result.row, R.result.col, R.result.d, 'mr');
    var s = R.result, sign = op === 'div' ? '−' : '+';
    var sumK = Math.floor(R.sum), sumM = Math.round((R.sum - sumK) * 10000);
    if (sumM >= 10000) { sumM -= 10000; sumK += 1; }
    out.innerHTML =
      '<li>' + lookLine(R.a, 'a', 'ka') + '</li>' +
      '<li>' + lookLine(R.b, 'b', 'kb') + '</li>' +
      '<li>' + (op === 'div' ? 'Subtract' : 'Add') + ': ' + bar(R.a.k) + '.' + m4(R.a.mantissa) + ' ' + sign + ' ' + bar(R.b.k) + '.' + m4(R.b.mantissa) + ' = <b>' + bar(sumK) + '.' + m4(sumM) + '</b>' +
        (op === 'div' && R.a.mantissa < R.b.mantissa ? ' (borrow 1 from the characteristic, which is why a negative one is written with a bar)' : '') +
        (op !== 'div' && R.a.mantissa + R.b.mantissa >= 10000 ? ' (the mantissas carry 1 into the characteristic)' : '') + '.</li>' +
      '<li><span class="kr">Read it back</span>: the last entry in the body not above ' + m4(s.mantissa) + ' is ' + m4(entry(s.row, s.col)) + ', at row ' + s.row + ', column ' + s.col +
        (s.left ? '. That leaves ' + s.left + ', nearest the proportional part ' + s.pp + ' under ' + s.d : '. Nothing is left over, so the fourth figure is 0') + '. Digits ' + s.digits + ', characteristic ' + bar(s.k) + ', so the answer is <b>' + num(s.value, 4) + '</b>.</li>';
    $('lt-result').innerHTML = '<span class="big">' + num(a) + (op === 'div' ? ' ÷ ' : ' × ') + num(b) + ' ≈ ' + num(s.value, 4) + '</span><br>' +
      '<span class="small">Exact: ' + num(R.exact, 8) + '. Off by ' + pct(Math.abs(R.relErr), 3) + '; four figures promise about 0.02%.</span>';
    var tr = $('lt-r' + R.a.row);
    if (tr && plate1.scroll) { var box = $('lt-tablebox'); box.scrollTop = tr.offsetTop - box.clientHeight / 3; }
  }

  // ---------- plate 2: before logarithms ----------
  function plate2() {
    var a = +$('pa-a').value, b = +$('pa-b').value, P = prosthaphaeresis(a, b);
    $('pa-steps').innerHTML = P ?
      '<li>Scale into the cosine column: a = ' + P.sa.s.toFixed(4) + sci(P.sa.k) + ', b = ' + P.sb.s.toFixed(4) + sci(P.sb.k) + '.</li>' +
      '<li>Read the angles: cos ' + P.A.toFixed(1) + '° = ' + cos4(P.A).toFixed(4) + ', cos ' + P.B.toFixed(1) + '° = ' + cos4(P.B).toFixed(4) + '.</li>' +
      '<li>Difference and sum of the angles: ' + P.diff.toFixed(1) + '° and ' + P.sumAng.toFixed(1) + '°.</li>' +
      '<li>Their cosines: ' + P.cm.toFixed(4) + ' and ' + P.cp.toFixed(4) + '. Half their sum: <b>' + P.half.toFixed(5) + '</b>.</li>' +
      '<li>Put the powers of ten back: <b>' + num(P.value, 5) + '</b>. Exact: ' + num(P.exact, 8) + ' (off by ' + pct(Math.abs(P.relErr), 2) + ').</li>'
      : '<li>Enter two positive numbers.</li>';
    var qa = Math.round(+$('qs-a').value), qb = Math.round(+$('qs-b').value), Q = quarterSquares(qa, qb);
    $('qs-steps').innerHTML = Q ?
      '<li>Sum and difference: ' + qa + ' + ' + qb + ' = ' + Q.s + ', |' + qa + ' − ' + qb + '| = ' + Q.t + '.</li>' +
      '<li>From the table of quarter squares: ⌊' + Q.s + '²/4⌋ = ' + Q.qs + ', ⌊' + Q.t + '²/4⌋ = ' + Q.qt + '.</li>' +
      '<li>Subtract: <b>' + Q.value + '</b>, which is ' + qa + ' × ' + qb + ' exactly.</li>'
      : '<li>Enter two whole numbers, 0 or more.</li>';
  }

  // ---------- plate 3: the first page wears out ----------
  var seed = 20261203;
  function plate3() {
    var src = SOURCES[$('bf-src').value], k = +$('bf-k').value, n = 3000;
    var c = Math.pow(10, +$('bf-c').value);
    $('bf-ko').value = k; $('bf-co').value = '× ' + num(c, 3);
    $('bf-kwrap').hidden = $('bf-src').value !== 'products';
    $('bf-note').textContent = src.note;
    var counts = digitCounts(src.logs(n, k, seed), c), total = n;
    // the nine pages of the table, soiled by use
    var pages = $('bf-pages'); pages.innerHTML = '';
    var maxF = Math.max.apply(null, counts.slice(1)) / total;
    for (var d = 1; d <= 9; d++) {
      var f = counts[d] / total, li = document.createElement('li');
      li.style.setProperty('--wear', Math.min(1, f / Math.max(maxF, 0.12)).toFixed(3));
      li.innerHTML = '<span class="pg">' + d + '0–' + d + '9</span><span class="pc">' + pct(f, 0) + '</span>';
      li.setAttribute('aria-label', 'Rows ' + d + '0 to ' + d + '9: ' + pct(f, 1) + ' of lookups');
      pages.appendChild(li);
    }
    drawDigits(counts, total);
    var chi = 0; for (d = 1; d <= 9; d++) { var e = benford(d) * total; chi += (counts[d] - e) * (counts[d] - e) / e; }
    $('bf-read').innerHTML = 'Lookups starting with 1: <b>' + pct(counts[1] / total) + '</b> (Benford: 30.1%, even: 11.1%). With 9: <b>' + pct(counts[9] / total) + '</b> (Benford: 4.6%).<br>' +
      '<span class="small">Distance from Benford, χ² over 8 degrees of freedom: ' + chi.toFixed(1) + (chi < 15.5 ? ' (consistent with Benford at the 5% level)' : ' (not Benford)') + '.</span>';
  }
  function drawDigits(counts, total) {
    var svg = $('bf-svg'); svg.innerHTML = '';
    var X0 = 40, W = 640, Y0 = 210, H = 170, ymax = 0.36;
    var sx = function (d) { return X0 + (d - 1) * W / 9; }, sy = function (f) { return Y0 - f / ymax * H; };
    for (var g = 0; g <= 0.3001; g += 0.1) { E('line', { x1: X0, y1: sy(g), x2: X0 + W, y2: sy(g), class: 'gridl' }, svg); T(Math.round(g * 100) + '%', { x: X0 - 6, y: sy(g) + 4, 'text-anchor': 'end', class: 'tm', 'font-size': 11 }, svg); }
    E('line', { x1: X0, y1: sy(1 / 9), x2: X0 + W, y2: sy(1 / 9), class: 'even' }, svg);
    T('even, 11.1%', { x: X0 + W, y: sy(1 / 9) - 5, 'text-anchor': 'end', class: 'tm', 'font-size': 11 }, svg);
    for (var d = 1; d <= 9; d++) {
      var f = counts[d] / total, x = sx(d) + 8, w = W / 9 - 16;
      E('rect', { x: x, y: sy(f), width: w, height: Y0 - sy(f), class: 'obs' }, svg);
      E('line', { x1: x - 4, y1: sy(benford(d)), x2: x + w + 4, y2: sy(benford(d)), class: 'bfl' }, svg);
      T(d, { x: x + w / 2, y: Y0 + 18, 'text-anchor': 'middle', class: 'tl', 'font-size': 14, 'font-weight': 600 }, svg);
    }
    T('first digit', { x: X0 + W / 2, y: Y0 + 36, 'text-anchor': 'middle', class: 'tm', 'font-size': 11 }, svg);
    // the D scale, cut at 1..10: the same proportions
    var DY = 270, DL = W;
    E('rect', { x: X0, y: DY, width: DL, height: 34, class: 'sc' }, svg);
    for (d = 1; d <= 10; d++) {
      var px = X0 + DL * Math.log10(d);
      E('line', { x1: px, y1: DY, x2: px, y2: DY + 14, class: 'tk', 'stroke-width': 1.4 }, svg);
      T(d, { x: px, y: DY + 28, 'text-anchor': 'middle', class: 'tl', 'font-size': 12, 'font-weight': 600 }, svg);
      if (d < 10) { var mid = X0 + DL * Math.log10(d + 0.5); if (d <= 3) T(pct(benford(d), 1), { x: mid, y: DY - 6, 'text-anchor': 'middle', class: 'bft', 'font-size': 11 }, svg); }
    }
    T('D', { x: X0 - 14, y: DY + 22, class: 'tl', 'font-size': 14, 'font-weight': 600, 'text-anchor': 'middle' }, svg);
    T('The slide rule’s D scale: the stretch from d to d + 1 is log(1 + 1/d) of its length, the Benford share of d.', { x: X0, y: DY + 54, class: 'tm', 'font-size': 11 }, svg);
  }

  // ---------- plates and start-up ----------
  var names = ['lookup', 'before', 'benford'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'lookup';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function start() {
    buildTable();
    ['lt-a', 'lt-b', 'lt-op'].forEach(function (id) { $(id).addEventListener('input', function () { plate1.scroll = true; plate1(); }); });
    ['pa-a', 'pa-b', 'qs-a', 'qs-b'].forEach(function (id) { $(id).addEventListener('input', plate2); });
    ['bf-src', 'bf-k', 'bf-c'].forEach(function (id) { $(id).addEventListener('input', plate3); });
    $('bf-again').addEventListener('click', function () { seed = (seed * 1103515245 + 12345) >>> 0; plate3(); });
    $('bf-units').addEventListener('click', function () { $('bf-c').value = (Math.random()).toFixed(3); plate3(); });
    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.t); try { history.replaceState(null, '', '#' + b.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
    plate1.scroll = true; plate1(); plate2(); plate3();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

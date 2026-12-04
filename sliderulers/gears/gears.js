/* Brocot's gear rule.
 *
 * Two plates:
 *   1. The tree: squeeze a number between fractions by taking mediants, (a + c)/(b + d), as in the
 *      Stern-Brocot tree. Every best approximation to the number turns up on the way down.
 *   2. Cutting gears: a ratio made from gear wheels must be a fraction whose top and bottom are
 *      products of tooth counts. Achille Brocot, a Paris clockmaker, published his method in 1861.
 *
 * The maths (window.Gears, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }

  // Walk down the Stern-Brocot tree towards x (x > 0), starting between n/1 and (n+1)/1 with
  // n = floor(x). Each step takes the mediant of the bounds and keeps the side that holds x.
  function descend(x, steps) {
    var n = Math.floor(x), l = [n, 1], r = [n + 1, 1], out = [], best = Math.min(Math.abs(x - n), Math.abs(n + 1 - x));
    for (var i = 0; i < steps; i++) {
      var m = [l[0] + r[0], l[1] + r[1]], v = m[0] / m[1], err = Math.abs(x - v), dir = x < v ? 'L' : 'R';
      var isBest = err < best - 1e-15; if (isBest) best = err;
      out.push({ l: l.slice(), r: r.slice(), m: m, err: err, dir: dir, best: isBest });
      if (err === 0) break;
      if (dir === 'L') r = m; else l = m;
    }
    return out;
  }
  // The continued fraction [a0; a1, a2, ...]: the lengths of the runs of L and R in the descent.
  function contFrac(x, k) { var a = []; for (var i = 0; i < k; i++) { var f = Math.floor(x); a.push(f); var rest = x - f; if (rest < 1e-9) break; x = 1 / rest; } return a; }

  // Pairs of tooth counts (a, b), minT <= a <= b <= maxT, with a * b = n, for every n up to maxT^2.
  function pairs(minT, maxT) { var f = {}; for (var a = minT; a <= maxT; a++) for (var b = a; b <= maxT; b++) { var n = a * b; if (!f[n]) f[n] = [a, b]; } return f; }

  // The best gear train for a speed reduction x (input turns per output turn): one stage, driver t1
  // on driven t2, gives x = t2/t1; two stages give x = (t2 t4)/(t1 t3). Returns teeth and error.
  function bestTrain(x, stages, minT, maxT) {
    var best = null;
    function consider(p, q, teeth) { var e = Math.abs(p / q - x) / x; if (!best || e < best.err - 1e-15) best = { p: p, q: q, teeth: teeth, err: e }; }
    if (stages === 1) {
      for (var q = minT; q <= maxT; q++) { var p = Math.round(x * q); if (p >= minT && p <= maxT) consider(p, q, [q, p]); }
    } else {
      var f = pairs(minT, maxT), keys = Object.keys(f);
      for (var i = 0; i < keys.length; i++) {
        var qq = +keys[i], pp = Math.round(x * qq);
        for (var d = 0; d <= 1; d++) { var pc = pp + (d ? (x * qq > pp ? 1 : -1) : 0); if (f[pc]) consider(pc, qq, [f[qq][0], f[pc][0], f[qq][1], f[pc][1]]); }
      }
    }
    if (best) { var g = gcd(best.p, best.q); best.reduced = [best.p / g, best.q / g]; }
    return best;
  }

  var GE = { gcd: gcd, descend: descend, contFrac: contFrac, pairs: pairs, bestTrain: bestTrain };
  global.Gears = GE;
  if (typeof module === 'object' && module.exports) module.exports = GE;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }
  function frac(f) { return f[0] + '/' + f[1]; }
  function sci(e) { return e === 0 ? '0' : e >= 0.001 ? e.toPrecision(2) : e.toExponential(1).replace('e-', ' × 10^-'); }
  var PRESETS = {
    pi: { x: Math.PI, name: 'π' }, sqrt2: { x: Math.SQRT2, name: '√2' }, phi: { x: (1 + Math.sqrt(5)) / 2, name: 'the golden ratio' }, e: { x: Math.E, name: 'e' },
    month: { x: 29.530589, name: 'days in a lunar month' }, metonic: { x: 365.24219 / 29.530589, name: 'lunar months in a year' }
  };

  // ---------- plate 1: the tree ----------
  var tr = { steps: 10 };
  function treeX() { var v = $('tr-x').value, p = PRESETS[v]; return p ? p.x : +$('tr-own').value; }
  function drawTree() {
    $('tr-ownrow').hidden = $('tr-x').value !== 'own';
    var x = treeX(), svg = $('tr-svg'); svg.innerHTML = '';
    if (!(x > 0) || !isFinite(x)) { $('tr-read').textContent = 'Type a positive number.'; return; }
    var path = descend(x, tr.steps), W = 560, x0 = 70, rh = 34;
    svg.setAttribute('viewBox', '0 0 640 ' + (path.length * rh + 34));
    path.forEach(function (s, i) {
      var y = 24 + i * rh, lo = s.l[0] / s.l[1], hi = s.r[0] / s.r[1], X = function (v) { return x0 + (v - lo) / (hi - lo) * (W - x0 - 60); };
      E('line', { x1: X(lo), x2: X(hi), y1: y, y2: y, class: 'span' }, svg);
      T(frac(s.l), { x: X(lo) - 6, y: y + 4, 'text-anchor': 'end', class: 'tm', 'font-size': 13 }, svg);
      T(frac(s.r), { x: X(hi) + 6, y: y + 4, class: 'tm', 'font-size': 13 }, svg);
      E('line', { x1: X(x), x2: X(x), y1: y - 8, y2: y + 8, class: 'target' }, svg);
      E('circle', { cx: X(s.m[0] / s.m[1]), cy: y, r: 5, class: 'med' + (s.best ? ' best' : '') }, svg);
      T(frac(s.m), { x: X(s.m[0] / s.m[1]), y: y - 9, 'text-anchor': 'middle', class: 'tl mlab' + (s.best ? ' best' : ''), 'font-size': 14 }, svg);
      T(s.dir, { x: 620, y: y + 5, 'text-anchor': 'middle', class: 'tl dir', 'font-size': 15 }, svg);
    });
    var bests = path.filter(function (s) { return s.best; }), last = bests[bests.length - 1];
    var cf = contFrac(x, 6);
    $('tr-read').innerHTML = '<span class="big">' + (last ? frac(last.m) : '?') + '</span><br><span class="small">' +
      'The best fractions on the way down (dark): ' + bests.map(function (s) { return frac(s.m); }).join(', ') + '. ' + (last ? 'The last is off by ' + sci(last.err) + '. ' : '') +
      'The continued fraction is [' + cf[0] + '; ' + cf.slice(1).join(', ') + (cf.length >= 6 ? ', …' : '') + ']: the best fractions are its convergents and some of the fractions between them.</span>';
    $('tr-n').value = tr.steps; $('tr-no').value = tr.steps;
  }

  // ---------- plate 2: gears ----------
  var gr = { turns: 0, best: null };
  function gearX() { var v = $('gr-x').value, p = PRESETS[v]; return p ? p.x : +$('gr-own').value; }
  function gearPath(cx, cy, t, s) {
    var R = t * s / 2, h = Math.min(6, R * 0.12), pts = [];
    for (var k = 0; k < 4 * t; k++) { var a = k / (4 * t) * 2 * Math.PI, rr = (k % 4 < 2) ? R : R - h; pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1)); }
    return 'M' + pts.join('L') + 'Z';
  }
  function gear(svg, cx, cy, t, s, angle, cls, label, ly) {
    var g = E('g', { transform: 'rotate(' + angle.toFixed(2) + ' ' + cx + ' ' + cy + ')' }, svg), R = t * s / 2;
    E('path', { d: gearPath(cx, cy, t, s), class: 'gear ' + cls }, g);
    E('line', { x1: cx, y1: cy, x2: cx + R * 0.8, y2: cy, class: 'spoke' }, g);
    E('circle', { cx: cx, cy: cy, r: 3, class: 'axle' }, svg);
    T(label, { x: cx, y: ly, 'text-anchor': 'middle', class: 'tl', 'font-size': 16 }, svg);
  }
  function solveGears() {
    var x = gearX(), st = +$('gr-st').value, minT = Math.max(4, Math.round(+$('gr-min').value) || 10), maxT = Math.max(minT + 1, Math.min(200, Math.round(+$('gr-max').value) || 100));
    $('gr-ownrow').hidden = $('gr-x').value !== 'own';
    if (!(x > 0) || !isFinite(x)) { gr.best = null; $('gr-read').textContent = 'Type a positive number.'; $('gr-svg').innerHTML = ''; return; }
    if (x < 1) x = 1 / x; // a speed-up is the same train run backwards
    gr.x = x; gr.best = bestTrain(x, st, minT, maxT); gr.one = st === 2 ? bestTrain(x, 1, minT, maxT) : null; gr.maxT = maxT;
    drawGears();
  }
  function drawGears() {
    var svg = $('gr-svg'); svg.innerHTML = '';
    var b = gr.best;
    if (!b) { $('gr-read').innerHTML = '<span class="small">No train with these tooth counts gets near ' + gr.x.toFixed(4) + ': allow more teeth or another stage.</span>'; return; }
    var t = b.teeth, W = 620, H = 300;
    // Lay the train out in units of teeth/2: driver at the origin, the driven wheel to its right, and
    // the second stage leaving the shared axle at an angle so its last wheel clears the first pair.
    var rs = t.map(function (n) { return n / 2; }), th = 40 * Math.PI / 180;
    var P = [[0, 0], [rs[0] + rs[1], 0]];
    if (t.length === 4) { P.push(P[1]); P.push([P[1][0] + (rs[2] + rs[3]) * Math.cos(th), (rs[2] + rs[3]) * Math.sin(th)]); }
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    P.forEach(function (q, k) { x0 = Math.min(x0, q[0] - rs[k]); x1 = Math.max(x1, q[0] + rs[k]); y0 = Math.min(y0, q[1] - rs[k]); y1 = Math.max(y1, q[1] + rs[k]); });
    var s = Math.min((W - 20) / (x1 - x0), (H - 62) / (y1 - y0)), ox = (W - (x1 - x0) * s) / 2 - x0 * s, oy = 26 - y0 * s;
    var C = P.map(function (q) { return [ox + q[0] * s, oy + q[1] * s]; }), a1 = gr.turns * 360;
    var a2 = -a1 * t[0] / t[1] + 180 / t[1];
    var lab = function (k) { return C[k][1] + rs[k] * s + 16; };
    if (t.length === 2) {
      gear(svg, C[0][0], C[0][1], t[0], s, a1, 'drv', t[0] + ' teeth', lab(0)); gear(svg, C[1][0], C[1][1], t[1], s, a2, 'out', t[1] + ' teeth', lab(1));
    } else {
      var a3 = a2, a4 = -a3 * t[2] / t[3] + 180 / t[3];
      gear(svg, C[0][0], C[0][1], t[0], s, a1, 'drv', 'a = ' + t[0], lab(0));
      gear(svg, C[1][0], C[1][1], t[1], s, a2, 'mid', '', 0);
      gear(svg, C[2][0], C[2][1], t[2], s, a3, 'mid2', '', 0);
      gear(svg, C[3][0], C[3][1], t[3], s, a4, 'out', 'd = ' + t[3], lab(3));
      T('b = ' + t[1] + ', c = ' + t[2] + ' (one axle)', { x: C[1][0], y: C[1][1] - rs[1] * s - 8, 'text-anchor': 'middle', class: 'tl', 'font-size': 16 }, svg);
    }
    var outTurns = gr.turns * b.q / b.p;
    $('gr-tno').value = gr.turns.toFixed(1);
    var r1 = gr.one;
    $('gr-read').innerHTML = '<span class="big">' + (t.length === 2 ? t[1] + '/' + t[0] : '(' + t[1] + ' × ' + t[3] + ') / (' + t[0] + ' × ' + t[2] + ') = ' + b.p + '/' + b.q) + '</span><br><span class="small">' +
      'That is ' + (b.p / b.q).toFixed(7) + ' against ' + gr.x.toFixed(7) + ': off by ' + sci(b.err) + ' of the whole' + (b.reduced[0] !== b.p ? ' (in lowest terms ' + frac(b.reduced) + ')' : '') + '. ' +
      (t.length === 4 ? (r1 ? 'One pair of wheels with at most ' + gr.maxT + ' teeth does no better than ' + r1.p + '/' + r1.q + ', off by ' + sci(r1.err) + '. ' : 'No single pair with at most ' + gr.maxT + ' teeth can make this ratio at all. ') : '') +
      'Turn the driver ' + gr.turns.toFixed(1) + ' times and the last wheel turns ' + outTurns.toFixed(3) + ' times.</span>';
  }

  // ---------- plates and start-up ----------
  var names = ['tree', 'gears'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'tree';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function start() {
    $('tr-x').addEventListener('change', drawTree); $('tr-own').addEventListener('input', drawTree);
    $('tr-n').addEventListener('input', function () { tr.steps = +$('tr-n').value; drawTree(); });
    $('tr-step').addEventListener('click', function () { tr.steps = Math.min(30, tr.steps + 1); drawTree(); });
    drawTree();
    ['gr-x', 'gr-st', 'gr-min', 'gr-max'].forEach(function (id) { $(id).addEventListener('change', solveGears); });
    $('gr-own').addEventListener('input', solveGears);
    $('gr-turn').addEventListener('input', function () { gr.turns = +$('gr-turn').value; if (gr.best) drawGears(); });
    solveGears();
    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.t); try { history.replaceState(null, '', '#' + b.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

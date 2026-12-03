/* Nomograms and Lill's method.
 *
 * Three plates:
 *   1. Parallel scales: two logarithmic scales and one between them at half the scale; a straight
 *      line from a to b crosses the middle at a × b.
 *   2. Concurrent scales: three scales from one point, 60° apart; a line from R1 to R2 crosses the
 *      middle at R1 R2 / (R1 + R2), resistors in parallel or lenses in contact.
 *   3. Lill's method: a polynomial drawn as a path that turns left at each coefficient; a path fired
 *      from the start that turns with it and lands on the end gives a root.
 *
 * The maths (window.Nomograms, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  // ---------- parallel scales ----------
  // Outer scales from 1 to 100, two decades over H; the middle scale is the same at half the size.
  function parY(v, bottom, perDecade) { return bottom - perDecade * Math.log10(v); }
  function parValue(y, bottom, perDecade) { return Math.pow(10, (bottom - y) / perDecade); }
  function middle(a, b) { return a * b; }

  // ---------- concurrent scales ----------
  // Axes at 150° and 30° from the x axis, the middle one at 90°; a point at distance r along each.
  // The line from R1 on one outer axis to R2 on the other meets the middle axis at R1 R2 / (R1 + R2).
  function concurrent(R1, R2) {
    var A = [R1 * Math.cos(5 * Math.PI / 6), R1 * Math.sin(5 * Math.PI / 6)], B = [R2 * Math.cos(Math.PI / 6), R2 * Math.sin(Math.PI / 6)];
    var t = A[0] / (A[0] - B[0]); // where the line crosses x = 0
    return A[1] + t * (B[1] - A[1]);
  }
  function parallelR(R1, R2) { return R1 * R2 / (R1 + R2); }

  // ---------- Lill's method ----------
  // coefficients c[0] x^n + c[1] x^(n-1) + ... + c[n]. The coefficient path starts at the origin,
  // goes c[0] east, turns left, goes c[1], and so on (a negative coefficient goes backwards).
  var DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  function lillPath(c) { var P = [[0, 0]]; for (var k = 0; k < c.length; k++) { var d = DIRS[k % 4], p = P[k]; P.push([p[0] + c[k] * d[0], p[1] + c[k] * d[1]]); } return P; }
  // The trial path at angle theta: from the origin it meets the line of segment 1, turns left 90°,
  // meets the line of segment 2, and so on. It ends at the end of the coefficient path exactly when
  // x = -tan(theta) is a root. Returns the trial points and the signed miss along the last segment.
  function lillTrial(c, theta) {
    var P = lillPath(c), Q = [[0, 0]], e = [Math.cos(theta), Math.sin(theta)], n = c.length - 1;
    for (var k = 1; k <= n; k++) {
      var d = DIRS[k % 4], p = P[k], q = Q[k - 1];
      // solve q + s e = p + u d for s
      var det = e[0] * (-d[1]) - e[1] * (-d[0]);
      if (Math.abs(det) < 1e-12) return { Q: Q, miss: NaN };
      var rx = p[0] - q[0], ry = p[1] - q[1], s = (rx * (-d[1]) - ry * (-d[0])) / det;
      Q.push([q[0] + s * e[0], q[1] + s * e[1]]);
      e = [-e[1], e[0]];
    }
    var end = P[n + 1], last = Q[n], dn = DIRS[n % 4];
    return { Q: Q, P: P, miss: (last[0] - end[0]) * dn[0] + (last[1] - end[1]) * dn[1] };
  }
  function horner(c, x) { return c.reduce(function (s, a) { return s * x + a; }, 0); }
  // Real roots by scanning theta for sign changes of the miss, then bisecting.
  function lillRoots(c) {
    var roots = [], N = 2000, lo = -Math.PI / 2 + 1e-4, hi = Math.PI / 2 - 1e-4, prev = null, pt = lo;
    for (var i = 0; i <= N; i++) {
      var t = lo + (hi - lo) * i / N, m = lillTrial(c, t).miss;
      if (prev !== null && isFinite(m) && isFinite(prev) && (m === 0 || (m > 0) !== (prev > 0))) {
        var a = pt, b = t, ma = prev;
        for (var j = 0; j < 60; j++) { var mid = (a + b) / 2, mm = lillTrial(c, mid).miss; if ((mm > 0) === (ma > 0)) { a = mid; ma = mm; } else b = mid; }
        var th = (a + b) / 2, x = -Math.tan(th);
        if (Math.abs(horner(c, x)) < 1e-6 * Math.max(1, Math.abs(x)) * c.reduce(function (s, v) { return s + Math.abs(v); }, 0)) roots.push({ theta: th, x: x });
      }
      prev = m; pt = t;
    }
    return roots;
  }

  var NO = { parY: parY, parValue: parValue, middle: middle, concurrent: concurrent, parallelR: parallelR, lillPath: lillPath, lillTrial: lillTrial, lillRoots: lillRoots, horner: horner };
  global.Nomograms = NO;
  if (typeof module === 'object' && module.exports) module.exports = NO;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }
  function local(svg, e) { var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var q = pt.matrixTransform(svg.getScreenCTM().inverse()); return [q.x, q.y]; }
  function sig(v, n) { return +v.toPrecision(n); }
  function fmt(v) { return v >= 1000 ? Math.round(v).toLocaleString('en') : String(sig(v, 4)); }
  function dragOn(el, svg, onMove) {
    el.addEventListener('pointerdown', function (e) { el.setPointerCapture(e.pointerId); onMove(local(svg, e)); e.preventDefault(); });
    el.addEventListener('pointermove', function (e) { if (el.hasPointerCapture(e.pointerId)) onMove(local(svg, e)); });
  }

  // ---------- plate 1: parallel scales ----------
  var BOT = 390, PD = 180, XL = 110, XM = 300, XR = 490, pa = { a: 4, b: 25 };
  function logScale(svg, x, lo, hi, perDecade, side) {
    E('line', { x1: x, x2: x, y1: parY(lo, BOT, perDecade), y2: parY(hi, BOT, perDecade), class: 'sc' }, svg);
    for (var dec = lo; dec < hi; dec *= 10) {
      for (var m = 1; m < 10; m += (m < 2 ? 0.1 : m < 5 ? 0.5 : 1)) {
        var v = sig(dec * m, 6), y = parY(v, BOT, perDecade), whole = Math.abs(m - Math.round(m)) < 1e-9, major = m === 1 || m === 2 || m === 5;
        var len = major ? 12 : whole ? 8 : 4;
        E('line', { x1: x, x2: x + side * len, y1: y, y2: y, class: 'tk' }, svg);
        if (major || (whole && perDecade > 120)) T(fmt(v), { x: x + side * (len + 4), y: y + 4, 'text-anchor': side > 0 ? 'start' : 'end', class: 'tl', 'font-size': major ? 13 : 11 }, svg);
      }
    }
    var yt = parY(hi, BOT, perDecade); E('line', { x1: x, x2: x + side * 12, y1: yt, y2: yt, class: 'tk' }, svg); T(fmt(hi), { x: x + side * 16, y: yt + 4, 'text-anchor': side > 0 ? 'start' : 'end', class: 'tl', 'font-size': 13 }, svg);
  }
  function drawParallel() {
    var svg = $('pa-svg'); svg.innerHTML = '';
    logScale(svg, XL, 1, 100, PD, -1); logScale(svg, XR, 1, 100, PD, 1); logScale(svg, XM, 1, 10000, PD / 2, 1);
    T('a', { x: XL, y: 16, 'text-anchor': 'middle', class: 'tl', 'font-size': 15, 'font-weight': 600 }, svg);
    T('a × b', { x: XM, y: 16, 'text-anchor': 'middle', class: 'tl', 'font-size': 15, 'font-weight': 600 }, svg);
    T('b', { x: XR, y: 16, 'text-anchor': 'middle', class: 'tl', 'font-size': 15, 'font-weight': 600 }, svg);
    var ya = parY(pa.a, BOT, PD), yb = parY(pa.b, BOT, PD), ym = (ya + yb) / 2;
    E('line', { x1: XL - 30, x2: XR + 30, y1: ya - (yb - ya) * 30 / (XR - XL), y2: yb + (yb - ya) * 30 / (XR - XL), class: 'iso' }, svg);
    E('circle', { cx: XL, cy: ya, r: 6, class: 'pt a' }, svg); E('circle', { cx: XR, cy: yb, r: 6, class: 'pt b' }, svg); E('circle', { cx: XM, cy: ym, r: 6, class: 'pt c' }, svg);
    [['a', XL], ['b', XR]].forEach(function (s) {
      var hit = E('rect', { x: s[1] - 40, y: parY(100, BOT, PD) - 6, width: 80, height: 2 * PD + 12, class: 'hitz', tabindex: '0', role: 'slider', 'aria-label': 'Scale ' + s[0], 'aria-valuemin': '1', 'aria-valuemax': '100', 'aria-valuenow': String(pa[s[0]]) }, svg);
      dragOn(hit, svg, function (p) { pa[s[0]] = Math.min(100, Math.max(1, sig(parValue(p[1], BOT, PD), 3))); $('pa-' + s[0]).value = pa[s[0]]; drawParallel(); });
      hit.addEventListener('keydown', function (e) { var f = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1.01 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? 1 / 1.01 : 0; if (!f) return; e.preventDefault(); pa[s[0]] = Math.min(100, Math.max(1, sig(pa[s[0]] * f, 3))); $('pa-' + s[0]).value = pa[s[0]]; drawParallel(); svg.querySelector('[aria-label="Scale ' + s[0] + '"]').focus(); });
    });
    $('pa-read').innerHTML = '<span class="big">' + fmt(pa.a) + ' × ' + fmt(pa.b) + ' ≈ ' + fmt(sig(parValue(ym, BOT, PD / 2), 3)) + '</span><br><span class="small">Read off the middle scale; the exact product is ' + fmt(sig(pa.a * pa.b, 6)) + '. The middle point is halfway up between a and b, and halfway between two logarithms is half their sum, so the middle scale is drawn at half size.</span>';
  }

  // ---------- plate 2: concurrent scales ----------
  var cc = { r1: 30, r2: 60 }, OX = 300, OY = 380, U = 3.6, MAXR = 80;
  function axisPt(r, ang) { return [OX + r * U * Math.cos(ang), OY - r * U * Math.sin(ang)]; }
  function drawConcurrent() {
    var svg = $('cc-svg'); svg.innerHTML = '';
    var angs = [5 * Math.PI / 6, Math.PI / 2, Math.PI / 6], names = ['R1', 'R', 'R2'];
    angs.forEach(function (a, k) {
      var end = axisPt(MAXR, a); E('line', { x1: OX, y1: OY, x2: end[0], y2: end[1], class: 'sc' }, svg);
      for (var r = 5; r <= MAXR; r += 5) {
        var p = axisPt(r, a), nx = -Math.sin(a), ny = -Math.cos(a), len = r % 10 === 0 ? 9 : 5;
        E('line', { x1: p[0], y1: p[1], x2: p[0] + nx * len, y2: p[1] + ny * len, class: 'tk' }, svg);
        if (r % 20 === 0) T(String(r), { x: p[0] + nx * 24, y: p[1] + ny * 24 + 5, 'text-anchor': 'middle', class: 'tl', 'font-size': 15 }, svg);
      }
      T(names[k], { x: end[0] + 20 * Math.cos(a), y: end[1] - 20 * Math.sin(a) + 5, 'text-anchor': 'middle', class: 'tl', 'font-size': 17, 'font-weight': 600 }, svg);
    });
    var A = axisPt(cc.r1, angs[0]), B = axisPt(cc.r2, angs[2]), R = concurrent(cc.r1, cc.r2), M = axisPt(R, Math.PI / 2);
    var dx = B[0] - A[0], dy = B[1] - A[1];
    E('line', { x1: A[0] - dx * 0.08, y1: A[1] - dy * 0.08, x2: B[0] + dx * 0.08, y2: B[1] + dy * 0.08, class: 'iso' }, svg);
    E('circle', { cx: A[0], cy: A[1], r: 6, class: 'pt a' }, svg); E('circle', { cx: B[0], cy: B[1], r: 6, class: 'pt b' }, svg); E('circle', { cx: M[0], cy: M[1], r: 6, class: 'pt c' }, svg);
    [['r1', angs[0], 'R1'], ['r2', angs[2], 'R2']].forEach(function (s) {
      var p0 = axisPt(0, s[1]), p1 = axisPt(MAXR, s[1]);
      var hit = E('line', { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], class: 'hitl', tabindex: '0', role: 'slider', 'aria-label': 'Scale ' + s[2], 'aria-valuemin': '1', 'aria-valuemax': String(MAXR), 'aria-valuenow': String(cc[s[0]]) }, svg);
      dragOn(hit, svg, function (p) { var r = ((p[0] - OX) * Math.cos(s[1]) - (p[1] - OY) * Math.sin(s[1])) / U; cc[s[0]] = Math.min(MAXR, Math.max(1, Math.round(r))); $('cc-' + s[0]).value = cc[s[0]]; drawConcurrent(); });
      hit.addEventListener('keydown', function (e) { var d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); cc[s[0]] = Math.min(MAXR, Math.max(1, cc[s[0]] + d)); $('cc-' + s[0]).value = cc[s[0]]; drawConcurrent(); svg.querySelector('[aria-label="Scale ' + s[2] + '"]').focus(); });
    });
    $('cc-read').innerHTML = '<span class="big">' + cc.r1 + ' ∥ ' + cc.r2 + ' ≈ ' + sig(R, 3) + ' Ω</span><br><span class="small">1/R = 1/' + cc.r1 + ' + 1/' + cc.r2 + ', so R = ' + cc.r1 + ' × ' + cc.r2 + ' / ' + (cc.r1 + cc.r2) + ' = ' + sig(parallelR(cc.r1, cc.r2), 5) + '. The same chart adds lenses (1/f = 1/f1 + 1/f2) and springs in series.</span>';
  }

  // ---------- plate 3: Lill's method ----------
  var li = { c: [1, -2, -5, 6], theta: -0.6 };
  function parseCoeffs(s) { var v = String(s).split(/[,\s]+/).filter(function (x) { return x !== ''; }).map(Number); return v.length >= 2 && v.every(isFinite) && v[0] !== 0 ? v : null; }
  function polyText(c) {
    var n = c.length - 1, parts = [];
    c.forEach(function (a, k) {
      if (a === 0) return; var p = n - k, abs = Math.abs(a), coef = abs === 1 && p > 0 ? '' : String(abs), term = coef + (p > 1 ? 'x<sup>' + p + '</sup>' : p === 1 ? 'x' : '');
      parts.push((parts.length ? (a < 0 ? ' − ' : ' + ') : (a < 0 ? '−' : '')) + term);
    });
    return parts.join('');
  }
  function drawLill() {
    var svg = $('li-svg'); svg.innerHTML = '';
    var c = li.c, tr = lillTrial(c, li.theta), P = tr.P || lillPath(c), Q = tr.Q;
    var pts = P.concat(Q.filter(function (q) { return isFinite(q[0]) && Math.abs(q[0]) < 1e4 && Math.abs(q[1]) < 1e4; }));
    var x0 = Math.min.apply(null, pts.map(function (p) { return p[0]; })), x1 = Math.max.apply(null, pts.map(function (p) { return p[0]; }));
    var y0 = Math.min.apply(null, pts.map(function (p) { return p[1]; })), y1 = Math.max.apply(null, pts.map(function (p) { return p[1]; }));
    var W = 560, H = 380, pad = 30, s = Math.min((W - 2 * pad) / Math.max(1e-9, x1 - x0), (H - 2 * pad) / Math.max(1e-9, y1 - y0));
    var X = function (p) { return pad + (p[0] - x0) * s + ((W - 2 * pad) - (x1 - x0) * s) / 2; }, Y = function (p) { return H - pad - (p[1] - y0) * s - ((H - 2 * pad) - (y1 - y0) * s) / 2; };
    // the lines of the segments, faint and long
    for (var k = 1; k < P.length - 1; k++) { var d = [P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]], L = Math.hypot(d[0], d[1]) || 1, ext = 1000; E('line', { x1: X([P[k][0] - d[0] / L * ext, P[k][1] - d[1] / L * ext]), y1: Y([P[k][0] - d[0] / L * ext, P[k][1] - d[1] / L * ext]), x2: X([P[k][0] + d[0] / L * ext, P[k][1] + d[1] / L * ext]), y2: Y([P[k][0] + d[0] / L * ext, P[k][1] + d[1] / L * ext]), class: 'guide' }, svg); }
    E('polyline', { points: P.map(function (p) { return X(p) + ',' + Y(p); }).join(' '), class: 'cpath' }, svg);
    P.forEach(function (p, k) { if (k < c.length) { var q = P[k + 1]; T(String(c[k]), { x: (X(p) + X(q)) / 2 + (k % 2 ? 12 : 0), y: (Y(p) + Y(q)) / 2 + (k % 2 ? 4 : -8), 'text-anchor': 'middle', class: 'clab', 'font-size': 13 }, svg); } });
    E('polyline', { points: Q.map(function (p) { return X(p) + ',' + Y(p); }).join(' '), class: 'tpath' + (Math.abs(tr.miss) < 1e-3 * (Math.abs(c[0]) + 1) ? ' hit' : '') }, svg);
    E('circle', { cx: X(P[0]), cy: Y(P[0]), r: 5, class: 'pt c' }, svg);
    E('circle', { cx: X(P[P.length - 1]), cy: Y(P[P.length - 1]), r: 6, class: 'pt b' }, svg);
    var x = -Math.tan(li.theta), val = horner(c, x); if (Math.abs(val) < 1e-9) val = 0;
    $('li-th').value = (li.theta * 180 / Math.PI).toFixed(1);
    $('li-tho').value = (li.theta * 180 / Math.PI).toFixed(1) + '°';
    var roots = lillRoots(c).sort(function (a, b) { return a.x - b.x; });
    $('li-read').innerHTML = '<span class="big">x = ' + sig(x, 5) + '</span><br><span class="small">p(x) = ' + polyText(c) + ' = ' + sig(val, 4) + ' at this angle (x = −tan θ). ' + (Math.abs(val) < 1e-3 ? 'The trial path lands on the end: a root.' : 'The trial path misses the end; turn it until it lands.') + ' Real roots: ' + (roots.length ? roots.map(function (r) { return sig(r.x, 6); }).join(', ') : 'none') + '.</span>';
    $('li-roots').innerHTML = roots.map(function (r, i) { return '<button type="button" data-th="' + r.theta + '">Aim at x = ' + sig(r.x, 4) + '</button>'; }).join('');
    $('li-roots').querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { li.theta = +b.dataset.th; drawLill(); }); });
  }

  // ---------- plates and start-up ----------
  var names = ['parallel', 'concurrent', 'lill'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'parallel';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function start() {
    ['a', 'b'].forEach(function (k) { $('pa-' + k).value = pa[k]; $('pa-' + k).addEventListener('input', function () { var v = +$('pa-' + k).value; if (v >= 1 && v <= 100) { pa[k] = v; drawParallel(); } }); });
    drawParallel();
    ['r1', 'r2'].forEach(function (k) { $('cc-' + k).value = cc[k]; $('cc-' + k).addEventListener('input', function () { var v = Math.round(+$('cc-' + k).value); if (v >= 1 && v <= MAXR) { cc[k] = v; drawConcurrent(); } }); });
    drawConcurrent();
    $('li-c').value = li.c.join(', ');
    $('li-c').addEventListener('input', function () { var c = parseCoeffs($('li-c').value); if (c) { li.c = c; $('li-status').textContent = ''; drawLill(); } else $('li-status').textContent = 'Give at least two numbers, the first not zero.'; });
    $('li-th').addEventListener('input', function () { li.theta = +$('li-th').value * Math.PI / 180; drawLill(); });
    drawLill();
    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.t); try { history.replaceState(null, '', '#' + b.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

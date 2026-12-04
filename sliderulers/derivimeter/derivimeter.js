/* The derivimeter and the integraph.
 *
 * Two plates:
 *   1. The derivimeter: hold a mirror across a curve. The curve and its reflection join without a
 *      corner only when the mirror lies along the normal, so the mirror's angle gives the slope.
 *   2. The integraph: a carriage follows the curve y = f(x); a wheel on it is kept parallel to the
 *      line from a pole at distance a to the point (x, f(x)), so the pen draws a curve of slope
 *      f(x)/a: the integral, up to the constant a. Bruno Abdank-Abakanowicz built it in the 1880s.
 *
 * The maths (window.Derivimeter, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  var CURVES = {
    sin: { name: 'y = sin x', f: Math.sin, d: Math.cos },
    para: { name: 'y = x²/4 − 1', f: function (x) { return x * x / 4 - 1; }, d: function (x) { return x / 2; } },
    cubic: { name: 'y = x³/6 − x', f: function (x) { return x * x * x / 6 - x; }, d: function (x) { return x * x / 2 - 1; } },
    bell: { name: 'y = 2e^(−x²)', f: function (x) { return 2 * Math.exp(-x * x); }, d: function (x) { return -4 * x * Math.exp(-x * x); } },
    abs: { name: 'y = |x| − 1', f: function (x) { return Math.abs(x) - 1; }, d: function (x) { return x > 0 ? 1 : x < 0 ? -1 : NaN; } }
  };

  // Reflect q in the line through p with direction angle phi.
  function reflect(q, p, phi) {
    var u = [Math.cos(phi), Math.sin(phi)], v = [q[0] - p[0], q[1] - p[1]], k = 2 * (v[0] * u[0] + v[1] * u[1]);
    return [p[0] + k * u[0] - v[0], p[1] + k * u[1] - v[1]];
  }
  // The corner between the curve and its reflection, where they meet at x0, for a mirror at phi:
  // the reflected tangent makes angle 2(phi - normal) with the continued tangent.
  function kink(slope, phi) { var normal = Math.atan(slope) + Math.PI / 2, d = phi - normal; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d > Math.PI / 2) d -= Math.PI; if (d < -Math.PI / 2) d += Math.PI; return 2 * d; }
  // The slope a mirror at angle phi says the curve has: the tangent is perpendicular to the mirror.
  function slopeFromMirror(phi) { return -1 / Math.tan(phi); }

  // The integraph: F(x) = (1/a) times the integral of f from x0 to x (Simpson's rule on n strips).
  function integral(f, x0, x, n) { n = n || 200; if (n % 2) n++; var h = (x - x0) / n, s = f(x0) + f(x); for (var i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(x0 + i * h); return s * h / 3; }
  function integraph(f, a, x0, x1, steps) { var pts = [[x0, 0]], F = 0, h = (x1 - x0) / steps; for (var i = 1; i <= steps; i++) { var xa = x0 + (i - 1) * h, xb = xa + h; F += integral(f, xa, xb, 4) / a; pts.push([xb, F]); } return pts; }

  var DE = { CURVES: CURVES, reflect: reflect, kink: kink, slopeFromMirror: slopeFromMirror, integral: integral, integraph: integraph };
  global.Derivimeter = DE;
  if (typeof module === 'object' && module.exports) module.exports = DE;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }
  function local(svg, e) { var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var q = pt.matrixTransform(svg.getScreenCTM().inverse()); return [q.x, q.y]; }
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var deg = function (r) { return r * 180 / Math.PI; };

  // world [-3.75, 3.75] x [-2.5, 2.5] onto 600 x 400, the same scale both ways so angles are true
  var W = 600, H = 400, XL = -3.75, XR = 3.75, YB = -2.5, YT = 2.5, S = W / (XR - XL);
  function X(x) { return (x - XL) * S; } function Y(y) { return (YT - y) * S; }
  function axes(svg) {
    E('line', { x1: X(XL), x2: X(XR), y1: Y(0), y2: Y(0), class: 'axis' }, svg); E('line', { x1: X(0), x2: X(0), y1: Y(YB), y2: Y(YT), class: 'axis' }, svg);
    for (var i = -3; i <= 3; i++) if (i) { E('line', { x1: X(i), x2: X(i), y1: Y(0) - 4, y2: Y(0) + 4, class: 'axis' }, svg); T(String(i), { x: X(i), y: Y(0) + 18, 'text-anchor': 'middle', class: 'tm', 'font-size': 12 }, svg); }
    for (var j = -2; j <= 2; j++) if (j) { E('line', { x1: X(0) - 4, x2: X(0) + 4, y1: Y(j), y2: Y(j), class: 'axis' }, svg); T(String(j), { x: X(0) - 8, y: Y(j) + 4, 'text-anchor': 'end', class: 'tm', 'font-size': 12 }, svg); }
  }
  function poly(pts) { return pts.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' '); }

  // ---------- plate 1: the derivimeter ----------
  var dm = { curve: 'sin', x: 0.8, phi: 2.4 };
  function drawMirror() {
    var c = CURVES[dm.curve], svg = $('dm-svg'); svg.innerHTML = '';
    axes(svg);
    var p = [dm.x, c.f(dm.x)], u = [Math.cos(dm.phi), Math.sin(dm.phi)];
    // which side of the mirror is "in front": the side holding the curve just to the right of x
    var side = function (q) { return u[0] * (q[1] - p[1]) - u[1] * (q[0] - p[0]); }, front = side([dm.x + 0.3, c.f(dm.x + 0.3)]) || 1;
    var all = [], fr = [], im = [], R = 2.2;
    for (var x = XL; x <= XR + 1e-9; x += 0.02) {
      var q = [x, c.f(x)]; all.push(q);
      if (side(q) * front >= 0 && Math.hypot(q[0] - p[0], q[1] - p[1]) < R) { fr.push(q); im.push(reflect(q, p, dm.phi)); } else { if (fr.length && fr[fr.length - 1] !== null) { fr.push(null); im.push(null); } }
    }
    E('polyline', { points: poly(all.filter(function (q) { return q[1] > YB - 1 && q[1] < YT + 1; })), class: 'curve faint' }, svg);
    var seg = function (arr, cls) { var cur = []; arr.concat([null]).forEach(function (q) { if (q) cur.push(q); else { if (cur.length > 1) E('polyline', { points: poly(cur), class: cls }, svg); cur = []; } }); };
    seg(fr, 'curve'); seg(im, 'curve image');
    // the mirror: a bar through p
    var L = 1.6, a = [p[0] - L * u[0], p[1] - L * u[1]], b = [p[0] + L * u[0], p[1] + L * u[1]];
    E('line', { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), class: 'mirror' }, svg);
    var knob = E('circle', { cx: X(b[0]), cy: Y(b[1]), r: 10, class: 'knob', tabindex: '0', role: 'slider', 'aria-label': 'Mirror angle', 'aria-valuemin': '0', 'aria-valuemax': '180', 'aria-valuenow': deg(dm.phi).toFixed(1) }, svg);
    var foot = E('circle', { cx: X(p[0]), cy: Y(p[1]), r: 9, class: 'foot', tabindex: '0', role: 'slider', 'aria-label': 'Point on the curve', 'aria-valuemin': '-3', 'aria-valuemax': '3', 'aria-valuenow': dm.x.toFixed(2) }, svg);
    function dragKnob(e) { var q = local(svg, e), w = [(q[0] / S + XL) - p[0], (YT - q[1] / S) - p[1]]; var ph = Math.atan2(w[1], w[0]); if (ph < 0) ph += Math.PI; dm.phi = ph; $('dm-phi').value = deg(ph).toFixed(1); drawMirror(); }
    function dragFoot(e) { var q = local(svg, e); dm.x = Math.max(-3, Math.min(3, Math.round((q[0] / S + XL) * 50) / 50)); $('dm-x').value = dm.x; drawMirror(); }
    [[knob, dragKnob], [foot, dragFoot]].forEach(function (h) {
      h[0].addEventListener('pointerdown', function (e) { svg.setPointerCapture(e.pointerId); svg._drag = h[1]; e.preventDefault(); });
    });
    knob.addEventListener('keydown', function (e) { var d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 0.5 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -0.5 : 0; if (!d) return; e.preventDefault(); dm.phi = Math.min(Math.PI - 0.001, Math.max(0.001, dm.phi + d * Math.PI / 180)); $('dm-phi').value = deg(dm.phi).toFixed(1); drawMirror(); $('dm-svg').querySelector('.knob').focus(); });
    foot.addEventListener('keydown', function (e) { var d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 0.02 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -0.02 : 0; if (!d) return; e.preventDefault(); dm.x = Math.max(-3, Math.min(3, Math.round((dm.x + d) * 50) / 50)); $('dm-x').value = dm.x; drawMirror(); $('dm-svg').querySelector('.foot').focus(); });
    var slope = c.d(dm.x), k = isFinite(slope) ? kink(slope, dm.phi) : NaN, read = slopeFromMirror(dm.phi);
    var ok = isFinite(k) && Math.abs(deg(k)) < 1;
    $('dm-read').innerHTML = '<span class="big">slope ≈ ' + (Math.abs(read) > 99 ? (read > 0 ? '+' : '−') + '∞' : read.toFixed(3)) + '</span><br><span class="small">' +
      'Mirror at ' + deg(dm.phi).toFixed(1) + '°, so the tangent is at ' + (deg(dm.phi) - 90).toFixed(1) + '°. ' +
      (isFinite(k) ? 'The curve meets its reflection with a corner of ' + Math.abs(deg(k)).toFixed(1) + '°' + (ok ? ': smooth. The true slope is ' + c.d(dm.x).toFixed(3) + '.' : '; turn the mirror until it vanishes.') : 'At the corner of |x| there is no tangent: no mirror angle makes the join smooth.') + '</span>';
    $('dm-status').className = 'status' + (ok ? ' good' : '');
    $('dm-status').textContent = ok ? 'Smooth: the mirror is on the normal.' : '';
  }

  // ---------- plate 2: the integraph ----------
  var ig = { curve: 'sin', a: 1, x: -3, timer: 0 };
  function drawIntegraph() {
    var c = CURVES[ig.curve], svg = $('ig-svg'); svg.innerHTML = '';
    axes(svg);
    var all = []; for (var x = XL; x <= XR + 1e-9; x += 0.02) all.push([x, c.f(x)]);
    E('polyline', { points: poly(all), class: 'curve' }, svg);
    var tr = integraph(c.f, ig.a, -3, ig.x, Math.max(1, Math.round((ig.x + 3) / 0.02)));
    var F = tr[tr.length - 1][1];
    E('polyline', { points: poly(tr.filter(function (q) { return q[1] > YB - 3 && q[1] < YT + 3; })), class: 'pen' }, svg);
    // the construction at x: the pole a to the left on the axis, the radius to (x, f(x)), the pen's wheel parallel to it
    var fx = c.f(ig.x), P = [ig.x - ig.a, 0];
    E('line', { x1: X(ig.x), y1: Y(YB), x2: X(ig.x), y2: Y(YT), class: 'carriage' }, svg);
    E('line', { x1: X(P[0]), y1: Y(P[1]), x2: X(ig.x), y2: Y(fx), class: 'radius' }, svg);
    E('circle', { cx: X(P[0]), cy: Y(P[1]), r: 5, class: 'pole' }, svg);
    T('pole', { x: X(P[0]), y: Y(P[1]) + 20, 'text-anchor': 'middle', class: 'tm', 'font-size': 12 }, svg);
    var dx = 0.5 / Math.hypot(1, fx / ig.a), dy = dx * fx / ig.a;
    E('line', { x1: X(ig.x - dx), y1: Y(F - dy), x2: X(ig.x + dx), y2: Y(F + dy), class: 'wheel' }, svg);
    E('circle', { cx: X(ig.x), cy: Y(fx), r: 6, class: 'tracer' }, svg);
    E('circle', { cx: X(ig.x), cy: Y(F), r: 6, class: 'penpt' }, svg);
    $('ig-xo').value = ig.x.toFixed(2);
    var exact = integral(c.f, -3, ig.x, 400);
    $('ig-read').innerHTML = '<span class="big">F(' + ig.x.toFixed(2) + ') = ' + F.toFixed(3) + '</span><br><span class="small">The pen is at height ' + F.toFixed(3) + ', so the area under the curve from −3 to here is a × F = ' + (ig.a * F).toFixed(3) + ' (exact: ' + exact.toFixed(3) + '). The wheel is parallel to the radius, whose slope is f(x)/a = ' + (fx / ig.a).toFixed(3) + '.</span>';
  }
  function trace() {
    clearInterval(ig.timer);
    if (reduce) { ig.x = 3; $('ig-x').value = 3; drawIntegraph(); return; }
    ig.x = -3; ig.timer = setInterval(function () { ig.x = Math.min(3, ig.x + 0.04); $('ig-x').value = ig.x; drawIntegraph(); if (ig.x >= 3) clearInterval(ig.timer); }, 30);
  }

  // ---------- plates and start-up ----------
  var names = ['mirror', 'integraph'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'mirror';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function start() {
    var svg = $('dm-svg');
    svg.addEventListener('pointermove', function (e) { if (svg._drag && svg.hasPointerCapture(e.pointerId)) svg._drag(e); });
    svg.addEventListener('pointerup', function () { svg._drag = null; });
    $('dm-curve').addEventListener('change', function () { dm.curve = $('dm-curve').value; drawMirror(); });
    $('dm-x').addEventListener('input', function () { var v = +$('dm-x').value; if (v >= -3 && v <= 3) { dm.x = v; drawMirror(); } });
    $('dm-phi').addEventListener('input', function () { var v = +$('dm-phi').value; if (v > 0 && v < 180) { dm.phi = v * Math.PI / 180; drawMirror(); } });
    $('dm-show').addEventListener('click', function () { var s = CURVES[dm.curve].d(dm.x); if (!isFinite(s)) return; dm.phi = Math.atan(s) + Math.PI / 2; $('dm-phi').value = deg(dm.phi).toFixed(1); drawMirror(); });
    $('dm-x').value = dm.x; $('dm-phi').value = deg(dm.phi).toFixed(1);
    drawMirror();
    $('ig-curve').addEventListener('change', function () { ig.curve = $('ig-curve').value; drawIntegraph(); });
    $('ig-a').addEventListener('change', function () { ig.a = +$('ig-a').value; drawIntegraph(); });
    $('ig-x').addEventListener('input', function () { clearInterval(ig.timer); ig.x = +$('ig-x').value; drawIntegraph(); });
    $('ig-run').addEventListener('click', trace);
    drawIntegraph();
    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.t); try { history.replaceState(null, '', '#' + b.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

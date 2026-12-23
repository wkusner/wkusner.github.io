/* Walleye: more named curves and surfaces, for the examples with a slider.
 *
 * Load after walleye.js. Everything is added to Walleye.generators, so a scene names it as "expr" (under
 * "surface") or "generator" (under "lines"), exactly like the built-in ones. The scene's slider changes one or
 * more of the params below, and the geometry is built again. Angles that a slider turns are in degrees.
 *
 *   surface  { kind: 'surface', u: [from, to, steps], v: [...], params, f(u, v, p) -> [x, y, z] or null }
 *   curves   { kind: 'curves', params, build(p) -> [{ pts, color, closed }] }        y is up; null leaves a hole
 *
 * Three habits used throughout:
 *   - "<name>-net" draws a few parameter lines of the surface <name>, through the surface's own vertices, so that
 *     the lines lie on it. params: the surface's, plus us and vs (how many lines of each family), and u, v (ranges,
 *     where the scene changes them).
 *   - A surface made of several patches runs u over the rows of all of them, with an empty row between patches.
 *   - Points of 4-space are drawn by perspective from (0, 0, 0, d), or, on the 3-sphere, by stereographic projection.
 */
(function (global) {
  'use strict';
  var W = global.Walleye;
  if (!W || !W.generators) return;
  var G = W.generators, PI = Math.PI, TAU = 2 * PI, DEG = PI / 180;
  var cos = Math.cos, sin = Math.sin, sqrt = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max;

  function add(name, g) { G[name] = g; return g; }
  function curves(name, title, params, build) { return add(name, { kind: 'curves', title: title, params: params, build: build }); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ringPts(r, y, n) { var a = []; for (var k = 0; k < n; k++) a.push([r * cos(TAU * k / n), y, r * sin(TAU * k / n)]); return a; }

  function net(name, us, vs, as) {
    var g = G[name], p0 = {}, k;
    for (k in g.params) p0[k] = g.params[k];
    p0.us = us; p0.vs = vs; p0.u = g.u; p0.v = g.v;
    curves(as || name + '-net', g.title + ': parameter lines', p0, function (p) {
      var U = p.u, V = p.v, nu = U[2] || g.u[2], nv = V[2] || g.v[2], out = [];
      function at(i, j) { return g.f(U[0] + (U[1] - U[0]) * i / nu, V[0] + (V[1] - V[0]) * j / nv, p); }
      for (var a = 0; p.us && a <= p.us; a++) { var i = Math.round(nu * a / p.us), c = []; for (var j = 0; j <= nv; j++) c.push(at(i, j)); out.push({ pts: c }); }
      for (var b = 0; p.vs && b <= p.vs; b++) { var m = Math.round(nv * b / p.vs), e = []; for (var h = 0; h <= nu; h++) e.push(at(h, m)); out.push({ pts: e }); }
      return out;
    });
  }

  // "<name>-rim": the closed curve at the end of the surface's u range, which a slider on surface.u.1 moves
  function rim(name) {
    var g = G[name];
    curves(name + '-rim', g.title + ': the edge', { u: g.u }, function (p) {
      var out = [], n = 2 * g.v[2]; for (var k = 0; k < n; k++) out.push(g.f(p.u[1], TAU * k / n, g.params)); return [{ pts: out, closed: true }];
    });
  }

  /* ---------- surfaces ---------- */

  // A square sheet rolled into a tube (roll 0 to 1) and the tube bent round into a torus (1 to 2). It is drawn
  // larger as it closes, so that it goes on filling the picture. u runs the long way, v the short way.
  add('rolled-torus', { kind: 'surface', title: 'A sheet rolled into a torus', u: [-PI, PI, 64], v: [-PI, PI, 28], params: { roll: 2, R: 1, r: 0.45, grow: 2.05 },
    f: function (u, v, p) {
      var s = max(1e-3, min(1, p.roll)), b = max(1e-3, min(1, p.roll - 1)), k = lerp(1, p.grow, max(0, p.roll - 1));
      var y = p.r * sin(s * v) / s, q = p.r * (1 - cos(s * v)) / s - p.r * s, rho = p.R / b - q;
      return [k * rho * sin(b * u), k * y, k * (rho * cos(b * u) - p.R / b + p.R * max(0, p.roll - 1))];
    } });
  net('rolled-torus', 16, 8);

  // The two circles of strings of a hyperboloid: n strings of fixed length between two rings of radius r. Turning
  // the rings against each other by `twist` pulls them together. family is 1 or -1 for the two directions of twist,
  // 0 for the rings themselves.
  curves('string-hyperboloid', 'Strings between two rings', { twist: 100, n: 24, length: 2.6, r: 1, family: 1 }, function (p) {
    var a = p.twist * DEG / 2, h = sqrt(max(0, p.length * p.length - 4 * p.r * p.r * sin(a) * sin(a))) / 2, out = [];
    if (!p.family) return [-h, h].map(function (y) { return { pts: ringPts(p.r, y, 72), closed: true }; });
    for (var k = 0; k < p.n; k++) {
      var t = TAU * k / p.n, s = p.family * a;
      out.push({ pts: [[p.r * cos(t - s), -h, p.r * sin(t - s)], [p.r * cos(t + s), h, p.r * sin(t + s)]] });
    }
    return out;
  });

  // The section of a torus by a plane through its centre, tilted by `tilt` degrees from level. At sin(tilt) = r/R
  // the plane touches the torus twice and the section is two circles (Villarceau).
  curves('torus-section', 'A torus cut by a tilted plane', { tilt: 26.74, R: 1, r: 0.45, n: 120 }, function (p) {
    var sa = sin(p.tilt * DEG), ca = cos(p.tilt * DEG), R = p.R, r = p.r, c = R * R - r * r, out = [], k, n = p.n;
    function pt(f, sg) {
      var m = 1 - sin(f) * sin(f) * sa * sa, d = sqrt(m), q = R * d + sg * sqrt(max(0, R * R * m - c)), w = q * sin(f);
      return [q * cos(f), w * sa, w * ca];
    }
    if (sa <= r / R + 1e-9) {
      if (sa > r / R - 1e-6) {                             // touching: follow each circle across the points of contact
        [1, -1].forEach(function (sg) { var a = []; for (k = 0; k < 2 * n; k++) { var t = TAU * k / (2 * n); a.push(pt(t, sin(t + PI / 2) * sg > 0 ? 1 : -1)); } out.push({ pts: a, closed: true, color: sg > 0 ? 'up' : 'low' }); });
        return out;
      }
      [1, -1].forEach(function (sg) { var a = []; for (k = 0; k < 2 * n; k++) a.push(pt(TAU * k / (2 * n), sg)); out.push({ pts: a, closed: true, color: 'up' }); });
      return out;
    }
    var f0 = Math.asin(min(1, r / (R * sa)));
    [0, PI].forEach(function (off) {
      var a = [];
      for (k = 0; k < n; k++) a.push(pt(off + f0 * sin(PI * (k / n - 0.5)), 1));
      for (k = 0; k < n; k++) a.push(pt(off - f0 * sin(PI * (k / n - 0.5)), -1));
      out.push({ pts: a, closed: true, color: 'up' });
    });
    return out;
  });
  add('tilted-disc', { kind: 'surface', title: 'A tilted disc', u: [0, 1, 2], v: [0, TAU, 64], params: { tilt: 26.74, r: 1.6 },
    f: function (u, v, p) { var w = p.r * u * sin(v), a = p.tilt * DEG; return [p.r * u * cos(v), w * sin(a), w * cos(a)]; } });

  // Half of an arrow standing on a Moebius band (the band is the built-in "mobius"), carried round it by `turn` degrees.
  curves('mobius-arrow', 'An arrow carried round a Moebius band', { turn: 0, R: 1, length: 0.55 }, function (p) {
    var u = p.turn * DEG, c = cos(u), s = sin(u), h = cos(u / 2), k = sin(u / 2), L = p.length;
    var C = [p.R * c, 0, p.R * s], N = [-k * c, h, -k * s], T = [-s, 0, c];                          // centre, normal, tangent
    function at(n, t) { return [0, 1, 2].map(function (i) { return C[i] + n * N[i] + t * T[i]; }); }
    return [{ pts: [at(0, 0), at(L, 0)] }, { pts: [at(L * 0.68, L * 0.2), at(L, 0), at(L * 0.68, -L * 0.2)] }];
  });

  // Boy's surface in the parametrisation of Bryant and Kusner: a disc |w| <= 1 whose opposite edge points meet.
  // u is |w|, v its angle. Three-fold axis up.
  add('boy', { kind: 'surface', title: "Boy's surface (Bryant-Kusner)", u: [0, 1, 28], v: [0, TAU, 84], params: {},
    f: function (u, v) {
      u = max(u, 1e-6);
      function pw(k) { var m = Math.pow(u, k); return [m * cos(k * v), m * sin(k * v)]; }
      function div(a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
      var w = pw(1), w3 = pw(3), w5 = pw(5), w6 = pw(6), D = [w6[0] + sqrt(5) * w3[0] - 1, w6[1] + sqrt(5) * w3[1]];
      var a = -1.5 * div([w[0] - w5[0], w[1] - w5[1]], D)[1], b = -1.5 * div([w[0] + w5[0], w[1] + w5[1]], D)[0];
      var c = div([1 + w6[0], w6[1]], D)[1] - 0.5, g = a * a + b * b + c * c;
      return [a / g, c / g, b / g];
    } });
  net('boy', 0, 12);
  rim('boy');
  rim('klein-bottle');

  // The bottle-shaped Klein bottle, cut by its plane of symmetry; `gap` moves the half with sin v > 0 one way and
  // the other half the other way. Take v from 0 to pi for one half and pi to 2 pi for the other.
  add('klein-half', { kind: 'surface', title: 'Half a Klein bottle', u: [0, PI, 72], v: [0, PI, 16], params: { gap: 0, side: 1 },
    f: function (u, v, p) {
      var c = cos(u), s = sin(u), d = cos(v), c2 = c * c, c3 = c2 * c, c4 = c2 * c2, c5 = c4 * c, c6 = c4 * c2, c7 = c6 * c;
      var x = -2 / 15 * c * (3 * d - 30 * s + 90 * c4 * s - 60 * c6 * s + 5 * c * d * s);
      var y = -1 / 15 * s * (3 * d - 3 * c2 * d - 48 * c4 * d + 48 * c6 * d - 60 * s + 5 * c * d * s - 5 * c3 * d * s - 80 * c5 * d * s + 80 * c7 * d * s);
      return [x, y, 2 / 15 * (3 + 5 * c * s) * sin(v) + p.side * p.gap];
    } });
  net('klein-half', 12, 1);

  /* ---------- minimal surfaces ---------- */

  // The associate family of the catenoid: turn 0 is the helicoid, 90 the catenoid; every one is minimal and all
  // have the same metric.
  add('catenoid-helicoid', { kind: 'surface', title: 'Catenoid to helicoid', u: [-PI, PI, 64], v: [-1.25, 1.25, 24], params: { turn: 90 },
    f: function (u, v, p) {
      var c = cos(p.turn * DEG), s = sin(p.turn * DEG), S = (Math.exp(v) - Math.exp(-v)) / 2, C = (Math.exp(v) + Math.exp(-v)) / 2;
      return [c * S * sin(u) + s * C * cos(u), u * c + v * s, -c * S * cos(u) + s * C * sin(u)];
    } });
  net('catenoid-helicoid', 16, 6);

  // Enneper's surface over the disc of radius R, scaled to a fixed size: beyond R = sqrt 3 it meets itself.
  add('enneper-disc', { kind: 'surface', title: "Enneper's surface over a disc", u: [0, 1, 20], v: [0, TAU, 72], params: { R: 1.5 },
    f: function (u, v, p) { var q = G.enneper.f(u * p.R, v), k = 1 / (p.R + p.R * p.R * p.R / 3); return [k * q[0], k * q[1], k * q[2]]; } });
  net('enneper-disc', 0, 12);
  net('enneper-disc', 1, 0, 'enneper-disc-rim');

  // The soap film between two rings of radius 1 a distance d apart. a is the waist: a cosh(d / 2a) = 1, which has
  // two solutions up to d = 1.3255 (the outer one is the stable film) and none beyond, where two flat discs remain.
  function waist(d, inner) {
    var h = d / 2, x = inner ? 8 : 1e-6, k, lo = inner ? 1.19967864 : 1e-9, hi = inner ? 40 : 1.19967864;   // x = h / a, x / cosh x = h
    if (h > 0.66274342) return 0;
    for (k = 0; k < 60; k++) { x = (lo + hi) / 2; if ((x / Math.cosh(x) < h) === !inner) lo = x; else hi = x; }
    return 1 / Math.cosh(x);
  }
  add('soap-film', { kind: 'surface', title: 'Soap film between two rings', u: [0, TAU, 64], v: [-1, 1, 24], params: { d: 1.1, inner: 0 },
    f: function (u, v, p) {
      var a = waist(p.d, p.inner), y = v * p.d / 2, r = a ? a * Math.cosh(y / a) : abs(v);
      if (!a) {                                            // the 24 steps of v cover the lower disc, then the upper one
        if (p.inner || abs(v) < 0.05) return null;
        y = v < 0 ? -p.d / 2 : p.d / 2; r = max(0, (12 * abs(v) - 1) / 11);
      }
      return [r * cos(u), y, r * sin(u)];
    } });
  net('soap-film', 16, 0);
  curves('two-rings', 'Two rings', { d: 1.1, r: 1 }, function (p) { return [-p.d / 2, p.d / 2].map(function (y) { return { pts: ringPts(p.r, y, 72), closed: true }; }); });

  // One minimal surface and all its associates, from data: P0 and Q0 hold the real and imaginary parts of the
  // Weierstrass integral on an n by n patch (3 numbers a point), and each entry of maps places a copy:
  // [the 9 entries of an orthogonal matrix A, s = 1 or -1, 3 of the real shift, 3 of the imaginary shift].
  // The surface for the angle `turn` is cos(turn) (A P0 + b) - sin(turn) (s A Q0 + c).
  function bonnetPoint(p, m, i, j) {
    var M = p.maps[m], k = 3 * (i * p.n + j), c = cos(p.turn * DEG), s = sin(p.turn * DEG), P = p.P0, Q = p.Q0, x = [];
    for (var r = 0; r < 3; r++) x.push(c * (M[3 * r] * P[k] + M[3 * r + 1] * P[k + 1] + M[3 * r + 2] * P[k + 2] + M[10 + r])
      - s * (M[9] * (M[3 * r] * Q[k] + M[3 * r + 1] * Q[k + 1] + M[3 * r + 2] * Q[k + 2]) + M[13 + r]));
    return [x[0], x[2], x[1]];
  }
  add('bonnet', { kind: 'surface', title: 'A minimal surface and its associates', u: [0, 1, 1], v: [0, 1, 1], params: { turn: 0, n: 2, P0: [], Q0: [], maps: [] },
    f: function (u, v, p) {
      var row = Math.round(u), m = Math.floor(row / (p.n + 1)), i = row % (p.n + 1);
      if (i === p.n || !p.maps[m]) return null;
      return bonnetPoint(p, m, det(p.maps[m]) > 0 ? i : p.n - 1 - i, Math.round(v));   // keep every copy facing the same way
    } });
  function det(m) { return m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]); }
  // the edges of the patches: which = [side, ...] with side 0 (i = 0), 1 (i = last), 2 (j = 0), 3 (j = last); only = copies to draw
  curves('bonnet-net', 'Patch edges of a minimal surface', { turn: 0, n: 2, P0: [], Q0: [], maps: [], which: [0, 2] }, function (p) {
    var out = [], e = p.n - 1;
    p.maps.forEach(function (M, m) { p.which.forEach(function (w) {
      var a = []; for (var k = 0; k <= e; k++) a.push(w < 2 ? bonnetPoint(p, m, w ? e : 0, k) : bonnetPoint(p, m, k, w === 3 ? e : 0));
      out.push({ pts: a });
    }); });
    return out;
  });

  /* ---------- knots and links ---------- */

  // The pages of the trefoil: the surfaces arg(z^2 + w^3) = page in the 3-sphere, each spanning the knot
  // z^2 + w^3 = 0, projected from the point z = 1 (which lies on page 0). Six patches, m + 1 rows each: w = cos(q)^(2/3)
  // times a cube root of 1 and z = sin(q), over the half strip |Re q| <= pi/2, Im q >= 0 and its mirror image.
  // reach is where the page is cut off on its way through the projection point.
  var M6 = 18;
  add('trefoil-page', { kind: 'surface', title: 'A page of the trefoil', u: [0, 6 * (M6 + 2) - 2, 6 * (M6 + 2) - 2], v: [0, 1, 22], params: { page: 180, reach: 4 },
    f: function (u, v, p) {
      var row = Math.round(u), m = Math.floor(row / (M6 + 2)), i = row % (M6 + 2); if (i > M6) return null;
      var lower = m > 2, a = PI * ((lower ? M6 - i : i) / M6 - 0.5), b = v >= 1 ? 9 : 2.2 * v / (1.25 - v), ch = Math.cosh(b), sh = Math.sinh(b);
      var zr = sin(a) * ch, zi = cos(a) * sh, cr = cos(a) * ch, ci = -sin(a) * sh;
      var wm = Math.pow(Math.hypot(cr, ci), 2 / 3), wa = Math.atan2(ci, cr) * 2 / 3;
      if (lower) { zi = -zi; wa = -wa; }
      return pagePoint(Math.hypot(zr, zi), Math.atan2(zi, zr), wm, wa + TAU * (m % 3) / 3, p.page * DEG, p.reach);
    } });
  function pagePoint(zm, za, wm, wa, th, reach) {        // scale (L^3 z, L^2 w) to the unit sphere, turn to the page, project
    var A = zm * zm, B = wm * wm, L = 1 / max(1, Math.pow(A, 1 / 6), Math.pow(B, 1 / 4)), k;
    for (k = 0; k < 30; k++) { var L2 = L * L, L4 = L2 * L2, F = A * L4 * L2 + B * L4 - 1; L -= F / (6 * A * L4 * L + 4 * B * L2 * L); }
    zm *= L * L * L; wm *= L * L; za += th / 2; wa += th / 3;
    var d = 1 - zm * cos(za), q = [wm * cos(wa) / d, zm * sin(za) / d, wm * sin(wa) / d];
    if (!reach) return q;                                  // beyond reach nothing; just beyond it, draw in to it for a clean edge
    var R = Math.hypot(q[0], q[1], q[2]) / reach; return R > 1.3 ? null : R > 1 ? [q[0] / R, q[1] / R, q[2] / R] : q;
  }
  add('trefoil-binding', { kind: 'curve', title: 'The trefoil z^2 + w^3 = 0', t: [0, TAU, 200], closed: true, params: {},
    f: function (t) {                                      // |z|^2 = |w|^3, |z|^2 + |w|^2 = 1
      var b = 0.7548776662466927; return pagePoint(1e6 * Math.pow(b, 1.5), 3 * t + PI / 2, 1e4 * b, 2 * t, 0, 0);
    } });

  // Fibres of the Hopf map over one circle of latitude, `lat` degrees from the pole; each is a round circle after
  // projection and any two are linked. colors are used in turn round the circle.
  curves('hopf-ring', 'Hopf fibres over a circle of latitude', { lat: 60, count: 8, n: 72, start: 0, colors: null }, function (p) {
    var a = cos(p.lat * DEG / 2), b = sin(p.lat * DEG / 2), out = [];
    for (var j = 0; j < p.count; j++) {
      var f = TAU * j / p.count + p.start * DEG, pts = [];
      for (var i = 0; i < p.n; i++) { var t = TAU * i / p.n, d = 1 - b * sin(t); pts.push([a * cos(t + f) / d, b * cos(t) / d, a * sin(t + f) / d]); }
      out.push({ pts: pts, closed: true, color: p.colors ? p.colors[j % p.colors.length] : null });
    }
    return out;
  });

  // the torus those fibres lie on, `inset` thinner so that cords round it show
  add('hopf-torus', { kind: 'surface', title: 'A torus of Hopf fibres', u: [0, TAU, 64], v: [0, TAU, 32], params: { lat: 60, inset: 0 },
    f: function (u, v, p) {
      var a = cos(p.lat * DEG / 2), r = sin(p.lat * DEG / 2) / a - p.inset, q = 1 / a + r * cos(v); return [q * cos(u), r * sin(v), q * sin(u)];
    } });

  /* ---------- four dimensions ---------- */

  // Vertices and edges of the regular polytopes in 4-space, scaled to circumradius 1; edges join nearest vertices.
  var cells = {};
  function polytope(name) {
    if (cells[name]) return cells[name];
    var V = [], E = [], i, j, k, a, b;
    if (name === '5-cell') { a = 1 / sqrt(5); b = sqrt(1 / 3); V = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(function (q) { return q.map(function (x) { return x * b * sqrt(15) / 4; }).concat(-0.25); }); V.push([0, 0, 0, 1]); }
    else if (name === '16-cell') for (i = 0; i < 4; i++) for (k = -1; k < 2; k += 2) { a = [0, 0, 0, 0]; a[i] = k; V.push(a); }
    else if (name === '24-cell') for (i = 0; i < 4; i++) for (j = i + 1; j < 4; j++) for (a = -1; a < 2; a += 2) for (b = -1; b < 2; b += 2) { k = [0, 0, 0, 0]; k[i] = a * Math.SQRT1_2; k[j] = b * Math.SQRT1_2; V.push(k); }
    else for (i = 0; i < 16; i++) V.push([i & 1, i >> 1 & 1, i >> 2 & 1, i >> 3 & 1].map(function (x) { return x - 0.5; }));
    var d2 = function (p, q) { var s = 0; for (var n = 0; n < 4; n++) s += (p[n] - q[n]) * (p[n] - q[n]); return s; }, m = 9;
    for (i = 0; i < V.length; i++) for (j = i + 1; j < V.length; j++) m = min(m, d2(V[i], V[j]));
    for (i = 0; i < V.length; i++) for (j = i + 1; j < V.length; j++) if (d2(V[i], V[j]) < m + 1e-6) E.push([i, j]);
    return (cells[name] = { V: V, E: E });
  }
  // turn `turn` degrees in the plane of the first and fourth axes and `also` in the plane of the second and third,
  // after a fixed tilt (three angles), then draw by perspective from distance d; the fourth axis points to the eye
  function turned(q, p) {
    q = q.slice();
    function rot(i, j, a) { var c = cos(a * DEG), s = sin(a * DEG), x = q[i], y = q[j]; q[i] = c * x - s * y; q[j] = s * x + c * y; }
    var T = p.tilt || [0, 0, 0]; rot(0, 3, T[0]); rot(1, 3, T[1]); rot(2, 3, T[2]);
    rot(0, 3, p.turn); if (p.also) rot(1, 2, p.also);
    var k = (p.d - 1) / (p.d - q[3]); return [k * q[0], k * q[1], k * q[2], q[3]];
  }
  // color: which end of the fourth direction an edge starts at before the turn: colors = [near, between, far].
  // part 'shells' leaves out the edges between corners at different depths, 'between' draws only those.
  curves('polytope4', 'Edges of a regular polytope in 4-space', { cell: 'tesseract', turn: 0, also: 0, tilt: null, d: 2.6, part: 'all', colors: ['up', 'ink', 'low'] }, function (p) {
    var X = polytope(p.cell), Y = X.V.map(function (q) { return turned(q, p); }), C = p.colors;
    return X.E.filter(function (e) {
      return p.part === 'all' || (abs(X.V[e[0]][3] - X.V[e[1]][3]) < 0.1) === (p.part === 'shells');
    }).map(function (e) {
      var a = X.V[e[0]], b = X.V[e[1]], s = a[3] + b[3], c = p.cell === 'tesseract' ? (abs(a[3] - b[3]) > 0.5 ? 1 : s > 0 ? 0 : 2) : s > 1e-9 ? 0 : s < -1e-9 ? 2 : 1;
      return { pts: [Y[e[0]].slice(0, 3), Y[e[1]].slice(0, 3)], color: C[c % C.length] };
    });
  });
  // a small ball on each vertex, larger when nearer in the fourth direction
  add('polytope4-corners', { kind: 'surface', title: 'Corners of a regular polytope in 4-space', u: [0, 1, 1], v: [0, TAU, 8], params: { cell: 'tesseract', turn: 0, also: 0, tilt: null, d: 2.6, r: 0.06 },
    f: function (u, v, p) {
      var row = Math.round(u), m = Math.floor(row / 8), i = row % 8, X = polytope(p.cell).V[m]; if (i > 6 || !X) return null;
      var q = turned(X, p), a = PI * i / 6, r = p.r;
      return [q[0] + r * sin(a) * cos(v), q[1] + r * cos(a), q[2] + r * sin(a) * sin(v)];
    } });

  // The slice of the tesseract [-1/2, 1/2]^4 by the space x + y + z + w = 4 h - 2 (h from 0 to 1, corner to opposite
  // corner). Each of the 8 cubes gives one polygon, drawn as a fan of 3 rows and shrunk a little toward its middle.
  function sliceFaces(h) {
    var c = 4 * h - 2, out = [], hs = 0.5, S = [[1, -1, -1, 1], [1, -1, 1, -1], [1, 1, -1, -1]];      // three axes of the slice
    for (var ax = 0; ax < 4; ax++) for (var sg = -1; sg < 2; sg += 2) {
      var o = [0, 1, 2, 3].filter(function (k) { return k !== ax; }), P = [];
      for (var k = 0; k < 3; k++) for (var a = -1; a < 2; a += 2) for (var b = -1; b < 2; b += 2) {
        var q = [0, 0, 0, 0]; q[ax] = sg * hs; q[o[(k + 1) % 3]] = a * hs; q[o[(k + 2) % 3]] = b * hs;
        var t = c - q[0] - q[1] - q[2] - q[3]; if (abs(t) > hs + 1e-9) continue; q[o[k]] = t;
        var y = S.map(function (s) { return (s[0] * q[0] + s[1] * q[1] + s[2] * q[2] + s[3] * q[3]) / 2; });
        if (!P.some(function (z) { return Math.hypot(z[0] - y[0], z[1] - y[1], z[2] - y[2]) < 1e-6; })) P.push(y);
      }
      if (P.length < 3) continue;
      var m = [0, 1, 2].map(function (i) { return P.reduce(function (s, z) { return s + z[i]; }, 0) / P.length; });
      var n = S.map(function (s) { return sg * s[ax]; }), L = Math.hypot(n[0], n[1], n[2]); n = n.map(function (x) { return x / L; });
      var e = [0, 1, 2].map(function (i) { return P[0][i] - m[i]; }), f = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]];
      P.sort(function (z, w) { function an(q) { return Math.atan2((q[0] - m[0]) * f[0] + (q[1] - m[1]) * f[1] + (q[2] - m[2]) * f[2], (q[0] - m[0]) * e[0] + (q[1] - m[1]) * e[1] + (q[2] - m[2]) * e[2]); } return an(z) - an(w); });
      out.push({ P: P, m: m, side: sg });
    }
    return out;
  }
  var lastH = null, lastF = null;
  function slices(h) { if (h !== lastH) { lastF = sliceFaces(h); lastH = h; } return lastF; }
  add('tesseract-slice', { kind: 'surface', title: 'A slice of the tesseract', u: [0, 11, 11], v: [0, 6, 6], params: { h: 0.5, side: 1 },
    f: function (u, v, p) {
      var F = slices(min(0.999, max(0.001, p.h))).filter(function (q) { return q.side === p.side; })[Math.floor(u / 3 + 1e-9)], i = Math.round(u) % 3;
      if (!F || i > 1) return null; if (!i) return F.m;
      return F.P[Math.round(v) % F.P.length];              // a triangle goes round twice: the second time covers the first
    } });
  curves('tesseract-slice-edges', 'Edges of a slice of the tesseract', { h: 0.5 }, function (p) {
    return slices(min(0.999, max(0.001, p.h))).map(function (F) { return { pts: F.P, closed: true }; });
  });

  // The Clifford torus turned in 4-space by `turn` degrees and projected; moved and scaled so that it goes on
  // filling the unit ball (both are conformal, so circles stay circles). It runs off to infinity at 45 degrees.
  add('clifford-turn', { kind: 'surface', title: 'The Clifford torus turning in 4-space', u: [0, TAU, 80], v: [0, TAU, 60], params: { turn: 0 },
    f: function (u, v, p) {
      var s = Math.SQRT1_2, c = cos(p.turn * DEG), n = sin(p.turn * DEG);
      function X(x1, x4) { return (c * x1 - n * x4) / (1 - n * x1 - c * x4); }
      var e = [X(s, s), X(s, -s), X(-s, s), X(-s, -s)], hi = max.apply(null, e), lo = min.apply(null, e), k = 2 / (hi - lo);
      var x1 = s * cos(u), x4 = s * sin(v), d = 1 - n * x1 - c * x4;
      return [k * ((c * x1 - n * x4) / d - (hi + lo) / 2), k * s * cos(v) / d, k * s * sin(u) / d];
    } });
  net('clifford-turn', 16, 12);

  /* ---------- hyperbolic space ---------- */

  // A regular dodecahedron in the Poincare ball, its corners `rho` from the centre (0 to 1). Faces are parts of
  // hyperbolic planes (spheres that meet the unit sphere at right angles). Each face is five patches, 4 rows each.
  var PHI = (1 + sqrt(5)) / 2, FC = [];                    // face normals: the corners of an icosahedron
  [[0, 1, PHI], [0, 1, -PHI], [0, -1, PHI], [0, -1, -PHI]].forEach(function (q) { for (var k = 0; k < 3; k++) FC.push([q[k], q[(k + 1) % 3], q[(k + 2) % 3]]); });
  FC = FC.map(function (q) { var l = Math.hypot(q[0], q[1], q[2]); return q.map(function (x) { return x / l; }); });
  function dodecaFace(m) {                                 // unit corner directions of face m, in order
    var n = FC[m], N = FC.filter(function (q) { var d = q[0] * n[0] + q[1] * n[1] + q[2] * n[2]; return d > 0.4 && d < 0.5; });
    var e = N[0], g = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]];
    N.sort(function (a, b) { function an(q) { return Math.atan2(q[0] * g[0] + q[1] * g[1] + q[2] * g[2], (q[0] * e[0] + q[1] * e[1] + q[2] * e[2]) - (n[0] * e[0] + n[1] * e[1] + n[2] * e[2]) * 0.4472); } return an(a) - an(b); });
    return N.map(function (a, k) { var b = N[(k + 1) % 5], q = [0, 1, 2].map(function (i) { return n[i] + a[i] + b[i]; }), l = Math.hypot(q[0], q[1], q[2]); return q.map(function (x) { return x / l; }); });
  }
  // Klein model (straight) to Poincare ball (curved)
  function bend(q) { var s = q[0] * q[0] + q[1] * q[1] + q[2] * q[2], k = 1 / (1 + sqrt(max(0, 1 - s))); return [q[0] * k, q[1] * k, q[2] * k]; }
  var faces12 = FC.map(function (_, m) { return dodecaFace(m); });
  add('hyperbolic-dodecahedron', { kind: 'surface', title: 'A regular dodecahedron in the Poincare ball', u: [0, 12 * 8 - 2, 12 * 8 - 2], v: [0, 5, 30], params: { rho: 0.75 },
    f: function (u, v, p) {
      var row = Math.round(u), m = Math.floor(row / 8), i = row % 8; if (i > 6) return null;
      var F = faces12[m], k = 2 * p.rho / (1 + p.rho * p.rho), a = F[Math.floor(v + 1e-9) % 5], b = F[(Math.floor(v + 1e-9) + 1) % 5], t = v - Math.floor(v + 1e-9), c = [0, 1, 2].map(function (j) { return (F[0][j] + F[1][j] + F[2][j] + F[3][j] + F[4][j]) / 5; });
      return bend([0, 1, 2].map(function (j) { return k * lerp(c[j], lerp(a[j], b[j], t), i / 6); }));
    } });
  curves('hyperbolic-dodecahedron-edges', 'Edges of a regular dodecahedron in the Poincare ball', { rho: 0.75, n: 12 }, function (p) {
    var k = 2 * p.rho / (1 + p.rho * p.rho), seen = {}, out = [];
    faces12.forEach(function (F) { F.forEach(function (a, i) {
      var b = F[(i + 1) % 5], key = [0, 1, 2].map(function (j) { return (a[j] + b[j]).toFixed(3).replace('-0.000', '0.000'); }).join(), pts = [];
      if (seen[key]) return; seen[key] = 1;
      for (var h = 0; h <= p.n; h++) pts.push(bend([0, 1, 2].map(function (j) { return k * lerp(a[j], b[j], h / p.n); })));
      out.push({ pts: pts });
    }); });
    return out;
  });
})(typeof window !== 'undefined' ? window : this);

/* Walleye: curves and surfaces for the classroom and packing scenes that have a slider.
 * Used by tools/library/classroom.py. Same habits as above:
 * angles in degrees, y up, null leaves a hole, patches stacked along u with an empty row between them. */
(function (global) {
  'use strict';
  var W = global.Walleye;
  if (!W || !W.generators) return;
  var G = W.generators, PI = Math.PI, TAU = 2 * PI, DEG = PI / 180, cos = Math.cos, sin = Math.sin;
  function unit(q) { var l = Math.hypot(q[0], q[1], q[2]) || 1; return [q[0] / l, q[1] / l, q[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

  // Twelve balls of radius 1 that touch one ball of radius 1 at the origin. Centres (0, +-a, +-b) and the two cyclic
  // versions with a^2 + b^2 = 4. turn 0: a = b, the cuboctahedron (fcc); turn 1: b/a = golden ratio, the icosahedron.
  // group 0, 1 or 2 is one of the three rectangles of four balls.
  var F45 = PI / 4, FICO = Math.atan(2 / (1 + Math.sqrt(5)));
  G['twelve-balls'] = { kind: 'surface', title: 'Twelve balls round one', u: [0, 51, 51], v: [0, TAU, 20], params: { turn: 0, group: 0 },
    f: function (u, v, p) {
      var row = Math.round(u), m = Math.floor(row / 13), i = row % 13; if (i > 11 || m > 3) return null;
      var a = 2 * sin(F45 + (FICO - F45) * p.turn), b = 2 * cos(F45 + (FICO - F45) * p.turn);
      var c = [0, m & 1 ? a : -a, m & 2 ? b : -b], g = p.group, t = PI * i / 11;
      return [c[(3 - g) % 3] + sin(t) * sin(v), c[(4 - g) % 3] + cos(t), c[(5 - g) % 3] + sin(t) * cos(v)];
    } };

  // The region between two graphs over 0 <= x <= 1 (tables of heights lo and hi) turned about the x axis.
  // side 'hi' or 'lo': the wall swept by that graph, from 0 to `deg`; side 'face': the region itself, standing at `deg`.
  G.revolve = { kind: 'surface', title: 'Solid of revolution', u: [0, 1, 40], v: [0, 1, 20], params: { deg: 360, side: 'hi', lo: [0, 0], hi: [1, 1], length: 2 },
    f: function (u, v, p) {
      function at(T, x) { var s = x * (T.length - 1), k = Math.min(T.length - 2, Math.floor(s)); return T[k] + (T[k + 1] - T[k]) * (s - k); }
      var face = p.side === 'face', a = (face ? p.deg : p.deg * u) * DEG, r = face ? at(p.lo, v) + (at(p.hi, v) - at(p.lo, v)) * u : at(p[p.side], v);
      return [p.length * (v - 0.5), r * cos(a), -r * sin(a)];
    } };

  // A plane through the point (x0, 0, 0) of a cone's inside, turned by `tilt` degrees from level about the z direction, and
  // its cut with the double cone whose apex is (0, h, 0) and whose sides make `half` degrees with the axis; from `reach` below the apex to `top` above it.
  G['cone-cut'] = { kind: 'curves', title: 'A plane cutting a cone', params: { tilt: 0, x0: 0.25, h: 0.9, half: 32, reach: 1.9, top: 0.7 },
    build: function (p) {
      var n = [sin(p.tilt * DEG), cos(p.tilt * DEG), 0], d = n[0] * p.x0 - n[1] * p.h, ta = Math.tan(p.half * DEG), N = 1440, hit = [], out = [], cur = [], k, k0 = 0, any = false;
      function done() {                                      // thin out a run, and keep its two ends
        var a = [], last = cur.length - 1;
        cur.forEach(function (c, i) { var b = a[a.length - 1]; if (!i || i === last || Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) > 0.05) a.push(c); });
        if (a.length > 2) out.push({ pts: a, color: 'up' }); cur = [];
      }
      for (k = 0; k < N; k++) {                              // each side line of the cone meets the plane once
        var t = TAU * k / N, u = [ta * cos(t), 1, ta * sin(t)], den = n[0] * u[0] + n[1] * u[1], y = Math.abs(den) > 1e-9 ? d / den : Infinity;
        hit.push(y >= -p.reach && y <= p.top ? [y * u[0], p.h + y, y * u[2]] : null);
        if (!hit[k]) { k0 = k; any = true; }
      }
      if (!any) return [{ pts: hit.filter(function (q, i) { return i % 16 === 0; }), closed: true, color: 'up' }];
      for (k = 0; k <= N; k++) {
        var q = hit[(k0 + k) % N], z = cur[cur.length - 1];
        if (!q || (z && (q[1] - p.h) * (z[1] - p.h) < 0)) { done(); }
        if (q) cur.push(q);
      }
      done();
      return out;
    } };
  G['cone-plane'] = { kind: 'surface', title: 'The cutting plane', u: [-1, 1, 6], v: [-1, 1, 6], params: { tilt: 0, x0: 0.25, w: 1.2 },
    f: function (u, v, p) { var a = p.tilt * DEG; return [p.x0 + p.w * u * cos(a), -p.w * u * sin(a), p.w * v]; } };

  // Equal round caps on a sphere of radius r: `points` are their centres, `size` their angular radius in degrees.
  function capPoint(c, a, t, r) {
    var w = unit(c), e = unit(cross(w, Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), g = cross(w, e), s = sin(a);
    return [0, 1, 2].map(function (i) { return r * (cos(a) * w[i] + s * (cos(t) * e[i] + sin(t) * g[i])); });
  }
  G['sphere-caps'] = { kind: 'surface', title: 'Caps on a sphere', u: [0, 59, 59], v: [0, TAU, 24], params: { points: [], size: 20, r: 1.02 },
    f: function (u, v, p) { var row = Math.round(u), c = p.points[Math.floor(row / 5)], i = row % 5; return !c || i > 3 ? null : capPoint(c, p.size * DEG * Math.max(i, 0.01) / 3, v, p.r); } };
  G['sphere-caps-rims'] = { kind: 'curves', title: 'The rims of caps on a sphere', params: { points: [], size: 20, r: 1.022 },
    build: function (p) { return p.points.map(function (c) { var a = []; for (var k = 0; k < 48; k++) a.push(capPoint(c, p.size * DEG, TAU * k / 48, p.r)); return { pts: a, closed: true, color: 'ink' }; }); } };
})(typeof window !== 'undefined' ? window : this);

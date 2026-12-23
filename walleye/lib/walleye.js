/* Walleye: a small, dependency-free stereo viewer (scene format version 1).
 *
 * One plain script (ES2017, no modules, no libraries, no eval) that defines window.Walleye:
 *   Walleye.mount(element, sceneOrUrl, options) -> viewer
 *   Walleye.settings, Walleye.saveSettings(patch), Walleye.resetSettings()
 *   Walleye.generators, Walleye.theme, Walleye.viewers, Walleye.mountAll()
 * Any element with [data-walleye] and a <script type="application/json"> child, or data-src="url", is mounted on load.
 *
 * Rules it keeps (walleye/docs/design.md):
 *  - The stage never moves: its box is reserved by CSS (aspect-ratio) and every mode draws inside it.
 *  - Keep up up: turntable camera, yaw about world y, pitch clamped to +-85 degrees; axis triad and floor ring.
 *  - Always a way home: Home / 0 animate back to the start view (instant under reduced motion).
 *  - No jumps: the library never touches the URL and never scrolls the page.
 * Stereo is off-axis: two parallel cameras offset along the camera's x, each image shifted sideways so the
 * scene centre has zero disparity. There is no toe-in, so no vertical parallax. Disparity is capped for comfort,
 * and in parallel mode the pane centres are never further apart than Walleye.settings.separationMm.
 * Reference: walleye/docs/api.md and walleye/docs/scene-format.md.
 */
(function (global) {
  'use strict';

  var doc = global.document;
  var VERSION = '1.1.0';
  var MODES = ['mono', 'parallel', 'cross', 'anaglyph', 'wiggle'];
  var MODE_LABEL = { mono: 'One picture', parallel: 'Parallel', cross: 'Cross-eyed', anaglyph: 'Red-cyan', wiggle: 'Wiggle' };
  var MODE_TITLE = {
    mono: 'One view, no stereo',
    parallel: 'Parallel (wall-eyed): left eye on the left view',
    cross: 'Cross-eyed: left eye on the right view',
    anaglyph: 'Red-cyan glasses, red over the left eye',
    wiggle: 'Alternates the two eye views; no special viewing'
  };
  var DEG = Math.PI / 180, TAU = 2 * Math.PI;
  var START = { yaw: 30, pitch: 20, zoom: 1 };
  var NAMED = { front: { yaw: 0, pitch: 0 }, top: { yaw: 0, pitch: 85 }, side: { yaw: 90, pitch: 0 } };
  var ZOOM_MIN = 0.5, ZOOM_MAX = 12, PITCH_MAX = 85, PAN_MAX = 8;
  var WIGGLE_MS = 167;          // about six frames a second
  var HOME_MS = 450;

  /* ---------- 1. small helpers ---------- */

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function num(x, d) { x = typeof x === 'string' ? parseFloat(x) : x; return typeof x === 'number' && isFinite(x) ? x : d; }
  function wrap180(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function assign(t) {
    for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s) for (var k in s) if (own(s, k)) t[k] = s[k]; }
    return t;
  }
  function media(q) { try { return global.matchMedia ? global.matchMedia(q) : null; } catch (e) { return null; } }
  function matches(q) { var m = media(q); return !!(m && m.matches); }
  function reducedMotion() { return matches('(prefers-reduced-motion: reduce)'); }
  function onMedia(m, fn) {
    if (!m) return function () {};
    if (m.addEventListener) { m.addEventListener('change', fn); return function () { m.removeEventListener('change', fn); }; }
    if (m.addListener) { m.addListener(fn); return function () { m.removeListener(fn); }; }
    return function () {};
  }
  function make(tag, cls, attrs, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) for (var k in attrs) if (own(attrs, k) && attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function emit(target, name, detail) {
    try { target.dispatchEvent(new CustomEvent(name, { detail: detail, bubbles: true })); } catch (e) { /* old browser */ }
  }
  function raf(fn) { return (global.requestAnimationFrame || function (f) { return setTimeout(function () { f(Date.now()); }, 16); })(fn); }
  function unraf(id) { (global.cancelAnimationFrame || clearTimeout)(id); }
  function now() { return global.performance && performance.now ? performance.now() : Date.now(); }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function okPoint(p) { return !!p && isNum(p[0]) && isNum(p[1]) && isNum(p[2]); }

  /* ---------- 2. vectors ---------- */

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(v) { var n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; }
  function perp(w) { var a = Math.abs(w[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; var e1 = norm(cross(w, a)); return [e1, cross(w, e1)]; }
  function circle(center, axis, radius, n) {
    var b = perp(norm(axis)), out = [];
    for (var k = 0; k <= n; k++) {
      var a = TAU * k / n, c = Math.cos(a), s = Math.sin(a);
      out.push([center[0] + radius * (c * b[0][0] + s * b[1][0]),
                center[1] + radius * (c * b[0][1] + s * b[1][1]),
                center[2] + radius * (c * b[0][2] + s * b[1][2])]);
    }
    return out;
  }
  function slerp(p, q, n) {
    var d = clamp(dot(p, q), -1, 1), th = Math.acos(d), out = [];
    if (th < 1e-9) return [p, q];
    for (var k = 0; k <= n; k++) {
      var t = k / n, a = Math.sin((1 - t) * th) / Math.sin(th), b = Math.sin(t * th) / Math.sin(th);
      out.push([a * p[0] + b * q[0], a * p[1] + b * q[1], a * p[2] + b * q[2]]);
    }
    return out;
  }
  // camera basis for a turntable view: dir points from the scene centre to the camera
  function basis(yawDeg, pitchDeg) {
    var y = yawDeg * DEG, p = pitchDeg * DEG;
    var dir = [Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)];
    var fwd = [-dir[0], -dir[1], -dir[2]];
    var right = norm(cross(fwd, [0, 1, 0]));
    return { dir: dir, fwd: fwd, right: right, up: cross(right, fwd) };
  }

  /* ---------- 3. settings (localStorage 'walleye-settings') and theme ('walleye-theme') ---------- */

  var SETTINGS_KEY = 'walleye-settings', THEME_KEY = 'walleye-theme';
  // CSS pixels per millimetre before anyone has measured: 96 per inch on a desk, but a phone packs about 6 to the
  // millimetre and a tablet about 5, and with 3.78 there the pair would be drawn far smaller than it needs to be.
  function guessPxPerMm() {
    try {
      var small = Math.min(global.screen.width, global.screen.height);
      if (matches('(pointer: coarse)') && small > 0) { if (small < 600) return 6; if (small < 1100) return 5.2; }
    } catch (e) { /* no screen object */ }
    return 96 / 25.4;
  }
  var DEFAULTS = { mode: 'mono', separationMm: 60, eyeMm: 63, pxPerMm: guessPxPerMm(), baseline: 1, crossMaxMm: 0 };
  var RANGES = { separationMm: [30, 80], eyeMm: [45, 80], pxPerMm: [1, 30], baseline: [0, 3], crossMaxMm: [0, 1000] };

  function storeGet(k) { try { return global.localStorage ? global.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function storeSet(k, v) {
    try {
      if (!global.localStorage) return false;
      if (v === null) global.localStorage.removeItem(k); else global.localStorage.setItem(k, v);
      return true;
    } catch (e) { return false; }
  }
  function cleanSettings(src, into) {
    if (!src || typeof src !== 'object') return into;
    if (MODES.indexOf(src.mode) >= 0) into.mode = src.mode;
    for (var k in RANGES) if (own(src, k) && isNum(+src[k])) into[k] = clamp(+src[k], RANGES[k][0], RANGES[k][1]);
    return into;
  }
  function loadSettings() {
    var s = assign({}, DEFAULTS), raw = storeGet(SETTINGS_KEY);
    if (raw) { try { cleanSettings(JSON.parse(raw), s); } catch (e) { /* ignore a damaged entry */ } }
    else {
      // before version 1.1 view.html kept its own store, 'walleye' ({mode, pxmm, ipd, depth, ...}): carry it over once
      try {
        var old = JSON.parse(storeGet('walleye') || 'null');
        if (old && typeof old === 'object') {
          cleanSettings({ mode: old.mode, pxPerMm: old.pxmm, eyeMm: old.ipd, separationMm: isNum(old.ipd) ? Math.min(DEFAULTS.separationMm, old.ipd - 2) : undefined,
            baseline: isNum(old.depth) ? old.depth / 4 : undefined }, s);
          storeSet(SETTINGS_KEY, JSON.stringify(s));
        }
      } catch (e) { /* ignore a damaged entry */ }
    }
    return s;
  }
  var settings = loadSettings();
  function settingsChanged() {
    viewers.forEach(function (v) { v.refresh(); });
    emit(global, 'walleye:settings', assign({}, settings));
  }
  function saveSettings(patch) {
    cleanSettings(patch || {}, settings);
    var ok = storeSet(SETTINGS_KEY, JSON.stringify(settings));
    settingsChanged();
    return ok;
  }
  function resetSettings() { assign(settings, DEFAULTS); var ok = storeSet(SETTINGS_KEY, null); settingsChanged(); return ok; }

  var theme = {
    get: function () {
      var t = doc.documentElement.getAttribute('data-theme');
      if (t === 'light' || t === 'dark') return t;
      return matches('(prefers-color-scheme: dark)') ? 'dark' : 'light';
    },
    stored: function () { var t = storeGet(THEME_KEY); return t === 'light' || t === 'dark' ? t : 'auto'; },
    set: function (t) {
      if (t === 'light' || t === 'dark') { doc.documentElement.setAttribute('data-theme', t); storeSet(THEME_KEY, t); }
      else { doc.documentElement.removeAttribute('data-theme'); storeSet(THEME_KEY, null); }
      syncThemeToggles();
    }
  };
  function syncThemeToggles() {
    var dark = theme.get() === 'dark';
    Array.prototype.forEach.call(doc.querySelectorAll('[data-walleye-theme-toggle]'), function (b) {
      b.setAttribute('aria-pressed', dark ? 'true' : 'false');
    });
  }
  (function applyStoredTheme() { var t = theme.stored(); if (t !== 'auto') doc.documentElement.setAttribute('data-theme', t); })();

  /* ---------- 4. colours: theme tokens and CSS colours as [r, g, b, a] ---------- */

  var TOKEN_FALLBACK = {                                    // the light values of --wy-scene-* in walleye.css
    bg: '#fbfcfc', ink: '#17212b', accent: '#0e6478', up: '#b5371b', low: '#3d57a8', surface: '#c3d3d8',
    muted: '#66757f', plain: '#7a5f12', faint: '#b3bfc7', 'axis-x': '#b5371b', 'axis-y': '#2f7d4a', 'axis-z': '#3d57a8'
  };
  var TOKENS = Object.keys(TOKEN_FALLBACK);
  var colorCache = {}, probe = null;
  function parseColor(c) {
    if (c == null) return null;
    c = String(c).trim();
    if (!c) return null;
    if (colorCache[c]) return colorCache[c];
    var out = null, m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);
    if (m) {
      var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
      out = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
    } else {
      // let the browser parse anything else (names, rgb(), hsl(), oklch()) by painting one pixel
      if (!probe) { var pc = make('canvas'); pc.width = pc.height = 1; probe = pc.getContext('2d', { willReadFrequently: true }); }
      if (probe) {
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = 'rgba(0,0,0,0)'; probe.fillStyle = c; probe.fillRect(0, 0, 1, 1);
        var d = probe.getImageData(0, 0, 1, 1).data;
        if (d[3] > 0 || /^transparent$/i.test(c)) out = [d[0], d[1], d[2], d[3] / 255];
      }
    }
    colorCache[c] = out;
    return out;
  }
  function rgba(c, a) {
    return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (+(a == null ? 1 : a)).toFixed(3) + ')';
  }
  function grayOf(c) { var l = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; return [l, l, l, c[3]]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1]; }

  /* ---------- 5. generators: named parametric surfaces and curves (no eval) ---------- */
  // surface: { kind:'surface', u:[u0,u1,n], v:[v0,v1,n], params, f(u, v, p) -> [x,y,z] }   (y is up)
  // curve:   { kind:'curve', t:[t0,t1,n], closed, params, f(t, p) -> [x,y,z] }
  // curves:  { kind:'curves', params, build(p) -> [{pts, color, closed}] }

  var generators = {
    sphere: { kind: 'surface', title: 'Sphere', u: [0, TAU, 48], v: [0, Math.PI, 24], params: { r: 1 },
      f: function (u, v, p) { var s = Math.sin(v); return [p.r * s * Math.cos(u), p.r * Math.cos(v), p.r * s * Math.sin(u)]; } },
    torus: { kind: 'surface', title: 'Torus', u: [0, TAU, 64], v: [0, TAU, 24], params: { R: 1, r: 0.4 },
      f: function (u, v, p) { var a = p.R + p.r * Math.cos(v); return [a * Math.cos(u), p.r * Math.sin(v), a * Math.sin(u)]; } },
    catenoid: { kind: 'surface', title: 'Catenoid', u: [0, TAU, 48], v: [-1.2, 1.2, 24], params: { c: 1 },
      f: function (u, v, p) { var a = p.c * Math.cosh(v / p.c); return [a * Math.cos(u), v, a * Math.sin(u)]; } },
    helicoid: { kind: 'surface', title: 'Helicoid', u: [-Math.PI, Math.PI, 72], v: [-1, 1, 16], params: { c: 0.3 },
      f: function (u, v, p) { return [v * Math.cos(u), p.c * u, v * Math.sin(u)]; } },
    enneper: { kind: 'surface', title: "Enneper's surface (polar parameters)", u: [0, 1.3, 20], v: [0, TAU, 72], params: {},
      f: function (r, t) {
        var a = r * Math.cos(t), b = r * Math.sin(t);
        return [a - a * a * a / 3 + a * b * b, a * a - b * b, b - b * b * b / 3 + b * a * a];
      } },
    mobius: { kind: 'surface', title: 'Moebius band', u: [0, TAU, 72], v: [-0.4, 0.4, 8], params: { R: 1 },
      f: function (u, v, p) { var a = p.R + v * Math.cos(u / 2); return [a * Math.cos(u), v * Math.sin(u / 2), a * Math.sin(u)]; } },
    'klein-bottle': { kind: 'surface', title: 'Klein bottle (figure-eight immersion)', u: [0, TAU, 72], v: [0, TAU, 32], params: { r: 2 },
      f: function (u, v, p) {
        var a = p.r + Math.cos(u / 2) * Math.sin(v) - Math.sin(u / 2) * Math.sin(2 * v);
        return [a * Math.cos(u), Math.sin(u / 2) * Math.sin(v) + Math.cos(u / 2) * Math.sin(2 * v), a * Math.sin(u)];
      } },
    'clifford-torus': { kind: 'surface', title: 'Clifford torus, stereographically projected', u: [0, TAU, 64], v: [0, TAU, 48],
      params: { phase: 0.35 },
      f: function (u, v, p) {
        // (cos u, sin u, cos v, sin v)/sqrt 2 on the 3-sphere, turned by `phase` in the x1-x4 plane, projected from (0,0,0,1)
        var s = Math.SQRT1_2, x1 = s * Math.cos(u), x2 = s * Math.sin(u), x3 = s * Math.cos(v), x4 = s * Math.sin(v);
        var ph = clamp(p.phase, -0.7, 0.7), c = Math.cos(ph), n = Math.sin(ph);
        var y1 = c * x1 - n * x4, y4 = n * x1 + c * x4, d = 1 - y4;
        return [y1 / d, x3 / d, x2 / d];
      } },
    saddle: { kind: 'surface', title: 'Saddle y = a(x^2 - z^2)', u: [-1, 1, 24], v: [-1, 1, 24], params: { a: 0.6 },
      f: function (u, v, p) { return [u, p.a * (u * u - v * v), v]; } },
    'monkey-saddle': { kind: 'surface', title: 'Monkey saddle y = a(x^3 - 3xz^2)', u: [-1, 1, 28], v: [-1, 1, 28], params: { a: 0.5 },
      f: function (u, v, p) { return [u, p.a * (u * u * u - 3 * u * v * v), v]; } },
    helix: { kind: 'curve', title: 'Helix', t: [0, 6 * Math.PI, 300], closed: false, params: { r: 1, c: 0.08 },
      f: function (t, p) { return [p.r * Math.cos(t), p.c * (t - 3 * Math.PI), p.r * Math.sin(t)]; } },
    trefoil: { kind: 'curve', title: 'Trefoil knot', t: [0, TAU, 240], closed: true, params: { s: 1 / 3 },
      f: function (t, p) {
        return [p.s * (Math.sin(t) + 2 * Math.sin(2 * t)), p.s * (Math.cos(t) - 2 * Math.cos(2 * t)), -p.s * Math.sin(3 * t)];
      } },
    'torus-knot': { kind: 'curve', title: 'Torus knot (p, q)', t: [0, TAU, 360], closed: true, params: { p: 2, q: 3, R: 1, r: 0.4 },
      f: function (t, p) {
        var a = p.R + p.r * Math.cos(p.q * t);
        return [a * Math.cos(p.p * t), p.r * Math.sin(p.q * t), a * Math.sin(p.p * t)];
      } },
    viviani: { kind: 'curve', title: "Viviani's curve", t: [0, 4 * Math.PI, 300], closed: true, params: { a: 0.5 },
      f: function (t, p) { return [p.a * (1 + Math.cos(t)), 2 * p.a * Math.sin(t / 2), p.a * Math.sin(t)]; } },
    'hopf-fibres': { kind: 'curves', title: 'Hopf fibres, stereographically projected', params: { rings: 3, count: 10, n: 120 },
      build: function (p) {
        var etas = Array.isArray(p.rings) ? p.rings : [], k, out = [], cols = ['up', 'accent', 'low', 'plain', 'ink'];
        if (!etas.length) { var nr = clamp(Math.round(num(p.rings, 3)), 1, 8); for (k = 0; k < nr; k++) etas.push(0.25 + 1.05 * (k + 0.5) / nr); }
        var count = clamp(Math.round(num(p.count, 10)), 1, 64), n = clamp(Math.round(num(p.n, 120)), 16, 600);
        etas.forEach(function (eta, ri) {
          eta = clamp(eta, 0.01, 1.5);
          for (var j = 0; j < count; j++) {
            var xi = TAU * j / count, pts = [];
            for (var i = 0; i < n; i++) {
              var t = TAU * i / n;
              var x1 = Math.cos(eta) * Math.cos(t + xi), x2 = Math.cos(eta) * Math.sin(t + xi);
              var x3 = Math.sin(eta) * Math.cos(t), x4 = Math.sin(eta) * Math.sin(t), d = 1 - x4;
              pts.push([x1 / d, x3 / d, x2 / d]);
            }
            out.push({ pts: pts, color: cols[ri % cols.length], closed: true });
          }
        });
        return out;
      } }
  };
  generators['hopf-fibration'] = generators['hopf-fibres'];   // alias

  /* ---------- 6. scene -> geometry ---------- */
  // Geometry is built once per scene: vertices V (flat x,y,z), segments (a, b, style), faces, points.
  // Guide geometry (sphere, floor ring) is added after the bounds are taken, and is marked as guide.

  function Builder() {
    this.V = []; this.segs = []; this.styles = []; this.styleIx = {};
    this.faces = []; this.faceStyles = []; this.faceIx = {}; this.pts = []; this.labels = false; this.net = []; this.nets = [];
  }
  Builder.prototype.style = function (color, width, alpha, guide) {
    color = color || 'ink'; width = num(width, 1.5); alpha = num(alpha, 1);
    var key = color + '|' + width + '|' + alpha + '|' + (guide ? 1 : 0);
    if (this.styleIx[key] == null) { this.styleIx[key] = this.styles.length; this.styles.push({ color: color, width: width, alpha: alpha, guide: !!guide }); }
    return this.styleIx[key];
  };
  Builder.prototype.faceStyle = function (color, alpha, grid, back, flat) {
    color = color || 'surface'; alpha = clamp(num(alpha, 1), 0, 1);
    var key = color + '|' + alpha + '|' + (grid ? 1 : 0) + '|' + (back || '') + '|' + (flat ? 1 : 0);
    if (this.faceIx[key] == null) { this.faceIx[key] = this.faceStyles.length; this.faceStyles.push({ color: color, alpha: alpha, grid: !!grid, back: back || null, flat: !!flat }); }
    return this.faceIx[key];
  };
  Builder.prototype.vert = function (p) { var n = this.V.length / 3; this.V.push(+p[0], +p[1], +p[2]); return n; };
  Builder.prototype.polyline = function (pts, st, closed) {
    var prev = -1, first = -1;
    for (var i = 0; i < pts.length; i++) {
      if (!okPoint(pts[i])) { prev = -1; continue; }          // a null point breaks the line
      var k = this.vert(pts[i]);
      if (first < 0) first = k;
      if (prev >= 0) this.segs.push(prev, k, st);
      prev = k;
    }
    if (closed && prev >= 0 && first >= 0 && prev !== first) this.segs.push(prev, first, st);
  };
  // m marks a face of a curved thing (a tube, a parametric surface), which a renderer may shade smoothly
  Builder.prototype.face = function (idx, fs, q, m) { this.faces.push({ i: idx, s: fs, q: q == null ? -1 : q, m: !!m }); };
  // a light net over a surface (about 14 by 12 lines however fine the mesh), for renderers that shade smoothly and so
  // need something for the eyes to match; at(i, j) gives a vertex index or -1. Kept apart from segs: the canvas
  // drawing outlines its faces instead.
  Builder.prototype.netOver = function (nu, nv, at) {
    var ku = Math.max(1, Math.round(nu / 14)), kv = Math.max(1, Math.round(nv / 12)), i, j, a, b;
    this.nets.push({ at: this.net.length });
    for (i = 0; i <= nu; i += ku) for (j = 0; j < nv; j++) { a = at(i, j); b = at(i, j + 1); if (a >= 0 && b >= 0) this.net.push(a, b); }
    for (j = 0; j <= nv; j += kv) for (i = 0; i < nu; i++) { a = at(i, j); b = at(i + 1, j); if (a >= 0 && b >= 0) this.net.push(a, b); }
  };
  Builder.prototype.facePts = function (pts, fs, m) {
    for (var k = 0; k < pts.length; k++) if (!okPoint(pts[k])) return;
    var self = this; this.face(pts.map(function (p) { return self.vert(p); }), fs, -1, m);
  };
  Builder.prototype.point = function (p, o) {
    if (!okPoint(p)) return;
    this.pts.push({ i: this.vert(p), color: o.color || 'ink', radius: num(o.radius, 3.5), label: o.label == null ? null : String(o.label), hollow: !!o.hollow });
  };

  function asList(x) { return x == null ? [] : Array.isArray(x) ? x : [x]; }
  function range(r, d) {
    if (r == null) return d.slice();
    if (typeof r === 'number') return [d[0], d[1], clamp(Math.round(r), 2, 400)];
    return [num(r[0], d[0]), num(r[1], d[1]), clamp(Math.round(num(r[2], d[2])), 2, 400)];
  }

  // a tube of radius rad around a polyline (rotation-minimising frame, seam twist spread along a closed curve)
  function tubeInto(B, pts, rad, sides, closed, fs) {
    var n = pts.length, i, T = [], N = [];
    if (n < 2) return;
    for (i = 0; i < n; i++) {
      var a = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)], b = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
      T.push(norm(sub(b, a)));
    }
    N[0] = perp(T[0])[0];
    for (i = 1; i < n; i++) {
      var m = N[i - 1], d = dot(m, T[i]), q = [m[0] - d * T[i][0], m[1] - d * T[i][1], m[2] - d * T[i][2]];
      N[i] = Math.hypot(q[0], q[1], q[2]) < 1e-9 ? perp(T[i])[0] : norm(q);
    }
    var twist = 0;
    if (closed) {
      var m2 = N[n - 1], d2 = dot(m2, T[0]), e = norm([m2[0] - d2 * T[0][0], m2[1] - d2 * T[0][1], m2[2] - d2 * T[0][2]]);
      twist = Math.atan2(dot(cross(e, N[0]), T[0]), dot(e, N[0]));
    }
    var rings = [];
    for (i = 0; i < n; i++) {
      var ang = twist * i / n, Bv = cross(T[i], N[i]), c0 = Math.cos(ang), s0 = Math.sin(ang);
      var Nn = [c0 * N[i][0] + s0 * Bv[0], c0 * N[i][1] + s0 * Bv[1], c0 * N[i][2] + s0 * Bv[2]], Bn = cross(T[i], Nn), ring = [];
      for (var k = 0; k < sides; k++) {
        var t = TAU * k / sides, c = Math.cos(t) * rad, s = Math.sin(t) * rad;
        ring.push(B.vert([pts[i][0] + c * Nn[0] + s * Bn[0], pts[i][1] + c * Nn[1] + s * Bn[1], pts[i][2] + c * Nn[2] + s * Bn[2]]));
      }
      rings.push(ring);
    }
    var last = closed ? n : n - 1;
    for (i = 0; i < last; i++) {
      var r0 = rings[i], r1 = rings[(i + 1) % n];
      for (var j = 0; j < sides; j++) B.face([r0[j], r1[j], r1[(j + 1) % sides], r0[(j + 1) % sides]], fs, -1, true);
    }
  }

  function sampleCurve(g, p, r) {
    var t = range(r, g.t), n = t[2], pts = [], closed = !!g.closed;
    for (var k = 0; k < n + (closed ? 0 : 1); k++) pts.push(g.f(t[0] + (t[1] - t[0]) * k / n, p));
    return { pts: pts, closed: closed };
  }

  function curveListInto(B, list, s, defColor) {
    list.forEach(function (c) {
      var color = s.color || c.color || defColor, tube = num(s.tube, 0);
      if (tube > 0) tubeInto(B, c.pts.filter(okPoint), tube, clamp(Math.round(num(s.sides, 10)), 3, 32), c.closed, B.faceStyle(color, s.alpha, false, s.back));
      else B.polyline(c.pts, B.style(color, num(s.width, 2), s.alpha), c.closed);
    });
  }

  function generatorInto(B, s, isLine) {
    var name = s.expr || s.generator || s.name, g = name && own(generators, name) ? generators[name] : null;
    if (!g) throw new Error('Unknown generator "' + name + '". Known: ' + Object.keys(generators).join(', ') + '.');
    var p = assign({}, g.params, s.params);
    if (g.kind === 'curve') return curveListInto(B, [sampleCurve(g, p, s.t || s.u || s.n)], s, 'accent');
    if (g.kind === 'curves') return curveListInto(B, g.build(p), s, null);
    if (isLine) throw new Error('Generator "' + name + '" is a surface; use it under "surface".');
    var U = range(s.u, g.u), W = range(s.v, g.v), nu = U[2], nv = W[2], grid = [], i, j;
    for (i = 0; i <= nu; i++) {
      var row = [];
      for (j = 0; j <= nv; j++) {
        var q = g.f(U[0] + (U[1] - U[0]) * i / nu, W[0] + (W[1] - W[0]) * j / nv, p);
        row.push(okPoint(q) ? B.vert(q) : -1);
      }
      grid.push(row);
    }
    var wire = s.wire, fs = B.faceStyle(s.color || 'surface', s.alpha, s.grid !== false, s.back);
    if (wire !== 'only') {
      for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) {
        var f = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
        if (f[0] >= 0 && f[1] >= 0 && f[2] >= 0 && f[3] >= 0) B.face(f, fs, -1, true);
      }
      if (s.grid !== false && !wire) B.netOver(nu, nv, function (i, j) { return grid[i][j]; });
    }
    if (wire) {
      var st = B.style(wire === 'only' ? (s.color || 'accent') : 'muted', wire === 'only' ? 1.2 : 0.8, wire === 'only' ? 1 : 0.7);
      for (i = 0; i <= nu; i++) for (j = 0; j <= nv; j++) {
        if (grid[i][j] < 0) continue;
        if (i < nu && grid[i + 1][j] >= 0) B.segs.push(grid[i][j], grid[i + 1][j], st);
        if (j < nv && grid[i][j + 1] >= 0) B.segs.push(grid[i][j], grid[i][j + 1], st);
      }
    }
  }

  function meshInto(B, m) {
    if (m.grid) B.nets.push({ at: B.net.length, keep: true });   // asked for by name, so kept however small
    var verts = m.vertices || [], map = [];
    verts.forEach(function (p) { map.push(okPoint(p) ? B.vert(p) : -1); });
    var wire = m.wire, fs = B.faceStyle(m.color || 'surface', m.alpha, !!m.grid, m.back, m.flat);
    var st = wire ? B.style(wire === 'only' ? (m.color || 'ink') : (m.edgeColor || 'muted'), num(m.edgeWidth, wire === 'only' ? 1.2 : 0.9), wire === 'only' ? 1 : 0.85) : -1;
    var seen = {};
    var fnorm = m.faceNormals;            // optional smoothed normal for each face: shade by it, so that brightness runs on across faces
    (m.faces || []).forEach(function (f, fi) {
      var idx = [];
      for (var k = 0; k < f.length; k++) { var q = map[f[k]]; if (q == null || q < 0) return; idx.push(q); }
      if (idx.length < 3) return;
      if (wire !== 'only') {
        var nq = -1, nn = fnorm && fnorm[fi];
        if (nn && okPoint(nn)) {          // carried as a point just off the face centre, so that it turns with the camera
          var cx = 0, cy = 0, cz = 0, p0 = verts[f[0]], p1 = verts[f[1]], nl = Math.hypot(nn[0], nn[1], nn[2]) || 1, e;
          for (k = 0; k < f.length; k++) { cx += verts[f[k]][0]; cy += verts[f[k]][1]; cz += verts[f[k]][2]; }
          e = 0.25 * (Math.hypot(p0[0] - p1[0], p0[1] - p1[1], p0[2] - p1[2]) || 1e-3) / nl;
          nq = B.vert([cx / f.length + e * nn[0], cy / f.length + e * nn[1], cz / f.length + e * nn[2]]);
        }
        B.face(idx, fs, nq, nq >= 0);
      }
      if (m.grid && !wire) for (k = 0; k < idx.length; k++) {
        var ga = idx[k], gb = idx[(k + 1) % idx.length], gk = ga < gb ? ga + ',' + gb : gb + ',' + ga;
        if (!seen[gk]) { seen[gk] = 1; B.net.push(ga, gb); }
      }
      if (wire) for (k = 0; k < idx.length; k++) {
        var a = idx[k], b = idx[(k + 1) % idx.length], key = a < b ? a + ',' + b : b + ',' + a;
        if (!seen[key]) { seen[key] = 1; B.segs.push(a, b, st); }
      }
    });
  }

  // the atlas viewer's scene object (assets/atlas/viewer.js), drawn the same way with theme tokens
  function atlasInto(B, A) {
    var circles = {}, order = [];
    (A.caps || []).forEach(function (c) {
      var w = norm(c.w), t = num(c.t, 0), sg = t > 1e-9 ? 1 : t < -1e-9 ? -1 : (w[0] || w[1] || w[2]) >= 0 ? 1 : -1;
      var key = [w[0] * sg, w[1] * sg, w[2] * sg, t * sg].map(function (v) { return v.toFixed(5); }).join(',');
      if (!circles[key]) { circles[key] = { w: w, t: t, kinds: {} }; order.push(key); }
      circles[key].kinds[c.kind || 'plain'] = true;
    });
    order.forEach(function (key) {
      var c = circles[key], w = c.w, t = c.t, r = Math.sqrt(Math.max(0, 1 - t * t));
      var pts = circle([t * w[0], t * w[1], t * w[2]], w, r, 128);
      if (c.kinds.up && c.kinds.low) {             // a circle that bounds an upper and a lower cap: dashed in both colours
        for (var i = 0; i + 1 < pts.length; i += 4) B.polyline(pts.slice(i, i + 5), B.style((i / 4) % 2 ? 'low' : 'up', 1.6), false);
      } else B.polyline(pts, B.style(c.kinds.low ? 'low' : c.kinds.up ? 'up' : 'plain', 1.6), false);
    });
    var P = (A.points || []).filter(okPoint).map(norm);
    if (A.pointCaps && P.length) {
      var a = num(A.pointCaps, 0), ca = Math.cos(a), sa = Math.sin(a);
      P.forEach(function (x) { B.polyline(circle([ca * x[0], ca * x[1], ca * x[2]], x, sa, 72), B.style('up', 1.3), false); });
    }
    var wts = A.arcWeights || [], wmax = Math.max.apply(null, wts.concat([1e-12]));
    (A.arcs || []).forEach(function (e, k) {
      if (!P[e[0]] || !P[e[1]]) return;
      var w = wts.length ? wts[k] / wmax : null;
      B.polyline(slerp(P[e[0]], P[e[1]], 24), B.style(w === null || w > 1e-6 ? 'ink' : 'faint', w === null ? 1.1 : +(0.7 + 3.3 * w).toFixed(2)), false);
    });
    if (A.surface) atlasSurfaceInto(B, A.surface);
    var rat = {};
    (A.rattlers || []).forEach(function (i) { rat[i] = true; });
    P.forEach(function (p, i) { B.point(p, { color: 'ink', radius: 4, hollow: !!rat[i], label: A.labels ? i : null }); });
  }
  function atlasSurfaceInto(B, S) {
    var fs = B.faceStyle(S.color || 'surface', S.alpha, true, S.back), i, j, edge = B.style('up', 2);
    if (S.type === 'catenoid') {
      var h = num(S.h, 1), L = num(S.lambda, 0.5), nt = 22, nf = 48, G = [];
      for (i = 0; i <= nt; i++) {
        var t = -h + 2 * h * i / nt, row = [];
        for (j = 0; j <= nf; j++) { var f = TAU * j / nf; row.push(B.vert([L * Math.cosh(t) * Math.cos(f), L * Math.cosh(t) * Math.sin(f), L * t])); }
        G.push(row);
      }
      for (i = 0; i < nt; i++) for (j = 0; j < nf; j++) B.face([G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]], fs, -1, true);
      B.netOver(nt, nf, function (i, j) { return G[i][j]; });
      [-h, h].forEach(function (t) { B.polyline(circle([0, 0, L * t], [0, 0, 1], L * Math.cosh(t), 96), edge, false); });
    } else if (S.type === 'grid' && S.X && S.X.length) {
      var X = S.X, nr = X.length, nc = X[0].length, maxE = num(S.maxEdge, 0);
      for (i = 0; i < nr - 1; i++) for (j = 0; j < nc - 1; j++) {
        var q = [X[i][j], X[i + 1][j], X[i + 1][j + 1], X[i][j + 1]];
        if (!q.every(okPoint)) continue;
        if (maxE && q.some(function (v, k) { var w = q[(k + 1) % 4]; return Math.hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]) > maxE; })) continue;
        B.facePts(q, fs, true);
      }
      var nets = {};
      B.netOver(nr - 1, nc - 1, function (i, j) {
        var key = i * nc + j;
        if (nets[key] == null) nets[key] = okPoint(X[i][j]) ? B.vert(X[i][j]) : -1;
        return nets[key];
      });
      if (maxE) for (i = B.net.length - 2; i >= 0; i -= 2) {      // no net across a gap in the grid
        var na = 3 * B.net[i], nb = 3 * B.net[i + 1];
        if (Math.hypot(B.V[na] - B.V[nb], B.V[na + 1] - B.V[nb + 1], B.V[na + 2] - B.V[nb + 2]) > maxE) B.net.splice(i, 2);
      }
      var eds = S.edges ? S.edges.map(function (ed) { return ed.map(function (r) { return r && r[0]; }); })
                        : [0, nc - 1].map(function (c) { return X.map(function (row) { return row[c]; }); });
      eds.forEach(function (pts) { B.polyline(pts, edge, false); });
    }
  }

  // a scene's slider: { param or path: 'surface.params.t' (or a list of paths), min, max, step, value, ... }.
  // Sets every path to `value` inside the scene object. Pages with no slider control draw the starting value.
  function applySlider(scene, value) {
    var sl = scene && scene.slider;
    if (!sl || typeof sl !== 'object') return scene;
    var v = num(value, num(sl.value, num(sl.min, 0)));
    asList(sl.param).concat(asList(sl.path)).forEach(function (path) {
      var keys = String(path).split('.'), o = scene;
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (!k || k === '__proto__' || k === 'constructor' || k === 'prototype') return;
        if (i === keys.length - 1) { o[k] = v; return; }
        if (!own(o, k) || !o[k] || typeof o[k] !== 'object') { if (Array.isArray(o)) return; o[k] = {}; }
        o = o[k];
      }
    });
    return scene;
  }

  function buildScene(scene) {
    var B = new Builder(), A = scene.atlas && typeof scene.atlas === 'object' ? scene.atlas : null;
    if (A) atlasInto(B, A);
    var ps = scene.pointStyle || {}, labels = ps.labels;
    asList(scene.points).forEach(function (p, i) {
      if (p && !Array.isArray(p) && p.at) return B.point(p.at, { color: p.color || ps.color, radius: num(p.radius, ps.radius), label: p.label, hollow: !!p.hollow });
      B.point(p, { color: ps.color, radius: ps.radius, label: labels === true ? i : Array.isArray(labels) ? labels[i] : null });
    });
    asList(scene.lines).forEach(function (l) {
      if (!l) return;
      if (l.generator || l.expr) return generatorInto(B, l, true);
      var pts = l.pts || [], tube = num(l.tube, 0);
      if (tube > 0) tubeInto(B, pts.filter(okPoint), tube, clamp(Math.round(num(l.sides, 10)), 3, 32), !!l.closed, B.faceStyle(l.color || 'accent', l.alpha, false, l.back));
      else B.polyline(pts, B.style(l.color || 'ink', num(l.width, 1.5), l.alpha), !!l.closed);
    });
    asList(scene.mesh).forEach(function (m) { if (m) meshInto(B, m); });
    asList(scene.surface).forEach(function (s) {
      if (!s) return;
      if (s.type === 'grid' || s.type === 'catenoid') atlasSurfaceInto(B, s);
      else generatorInto(B, s, false);
    });

    // bounds: scene.bounds, else the atlas region, else the bounding sphere of everything drawn
    var V = B.V, n = V.length / 3, c = [0, 0, 0], r = 1, i;
    if (scene.bounds && okPoint(scene.bounds.center) && num(scene.bounds.radius, 0) > 0) { c = scene.bounds.center.slice(0, 3); r = +scene.bounds.radius; }
    else if (A) { r = num(A.extent, 1); }
    else if (n) {
      var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (i = 0; i < n; i++) for (var k = 0; k < 3; k++) { var x = V[3 * i + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
      c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
      var m2 = 0;
      for (i = 0; i < n; i++) { var dx = V[3 * i] - c[0], dy = V[3 * i + 1] - c[1], dz = V[3 * i + 2] - c[2]; m2 = Math.max(m2, dx * dx + dy * dy + dz * dz); }
      r = Math.sqrt(m2) || 1;
    }

    // a small part of a scene (a ball at a corner, say) needs no net: drop the nets of surfaces under 0.6 r across
    for (i = B.nets.length - 1; i >= 0; i--) {
      if (B.nets[i].keep) continue;
      var n0 = B.nets[i].at, n1 = i + 1 < B.nets.length ? B.nets[i + 1].at : B.net.length, nlo = [Infinity, Infinity, Infinity], nhi = [-Infinity, -Infinity, -Infinity];
      for (var ni = n0; ni < n1; ni++) for (var nk = 0; nk < 3; nk++) { var nx = V[3 * B.net[ni] + nk]; if (nx < nlo[nk]) nlo[nk] = nx; if (nx > nhi[nk]) nhi[nk] = nx; }
      if (Math.max(nhi[0] - nlo[0], nhi[1] - nlo[1], nhi[2] - nlo[2]) < 0.6 * r) B.net.splice(n0, n1 - n0);
    }

    // guides
    var low = Infinity;                                      // the lowest thing drawn: the floor ring goes just under it
    for (i = 0; i < n; i++) low = Math.min(low, V[3 * i + 1]);
    var g = scene.guides || {}, sphere = null;
    var wantSphere = g.sphere != null ? g.sphere : (A ? A.sphere !== false : false);
    if (wantSphere) {
      var sr = typeof wantSphere === 'number' ? wantSphere : A ? 1 : r, sc = A ? [0, 0, 0] : c;
      sphere = { c: sc, r: sr };
      var gs = B.style('faint', 0.8, 0.9, true);
      B.polyline(circle(sc, [0, 1, 0], sr, 96), gs, false);
      B.polyline(circle(sc, [0, 0, 1], sr, 96), gs, false);
      if (sr > r) r = sr;
    }
    if (g.floor !== false) {
      // everything within 1.15 r of the centre stays inside the frame at zoom 1 from every side, so the ring is made
      // as wide as that allows at its height, and is left out if nothing worth drawing would fit
      if (sphere) low = Math.min(low, sphere.c[1] - sphere.r);
      if (scene.slider || !isFinite(low)) low = c[1] - r;    // a scene that changes shape keeps one floor
      var fy = Math.max(low, c[1] - r) - 0.05 * r, fr = Math.min(r, Math.sqrt(Math.max(0, 1.3225 * r * r - (c[1] - fy) * (c[1] - fy))));
      if (fr > 0.4 * r) {
        var fl = B.style('faint', 1, 0.9, true), ft = B.style('faint', 1.6, 1, true);
        B.polyline(circle([c[0], fy, c[2]], [0, 1, 0], fr, 96), fl, false);
        for (i = 0; i < 12; i++) {                    // ticks every 30 degrees; the one toward +z (front) is long
          var a = TAU * i / 12, sx = Math.sin(a), sz = Math.cos(a), r0 = i ? 0.9 : 0.72;
          B.polyline([[c[0] + fr * r0 * sx, fy, c[2] + fr * r0 * sz], [c[0] + fr * sx, fy, c[2] + fr * sz]], i ? fl : ft, false);
        }
      }
    }
    return {
      V: new Float64Array(V), segs: new Uint32Array(B.segs), styles: B.styles, faces: B.faces, faceStyles: B.faceStyles,
      pts: B.pts, net: new Uint32Array(B.net), center: c, radius: r, sphere: sphere, axes: g.axes !== false
    };
  }

  function checkScene(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error('A scene must be a JSON object.');
    if (s.version != null && s.version !== 1 && global.console) console.warn('Walleye: scene version ' + s.version + ' is not 1; drawing what it can.');
    if (!(s.points || s.lines || s.mesh || s.surface || s.pair || s.atlas)) {
      if (s.seed) return 'seed';
      throw new Error('This scene has nothing to draw: it needs points, lines, mesh, surface, pair or atlas.');
    }
    return 'ok';
  }

  function describeView(v, pair) {
    var z = Math.abs(v.zoom - 1) > 0.01 ? ', zoom ' + v.zoom.toFixed(1) + '×' : '';
    if (pair) return 'Image pair' + z;
    var y = wrap180(v.yaw), a = Math.abs(y), side = y > 0 ? 'right' : 'left', p = Math.round(v.pitch);
    if (p >= 80) return 'Top view' + z;
    if (p <= -80) return 'View from below' + z;
    var name = a <= 22.5 ? 'Front' : a < 67.5 ? 'Front-' + side : a <= 112.5 ? (side === 'right' ? 'Right' : 'Left') + ' side' : a < 157.5 ? 'Back-' + side : 'Back';
    var turn = Math.round(a) ? ' (' + Math.round(a) + '° ' + side + ')' : '';
    var tilt = p === 0 ? ', level' : ', tilted ' + Math.abs(p) + '° ' + (p > 0 ? 'down' : 'up');
    return name + turn + tilt + z;
  }

  var COACH = {
    start: 'Drag to turn it. Pinch, or hold Ctrl and scroll, to zoom. Home or 0 brings it back.',
    startPair: 'Drag to move the picture. Pinch, or hold Ctrl and scroll, to zoom. Home or 0 brings it back.',
    mono: 'One picture. Choose Parallel, Cross-eyed, Red-cyan or Wiggle to see depth.',
    parallel: 'Parallel: look through the screen as if at something far away until the two dots above meet. The middle picture has the depth.',
    cross: 'Cross-eyed: cross your eyes slightly until the two dots above become three. Hold the middle one.',
    anaglyph: 'Red-cyan: wear red-cyan glasses, red over the left eye.',
    wiggle: 'Wiggle: the view rocks between the two eyes; the depth shows in the motion.',
    wiggleStill: 'Wiggle is still because your system asks for less motion. Press the eye button, W, or tap the view to switch eyes.'
  };
  var KEYS = [
    ['Drag, or arrow keys', 'turn (Shift + arrow: bigger steps)'], ['Shift + drag, or Alt + arrow', 'move the picture'], ['+ and -, pinch, Ctrl + scroll', 'zoom (towards the pointer)'],
    ['0', 'home: the starting view'], ['1, 2, 3', 'front, top, side'], ['M', 'next viewing mode'],
    ['S', 'swap parallel and cross-eyed'], ['Space', 'spin on or off'], ['G', 'guides on or off'],
    ['F', 'full screen on or off'], ['W', 'other eye (wiggle without motion)'], ['?', 'this list'], ['Esc', 'close this list, stop spinning']
  ];

  /* ---------- 7. the viewer ---------- */

  var viewers = [], uid = 0;

  function Viewer(host, sceneOrUrl, options) {
    var self = this;
    this.opts = assign({ mode: null, controls: true, caption: true, coach: true, height: null, keys: 'stage',
      modes: MODES.slice(), views: true, setupHref: '/walleye/setup/', settings: null, view: null,
      onload: null, onchange: null, onerror: null }, options || {});
    this.opts.modes = asList(this.opts.modes).filter(function (m) { return MODES.indexOf(m) >= 0; });
    if (!this.opts.modes.length) this.opts.modes = MODES.slice();
    this.id = ++uid;
    this._off = []; this._made = [];
    var root = host;
    if (host.classList.contains('wy-stage')) {               // mounted on a bare stage: wrap it
      root = make('div'); host.parentNode.insertBefore(root, host); root.appendChild(host); this._wrapped = host;
    }
    this.root = root;
    root.classList.add('wy-viewer');
    root.walleyeViewer = this;

    var stage = null;
    for (var ch = root.firstElementChild; ch; ch = ch.nextElementSibling) if (ch.classList.contains('wy-stage')) { stage = ch; break; }
    if (!stage) { stage = this.mk('div', 'wy-stage'); root.insertBefore(stage, root.firstChild); }
    this.stage = stage;
    this._stageAttrs = ['tabindex', 'role', 'aria-roledescription', 'aria-label', 'aria-describedby', 'style'].map(function (a) { return [a, stage.getAttribute(a)]; });
    if (this.opts.height != null) { stage.style.aspectRatio = 'auto'; stage.style.height = typeof this.opts.height === 'number' ? this.opts.height + 'px' : String(this.opts.height); }
    stage.setAttribute('tabindex', '0');
    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-roledescription', 'stereo viewer');
    this.canvas = this.mk('canvas', 'wy-canvas', { role: 'img', 'aria-label': 'Loading the scene' });
    stage.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.eyeBtn = this.mk('button', 'wy-btn wy-eye-btn', { type: 'button', hidden: '' });
    stage.appendChild(this.eyeBtn);

    var after = stage;
    function put(node) { root.insertBefore(node, after.nextSibling); after = node; }
    if (this.opts.controls) { this.buildToolbar(); put(this.toolbar); this.buildFit(); stage.appendChild(this.fitPanel); this.buildKeys(); put(this.keysPanel); }
    if (this.opts.coach) { this.coach = this.mk('p', 'wy-coach'); put(this.coach); }
    this.status = this.mk('p', 'wy-status', { id: 'wy-status-' + this.id, 'aria-hidden': 'true' }); put(this.status);
    stage.setAttribute('aria-describedby', this.status.id);
    if (this.opts.caption) {
      this.captionEl = this.mk('p', 'wy-caption', { hidden: '' }); put(this.captionEl);
      this.creditEl = this.mk('p', 'wy-credit', { hidden: '' }); put(this.creditEl);
    }
    this.live = this.mk('p', 'wy-sr', { 'aria-live': 'polite' }); put(this.live);

    var s = this.S();
    this.mode = this.opts.modes.indexOf(this.opts.mode) >= 0 ? this.opts.mode : this.opts.modes.indexOf(s.mode) >= 0 ? s.mode : this.opts.modes[0];
    this.view = assign({}, START); this.start = assign({}, START);
    this.pan = [0, 0]; this.eye = -1; this.guides = true; this.spinning = false;
    this.state = 'loading'; this.touched = false; this.onscreen = true; this.ptrs = {};
    this._lastLive = 0;

    this.bindEvents();
    this.resize();
    this.markControls();
    this.setCoach();
    viewers.push(this);
    this.ready = this.load(sceneOrUrl);
  }

  var P = Viewer.prototype;

  P.mk = function (tag, cls, attrs, text) { var e = make(tag, cls, attrs, text); this._made.push(e); return e; };
  P.on = function (target, type, fn, opt) { target.addEventListener(type, fn, opt || false); this._off.push(function () { target.removeEventListener(type, fn, opt || false); }); };
  P.S = function () { return this.opts.settings || settings; };

  /* ----- controls ----- */

  P.buildToolbar = function () {
    var self = this, bar = this.mk('div', 'wy-toolbar');
    function group(label) { var g = make('div', 'wy-group', { role: 'group', 'aria-label': label }); bar.appendChild(g); return g; }
    function btn(g, text, title, fn, attrs) {
      var b = make('button', 'wy-btn', assign({ type: 'button', title: title }, attrs || {}), text);
      b.addEventListener('click', function (e) { fn(e, b); });
      g.appendChild(b); return b;
    }
    this.modeBtns = {};
    var gm = group('Viewing mode');
    this.opts.modes.forEach(function (m) {
      self.modeBtns[m] = btn(gm, MODE_LABEL[m], MODE_TITLE[m], function () { self.setMode(m); }, { 'data-mode': m, 'aria-pressed': 'false' });
    });
    var gv = group('View');
    this.homeBtn = btn(gv, 'Home', 'Back to the starting view (0)', function () { self.home(); }, { 'data-action': 'home' });
    this.viewBtns = [];
    if (this.opts.views) {
      ['front', 'top', 'side'].forEach(function (name, i) {
        self.viewBtns.push(btn(gv, name[0].toUpperCase() + name.slice(1), name[0].toUpperCase() + name.slice(1) + ' view (' + (i + 1) + ')',
          function () { self.namedView(name); }, { 'data-action': 'view-' + name }));
      });
    }
    this.extraViews = group('Views of this scene');
    this.extraViews.hidden = true;
    var gz = group('Zoom');
    btn(gz, '−', 'Zoom out (-)', function () { self.zoomBy(1 / 1.25); }, { 'aria-label': 'Zoom out', 'data-action': 'zoom-out' });
    btn(gz, '+', 'Zoom in (+)', function () { self.zoomBy(1.25); }, { 'aria-label': 'Zoom in', 'data-action': 'zoom-in' });
    var go = group('More');
    this.spinBtn = btn(go, 'Spin', 'Turn slowly (Space)', function () { self.setSpin(!self.spinning); }, { 'aria-pressed': 'false', 'data-action': 'spin' });
    this.guidesBtn = btn(go, 'Guides', 'Axes, floor ring and sphere (G)', function () { self.setGuides(!self.guides); }, { 'aria-pressed': 'true', 'data-action': 'guides' });
    this.fitBtn = btn(go, 'Fit', 'Fit the stereo views to your eyes and screen', function () { self.toggleFit(); }, { 'aria-expanded': 'false', 'aria-controls': 'wy-fit-' + this.id, 'data-action': 'fit' });
    var fsOk = this.root.requestFullscreen || this.root.webkitRequestFullscreen;
    if (fsOk) this.fsBtn = btn(go, 'Full screen', 'Fill the screen with the viewer (F)', function () { self.toggleFull(); }, { 'aria-pressed': 'false', 'data-action': 'full' });
    this.keysBtn = btn(go, 'Keys', 'Keyboard and touch (?)', function () { self.toggleKeys(); }, { 'aria-expanded': 'false', 'aria-controls': 'wy-keys-' + this.id, 'data-action': 'keys' });
    this.toolbar = bar;
  };

  var FIT = [
    ['baseline', 'Depth', 0, 3, 0.05, function (v) { return (+v).toFixed(2); }, 'how strongly the two views differ'],
    ['eyeMm', 'Eye distance', 45, 80, 1, function (v) { return v + ' mm'; }, 'between your pupils; parallel viewing never asks your eyes to diverge'],
    ['separationMm', 'Parallel gap', 30, 80, 1, function (v) { return v + ' mm'; }, 'the largest distance between the centres of the two views'],
    ['crossMaxMm', 'Cross-eyed width', 0, 300, 5, function (v) { return +v ? v + ' mm' : 'widest'; }, 'the largest width of each view; 0 lets it fill half the stage']
  ];
  function practiceScene() {                      // a gridded wall behind a staircase of seven bars: the right-hand bars are nearest, and brighter
    var wall = { vertices: [], faces: [], color: 'surface', grid: true }, nx = 14, ny = 8, i, j, meshes = [wall];
    for (j = 0; j <= ny; j++) for (i = 0; i <= nx; i++) wall.vertices.push([-1.4 + 2.8 * i / nx, -0.9 + 1.8 * j / ny, -0.6]);
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var a = j * (nx + 1) + i; wall.faces.push([a, a + 1, a + nx + 2, a + nx + 1]); }
    var cols = ['#1b3a75', '#2d6fb0', '#5fa8c4', '#8fbf9a', '#e8b84a', '#e0782a', '#c4411f'];
    for (i = 0; i < 7; i++) {
      var x = -1.0 + i * 0.33, z = -0.45 + i * 0.27, w = 0.13, h = 0.75, v = [];
      [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].forEach(function (q) { v.push([x + w * q[0], -0.05 + h * q[1] / 2, z + w * q[2]]); });
      meshes.push({ vertices: v, faces: [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]], color: cols[i], wire: true });
    }
    return { version: 1, id: 'fit-check', title: 'Check: a staircase of bars in front of a wall', view: { yaw: 12, pitch: 8, zoom: 1.6 }, guides: { axes: false, floor: false, sphere: false }, mesh: meshes };
  }
  P.setCheck = function (on) {
    if (on === !!this._chk || this.state !== 'ready') return;
    if (on) {
      this._chk = { scene: this.scene, geo: this.geo, view: assign({}, this.view), pan: this.pan.slice() };
      var sc = practiceScene(), z0 = this.view.zoom;
      this.stopAnim(); this.scene = sc; this.geo = buildScene(sc); this.view = assign({}, START, sc.view); this.view.zoom = z0 * sc.view.zoom; this.pan = this.pan.slice();   // your picture size and position carry over
    } else {
      var c = this._chk, zc = this.view.zoom / practiceScene().view.zoom; this._chk = null; this.scene = c.scene; this.geo = c.geo; this.view = c.view; this.view.zoom = zc; /* the size and position you set stay */
    }
    this._css = null; if (this.chkBtn) this.chkBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (this.chkNote) this.chkNote.hidden = !on;
    this.changed('check');
  };
  P.buildFit = function () {
    var self = this, id = 'wy-fit-' + this.id;
    var panel = this.mk('div', 'wy-fit', { id: id, hidden: '', role: 'region', 'aria-labelledby': id + '-title' });
    var title = make('p', 'wy-keys-title', { id: id + '-title', tabindex: '-1' }, 'Fit the stereo views to your eyes');
    var x = make('button', 'wy-btn wy-fit-x', { type: 'button', 'aria-label': 'Close the fit panel' }, 'Close');   // stays at the top however short the viewer is
    x.addEventListener('click', function () { self.toggleFit(false); });
    panel.appendChild(x); panel.appendChild(title);
    this.fitRows = {};
    FIT.forEach(function (f) {
      var row = make('div', 'wy-fit-row'), lab = make('label', null, { 'for': id + '-' + f[0] }, f[1]);
      var inp = make('input', null, { type: 'range', id: id + '-' + f[0], min: f[2], max: f[3], step: f[4], 'aria-describedby': id + '-' + f[0] + '-d' });
      var out = make('output', null, { 'for': id + '-' + f[0] });
      var d = make('span', 'wy-fit-note', { id: id + '-' + f[0] + '-d' }, f[6]);
      inp.addEventListener('input', function () { var o = {}; o[f[0]] = +inp.value; self.fitSet(o); });
      row.appendChild(lab); row.appendChild(out); row.appendChild(inp); row.appendChild(d); row.title = f[6]; panel.appendChild(row);
      self.fitRows[f[0]] = [inp, out, f[5]];
    });
    var zr = make('div', 'wy-fit-row'), zl = make('label', null, { 'for': id + '-zoom' }, 'Picture size');
    var zi = make('input', null, { type: 'range', id: id + '-zoom', min: -1, max: 3.6, step: 0.02 }), zo = make('output', null, { 'for': id + '-zoom' });
    zi.addEventListener('input', function () { self.setZoom(Math.pow(2, +zi.value), 'fit'); zo.textContent = self.view.zoom.toFixed(2) + '×'; });
    zr.appendChild(zl); zr.appendChild(zo); zr.appendChild(zi); zr.title = 'zoom; Shift + drag moves the picture, the wheel zooms toward the pointer';
    zr.appendChild(make('span', 'wy-fit-note', null, 'zoom; Shift + drag moves the picture, the wheel zooms toward the pointer'));
    panel.appendChild(zr); this.fitZoom = [zi, zo];
    var fr = make('label', 'wy-fit-frames'), fc = make('input', null, { type: 'checkbox', checked: '' });
    fc.addEventListener('change', function () { self.frames = fc.checked; self.draw(); });
    fr.appendChild(fc); fr.appendChild(doc.createTextNode(' Frames and dots')); fr.title = 'the frames and dots around the two views help the eyes fuse';
    panel.appendChild(fr);
    ['wheel', 'pointerdown'].forEach(function (t) { panel.addEventListener(t, function (e) { e.stopPropagation(); }); });
    var cb = make('button', 'wy-btn', { type: 'button', 'aria-pressed': 'false' }, 'Check: staircase of bars');
    cb.addEventListener('click', function () { self.setCheck(!self._chk); });
    var cn = make('p', 'wy-fit-note2', { hidden: '' }, 'The seven bars should climb toward you from left to right, the red one nearest, all in front of the wall. If the right end sinks away instead, you are fusing the other way: choose the other mode (S). In One picture there is no depth to check.');
    this.chkBtn = cb; this.chkNote = cn; panel.appendChild(cb); panel.appendChild(cn);
    var acts = make('p', 'wy-fit-acts');
    var reset = make('button', 'wy-btn', { type: 'button' }, 'Reset to the defaults');
    reset.addEventListener('click', function () { self.fitSet({ baseline: DEFAULTS.baseline, eyeMm: DEFAULTS.eyeMm, separationMm: DEFAULTS.separationMm, crossMaxMm: DEFAULTS.crossMaxMm }); });
    var close = make('button', 'wy-btn', { type: 'button' }, 'Close');
    close.addEventListener('click', function () { self.toggleFit(false); });
    acts.appendChild(reset); acts.appendChild(close);
    if (this.opts.setupHref) { acts.appendChild(doc.createTextNode(' ')); acts.appendChild(make('a', null, { href: this.opts.setupHref }, 'Calibrate the screen size')); }
    panel.appendChild(acts);
    this.fitPanel = panel; this.fitTitle = title; this.syncFit();
  };
  // the panel sits beside the two views when the margin is wide enough; otherwise it gets a strip of its own and the
  // pictures are laid out in what is left, so that it never covers them
  P.placeFit = function () {
    var f = this.fitPanel; if (!f) return;
    var want = 0, wide = '';
    if (!f.hidden) {
      this.fitReserve = 0;
      var L = this.layout(), margin = L.stereo ? L.panes[0].x : 0;
      if (margin >= 150) wide = Math.floor(margin - 14) + 'px';
      else { want = Math.round(Math.min(272, 0.42 * this.W)) + 12; wide = (want - 12) + 'px'; }
    }
    f.style.width = wide;
    if (want !== (this.fitReserve || 0) || want) { this.fitReserve = want; if (this._fitDrawn !== want) { this._fitDrawn = want; this.draw(); } }
    else this._fitDrawn = 0;
  };
  P.syncFit = function () {
    if (!this.fitRows) return;
    var s = this.S(), r = this.fitRows;
    FIT.forEach(function (f) { var x = r[f[0]]; x[0].value = s[f[0]]; x[1].textContent = x[2](s[f[0]]); });
    if (this.fitZoom && this.view) { this.fitZoom[0].value = Math.log(this.view.zoom) / Math.LN2; this.fitZoom[1].textContent = this.view.zoom.toFixed(2) + '×'; }
  };
  P.fitSet = function (patch) {
    if (this.opts.settings) { cleanSettings(patch, this.opts.settings); this.refresh(); }
    else saveSettings(patch);
    this.syncFit();
  };
  P.toggleFit = function (open) {
    if (!this.fitPanel) return;
    var isOpen = !this.fitPanel.hidden;
    open = open == null ? !isOpen : !!open;
    if (open === isOpen) return;
    this.fitPanel.hidden = !open;
    if (!open && this._chk) this.setCheck(false);
    if (!open) { this.fitReserve = 0; this._fitDrawn = 0; this.draw(); }
    if (this.fitBtn) this.fitBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { this.syncFit(); this.placeFit(); this.fitTitle.focus({ preventScroll: true }); }
    else if (this.fitBtn) this.fitBtn.focus({ preventScroll: true });
  };
  P.isFull = function () { return (doc.fullscreenElement || doc.webkitFullscreenElement) === this.root; };
  P.toggleFull = function () {
    var r = this.root;
    if (this.isFull()) { (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc); return; }
    var go = r.requestFullscreen || r.webkitRequestFullscreen;
    if (go) { var q = go.call(r); if (q && q.catch) q.catch(function () {}); }
  };

  P.buildKeys = function () {
    var self = this, panel = this.mk('div', 'wy-keys', { id: 'wy-keys-' + this.id, hidden: '', role: 'region', 'aria-labelledby': 'wy-keys-title-' + this.id });
    var title = make('p', 'wy-keys-title', { id: 'wy-keys-title-' + this.id, tabindex: '-1' }, 'Keys');
    var dl = make('dl');
    KEYS.forEach(function (k) { dl.appendChild(make('dt', null, null, k[0])); dl.appendChild(make('dd', null, null, k[1])); });
    var close = make('button', 'wy-btn', { type: 'button' }, 'Close');
    close.addEventListener('click', function () { self.toggleKeys(false); });
    panel.appendChild(title); panel.appendChild(dl); panel.appendChild(close);
    this.keysPanel = panel; this.keysTitle = title;
  };

  P.toggleKeys = function (open) {
    if (!this.keysPanel) return;
    var isOpen = !this.keysPanel.hidden;
    open = open == null ? !isOpen : !!open;
    if (open === isOpen) return;
    if (open) {
      this._keysReturn = doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : this.keysBtn;
      this.keysPanel.hidden = false;
      this.keysTitle.focus({ preventScroll: true });
      this.keysPanel.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    } else {
      this.keysPanel.hidden = true;
      var back = this._keysReturn && doc.contains(this._keysReturn) ? this._keysReturn : this.keysBtn;
      if (back) back.focus({ preventScroll: true });
    }
    if (this.keysBtn) this.keysBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  P.markControls = function () {
    var pair = !!this.pair;
    if (this.modeBtns) for (var m in this.modeBtns) this.modeBtns[m].setAttribute('aria-pressed', m === this.mode ? 'true' : 'false');
    if (this.spinBtn) { this.spinBtn.setAttribute('aria-pressed', this.spinning ? 'true' : 'false'); this.spinBtn.disabled = pair; }
    if (this.guidesBtn) { this.guidesBtn.setAttribute('aria-pressed', this.guides ? 'true' : 'false'); this.guidesBtn.disabled = pair; }
    (this.viewBtns || []).forEach(function (b) { b.disabled = pair; });
    var manual = this.mode === 'wiggle' && reducedMotion();
    this.eyeBtn.hidden = !manual || this.state !== 'ready';
    this.eyeBtn.textContent = this.eye < 0 ? 'Left eye' : 'Right eye';
    this.eyeBtn.setAttribute('aria-label', 'Showing the ' + (this.eye < 0 ? 'left' : 'right') + ' eye view; switch eyes');
    if (this.fsBtn) { var fu = this.isFull(); this.fsBtn.setAttribute('aria-pressed', fu ? 'true' : 'false'); this.fsBtn.textContent = fu ? 'Leave full screen' : 'Full screen'; }
    this.root.setAttribute('data-mode', this.mode);
  };

  P.setCoach = function (text) {
    if (!this.coach) return;
    var c = this.coach;
    while (c.firstChild) c.removeChild(c.firstChild);
    if (text == null) {
      var manual = this.mode === 'wiggle' && reducedMotion();
      var tip = manual ? COACH.wiggleStill : COACH[this.mode];
      text = this.touched ? (this.mode === 'mono' ? '' : tip) : (this.pair ? COACH.startPair : COACH.start) + ' ' + tip;
      if ((this.mode === 'parallel' || this.mode === 'cross') && this.opts.setupHref) {
        c.appendChild(doc.createTextNode(text + ' '));
        c.appendChild(make('a', null, { href: this.opts.setupHref }, 'Set up your eyes'));
        c.appendChild(doc.createTextNode('.'));
        return;
      }
    }
    c.textContent = text;
  };

  P.hint = function (text) {
    var self = this;
    if (!this.coach) return;
    this.setCoach(text);
    clearTimeout(this._hintT);
    this._hintT = setTimeout(function () { self.setCoach(); }, 2600);
  };

  /* ----- events ----- */

  P.bindEvents = function () {
    var self = this, st = this.stage, cv = this.canvas;
    this.on(cv, 'pointerdown', function (e) { self.onDown(e); });
    this.on(cv, 'pointermove', function (e) { self.onMove(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { self.on(cv, t, function (e) { self.onUp(e); }); });
    this.on(st, 'wheel', function (e) { self.onWheel(e); }, { passive: false });
    this.on(this.eyeBtn, 'click', function () { self.flipEye(); });
    this.on(this.root, 'keydown', function (e) { self.onKey(e); });
    if (this.opts.keys === 'page') {
      this.on(doc, 'keydown', function (e) {
        var a = doc.activeElement;
        if (a && a !== doc.body && a !== doc.documentElement) return;   // only when nothing else has focus
        if (/^(Arrow|PageUp|PageDown| )/.test(e.key) && doc.documentElement.scrollHeight > global.innerHeight + 4) return;
        self.onKey(e);
      });
    }
    if (global.ResizeObserver) {
      this._ro = new ResizeObserver(function () { if (self.resize()) self.draw(); });
      this._ro.observe(st);
    } else this.on(global, 'resize', function () { if (self.resize()) self.draw(); });
    if (global.IntersectionObserver) {
      this._io = new IntersectionObserver(function (es) { self.onscreen = es[es.length - 1].isIntersecting; self.updateTimers(); });
      this._io.observe(st);
    }
    this.on(doc, 'visibilitychange', function () { self.updateTimers(); });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (t) { self.on(doc, t, function () { self.markControls(); if (self.resize()) self.draw(); }); });
    this._off.push(onMedia(media('(prefers-reduced-motion: reduce)'), function () { self.updateTimers(); self.markControls(); self.setCoach(); self.draw(); }));
  };

  P.onDown = function (e) {
    if (this.state !== 'ready' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (doc.activeElement !== this.stage) this.stage.focus({ preventScroll: true });
    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    this.ptrs[e.pointerId] = [e.clientX, e.clientY];
    this.stopAnim();
    if (this.spinning) this.setSpin(false);
    var ids = Object.keys(this.ptrs);
    if (ids.length === 1) this.drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false, pan: !!e.shiftKey };
    else if (ids.length === 2) {
      var a = this.ptrs[ids[0]], b = this.ptrs[ids[1]];
      this.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, zoom: this.view.zoom }; this.drag = null;
    }
    e.preventDefault();
  };

  P.onMove = function (e) {
    if (!this.ptrs[e.pointerId]) return;
    this.ptrs[e.pointerId] = [e.clientX, e.clientY];
    var ids = Object.keys(this.ptrs);
    if (ids.length >= 2 && this.pinch) {
      var a = this.ptrs[ids[0]], b = this.ptrs[ids[1]];
      this.setZoom(this.pinch.zoom * Math.hypot(a[0] - b[0], a[1] - b[1]) / this.pinch.d, 'pinch');
      return;
    }
    var d = this.drag; if (!d) return;
    var dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 4) { d.moved = true; this.touch(); }
    if (!d.moved) return;
    var S = this.lastS || 300;
    if (this.pair) { this.pan[0] += dx / S; this.pan[1] += dy / S; this.changed('drag'); return; }
    if (d.pan) { this.panBy(dx / S, dy / S); return; }
    var k = clamp(220 / S, 0.25, 1.2);
    this.view.yaw = wrap180(this.view.yaw - dx * k);
    this.view.pitch = clamp(this.view.pitch + dy * k, -PITCH_MAX, PITCH_MAX);
    this.changed('drag');
  };

  P.onUp = function (e) {
    if (!this.ptrs[e.pointerId]) return;
    delete this.ptrs[e.pointerId];
    var ids = Object.keys(this.ptrs), d = this.drag;
    if (e.type === 'pointerup' && d && !d.moved && ids.length === 0 && this.mode === 'wiggle' && reducedMotion()) this.flipEye();
    if (ids.length === 1) { var p = this.ptrs[ids[0]]; this.drag = { x: p[0], y: p[1], x0: p[0], y0: p[1], moved: true }; this.pinch = null; }
    else if (!ids.length) { this.drag = null; this.pinch = null; }
  };

  P.onWheel = function (e) {
    if (this.state !== 'ready') return;
    if (!e.ctrlKey && doc.activeElement !== this.stage) { this.hint('To zoom with the wheel, click the view first or hold Ctrl.'); return; }
    e.preventDefault();
    var dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    var z0 = this.view.zoom;
    this.setZoom(z0 * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)), 'wheel');
    var k = this.view.zoom / z0;
    if (k !== 1 && isFinite(k)) {                                                 // keep the point under the pointer still
      var L = this.layout(), r = this.stage.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top, pn = L.panes[0];
      L.panes.forEach(function (p) { if (ox >= p.x && ox <= p.x + p.w) pn = p; });
      var px = (ox - pn.x - pn.w / 2) / L.S - this.pan[0], py = (oy - pn.y - pn.h / 2) / L.S - this.pan[1];
      this.pan[0] = clamp(this.pan[0] + px * (1 - k), -PAN_MAX, PAN_MAX); this.pan[1] = clamp(this.pan[1] + py * (1 - k), -PAN_MAX, PAN_MAX);
      this.requestDraw();
    }
  };

  P.panBy = function (dx, dy) {
    this.pan[0] = clamp(this.pan[0] + dx, -PAN_MAX, PAN_MAX); this.pan[1] = clamp(this.pan[1] + dy, -PAN_MAX, PAN_MAX);
    this.changed('pan');
  };
  P.onKey = function (e) {
    if (e.altKey && !e.metaKey && !e.ctrlKey && /^Arrow/.test(e.key) && this.state === 'ready' && e.target && /^(DIV|CANVAS)$/.test(e.target.tagName)) {
      var q = e.shiftKey ? 0.25 : 0.08;
      this.stopAnim(); this.panBy(e.key === 'ArrowLeft' ? -q : e.key === 'ArrowRight' ? q : 0, e.key === 'ArrowUp' ? -q : e.key === 'ArrowDown' ? q : 0);
      e.preventDefault(); return;
    }
    if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var onControl = tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY';
    var k = e.key, step = e.shiftKey ? 15 : 5, done = true, pair = !!this.pair;
    if (this.state !== 'ready' && k !== '?' && k !== 'Escape') return;
    switch (k) {
      case 'ArrowLeft': this.nudge(step, 0); break;
      case 'ArrowRight': this.nudge(-step, 0); break;
      case 'ArrowUp': this.nudge(0, -step); break;
      case 'ArrowDown': this.nudge(0, step); break;
      case '+': case '=': this.zoomBy(1.15); break;
      case '-': case '_': this.zoomBy(1 / 1.15); break;
      case '0': this.home(); break;
      case 'Home': if (t === this.stage) this.home(); else done = false; break;
      case '1': case '2': case '3': if (pair) done = false; else this.namedView(['front', 'top', 'side'][+k - 1]); break;
      case '4': case '5': case '6': case '7': case '8': case '9':
        var sv = this.sceneViews && this.sceneViews[+k - 4];
        if (sv) this.animateTo(sv, 'view'); else done = false; break;
      case 's': case 'S': case 'x': case 'X': this.setMode(this.mode === 'parallel' ? 'cross' : 'parallel'); break;
      case 'm': case 'M': this.cycleMode(e.shiftKey ? -1 : 1); break;
      case ' ': if (onControl || pair) done = false; else this.setSpin(!this.spinning); break;
      case 'g': case 'G': if (pair) done = false; else this.setGuides(!this.guides); break;
      case 'f': case 'F': if (this.fsBtn) this.toggleFull(); else done = false; break;
      case 'w': case 'W': if (this.mode === 'wiggle' && reducedMotion()) this.flipEye(); else done = false; break;
      case '?': this.toggleKeys(); break;
      case 'Escape':
        if (this.keysPanel && !this.keysPanel.hidden) this.toggleKeys(false);
        else if (this.fitPanel && !this.fitPanel.hidden) this.toggleFit(false);
        else if (this.spinning) this.setSpin(false);
        else done = false;
        break;
      default: done = false;
    }
    if (done) e.preventDefault();
  };

  /* ----- state changes ----- */

  P.touch = function () { if (!this.touched) { this.touched = true; this.setCoach(); } };

  P.changed = function (reason, quiet) {
    this.requestDraw();
    if (this.fitPanel && !this.fitPanel.hidden) { if (reason !== 'fit') this.syncFit(); this.placeFit(); }
    if (!quiet) this.announce();
    var detail = { viewer: this, mode: this.mode, view: this.getView(), reason: reason };
    emit(this.root, 'walleye:change', detail);
    if (typeof this.opts.onchange === 'function') this.opts.onchange(detail);
  };

  P.nudge = function (dyaw, dpitch) {
    this.stopAnim(); this.touch();
    if (this.pair) { this.pan[0] += dyaw / 100; this.pan[1] += dpitch / 100; }
    else { this.view.yaw = wrap180(this.view.yaw + dyaw); this.view.pitch = clamp(this.view.pitch + dpitch, -PITCH_MAX, PITCH_MAX); }
    this.changed('key');
  };

  P.setZoom = function (z, reason) {
    z = clamp(num(z, 1), ZOOM_MIN, ZOOM_MAX);
    if (Math.abs(z - this.view.zoom) < 1e-6) return;
    this.stopAnim(); this.view.zoom = z; this.changed(reason || 'zoom');
  };
  P.zoomBy = function (f) { this.setZoom(this.view.zoom * f, 'zoom'); };

  P.setMode = function (m) {
    if (this.opts.modes.indexOf(m) < 0 || m === this.mode) return;
    this.mode = m; this.eye = -1;
    this.markControls(); this.setCoach(); this.updateTimers();
    this.draw();
    this.changed('mode');
  };
  P.cycleMode = function (dir) {
    var ms = this.opts.modes, i = ms.indexOf(this.mode);
    this.setMode(ms[(i + (dir || 1) + ms.length) % ms.length]);
  };

  P.setSpin = function (on) {
    on = !!on && !this.pair && this.state === 'ready';
    if (on === this.spinning) return;
    this.spinning = on;
    if (on) this.stopAnim();
    this.markControls(); this.updateTimers();
    this.live.textContent = on ? 'Spinning.' : 'Stopped: ' + describeView(this.view, false) + '.';
    this.changed('spin', true);
  };

  P.setGuides = function (on) { this.guides = !!on; this.markControls(); this.changed('guides', true); };

  P.flipEye = function () { this.eye = -this.eye; this.markControls(); this.draw(); };

  P.getView = function () { return { yaw: wrap180(this.view.yaw), pitch: this.view.pitch, zoom: this.view.zoom }; };
  P.getMode = function () { return this.mode; };

  P.setView = function (v) {
    v = v || {};
    this.stopAnim();
    if (isNum(+v.yaw)) this.view.yaw = wrap180(+v.yaw);
    if (isNum(+v.pitch)) this.view.pitch = clamp(+v.pitch, -PITCH_MAX, PITCH_MAX);
    if (isNum(+v.zoom)) this.view.zoom = clamp(+v.zoom, ZOOM_MIN, ZOOM_MAX);
    if (v.pan && this.pair) this.pan = [num(v.pan[0], 0), num(v.pan[1], 0)];
    this.changed('view');
  };

  P.namedView = function (name) {
    var n = NAMED[name]; if (!n || this.pair) return;
    this.touch();
    this.animateTo({ yaw: n.yaw, pitch: n.pitch, zoom: this.view.zoom }, 'view');
  };

  P.home = function () {
    if (this.spinning) this.setSpin(false);
    this.animateTo(assign({ pan: [0, 0] }, this.start), 'home');
  };

  P.stopAnim = function () { if (this._anim) { unraf(this._anim); this._anim = 0; } };

  // ease from the current view to target with requestAnimationFrame; instant under reduced motion
  P.animateTo = function (target, reason) {
    var self = this, from = { yaw: this.view.yaw, pitch: this.view.pitch, zoom: this.view.zoom, pan: this.pan.slice() };
    var to = {
      yaw: from.yaw + wrap180(num(target.yaw, from.yaw) - from.yaw), pitch: clamp(num(target.pitch, from.pitch), -PITCH_MAX, PITCH_MAX),
      zoom: clamp(num(target.zoom, from.zoom), ZOOM_MIN, ZOOM_MAX), pan: target.pan || from.pan
    };
    this.stopAnim();
    function set(t) {
      self.view.yaw = from.yaw + (to.yaw - from.yaw) * t;
      self.view.pitch = from.pitch + (to.pitch - from.pitch) * t;
      self.view.zoom = Math.exp(Math.log(from.zoom) + (Math.log(to.zoom) - Math.log(from.zoom)) * t);
      self.pan = [from.pan[0] + (to.pan[0] - from.pan[0]) * t, from.pan[1] + (to.pan[1] - from.pan[1]) * t];
    }
    if (reducedMotion() || this.state !== 'ready') { set(1); this.view.yaw = wrap180(to.yaw); this.changed(reason); return; }
    var t0 = now();
    function step() {
      var t = clamp((now() - t0) / HOME_MS, 0, 1);
      set(ease(t)); self.draw();
      if (t < 1) self._anim = raf(step);
      else { self._anim = 0; self.view.yaw = wrap180(to.yaw); self.changed(reason); }
    }
    this._anim = raf(step);
  };

  P.updateTimers = function () {
    var self = this, active = this.onscreen && !doc.hidden && this.state === 'ready';
    var wig = active && this.mode === 'wiggle' && !reducedMotion();
    if (wig && !this._wig) this._wig = setInterval(function () { self.eye = -self.eye; self.draw(); }, WIGGLE_MS);
    if (!wig && this._wig) { clearInterval(this._wig); this._wig = 0; }
    var spin = active && this.spinning;
    if (spin && !this._spin) {
      var last = now();
      var tick = function () {
        if (!self._spin) return;
        var t = now(), dt = Math.min(0.1, (t - last) / 1000); last = t;
        self.view.yaw = wrap180(self.view.yaw - (reducedMotion() ? 6 : 15) * dt);
        self.draw();
        self._spin = raf(tick);
      };
      this._spin = raf(tick);
    }
    if (!spin && this._spin) { unraf(this._spin); this._spin = 0; }
  };

  P.announce = function () {
    var self = this;
    if (this.spinning || this.state !== 'ready') return;
    if (this._liveT) return;
    var wait = Math.max(0, this._lastLive + 1000 - Date.now());
    this._liveT = setTimeout(function () {
      self._liveT = 0; self._lastLive = Date.now();
      var text = describeView(self.view, !!self.pair) + '.';
      if (self.live.textContent !== text) self.live.textContent = text;
    }, wait);
  };

  P.updateStatus = function () {
    var text;
    if (this.state === 'ready') {
      text = describeView(this.view, !!this.pair) + ' · ' + MODE_LABEL[this.mode];
      if (this.mode === 'wiggle' && reducedMotion()) text += ' (' + (this.eye < 0 ? 'left' : 'right') + ' eye)';
    } else text = this.message || '';
    if (this.status.textContent !== text) this.status.textContent = text;
  };

  /* ----- loading ----- */

  P.load = function (sceneOrUrl) {
    var self = this, token = this._token = (this._token || 0) + 1, p;
    this.state = 'loading'; this.message = 'Loading…'; this.setSpin(false);
    this.requestDraw();
    if (sceneOrUrl == null) sceneOrUrl = { version: 1, seed: true };
    if (typeof sceneOrUrl === 'string') {
      var url;
      try { url = new URL(sceneOrUrl, doc.baseURI).href; } catch (e) { return Promise.resolve(this.fail(e)); }
      p = fetch(url, { credentials: 'same-origin' }).then(function (r) {
        if (!r.ok) throw new Error('Could not load the scene (HTTP ' + r.status + '): ' + sceneOrUrl);
        return r.json().catch(function () { throw new Error('The scene file is not valid JSON: ' + sceneOrUrl); });
      }).then(function (s) { return { scene: s, base: url }; });
    } else p = Promise.resolve({ scene: sceneOrUrl, base: doc.baseURI });
    return p.then(function (res) { return token === self._token ? self.setScene(res.scene, res.base) : false; })
      .catch(function (err) { return token === self._token ? self.fail(err) : false; });
  };

  P.fail = function (err) {
    this.state = 'error'; this.geo = null; this.pair = null;
    this.message = (err && err.message) || String(err);
    if (global.console) console.warn('Walleye: ' + this.message);
    this.canvas.setAttribute('aria-label', this.message);
    this.markControls(); this.updateTimers(); this.draw();
    this.live.textContent = this.message;
    var detail = { viewer: this, error: err };
    emit(this.root, 'walleye:error', detail);
    if (typeof this.opts.onerror === 'function') this.opts.onerror(detail);
    return false;
  };

  P.setScene = function (scene, base) {
    var self = this, kind = checkScene(scene);
    applySlider(scene);
    this.scene = scene; this.geo = null; this.pair = null; this.sceneBase = base;
    this.distance = clamp(num(scene.distance, 3.2), 1.5, 50);
    this.baseline = clamp(num(scene.stereo && scene.stereo.baseline, 1), 0, 4);
    var sv = scene.view || {};
    this.start = {
      yaw: wrap180(num(sv.yaw, START.yaw)), pitch: clamp(num(sv.pitch, START.pitch), -PITCH_MAX, PITCH_MAX),
      zoom: clamp(num(sv.zoom, START.zoom), ZOOM_MIN, ZOOM_MAX)
    };
    if (this.opts.view) assign(this.start, this.opts.view);
    this.view = assign({}, this.start); this.pan = [0, 0];
    this.sceneViews = asList(scene.views).filter(function (v) { return v && typeof v === 'object'; }).slice(0, 6);
    this.buildSceneViews();
    var label = (scene.title || 'Stereo view') + '. Drag, or use the arrow keys, to turn it; press ? for keys.';
    this.stage.setAttribute('aria-label', label);
    this.canvas.setAttribute('aria-label', scene.alt || scene.title || 'A 3D scene');
    if (this.captionEl) {
      this.captionEl.textContent = scene.caption || ''; this.captionEl.hidden = !scene.caption;
      this.creditEl.textContent = scene.credit || ''; this.creditEl.hidden = !scene.credit;
    }
    var done = function () {
      self.state = kind === 'seed' ? 'empty' : 'ready';
      self.message = kind === 'seed' ? 'This example is a seed: there is nothing to draw yet.' : '';
      self.markControls(); self.setCoach(); self.updateTimers(); self.draw();
      self.live.textContent = (scene.title ? scene.title + '. ' : '') + (kind === 'seed' ? self.message : describeView(self.view, !!self.pair) + '.');
      var detail = { viewer: self, scene: scene };
      emit(self.root, 'walleye:load', detail);
      if (typeof self.opts.onload === 'function') self.opts.onload(detail);
      return true;
    };
    if (kind === 'seed') return done();
    if (scene.pair) return this.loadPair(scene.pair, base).then(done);
    this.geo = buildScene(scene);
    this._css = null;
    return done();
  };

  P.buildSceneViews = function () {
    var self = this, g = this.extraViews;
    if (!g) return;
    while (g.firstChild) g.removeChild(g.firstChild);
    (this.sceneViews || []).forEach(function (v, i) {
      var b = make('button', 'wy-btn', { type: 'button', title: (v.name || 'View ' + (i + 1)) + ' (' + (i + 4) + ')' }, v.name || 'View ' + (i + 1));
      b.addEventListener('click', function () { self.touch(); self.animateTo(v, 'view'); });
      g.appendChild(b);
    });
    g.hidden = !g.firstChild;
  };

  // a picture pair: one side-by-side file (pair.src, layout 'lr' or 'rl') or two files (pair.left, pair.right)
  P.loadPair = function (pr, base) {
    var self = this;
    function resolve(src) { return new URL(src, base).href; }
    function img(src) {
      return new Promise(function (res, rej) {
        var tries = [resolve(src)];
        // gallery scenes live in examples/scenes/ and may name a pair as "pairs/x.jpg" (relative to examples/)
        if (!/^([a-z]+:|\/)/i.test(src) && /\/scenes\/[^/]*$/.test(new URL(base).pathname)) tries.push(new URL('../' + src, base).href);
        (function attempt(i) {
          var im = new Image();
          im.onload = function () { res(im); };
          im.onerror = function () { if (i + 1 < tries.length) attempt(i + 1); else rej(new Error('Could not load the image ' + src)); };
          im.src = tries[i];
        })(0);
      });
    }
    var layout = pr.layout === 'rl' ? 'rl' : 'lr';
    var jobs = pr.left && pr.right ? [img(pr.left), img(pr.right)] : [img(pr.src)];
    this.message = 'Loading the picture…';
    return Promise.all(jobs).then(function (ims) {
      var pair = { layout: layout, shift: num(pr.shift, 0), dy: num(pr.dy, 0) };
      if (ims.length === 2) { pair.L = { img: ims[0], sx: 0, sy: 0, sw: ims[0].naturalWidth, sh: ims[0].naturalHeight }; pair.R = { img: ims[1], sx: 0, sy: 0, sw: ims[1].naturalWidth, sh: ims[1].naturalHeight }; }
      else {
        var im = ims[0], w = im.naturalWidth, h = im.naturalHeight, hw = w / 2;
        var a = { img: im, sx: 0, sy: 0, sw: hw, sh: h }, b = { img: im, sx: hw, sy: 0, sw: hw, sh: h };
        pair.L = layout === 'lr' ? a : b; pair.R = layout === 'lr' ? b : a;
      }
      self.pair = pair;
    });
  };

  /* ----- sizing and drawing ----- */

  P.resize = function () {
    var W = this.stage.clientWidth, H = this.stage.clientHeight, dpr = global.devicePixelRatio || 1;
    if (!W || !H) return false;
    var cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (this.canvas.width !== cw) this.canvas.width = cw;
    if (this.canvas.height !== ch) this.canvas.height = ch;
    this.W = W; this.H = H; this.dpr = dpr;
    return true;
  };

  P.refresh = function () { this._pal = null; this._css = null; this.syncFit(); this.placeFit(); if (this.resize()) this.draw(); };

  P.requestDraw = function () {
    var self = this;
    if (this._raf) return;
    this._raf = raf(function () { self._raf = 0; self.draw(); });
  };

  P.palette = function () {
    if (this._pal) return this._pal;
    var cs = global.getComputedStyle(this.root), tok = {};
    TOKENS.forEach(function (n) {
      var v = cs.getPropertyValue(n === 'bg' ? '--wy-stage-bg' : '--wy-scene-' + n).trim();
      tok[n] = parseColor(v) || parseColor(TOKEN_FALLBACK[n]);
    });
    this._pal = { tok: tok, contrast: matches('(prefers-contrast: more)') };
    return this._pal;
  };
  P.rgb = function (spec, gray) {
    var pal = this.palette(), c = (spec && own(pal.tok, spec) ? pal.tok[spec] : null) || parseColor(spec) || pal.tok.ink;
    return gray ? grayOf(c) : c;
  };

  // pane layout: the stage is always two panes wide; mono, anaglyph and wiggle use the scale of a stereo pane
  P.layout = function () {
    var x0 = this.fitReserve || 0, W = this.W - x0, H = this.H, s = this.S(), m = this.mode, half = W / 2, pw = half;   // x0: a strip kept clear for the Fit panel
    var stereo = m === 'parallel' || m === 'cross';
    if (m === 'parallel') pw = Math.min(half, s.separationMm * s.pxPerMm);           // pane centres <= separation
    else if (m === 'cross' && s.crossMaxMm > 0) pw = Math.min(half, s.crossMaxMm * s.pxPerMm);
    var panes;
    if (stereo) {
      var l = { x: x0 + W / 2 - pw, y: 0, w: pw, h: H, eye: m === 'parallel' ? -1 : 1 }, r = { x: x0 + W / 2, y: 0, w: pw, h: H, eye: m === 'parallel' ? 1 : -1 };
      panes = [l, r];
    } else panes = [{ x: x0, y: 0, w: W, h: H, eye: m === 'wiggle' ? this.eye : 0 }];
    return { panes: panes, stereo: stereo, boxW: stereo ? pw : half, S: Math.min(stereo ? pw : half, H) };
  };

  P.camera = function (L) {
    var g = this.geo, v = this.view, s = this.S(), r = g.radius, D = r * this.distance, c = g.center;
    var B = basis(v.yaw, v.pitch);
    var f = 0.4 * L.S * Math.sqrt(D * D - r * r) / r * v.zoom;               // the bounding sphere fills ~80% of a pane
    var b = D * 0.06 * s.baseline * this.baseline;
    if (b > 0) {
      var near = f * b * (1 / (D - r) - 1 / D), far = f * b * (1 / D - 1 / (D + r)), k = 1;
      var nearLim = 0.08 * L.S;                                                 // crossed disparity cap
      if (near > nearLim) k = nearLim / near;
      if (this.mode === 'parallel') {                                           // never ask the eyes to diverge
        var farLim = Math.max(2, (s.eyeMm - s.separationMm) * s.pxPerMm);
        if (far * k > farLim) k = farLim / far;
      }
      b *= k;
    }
    return { B: B, pos: [c[0] + B.dir[0] * D, c[1] + B.dir[1] * D, c[2] + B.dir[2] * D], D: D, f: f, b: b, zNear: D - r, zFar: D + r };
  };

  P.draw = function () {
    if (!this.ctx || !this.W) return;
    var ctx = this.ctx, W = this.W, H = this.H, dpr = this.dpr, pal = this.palette();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(pal.tok.bg, 1); ctx.fillRect(0, 0, W, H);
    var L = this.layout();
    this.lastS = L.S;
    if (this.state === 'ready' && (this.geo || (this.pair && this.pair.L))) {
      if (this.pair) this.drawPairFrame(ctx, L); else this.draw3D(ctx, L);
      if (L.stereo && this.frames !== false) this.drawFusionAids(ctx, L);
    } else this.drawMessage(ctx, this.message || '');
    this.updateStatus();
  };

  P.drawMessage = function (ctx, text) {
    var W = this.W, H = this.H;
    ctx.fillStyle = rgba(this.rgb('muted'), 1);
    ctx.font = '15px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var words = text.split(' '), lines = [], line = '', maxW = W * 0.8;
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    lines.forEach(function (l, i) { ctx.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * 20); });
    ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
  };

  P.drawFusionAids = function (ctx, L) {
    var faint = this.rgb('faint'), muted = this.rgb('muted');
    ctx.lineWidth = 1;
    L.panes.forEach(function (p) {
      ctx.strokeStyle = rgba(faint, 0.9);
      ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
      ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + Math.min(14, p.h * 0.06 + 4), 3.5, 0, TAU);
      ctx.fillStyle = rgba(muted, 1); ctx.fill();
    });
  };

  // anaglyph: each eye drawn in grey on its own canvas, multiplied by red / cyan, then added
  P.anaglyph = function (ctx, pane, drawEye) {
    var dpr = this.dpr, w = Math.max(1, Math.round(pane.w * dpr)), h = Math.max(1, Math.round(pane.h * dpr)), bg = grayOf(this.palette().tok.bg);
    if (!this._offA) { this._offA = make('canvas'); this._offB = make('canvas'); }
    var cans = [this._offA, this._offB], tints = ['#ff0000', '#00ffff'], eyes = [-1, 1], ctxs = [];
    for (var i = 0; i < 2; i++) {
      var cv = cans[i];
      if (cv.width !== w) cv.width = w;
      if (cv.height !== h) cv.height = h;
      var c = cv.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      c.fillStyle = rgba(bg, 1); c.fillRect(0, 0, w, h);
      c.setTransform(dpr, 0, 0, dpr, -pane.x * dpr, -pane.y * dpr);
      drawEye(c, pane, eyes[i]);
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'multiply';
      c.fillStyle = tints[i]; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
      ctxs.push(c);
    }
    ctxs[0].globalCompositeOperation = 'lighter'; ctxs[0].drawImage(this._offB, 0, 0); ctxs[0].globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this._offA, Math.round(pane.x * dpr), Math.round(pane.y * dpr));
    ctx.restore();
  };

  /* ----- 3D scenes ----- */

  P.draw3D = function (ctx, L) {
    var self = this, g = this.geo, cam = this.camera(L), n = g.V.length / 3, V = g.V, i;
    if (!this._X || this._X.length < n) { this._X = new Float64Array(n); this._Y = new Float64Array(n); this._Z = new Float64Array(n); }
    var X = this._X, Y = this._Y, Z = this._Z, R = cam.B.right, U = cam.B.up, F = cam.B.fwd, px = cam.pos[0], py = cam.pos[1], pz = cam.pos[2];
    for (i = 0; i < n; i++) {
      var qx = V[3 * i] - px, qy = V[3 * i + 1] - py, qz = V[3 * i + 2] - pz;
      X[i] = qx * R[0] + qy * R[1] + qz * R[2]; Y[i] = qx * U[0] + qy * U[1] + qz * U[2]; Z[i] = qx * F[0] + qy * F[1] + qz * F[2];
    }
    // painter's order, far to near: segments, faces and points sorted together
    var segs = g.segs, nS = segs.length / 3, nF = g.faces.length, nP = g.pts.length, tot = nS + nF + nP;
    if (!this._ord || this._ord.length < tot) { this._ord = new Uint32Array(tot); this._dep = new Float64Array(tot); }
    // edges and points that lie on a face are biased a little toward the eye so they draw after it
    var ord = this._ord, dep = this._dep, m = 0, zMin = cam.D * 0.02, showG = this.guides, bias = g.radius * 0.02;
    for (i = 0; i < nS; i++) {
      if (!showG && g.styles[segs[3 * i + 2]].guide) continue;
      var a = segs[3 * i], b = segs[3 * i + 1];
      if (Z[a] < zMin || Z[b] < zMin) continue;
      dep[i] = (Z[a] + Z[b]) / 2 - bias; ord[m++] = i;
    }
    var faceInfo = this.shadeFaces(cam);
    for (i = 0; i < nF; i++) if (faceInfo.z[i] > zMin) { dep[nS + i] = faceInfo.z[i]; ord[m++] = nS + i; }
    for (i = 0; i < nP; i++) { var pz2 = Z[g.pts[i].i]; if (pz2 > zMin) { dep[nS + nF + i] = pz2 - bias; ord[m++] = nS + nF + i; } }
    var order = ord.subarray(0, m);
    order.sort(function (p, q) { return dep[q] - dep[p]; });

    var drawEye = function (c, pane, eye, gray) { self.drawEye3D(c, pane, eye, cam, order, nS, nF, faceInfo, !!gray); };
    if (this.mode === 'anaglyph') {
      this.anaglyph(ctx, L.panes[0], function (c, pane, eye) { drawEye(c, pane, eye, true); });
      if (this.guides && g.axes) this.drawTriad(ctx, L.panes[0], cam);
    } else {
      L.panes.forEach(function (p) {
        ctx.save(); ctx.beginPath(); ctx.rect(p.x, p.y, p.w, p.h); ctx.clip();
        drawEye(ctx, p, p.eye, false);
        if (self.guides && g.axes) self.drawTriad(ctx, p, cam);
        ctx.restore();
      });
    }
  };

  // flat shading with one light, computed once per frame (both eyes share it). Shades are quantised to
  // 48 levels per face style and depth band so the colour strings can be cached instead of rebuilt per face.
  P.shadeFaces = function (cam) {
    var g = this.geo, nF = g.faces.length, X = this._X, Y = this._Y, Z = this._Z, i, k;
    if (!this._fz || this._fz.length < nF) { this._fz = new Float64Array(nF); this._fk = new Int32Array(nF); }
    var fz = this._fz, fk = this._fk;
    if (!nF) return { z: fz, key: fk };
    var lt = norm([-0.45, 0.65, -0.6]), span = cam.zFar - cam.zNear || 1;
    for (i = 0; i < nF; i++) {
      var idx = g.faces[i].i, cnt = idx.length, nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
      for (k = 0; k < cnt; k++) {                         // Newell normal and centroid
        var a = idx[k], b = idx[k + 1 === cnt ? 0 : k + 1];
        nx += (Y[a] - Y[b]) * (Z[a] + Z[b]); ny += (Z[a] - Z[b]) * (X[a] + X[b]); nz += (X[a] - X[b]) * (Y[a] + Y[b]);
        cx += X[a]; cy += Y[a]; cz += Z[a];
      }
      cx /= cnt; cy /= cnt; cz /= cnt; fz[i] = cz;
      var nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      // camera axes (right, up, forward) are left-handed, which flips the Newell normal: this is "faces the camera"
      var facing = nx * cx + ny * cy + nz * cz > 0;
      var lam, fq = g.faces[i].q;
      if (fq >= 0) { var sx = X[fq] - cx, sy = Y[fq] - cy, sz = Z[fq] - cz; lam = Math.abs(sx * lt[0] + sy * lt[1] + sz * lt[2]) / (Math.sqrt(sx * sx + sy * sy + sz * sz) || 1); }   // smoothed normal
      else lam = Math.abs(nx * lt[0] + ny * lt[1] + nz * lt[2]) / nl;
      var t = (cz - cam.zNear) / span, band = t < 0 ? 0 : t >= 1 ? 3 : Math.floor(t * 4);
      fk[i] = ((g.faces[i].s * 2 + (facing ? 0 : 1)) * 4 + band) * 48 + Math.min(47, Math.floor(lam * 48));
    }
    return { z: fz, key: fk };
  };

  // fill and edge strings for a quantised face key, cached until the palette changes
  P.faceCss = function (key, gray) {
    var cache = this._css || (this._css = {}), tab = cache[gray ? 'fg' : 'fc'] || (cache[gray ? 'fg' : 'fc'] = {});
    var hit = tab[key];
    if (hit) return hit;
    var lv = key % 48, band = Math.floor(key / 48) % 4, side = Math.floor(key / 192) % 2, fs = this.geo.faceStyles[Math.floor(key / 384)];
    var front = this.rgb(fs.color), base = side ? (fs.back ? this.rgb(fs.back) : mix(front, this.rgb('low'), 0.3)) : front;
    var sh = 0.42 + 0.58 * (lv + 0.5) / 48, col = mix([base[0] * sh, base[1] * sh, base[2] * sh], this.palette().tok.bg, 0.28 * (band + 0.5) / 4);
    if (gray) col = grayOf(col);
    var edge = fs.grid ? [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8] : col;
    hit = tab[key] = [rgba(col, fs.alpha), rgba(edge, fs.grid ? Math.min(1, fs.alpha + 0.1) : fs.alpha)];
    return hit;
  };

  // stroke styles per (style, depth bucket), cached until the palette changes
  P.strokeStyles = function (gray) {
    var key = gray ? 'g' : 'c';
    this._css = this._css || {};
    if (this._css[key]) return this._css[key];
    var self = this, boost = this.palette().contrast ? 1.35 : 1, out = [];
    this.geo.styles.forEach(function (s) {
      var c = self.rgb(s.color, gray);
      for (var b = 0; b < 8; b++) {
        var t = (b + 0.5) / 8, a = s.alpha * (1 - 0.55 * t) * (s.guide ? 0.75 : 1);
        out.push({ css: rgba(c, Math.min(1, a * boost)), w: s.width * (1.2 - 0.5 * t) * boost });
      }
    });
    this._css[key] = out;
    return out;
  };

  P.drawEye3D = function (ctx, pane, eye, cam, order, nS, nF, fi, gray) {
    var g = this.geo, X = this._X, Y = this._Y, Z = this._Z, segs = g.segs, styles = this.strokeStyles(gray);
    var f = cam.f, hb = cam.b / 2, cx = pane.x + pane.w / 2 + this.pan[0] * (this.lastS || 300), cy = pane.y + pane.h / 2 + this.pan[1] * (this.lastS || 300);
    var ex = eye * hb, shift = eye * f * hb / cam.D;     // off-axis: eye offset plus a horizontal image shift
    var zN = cam.zNear, span = (cam.zFar - cam.zNear) || 1;
    var bg = this.rgb('bg', gray), ink = this.rgb('ink', gray), pal = this.palette();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // sphere guide: a faint disc behind everything
    if (this.guides && g.sphere) {
      var sc = g.sphere.c, qx = sc[0] - cam.pos[0], qy = sc[1] - cam.pos[1], qz = sc[2] - cam.pos[2];
      var sx = qx * cam.B.right[0] + qy * cam.B.right[1] + qz * cam.B.right[2], sy = qx * cam.B.up[0] + qy * cam.B.up[1] + qz * cam.B.up[2];
      var sz = qx * cam.B.fwd[0] + qy * cam.B.fwd[1] + qz * cam.B.fwd[2], R0 = g.sphere.r;
      if (sz > R0 * 1.05) {
        var rad = f * R0 / Math.sqrt(sz * sz - R0 * R0);
        ctx.beginPath(); ctx.arc(cx + f * (sx - ex) / sz + shift, cy - f * sy / sz, rad, 0, TAU);
        ctx.fillStyle = rgba(this.rgb('faint', gray), 0.16); ctx.fill();
        ctx.lineWidth = 1; ctx.strokeStyle = rgba(this.rgb('faint', gray), 0.9); ctx.stroke();
      }
    }

    var cur = -1, i, k, len = order.length;
    for (var o = 0; o < len; o++) {
      i = order[o];
      if (i < nS) {
        var a = segs[3 * i], b = segs[3 * i + 1], za = Z[a], zb = Z[b];
        var bk = Math.min(7, Math.floor(clamp(((za + zb) / 2 - zN) / span, 0, 1) * 8)), key = segs[3 * i + 2] * 8 + bk;
        if (key !== cur) {
          if (cur >= 0) ctx.stroke();
          var st = styles[key]; ctx.beginPath(); ctx.strokeStyle = st.css; ctx.lineWidth = st.w; cur = key;
        }
        ctx.moveTo(cx + f * (X[a] - ex) / za + shift, cy - f * Y[a] / za);
        ctx.lineTo(cx + f * (X[b] - ex) / zb + shift, cy - f * Y[b] / zb);
        continue;
      }
      if (cur >= 0) { ctx.stroke(); cur = -1; }
      if (i < nS + nF) {
        var fIx = i - nS, idx = g.faces[fIx].i;
        ctx.beginPath();
        for (k = 0; k < idx.length; k++) {
          var v = idx[k], u = cx + f * (X[v] - ex) / Z[v] + shift, w = cy - f * Y[v] / Z[v];
          if (k) ctx.lineTo(u, w); else ctx.moveTo(u, w);
        }
        ctx.closePath();
        var fcss = this.faceCss(fi.key[fIx], gray);
        ctx.fillStyle = fcss[0]; ctx.fill();
        ctx.strokeStyle = fcss[1]; ctx.lineWidth = 0.6; ctx.stroke();
        continue;
      }
      var pt = g.pts[i - nS - nF], pi = pt.i, z = Z[pi], t = clamp((z - zN) / span, 0, 1);
      var px = cx + f * (X[pi] - ex) / z + shift, py = cy - f * Y[pi] / z;
      var r = pt.radius * clamp(cam.D / z, 0.6, 1.6) * (1 - 0.2 * t) * (pal.contrast ? 1.15 : 1);
      var col = this.rgb(pt.color, gray), alpha = 1 - 0.45 * t;
      ctx.beginPath(); ctx.arc(px, py, r, 0, TAU);
      if (pt.hollow) { ctx.fillStyle = rgba(bg, 1); ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = rgba(col, alpha); ctx.stroke(); }
      else { ctx.fillStyle = rgba(col, alpha); ctx.fill(); }
      if (pt.label != null) {
        ctx.font = '11px system-ui, -apple-system, "Segoe UI", sans-serif';
        ctx.fillStyle = rgba(ink, alpha); ctx.fillText(pt.label, px + r + 2, py - r - 1);
      }
    }
    if (cur >= 0) ctx.stroke();
  };

  // axis triad in the pane's lower-left corner: rotation only, no perspective, no disparity
  P.drawTriad = function (ctx, pane, cam) {
    var B = cam.B, L = clamp(this.lastS * 0.07, 11, 22), ox = pane.x + L + 14, oy = pane.y + pane.h - L - 12;
    var axes = [[[1, 0, 0], 'x', 'axis-x'], [[0, 1, 0], 'y', 'axis-y'], [[0, 0, 1], 'z', 'axis-z']].map(function (a) {
      return { dx: dot(a[0], B.right), dy: -dot(a[0], B.up), d: dot(a[0], B.fwd), name: a[1], tok: a[2] };
    }).sort(function (p, q) { return q.d - p.d; });
    var self = this;
    ctx.font = '11px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineCap = 'round';
    axes.forEach(function (a) {
      var c = self.rgb(a.tok), al = a.d > 0.2 ? 0.55 : 1;
      ctx.strokeStyle = rgba(c, al); ctx.fillStyle = rgba(c, al); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + a.dx * L, oy + a.dy * L); ctx.stroke();
      var m = Math.hypot(a.dx, a.dy);
      if (m > 0.15) ctx.fillText(a.name, ox + a.dx * (L + 8) / Math.max(m, 0.5), oy + a.dy * (L + 8) / Math.max(m, 0.5));
    });
    ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
  };

  /* ----- picture pairs ----- */

  P.drawPairFrame = function (ctx, L) {
    var self = this;
    var drawEye = function (c, pane, eye, gray) { self.drawPairEye(c, pane, eye, L, gray); };
    if (this.mode === 'anaglyph') { this.anaglyph(ctx, L.panes[0], function (c, pane, eye) { drawEye(c, pane, eye, true); }); return; }
    L.panes.forEach(function (p) {
      ctx.save(); ctx.beginPath(); ctx.rect(p.x, p.y, p.w, p.h); ctx.clip();
      drawEye(ctx, p, p.eye || -1, false);
      ctx.restore();
    });
  };

  P.drawPairEye = function (ctx, pane, eye, L, gray) {
    var pr = this.pair, src = eye > 0 ? pr.R : pr.L;
    if (!src || !src.sw || !src.sh) return;
    var fit = Math.min(L.boxW * 0.96 / src.sw, pane.h * 0.96 / src.sh), sc = fit * this.view.zoom;
    var dw = src.sw * sc, dh = src.sh * sc;
    var cx = pane.x + pane.w / 2 + this.pan[0] * L.S + eye * pr.shift * sc / 2;
    var cy = pane.y + pane.h / 2 + this.pan[1] * L.S + (eye > 0 ? pr.dy * sc : 0);
    if (gray && 'filter' in ctx) ctx.filter = 'grayscale(1)';
    ctx.drawImage(src.img, src.sx, src.sy, src.sw, src.sh, cx - dw / 2, cy - dh / 2, dw, dh);
    if (gray && 'filter' in ctx) ctx.filter = 'none';
  };

  /* ----- teardown ----- */

  P.destroy = function () {
    this._token = (this._token || 0) + 1;
    this.stopAnim(); this.spinning = false; this.state = 'destroyed'; this.updateTimers();
    if (this._raf) unraf(this._raf);
    clearTimeout(this._liveT); clearTimeout(this._hintT);
    this._off.forEach(function (f) { f(); }); this._off = [];
    if (this._ro) this._ro.disconnect();
    if (this._io) this._io.disconnect();
    this._made.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); });
    var st = this.stage;
    this._stageAttrs.forEach(function (a) { if (a[1] == null) st.removeAttribute(a[0]); else st.setAttribute(a[0], a[1]); });
    this.root.classList.remove('wy-viewer'); this.root.removeAttribute('data-mode');
    delete this.root.walleyeViewer;
    if (this._wrapped && this.root.parentNode) { this.root.parentNode.insertBefore(this._wrapped, this.root); this.root.parentNode.removeChild(this.root); }
    var i = viewers.indexOf(this); if (i >= 0) viewers.splice(i, 1);
  };

  // One eye's view of a built scene on any 2D context, with no viewer mounted: view.html uses it where WebGL is missing.
  // o: { w, h, dpr, eye (-1, 0, 1), yaw, pitch, zoom, pan, distance, baseline, mode, settings, tokens: {name: css colour, bg} }
  function paintEye(ctx, geo, o) {
    var v = Object.create(P), w = o.w, h = o.h, dpr = o.dpr || 1, tok = {};
    TOKENS.forEach(function (n) { tok[n] = parseColor(o.tokens && o.tokens[n]) || parseColor(TOKEN_FALLBACK[n]); });
    v.geo = assign({}, geo, { axes: false }); v._pal = { tok: tok, contrast: matches('(prefers-contrast: more)') };
    v.view = { yaw: num(o.yaw, 0), pitch: num(o.pitch, 0), zoom: num(o.zoom, 1) }; v.pan = o.pan || [0, 0];
    v.mode = o.mode === 'parallel' ? 'parallel' : 'cross'; v.guides = o.guides !== false;
    v.distance = num(o.distance, 3.2); v.baseline = num(o.baseline, 1); v.opts = { settings: o.settings || null };
    v.lastS = Math.min(w, h);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(tok.bg, 1); ctx.fillRect(0, 0, w, h);
    v.draw3D(ctx, { panes: [{ x: 0, y: 0, w: w, h: h, eye: o.eye || 0 }], stereo: true, boxW: w, S: v.lastS });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* ---------- 8. theme and pixel-ratio watchers, auto-mount, export ---------- */

  function refreshAll() { colorCache = {}; viewers.forEach(function (v) { v.refresh(); }); syncThemeToggles(); }
  var watching = false;
  function watch() {
    if (watching) return; watching = true;
    onMedia(media('(prefers-color-scheme: dark)'), refreshAll);
    onMedia(media('(prefers-contrast: more)'), refreshAll);
    if (global.MutationObserver) new MutationObserver(refreshAll).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    (function dpr() {
      var m = media('(resolution: ' + (global.devicePixelRatio || 1) + 'dppx)');
      if (!m) return;
      var off = onMedia(m, function () { off(); refreshAll(); dpr(); });
    })();
    global.addEventListener('storage', function (e) {
      if (e.key === SETTINGS_KEY) { assign(settings, loadSettings()); settingsChanged(); }
      if (e.key === THEME_KEY) { var t = theme.stored(); if (t === 'auto') doc.documentElement.removeAttribute('data-theme'); else doc.documentElement.setAttribute('data-theme', t); }
    });
    doc.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('[data-walleye-theme-toggle]');
      if (b) theme.set(theme.get() === 'dark' ? 'light' : 'dark');
    });
  }

  function mount(element, sceneOrUrl, options) {
    if (typeof element === 'string') element = doc.querySelector(element);
    if (!element) throw new Error('Walleye.mount: no element');
    if (element.walleyeViewer) element.walleyeViewer.destroy();
    watch();
    return new Viewer(element, sceneOrUrl, options);
  }

  function attrBool(el, name, d) { var v = el.getAttribute(name); return v == null ? d : !/^(false|0|no|off)$/i.test(v); }

  function mountAll(rootEl) {
    var out = [];
    Array.prototype.forEach.call((rootEl || doc).querySelectorAll('[data-walleye]'), function (el) {
      if (el.walleyeViewer) return;
      var src = el.getAttribute('data-src'), json = el.querySelector('script[type="application/json"]'), scene = src;
      var opts = {
        mode: el.getAttribute('data-mode') || null, controls: attrBool(el, 'data-controls', true),
        caption: attrBool(el, 'data-caption', true), coach: attrBool(el, 'data-coach', true),
        height: el.getAttribute('data-height') || null
      };
      if (!src && json) { try { scene = JSON.parse(json.textContent); } catch (e) { scene = null; opts.badJson = e; } }
      var v = mount(el, scene || { version: 1 }, opts);
      if (opts.badJson) v.ready.then(function () { v.fail(new Error('The scene in this page is not valid JSON.')); });
      out.push(v);
    });
    syncThemeToggles();
    return out;
  }

  global.Walleye = {
    version: VERSION, modes: MODES.slice(), mount: mount, mountAll: mountAll,
    settings: settings, defaults: assign({}, DEFAULTS), saveSettings: saveSettings, resetSettings: resetSettings,
    generators: generators, theme: theme, viewers: viewers, describeView: describeView,
    applySlider: applySlider, _buildScene: buildScene, _paintEye: paintEye
  };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { mountAll(); });
  else mountAll();
})(window);

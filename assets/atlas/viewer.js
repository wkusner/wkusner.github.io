/* Atlas viewer: a small, dependency-free 3D viewer and chart for the Atlas pages.
 *
 * Scenes are JSON in <script type="application/json"> inside an element with data-atlas-scene:
 *   { "points": [[x,y,z],...],            points on the unit sphere
 *     "labels": true,                    number the points from 0
 *     "caps": [{"w":[x,y,z], "t":0.2, "kind":"up"|"low"|"plain"}],   boundary circles of caps {<y,w> >= t}
 *     "pointCaps": 0.55,                 a cap of this angular radius (radians) about every point
 *     "arcs": [[i,j],...],               great-circle arcs between points
 *     "surface": {"type":"catenoid", "h":1.19967864, "lambda":0.46048508},
 *     "sphere": true,
 *     "extent": 1.5 }                   radius of the region shown (default 1, the unit ball); grid points may be null (cut away),
 *                                        and surface.maxEdge drops grid quads with a longer side;
 *     "inverted": { "type": "grid", ... }  the surface after inversion in the unit sphere, behind an "Inverted" button
 * Stereo: off, parallel (left eye left) or cross-eyed (left eye right). #stereo=parallel|cross selects it.
 * Charts: data-atlas-chart with JSON {points:[{x,y,label,level,href}], xlabel, ylabel, logy, xint}.
 */
(function () {
  'use strict';

  var INK = '#2b2b2b', FAINT = 'rgba(60,60,60,0.22)', UP = '#8c2d19', LOW = '#2a5d8c', PLAIN = '#6b5a2e';

  function mul(A, B) {
    var C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++)
      for (var k = 0; k < 3; k++) C[i][j] += A[i][k] * B[k][j];
    return C;
  }
  function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }
  function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
  function apply(R, p) {
    return [R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2],
            R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2],
            R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2]];
  }
  function norm(v) { var n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function basis(w) {
    var a = Math.abs(w[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    var e1 = norm(cross(w, a)); return [e1, cross(w, e1)];
  }
  function circle(center, axis, radius, n) {
    var b = basis(axis), out = [];
    for (var k = 0; k <= n; k++) {
      var a = 2 * Math.PI * k / n, c = Math.cos(a), s = Math.sin(a);
      out.push([center[0] + radius * (c * b[0][0] + s * b[1][0]),
                center[1] + radius * (c * b[0][1] + s * b[1][1]),
                center[2] + radius * (c * b[0][2] + s * b[1][2])]);
    }
    return out;
  }
  function slerp(p, q, n) {
    var d = Math.max(-1, Math.min(1, dot(p, q))), th = Math.acos(d), out = [];
    if (th < 1e-9) return [p, q];
    for (var k = 0; k <= n; k++) {
      var t = k / n, a = Math.sin((1 - t) * th) / Math.sin(th), b = Math.sin(t * th) / Math.sin(th);
      out.push([a * p[0] + b * q[0], a * p[1] + b * q[1], a * p[2] + b * q[2]]);
    }
    return out;
  }

  function buildGeometry(scene) {
    var lines = [];   // {pts, color, width}
    if (scene.sphere !== false) {
      lines.push({ pts: circle([0, 0, 0], [0, 0, 1], 1, 96), color: FAINT, width: 0.6, guide: true });
      lines.push({ pts: circle([0, 0, 0], [1, 0, 0], 1, 96), color: FAINT, width: 0.6, guide: true });
    }
    // An upper cap and a lower cap can share a boundary circle ({<y,w> = t} is the
    // same circle as {<y,-w> = -t}); such a circle is drawn dashed in both colours.
    var circles = {}, order = [];
    (scene.caps || []).forEach(function (c) {
      var w = norm(c.w), t = c.t, sg = t > 1e-9 ? 1 : t < -1e-9 ? -1 : (w[0] || w[1] || w[2]) >= 0 ? 1 : -1;
      var key = [w[0] * sg, w[1] * sg, w[2] * sg, t * sg].map(function (v) { return v.toFixed(5); }).join(',');
      if (!circles[key]) { circles[key] = { w: w, t: t, kinds: {} }; order.push(key); }
      circles[key].kinds[c.kind || 'plain'] = true;
    });
    order.forEach(function (key) {
      var c = circles[key], w = c.w, t = c.t, r = Math.sqrt(Math.max(0, 1 - t * t));
      var pts = circle([t * w[0], t * w[1], t * w[2]], w, r, 128);
      if (c.kinds.up && c.kinds.low) {
        for (var i = 0; i + 1 < pts.length; i += 4) {
          lines.push({ pts: pts.slice(i, i + 5), color: (i / 4) % 2 ? LOW : UP, width: 1.6, cap: true });
        }
      } else {
        var col = c.kinds.low ? LOW : c.kinds.up ? UP : PLAIN;
        lines.push({ pts: pts, color: col, width: 1.6, cap: true });
      }
    });
    if (scene.pointCaps && scene.points) {
      var a = scene.pointCaps;
      scene.points.forEach(function (p) {
        var x = norm(p);
        lines.push({ pts: circle([Math.cos(a) * x[0], Math.cos(a) * x[1], Math.cos(a) * x[2]], x, Math.sin(a), 72),
                     color: UP, width: 1.3, cap: true });
      });
    }
    var wts = scene.arcWeights || [], wmax = Math.max.apply(null, wts.concat([1e-12]));
    (scene.arcs || []).forEach(function (e, k) {
      var w = wts.length ? wts[k] / wmax : null;
      lines.push({ pts: slerp(norm(scene.points[e[0]]), norm(scene.points[e[1]]), 24),
                   color: w === null || w > 1e-6 ? INK : FAINT, width: w === null ? 1.1 : 0.7 + 3.3 * w });
    });
    var quads = [];
    if (scene.surface && scene.surface.type === 'catenoid') {
      var h = scene.surface.h, L = scene.surface.lambda, nt = 22, nf = 48, P = [];
      for (var i = 0; i <= nt; i++) {
        P.push([]);
        var t = -h + 2 * h * i / nt;
        for (var j = 0; j <= nf; j++) {
          var f = 2 * Math.PI * j / nf;
          P[i].push([L * Math.cosh(t) * Math.cos(f), L * Math.cosh(t) * Math.sin(f), L * t]);
        }
      }
      for (i = 0; i < nt; i++) for (j = 0; j < nf; j++)
        quads.push([P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]);
      [-h, h].forEach(function (t) {
        lines.push({ pts: circle([0, 0, L * t], [0, 0, 1], L * Math.cosh(t), 96), color: UP, width: 2, cap: true });
      });
    }
    if (scene.surface && scene.surface.type === 'grid') {
      // rows (theta) x columns (t) of points; the first and last columns are the free boundary curves
      var Gd = scene.surface.X, nr = Gd.length, nc = Gd[0].length;
      // a null point is cut away (a surface that runs off to infinity is shown inside a ball of radius scene.extent):
      // its quads are dropped and an edge through it is split
      for (i = 0; i < nr - 1; i++) for (j = 0; j < nc - 1; j++) {
        var qd = [Gd[i][j], Gd[i + 1][j], Gd[i + 1][j + 1], Gd[i][j + 1]];
        if (!qd.every(function (v) { return v; })) continue;
        // near a planar end, neighbouring grid points can lie far apart on the two sides of the cut: drop such quads
        if (scene.surface.maxEdge && qd.some(function (v, k) { var w = qd[(k + 1) % 4];
              return Math.hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]) > scene.surface.maxEdge; })) continue;
        quads.push(qd);
      }
      var eds = scene.surface.edges ? scene.surface.edges.map(function (ed) { return ed.map(function (r) { return r[0]; }); })
                                    : [0, nc - 1].map(function (c) { return Gd.map(function (row) { return row[c]; }); });
      eds.forEach(function (pts) {
        var run = [];
        pts.concat([null]).forEach(function (v) {
          if (v) { run.push(v); return; }
          if (run.length > 1) lines.push({ pts: run, color: UP, width: 2, cap: true, edge: true });
          run = [];
        });
      });
    }
    return { lines: lines, quads: quads, points: (scene.points || []).map(norm),
             rattlers: (scene.rattlers || []).reduce(function (o, i) { o[i] = true; return o; }, {}) };
  }

  function View(el, scene) {
    this.el = el; this.scene = scene; this.geo = buildGeometry(scene);
    this.R = mul(rotX(-0.35), rotY(0.5));
    this.spin = false; this.showCaps = true; this.showLabels = !!scene.labels;
    this.inverted = false; this.extent = scene.extent || 1;
    var m = /stereo=(parallel|cross)/.exec(location.hash);
    this.stereo = m ? m[1] : 'off';
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'atlas-viewer-canvas';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', (scene.alt || 'interactive 3D view') + '; drag, or use the arrow keys, to rotate');
    this.canvas.tabIndex = 0;
    el.appendChild(this.canvas);
    this.toolbar();
    this.bind();
    this.resize();
    var self = this;
    window.addEventListener('resize', function () { self.resize(); });
    window.addEventListener('hashchange', function () {
      var h = /stereo=(parallel|cross|off)/.exec(location.hash);
      if (h) { self.stereo = h[1]; self.resize(); }
    });
    (function loop() { if (self.spin) { self.R = mul(rotY(0.006), self.R); self.draw(); } requestAnimationFrame(loop); })();
  }

  View.prototype.toolbar = function () {
    var self = this, bar = document.createElement('div');
    bar.className = 'atlas-viewer-bar';
    function btn(label, fn, group) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.addEventListener('click', function () { fn(b); self.draw(); self.mark(); });
      if (group) b.dataset.group = group;
      bar.appendChild(b); return b;
    }
    btn('Reset', function () { self.R = mul(rotX(-0.35), rotY(0.5)); });
    this.bSpin = btn('Spin', function () { self.spin = !self.spin; });
    if (this.geo.lines.some(function (l) { return l.cap; })) this.bCaps = btn('Caps', function () { self.showCaps = !self.showCaps; });
    if (this.geo.points.length) this.bLab = btn('Labels', function () { self.showLabels = !self.showLabels; });
    // scene.inverted: the same surface after inversion in the unit sphere (x -> x/|x|^2), drawn in the unit ball
    if (this.scene.inverted) this.bInv = btn('Inverted', function () {
      self.inverted = !self.inverted;
      var sc = {}; for (var k in self.scene) sc[k] = self.scene[k];
      if (self.inverted) { sc.surface = self.scene.inverted; sc.extent = 1; }
      self.geo = buildGeometry(sc); self.extent = sc.extent || 1;
    });
    var s = document.createElement('span'); s.className = 'atlas-viewer-sep'; s.textContent = 'Stereo:'; bar.appendChild(s);
    this.bStereo = {};
    [['off', 'off'], ['parallel', 'parallel'], ['cross', 'cross-eyed']].forEach(function (m) {
      self.bStereo[m[0]] = btn(m[1], function () {
        self.stereo = m[0];
        history.replaceState(null, '', m[0] === 'off' ? location.pathname : '#stereo=' + m[0]);
        self.resize();
      });
    });
    this.el.appendChild(bar);
    var hint = document.createElement('p'); hint.className = 'atlas-viewer-hint';
    hint.textContent = 'Drag to rotate, or click the view and use the arrow keys. Parallel: look through the screen, left eye on the left view. Cross-eyed: cross your eyes until the two views merge.';
    this.el.appendChild(hint);
    this.mark();
  };

  View.prototype.mark = function () {
    function set(b, on) { if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } }
    set(this.bSpin, this.spin);
    set(this.bCaps, this.showCaps);
    set(this.bLab, this.showLabels);
    set(this.bInv, this.inverted);
    for (var k in this.bStereo) set(this.bStereo[k], this.stereo === k);
  };

  View.prototype.bind = function () {
    var self = this, last = null;
    this.canvas.addEventListener('pointerdown', function (e) { last = [e.clientX, e.clientY]; self.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', function (e) {
      if (!last) return;
      var dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY];
      self.R = mul(rotX(dy * 0.01), mul(rotY(dx * 0.01), self.R)); self.draw();
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { self.canvas.addEventListener(ev, function () { last = null; }); });
    this.canvas.addEventListener('keydown', function (e) {
      var a = 0.1, k = e.key;
      if (k === 'ArrowLeft') self.R = mul(rotY(-a), self.R);
      else if (k === 'ArrowRight') self.R = mul(rotY(a), self.R);
      else if (k === 'ArrowUp') self.R = mul(rotX(-a), self.R);
      else if (k === 'ArrowDown') self.R = mul(rotX(a), self.R);
      else return;
      e.preventDefault(); self.draw();
    });
  };

  View.prototype.resize = function () {
    var w = Math.min(this.el.clientWidth || 560, this.stereo === 'off' ? 520 : 900);
    var h = this.stereo === 'off' ? w : w / 2;
    var dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.ctx = this.canvas.getContext('2d'); this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.W = w; this.H = h; this.draw(); this.mark();
  };

  View.prototype.draw = function () {
    var ctx = this.ctx; if (!ctx) return;
    ctx.clearRect(0, 0, this.W, this.H);
    if (this.stereo === 'off') { this.drawView(0, 0, this.W, 0); return; }
    var half = this.W / 2, eye = 0.06;            // about 3.4 degrees between the two eyes
    var left = this.stereo === 'parallel' ? -eye / 2 : eye / 2;
    this.drawView(0, 0, half, left);
    this.drawView(half, 0, half, -left);
  };

  View.prototype.drawView = function (x0, y0, size, yaw) {
    var ctx = this.ctx, R = mul(rotY(yaw), this.R), s = size * 0.42 / this.extent, cx = x0 + size / 2, cy = y0 + size / 2;
    var self = this;
    function P(p) { var q = apply(R, p); return [cx + s * q[0], cy - s * q[1], q[2]]; }
    // sphere disk
    ctx.beginPath(); ctx.arc(cx, cy, s, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(217,210,195,0.18)'; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(80,80,80,0.55)'; ctx.stroke();
    function lines(front) {
      self.geo.lines.forEach(function (l) {
        if (l.cap && !self.showCaps) return;
        var pts = l.pts.map(P);
        ctx.beginPath();
        for (var i = 1; i < pts.length; i++) {
          var a = pts[i - 1], b = pts[i], z = (a[2] + b[2]) / 2;
          if ((z >= 0) !== front) continue;
          ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        }
        ctx.lineWidth = front ? l.width : Math.max(0.6, l.width * 0.6);
        ctx.strokeStyle = l.color; ctx.globalAlpha = front ? 1 : (l.guide ? 0.5 : 0.28);
        ctx.stroke(); ctx.globalAlpha = 1;
      });
    }
    function points(front) {
      self.geo.points.forEach(function (p, i) {
        var q = P(p); if ((q[2] >= 0) !== front) return;
        ctx.beginPath(); ctx.arc(q[0], q[1], front ? 4.2 : 3, 0, 2 * Math.PI);
        if (self.geo.rattlers[i]) {
          ctx.fillStyle = '#fbfaf7'; ctx.fill(); ctx.lineWidth = 1.4;
          ctx.strokeStyle = front ? INK : 'rgba(43,43,43,0.3)'; ctx.stroke();
        } else { ctx.fillStyle = front ? INK : 'rgba(43,43,43,0.3)'; ctx.fill(); }
        if (self.showLabels && front) {
          ctx.font = '11px sans-serif'; ctx.fillStyle = INK; ctx.fillText(String(i), q[0] + 6, q[1] - 6);
        }
      });
    }
    lines(false); points(false);
    if (this.geo.quads.length) {
      var light = norm([0.4, 0.6, 0.7]);
      var qs = this.geo.quads.map(function (q) {
        var r = q.map(function (p) { return apply(R, p); });
        var n = norm(cross([r[1][0] - r[0][0], r[1][1] - r[0][1], r[1][2] - r[0][2]],
                           [r[3][0] - r[0][0], r[3][1] - r[0][1], r[3][2] - r[0][2]]));
        return { r: r, z: (r[0][2] + r[1][2] + r[2][2] + r[3][2]) / 4, sh: 0.45 + 0.55 * Math.abs(dot(n, light)), back: n[2] < 0 };
      }).sort(function (a, b) { return a.z - b.z; });
      qs.forEach(function (q) {
        ctx.beginPath();
        q.r.forEach(function (p, i) { var X = cx + s * p[0], Y = cy - s * p[1]; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
        ctx.closePath();
        var g = Math.round(150 + 90 * q.sh);
        ctx.fillStyle = q.back && self.scene.surface.type === 'grid'
          ? 'rgb(' + Math.round(g * 0.80) + ',' + Math.round(g * 0.88) + ',' + Math.round(g * 0.97) + ')'
          : 'rgb(' + g + ',' + Math.round(g * 0.95) + ',' + Math.round(g * 0.86) + ')';
        ctx.globalAlpha = self.scene.surface.alpha || 1;
        ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(110,100,80,0.35)'; ctx.lineWidth = 0.5; ctx.stroke();
      });
    }
    lines(true); points(true);
  };

  /* ---------- charts ---------- */
  function niceTicks(lo, hi, n) {
    var span = hi - lo || 1, step = Math.pow(10, Math.floor(Math.log10(span / n))), err = span / n / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var out = []; for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-12; v += step) out.push(+v.toPrecision(12));
    return out;
  }
  function Chart(el, spec) {
    var W = Math.min(el.clientWidth || 640, 720), H = 300, m = { l: 62, r: 16, t: 14, b: 44 };
    var pts = spec.points, xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    var fy = spec.logy ? Math.log10 : function (v) { return v; };
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var y0 = Math.min.apply(null, ys.map(fy)), y1 = Math.max.apply(null, ys.map(fy));
    var px = (x1 - x0) * 0.04 || 0.5, py = (y1 - y0) * 0.08 || 0.1; x0 -= px; x1 += px; y0 -= py; y1 += py;
    function X(v) { return m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r); }
    function Y(v) { return H - m.b - (fy(v) - y0) / (y1 - y0) * (H - m.t - m.b); }
    var svg = ['<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" class="atlas-chart-svg" role="img" aria-label="' + (spec.alt || 'chart') + '">'];
    svg.push('<line x1="' + m.l + '" y1="' + (H - m.b) + '" x2="' + (W - m.r) + '" y2="' + (H - m.b) + '" class="ax"/>');
    svg.push('<line x1="' + m.l + '" y1="' + m.t + '" x2="' + m.l + '" y2="' + (H - m.b) + '" class="ax"/>');
    var xt = spec.xint ? niceTicks(Math.ceil(x0), Math.floor(x1), 8).filter(function (v) { return v === Math.round(v); }) : niceTicks(x0, x1, 8);
    xt.forEach(function (v) { svg.push('<text x="' + X(v) + '" y="' + (H - m.b + 16) + '" class="tk" text-anchor="middle">' + v + '</text>'); });
    var yt = spec.logy ? niceTicks(y0, y1, 5).map(function (e) { return Math.pow(10, e); }) : niceTicks(y0, y1, 6);
    yt.forEach(function (v) {
      svg.push('<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="grid"/>');
      svg.push('<text x="' + (m.l - 6) + '" y="' + (Y(v) + 4) + '" class="tk" text-anchor="end">' + (+v.toPrecision(4)) + '</text>');
    });
    if (spec.curveName === 'pairing') {
      spec.curve = []; for (var cx = 3; cx <= x1; cx += 0.25) spec.curve.push([cx, 3 / (2 * cx)]);
      spec.curveLabel = spec.curveLabel || 'lower bound 3/(2N)';
    }
    if (spec.curve) {
      var d = spec.curve.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(' ');
      svg.push('<path d="' + d + '" class="ref"/>');
      if (spec.curveLabel) { var e = spec.curve[spec.curve.length - 1]; svg.push('<text x="' + (X(e[0]) - 4) + '" y="' + (Y(e[1]) - 6) + '" class="tk" text-anchor="end">' + spec.curveLabel + '</text>'); }
    }
    pts.forEach(function (p) {
      var cls = 'pt lv' + (p.level == null ? 'x' : p.level);
      var dot = '<circle cx="' + X(p.x) + '" cy="' + Y(p.y) + '" r="5" class="' + cls + '"><title>' + (p.title || p.label || '') + '</title></circle>';
      if (p.label) dot += '<text x="' + (X(p.x) + 7) + '" y="' + (Y(p.y) - 6) + '" class="lb">' + p.label + '</text>';
      svg.push(p.href ? '<a href="' + p.href + '" tabindex="-1">' + dot + '</a>' : dot);  // the table below links the same entries for keyboard users
    });
    svg.push('<text x="' + ((m.l + W - m.r) / 2) + '" y="' + (H - 8) + '" class="axl" text-anchor="middle">' + (spec.xlabel || '') + '</text>');
    svg.push('<text transform="translate(14,' + ((m.t + H - m.b) / 2) + ') rotate(-90)" class="axl" text-anchor="middle">' + (spec.ylabel || '') + '</text>');
    svg.push('</svg>');
    el.innerHTML = svg.join('');
  }

  /* ---------- contact graphs (planar drawings; nodes can be dragged) ---------- */
  function Graph(el, spec) {
    var W = 520, H = 440, pad = 34, nodes = spec.nodes.map(function (p) { return [p[0], p[1]]; });
    var orig = nodes.map(function (p) { return [p[0], p[1]]; }), showW = false, showL = true;
    var ws = spec.edges.map(function (e) { return e[2] == null ? 1 : e[2]; }), wmax = Math.max.apply(null, ws.concat([1e-12]));
    var rat = (spec.rattlers || []).reduce(function (o, i) { o[i] = true; return o; }, {});
    function X(v) { return W / 2 + v * (W / 2 - pad); }
    function Y(v) { return H / 2 - v * (H / 2 - pad); }
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'atlas-graph-svg');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', spec.alt || 'contact graph with stresses');
    function mk(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
    var gFace = mk('g', {}), gE = mk('g', {}), gW = mk('g', { 'class': 'wts' }), gN = mk('g', {});
    svg.appendChild(gFace); svg.appendChild(gE); svg.appendChild(gW); svg.appendChild(gN);
    function render() {
      [gFace, gE, gW, gN].forEach(function (g) { while (g.firstChild) g.removeChild(g.firstChild); });
      if (spec.outer && spec.outer.length > 2) {
        var cxo = 0, cyo = 0; spec.outer.forEach(function (i) { cxo += nodes[i][0]; cyo += nodes[i][1]; });
        cxo /= spec.outer.length; cyo /= spec.outer.length;
        var ord = spec.outer.slice().sort(function (a, b) {
          return Math.atan2(nodes[a][1] - cyo, nodes[a][0] - cxo) - Math.atan2(nodes[b][1] - cyo, nodes[b][0] - cxo); });
        gFace.appendChild(mk('polygon', { points: ord.map(function (i) { return X(nodes[i][0]) + ',' + Y(nodes[i][1]); }).join(' '), 'class': 'face' }));
      }
      spec.edges.forEach(function (e, k) {
        var a = nodes[e[0]], b = nodes[e[1]], w = ws[k] / wmax;
        var ln = mk('line', { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), 'stroke-width': (0.8 + 4.2 * w).toFixed(2),
                               'class': w > 1e-6 ? 'edge' : 'edge zero' });
        var t = mk('title', {}); t.textContent = e[0] + '–' + e[1] + ': stress ' + (e[2] == null ? '' : (+e[2]).toFixed(4)); ln.appendChild(t);
        gE.appendChild(ln);
        if (showW && e[2] != null) {
          var tx = mk('text', { x: (X(a[0]) + X(b[0])) / 2, y: (Y(a[1]) + Y(b[1])) / 2 - 3, 'text-anchor': 'middle' });
          tx.textContent = (+e[2]).toFixed(3); gW.appendChild(tx);
        }
      });
      nodes.forEach(function (p, i) {
        var g = mk('g', { 'class': 'node' + (rat[i] ? ' rattler' : ''), 'data-i': i, transform: 'translate(' + X(p[0]) + ',' + Y(p[1]) + ')' });
        g.appendChild(mk('circle', { r: 7 }));
        if (showL) { var tx = mk('text', { y: 3.5, 'text-anchor': 'middle' }); tx.textContent = i; g.appendChild(tx); }
        gN.appendChild(g);
      });
    }
    var drag = null;
    function toLocal(ev) { var r = svg.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * W, (ev.clientY - r.top) / r.height * H]; }
    svg.addEventListener('pointerdown', function (ev) {
      var n = ev.target.closest && ev.target.closest('.node'); if (!n) return;
      drag = +n.getAttribute('data-i'); svg.setPointerCapture(ev.pointerId); ev.preventDefault();
    });
    svg.addEventListener('pointermove', function (ev) {
      if (drag === null) return; var q = toLocal(ev);
      nodes[drag] = [(q[0] - W / 2) / (W / 2 - pad), -(q[1] - H / 2) / (H / 2 - pad)]; render();
    });
    ['pointerup', 'pointercancel'].forEach(function (e) { svg.addEventListener(e, function () { drag = null; }); });
    var bar = document.createElement('div'); bar.className = 'atlas-viewer-bar';
    function btn(label, fn, on) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      if (on !== undefined) b.classList.toggle('on', on);
      b.addEventListener('click', function () { var st = fn(); if (st !== undefined) b.classList.toggle('on', st); render(); });
      bar.appendChild(b); return b;
    }
    btn('Reset', function () { nodes = orig.map(function (p) { return [p[0], p[1]]; }); });
    btn('Labels', function () { showL = !showL; return showL; }, true);
    btn('Stress values', function () { showW = !showW; return showW; }, false);
    el.appendChild(svg); el.appendChild(bar); render();
  }

  function json(el) { var s = el.querySelector('script[type="application/json"]'); return s ? JSON.parse(s.textContent) : null; }
  function boot() {
    document.querySelectorAll('[data-atlas-scene]').forEach(function (el) { var sc = json(el); if (sc) new View(el, sc); });
    document.querySelectorAll('[data-atlas-chart]').forEach(function (el) { var sp = json(el); if (sp) Chart(el, sp); });
    document.querySelectorAll('[data-atlas-graph]').forEach(function (el) { var sp = json(el); if (sp) Graph(el, sp); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.AtlasViewer = { View: View, Chart: Chart, Graph: Graph };
})();

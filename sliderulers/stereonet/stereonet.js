/* Stereonet trainer.
 *
 * Practise the stereonet: plot lines, planes and poles, read planes off the net, find the angle
 * between two planes and the line where they meet, and rotate tilted bedding back to horizontal.
 * Lower hemisphere, Wulff (equal-angle) or Schmidt (equal-area) net, a tracing overlay that turns
 * over a fixed net, as on paper. A linked Walleye view shows the same planes and lines on the
 * sphere: the bowl, the card and the pencil.
 *
 * Coordinates: geographic unit vectors [east, north, up]. A line points down (lower hemisphere).
 * Strike follows the right-hand rule: the dip direction is the strike plus 90 degrees.
 *
 * The maths (window.Stereonet, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  var D = Math.PI / 180;

  // ---------- vectors ----------
  function mod(a, n) { return ((a % n) + n) % n; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
  function lin(a, s, b, t) { return [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t]; }
  function neg(a) { return [-a[0], -a[1], -a[2]]; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  // the lower-hemisphere end of an axis
  function lower(v) { return v[2] > 1e-12 ? neg(v) : v.slice(); }

  // ---------- lines and planes ----------
  function line(trend, plunge) {
    var t = trend * D, p = plunge * D;
    return [Math.cos(p) * Math.sin(t), Math.cos(p) * Math.cos(t), -Math.sin(p)];
  }
  function toLine(v) {
    var w = lower(norm(v));
    var plunge = Math.asin(clamp(-w[2], -1, 1)) / D;
    var trend = Math.hypot(w[0], w[1]) < 1e-9 ? 0 : mod(Math.atan2(w[0], w[1]) / D, 360);
    return { trend: trend, plunge: plunge };
  }
  // pole (normal) of the plane with this strike and dip (right-hand rule)
  function pole(strike, dip) { return line(strike + 270, 90 - dip); }
  function poleFromDipDir(dipdir, dip) { return line(dipdir + 180, 90 - dip); }
  function planeOf(n) {
    var l = toLine(n), dipdir = mod(l.trend + 180, 360), dip = 90 - l.plunge;
    return { strike: mod(dipdir - 90, 360), dipdir: dipdir, dip: dip };
  }
  // the lower half of a plane's great circle, from strike end to the other end through the dip line
  function greatCircle(n, steps) {
    steps = steps || 96;
    var p = planeOf(n), s = line(p.strike, 0), d = line(p.dipdir, p.dip), out = [];
    for (var i = 0; i <= steps; i++) { var a = Math.PI * i / steps; out.push(lin(s, Math.cos(a), d, Math.sin(a))); }
    return out;
  }
  // the whole great circle (both hemispheres), for the 3D view
  function fullCircle(n, steps) {
    steps = steps || 144;
    var p = planeOf(n), s = line(p.strike, 0), d = line(p.dipdir, p.dip), out = [];
    for (var i = 0; i <= steps; i++) { var a = 2 * Math.PI * i / steps; out.push(lin(s, Math.cos(a), d, Math.sin(a))); }
    return out;
  }
  // Rodrigues: v turned by ang (radians) about the unit axis k, right-handed
  function rot(v, k, ang) {
    var c = Math.cos(ang), s = Math.sin(ang), kv = cross(k, v), kd = dot(k, v);
    return [v[0] * c + kv[0] * s + k[0] * kd * (1 - c), v[1] * c + kv[1] * s + k[1] * kd * (1 - c), v[2] * c + kv[2] * s + k[2] * kd * (1 - c)];
  }
  // angle between two axes (lines without a sense), 0..90
  function axial(a, b) { return Math.acos(clamp(Math.abs(dot(norm(a), norm(b))), 0, 1)) / D; }
  function angleBetweenPlanes(n1, n2) { return axial(n1, n2); }
  function intersection(n1, n2) { return lower(norm(cross(n1, n2))); }
  // points along the shorter great-circle arc from a to b (b's sign chosen so the arc is acute)
  function arc(a, b, steps) {
    steps = steps || 48;
    if (dot(a, b) < 0) b = neg(b);
    var w = Math.acos(clamp(dot(a, b), -1, 1)), out = [];
    if (w < 1e-9) return [a.slice(), b.slice()];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps, sa = Math.sin((1 - t) * w) / Math.sin(w), sb = Math.sin(t * w) / Math.sin(w);
      out.push(lin(a, sa, b, sb));
    }
    return out;
  }
  function rotationPath(v, k, ang, steps) {
    steps = steps || 60;
    var out = [];
    for (var i = 0; i <= steps; i++) out.push(rot(v, k, ang * i / steps));
    return out;
  }

  // ---------- projection (lower hemisphere, net radius R, screen y down) ----------
  function project(v, net, R) {
    var w = lower(norm(v)), k = net === 'schmidt' ? 1 / Math.sqrt(1 - w[2]) : 1 / (1 - w[2]);
    return [R * k * w[0], -R * k * w[1]];
  }
  function unproject(x, y, net, R) {
    var e = x / R, n = -y / R, r = Math.hypot(e, n);
    if (r < 1e-12) return [0, 0, -1];
    if (r > 1) { e /= r; n /= r; r = 1; }
    var th = net === 'schmidt' ? 2 * Math.asin(r / Math.SQRT2) : 2 * Math.atan(r), s = Math.sin(th) / r;
    return [e * s, n * s, -Math.cos(th)];
  }
  // a path of unit vectors as projected segments; a path that crosses the horizon re-enters opposite
  function projectPath(pts, net, R) {
    var segs = [], cur = [], prevUp = null;
    pts.forEach(function (v) {
      var up = v[2] > 1e-9;
      if (prevUp !== null && up !== prevUp && Math.abs(v[2]) > 1e-9) { if (cur.length > 1) segs.push(cur); cur = []; }
      cur.push(project(v, net, R)); prevUp = up;
    });
    if (cur.length > 1) segs.push(cur);
    return segs;
  }

  var SN = {
    mod: mod, dot: dot, cross: cross, norm: norm, lower: lower, line: line, toLine: toLine, pole: pole,
    poleFromDipDir: poleFromDipDir, planeOf: planeOf, greatCircle: greatCircle, fullCircle: fullCircle,
    rot: rot, axial: axial, angleBetweenPlanes: angleBetweenPlanes, intersection: intersection, arc: arc,
    rotationPath: rotationPath, project: project, unproject: unproject, projectPath: projectPath
  };
  if (typeof module === 'object' && module.exports) module.exports = SN;
  global.Stereonet = SN;
  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================

  var NSVG = 'http://www.w3.org/2000/svg';
  var R = 260;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, parent, text) {
    var e = document.createElementNS(NSVG, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function az(x) { return String(Math.round(mod(x, 360)) % 360).padStart(3, '0') + '°'; }
  function dg(x) { return Math.round(x) + '°'; }
  function fx(x) { return (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, '') + '°'; }
  function pathD(segs) {
    return segs.map(function (s) { return 'M' + s.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'); }).join('');
  }
  function storeGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } }

  // ---------- state ----------
  var S = {
    net: 'wulff', notation: 'strike', tol: 3, drill: 'line', turn: 0,
    ex: null, user: null, hints: 0, revealed: false, done: false, typedOpen: false,
    score: storeGet('stereonet-score') || {}, streak: 0, hover: null
  };

  function planeText(n) {
    var p = planeOf(n);
    return S.notation === 'strike' ? 'strike ' + az(p.strike) + ', dip ' + dg(p.dip)
      : 'dip ' + dg(p.dip) + ' toward ' + az(p.dipdir);
  }
  function lineText(v) { var l = toLine(v); return 'trend ' + az(l.trend) + ', plunge ' + dg(l.plunge); }
  function planeShort(n) {
    var p = planeOf(n);
    return S.notation === 'strike' ? az(p.strike) + '/' + dg(p.dip) : dg(p.dip) + '→' + az(p.dipdir);
  }
  function lineShort(v) { var l = toLine(v); return az(l.trend) + '/' + fx(l.plunge); }

  // ---------- drills ----------
  // Each make() returns an exercise: what is shown, how the answer is given (on the net or typed),
  // the answer, hints (functions, so they follow the notation) and what Show answer adds.
  function randomPlane(dmin, dmax) { return pole(ri(0, 359), ri(dmin, dmax)); }

  var DRILLS = {
    line: {
      name: 'Plot a line', blurb: 'From trend and plunge to a point.',
      make: function () {
        var v = line(ri(0, 359), ri(5, 80));
        return {
          answer: { kind: 'line', v: v }, by: 'net', input: 'point', show: [],
          prompt: function () { return 'Plot the line with <b>' + lineText(v) + '</b>.'; },
          hints: [
            function () { var t = toLine(v).trend; return 'Turn the overlay until its ' + az(t) + ' mark sits at the net’s north index, at the top. The line now lies along the net’s vertical diameter.'; },
            function () { return 'Count the plunge, ' + dg(toLine(v).plunge) + ', from the rim toward the centre along that diameter. The rim is horizontal (0°), the centre is straight down (90°); the small circles there are 2° apart, heavier every 10°.'; },
            function () { return 'Click there. You do not need to turn the overlay back: the mark is on the tracing, and turns with it.'; }
          ],
          reveal: [{ k: 'pt', v: v, c: 'ans', label: 'answer' }],
          explain: function () { return 'The line is at ' + lineShort(v) + '.'; }
        };
      }
    },
    plane: {
      name: 'Plot a plane', blurb: 'From strike and dip to a great circle.',
      make: function () {
        var n = randomPlane(10, 80), p = planeOf(n);
        return {
          answer: { kind: 'plane', v: n }, by: 'net', input: 'plane', show: [],
          prompt: function () { return 'Plot the plane with <b>' + planeText(n) + '</b>. Click its lowest point, the dip line; the great circle follows the pointer.'; },
          hints: [
            function () {
              return (S.notation === 'strike' ? 'By the right-hand rule the plane dips to the right of its strike: the dip direction is ' + az(p.strike) + ' + 90° = ' + az(p.dipdir) + '. ' : '') +
                'Turn the overlay until ' + az(p.dipdir) + ' sits at the net’s east, at the right.';
            },
            function () { return 'The plane is now one of the net’s meridians. Count the dip, ' + dg(p.dip) + ', in from the east rim along the horizontal diameter, and follow the meridian through that point.'; },
            function () { return 'The lowest point of that meridian is the dip line, ' + az(p.dipdir) + '/' + dg(p.dip) + '. Click it.'; }
          ],
          reveal: [{ k: 'plane', n: n, c: 'ans', dip: true }],
          explain: function () { return 'Its dip line is ' + az(p.dipdir) + '/' + dg(p.dip) + ' and its pole ' + lineShort(n) + '.'; }
        };
      }
    },
    pole: {
      name: 'Plot a pole', blurb: 'The pencil through the card.',
      make: function () {
        var n = randomPlane(10, 80), p = planeOf(n);
        return {
          answer: { kind: 'line', v: n }, by: 'net', input: 'point',
          show: [{ k: 'plane', n: n, c: 'a', label: 'A' }],
          prompt: function () { return 'Plot the pole to plane A, <b>' + planeText(n) + '</b>.'; },
          hints: [
            function () { return 'Picture the plane as a card through the centre of the bowl, and a pencil standing straight up from the card (its normal). Where the pencil meets the bowl is the pole. It is 90° from every point of the plane.'; },
            function () { return 'Turn the overlay until the dip direction, ' + az(p.dipdir) + ', is on the net’s horizontal diameter. The dip line is ' + dg(p.dip) + ' in from the rim; the pole is on the same diameter, 90° further on, across the centre.'; },
            function () { return 'Or count ' + dg(p.dip) + ' out from the centre on the side away from the dip. The pole trends ' + az(p.dipdir + 180) + ' and plunges 90° − ' + dg(p.dip) + ' = ' + dg(90 - p.dip) + '.'; }
          ],
          reveal: [{ k: 'diam', t: p.dipdir, c: 'faint' }, { k: 'pt', v: line(p.dipdir, p.dip), c: 'a', small: true }, { k: 'pt', v: n, c: 'ans', label: 'pole' }],
          explain: function () { return 'The pole is at ' + lineShort(n) + '.'; }
        };
      }
    },
    read: {
      name: 'Read a plane', blurb: 'From a great circle to strike and dip.',
      make: function () {
        var n = randomPlane(10, 85), p = planeOf(n);
        return {
          answer: { kind: 'plane', v: n }, by: 'typed', input: 'plane',
          show: [{ k: 'plane', n: n, c: 'a', label: 'A' }],
          prompt: function () { return 'What is the ' + (S.notation === 'strike' ? 'strike and dip' : 'dip and dip direction') + ' of plane A? Clicking the net draws a trial plane, if it helps.'; },
          hints: [
            function () { return 'Turn the overlay until plane A lies along one of the net’s meridians, with its ends at the net’s north and south.'; },
            function () { return 'Read the dip: count from the rim along the horizontal diameter to where plane A crosses it.'; },
            function () {
              return S.notation === 'strike'
                ? 'Read the strike on the overlay’s rim at one end of the plane: the end for which the plane dips to your right (right-hand rule).'
                : 'Read the dip direction on the overlay’s rim, straight out from the centre through the plane’s lowest point.';
            }
          ],
          reveal: [{ k: 'plane', n: n, c: 'ans', dip: true }],
          explain: function () { return 'Plane A is ' + planeText(n) + '.'; }
        };
      }
    },
    angle: {
      name: 'Angle between planes', blurb: 'Measured between the poles.',
      make: function () {
        var a, b, ang;
        do { a = randomPlane(15, 85); b = randomPlane(15, 85); ang = angleBetweenPlanes(a, b); } while (ang < 20 || ang > 88);
        return {
          answer: { kind: 'angle', value: ang }, by: 'typed', input: null,
          show: [{ k: 'plane', n: a, c: 'a', label: 'A' }, { k: 'plane', n: b, c: 'b', label: 'B' }],
          prompt: function () { return 'What is the angle between planes A (' + planeShort(a) + ') and B (' + planeShort(b) + ')? Give the acute angle.'; },
          hints: [
            function () { return 'The angle between two cards is the angle between their pencils: plot the pole of each plane.'; },
            function () { return 'Turn the overlay until both poles lie on the same meridian of the net.'; },
            function () { return 'Count the degrees between the two poles along that meridian, using the small circles. If the count passes the rim, carry on from the opposite side.'; }
          ],
          reveal: [
            { k: 'gc', n: intersection(a, b), c: 'faint', dash: true },
            { k: 'pt', v: a, c: 'a', label: 'pole A' }, { k: 'pt', v: b, c: 'b', label: 'pole B' },
            { k: 'path', pts: arc(a, b), c: 'ans' }
          ],
          explain: function () { return 'The poles are ' + fx(ang) + ' apart, so the planes meet at ' + fx(ang) + ' (and ' + fx(180 - ang) + ').'; }
        };
      }
    },
    meet: {
      name: 'Where planes meet', blurb: 'The line of intersection.',
      make: function () {
        var a, b, v;
        do { a = randomPlane(15, 85); b = randomPlane(15, 85); v = intersection(a, b); }
        while (angleBetweenPlanes(a, b) < 25 || toLine(v).plunge < 5);
        return {
          answer: { kind: 'line', v: v }, by: 'typed', input: 'point',
          show: [{ k: 'plane', n: a, c: 'a', label: 'A' }, { k: 'plane', n: b, c: 'b', label: 'B' }],
          prompt: function () { return 'Planes A (' + planeShort(a) + ') and B (' + planeShort(b) + ') meet in a line. What are its trend and plunge?'; },
          hints: [
            function () { return 'The line is where the two great circles cross: both cards contain it.'; },
            function () { return 'Turn the overlay until the crossing lies on the net’s vertical diameter.'; },
            function () { return 'Count the plunge from the rim to the crossing along that diameter. The trend is the overlay’s rim reading at the end of the diameter nearer the crossing.'; }
          ],
          reveal: [
            { k: 'gc', n: v, c: 'faint', dash: true }, { k: 'pt', v: a, c: 'a', small: true }, { k: 'pt', v: b, c: 'b', small: true },
            { k: 'pt', v: v, c: 'ans', label: 'line' }
          ],
          explain: function () { return 'They meet in ' + lineShort(v) + '. It is also the pole of the great circle through the two poles (dashed): the line is perpendicular to both pencils.'; }
        };
      }
    },
    rotate: {
      name: 'Restore bedding', blurb: 'Rotate about the strike.',
      make: function () {
        var s = ri(0, 359), d = ri(20, 70), n = pole(s, d), axis = line(s, 0);
        var sg = axial(rot([0, 0, -1], axis, d * D), n) < 1e-6 ? 1 : -1, ang = sg * d * D, orig, cur;
        do { orig = line(ri(0, 359), ri(10, 85)); cur = rot(orig, axis, ang); }
        while (axial(orig, axis) < 25 || toLine(lower(cur)).plunge < 4);
        cur = lower(cur);
        return {
          answer: { kind: 'line', v: orig }, by: 'net', input: 'point',
          show: [{ k: 'plane', n: n, c: 'a', label: 'A' }, { k: 'pt', v: cur, c: 'given', label: 'L' }],
          prompt: function () {
            return 'Bed A (' + planeShort(n) + ') was tilted about its strike. L (' + lineShort(cur) + ') was measured in the tilted bed, for example the pole to its cross-bedding. Rotate the bed back to horizontal: plot where L goes.';
          },
          hints: [
            function () { return 'Turn the overlay until the strike of A, ' + az(s) + ', sits at the net’s north index. Rotation about the strike is now rotation about the net’s north–south axis, and points slide along the small circles.'; },
            function () { return 'Restoring the bed moves its great circle out to the rim, and its pole (the pencil) to the centre: every point slides ' + dg(d) + ' along its small circle, in the direction that takes the pole to the centre.'; },
            function () { return 'Slide L ' + dg(d) + ' the same way along its own small circle. If it reaches the rim, it comes back in from the opposite side of the rim and carries on.'; }
          ],
          reveal: [
            { k: 'path', pts: rotationPath(n, axis, -ang), c: 'faint', dash: true },
            { k: 'pt', v: n, c: 'a', small: true, label: 'pole A' },
            { k: 'path', pts: rotationPath(cur, axis, -ang), c: 'ans', dash: true },
            { k: 'pt', v: orig, c: 'ans', label: 'L restored' }
          ],
          explain: function () { return 'L restored is ' + lineShort(orig) + '. The bed rotated ' + dg(d) + ' about its strike, ' + az(s) + '.'; }
        };
      }
    }
  };
  var ORDER = ['line', 'plane', 'pole', 'read', 'angle', 'meet', 'rotate'];

  // ---------- the net ----------
  var svg, gNet, gOver, gData;
  var COLORS = {
    a: 'var(--wy-scene-accent)', b: 'var(--wy-scene-up)', given: 'var(--wy-scene-plain)',
    user: 'var(--wy-ink)', ans: 'var(--sn-good)', faint: 'var(--wy-scene-muted)'
  };

  function drawNet() {
    while (gNet.firstChild) gNet.removeChild(gNet.firstChild);
    el('circle', { r: R, class: 'sn-face' }, gNet);
    var minor = [], major = [];
    for (var dlt = 2; dlt < 90; dlt += 2) {
      var bucket = dlt % 10 === 0 ? major : minor;
      bucket.push(pathD(projectPath(greatCircle(pole(0, dlt), 90), S.net, R)));
      bucket.push(pathD(projectPath(greatCircle(pole(180, dlt), 90), S.net, R)));
    }
    for (var b = 2; b < 180; b += 2) {
      if (b === 90) continue;
      var pts = [], cb = Math.cos(b * D), sb = Math.sin(b * D);
      for (var i = 0; i <= 90; i++) { var g = Math.PI * i / 90; pts.push([sb * Math.cos(g), cb, -sb * Math.sin(g)]); }
      (b % 10 === 0 ? major : minor).push(pathD(projectPath(pts, S.net, R)));
    }
    el('path', { d: minor.join(''), class: 'sn-grid-minor' }, gNet);
    el('path', { d: major.join('') + 'M' + -R + ' 0H' + R + 'M0 ' + -R + 'V' + R, class: 'sn-grid-major' }, gNet);
    el('circle', { r: R, class: 'sn-rim' }, gNet);
    el('polygon', { points: '0,' + (-R - 1) + ' -7,' + (-R - 13) + ' 7,' + (-R - 13), class: 'sn-index' }, gNet);
  }

  function rotP(p) { var t = S.turn * D, c = Math.cos(t), s = Math.sin(t); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; }
  function unrotP(p) { var t = -S.turn * D, c = Math.cos(t), s = Math.sin(t); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; }

  function text(str, p, cls, parent) {
    // labels stay upright: placed at the turned position, outside the turned group
    var q = rotP(p);
    return el('text', { x: q[0].toFixed(1), y: q[1].toFixed(1), class: cls }, parent, str);
  }

  function drawOverlay() {
    while (gOver.firstChild) gOver.removeChild(gOver.firstChild);
    var ticks = [], labels = el('g', {}, gOver);
    var g = el('g', { transform: 'rotate(' + S.turn + ')' }, gOver);
    for (var a = 0; a < 360; a += 5) {
      var big = a % 30 === 0, r1 = R + 2, r2 = R + (a % 10 === 0 ? 10 : 6), t = a * D;
      ticks.push('M' + (r1 * Math.sin(t)).toFixed(1) + ' ' + (-r1 * Math.cos(t)).toFixed(1) + 'L' + (r2 * Math.sin(t)).toFixed(1) + ' ' + (-r2 * Math.cos(t)).toFixed(1));
      if (big) text(a === 0 ? 'N' : String(a).padStart(3, '0'), [(R + 24) * Math.sin(t), -(R + 24) * Math.cos(t) + 4], a === 0 ? 'sn-north' : 'sn-deg', labels);
    }
    el('path', { d: ticks.join(''), class: 'sn-ticks' }, g);
    el('path', { d: 'M0 ' + (-R - 2) + 'L0 ' + (-R - 14), class: 'sn-north-tick' }, g);
    gData = el('g', { transform: 'rotate(' + S.turn + ')' }, gOver);
    var gLab = el('g', {}, gOver);
    var items = (S.ex ? S.ex.show : []).slice();
    if (S.user && S.user.v && S.ex.input) items.push(S.ex.input === 'plane' ? { k: 'plane', n: S.user.v, c: 'user', dash: true, dip: true } : { k: 'pt', v: S.user.v, c: 'user', mark: true });
    if (S.hover && S.ex && S.ex.input === 'plane' && !S.done) items.push({ k: 'plane', n: S.hover, c: 'user', ghost: true });
    if (S.revealed && S.ex) items = items.concat(S.ex.reveal);
    items.forEach(function (it) { drawItem(it, gData, gLab); });
    $('sn-turn').textContent = S.turn === 0 ? 'Overlay north is at the index.' :
      'Overlay turned ' + Math.abs(S.turn) + '° ' + (S.turn > 0 ? 'clockwise' : 'anticlockwise') + '.';
  }

  function drawItem(it, g, gl) {
    var col = COLORS[it.c] || COLORS.user;
    if (it.k === 'plane' || it.k === 'gc') {
      el('path', { d: pathD(projectPath(greatCircle(it.n), S.net, R)), stroke: col, class: 'sn-gc' + (it.dash ? ' is-dash' : '') + (it.ghost ? ' is-ghost' : '') }, g);
      if (it.dip) {
        var p = planeOf(it.n), q = project(line(p.dipdir, p.dip), S.net, R);
        el('circle', { cx: q[0], cy: q[1], r: 3.5, fill: col, class: it.ghost ? 'is-ghost' : null }, g);
      }
      if (it.label) {
        var pl = planeOf(it.n), ql = project(line(pl.strike, 0), S.net, R), qq = [ql[0] * 1.0, ql[1] * 1.0];
        // label just inside the rim at the strike end
        var lp = [qq[0] * 0.93, qq[1] * 0.93];
        var t = text(it.label, [lp[0], lp[1] + 5], 'sn-label', gl); t.setAttribute('fill', col);
      }
    } else if (it.k === 'pt') {
      var c = project(it.v, S.net, R);
      if (it.mark) {
        el('circle', { cx: c[0], cy: c[1], r: 8, stroke: col, class: 'sn-mark' }, g);
        el('path', { d: 'M' + (c[0] - 12) + ' ' + c[1] + 'h7m10 0h7M' + c[0] + ' ' + (c[1] - 12) + 'v7m0 10v7', stroke: col, class: 'sn-cross' }, g);
      } else {
        el('circle', { cx: c[0], cy: c[1], r: it.small ? 4 : 6, fill: col, class: 'sn-pt' }, g);
      }
      if (it.label) { var tl = text(it.label, [c[0] + 10, c[1] - 9], 'sn-plabel', gl); tl.setAttribute('fill', col); }
    } else if (it.k === 'path') {
      el('path', { d: pathD(projectPath(it.pts, S.net, R)), stroke: col, class: 'sn-path' + (it.dash ? ' is-dash' : '') }, g);
    } else if (it.k === 'diam') {
      var u = project(line(it.t, 0), S.net, R);
      el('path', { d: 'M' + (-u[0]) + ' ' + (-u[1]) + 'L' + u[0] + ' ' + u[1], stroke: col, class: 'sn-path is-dash' }, g);
    }
  }

  // ---------- the 3D view: bowl, card and pencil ----------
  var viewer = null, timer3d = 0;
  function wy(v) { return [v[0], v[2], -v[1]]; }   // [east, north, up] -> Walleye's [x, y up, z toward the viewer]
  function cssColor(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#2f7d4a'; }
  function scene3d() {
    var lines = [], meshes = [], pts = [], labels = [], good = cssColor('--sn-good');
    var tok = { a: 'accent', b: 'up', given: 'plain', user: 'ink', ans: good, faint: 'muted' };
    var horizon = []; for (var i = 0; i <= 96; i++) { var t = 2 * Math.PI * i / 96; horizon.push(wy([Math.sin(t), Math.cos(t), 0])); }
    lines.push({ pts: horizon, color: 'muted', width: 1.2 });
    [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(function (c) {
      var v = line(c[1], 0);
      lines.push({ pts: [wy(v), wy([v[0] * 1.1, v[1] * 1.1, 0])], color: c[0] === 'N' ? 'up' : 'muted', width: 2 });
      pts.push(wy([v[0] * 1.18, v[1] * 1.18, 0])); labels.push(c[0]);
    });
    function card(n, color, alpha, label) {
      var lowerHalf = greatCircle(n, 48), full = fullCircle(n, 96);
      lines.push({ pts: full.map(wy), color: color, width: 1, alpha: 0.35 });
      lines.push({ pts: lowerHalf.map(wy), color: color, width: 2.6 });
      var verts = [[0, 0, 0]].concat(full.slice(0, 96).map(wy)), faces = [];
      for (var k = 1; k <= 96; k++) faces.push([0, k, k === 96 ? 1 : k + 1]);
      meshes.push({ vertices: verts, faces: faces, color: color, back: color, alpha: alpha });
      // the pencil: the normal through the centre; its lower end touches the bowl at the pole
      var lo = lower(n);
      lines.push({ pts: [wy(neg(lo).map(function (x) { return x * 0.55; })), wy(lo)], color: color, tube: 0.02 });
      pts.push(wy(lo)); labels.push(label ? 'pole ' + label : '');
    }
    function stick(v, color, label) {
      var lo = lower(v);
      lines.push({ pts: [[0, 0, 0], wy(lo)], color: color, width: 2.4 });
      pts.push(wy(lo)); labels.push(label || '');
    }
    var items = (S.ex ? S.ex.show : []).slice();
    if (S.user && S.user.v && S.ex && S.ex.input) items.push(S.ex.input === 'plane' ? { k: 'plane', n: S.user.v, c: 'user' } : { k: 'pt', v: S.user.v, c: 'user', label: 'your mark' });
    if (S.revealed && S.ex) items = items.concat(S.ex.reveal);
    items.forEach(function (it) {
      var c = tok[it.c] || 'ink';
      if (it.k === 'plane') card(it.n, c, it.c === 'user' ? 0.12 : 0.22, it.label);
      else if (it.k === 'gc') lines.push({ pts: fullCircle(it.n, 96).map(wy), color: c, width: 1.2, alpha: 0.7 });
      else if (it.k === 'pt') stick(it.v, c, it.label);
      else if (it.k === 'path') lines.push({ pts: it.pts.map(wy), color: c, width: 2 });
      else if (it.k === 'diam') { var u = line(it.t, 0); lines.push({ pts: [wy(neg(u)), wy(u)], color: c, width: 1 }); }
    });
    return {
      version: 1, title: 'The same planes and lines in the bowl',
      alt: 'A sphere with its horizon circle. Each plane is a translucent card through the centre, with a pencil standing perpendicular to it; the pencil’s lower end, on the lower half of the sphere, is the plane’s pole.',
      caption: 'Each plane is a card through the centre of the bowl, and its pencil stands perpendicular to it. Where a card cuts the bowl is its great circle; where the pencil touches the bowl is its pole. Look straight down (“As on the net”) and the bowl is the net.',
      view: viewer ? viewer.getView() : { yaw: 25, pitch: 32, zoom: 1 },
      views: [{ name: 'As on the net', yaw: 0, pitch: 85, zoom: 1 }],
      guides: { axes: false, floor: false, sphere: 1 },
      bounds: { center: [0, 0, 0], radius: 1.2 },
      points: pts, pointStyle: { radius: 3.5, color: 'ink', labels: labels },
      lines: lines, mesh: meshes
    };
  }
  function schedule3d() {
    if (!viewer || timer3d) return;
    timer3d = setTimeout(function () { timer3d = 0; viewer.load(scene3d()); }, 120);
  }
  function mount3d() {
    var box = $('sn-3d');
    if (!window.Walleye) { box.hidden = true; $('sn-3d-missing').hidden = false; return; }
    viewer = window.Walleye.mount(box, scene3d(), { keys: 'stage' });
    var mo = new MutationObserver(schedule3d);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', schedule3d);
    }
  }

  function redraw() { drawOverlay(); schedule3d(); }

  // ---------- answers ----------
  function fieldsFor(kind) {
    if (kind === 'line') return [['trend', 'Trend', 0, 360], ['plunge', 'Plunge', 0, 90]];
    if (kind === 'plane') return S.notation === 'strike' ? [['strike', 'Strike', 0, 360], ['dip', 'Dip', 0, 90]] : [['dip', 'Dip', 0, 90], ['dipdir', 'Dip direction', 0, 360]];
    return [['angle', 'Angle', 0, 180]];
  }
  function buildForm() {
    var box = $('sn-fields'), kind = S.ex.answer.kind;
    while (box.firstChild) box.removeChild(box.firstChild);
    fieldsFor(kind).forEach(function (f) {
      var id = 'sn-f-' + f[0], lab = h('label', { for: id, class: 'sn-fieldlabel' }, f[1]);
      var inp = h('input', { id: id, type: 'number', inputmode: 'decimal', min: f[2], max: f[3], step: 'any', 'data-k': f[0], autocomplete: 'off' });
      var unit = h('span', { class: 'sn-unit', 'aria-hidden': 'true' }, '°');
      var wrap = h('span', { class: 'sn-fieldwrap' }); wrap.appendChild(lab); wrap.appendChild(inp); wrap.appendChild(unit);
      box.appendChild(wrap);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); check(); } });
    });
    var typed = S.ex.by === 'typed';
    $('sn-typed').hidden = !typed && !S.typedOpen;
    $('sn-typed-toggle').hidden = typed;
    $('sn-typed-toggle').setAttribute('aria-expanded', String(S.typedOpen));
    $('sn-typed-note').textContent = typed ? '' : 'Typing skips the net; use it if you cannot use the pointer.';
  }
  function readFields() {
    var out = {}, ok = true;
    fieldsFor(S.ex.answer.kind).forEach(function (f) {
      var inp = $('sn-f-' + f[0]), x = inp && inp.value.trim() !== '' ? Number(inp.value) : NaN;
      if (!isFinite(x)) ok = false; out[f[0]] = x;
    });
    return ok ? out : null;
  }
  function typedVector(f) {
    var k = S.ex.answer.kind;
    if (k === 'line') return line(f.trend, f.plunge);
    if (k === 'plane') return S.notation === 'strike' ? pole(f.strike, f.dip) : poleFromDipDir(f.dipdir, f.dip);
    return null;
  }

  function setStatus(msg, cls) { var s = $('sn-status'); s.innerHTML = msg; s.className = 'sn-status' + (cls ? ' ' + cls : ''); }

  function check() {
    if (!S.ex || S.done) return;
    var a = S.ex.answer, useTyped = S.ex.by === 'typed' || (S.typedOpen && readFields()), err, mine, msg = '';
    if (a.kind === 'angle') {
      var f = readFields();
      if (!f) { setStatus('Type the angle first.', 'warn'); return; }
      var x = f.angle, e1 = Math.abs(x - a.value), e2 = Math.abs(x - (180 - a.value));
      err = Math.min(e1, e2);
      if (err <= S.tol) {
        msg = e2 < e1 ? 'That is the obtuse angle, which is also right; geologists usually quote the acute one, ' + fx(a.value) + '.' : '';
        return finish(true, 'Right: the angle is ' + fx(a.value) + '; you were ' + fx(err) + ' off. ' + msg);
      }
      return miss('Not yet: you are ' + fx(err) + ' off.');
    }
    if (useTyped) {
      var ff = readFields();
      if (!ff) { setStatus('Fill in both values first.', 'warn'); return; }
      mine = typedVector(ff);
    } else {
      if (!S.user || !S.user.v) { setStatus('Click the net to place your answer first.', 'warn'); return; }
      mine = S.user.v;
    }
    err = axial(mine, a.v);
    if (err <= S.tol) return finish(true, 'Right: ' + fx(err) + ' off. ' + S.ex.explain());
    miss('Not yet: ' + fx(err) + ' off. ' + diagnose(mine, useTyped));
  }
  function diagnose(mine, typed) {
    var a = S.ex.answer, tol = Math.max(S.tol, 4);
    if (a.kind === 'plane') {
      var p = planeOf(a.v);
      if (typed && S.notation === 'strike') {
        var f = readFields();
        if (f && axial(pole(f.strike + 180, f.dip), a.v) <= tol) return 'Your strike is 180° off. By the right-hand rule the plane dips to the right as you face along the strike.';
        if (f && axial(pole(f.dip, f.strike), a.v) <= tol) return 'Strike and dip are swapped.';
      }
      if (axial(mine, line(p.dipdir, p.dip)) <= tol) return 'You plotted the plane’s dip line as its pole.';
    }
    if (a.kind === 'line') {
      var l = toLine(a.v), m = toLine(mine);
      if (axial(mine, line(l.trend + 180, l.plunge)) <= tol) return 'The plunge is right but the trend is 180° off: the line points the other way.';
      if (axial(mine, line(l.trend, 90 - l.plunge)) <= tol) return 'The trend is right, but you counted the plunge from the centre. Count from the rim: the rim is horizontal, the centre straight down.';
      if (S.drill === 'pole' || S.ex.isPole) {
        var pp = planeOf(a.v);
        if (axial(mine, line(pp.dipdir, pp.dip)) <= tol) return 'That is the dip line. The pole is 90° from it, across the centre.';
      }
      if (Math.abs(m.plunge - l.plunge) <= tol) return 'The plunge is about right; check the trend.';
      if (Math.abs(((m.trend - l.trend + 540) % 360) - 180) <= tol) return 'The trend is about right; check the plunge.';
    }
    return S.hints < S.ex.hints.length ? 'A hint may help.' : '';
  }
  function miss(msg) { S.tries++; setStatus(msg, 'warn'); }
  function finish(right, msg) {
    S.done = true; S.revealed = true;
    var sc = S.score[S.ex.drill] || { right: 0, done: 0 };
    sc.done++; if (right && S.tries === 0 && !S.peeked) sc.right++;
    S.score[S.ex.drill] = sc; storeSet('stereonet-score', S.score);
    if (right && S.tries === 0 && !S.peeked) S.streak++; else S.streak = 0;
    setStatus(msg, right ? 'good' : '');
    updateButtons(); updateScore(); redraw();
    $('sn-next').focus({ preventScroll: true });
  }
  function reveal() {
    if (!S.ex || S.done) return;
    S.peeked = true;
    finish(false, 'Answer shown in green. ' + S.ex.explain());
  }
  function hint() {
    if (!S.ex || S.hints >= S.ex.hints.length) return;
    S.hints++; S.peeked = S.peeked || false;
    renderHints();
  }
  function renderHints() {
    var ol = $('sn-hints');
    while (ol.firstChild) ol.removeChild(ol.firstChild);
    for (var i = 0; i < S.hints; i++) ol.appendChild(h('li', {}, S.ex.hints[i]()));
    ol.hidden = S.hints === 0;
    $('sn-hint').disabled = S.done || S.hints >= S.ex.hints.length;
    $('sn-hint').textContent = S.hints === 0 ? 'Hint' : S.hints < S.ex.hints.length ? 'Another hint' : 'No more hints';
  }
  function updateButtons() {
    $('sn-check').disabled = S.done; $('sn-show').disabled = S.done;
    $('sn-hint').disabled = S.done || S.hints >= S.ex.hints.length;
  }
  function updateScore() {
    var sc = S.score[S.ex.drill] || { right: 0, done: 0 }, tot = { right: 0, done: 0 };
    ORDER.forEach(function (k) { var s = S.score[k]; if (s) { tot.right += s.right; tot.done += s.done; } });
    $('sn-score').textContent = DRILLS[S.ex.drill].name + ': ' + sc.right + ' of ' + sc.done + ' right first time. All drills: ' + tot.right + ' of ' + tot.done + '.' + (S.streak > 1 ? ' Streak: ' + S.streak + '.' : '');
  }

  function newExercise() {
    var key = S.drill === 'mixed' ? ORDER[ri(0, ORDER.length - 1)] : S.drill;
    S.ex = DRILLS[key].make(); S.ex.drill = key;
    S.user = null; S.hover = null; S.hints = 0; S.tries = 0; S.peeked = false; S.revealed = false; S.done = false;
    renderPrompt(); buildForm(); renderHints(); updateButtons(); updateScore();
    setStatus(S.ex.by === 'net' ? 'Click the net to place your answer, then Check.' : 'Type your answer, then Check.', '');
    redraw();
  }
  function renderPrompt() {
    $('sn-drill-name').textContent = DRILLS[S.ex.drill].name + (S.drill === 'mixed' ? ' (mixed)' : '');
    $('sn-prompt').innerHTML = S.ex.prompt();
  }

  // ---------- pointer and keys on the net ----------
  function svgPoint(e) {
    var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    var q = p.matrixTransform(svg.getScreenCTM().inverse()); return [q.x, q.y];
  }
  function fromScreen(p) {
    var q = unrotP(p), v = unproject(q[0], q[1], S.net, R);
    if (S.ex.input === 'plane') { var l = toLine(v); return poleFromDipDir(l.trend, l.plunge); }
    return v;
  }
  function setTurn(t) { S.turn = Math.round(((t % 360) + 540) % 360 - 180); drawOverlay(); }
  function bindNet() {
    var drag = null;
    svg.addEventListener('pointerdown', function (e) {
      var p = svgPoint(e), r = Math.hypot(p[0], p[1]);
      if (r > R + 1) drag = { kind: 'turn', a0: Math.atan2(p[0], -p[1]), t0: S.turn };
      else if (S.ex && S.ex.input && !S.done) { drag = { kind: 'place' }; S.user = { v: fromScreen(p) }; S.hover = null; redraw(); }
      else return;
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      e.preventDefault();
    });
    svg.addEventListener('pointermove', function (e) {
      var p = svgPoint(e);
      if (drag && drag.kind === 'turn') { var a = Math.atan2(p[0], -p[1]); setTurn(drag.t0 + (a - drag.a0) / D); return; }
      if (drag && drag.kind === 'place') { S.user = { v: fromScreen(p) }; redraw(); return; }
      if (e.pointerType === 'mouse' && S.ex && S.ex.input === 'plane' && !S.done && Math.hypot(p[0], p[1]) <= R) { S.hover = fromScreen(p); drawOverlay(); }
      else if (S.hover) { S.hover = null; drawOverlay(); }
      svg.style.cursor = Math.hypot(p[0], p[1]) > R + 1 ? 'grab' : (S.ex && S.ex.input && !S.done ? 'crosshair' : 'default');
    });
    function end() { drag = null; }
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('pointerleave', function () { if (S.hover) { S.hover = null; drawOverlay(); } });
    svg.addEventListener('keydown', function (e) {
      var k = e.key, big = e.shiftKey ? 10 : 1;
      if (k === '[' || k === ']') { setTurn(S.turn + (k === ']' ? big : -big)); e.preventDefault(); return; }
      if (k === 'Enter') { check(); e.preventDefault(); return; }
      if (!S.ex || !S.ex.input || S.done) return;
      var dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (!dirs[k]) return;
      e.preventDefault();
      var cur = S.user && S.user.v ? S.user.v : poleFromDipDir(0, 45), l;
      if (S.ex.input === 'plane') { var pl = planeOf(cur); l = { trend: pl.dipdir, plunge: pl.dip }; } else l = toLine(cur);
      l.trend = mod(l.trend + dirs[k][0] * big, 360); l.plunge = clamp(l.plunge + dirs[k][1] * big, 0, 90);
      S.user = { v: S.ex.input === 'plane' ? poleFromDipDir(l.trend, l.plunge) : line(l.trend, l.plunge) };
      redraw();
    });
  }

  // ---------- settings and the address ----------
  function writeQuery() {
    try {
      var q = new URLSearchParams(location.search);
      q.set('drill', S.drill); q.set('net', S.net); q.set('notation', S.notation);
      history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash);
    } catch (e) { /* file:// or sandboxed */ }
  }
  function readQuery() {
    var q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
    var d = q.get('drill'); if (d && (DRILLS[d] || d === 'mixed')) S.drill = d;
    var n = q.get('net'); if (n === 'wulff' || n === 'schmidt') S.net = n;
    var o = q.get('notation'); if (o === 'strike' || o === 'dipdir') S.notation = o;
    var saved = storeGet('stereonet-settings');
    if (saved && !q.get('net') && (saved.net === 'wulff' || saved.net === 'schmidt')) S.net = saved.net;
    if (saved && !q.get('notation') && (saved.notation === 'strike' || saved.notation === 'dipdir')) S.notation = saved.notation;
    if (saved && [2, 3, 5].indexOf(saved.tol) >= 0) S.tol = saved.tol;
  }
  function saveSettings() { storeSet('stereonet-settings', { net: S.net, notation: S.notation, tol: S.tol }); writeQuery(); }

  function buildDrillPicker() {
    var box = $('sn-drills');
    ORDER.concat(['mixed']).forEach(function (k) {
      var b = h('button', { type: 'button', class: 'wy-btn sn-drill', 'data-drill': k, 'aria-pressed': String(S.drill === k) });
      b.appendChild(h('span', { class: 'sn-drill-t' }, k === 'mixed' ? 'Mixed' : DRILLS[k].name));
      b.appendChild(h('span', { class: 'sn-drill-b' }, k === 'mixed' ? 'Any of them, at random.' : DRILLS[k].blurb));
      b.addEventListener('click', function () {
        S.drill = k;
        box.querySelectorAll('.sn-drill').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        writeQuery(); newExercise();
      });
      box.appendChild(b);
    });
  }

  function init() {
    svg = $('sn-net');
    gNet = el('g', {}, svg); gOver = el('g', {}, svg);
    readQuery();
    $('sn-netkind').value = S.net; $('sn-notation').value = S.notation; $('sn-tol').value = String(S.tol);
    drawNet(); buildDrillPicker(); bindNet();
    $('sn-netkind').addEventListener('change', function () { S.net = this.value; saveSettings(); drawNet(); drawOverlay(); });
    $('sn-notation').addEventListener('change', function () { S.notation = this.value; saveSettings(); renderPrompt(); buildForm(); renderHints(); });
    $('sn-tol').addEventListener('change', function () { S.tol = Number(this.value); saveSettings(); });
    $('sn-check').addEventListener('click', check);
    $('sn-hint').addEventListener('click', hint);
    $('sn-show').addEventListener('click', reveal);
    $('sn-next').addEventListener('click', newExercise);
    $('sn-typed-toggle').addEventListener('click', function () {
      S.typedOpen = !S.typedOpen; $('sn-typed').hidden = !S.typedOpen; this.setAttribute('aria-expanded', String(S.typedOpen));
      if (S.typedOpen) { var f = $('sn-fields').querySelector('input'); if (f) f.focus(); }
    });
    document.querySelectorAll('[data-turn]').forEach(function (b) {
      b.addEventListener('click', function () { var t = b.getAttribute('data-turn'); setTurn(t === '0' ? 0 : S.turn + Number(t)); });
    });
    $('sn-reset-score').addEventListener('click', function () { S.score = {}; S.streak = 0; storeSet('stereonet-score', S.score); updateScore(); });
    writeQuery();
    newExercise();
    mount3d();
    // for tests and the console
    global.StereonetTrainer = { state: S, drills: DRILLS, newExercise: newExercise, check: check, redraw: redraw, viewer: function () { return viewer; } };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);

/* Counting on the hands.
 *
 * Three plates:
 *   1. Finger binary: each finger is a bit, so two hands count to 1023.
 *   2. Finger multiplication: the old rule for 6 to 10 (raised fingers are tens, the folded
 *      ones multiply for the units), and the nines.
 *   3. Finger bones: the thumb counts the twelve bones of the other four fingers, and the other
 *      hand keeps the dozens: five dozens make sixty.
 *
 * The maths (window.Hands, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  // ---------- finger binary ----------
  function toBits(n, k) { var b = []; for (var i = 0; i < k; i++) b.push((n >> i) & 1); return b; } // least significant first
  function fromBits(b) { return b.reduce(function (s, x, i) { return s + (x << i); }, 0); }

  // ---------- finger multiplication ----------
  // a = 5 + x and b = 5 + y with x, y from 1 to 5: raise x fingers on one hand and y on the other.
  // Raised fingers count ten each; the folded ones, 5 - x and 5 - y, multiply for the units.
  // 10(x + y) + (5 - x)(5 - y) = 25 + 5x + 5y + xy = (5 + x)(5 + y).
  function fingerMult(a, b) {
    if (a < 6 || a > 10 || b < 6 || b > 10) return null;
    var x = a - 5, y = b - 5, tens = x + y, down = [5 - x, 5 - y], units = down[0] * down[1];
    return { up: [x, y], down: down, tens: tens, units: units, product: 10 * tens + units };
  }
  // The nines: fold finger n (counting from the left); the fingers to its left are tens, to its right units.
  function nines(n) { if (n < 1 || n > 10) return null; return { left: n - 1, right: 10 - n, product: 10 * (n - 1) + (10 - n) }; }

  // ---------- finger bones ----------
  // n from 0 to 60: d dozens kept on the other hand, r bones on this one.
  function bones(n) { return { dozens: Math.floor(n / 12), r: n % 12 }; }
  // bone r (1 to 12) as a finger (0 index ... 3 little) and a joint (0 base, 1 middle, 2 tip)
  function boneAt(r) { if (r < 1 || r > 12) return null; return { finger: Math.floor((r - 1) / 3), joint: (r - 1) % 3 }; }

  var HA = { toBits: toBits, fromBits: fromBits, fingerMult: fingerMult, nines: nines, bones: bones, boneAt: boneAt };
  global.Hands = HA;
  if (typeof module === 'object' && module.exports) module.exports = HA;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }
  var FINGER = ['thumb', 'index finger', 'middle finger', 'ring finger', 'little finger'];

  // A hand seen from the back, fingers up. (ox, oy) is the palm's top-left; the palm is 150 wide.
  // Raised fingers are drawn behind the palm, folded ones (the knuckles) in front of it.
  // Unmirrored the thumb is on the left (a right hand); mirrored, on the right (a left hand).
  // f[i] for i = 0 thumb ... 4 little: { up, cls }. Returns each finger's base x, tip point and element.
  var LEN = [66, 88, 98, 92, 72], FOLD = 20, PW = 150, PH = 118;
  function hand(svg, ox, oy, mirror, f) {
    var back = E('g', {}, svg), g = E('g', {}, svg), front = E('g', {}, svg), out = [];
    var X = function (x, w) { return mirror ? ox + PW - (x - ox) - (w || 0) : x; };
    E('rect', { x: ox, y: oy, width: PW, height: PH, rx: 30, class: 'palm' }, g);
    var layer = function (up) { return up ? back : front; };
    // thumb, tilted out from the palm's side
    var len0 = f[0].up ? LEN[0] : FOLD + 6, px = X(ox + 6), py = oy + 74, ang = mirror ? 32 : -32;
    var th = E('rect', { x: px - 14, y: py - len0, width: 28, height: len0 + 8, rx: 13, class: 'finger' + (f[0].up ? ' up' : '') + (f[0].cls ? ' ' + f[0].cls : ''), transform: 'rotate(' + ang + ' ' + px + ' ' + py + ')' }, layer(f[0].up));
    var rad = ang * Math.PI / 180;
    out.push({ el: th, base: px, tip: [px + Math.sin(rad) * (len0 - 10), py - Math.cos(rad) * (len0 - 10)] });
    for (var i = 1; i <= 4; i++) {
      var len = f[i].up ? LEN[i] : FOLD, x = X(ox + 30 + (i - 1) * 30, 28), yT = oy + 8 - len;
      var el = E('rect', { x: x, y: yT, width: 28, height: len + 14, rx: 13, class: 'finger' + (f[i].up ? ' up' : '') + (f[i].cls ? ' ' + f[i].cls : '') }, layer(f[i].up));
      out.push({ el: el, base: x + 14, tip: [x + 14, yT + 12], top: yT, len: len });
    }
    return out;
  }

  // ---------- plate 1: finger binary ----------
  // Left to right the fingers read like a binary numeral: left little finger 512 ... right little finger 1.
  var fb = { n: 37 };
  function drawBinary() {
    var svg = $('fb-svg'); svg.innerHTML = '';
    var b = toBits(fb.n, 10), L = [], R = [];
    // left hand: thumb 32, index 64, middle 128, ring 256, little 512; right: thumb 16, index 8, ..., little 1
    for (var i = 0; i < 5; i++) { L.push({ up: b[5 + i] }); R.push({ up: b[4 - i] }); }
    var hl = hand(svg, 40, 140, true, L), hr = hand(svg, 334, 140, false, R);
    function wire(h, side) {
      h.forEach(function (fi, i) {
        var bit = side === 'L' ? 5 + i : 4 - i, v = 1 << bit, on = (fb.n >> bit) & 1;
        fi.el.setAttribute('tabindex', '0'); fi.el.setAttribute('role', 'button');
        fi.el.setAttribute('aria-label', (side === 'L' ? 'Left ' : 'Right ') + FINGER[i] + ', worth ' + v);
        fi.el.setAttribute('aria-pressed', on ? 'true' : 'false');
        var label = fi.el.getAttribute('aria-label');
        var flip = function () { fb.n ^= v; $('fb-n').value = fb.n; drawBinary(); };
        fi.el.addEventListener('click', flip);
        fi.el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); var again = document.querySelector('#fb-svg [aria-label="' + label + '"]'); if (again) again.focus(); } });
        T(String(v), { x: fi.base, y: 292, 'text-anchor': 'middle', class: 'tl val' + (on ? ' on' : ''), 'font-size': 16 }, svg);
      });
    }
    wire(hl, 'L'); wire(hr, 'R');
    T('left hand', { x: 115, y: 318, 'text-anchor': 'middle', class: 'tm', 'font-size': 14 }, svg);
    T('right hand', { x: 409, y: 318, 'text-anchor': 'middle', class: 'tm', 'font-size': 14 }, svg);
    var parts = []; for (var k = 9; k >= 0; k--) if ((fb.n >> k) & 1) parts.push(1 << k);
    $('fb-read').innerHTML = '<span class="big">' + fb.n + '</span> = <b>' + b.slice().reverse().join('') + '</b> in binary<br><span class="small">' + (parts.length ? 'Raised: ' + parts.join(' + ') + ' = ' + fb.n + '.' : 'No fingers raised: 0.') + '</span>';
  }

  // ---------- plate 2: finger multiplication ----------
  var fm = { mode: 'six', a: 7, b: 8, n: 4 };
  function drawMult() {
    var svg = $('fm-svg'), read = $('fm-read'); svg.innerHTML = '';
    $('fm-six').hidden = fm.mode !== 'six'; $('fm-nine').hidden = fm.mode !== 'nine';
    if (fm.mode === 'six') {
      var r = fingerMult(fm.a, fm.b);
      // raise x fingers (thumb first) on the left hand, y on the right; the folded ones are shaded
      var L = [], R = [];
      for (var i = 0; i < 5; i++) { L.push({ up: i < r.up[0], cls: i < r.up[0] ? 'ten' : 'unit' }); R.push({ up: i < r.up[1], cls: i < r.up[1] ? 'ten' : 'unit' }); }
      hand(svg, 40, 140, true, L); hand(svg, 334, 140, false, R);
      T('a = ' + fm.a + ': ' + r.up[0] + ' up, ' + r.down[0] + ' down', { x: 115, y: 292, 'text-anchor': 'middle', class: 'tl', 'font-size': 16 }, svg);
      T('b = ' + fm.b + ': ' + r.up[1] + ' up, ' + r.down[1] + ' down', { x: 409, y: 292, 'text-anchor': 'middle', class: 'tl', 'font-size': 16 }, svg);
      read.innerHTML = '<span class="big">' + fm.a + ' × ' + fm.b + ' = ' + r.product + '</span><br><span class="small">Raised fingers: ' + r.up[0] + ' + ' + r.up[1] + ' = ' + r.tens + ' tens. Folded fingers: ' + r.down[0] + ' × ' + r.down[1] + ' = ' + r.units + ' units. ' + r.tens + ' × 10 + ' + r.units + ' = ' + r.product + '.</span>';
    } else {
      var q = nines(fm.n), L2 = [], R2 = [];
      // ten fingers left to right: left little ... left thumb, right thumb ... right little
      for (var j = 0; j < 5; j++) { var posL = 4 - j, posR = 5 + j; L2.push({ up: posL + 1 !== fm.n, cls: posL + 1 < fm.n ? 'ten' : posL + 1 > fm.n ? 'unit' : '' }); R2.push({ up: posR + 1 !== fm.n, cls: posR + 1 < fm.n ? 'ten' : posR + 1 > fm.n ? 'unit' : '' }); }
      var hl = hand(svg, 40, 140, true, L2), hr = hand(svg, 334, 140, false, R2);
      var all = hl.slice().reverse().concat(hr);
      all.forEach(function (fi, k) { T(String(k + 1), { x: fi.base, y: 292, 'text-anchor': 'middle', class: 'tl val' + (k + 1 === fm.n ? ' on' : ''), 'font-size': 16 }, svg); });
      read.innerHTML = '<span class="big">9 × ' + fm.n + ' = ' + q.product + '</span><br><span class="small">Fold finger ' + fm.n + '. ' + q.left + ' finger' + (q.left === 1 ? '' : 's') + ' to its left are tens, ' + q.right + ' to its right are units: ' + q.left + ' × 10 + ' + q.right + ' = ' + q.product + '.</span>';
    }
  }

  // ---------- plate 3: finger bones ----------
  var ph = { n: 29 };
  function drawBones() {
    var svg = $('ph-svg'); svg.innerHTML = '';
    var r = bones(ph.n), at = boneAt(r.r);
    // left hand: one finger raised for each dozen done, thumb first
    var L = []; for (var i = 0; i < 5; i++) L.push({ up: i < r.dozens, cls: i < r.dozens ? 'ten' : '' });
    var hl = hand(svg, 40, 150, true, L);
    // right hand: all fingers up, each split into three bones; the thumb points to the current bone
    var R = []; for (var k = 0; k < 5; k++) R.push({ up: true });
    var hr = hand(svg, 334, 150, false, R);
    for (var f = 1; f <= 4; f++) {
      var fi = hr[f], seg = (fi.len - 8) / 3;
      for (var j = 1; j < 3; j++) E('line', { x1: fi.base - 13, x2: fi.base + 13, y1: fi.top + j * seg, y2: fi.top + j * seg, class: 'crease' }, svg);
      for (var jj = 0; jj < 3; jj++) {
        var count = (f - 1) * 3 + jj + 1, cy = fi.top + (2 - jj) * seg + seg / 2;
        var here = at && at.finger === f - 1 && at.joint === jj, done = count <= r.r;
        E('circle', { cx: fi.base, cy: cy, r: here ? 12 : 9.5, class: 'bone' + (done ? ' done' : '') + (here ? ' here' : '') }, svg);
        T(String(count), { x: fi.base, y: cy + 4.5, 'text-anchor': 'middle', class: 'bn' + (done ? ' done' : ''), 'font-size': 12 }, svg);
      }
    }
    T(r.dozens + ' dozen' + (r.dozens === 1 ? '' : 's'), { x: 115, y: 302, 'text-anchor': 'middle', class: 'tl', 'font-size': 16 }, svg);
    T(r.r + ' bone' + (r.r === 1 ? '' : 's'), { x: 409, y: 302, 'text-anchor': 'middle', class: 'tl', 'font-size': 16 }, svg);
    $('ph-no').value = ph.n;
    $('ph-read').innerHTML = '<span class="big">' + ph.n + ' = 12 × ' + r.dozens + ' + ' + r.r + '</span><br><span class="small">' +
      (r.r ? 'The right thumb is on bone ' + r.r + ' (the ' + ['base', 'middle', 'tip'][at.joint] + ' of the ' + FINGER[at.finger + 1] + ').' : 'The right thumb is resting: a dozen has just been passed to the other hand.') +
      ' The left hand has ' + r.dozens + ' finger' + (r.dozens === 1 ? '' : 's') + ' up for the dozens.' + (ph.n === 60 ? ' Both hands are full: sixty.' : '') + '</span>';
  }

  // ---------- plates and start-up ----------
  var names = ['binary', 'multiply', 'bones'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'binary';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function start() {
    $('fb-n').value = fb.n;
    $('fb-n').addEventListener('input', function () { var v = Math.round(+$('fb-n').value); if (v >= 0 && v <= 1023) { fb.n = v; drawBinary(); } });
    drawBinary();
    $('fm-mode').addEventListener('change', function () { fm.mode = $('fm-mode').value; drawMult(); });
    $('fm-a').addEventListener('change', function () { fm.a = +$('fm-a').value; drawMult(); });
    $('fm-b').addEventListener('change', function () { fm.b = +$('fm-b').value; drawMult(); });
    $('fm-n').addEventListener('change', function () { fm.n = +$('fm-n').value; drawMult(); });
    drawMult();
    $('ph-n').addEventListener('input', function () { ph.n = +$('ph-n').value; drawBones(); });
    $('ph-step').addEventListener('click', function () { ph.n = (ph.n + 1) % 61; $('ph-n').value = ph.n; drawBones(); });
    drawBones();
    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.t); try { history.replaceState(null, '', '#' + b.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

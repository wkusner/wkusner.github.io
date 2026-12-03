/* Cipher disk and slide.
 *
 * Three plates:
 *   1. The cipher disk: an inner alphabet that turns inside an outer one. Fixed, it is a Caesar
 *      shift; turned every few letters, as Alberti proposed in 1467, it is a polyalphabetic cipher.
 *   2. The slide: a sliding alphabet set by each letter of a key word in turn (the Vigenère cipher,
 *      done on a Saint-Cyr slide).
 *   3. Breaking a shift: slide the English letter frequencies along the ciphertext's until they fit.
 *
 * The maths (window.Cipher, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // Letter frequencies of English text, per cent (Lewand, Cryptological Mathematics, 2000).
  var ENGLISH = [8.167, 1.492, 2.782, 4.253, 12.702, 2.228, 2.015, 6.094, 6.966, 0.153, 0.772, 4.025, 2.406,
    6.749, 7.507, 1.929, 0.095, 5.987, 6.327, 9.056, 2.758, 0.978, 2.360, 0.150, 1.974, 0.074];
  function mod(a, n) { return ((a % n) + n) % n; }
  function idx(ch) { return A.indexOf(ch.toUpperCase()); }

  // Shift each letter by the key for its letter count; keep case, pass other characters through.
  function shiftBy(text, keyAt) {
    var out = '', n = 0;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i], j = idx(ch);
      if (j < 0) { out += ch; continue; }
      var c = A[mod(j + keyAt(n), 26)]; n++;
      out += ch === ch.toLowerCase() ? c.toLowerCase() : c;
    }
    return out;
  }
  function caesar(text, k) { return shiftBy(text, function () { return k; }); }
  // Alberti's way: start at shift k0 and turn the disk by `step` after every `every` letters.
  function alberti(text, k0, step, every) { return shiftBy(text, function (n) { return k0 + step * Math.floor(n / every); }); }
  function alberti_decode(text, k0, step, every) { return shiftBy(text, function (n) { return -(k0 + step * Math.floor(n / every)); }); }
  function keyShifts(key) { return (String(key).toUpperCase().match(/[A-Z]/g) || ['A']).map(idx); }
  function vigenere(text, key, decode) { var ks = keyShifts(key); return shiftBy(text, function (n) { return (decode ? -1 : 1) * ks[n % ks.length]; }); }

  function counts(text) { var c = []; for (var i = 0; i < 26; i++) c.push(0); (String(text).toUpperCase().match(/[A-Z]/g) || []).forEach(function (ch) { c[idx(ch)]++; }); return c; }
  // How well the counts fit English if the text was shifted by s: chi-square of counts[i + s] against ENGLISH[i].
  function fit(c, s) { var n = c.reduce(function (a, b) { return a + b; }, 0), x = 0; if (!n) return 0; for (var i = 0; i < 26; i++) { var e = n * ENGLISH[i] / 100, o = c[mod(i + s, 26)]; x += (o - e) * (o - e) / e; } return x; }
  function bestShift(text) { var c = counts(text), best = 0, bx = Infinity, all = []; for (var s = 0; s < 26; s++) { var x = fit(c, s); all.push(x); if (x < bx) { bx = x; best = s; } } return { shift: best, chi: bx, all: all }; }

  var CI = { A: A, ENGLISH: ENGLISH, caesar: caesar, alberti: alberti, alberti_decode: alberti_decode, vigenere: vigenere, keyShifts: keyShifts, counts: counts, fit: fit, bestShift: bestShift };
  global.Cipher = CI;
  if (typeof module === 'object' && module.exports) module.exports = CI;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  // ---------- plate 1: the disk ----------
  var dk = { k: 3, drag: null }, C = 200, STEP = 360 / 26;
  function drawDisk() {
    var svg = $('dk-svg'); svg.innerHTML = '';
    E('circle', { cx: C, cy: C, r: 188, class: 'ring' }, svg);
    E('circle', { cx: C, cy: C, r: 146, class: 'ring2' }, svg);
    for (var i = 0; i < 26; i++) {
      var a = (i * STEP - 90) * Math.PI / 180, a2 = ((i + 0.5) * STEP - 90) * Math.PI / 180;
      T(A[i], { x: C + 167 * Math.cos(a), y: C + 167 * Math.sin(a) + 6, 'text-anchor': 'middle', class: 'outer', 'font-size': 18 }, svg);
      E('line', { x1: C + 146 * Math.cos(a2), y1: C + 146 * Math.sin(a2), x2: C + 188 * Math.cos(a2), y2: C + 188 * Math.sin(a2), class: 'tick' }, svg);
    }
    var g = E('g', { id: 'dk-inner', transform: 'rotate(' + (-dk.k * STEP) + ' ' + C + ' ' + C + ')', tabindex: '0', role: 'slider', 'aria-label': 'Inner disk: the shift', 'aria-valuemin': '0', 'aria-valuemax': '25', 'aria-valuenow': String(dk.k), 'aria-valuetext': 'A becomes ' + A[dk.k] + ', shift ' + dk.k }, svg);
    E('circle', { cx: C, cy: C, r: 144, class: 'inner' }, g);
    for (var j = 0; j < 26; j++) {
      var b = (j * STEP - 90) * Math.PI / 180, x = C + 124 * Math.cos(b), y = C + 124 * Math.sin(b);
      T(A[j].toLowerCase(), { x: x, y: y + 6, 'text-anchor': 'middle', class: 'innerl' + (j === dk.k ? ' key' : ''), 'font-size': 18, transform: 'rotate(' + (j * STEP) + ' ' + x + ' ' + y + ')' }, g);
    }
    E('circle', { cx: C, cy: C, r: 96, class: 'hub' }, g);
    E('circle', { cx: C, cy: C, r: 6, class: 'pin' }, svg);
    T('shift ' + dk.k, { x: C, y: C + 40, 'text-anchor': 'middle', class: 'tl', 'font-size': 18, 'font-weight': 600 }, svg);
    // the index: a pointer from the outer A
    E('path', { d: 'M' + (C - 7) + ',4 L' + (C + 7) + ',4 L' + C + ',14 Z', class: 'index' }, svg);
    g.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
      if (/^[a-z]$/i.test(e.key)) { dk.k = idx(e.key); } else if (d) dk.k = mod(dk.k + d, 26); else return;
      e.preventDefault(); $('dk-k').value = dk.k; drawDisk(); runDisk(); $('dk-inner').focus();
    });
    g.addEventListener('pointerdown', function (e) { var p = local(e); dk.drag = { a: Math.atan2(p[1] - C, p[0] - C), k: dk.k }; g.setPointerCapture(e.pointerId); });
    g.addEventListener('pointermove', function (e) {
      if (!dk.drag) return; var p = local(e), a = Math.atan2(p[1] - C, p[0] - C), d = mod((a - dk.drag.a) * 180 / Math.PI + 180, 360) - 180;
      var k = mod(dk.drag.k - Math.round(d / STEP), 26); if (Math.abs(d) > 150) { dk.drag.a = a; dk.drag.k = dk.k; } if (k !== dk.k) { dk.k = k; $('dk-k').value = k; var gg = $('dk-inner'); gg.setAttribute('transform', 'rotate(' + (-k * STEP) + ' ' + C + ' ' + C + ')'); runDisk(); svg.querySelector('text.tl').textContent = 'shift ' + k; }
    });
    g.addEventListener('pointerup', function () { if (dk.drag) { dk.drag = null; drawDisk(); } });
  }
  function local(e) { var svg = $('dk-svg'), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; var q = pt.matrixTransform(svg.getScreenCTM().inverse()); return [q.x, q.y]; }
  function runDisk() {
    var txt = $('dk-in').value, every = Math.round(+$('dk-every').value) || 0, step = Math.round(+$('dk-step').value) || 0, dec = $('dk-dec').checked;
    var out = every > 0 ? (dec ? alberti_decode(txt, dk.k, step, every) : alberti(txt, dk.k, step, every)) : caesar(txt, dec ? -dk.k : dk.k);
    $('dk-out').textContent = out;
    $('dk-read').innerHTML = '<span class="small">' + (every > 0 ? 'Start with A under ' + A[dk.k].toLowerCase() + ' and turn the inner disk ' + step + ' place' + (step === 1 ? '' : 's') + ' after every ' + every + ' letter' + (every === 1 ? '' : 's') + ': the same letter no longer always becomes the same letter.' : 'Each outer letter becomes the inner letter beneath it: A becomes ' + A[dk.k].toLowerCase() + ', B becomes ' + A[mod(1 + dk.k, 26)].toLowerCase() + ', and so on.' + (dec ? ' Decoding reads from the inner ring to the outer.' : '')) + '</span>';
  }

  // ---------- plate 2: the slide ----------
  var sl = { i: 0 };
  function drawSlide() {
    var plain = $('sl-in').value, ks = keyShifts($('sl-key').value), letters = (plain.toUpperCase().match(/[A-Z]/g) || []);
    var n = letters.length, i = Math.min(sl.i, Math.max(0, n - 1)), k = ks[i % ks.length], p = n ? idx(letters[i]) : 0;
    var svg = $('sl-svg'); svg.innerHTML = '';
    var W = 22, x0 = 20, off = -k * W;
    // the fixed alphabet (plain) and the slide beneath it (cipher), the slide's alphabet written twice
    E('rect', { x: x0 - 4, y: 18, width: 26 * W + 8, height: 34, rx: 4, class: 'stock' }, svg);
    E('rect', { x: x0 + p * W, y: 18, width: W, height: 84, class: 'col' }, svg);
    for (var j = 0; j < 26; j++) T(A[j], { x: x0 + j * W + W / 2, y: 41, 'text-anchor': 'middle', class: 'outer' + (j === p ? ' hl' : ''), 'font-size': 15 }, svg);
    var g = E('g', { transform: 'translate(' + off + ',0)' }, svg);
    E('rect', { x: x0 - 4, y: 64, width: 52 * W + 8, height: 34, rx: 4, class: 'slider' }, g);
    for (var m = 0; m < 52; m++) T(A[m % 26].toLowerCase(), { x: x0 + m * W + W / 2, y: 87, 'text-anchor': 'middle', class: 'innerl' + (m % 26 === k ? ' key' : ''), 'font-size': 15 }, g);
    E('rect', { x: 0, y: 60, width: x0 - 4, height: 42, class: 'mask' }, svg);
    E('rect', { x: x0 + 26 * W + 4, y: 60, width: 200, height: 42, class: 'mask' }, svg);
    T('plain', { x: x0 + 26 * W + 12, y: 41, class: 'tm', 'font-size': 12 }, svg);
    T('slide', { x: x0 + 26 * W + 12, y: 87, class: 'tm', 'font-size': 12 }, svg);
    var box = svg.parentNode, scale = svg.clientWidth / 640; if (box.scrollWidth > box.clientWidth) box.scrollLeft = (x0 + p * W) * scale - box.clientWidth / 2;
    var cipher = vigenere(plain, $('sl-key').value), cl = cipher.match(/[A-Za-z]/g) || [];
    $('sl-out').innerHTML = esc(cipher).replace(/[A-Za-z]/g, (function () { var c = 0; return function (ch) { var s = c === i ? '<mark>' + ch + '</mark>' : ch; c++; return s; }; })());
    $('sl-read').innerHTML = n ? '<span class="big">' + letters[i] + ' → ' + (cl[i] || '').toLowerCase() + '</span><br><span class="small">Letter ' + (i + 1) + ' of ' + n + '. The key letter is ' + A[k] + ', so the slide is set with its ' + A[k].toLowerCase() + ' under A; ' + letters[i] + ' is read off as ' + (cl[i] || '').toLowerCase() + '.</span>' : '<span class="small">Type a message.</span>';
  }

  // ---------- plate 3: breaking a shift ----------
  var br = { s: 0 };
  function drawBreak() {
    var txt = $('br-in').value, c = counts(txt), n = c.reduce(function (a, b) { return a + b; }, 0), all = bestShift(txt).all;
    var svg = $('br-svg'); svg.innerHTML = '';
    var W = 20, x0 = 30, top = 20, H = 90, max = Math.max(13, Math.max.apply(null, c.map(function (x) { return n ? 100 * x / n : 0; })));
    // the ciphertext's letters (fixed)
    for (var i = 0; i < 26; i++) {
      var h = n ? 100 * c[i] / n / max * H : 0;
      E('rect', { x: x0 + i * W + 3, y: top + H - h, width: W - 6, height: h, class: 'bar ct' }, svg);
      T(A[i].toLowerCase(), { x: x0 + i * W + W / 2, y: top + H + 16, 'text-anchor': 'middle', class: 'tl', 'font-size': 13 }, svg);
    }
    // English, slid along by s: English letter i sits under cipher letter i + s
    var y2 = top + H + 30;
    for (var j = 0; j < 26; j++) {
      var col = mod(j + br.s, 26), hh = ENGLISH[j] / max * H;
      E('rect', { x: x0 + col * W + 3, y: y2, width: W - 6, height: hh, class: 'bar en' }, svg);
      T(A[j], { x: x0 + col * W + W / 2, y: y2 + H + 16, 'text-anchor': 'middle', class: 'tl' + (j === 4 ? ' e' : ''), 'font-size': 13 }, svg);
    }
    T('ciphertext', { x: x0 + 26 * W + 8, y: top + 40, class: 'tm', 'font-size': 12 }, svg);
    T('English', { x: x0 + 26 * W + 8, y: y2 + 40, class: 'tm', 'font-size': 12 }, svg);
    // the fit for every shift
    var y3 = y2 + H + 40, fmax = Math.max.apply(null, all.concat([1]));
    T('misfit for each shift (lower is better)', { x: x0, y: y3, class: 'tm', 'font-size': 12 }, svg);
    for (var s = 0; s < 26; s++) { var fh = all[s] / fmax * 50; E('rect', { x: x0 + s * W + 3, y: y3 + 60 - fh, width: W - 6, height: fh, class: 'bar fit' + (s === br.s ? ' now' : '') }, svg); T(String(s), { x: x0 + s * W + W / 2, y: y3 + 74, 'text-anchor': 'middle', class: 'tm', 'font-size': 10 }, svg); }
    $('br-so').value = br.s;
    var best = bestShift(txt);
    $('br-out').textContent = caesar(txt, -br.s).slice(0, 400);
    $('br-read').innerHTML = '<span class="small">Shift ' + br.s + ': misfit ' + all[br.s].toFixed(0) + (br.s === best.shift ? ', the best of all 26.' : '; the best is shift ' + best.shift + ' (' + best.chi.toFixed(0) + ').') + ' Based on ' + n + ' letters.</span>';
  }

  // ---------- plates and start-up ----------
  var names = ['disk', 'slide', 'break'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'disk';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  var SECRET = 'For three hundred years the slide rule was the engineer’s companion. It added lengths to multiply numbers, it fitted in a shirt pocket, and it went to the Moon. Then, in the space of a few years in the seventies, the pocket calculator made it a museum piece.';
  function start() {
    $('dk-k').addEventListener('input', function () { dk.k = mod(Math.round(+$('dk-k').value) || 0, 26); drawDisk(); runDisk(); });
    ['dk-in', 'dk-every', 'dk-step', 'dk-dec'].forEach(function (id) { $(id).addEventListener('input', runDisk); $(id).addEventListener('change', runDisk); });
    drawDisk(); runDisk();
    ['sl-in', 'sl-key'].forEach(function (id) { $(id).addEventListener('input', function () { sl.i = 0; drawSlide(); }); });
    $('sl-prev').addEventListener('click', function () { sl.i = Math.max(0, sl.i - 1); drawSlide(); });
    $('sl-next').addEventListener('click', function () { var n = ($('sl-in').value.match(/[A-Za-z]/g) || []).length; sl.i = Math.min(n - 1, sl.i + 1); drawSlide(); });
    drawSlide();
    $('br-in').value = caesar(SECRET, 11).toUpperCase().replace(/[^A-Z ]/g, '');
    $('br-in').addEventListener('input', drawBreak);
    $('br-s').addEventListener('input', function () { br.s = +$('br-s').value; drawBreak(); });
    $('br-best').addEventListener('click', function () { br.s = bestShift($('br-in').value).shift; $('br-s').value = br.s; drawBreak(); });
    $('br-new').addEventListener('click', function () { var k = 1 + Math.floor(Math.random() * 25); $('br-in').value = caesar(SECRET, k).toUpperCase().replace(/[^A-Z ]/g, ''); br.s = 0; $('br-s').value = 0; drawBreak(); });
    drawBreak();
    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.t); try { history.replaceState(null, '', '#' + b.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

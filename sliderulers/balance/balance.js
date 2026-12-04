/* The balance.
 *
 * Three plates:
 *   1. Bachet's weights: weights 1, 2, 4, 8, ... on one pan weigh every whole number up to their
 *      sum, once each (binary); weights 1, 3, 9, 27, ... on either pan do the same with fewer
 *      weights (balanced ternary: each weight is with the object, away from it, or off).
 *   2. Twelve coins: one is false, heavier or lighter. Three weighings find it and say which,
 *      because 3^3 = 27 outcomes cover the 24 cases; a fixed plan does it without looking back.
 *   3. The steelyard: a poise sliding on a long arm balances a load on a short one,
 *      W a = w x, so the arm is graduated evenly. Moments add as a slide rule's lengths do.
 *
 * The maths (window.Balance, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  // ---------- Bachet ----------
  var SETS = {
    binary: { weights: [1, 2, 4, 8, 16, 32], bothPans: false, name: '1, 2, 4, 8, 16, 32 on the far pan' },
    ternary: { weights: [1, 3, 9, 27], bothPans: true, name: '1, 3, 9, 27 on either pan' }
  };
  // Where each weight goes to balance n: +1 far pan, -1 with the object, 0 off. Null if it cannot.
  function solve(n, set) {
    var w = set.weights, out = w.map(function () { return 0; });
    if (!set.bothPans) {
      for (var i = w.length - 1; i >= 0; i--) if (n >= w[i]) { out[i] = 1; n -= w[i]; }
      return n === 0 ? out : null;
    }
    // balanced ternary, least significant first
    for (i = 0; i < w.length; i++) { var r = ((n % 3) + 3) % 3; if (r === 1) { out[i] = 1; n -= 1; } else if (r === 2) { out[i] = -1; n += 1; } n /= 3; }
    return n === 0 ? out : null;
  }
  function reach(set) { var s = set.weights.reduce(function (a, b) { return a + b; }, 0); return s; }
  // Torque difference: far pan minus near pan (object plus weights placed with it).
  function tilt(n, place, set) { var far = 0, near = n; set.weights.forEach(function (w, i) { if (place[i] === 1) far += w; else if (place[i] === -1) near += w; }); return far - near; }
  function digitsWord(place) { return place.slice().reverse().map(function (p) { return p === 1 ? '1' : p === -1 ? 'T' : '0'; }).join(''); }

  // ---------- twelve coins ----------
  // A fixed plan: a code in {-1,0,1}^3 for each coin, no code zero, no two codes equal or opposite,
  // and each weighing with as many coins on the left (+1) as on the right (-1).
  // The outcome of the three weighings is then +code (coin heavy) or -code (coin light).
  function plan12() {
    var reps = [];
    for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) for (var c = -1; c <= 1; c++) {
      var v = [a, b, c], first = v.find(function (x) { return x !== 0; });
      if (first === 1) reps.push(v);  // one of each pair ±v
    }
    // choose 12 of the 13 pairs and a sign for each so every column sums to zero
    for (var skip = 0; skip < reps.length; skip++) {
      var use = reps.filter(function (_, i) { return i !== skip; });
      for (var m = 0; m < (1 << 12); m++) {
        var codes = use.map(function (v, i) { return (m >> i) & 1 ? v.map(function (x) { return -x; }) : v; });
        var ok = [0, 1, 2].every(function (k) { return codes.reduce(function (s, v) { return s + v[k]; }, 0) === 0; });
        if (ok) return codes;
      }
    }
    return null;
  }
  // Weigh: pans is an array of -1 (right), 0 (off), +1 (left) per coin. Returns +1 left heavy, -1 right heavy, 0 balance.
  function weigh(pans, fake, heavy) { var d = pans[fake] * (heavy ? 1 : -1); return d > 0 ? 1 : d < 0 ? -1 : 0; }
  function decode(codes, outcome) {
    for (var i = 0; i < codes.length; i++) {
      if (codes[i].every(function (x, k) { return x === outcome[k]; })) return { coin: i, heavy: true };
      if (codes[i].every(function (x, k) { return -x === outcome[k]; })) return { coin: i, heavy: false };
    }
    return null;
  }

  // ---------- steelyard ----------
  function poiseAt(W, a, w) { return W * a / w; }

  var BA = { SETS: SETS, solve: solve, reach: reach, tilt: tilt, digitsWord: digitsWord, plan12: plan12, weigh: weigh, decode: decode, poiseAt: poiseAt };
  global.Balance = BA;
  if (typeof module === 'object' && module.exports) module.exports = BA;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A beam balance drawn at angle ang (degrees, positive = right side down), with stacks on the pans.
  function drawBalance(svg, ang, left, right) {
    svg.innerHTML = '';
    var cx = 360, cy = 70, L = 230, t = ang * Math.PI / 180;
    E('rect', { x: cx - 70, y: 300, width: 140, height: 14, rx: 3, class: 'base' }, svg);
    E('line', { x1: cx, y1: 300, x2: cx, y2: cy, class: 'post' }, svg);
    var lx = cx - L * Math.cos(t), ly = cy - L * Math.sin(t), rx = cx + L * Math.cos(t), ry = cy + L * Math.sin(t);
    E('line', { x1: lx, y1: ly, x2: rx, y2: ry, class: 'beamb' }, svg);
    E('polygon', { points: (cx - 9) + ',' + (cy + 14) + ' ' + (cx + 9) + ',' + (cy + 14) + ' ' + cx + ',' + (cy - 2), class: 'fulcrum' }, svg);
    E('line', { x1: cx, y1: cy, x2: cx + 60 * Math.sin(t), y2: cy - 60 * Math.cos(t), class: 'needle' }, svg);
    [[lx, ly, left], [rx, ry, right]].forEach(function (s) {
      var px = s[0], py = s[1] + 120;
      E('line', { x1: s[0], y1: s[1], x2: px - 60, y2: py, class: 'cord' }, svg);
      E('line', { x1: s[0], y1: s[1], x2: px + 60, y2: py, class: 'cord' }, svg);
      E('path', { d: 'M' + (px - 70) + ',' + py + ' Q' + px + ',' + (py + 26) + ' ' + (px + 70) + ',' + py + ' Z', class: 'pan' }, svg);
      var x = px - 56, row = 0;
      s[2].forEach(function (item) {
        var w = item.w || 22, h = item.h || 22;
        if (x + w > px + 60) { x = px - 56; row++; }
        var y = py - h - row * 30;
        E('rect', { x: x, y: y, width: w, height: h, rx: item.round ? h / 2 : 3, class: item.cls }, svg);
        if (item.label) T(item.label, { x: x + w / 2, y: y + h / 2 + 4, 'text-anchor': 'middle', class: 'wlab' }, svg);
        x += w + 4;
      });
    });
  }
  function angleFor(d, scale) { return Math.max(-14, Math.min(14, d * scale)); }

  // ---------- plate 1 ----------
  var b = { set: 'ternary', n: 23, place: [0, 0, 0, 0], ang: 0, anim: 0 };
  function bSet(name) { b.set = name; b.place = SETS[name].weights.map(function () { return 0; }); bMax(); bDraw(); }
  function bMax() { var m = reach(SETS[b.set]); $('ba-n').max = m; if (b.n > m) { b.n = m; $('ba-n').value = m; } $('ba-max').textContent = m; }
  function bDraw() {
    var set = SETS[b.set], d = tilt(b.n, b.place, set), target = angleFor(d, 1.2);
    var left = [{ cls: 'object', w: 40, h: 34, label: String(b.n) }], right = [];
    set.weights.forEach(function (w, i) { var it = { cls: 'weight', w: 14 + 4 * Math.log(w + 1) * 2, h: 16 + 2 * Math.log(w + 1) * 2, label: String(w) }; if (b.place[i] === 1) right.push(it); else if (b.place[i] === -1) left.push(it); });
    animate(target, function (a) { drawBalance($('ba-svg'), a, left, right); });
    // the weight buttons
    var box = $('ba-weights'); box.innerHTML = '';
    set.weights.forEach(function (w, i) {
      var p = b.place[i], btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'wbtn' + (p ? ' on' : '');
      btn.textContent = w + (p === 1 ? ' → far pan' : p === -1 ? ' → with the object' : ' off');
      btn.setAttribute('aria-label', 'Weight ' + w + ': ' + (p === 1 ? 'on the far pan' : p === -1 ? 'on the pan with the object' : 'off the balance') + '. Press to move it.');
      btn.addEventListener('click', function () { var c = b.place[i]; b.place[i] = set.bothPans ? (c === 0 ? 1 : c === 1 ? -1 : 0) : (c ? 0 : 1); bDraw(); var nb = $('ba-weights').children[i]; if (nb) nb.focus(); });
      box.appendChild(btn);
    });
    var st = $('ba-status');
    if (d === 0) {
      st.className = 'status good';
      st.innerHTML = 'Balanced. ' + (set.bothPans ? 'In balanced ternary (T for −1), ' + b.n + ' = ' + digitsWord(b.place) + ': ' : 'In binary, ' + b.n + ' = ' + digitsWord(b.place).replace(/^0+(?=.)/, '') + ': ') +
        (function () { var far = [], near = []; set.weights.forEach(function (w, i) { if (b.place[i] > 0) far.push(w); else if (b.place[i] < 0) near.push(w); });
          return b.n + (near.length ? ' + ' + near.join(' + ') : '') + ' = ' + far.join(' + ') + '.'; })();
    } else { st.className = 'status'; st.textContent = d > 0 ? 'The weights are heavier by ' + d + '.' : 'The object side is heavier by ' + (-d) + '.'; }
  }
  var animFrom = 0, animRaf = 0;
  function animate(target, paint) {
    cancelAnimationFrame(animRaf);
    if (reduce) { animFrom = target; paint(target); return; }
    var from = animFrom, t0 = performance.now();
    (function step(now) { var u = Math.min(1, (now - t0) / 450), e = 1 - Math.pow(1 - u, 3), a = from + (target - from) * e; animFrom = a; paint(a); if (u < 1) animRaf = requestAnimationFrame(step); })(t0);
  }

  // ---------- plate 2 ----------
  var codes = plan12(), coins = { pans: [], fake: 0, heavy: true, log: [], over: false };
  function cNew() { coins.fake = Math.floor(Math.random() * 12); coins.heavy = Math.random() < 0.5; coins.pans = coins.pans.map(function () { return 0; }); coins.log = []; coins.over = false; cDraw(); $('co-status').className = 'status'; $('co-status').textContent = 'Put coins on the pans, the same number on each side, and weigh. You have three weighings.'; }
  function cDraw() {
    var box = $('co-coins'); box.innerHTML = '';
    for (var i = 0; i < 12; i++) (function (i) {
      var p = coins.pans[i], btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'coin' + (p === 1 ? ' left' : p === -1 ? ' right' : '');
      btn.innerHTML = '<span>' + (i + 1) + '</span><small>' + (p === 1 ? 'left' : p === -1 ? 'right' : 'off') + '</small>';
      btn.setAttribute('aria-label', 'Coin ' + (i + 1) + ', ' + (p === 1 ? 'on the left pan' : p === -1 ? 'on the right pan' : 'off') + '. Press to move it.');
      btn.addEventListener('click', function () { if (coins.over) return; coins.pans[i] = p === 0 ? 1 : p === 1 ? -1 : 0; cDraw(); $('co-coins').children[i].focus(); });
      box.appendChild(btn);
    })(i);
    var left = [], right = [];
    coins.pans.forEach(function (p, i) { var it = { cls: 'coinp', w: 24, h: 24, round: true, label: String(i + 1) }; if (p === 1) left.push(it); else if (p === -1) right.push(it); });
    var last = coins.log.length ? coins.log[coins.log.length - 1] : null;
    var a = last && last.pans.join() === coins.pans.join() ? -last.out * 10 : 0;
    animate(a, function (x) { drawBalance($('co-svg'), x, left, right); });
    $('co-log').innerHTML = coins.log.map(function (w, k) {
      var L = [], R = []; w.pans.forEach(function (p, i) { if (p === 1) L.push(i + 1); if (p === -1) R.push(i + 1); });
      return '<li>' + (L.join(' ') || '—') + ' against ' + (R.join(' ') || '—') + ': <b>' + (w.out > 0 ? 'left heavier' : w.out < 0 ? 'right heavier' : 'balance') + '</b></li>';
    }).join('');
    $('co-weigh').disabled = coins.over || coins.log.length >= 3;
    $('co-guess').disabled = coins.over;
  }
  function cWeigh() {
    var nL = coins.pans.filter(function (p) { return p === 1; }).length, nR = coins.pans.filter(function (p) { return p === -1; }).length, st = $('co-status');
    if (nL !== nR) { st.className = 'status warn'; st.textContent = 'Put the same number of coins on each pan: ' + nL + ' against ' + nR + ' tells you nothing you can use.'; return; }
    if (!nL) { st.className = 'status warn'; st.textContent = 'Put some coins on the pans first.'; return; }
    var out = weigh(coins.pans, coins.fake, coins.heavy);
    coins.log.push({ pans: coins.pans.slice(), out: out });
    st.className = 'status'; st.textContent = coins.log.length < 3 ? 'Weighing ' + coins.log.length + ' of 3 done. Rearrange and weigh again.' : 'That was the third weighing. Which coin is false, and is it heavy or light?';
    cDraw();
  }
  function cGuess() {
    var c = +$('co-pick').value - 1, heavy = $('co-hl').value === 'heavy', st = $('co-status');
    coins.over = true;
    if (c === coins.fake && heavy === coins.heavy) { st.className = 'status good'; st.textContent = 'Right: coin ' + (c + 1) + ' is ' + (heavy ? 'heavy' : 'light') + ', found in ' + coins.log.length + ' weighing' + (coins.log.length === 1 ? '' : 's') + '.'; }
    else { st.className = 'status warn'; st.textContent = 'Not this time: it was coin ' + (coins.fake + 1) + ', ' + (coins.heavy ? 'heavy' : 'light') + '. New coins to try again.'; }
    cDraw();
  }
  function cPlan() {
    var rows = [0, 1, 2].map(function (k) {
      var L = [], R = []; codes.forEach(function (v, i) { if (v[k] === 1) L.push(i + 1); if (v[k] === -1) R.push(i + 1); });
      return '<tr><th scope="row">Weighing ' + (k + 1) + '</th><td>' + L.join(' ') + '</td><td>' + R.join(' ') + '</td></tr>';
    }).join('');
    $('co-plan').innerHTML = '<table class="plan"><thead><tr><th></th><th scope="col">Left pan</th><th scope="col">Right pan</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="small">Write each result as L, R or = (balance). Coin i has a code of three letters from this table: where it sat in each weighing, L, R or off (=). The results spell the false coin’s code if it is heavy, and the code with L and R swapped if it is light. No two coins share a code or its mirror, so the three results always name one coin and how it is false.</p>';
    $('co-plan').hidden = false;
  }

  // ---------- plate 3 ----------
  // Load W hangs 1 unit from the pivot; the poise, weight 1, slides out to x. Level when x = W.
  var sy = { W: 7, x: 2 };
  function syNew() { sy.W = 1 + Math.floor(Math.random() * 37) / 2; $('sy-x').value = 2; syDraw(); }
  function syDraw() {
    sy.x = +$('sy-x').value; $('sy-xo').value = sy.x.toFixed(1);
    var svg = $('sy-svg'); svg.innerHTML = '';
    var cx = 90, cy = 110, unit = 28, d = sy.x - sy.W, ang = angleFor(d, 0.6), t = ang * Math.PI / 180;
    var P = function (u) { return [cx + u * unit * Math.cos(t), cy + u * unit * Math.sin(t)]; };
    E('line', { x1: cx, y1: 24, x2: cx, y2: cy, class: 'cord' }, svg);
    E('circle', { cx: cx, cy: 24, r: 6, class: 'post' }, svg);
    var l = P(-1.4), r = P(20.4);
    E('line', { x1: l[0], y1: l[1], x2: r[0], y2: r[1], class: 'beamb' }, svg);
    for (var u = 0; u <= 40; u++) {
      var p = P(u / 2), k = u % 2 ? 5 : 9;
      E('line', { x1: p[0], y1: p[1], x2: p[0] - k * Math.sin(t), y2: p[1] + k * Math.cos(t), class: 'tk' }, svg);
      if (u % 4 === 0) T(String(u / 2), { x: p[0], y: p[1] + 24, 'text-anchor': 'middle', class: 'tm', 'font-size': 12 }, svg);
    }
    var h = P(-1); E('line', { x1: h[0], y1: h[1], x2: h[0], y2: h[1] + 50, class: 'cord' }, svg);
    E('rect', { x: h[0] - 26, y: h[1] + 50, width: 52, height: 44, rx: 4, class: 'object' }, svg);
    T('load', { x: h[0], y: h[1] + 77, 'text-anchor': 'middle', class: 'wlab' }, svg);
    var pz = P(sy.x); E('line', { x1: pz[0], y1: pz[1], x2: pz[0], y2: pz[1] + 34, class: 'cord' }, svg);
    E('circle', { cx: pz[0], cy: pz[1] + 46, r: 12, class: 'weight' }, svg);
    T('1', { x: pz[0], y: pz[1] + 50, 'text-anchor': 'middle', class: 'wlab' }, svg);
    var st = $('sy-status');
    if (d === 0) { st.className = 'status good'; st.textContent = 'Level: the load weighs ' + sy.W + '. The poise, 1, sits ' + sy.x + ' out; the load hangs 1 out on the other side, and 1 × ' + sy.x + ' = ' + sy.W + ' × 1.'; }
    else { st.className = 'status'; st.textContent = d > 0 ? 'The poise side is down: slide it in.' : 'The load side is down: slide the poise out.'; }
  }

  // ---------- plates and start-up ----------
  var names = ['bachet', 'coins', 'steelyard'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'bachet';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (bt) { var on = bt.dataset.t === t; bt.classList.toggle('on', on); bt.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function start() {
    $('ba-set').addEventListener('change', function () { bSet($('ba-set').value); });
    $('ba-n').addEventListener('input', function () { var v = Math.round(+$('ba-n').value); if (v >= 1 && v <= reach(SETS[b.set])) { b.n = v; bDraw(); } });
    $('ba-new').addEventListener('click', function () { b.n = 1 + Math.floor(Math.random() * reach(SETS[b.set])); $('ba-n').value = b.n; b.place = b.place.map(function () { return 0; }); bDraw(); });
    $('ba-show').addEventListener('click', function () { b.place = solve(b.n, SETS[b.set]); bDraw(); });
    bSet('ternary');

    coins.pans = []; for (var i = 0; i < 12; i++) coins.pans.push(0);
    var pick = $('co-pick'); for (i = 1; i <= 12; i++) { var o = document.createElement('option'); o.textContent = i; pick.appendChild(o); }
    $('co-weigh').addEventListener('click', cWeigh);
    $('co-guess').addEventListener('click', cGuess);
    $('co-new').addEventListener('click', cNew);
    $('co-showplan').addEventListener('click', cPlan);
    $('co-clear').addEventListener('click', function () { if (coins.over) return; coins.pans = coins.pans.map(function () { return 0; }); cDraw(); });
    cNew();

    $('sy-x').addEventListener('input', syDraw);
    $('sy-new').addEventListener('click', syNew);
    syNew();

    document.querySelectorAll('#tabs button').forEach(function (bt) { bt.addEventListener('click', function () { show(bt.dataset.t); try { history.replaceState(null, '', '#' + bt.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

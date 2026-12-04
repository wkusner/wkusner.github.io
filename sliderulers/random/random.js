/* Random numbers by hand.
 *
 * Four plates:
 *   1. The table: a page of random digits, as in Tippett's Random Sampling Numbers (1927) or RAND's
 *      A Million Random Digits (1955), and how to draw a fair sample with it.
 *   2. Are you random? Type digits "at random" and test them as the table makers tested theirs.
 *   3. The Galton board: balls that go left or right at each peg pile up in a binomial heap.
 *   4. Buffon's needle: needles dropped on ruled lines estimate pi.
 *
 * The maths (window.RandomTables, or module.exports under Node) has no DOM; the page below it does.
 */
(function (global) {
  'use strict';

  // A small seeded generator (mulberry32), so a page of the table is the same every time.
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function digits(seed, n) { var r = rng(seed * 7919 + 17), d = []; for (var i = 0; i < n; i++) d.push(Math.floor(r() * 10)); return d; }

  // Draw k different numbers from 1..N: read the digits w at a time from position s, where w is
  // the number of digits in N; keep a number if it is from 1 to N and new, skip it otherwise.
  function sample(D, s, N, k) {
    var w = String(N).length, picks = [], skipped = [], seen = {}, i = s, read = 0;
    while (picks.length < k && read + w <= D.length) {
      var v = 0, at = [];
      for (var j = 0; j < w; j++) { var p = (i + j) % D.length; v = 10 * v + D[p]; at.push(p); }
      if (v < 1 || v > N) skipped.push({ v: v, at: at, why: v < 1 ? 'zero' : 'too big' });
      else if (seen[v]) skipped.push({ v: v, at: at, why: 'repeat' });
      else { seen[v] = 1; picks.push({ v: v, at: at }); }
      i = (i + w) % D.length; read += w;
    }
    return { picks: picks, skipped: skipped, w: w };
  }

  // Tests of a string of digits: how often each digit comes, the chi-square statistic against
  // ten equal shares (9 degrees of freedom: 16.92 at 5%, 21.67 at 1%), and how often a digit
  // repeats the one before it (a tenth of the time, if they are random).
  var CHI5 = 16.92, CHI1 = 21.67;
  function test(d) {
    var c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], rep = 0;
    d.forEach(function (x, i) { c[x]++; if (i && x === d[i - 1]) rep++; });
    var e = d.length / 10, chi = e ? c.reduce(function (s, x) { return s + (x - e) * (x - e) / e; }, 0) : 0;
    return { n: d.length, counts: c, chi: chi, repeats: rep, repeatRate: d.length > 1 ? rep / (d.length - 1) : 0 };
  }
  function parseDigits(s) { return (String(s).match(/[0-9]/g) || []).map(Number); }

  // The Galton board: a ball meets `rows` pegs and goes right with chance 1/2 at each; its bin is
  // the number of rights. Expected share of bin k: C(rows, k) / 2^rows.
  function galton(rows, r) { var path = [], k = 0; for (var i = 0; i < rows; i++) { var right = r() < 0.5 ? 1 : 0; k += right; path.push(right); } return { bin: k, path: path }; }
  function binom(n, k) { var c = 1; for (var i = 1; i <= k; i++) c = c * (n - k + i) / i; return c; }

  // Buffon's needle: length l, lines d apart (l <= d). A needle's centre lies y from the nearest line
  // below (0 <= y < d) at angle t; it crosses a line if y <= (l/2)|sin t| or d - y <= (l/2)|sin t|.
  // The chance is 2l / (pi d), so pi is about 2 l N / (d H) after N drops with H crossings.
  function needle(r, l, d) { var y = r() * d, t = r() * Math.PI, h = l / 2 * Math.sin(t); return { y: y, t: t, cross: y <= h || d - y <= h }; }
  function piEstimate(N, H, l, d) { return H ? 2 * l * N / (d * H) : Infinity; }

  var RT = { rng: rng, digits: digits, sample: sample, test: test, parseDigits: parseDigits, CHI5: CHI5, CHI1: CHI1, galton: galton, binom: binom, needle: needle, piEstimate: piEstimate };
  global.RandomTables = RT;
  if (typeof module === 'object' && module.exports) module.exports = RT;

  if (typeof document === 'undefined') return;

  // =====================================================================================
  // The page
  // =====================================================================================
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  function E(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function T(txt, attrs, parent) { var e = E('text', attrs, parent); e.textContent = txt; return e; }
  function fmt(x, p) { return x.toFixed(p); }

  // ---------- plate 1: the table ----------
  var ROWS = 20, GROUPS = 8, tb = { page: 1, D: [], start: 0, res: null };
  function drawTable() {
    tb.D = digits(tb.page, ROWS * GROUPS * 5);
    var mark = {};
    if (tb.res) {
      tb.res.skipped.forEach(function (s) { s.at.forEach(function (p) { mark[p] = 'skip'; }); });
      tb.res.picks.forEach(function (s) { s.at.forEach(function (p) { mark[p] = 'pick'; }); });
    }
    var h = '';
    for (var r = 0; r < ROWS; r++) {
      h += '<div class="trow"><span class="ln">' + String((tb.page - 1) * ROWS + r + 1).padStart(5, '0') + '</span>';
      for (var g = 0; g < GROUPS; g++) {
        h += '<span class="grp">';
        for (var j = 0; j < 5; j++) { var i = (r * GROUPS + g) * 5 + j; h += '<span class="d' + (mark[i] ? ' ' + mark[i] : '') + (i === tb.start ? ' start' : '') + '" data-i="' + i + '">' + tb.D[i] + '</span>'; }
        h += '</span>';
      }
      h += '</div>';
    }
    $('rt-table').innerHTML = h;
    var sr = Math.floor(tb.start / (GROUPS * 5)), sg = Math.floor(tb.start / 5) % GROUPS, sd = tb.start % 5;
    $('rt-where').textContent = 'Start: line ' + String((tb.page - 1) * ROWS + sr + 1).padStart(5, '0') + ', group ' + (sg + 1) + ', digit ' + (sd + 1) + '.';
    if (tb.res) {
      var res = tb.res, N = +$('rt-N').value, k = +$('rt-k').value, tooBig = res.skipped.filter(function (s) { return s.why !== 'repeat'; }).length, reps = res.skipped.length - tooBig;
      $('rt-read').innerHTML = (res.picks.length < k ? '<span class="small">The page ran out after ' + res.picks.length + ' numbers: turn the page and carry on.</span><br>' : '') +
        '<span class="big">' + res.picks.map(function (p) { return p.v; }).sort(function (a, b) { return a - b; }).join(', ') + '</span><br><span class="small">Read ' + res.w + ' digits at a time: kept ' + res.picks.length + ' (blue), skipped ' + tooBig + ' outside 1 to ' + N + (reps ? ' and ' + reps + ' repeat' + (reps === 1 ? '' : 's') : '') + ' (struck out).</span>';
    } else $('rt-read').innerHTML = '<span class="small">Click any digit to start there, or press Random start, then Draw.</span>';
    var t = test(tb.D);
    $('rt-test').textContent = 'This page: ' + t.n + ' digits, each digit ' + Math.min.apply(null, t.counts) + ' to ' + Math.max.apply(null, t.counts) + ' times (' + t.n / 10 + ' expected); chi-square ' + fmt(t.chi, 1) + (t.chi < CHI5 ? ', well inside the 5% limit of 16.9' : ', beyond the 5% limit of 16.9: it happens to one fair page in twenty') + '; a digit repeats the one before it ' + fmt(100 * t.repeatRate, 1) + '% of the time (10% expected).';
  }
  function drawSample() { var N = Math.max(2, Math.min(999, Math.round(+$('rt-N').value) || 80)), k = Math.max(1, Math.min(Math.round(+$('rt-k').value) || 5, N)); $('rt-N').value = N; $('rt-k').value = k; tb.res = sample(tb.D, tb.start, N, k); drawTable(); }

  // ---------- plate 2: are you random? ----------
  function bars(svg, a, b) {
    svg.innerHTML = '';
    var W = 520, H = 180, x0 = 40, y0 = 150, bw = 44, max = 0;
    [a, b].forEach(function (t) { if (t && t.n) t.counts.forEach(function (c) { max = Math.max(max, c / t.n); }); });
    max = Math.max(max, 0.2);
    var y = function (f) { return y0 - f / max * 120; };
    E('line', { x1: x0, x2: x0 + 10 * bw, y1: y(0.1), y2: y(0.1), class: 'expect' }, svg);
    T('10%', { x: x0 - 6, y: y(0.1) + 4, 'text-anchor': 'end', class: 'tm', 'font-size': 12 }, svg);
    for (var dgt = 0; dgt < 10; dgt++) {
      var x = x0 + dgt * bw;
      if (a && a.n) E('rect', { x: x + 6, y: y(a.counts[dgt] / a.n), width: 15, height: y0 - y(a.counts[dgt] / a.n), class: 'bar mine' }, svg);
      if (b && b.n) E('rect', { x: x + 23, y: y(b.counts[dgt] / b.n), width: 15, height: y0 - y(b.counts[dgt] / b.n), class: 'bar table' }, svg);
      T(String(dgt), { x: x + 22, y: y0 + 18, 'text-anchor': 'middle', class: 'tl', 'font-size': 14 }, svg);
    }
    E('line', { x1: x0, x2: x0 + 10 * bw, y1: y0, y2: y0, class: 'axis' }, svg);
    E('rect', { x: 300, y: 4, width: 12, height: 12, class: 'bar mine' }, svg); T('yours', { x: 318, y: 15, class: 'tm', 'font-size': 12 }, svg);
    E('rect', { x: 380, y: 4, width: 12, height: 12, class: 'bar table' }, svg); T('the table', { x: 398, y: 15, class: 'tm', 'font-size': 12 }, svg);
  }
  function drawMine() {
    var d = parseDigits($('ar-mine').value), t = test(d), ref = test(digits(tb.page, Math.max(d.length, 10)));
    bars($('ar-svg'), t, ref);
    $('ar-count').textContent = d.length + ' digit' + (d.length === 1 ? '' : 's');
    if (d.length < 40) { $('ar-read').innerHTML = '<span class="small">Type at least 40 digits, as randomly as you can, without looking at the table. A hundred is better.</span>'; return; }
    var said = [];
    said.push('<b>Repeats.</b> You put the same digit twice in a row ' + t.repeats + ' time' + (t.repeats === 1 ? '' : 's') + ' in ' + (t.n - 1) + ' (' + fmt(100 * t.repeatRate, 1) + '%); the table does it ' + fmt(100 * ref.repeatRate, 1) + '% of the time and a fair source 10%.' + (t.repeatRate < 0.06 ? ' Too few: avoiding repeats is the commonest tell of a person trying to be random.' : t.repeatRate > 0.16 ? ' Rather many.' : ' About right.'));
    said.push('<b>Evenness.</b> Chi-square ' + fmt(t.chi, 1) + ' (the table: ' + fmt(ref.chi, 1) + '). ' + (t.chi < CHI5 ? 'Within the 5% limit of 16.9: your digits are even enough.' : t.chi < CHI1 ? 'Past the 5% limit of 16.9: some digits are favoured.' : 'Past the 1% limit of 21.7: some digits are clearly favoured.') + (t.chi < 2 && t.n >= 60 ? ' Suspiciously even, in fact: chance is lumpier than that.' : ''));
    $('ar-read').innerHTML = said.map(function (s) { return '<p class="small">' + s + '</p>'; }).join('');
  }

  // ---------- plate 3: the Galton board ----------
  var gb = { rows: 10, bins: [], last: null, n: 0 }, rand = Math.random;
  function resetGalton() { gb.bins = []; for (var i = 0; i <= gb.rows; i++) gb.bins.push(0); gb.n = 0; gb.last = null; }
  function drawGalton() {
    var svg = $('gb-svg'); svg.innerHTML = '';
    var n = gb.rows, W = 560, top = 30, dy = 220 / n, dx = Math.min(44, 480 / (n + 1)), cx = W / 2;
    var px = function (row, k) { return cx + (k - row / 2) * dx; };
    for (var r = 0; r < n; r++) for (var k = 0; k <= r; k++) E('circle', { cx: px(r, k), cy: top + r * dy, r: 3.5, class: 'peg' }, svg);
    // bins
    var y0 = top + n * dy + 8, H = 150, max = 1, i;
    for (i = 0; i <= n; i++) max = Math.max(max, gb.bins[i], gb.n * binom(n, i) / Math.pow(2, n));
    for (i = 0; i <= n; i++) {
      var x = px(n, i), h = gb.bins[i] / max * H;
      E('rect', { x: x - dx / 2 + 2, y: y0 + H - h, width: dx - 4, height: h, class: 'heap' }, svg);
      E('line', { x1: x - dx / 2, x2: x - dx / 2, y1: y0, y2: y0 + H, class: 'wall' }, svg);
    }
    E('line', { x1: px(n, n) + dx / 2, x2: px(n, n) + dx / 2, y1: y0, y2: y0 + H, class: 'wall' }, svg);
    E('line', { x1: px(n, 0) - dx / 2, x2: px(n, n) + dx / 2, y1: y0 + H, y2: y0 + H, class: 'axis' }, svg);
    if (gb.n) {
      var pts = []; for (i = 0; i <= n; i++) pts.push(px(n, i) + ',' + (y0 + H - gb.n * binom(n, i) / Math.pow(2, n) / max * H));
      E('polyline', { points: pts.join(' '), class: 'curve' }, svg);
    }
    if (gb.last) {
      var p = [[cx, top - 22]], kk = 0;
      for (r = 0; r < n; r++) { p.push([px(r, kk), top + r * dy - 6]); kk += gb.last.path[r]; }
      p.push([px(n, kk), y0 + H - 8]);
      E('polyline', { points: p.map(function (q) { return q.join(','); }).join(' '), class: 'path' }, svg);
      E('circle', { cx: px(n, kk), cy: y0 + H - 8, r: 6, class: 'ball' }, svg);
    }
    var mean = gb.bins.reduce(function (s, c, j) { return s + c * j; }, 0) / (gb.n || 1);
    $('gb-read').innerHTML = '<span class="big">' + gb.n + ' ball' + (gb.n === 1 ? '' : 's') + '</span><br><span class="small">' + (gb.n ? 'Average bin ' + fmt(mean, 2) + ' (' + n / 2 + ' expected). The line is the binomial share C(' + n + ', k) / 2^' + n + ' of the balls.' : 'Drop some balls.') + (gb.last ? ' The last ball went ' + gb.last.path.map(function (x) { return x ? 'R' : 'L'; }).join('') + ', into bin ' + gb.last.bin + '.' : '') + '</span>';
  }
  function dropBalls(m) { for (var i = 0; i < m; i++) { gb.last = galton(gb.rows, rand); gb.bins[gb.last.bin]++; gb.n++; } drawGalton(); }

  // ---------- plate 4: Buffon's needle ----------
  var bn = { ratio: 0.8, N: 0, H: 0, shown: [] }, BD = 60;
  function drawBuffon() {
    var svg = $('bn-svg'); svg.innerHTML = '';
    var W = 560, Ht = 300, l = bn.ratio * BD;
    for (var y = 0; y <= Ht; y += BD) E('line', { x1: 0, x2: W, y1: y, y2: y, class: 'rule' }, svg);
    bn.shown.forEach(function (s) {
      var cx = s.x, cy = s.band * BD + s.y, dx = l / 2 * Math.cos(s.t), dy = l / 2 * Math.sin(s.t);
      E('line', { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy, class: 'needle' + (s.cross ? ' cross' : '') }, svg);
    });
    var est = piEstimate(bn.N, bn.H, l, BD);
    $('bn-read').innerHTML = '<span class="big">π ≈ ' + (bn.H ? fmt(est, 4) : '?') + '</span><br><span class="small">' + bn.N + ' needle' + (bn.N === 1 ? '' : 's') + ', ' + bn.H + ' across a line' + (bn.N ? ' (' + fmt(100 * bn.H / bn.N, 1) + '%; expected ' + fmt(200 * bn.ratio / Math.PI, 1) + '%)' : '') + '. Estimate = 2 × ' + fmt(bn.ratio, 2) + ' × ' + bn.N + ' / ' + bn.H + '. ' + (bn.H ? 'Off by ' + fmt(Math.abs(est - Math.PI), 4) + '.' : '') + '</span>';
  }
  function dropNeedles(m) {
    var l = bn.ratio * BD;
    for (var i = 0; i < m; i++) {
      var s = needle(rand, l, BD); bn.N++; if (s.cross) bn.H++;
      s.x = 20 + rand() * 520; s.band = Math.floor(rand() * 5);
      bn.shown.push(s); if (bn.shown.length > 400) bn.shown.shift();
    }
    drawBuffon();
  }

  // ---------- plates and start-up ----------
  var names = ['table', 'you', 'galton', 'buffon'];
  function show(t) {
    if (names.indexOf(t) < 0) t = 'table';
    names.forEach(function (n) { $('p-' + n).hidden = n !== t; });
    document.querySelectorAll('#tabs button').forEach(function (b) { var on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if (t === 'you') drawMine();
  }
  function start() {
    $('rt-page').addEventListener('change', function () { tb.page = Math.max(1, Math.round(+$('rt-page').value) || 1); $('rt-page').value = tb.page; tb.res = null; drawTable(); });
    $('rt-table').addEventListener('click', function (e) { var d = e.target.closest('.d'); if (!d) return; tb.start = +d.dataset.i; tb.res = null; drawTable(); });
    $('rt-rand').addEventListener('click', function () { tb.start = Math.floor(Math.random() * ROWS * GROUPS * 5); tb.res = null; drawTable(); });
    $('rt-draw').addEventListener('click', drawSample);
    drawTable();
    $('ar-mine').addEventListener('input', drawMine);
    $('ar-clear').addEventListener('click', function () { $('ar-mine').value = ''; drawMine(); });
    $('gb-rows').addEventListener('change', function () { gb.rows = +$('gb-rows').value; resetGalton(); drawGalton(); });
    $('gb-1').addEventListener('click', function () { dropBalls(1); });
    $('gb-100').addEventListener('click', function () { dropBalls(100); });
    $('gb-1000').addEventListener('click', function () { dropBalls(1000); });
    $('gb-reset').addEventListener('click', function () { resetGalton(); drawGalton(); });
    resetGalton(); drawGalton();
    $('bn-ratio').addEventListener('input', function () { bn.ratio = +$('bn-ratio').value; $('bn-ro').value = fmt(bn.ratio, 2); bn.N = 0; bn.H = 0; bn.shown = []; drawBuffon(); });
    $('bn-ro').value = fmt(bn.ratio, 2);
    $('bn-10').addEventListener('click', function () { dropNeedles(10); });
    $('bn-100').addEventListener('click', function () { dropNeedles(100); });
    $('bn-1000').addEventListener('click', function () { dropNeedles(1000); });
    $('bn-reset').addEventListener('click', function () { bn.N = 0; bn.H = 0; bn.shown = []; drawBuffon(); });
    drawBuffon();
    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.t); try { history.replaceState(null, '', '#' + b.dataset.t); } catch (e) {} }); });
    window.addEventListener('hashchange', function () { var t = location.hash.slice(1); if (names.indexOf(t) >= 0) show(t); });
    show(location.hash.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);

/* The hidden-picture maker: one repeating pattern whose repeats are closer or farther apart, as the hidden shape asks.
 * weave() ties dots along a row together, after Thimbleby, Inglis and Witten, "Displaying 3D Images: Algorithms for
 * Single-Image Random-Dot Stereograms", IEEE Computer 27 (1994). */
const { min, max, sin, cos, sqrt, abs, round, floor, hypot, PI, exp, atan2 } = Math;
const $ = i => document.getElementById(i);
const clamp = (v, a, b) => min(b, max(a, v));

// how far apart two equal dots stand for a depth z from 0 (back) to 1 (front)
export const apart = (z, P, o) => round(P * (o.cross ? 1 + 0.24 * o.deep * z : 1 - 0.24 * o.deep * z));

/* One row: z(x) in, a list out that gives for each x the x it copies its color from (itself where it is free). */
export function weave(z, W, P, o) {
  const same = new Int32Array(W);
  for (let x = 0; x < W; x++) same[x] = x;
  for (let x = 0; x < W; x++) {
    const s = apart(z(x), P, o);
    let l = x - (s >> 1), r = l + s;
    if (l < 0 || r >= W) continue;
    // tie l to r, keeping the ties that are there already
    let k = same[l];
    while (k !== l && k !== r) {
      if (k < r) { l = k; k = same[l]; }
      else { same[l] = r; l = r; r = k; k = same[l]; }
    }
    same[l] = r;
  }
  return same; // each points to the right, so colors are given from the right end
}

const SHAPES = {
  Heart: (x, y) => { const X = x * 1.25, Y = -y * 1.25 + 0.12, f = (X * X + Y * Y - 0.42) ** 3 - 1.4 * X * X * Y * Y * Y; return f < 0 ? 0.45 + 0.55 * clamp((-f / 0.07) ** 0.35, 0, 1) : 0; },
  Ball: (x, y) => { const r = hypot(x, y) / 0.82; return r < 1 ? 0.25 + 0.75 * sqrt(1 - r * r) : 0; },
  Ripples: (x, y) => { const r = hypot(x, y); return 0.5 + 0.5 * cos(9 * r) * exp(-0.8 * r); },
  Star: (x, y) => { const a = atan2(x, -y), r = hypot(x, y), k = (2 * PI) / 5, t = abs(((a % k) + 1.5 * k) % k - k / 2), e = (0.9 * 0.38 * sin(k / 2)) / (0.38 * sin(k / 2 - t) + sin(t)) ; return r < e ? 0.3 + 0.7 * (1 - r / e) : 0; },
  Ring: (x, y) => { const r = hypot(x, y * 1.35), d = (r - 0.66) / 0.24; return abs(d) < 1 ? 0.35 + 0.4 * sqrt(1 - d * d) + 0.2 * y : 0; },
  Stairs: (x) => clamp(floor((x + 1.2) / 0.4) / 5, 0, 1),
};
const S = { what: 'word', pattern: 'Dots', cross: false, deep: 0.7, tell: false, pic: null, tile: null, flip: false };

function depthMap(w, h) {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = w; c.height = h;
  const out = new Float32Array(w * h);
  if (SHAPES[S.what]) {
    const k = min(w, h) / 2;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out[j * w + i] = clamp(SHAPES[S.what]((i - w / 2) / k, (j - h / 2) / k), 0, 1);
    return out;
  }
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  if (S.what === 'word') {
    const t = $('text').value.trim() || ' ', words = t.split(/\s+/);
    // as many lines as make the letters largest
    let best = { f: 0, L: [t] };
    for (let n = 1; n <= words.length; n++) {
      const L = Array.from({ length: n }, () => []);
      words.forEach((q, i) => L[floor((i * n) / words.length)].push(q));
      const T = L.map(l => l.join(' '));
      x.font = '800 100px Hyperlegible, Arial, sans-serif';
      const f = min((0.8 * w) / max(...T.map(q => x.measureText(q).width / 100)), (0.8 * h) / (n * 0.95));
      if (f > best.f) best = { f, L: T };
    }
    x.font = `800 ${best.f}px Hyperlegible, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#e0e0e0';
    best.L.forEach((q, i) => x.fillText(q, w / 2, h / 2 + (i - (best.L.length - 1) / 2) * best.f * 0.95 + best.f * 0.04));
  } else if (S.pic) {
    const k = min(w / S.pic.width, h / S.pic.height), a = S.pic.width * k, b = S.pic.height * k;
    x.filter = `blur(${max(1, w / 500)}px)`;
    x.drawImage(S.pic, (w - a) / 2, (h - b) / 2, a, b);
    x.filter = 'none';
  }
  const d = x.getImageData(0, 0, w, h).data;
  let lo = 255, hi = 0;
  for (let i = 0; i < w * h; i++) { const v = 0.3 * d[4 * i] + 0.59 * d[4 * i + 1] + 0.11 * d[4 * i + 2]; out[i] = v; lo = min(lo, v); hi = max(hi, v); }
  for (let i = 0; i < w * h; i++) { out[i] = hi - lo < 2 ? 0 : S.what === 'word' ? out[i] / 255 : (out[i] - lo) / (hi - lo); if (S.what === 'picture' && S.flip) out[i] = 1 - out[i]; }
  return out;
}

const COLORS = [[14, 100, 120], [242, 237, 224], [201, 90, 52], [233, 184, 114], [40, 52, 66]];
function pattern(P, H, r) {
  // P wide and H high, as [red, green, blue] bytes
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = P; c.height = H;
  if (S.pattern === 'Confetti') {
    x.fillStyle = '#f2ede0'; x.fillRect(0, 0, P, H);
    for (let i = 0; i < (P * H) / (26 * r * r); i++) {
      const u = Math.random() * P, v = Math.random() * H, q = (1.2 + 2.6 * Math.random()) * r;
      x.fillStyle = `rgb(${COLORS[floor(Math.random() * 5)]})`;
      for (const o of [-P, 0, P]) { x.beginPath(); x.arc(u + o, v, q, 0, 2 * PI); x.fill(); }
    }
  } else if (S.pattern === 'Your own' && S.tile) {
    const h = max(1, round((P * S.tile.height) / S.tile.width));
    for (let y = 0; y < H; y += h) x.drawImage(S.tile, 0, y, P, h);
  } else {
    const n = max(1, round(r)), two = S.pattern === 'Black and white';
    for (let y = 0; y < H; y += n) for (let u = 0; u < P; u += n) { x.fillStyle = `rgb(${two ? (Math.random() < 0.5 ? '20,24,30' : '250,250,246') : COLORS[floor(Math.random() ** 1.3 * 5)]})`; x.fillRect(u, y, n, n); }
  }
  return x.getImageData(0, 0, P, H).data;
}

export function make(cv, w, h, dpr) {
  const W = round(w * dpr), H = round(h * dpr), P = round(clamp(w / 7, 56, 120) * dpr), o = { cross: S.cross, deep: S.deep };
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), im = x.createImageData(W, H), map = depthMap(W, H), out = im.data;
  if (S.tell) for (let i = 0; i < W * H; i++) { const v = 40 + 200 * map[i]; out[4 * i] = v * 0.9; out[4 * i + 1] = v; out[4 * i + 2] = v; out[4 * i + 3] = 255; }
  else {
    const tile = pattern(P, H, 2 * dpr);
    for (let y = 0; y < H; y++) {
      const same = weave(i => map[y * W + i], W, P, o);
      for (let i = W - 1; i >= 0; i--) {
        const a = 4 * (y * W + i), s = same[i], b = s === i ? 4 * (y * P + (((i - W) % P) + P) % P) : 4 * (y * W + s), src = s === i ? tile : out;
        out[a] = src[b]; out[a + 1] = src[b + 1]; out[a + 2] = src[b + 2]; out[a + 3] = 255;
      }
    }
  }
  x.putImageData(im, 0, 0);
  return { W, H, P, map, o };
}

let last = null, due = 0;
function draw() {
  const cv = $('pic'), w = cv.parentNode.clientWidth - 2, h = round(w * (w < 500 ? 0.95 : 0.62));
  last = make(cv, w, h, min(2, window.devicePixelRatio || 1));
  const P = clamp(w / 7, 56, 120);
  [...$('dots').children].forEach((d, i) => { d.style.left = `calc(50% + ${(i - 0.5) * P}px)`; });
  cv.setAttribute('aria-label', S.tell ? 'What is hidden, drawn as light and dark: light is near.' : 'A pattern with something hidden in its depth.');
  $('how').textContent = S.cross ? 'Cross your eyes slightly until the two dots above become three. Then let your eyes slide down into the picture and wait.' : 'Look through the picture, as if at something far behind it, until the two dots above become three. Then let your eyes slide down and wait.';
}
const soon = () => { cancelAnimationFrame(due); due = requestAnimationFrame(draw); };
function sync() {
  document.querySelectorAll('#what button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.what));
  document.querySelectorAll('#pattern button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.pattern));
  document.querySelectorAll('#eyes button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === 'cross') === S.cross));
  $('f-text').hidden = S.what !== 'word';
  $('f-pic').hidden = S.what !== 'picture';
  $('tell').setAttribute('aria-pressed', S.tell);
  $('tell').textContent = S.tell ? 'Hide it again' : 'Show what is hidden';
  $('save').disabled = S.tell;
  soon();
}
const load = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => { URL.revokeObjectURL(i.src); ok(i); }; i.onerror = () => no(new Error('not a picture')); i.src = URL.createObjectURL(f); });
if (typeof document !== 'undefined' && $('pic')) {
  const fill = (id, list) => { $(id).innerHTML = list.map(([v, t]) => `<button type="button" class="wy-btn" data-v="${v}">${t}</button>`).join(''); };
  fill('what', [['word', 'A word'], ...Object.keys(SHAPES).map(k => [k, k]), ['picture', 'Your own picture']]);
  fill('pattern', ['Dots', 'Black and white', 'Confetti', 'Your own'].map(k => [k, k]));
  try { S.cross = JSON.parse(localStorage.getItem('walleye-settings') || '{}').mode === 'cross'; } catch (e) { /* no settings yet */ }
  $('what').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { S.what = b.dataset.v; S.tell = false; sync(); } });
  $('pattern').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.v === 'Your own') return $('tile').click(); S.pattern = b.dataset.v; S.tell = false; sync(); });
  $('eyes').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { S.cross = b.dataset.v === 'cross'; sync(); } });
  $('text').addEventListener('input', () => { S.tell = false; sync(); });
  $('depth').addEventListener('input', () => { S.deep = +$('depth').value; soon(); });
  $('flip').addEventListener('change', () => { S.flip = $('flip').checked; soon(); });
  $('tell').addEventListener('click', () => { S.tell = !S.tell; sync(); });
  $('choose').addEventListener('click', () => $('file').click());
  const note = $('f-note').textContent;
  $('file').addEventListener('change', async () => { const f = $('file').files[0]; if (!f) return; try { S.pic = await load(f); $('f-note').textContent = note; S.tell = false; sync(); } catch (e) { $('f-note').textContent = 'This file could not be read as a picture.'; } });
  $('tile').addEventListener('change', async () => { const f = $('tile').files[0]; if (!f) return; try { S.tile = await load(f); S.pattern = 'Your own'; S.tell = false; sync(); } catch (e) { /* keep the pattern there was */ } });
  $('save').addEventListener('click', () => {
    const c = document.createElement('canvas');
    make(c, 1200, 750, 1);
    c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'hidden-picture.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
  });
  let w0 = 0;
  new ResizeObserver(() => { const w = $('pic').parentNode.clientWidth; if (w !== w0) { w0 = w; soon(); } }).observe($('pic').parentNode);
  (document.fonts?.load('800 100px Hyperlegible') || Promise.resolve()).then(sync, sync);
  window.walleyeMagic = { state: S, draw, last: () => last, apart };
}

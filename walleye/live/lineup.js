/* Two photographs from a phone, a step apart, turned into a stereo pair: matched, leveled, set in a window and cropped. Nothing leaves the device.
   The same steps as tools/align_pair.py, with small patches in place of its features. */
import { h, button, buttons, fmt, round, min, max, abs, hypot, floor, dice, clamp } from './kit.js';

const gray = (im, w, H) => {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = w; c.height = H; x.drawImage(im, 0, 0, w, H);
  const d = x.getImageData(0, 0, w, H).data, g = new Float32Array(w * H);
  for (let i = 0; i < g.length; i++) g[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
  return { g, w, h: H };
};
const halve = a => { const w = a.w >> 1, H = a.h >> 1, g = new Float32Array(w * H); for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { const i = 2 * y * a.w + 2 * x; g[y * w + x] = (a.g[i] + a.g[i + 1] + a.g[i + a.w] + a.g[i + a.w + 1]) / 4; } return { g, w, h: H }; };
// how alike two small patches are, whatever their brightness: 1 is the same
function patch(a, x, y, r) {
  if (x < r || y < r || x >= a.w - r || y >= a.h - r) return null;
  const v = new Float32Array((2 * r + 1) ** 2); let m = 0, k = 0;
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) m += v[k++] = a.g[(y + j) * a.w + x + i];
  m /= k; let s = 0; for (let i = 0; i < k; i++) { v[i] -= m; s += v[i] * v[i]; }
  s = Math.sqrt(s); if (s < 2 * (2 * r + 1)) return null; // too plain to tell apart
  for (let i = 0; i < k; i++) v[i] /= s;
  return v;
}
const like = (p, b, x, y, r) => { const q = patch(b, x, y, r); if (!q) return -1; let s = 0; for (let i = 0; i < p.length; i++) s += p[i] * q[i]; return s; };
function find(p, b, cx, cy, rx, ry, r) { let best = [-1, 0, 0]; for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) { const s = like(p, b, x, y, r); if (s > best[0]) best = [s, x, y]; } return best; }
const peak = (a, b, c) => { const d = a - 2 * b + c; return d < 0 ? clamp((a - c) / (2 * d), -0.5, 0.5) : 0; };
// places in the left picture and where they are in the right one, as pairs of [x, y] in px of the pictures given
export function matches(A, B) {
  const R = 5, pa = [A], pb = [B], out = [];
  while (pa.length < 4) { pa.push(halve(pa[pa.length - 1])); pb.push(halve(pb[pb.length - 1])); }
  const seek = (P, Q, x, y) => { // from the small copy to the large
    let cx = x, cy = y, s = 0;
    for (let l = 3; l >= 0; l--) {
      const p = patch(P[l], x >> l, y >> l, R), a = Q[l];
      if (!p) { if (l === 3) return null; continue; }
      const f = l === 3 ? find(p, a, x >> 3, y >> 3, round(a.w * 0.2), round(a.h * 0.12), R) : find(p, a, cx >> l, cy >> l, 3, 3, R);
      if (f[0] < 0.55) return null;
      [s, cx, cy] = [f[0], f[1] << l, f[2] << l];
    }
    return s > 0.78 ? [cx, cy, s] : null;
  };
  const step = max(12, round(A.w / 32));
  for (let gy = 0; gy + step <= A.h; gy += step) for (let gx = 0; gx + step <= A.w; gx += step) {
    let best = 0, x = 0, y = 0; // the liveliest corner of this square
    for (let j = max(8, gy); j < min(A.h - 8, gy + step); j += 2) for (let i = max(8, gx); i < min(A.w - 8, gx + step); i += 2) {
      let a = 0, b = 0, c = 0;
      for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const k = (j + v) * A.w + i + u, dx = A.g[k + 1] - A.g[k - 1], dy = A.g[k + A.w] - A.g[k - A.w]; a += dx * dx; b += dx * dy; c += dy * dy; }
      const e = (a + c) / 2 - hypot((a - c) / 2, b); if (e > best) { best = e; x = i; y = j; }
    }
    if (best < 900) continue;
    const q = seek(pa, pb, x, y);
    if (!q) continue;
    const back = seek(pb, pa, q[0], q[1]);
    if (!back || abs(back[0] - x) > 2 || abs(back[1] - y) > 2) continue; // it has to work both ways
    const p = patch(A, x, y, R), at = (i, j) => like(p, B, q[0] + i, q[1] + j, R);
    out.push([x, y, q[0] + peak(at(-1, 0), q[2], at(1, 0)), q[1] + peak(at(0, -1), q[2], at(0, 1))]);
  }
  return out;
}
const solve3 = rows => { // least squares for yl = a yr + b xr + c
  const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  for (const [xr, yr, yl] of rows) { const v = [yr, xr, 1, yl]; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) M[i][j] += v[i] * v[j]; }
  for (let i = 0; i < 3; i++) { let p = i; for (let k = i + 1; k < 3; k++) if (abs(M[k][i]) > abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; if (abs(M[i][i]) < 1e-9) return null; for (let k = 0; k < 3; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j < 4; j++) M[k][j] -= f * M[i][j]; } }
  return M.map((r, i) => r[3] / r[i]);
};
const share = (v, q) => { const s = [...v].sort((a, b) => a - b); return s[clamp(round(q * (s.length - 1)), 0, s.length - 1)]; };
/* How to turn, size and shift the right picture so that the same thing is at the same height in both. Sideways differences are the depth and are left alone,
   but for one shift that puts the nearest things at the window. All lengths are shares of the width; x and y are from the middle. */
export function fit(m, w, H) {
  const rows = m.map(([xl, yl, xr, yr]) => [(xr - w / 2) / w, (yr - H / 2) / w, (yl - H / 2) / w, (xl - w / 2) / w]), r = dice(5), tol = 0.004;
  if (rows.length < 20) return null;
  let keep = [];
  for (let k = 0; k < 600; k++) {
    const s = solve3([0, 1, 2].map(() => rows[floor(r() * rows.length)]));
    if (!s || abs(s[0] - 1) > 0.25 || abs(s[1]) > 0.3) continue;
    const ok = rows.filter(q => abs(s[0] * q[1] + s[1] * q[0] + s[2] - q[2]) < tol);
    if (ok.length > keep.length) keep = ok;
  }
  if (keep.length < 16 || keep.length < 0.3 * rows.length) return null;
  const [a, b, ty] = solve3(keep), side = keep.map(q => q[3] - (a * q[0] - b * q[1])), mid = share(side, 0.5), d = side.filter(v => abs(v - mid) < 0.12);
  return { a, b, ty, tx: share(d, 0.97), deep: share(d, 0.97) - share(d, 0.03), off: share(keep.map(q => abs(a * q[1] + b * q[0] + ty - q[2])), 0.5), n: keep.length, turn: (Math.atan2(b, a) * 180) / Math.PI, size: hypot(a, b) };
}
// both pictures as canvases, the right one put right, cut to the part they share
export function make(L, R, f, slide = 0, wide = 1600) {
  const w = min(wide, L.w), H = round((w * L.h) / L.w), draw = (im, g) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = H; x.imageSmoothingQuality = 'high'; if (g) x.setTransform(g.a, g.b, -g.b, g.a, w / 2 + (g.tx + slide) * w, H / 2 + g.ty * w); else x.translate(w / 2, H / 2); x.drawImage(im, -w / 2, -H / 2, w, H); return c; };
  const l = draw(L.im), r = draw(R.im, f);
  if (!f) return { l, r, box: { x: 0, y: 0, w, h: H } };
  // the largest box, shrunk from all sides alike, that lies inside the turned picture
  const D = f.a * f.a + f.b * f.b, inside = (x, y) => { const u = x - w / 2 - (f.tx + slide) * w, v = y - H / 2 - f.ty * w, p = (f.a * u + f.b * v) / D, q = (f.a * v - f.b * u) / D; return abs(p) <= w / 2 - 1 && abs(q) <= H / 2 - 1; };
  let x0 = 0, x1 = w, y0 = 0, y1 = H;
  for (let k = 0; k < 4 * w && x1 - x0 > 40 && y1 - y0 > 40; k++) {
    const c = [inside(x0, y0), inside(x1, y0), inside(x1, y1), inside(x0, y1)];
    if (c.every(Boolean)) break;
    // move the side whose two corners are both out; otherwise all of them a little
    if (!c[0] && !c[3]) x0++; else if (!c[1] && !c[2]) x1--; else if (!c[0] && !c[1]) y0++; else if (!c[2] && !c[3]) y1--;
    else if (!c[0]) (k & 1 ? x0++ : y0++); else if (!c[1]) (k & 1 ? x1-- : y0++); else if (!c[2]) (k & 1 ? x1-- : y1--); else (k & 1 ? x0++ : y1--);
  }
  return { l, r, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
}
export function lineUp(L, R) {
  const w = 512, H = round((w * L.h) / L.w), A = gray(L.im, w, H);
  let f = fit(matches(A, gray(R.im, w, H)), w, H);
  if (!f) return null;
  // once more from the picture put level, which finds more and finds it finer
  const c = make({ ...L, w: 1024, h: round((1024 * L.h) / L.w) }, R, { ...f, tx: 0 }, 0, 1024).r, g = fit(matches(A, gray(c, w, H)), w, H);
  if (!g || g.n < 0.7 * f.n) return f;
  const a = g.a * f.a - g.b * f.b, b = g.a * f.b + g.b * f.a, ty = g.a * f.ty + g.ty; // one after the other: turns multiply, shifts add
  f = { ...g, a, b, ty, tx: g.tx - g.b * f.ty, turn: (Math.atan2(b, a) * 180) / Math.PI, size: hypot(a, b) };
  return f;
}
const load = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok({ im, w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => no(new Error('This picture could not be opened. Photographs saved as HEIC may have to be saved as JPEG first.')); im.src = src; });

export default host => {
  const S = { slide: 0 };
  let L = null, R = null, f = null, made = null, own = false, msg = '', name = 'stereo', busy = false;
  const blank = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 3; return c; })();
  const redo = () => { made = L && R ? make(L, R, f, S.slide) : null; host.refresh(); };
  async function show(a, b, straight) {
    [L, R] = await Promise.all([load(a), load(b)]);
    f = null; S.slide = 0; redo();
    if (straight) await line();
    host.panel();
  }
  async function line() {
    busy = true; msg = 'Looking for the same places in both pictures.'; host.refresh();
    await new Promise(r => setTimeout(r, 60)); // so that the words are seen
    try { f = lineUp(L, R); } catch (e) { f = null; }
    busy = false;
    msg = f ? '' : 'I could not match these two. They need to show the same thing, from places a step apart.';
    redo(); host.panel();
  }
  const example = () => { own = false; msg = ''; name = 'stereo'; return show(new URL('../items/lineup-L.jpg', import.meta.url).href, new URL('../items/lineup-R.jpg', import.meta.url).href); };
  async function take(files) {
    const p = [...files].filter(x => /^image\//.test(x.type) || /\.(jpe?g|png|webp|avif|heic)$/i.test(x.name)).slice(0, 2);
    if (p.length < 2) { msg = 'Choose two photographs at once: the left one and the right one.'; host.refresh(); return host.panel(); }
    // the first taken is the left one: by the time of the file, then by its name
    p.sort((a, b) => a.lastModified - b.lastModified || a.name.localeCompare(b.name, 'en', { numeric: true }));
    const u = p.map(x => URL.createObjectURL(x));
    try { own = true; name = p[0].name.replace(/\.[^.]+$/, '').slice(0, 40) || 'stereo'; await show(...u, true); } catch (e) { msg = e.message; host.refresh(); host.panel(); }
    u.forEach(x => URL.revokeObjectURL(x));
  }
  const cut = c => { const b = made.box, k = document.createElement('canvas'); k.width = b.w; k.height = b.h; k.getContext('2d').drawImage(c, -b.x, -b.y); return k; };
  function card(kind) {
    const l = cut(made.l), r = cut(made.r), c = document.createElement('canvas'), x = c.getContext('2d');
    if (kind === 'red-cyan') {
      c.width = l.width; c.height = l.height; x.drawImage(l, 0, 0);
      const p = x.getImageData(0, 0, c.width, c.height), q = r.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < q.length; i += 4) { p.data[i] = 0.299 * p.data[i] + 0.587 * p.data[i + 1] + 0.114 * p.data[i + 2]; p.data[i + 1] = q[i + 1]; p.data[i + 2] = q[i + 2]; }
      x.putImageData(p, 0, 0);
    } else {
      const g = round(l.width * 0.02), two = kind === 'crossed' ? [r, l] : [l, r];
      c.width = 2 * l.width + 3 * g; c.height = l.height + 2 * g; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(two[0], g, g); x.drawImage(two[1], 2 * g + l.width, g);
    }
    return c;
  }
  const save = kind => () => card(kind).toBlob(b => { const a = h('a', { href: URL.createObjectURL(b), download: `${name}-${kind}.jpg` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); host.say('Saved.'); }, 'image/jpeg', 0.92);
  const stop = e => e.preventDefault(), drop = e => { e.preventDefault(); if (e.dataTransfer?.files?.length) take(e.dataTransfer.files); };
  const me = {
    alt: 'A pair of photographs.',
    ready: example(),
    enter() { addEventListener('dragover', stop); addEventListener('drop', drop); },
    leave() { removeEventListener('dragover', stop); removeEventListener('drop', drop); },
    knobs: [{ label: 'Depth', min: -6, max: 6, step: 0.1, get: () => 100 * S.slide, set: v => { S.slide = v / 100; if (f) redo(); }, text: v => (abs(v) < 0.05 ? '0' : (v > 0 ? '+' : '') + fmt(v, 1)) }],
    photo() {
      if (!made) return { L: { im: blank, x: 0, y: 0, w: 4, h: 3 }, R: { im: blank, x: 0, y: 0, w: 4, h: 3 }, shift: 0, dy: 0, aspect: 4 / 3 };
      return { L: { im: made.l, ...made.box }, R: { im: made.r, ...made.box }, shift: 0, dy: 0, aspect: made.box.w / made.box.h };
    },
    line: () => msg || (f ? `Lined up: turned ${fmt(abs(f.turn), 1)}\u00b0, sized by ${fmt(abs(100 * (f.size - 1)), 1)}%, moved ${fmt(abs(100 * f.ty), 1)}% up or down.` : own ? 'As they came. If they are crooked, the eyes cannot hold them.' : 'A pair from 1868, put crooked on purpose. The eyes cannot hold it together.'),
    buttons: () => (busy || !L ? [null, null] : f ? ['As they were', 'Swap the eyes'] : [null, 'Line them up']),
    step(d) { if (!f) return void line(); if (d < 0) { f = null; S.slide = 0; redo(); host.panel(); } else { [L, R] = [R, L]; line(); } },
    save: () => ({}),
    load() {},
    panel(el) {
      const pick = h('input', { type: 'file', multiple: true, hidden: true, accept: 'image/*', onchange: () => take(pick.files) });
      el.append(h('div', { class: 'drop' }, button('Choose two photographs', () => pick.click()), h('p', {}, 'or drop them anywhere on this page'), pick));
      if (msg && !busy) el.append(h('p', { class: 'bad', role: 'alert' }, msg));
      if (f) el.append(h('h2', {}, 'Save it'), buttons(button('For parallel eyes', save('parallel')), button('For crossed eyes', save('crossed')), button('For red-cyan glasses', save('red-cyan'))),
        h('p', {}, `${f.n} places were matched. After lining up, half of them agree in height to within ${fmt(100 * f.off, 2)}% of the width. From the nearest to the farthest, things shift sideways by ${fmt(100 * f.deep, 1)}% of the width${f.deep > 0.045 ? '. That is a lot: take a smaller step next time, or stand farther away.' : f.deep < 0.006 ? '. That is very little: take a larger step next time.' : ', which is comfortable.'}`));
      if (!own) el.append(h('p', {}, 'The example is Eadweard Muybridge\u2019s own camp in Yosemite Valley, from the library. The right picture was turned, enlarged and shifted for this demo.'));
      else el.append(buttons(button('Back to the example', () => example())));
      el.append(h('h2', {}, 'How to take them'),
        h('ol', {}, h('li', {}, 'Hold the phone level and take one picture, standing on your left foot.'), h('li', {}, 'Shift your weight to the right foot, so the phone moves about 6 cm sideways. Do not turn it.'), h('li', {}, 'Take the second. Nothing should have moved in between.')),
        h('p', {}, 'For a mug on a table, move less: about a thirtieth of the way to the nearest thing.'),
        h('p', {}, 'If the depth comes out inside out, press \u201cSwap the eyes\u201d. The Depth slider moves everything back behind the frame, to the right, or forward, to the left.'),
        h('p', { class: 'muted' }, 'All of this is worked out by your browser. The photographs are not uploaded, and they are gone when you close the page.'));
    },
  };
  return me;
};

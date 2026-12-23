/* One solid that casts three letters: what is left when three letters are cut through the same block. */
import { plain, range, h, button, buttons, soup } from './kit.js';

await globalThis.document?.fonts?.load('800 120px Hyperlegible').catch(() => 0);
const N = 26;
const cv = typeof document === 'undefined' ? null : document.createElement('canvas');
function letter(t) {
  // the letter stretched to fill an N by N grid
  const x = cv.getContext('2d', { willReadFrequently: true }), B = 160;
  cv.width = cv.height = B;
  x.font = '800 120px Hyperlegible, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000';
  x.fillText(t, B / 2, B / 2);
  const d = x.getImageData(0, 0, B, B).data, on = (i, j) => d[4 * (B * j + i) + 3] > 127;
  let a = B, b = 0, c = B, e = 0;
  for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) if (on(i, j)) { a = Math.min(a, i); b = Math.max(b, i); c = Math.min(c, j); e = Math.max(e, j); }
  if (a > b) return range(N, () => range(N, () => false));
  return range(N, j => range(N, i => on(Math.round(a + ((i + 0.5) / N) * (b - a + 1) - 0.5), Math.round(c + ((j + 0.5) / N) * (e - c + 1) - 0.5))));
}
export default host => {
  const S = { t: 'GEB' };
  let made = null;
  function make() {
    const [A, B, C] = [...S.t].map(letter), k = 1.24 / N, at = i => (i - N / 2) * k; // y runs down in a letter, up in space
    // the first letter read from the front, the second from the right, the third from above
    const full = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < N && y < N && z < N && A[N - 1 - y][x] && B[N - 1 - y][N - 1 - z] && C[z][x];
    const F = [];
    let bad = 0;
    const got = [A, B, C].map(() => range(N, () => range(N, () => false)));
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (let z = 0; z < N; z++) {
      if (!full(x, y, z)) continue;
      got[0][N - 1 - y][x] = got[1][N - 1 - y][N - 1 - z] = got[2][z][x] = true;
      const X = at(x), Y = at(y), Z = at(z), a = X + k, b = Y + k, c = Z + k;
      if (!full(x - 1, y, z)) F.push([[X, Y, Z], [X, Y, c], [X, b, c], [X, b, Z]]);
      if (!full(x + 1, y, z)) F.push([[a, Y, Z], [a, b, Z], [a, b, c], [a, Y, c]]);
      if (!full(x, y - 1, z)) F.push([[X, Y, Z], [a, Y, Z], [a, Y, c], [X, Y, c]]);
      if (!full(x, y + 1, z)) F.push([[X, b, Z], [X, b, c], [a, b, c], [a, b, Z]]);
      if (!full(x, y, z - 1)) F.push([[X, Y, Z], [X, b, Z], [a, b, Z], [a, Y, Z]]);
      if (!full(x, y, z + 1)) F.push([[X, Y, c], [a, Y, c], [a, b, c], [X, b, c]]);
    }
    [A, B, C].forEach((l, i) => l.forEach((r, j) => r.forEach((v, q) => { if (v && !got[i][j][q]) bad++; })));
    // the shadows, a strip for each run of squares
    const w = -1, sh = [];
    got.forEach((l, i) => l.forEach((r, j) => {
      for (let q = 0; q < N; q++) {
        if (!r[q]) continue;
        let e = q; while (e < N && r[e]) e++;
        const a = at(q), b = at(e), y0 = at(N - 1 - j), y1 = y0 + k;
        sh.push(i === 0 ? [[a, y0, w], [b, y0, w], [b, y1, w], [a, y1, w]] : i === 1 ? [[w, y0, -a], [w, y0, -b], [w, y1, -b], [w, y1, -a]] : [[a, w, at(j)], [b, w, at(j)], [b, w, at(j) + k], [a, w, at(j) + k]]);
        q = e;
      }
    }));
    const e = 1.02, o = -1.012, wall = [[[-e, -e, o], [e, -e, o], [e, e, o], [-e, e, o]], [[o, -e, -e], [o, e, -e], [o, e, e], [o, -e, e]], [[-e, o, -e], [e, o, -e], [e, o, e], [-e, o, e]]];
    const mesh = [soup(wall, { color: 'surface', back: 'surface' }), soup(sh, { color: 'ink', back: 'ink' })];
    if (F.length) mesh.push(soup(F, { color: 'up' }));
    return { bad: bad / [A, B, C].flat(2).filter(Boolean).length, mesh };
  }
  const me = {
    view: { yaw: 38, pitch: 28 },
    views: [{ name: 'First', yaw: 0, pitch: 0 }, { name: 'Second', yaw: 90, pitch: 0 }, { name: 'Third', yaw: 0, pitch: 85 }],
    alt: 'A strange solid with a letter as its shadow on each of three walls.',
    line() { made ??= make(); return made.bad > 0.02 ? `These three spoil each other: ${Math.max(1, Math.round(100 * made.bad))}% of the letters cannot be filled by any solid.` : made.bad ? 'Almost: a few specks are missing, and no solid can do better with these three.' : 'One solid, three shadows. Turn it, or use the buttons, to read each letter.'; },
    save: () => S,
    load: o => { S.t = String(o.t).slice(0, 3); made = null; },
    scene() { made ??= make(); return plain([], [], made.mesh, 1.5); },
    panel(el) {
      const set = t => { S.t = t; made = null; host.refresh(); host.panel(); };
      const inp = h('input', { type: 'text', maxlength: '3', value: S.t, autocapitalize: 'characters', spellcheck: 'false', oninput: () => { const t = [...inp.value.toUpperCase().replace(/\s/g, '')]; if (t.length === 3) { S.t = t.join(''); made = null; host.refresh(); } } });
      el.append(h('h2', {}, 'Make your own'), h('label', {}, 'Three letters or numbers', inp),
        buttons(...['GEB', 'RED', 'BUS', 'PHD', 'WOW', 'CAT'].map(t => button(t, () => set(t)))),
        h('p', {}, 'The solid is every part of the block that lies inside all three letters at once.'),
        h('p', { class: 'muted' }, 'The carving on the cover of G\u00f6del, Escher, Bach does this with G, E and B.'));
    },
  };
  return me;
};

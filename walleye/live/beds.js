/* Layers of rock under a valley: how their edges bend where the ground is cut, the "rule of Vs". North is into the picture. */
import { DEG, add, dot, cutFace, soup, range, plain, sin, cos, tan, atan2, sqrt, round, abs, h, button, buttons, floor } from './kit.js';

const FALL = 0.24, T = 0.17, BOTTOM = -0.95; // the stream falls to the south this steeply; how thick a layer is
const COL = ['#d9c08a', '#9db5a0', '#c98a5a', '#b9b2a6'], KEY = 'up';
const ground = (x, z) => -FALL * z + 0.62 * (sqrt(x * x + 0.03) - 0.173) - 0.12;
const WIND = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];

export default host => {
  const S = { dip: 40, dir: 0 };
  const norm = () => [sin(S.dir * DEG) * sin(S.dip * DEG), cos(S.dip * DEG), -cos(S.dir * DEG) * sin(S.dip * DEG)];
  const at = [0, ground(0, 0), 0];
  const layer = g => (((floor(g / T) % 5) + 5) % 5);
  const paint = k => (k === 0 ? KEY : COL[k - 1]);
  // the shapes that show: the ground as squares, and the four sides of the block in strips
  const N = 26, faces = [];
  const p = (x, z) => [x, ground(x, z), z];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const a = -1 + (2 * i) / N, b = -1 + (2 * j) / N, d = 2 / N;
    faces.push([p(a, b), p(a, b + d), p(a + d, b)], [p(a + d, b), p(a, b + d), p(a + d, b + d)]);
  }
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) {
    const a = -1 + (2 * i) / N, d = 2 / N;
    faces.push([p(a, s), p(a + d, s), [a + d, BOTTOM, s], [a, BOTTOM, s]], [p(s, a), p(s, a + d), [s, BOTTOM, a + d], [s, BOTTOM, a]]);
  }
  const rule = () => {
    const d = ((S.dir % 360) + 360) % 360, a = -cos(d * DEG), t = tan(S.dip * DEG) * a; // the fall of the layers down the valley
    if (S.dip < 3) return 'Level layers. Their edges follow the contour lines, up one bank and back.';
    if (S.dip > 86) return 'Upright layers. Hills make no difference: the edges run dead straight.';
    if (abs(a) < 0.35) return 'The layers lean across the valley, so the two banks look different.';
    if (a < 0) return 'The layers fall upstream. The V points upstream.';
    if (abs(t - FALL) < 0.05) return 'The layers fall just like the stream, so an edge never crosses it.';
    return t > FALL ? 'The layers fall downstream, steeper than the stream. The V points downstream.' : 'They fall downstream, but less than the stream. A long V points upstream.';
  };
  const me = {
    view: { yaw: 28, pitch: 42 },
    views: [{ name: 'As on a map', yaw: 0, pitch: 85 }, { name: 'Up the valley', yaw: 0, pitch: 24 }],
    baseline: 1.1,
    alt: 'A block of ground with a valley, cut through tilted layers of rock in five colors.',
    knobs: [
      { label: 'Dip', min: 0, max: 90, step: 1, unit: '\u00b0', play: true, seconds: 9, get: () => S.dip, set: v => { S.dip = v; me.map?.(); } },
      { label: 'Falls to', min: 0, max: 360, step: 5, get: () => S.dir, set: v => { S.dir = v; me.map?.(); }, text: v => WIND[round((v % 360) / 45) % 8] },
    ],
    line: rule,
    save: () => S,
    load: o => { S.dip = +o.dip || 0; S.dir = +o.dir || 0; },
    scene() {
      const n = norm(), c = dot(n, at), bins = [[], [], [], [], []];
      for (const f of faces) {
        const g = f.map(q => dot(n, q) - c), lo = floor(Math.min(...g) / T + 1e-6), hi = floor(Math.max(...g) / T - 1e-6);
        for (let k = lo; k <= hi; k++) {
          let q = f;
          if (k < hi) q = cutFace(q, n, c + (k + 1) * T);
          if (q && k > lo) q = cutFace(q, n.map(v => -v), -(c + k * T));
          if (q) bins[layer((k + 0.5) * T)].push(q);
        }
      }
      const lines = [{ pts: range(31, i => { const q = p(0, -1 + i / 15); return [q[0], q[1] + 0.008, q[2]]; }), color: 'low', width: 3.6 }];
      const points = [{ at: [0, ground(0, -1) + 0.02, -1.12], radius: 0.01, color: 'ink', label: 'N' }, { at: [0.03, ground(0, 0.8) + 0.05, 0.86], radius: 0.01, color: 'low', label: 'stream' }];
      return plain(points, lines, bins.map((b, k) => soup(b, { color: paint(k), back: paint(k) })), 1.42, [0, -0.2, 0]);
    },
    panel(el) {
      const cv = h('canvas', { width: 240, height: 240, role: 'img', 'aria-label': 'The same ground as a geological map.' });
      me.map = () => {
        const x = cv.getContext('2d'), n = norm(), c = dot(n, at), im = x.createImageData(240, 240);
        const rgb = [0, 1, 2, 3, 4].map(k => { x.fillStyle = k ? COL[k - 1] : host.colour(KEY); x.fillRect(0, 0, 1, 1); return x.getImageData(0, 0, 1, 1).data.slice(); });
        for (let j = 0; j < 240; j++) for (let i = 0; i < 240; i++) {
          const X = -1 + i / 120, Z = -1 + j / 120, y = ground(X, Z), e = rgb[layer(dot(n, [X, y, Z]) - c)], o = 4 * (240 * j + i);
          const line = floor(y / 0.12) !== floor(ground(X + 1 / 120, Z) / 0.12) || floor(y / 0.12) !== floor(ground(X, Z + 1 / 120) / 0.12) ? 0.72 : 1;
          im.data[o] = e[0] * line; im.data[o + 1] = e[1] * line; im.data[o + 2] = e[2] * line; im.data[o + 3] = 255;
        }
        x.putImageData(im, 0, 0);
        x.strokeStyle = host.colour('low'); x.lineWidth = 3; x.beginPath(); x.moveTo(120, 0); x.lineTo(120, 240); x.stroke();
      };
      me.map();
      el.append(h('h2', {}, 'The same ground as a map'), cv,
        h('p', { class: 'muted' }, 'North is up. Thin lines join places of the same height. The blue line is the stream, running south.'),
        buttons(...[['Level', 0, 0], ['Falls upstream', 40, 0], ['Falls downstream', 40, 180], ['Falls less than the stream', 7, 180], ['Upright', 90, 45]]
          .map(([t, dip, dir]) => button(t, () => { S.dip = dip; S.dir = dir; me.map(); host.refresh(); }))));
    },
  };
  return me;
};

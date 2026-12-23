/* The Menger sponge cut square to its long diagonal. The cut face is full of six-pointed stars. */
import { plain, soup, cutFace, cutSolid, boxFaces, range, dot, add, round, h, floor, sqrt } from './kit.js';

const N = [1 / sqrt(3), 1 / sqrt(3), 1 / sqrt(3)];
function solid(level) {
  const n = 3 ** level, hole = (x, y, z) => { for (; x || y || z; x = floor(x / 3), y = floor(y / 3), z = floor(z / 3)) if ((x % 3 === 1) + (y % 3 === 1) + (z % 3 === 1) > 1) return true; return false; };
  const full = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < n && y < n && z < n && !hole(x, y, z), cubes = [], skin = [], w = 2 / n;
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) {
    if (!full(x, y, z)) continue;
    const lo = [x, y, z].map(v => v * w - 1), f = boxFaces(lo, lo.map(v => v + w));
    cubes.push({ f, lo: (lo[0] + lo[1] + lo[2]) * N[0], hi: (lo[0] + lo[1] + lo[2] + 3 * w) * N[0] });
    [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]].forEach((d, k) => { if (!full(x + d[0], y + d[1], z + d[2])) skin.push(f[k]); });
  }
  return { cubes, skin };
}
export default host => {
  const S = { cut: 0.5, n: 2 }, made = {};
  const me = {
    view: { yaw: 45, pitch: 35.3 },
    views: [{ name: 'Facing the cut', yaw: 45, pitch: 35.3 }, { name: 'From the side', yaw: -10, pitch: 18 }],
    baseline: 1.1,
    alt: 'A cube with square holes cut through it again and again, sliced across its corner.',
    knobs: [{ label: 'Cut', min: 0, max: 1, step: 0.005, play: true, seconds: 9, get: () => S.cut, set: v => (S.cut = v), text: v => round(100 * v) + '%' }],
    count: () => [S.n - 1, 3],
    step(d) { S.n = Math.max(1, Math.min(3, S.n + d)); },
    line() {
      const near = Math.abs(S.cut - 0.5) < 0.012;
      return near ? 'Cut exactly in half, corner to corner: every hole in the cut is a six-pointed star.' : ['One round of holes.', 'Two rounds of holes.', 'Three rounds of holes.'][S.n - 1] + ' Slide the cut to the middle and look at the face.';
    },
    save: () => S,
    load: o => { S.cut = +o.cut || 0; S.n = Math.max(1, Math.min(3, o.n | 0)); },
    scene() {
      const m = (made[S.n] ??= solid(S.n)), c = sqrt(3) * (1 - 2 * S.cut) + 1e-6, caps = [];
      const kept = m.skin.map(f => cutFace(f, N, c)).filter(Boolean);
      for (const q of m.cubes) if (q.lo < c && q.hi > c) { const cap = cutSolid(q.f, N, c).cap; if (cap) caps.push(cap.map(p => add(p, N, 0.0005))); }
      const M = [];
      if (kept.length) M.push(soup(kept, { color: 'surface', back: 'surface' }));
      if (caps.length) M.push(soup(caps, { color: 'up', back: 'up' }));
      const L = [];
      for (const a of [-1, 1]) for (const b of [-1, 1]) L.push({ pts: [[-1, a, b], [1, a, b]], color: 'faint', width: 1 }, { pts: [[a, -1, b], [a, 1, b]], color: 'faint', width: 1 }, { pts: [[a, b, -1], [a, b, 1]], color: 'faint', width: 1 });
      return plain([], L, M, 1.7);
    },
    panel(el) {
      el.append(h('h2', {}, 'How it is made'),
        h('p', {}, 'Cut a cube into 27 small ones. Take away the middle of each side and the one in the center. Do the same to each of the 20 that are left, and again.'),
        h('p', {}, 'All the holes are square and run straight through. Even so, the slanted cut shows stars.'),
        h('p', { class: 'muted' }, 'The arrows beside the caption add or take away a round. The third is heavy work, so it moves slowly.'));
    },
  };
  return me;
};

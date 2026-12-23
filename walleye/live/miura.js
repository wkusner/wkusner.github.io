/* The Miura fold: a sheet that opens in both directions with one pull. Every panel keeps its shape at every step. */
import { DEG, plain, range, sin, cos, tan, sqrt, round, h } from './kit.js';

const NX = 8, NZ = 6; // panels each way
export default host => {
  const S = { fold: 35, lean: 60 };
  const size = f => {
    const g = S.lean * DEG, t = f * DEG, k = cos(t) * tan(g), a = 1, b = 0.8;
    return { H: a * sin(t) * sin(g), S: (b * k) / sqrt(1 + k * k), L: a * sqrt(1 - (sin(t) * sin(g)) ** 2), V: b / sqrt(1 + k * k) };
  };
  const me = {
    view: { yaw: 24, pitch: 38 },
    views: [{ name: 'From above', yaw: 0, pitch: 85 }, { name: 'Along the folds', yaw: 0, pitch: 8 }],
    baseline: 1.1,
    alt: 'A sheet of slanted panels folded in zigzags both ways.',
    knobs: [
      { label: 'Fold', min: 0, max: 86, step: 1, play: true, seconds: 7, get: () => S.fold, set: v => (S.fold = v), text: v => round((100 * v) / 86) + '%' },
      { label: 'Slant', min: 45, max: 80, step: 1, unit: '\u00b0', get: () => S.lean, set: v => (S.lean = v) },
    ],
    line() {
      const a = size(0), b = size(S.fold);
      if (S.fold < 1) return 'Flat. Now fold it: both directions close at the same time.';
      return `${round((100 * b.S) / a.S)}% as wide and ${round((100 * b.L) / a.L)}% as long, all in one movement.`;
    },
    save: () => S,
    load: o => { S.fold = +o.fold || 0; S.lean = +o.lean || 60; },
    scene() {
      const { H, S: s, L, V } = size(S.fold);
      const vertices = [], q = [[], []], at = (i, j) => i * (NZ + 1) + j;
      for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) vertices.push([(i - NX / 2) * s, (j % 2 ? H : 0) - H / 2, (j - NZ / 2) * L + (i % 2 ? V / 2 : -V / 2)]);
      for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) q[(i + j) % 2].push([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
      const M = q.map((faces, k) => ({ vertices, faces, color: k ? '#e9b872' : 'accent', back: k ? '#f1dcb8' : 'surface', wire: true, edgeColor: 'ink' }));
      return plain([], [], M, 3.5);
    },
    panel(el) {
      el.append(h('h2', {}, 'Why it is useful'),
        h('p', {}, 'It has one way to move. Pull two opposite corners and the whole sheet opens; push them and it closes. Nothing bends except the creases.'),
        h('p', {}, 'Koryo Miura worked it out for solar panels that must open in space. It also makes a map that is easy to put away.'),
        h('p', { class: 'muted' }, 'Fold one yourself: fold a strip into equal zigzags, then fold the strip back and forth at a slant.'));
    },
  };
  return me;
};

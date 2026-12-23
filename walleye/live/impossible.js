/* The impossible triangle, as a real object. From one place it closes; from anywhere else, and to two eyes, it does not. */
import { plain, soup, cutSolid, boxFaces, add, sub, mul, dot, cross, unit, h, sqrt, mix, len } from './kit.js';

const D = 9, L = 4, W = unit([1, 1, 1]), MID = [(5 * L) / 6, L / 2, L / 6].map(v => v + 0.5), R = 3.6;
// what is left of a solid when everything behind or in front of a flat patch, seen from the one good place, is taken away
function without(solid, patch) {
  const m = mul(patch.reduce((a, b) => add(a, b)), 1 / patch.length), out = [];
  let rest = solid;
  patch.forEach((p, i) => {
    const q = patch[(i + 1) % patch.length];
    let n = unit(cross(sub(q, p), W));
    if (dot(n, sub(m, p)) > 0) n = mul(n, -1); // pointing out of the patch
    const c = dot(n, p), far = cutSolid(rest, mul(n, -1), -c), near = cutSolid(rest, n, c);
    if (far.faces.length) out.push([...far.faces, ...(far.cap ? [far.cap] : [])]);
    rest = [...near.faces, ...(near.cap ? [near.cap] : [])];
  });
  return out;
}
// lined up for an eye far away, then drawn in toward the eye so that it lines up for one at distance D
const near = p => { const q = sub(p, MID), w = dot(q, W), k = 1 - w / (D * R); return add(add(MID, W, w), sub(q, mul(W, w)), k); };

const TONE = ['#0e6478', '#7fc4d2', '#3d96aa', '#0a4351'];
export default host => {
  const S = { t: 0 };
  const me = {
    view: { yaw: 45, pitch: 35.264 },
    views: [{ name: 'The one good place', yaw: 45, pitch: 35.264 }, { name: 'A step to the left', yaw: 20, pitch: 30 }, { name: 'From behind', yaw: -120, pitch: 20 }],
    distance: D,
    baseline: 0.8,
    alt: 'Three square beams that seem to join in a triangle that cannot exist.',
    line() { return 'One eye sees a closed triangle. Two eyes see where it is open. Turn it to be sure.'; },
    scene() {
      const beams = [];
      beams.push([boxFaces([0, 0, 0], [L + 1, 1, 1]), 'accent'], [boxFaces([L, 1, 0], [L + 1, L + 1, 1]), 'accent']);
      const last = boxFaces([L, L, 1], [L + 1, L + 1, L + 1]), x = L + 1;
      // the side of the last cube that the first beam should cover
      for (const p of without(last, [[x, L, L], [x, L + 1, L], [x, L + 1, L + 1], [x, L, L + 1]])) beams.push([p, 'accent']);
      // each side has one plain color, whichever beam it belongs to: light and shade would show the trick
      const by = {};
      for (const [f] of beams) for (const g of f) {
        const n = unit(cross(sub(g[1], g[0]), sub(g[2], g[1]))), k = [0, 1, 2].sort((a, b) => Math.abs(n[b]) - Math.abs(n[a]))[0], own = Math.abs(n[k]) > 0.99 ? k : 3;
        (by[own] ??= []).push(g.map(near));
      }
      return plain([], [], Object.keys(by).map(k => soup(by[k], { color: TONE[k], back: TONE[k], flat: true })), R, MID);
    },
    panel(el) {
      el.append(h('h2', {}, 'How the trick works'),
        h('p', {}, 'Three beams, each square to the next, never come back to where they began. Here the last one ends far in front of the first.'),
        h('p', {}, 'From one place the two ends line up, and a notch lets the first beam show where the last one should cover it. Your eye takes the shortcut and joins them.'),
        h('p', { class: 'muted' }, 'Choose One picture to be fooled, then Parallel or Cross-eyed. Oscar Reutersv\u00e4rd drew such a triangle in 1934; Lionel and Roger Penrose made it famous in 1958.'));
    },
  };
  return me;
};

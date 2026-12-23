/* A word made of dots that only depth can show: every dot looks alike, and flat they are spread evenly. */
import { plain, range, dice, h, button, buttons, round, add } from './kit.js';

const WORDS = ['DEPTH', 'HELLO', 'WALL', 'EYES', 'STAR', 'MOON', 'CAT', 'FISH', 'TREE', 'WAVE', 'KITE', 'OWL', 'BEE', 'SNOW'];
const D = 5, DOTS = 2600;
export default host => {
  const S = { w: WORDS[Math.floor(Math.random() * WORDS.length)], s: 1 + Math.floor(1e6 * Math.random()), deep: 1, seen: false };
  let made = null;
  function mask(t) {
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = 300;
    let f = 200;
    do x.font = `900 ${(f -= 4)}px "Arial Black", Hyperlegible, Arial, sans-serif`; while (x.measureText(t).width > 270);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 150, 150);
    const d = x.getImageData(0, 0, 300, 300).data;
    return (u, v) => d[4 * (300 * Math.min(299, Math.floor(150 * (1 - v))) + Math.min(299, Math.floor(150 * (1 + u)))) + 3] > 127;
  }
  const again = () => { let w; do w = WORDS[Math.floor(Math.random() * WORDS.length)]; while (w === S.w); S.w = w; S.s++; S.seen = false; made = null; };
  const make = () => {
    const on = mask(S.w), r = dice(S.s);
    return range(DOTS, () => {
      const u = 2 * r() - 1, v = 2 * r() - 1, q = r(), out = q < 0.5 ? -1 + 1.3 * q : 0.35 + 1.3 * (q - 0.5);
      return [u * 0.78, v * 0.78, on(u, v) ? 0 : out * 0.62];
    });
  };
  const me = {
    view: { yaw: 0, pitch: 0 },
    distance: D,
    baseline: 1.2,
    alt: S.seen ? `The word ${S.w} in dots.` : 'Evenly scattered dots with a word hidden in their depth.',
    knobs: [{ label: 'Depth', min: 0, max: 1, step: 0.01, get: () => S.deep, set: v => (S.deep = v), text: v => round(100 * v) + '%' }],
    line: () => (S.seen ? `The word is ${S.w}.` : 'A word floats in here, halfway back. Hold still and let the dots settle.'),
    buttons: () => [S.seen ? null : 'Tell me', 'Another'],
    step(d) { if (d < 0) S.seen = true; else again(); },
    save: () => ({ w: S.w, s: S.s }),
    load: o => { S.w = String(o.w).slice(0, 8); S.s = +o.s || 1; made = null; },
    scene() {
      made ??= make();
      // each dot sits on its line of sight from between the eyes, so that flat the dots stay evenly spread
      const pts = made.map(([u, v, z]) => { const k = 1 - (z * S.deep) / D; return { at: [u * k, v * k, z * S.deep], radius: 1.15, color: 'ink' }; });
      return plain(pts, [], [], 1);
    },
    panel(el) {
      const inp = h('input', { type: 'text', maxlength: '8', placeholder: 'Up to 8 letters', spellcheck: 'false' });
      el.append(h('label', {}, 'Hide a word of your own', inp),
        buttons(button('Hide it', () => { const t = inp.value.trim().toUpperCase(); if (!t) return; S.w = t; S.s++; S.seen = false; made = null; host.refresh(); host.say('Hidden. Copy the link to send it to someone.'); })),
        h('p', {}, 'With one eye there is nothing to find: the dots are the same size and evenly spread. The word is only a difference in distance.'),
        h('p', { class: 'muted' }, 'Turning the cloud gives it away too, because near and far dots then move by different amounts. Bela Julesz used such pictures in 1960 to show that the brain finds depth before it finds shapes.'));
    },
  };
  return me;
};

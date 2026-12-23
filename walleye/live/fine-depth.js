/* How small a difference in depth can you see? Four discs, one of them a little nearer. Two right in a row makes it finer. */
import { h, button, buttons, round, PI } from './kit.js';

const RATIO = 1.5;
export default host => {
  const far = matchMedia('(pointer: coarse)').matches ? 35 : 60, S = { cm: far };
  let arc = 400, odd = 0, streak = 0, best = null, tries = 0, last = '', shown = null, jig = [];
  const dpr = () => Math.min(3, window.devicePixelRatio || 1);
  const px = a => ((a / 206265) * S.cm * 10 * host.mm()); // seconds of arc to CSS px, at that distance from the screen
  const least = () => (0.25 / dpr() / host.mm() / (S.cm * 10)) * 206265; // a quarter of a dot of the screen
  const deal = () => { odd = Math.floor(4 * Math.random()); jig = [0, 1, 2, 3].map(() => [(Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.05]); shown = null; };
  const AT = [[0.5, 0.2], [0.74, 0.5], [0.5, 0.8], [0.26, 0.5]];
  deal();
  const eye = (side, n) => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), k = n;
    c.width = c.height = n;
    x.fillStyle = host.colour('bg'); x.fillRect(0, 0, n, n);
    const ink = host.colour('ink'), d = (px(arc) * dpr()) / 2;
    // a ring and a cross at the depth of the screen, to hold the eyes
    x.strokeStyle = host.colour('muted'); x.lineWidth = Math.max(1, n / 250);
    x.strokeRect(n * 0.03, n * 0.03, n * 0.94, n * 0.94);
    x.beginPath(); x.moveTo(n * 0.47, n / 2); x.lineTo(n * 0.53, n / 2); x.moveTo(n / 2, n * 0.47); x.lineTo(n / 2, n * 0.53); x.stroke();
    AT.forEach(([u, v], i) => {
      const cx = (u + jig[i][0]) * k + (i === odd ? side * d : 0), cy = (v + jig[i][1]) * k, r = 0.085 * k;
      x.fillStyle = ink; x.beginPath(); x.arc(cx, cy, r, 0, 2 * PI); x.fill();
      x.fillStyle = host.colour('bg'); x.beginPath(); x.arc(cx, cy, r * 0.55, 0, 2 * PI); x.fill();
      x.fillStyle = ink; x.beginPath(); x.arc(cx, cy, r * 0.22, 0, 2 * PI); x.fill();
    });
    return c;
  };
  const me = {
    alt: 'Four rings. One of them is slightly nearer than the others.',
    photo() {
      const n = Math.max(200, round(host.size() * dpr())), whole = im => ({ im, x: 0, y: 0, w: n, h: n });
      return { L: whole(eye(1, n)), R: whole(eye(-1, n)), shift: 0, dy: 0, aspect: 1 };
    },
    line: () => last + (tries ? '' : 'One ring floats a little in front. ') + 'Which one is nearest? Tap it.',
    press(ray) {
      const i = AT.findIndex(([u, v], k) => Math.hypot(ray.u - u - jig[k][0], ray.v - v - jig[k][1]) < 0.15);
      if (i < 0) return false;
      tries++;
      if (i === odd) {
        if (best === null || arc < best) best = arc;
        last = 'Right. ';
        if (++streak === 2) { streak = 0; if (arc / RATIO >= least()) arc /= RATIO; else last = 'Right, and that is as fine as this screen can show. '; }
      } else { last = `No, it was the ${['top', 'right', 'bottom', 'left'][odd]} one. `; streak = 0; arc = Math.min(1200, arc * RATIO); }
      deal();
      host.panel();
      return true;
    },
    panel(el) {
      const mm = a => { const e = 63, D = S.cm * 10, s = (a / 206265) * D; return D - (D * e) / (e + s); }; // how far in front of the screen it seems to stand
      const cm = h('input', { type: 'range', min: '25', max: '120', step: '5', value: String(S.cm), 'aria-label': 'How far your eyes are from the screen', oninput: () => { S.cm = +cm.value; out.textContent = S.cm + ' cm'; host.refresh(); }, onchange: () => host.panel() }), out = h('output', {}, S.cm + ' cm');
      const say = a => (a < 10 ? a.toFixed(1) : round(a)) + '\u2033';
      el.append(h('h2', {}, 'Now'), h('p', { class: 'big' }, `${say(arc)}, or ${mm(arc) < 1 ? mm(arc).toFixed(2) : mm(arc).toFixed(1)} mm in depth`),
        h('p', {}, best === null ? 'No right answers yet.' : `Finest one you got right: ${say(best)}, after ${tries} ${tries === 1 ? 'try' : 'tries'}. One in four comes right by luck.`),
        h('label', {}, h('span', {}, 'Your eyes are ', out, ' from the screen'), cm),
        buttons(button('Start again', () => { arc = 400; best = null; tries = streak = 0; last = ''; deal(); host.refresh(); host.panel(); })),
        h('p', {}, '\u2033 is a second of arc: a 3600th of a degree. The ring differs between your two eyes by that much, and by nothing else.'),
        h('p', { class: 'muted' }, 'This is a game, not an eye test. It depends on your screen, its size setting, and how steady you hold the pair. Do it at 100% zoom.'));
    },
  };
  return me;
};

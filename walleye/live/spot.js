/* Find what changed by looking with both eyes: whatever has moved between the two pictures leaves the page. */
import { dice, h, button, buttons, range, PI } from './kit.js';

const W = 900, LINES = 17, COLS = 40;
const TEXT = `Dear Anna, I hope this finds you well.
The house by the lake is ready and the
keys are under the blue pot beside the
door. There is wood for nine days, and
the stove needs a little patience. Turn
left at the mill, not right, or you will
end up at the quarry like last summer.

The boat has two oars and a slow leak.
Bail it before breakfast and you will be
fine. Bread comes on Tuesdays at ten, eggs
whenever the hens agree to it. If the
lamp flickers, tap it twice on the side.

Send word when you get there, and leave
the gate the way that you found it.
Yours as ever, Tom`;
const EDITS = [['nine days', 'five days'], ['blue pot', 'red pot'], ['two oars', 'one oar'], ['at ten', 'at six'], ['last summer', 'last winter'], ['tap it twice', 'tap it once'], ['Turn\nleft at the mill, not right', 'Turn\nright at the mill, not left'], ['the hens agree', 'the hen agrees']];
export default host => {
  const S = { kind: 'stars', n: 1 + Math.floor(9999 * Math.random()), a: TEXT, b: TEXT.replace('nine days', 'five days') };
  let made = null, t0 = 0, found = null, show = false;
  const page = () => { const c = document.createElement('canvas'); c.width = c.height = W; return [c, c.getContext('2d')]; };
  function stars() {
    const r = dice(S.n), all = range(260, () => ({ u: 0.04 + 0.92 * r(), v: 0.04 + 0.92 * r(), s: 1.6 + 5 * r() ** 4 }));
    const free = all.filter((p, i) => p.u > 0.12 && p.u < 0.88 && p.v > 0.12 && p.v < 0.88 && !all.some((q, j) => i !== j && Math.hypot(p.u - q.u, p.v - q.v) < 0.025));
    const it = free[Math.floor(r() * free.length)] || all[0], d = (r() < 0.5 ? 1 : -1) * 0.007;
    const cv = [1, -1].map(side => {
      const [c, x] = page();
      x.fillStyle = '#0d1420'; x.fillRect(0, 0, W, W);
      all.forEach(p => { x.fillStyle = '#f4f1e6'; x.beginPath(); x.arc((p.u + (p === it ? (side * d) / 2 : 0)) * W, p.v * W, p.s, 0, 2 * PI); x.fill(); });
      return c;
    });
    return { cv, at: [{ u: it.u, v: it.v, r: 0.045 }] };
  }
  function letters(a, b, one) {
    const wrap = t => t.replace(/\t/g, '  ').split('\n').flatMap(l => { const o = []; do { let k = l.length <= COLS + 4 ? l.length : l.lastIndexOf(' ', COLS + 4); if (k <= 0) k = COLS + 4; o.push(l.slice(0, k)); l = l.slice(k).trimStart(); } while (l); return o; });
    const A = wrap(a), B = wrap(b), n = Math.max(A.length, B.length, LINES), lh = (W * 0.94) / n, fs = Math.min(lh * 0.74, 31), cw = fs * 0.6, at = [];
    const cv = [A, B].map(L => {
      const [c, x] = page();
      x.fillStyle = '#fbf8ef'; x.fillRect(0, 0, W, W);
      x.fillStyle = '#20252b'; x.font = `500 ${fs}px ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace`; x.textBaseline = 'middle';
      L.forEach((l, i) => [...l].forEach((ch, k) => x.fillText(ch, W * 0.05 + k * cw, W * 0.03 + (i + 0.5) * lh)));
      return c;
    });
    for (let i = 0; i < n; i++) {
      const p = A[i] || '', q = B[i] || '';
      if (p === q) continue;
      let s = 0, e = 0;
      while (s < p.length && p[s] === q[s]) s++;
      while (e < Math.min(p.length, q.length) - s && p[p.length - 1 - e] === q[q.length - 1 - e]) e++;
      const m = Math.max(p.length, q.length) - e;
      at.push({ u: 0.05 + ((s + Math.max(m, s + 1)) / 2) * (cw / W), v: 0.03 + ((i + 0.5) * lh) / W, r: Math.max(0.04, ((m - s) / 2 + 1) * (cw / W)), h: (0.5 * lh) / W, line: i + 1, one });
    }
    return { cv, at };
  }
  const make = () => {
    if (S.kind === 'stars') return stars();
    if (S.kind === 'own') return letters(S.a, S.b);
    const [p, q] = EDITS[S.n % EDITS.length];
    return letters(TEXT, TEXT.replace(p, q), true);
  };
  const ring = (c, a) => {
    const [o, x] = page();
    x.drawImage(c, 0, 0); x.strokeStyle = '#d2452a'; x.lineWidth = 5;
    x.beginPath();
    if (a[0]?.h) a.forEach(p => { x.moveTo((p.u + p.r) * W, p.v * W); x.ellipse(p.u * W, p.v * W, p.r * W, Math.max(p.h * W, 18), 0, 0, 2 * PI); });
    else a.forEach(p => x.arc(p.u * W, p.v * W, 30, 0, 2 * PI));
    x.stroke();
    return o;
  };
  const fresh = k => { if (k) S.kind = k; if (S.kind !== 'own') S.n++; made = null; found = null; show = false; t0 = performance.now(); };
  const me = {
    alt: 'Two nearly equal pictures, one for each eye.',
    enter() { t0 = performance.now(); },
    photo() {
      made ??= make();
      const cv = show || found !== null ? (made.marked ??= made.cv.map(c => ring(c, made.at))) : made.cv, whole = im => ({ im, x: 0, y: 0, w: W, h: W });
      return { L: whole(cv[0]), R: whole(cv[1]), shift: 0, dy: 0, aspect: 1 };
    },
    line() {
      if (S.kind === 'own') { made ??= make(); return made.at.length ? 'Look with both eyes. Anything that shimmers or floats is different.' : 'These two are the same, letter for letter.'; }
      if (found !== null) return `Found it, in ${found.toFixed(1)} seconds.`;
      if (show) return S.kind === 'stars' ? 'Here. This star moved a little between the two pictures.' : 'Here. The words differ between the two pictures.';
      return S.kind === 'stars' ? 'One star is not in the plane of the others. Tap it.' : 'Two copies of a letter, not quite the same. Tap what changed.';
    },
    buttons: () => (S.kind === 'own' ? [null, show ? 'Hide' : 'Show me'] : [found === null && !show ? 'Show me' : null, 'Another']),
    step(d) { if (S.kind === 'own') show = !show; else if (d < 0) show = true; else fresh(); },
    press(ray) {
      if (S.kind === 'own' || found !== null || show) return false;
      const hit = made.at.some(p => (p.h ? Math.abs(ray.u - p.u) < p.r + 0.03 && Math.abs(ray.v - p.v) < p.h + 0.02 : Math.hypot(ray.u - p.u, ray.v - p.v) < p.r));
      if (hit) found = (performance.now() - t0) / 1000;
      else host.say('Not there. Keep looking.');
      return true;
    },
    save: () => (S.kind === 'own' ? { kind: 'own', a: S.a.slice(0, 1500), b: S.b.slice(0, 1500) } : { kind: S.kind, n: S.n }),
    load: o => { Object.assign(S, { kind: ['stars', 'letter', 'own'].includes(o.kind) ? o.kind : 'stars', n: o.n | 0 || 1 }); if (o.a) S.a = String(o.a); if (o.b) S.b = String(o.b); },
    panel(el) {
      const pick = (k, t) => button(t, () => { fresh(k); host.refresh(); host.panel(); }, { 'aria-pressed': String(S.kind === k) });
      el.append(h('h2', {}, 'What to compare'), buttons(pick('stars', 'Stars'), pick('letter', 'A letter'), pick('own', 'Your own text')));
      if (S.kind === 'own') {
        const box = (k, t) => { const x = h('textarea', { rows: '6', spellcheck: 'false', oninput: () => { S[k] = x.value; made = null; host.refresh(); } }); x.value = S[k]; return h('label', {}, t, x); };
        el.append(box('a', 'First version'), box('b', 'Second version'), h('p', { class: 'muted' }, 'Nothing you paste leaves this page, unless you copy the link: the link holds both texts.'));
      }
      el.append(h('p', {}, 'You do not have to hunt. Let the two pictures become one and look at the whole of it. What is the same lies flat; what moved sideways floats or sinks, and what differs shimmers.'),
        h('p', {}, 'Choose Wiggle to do it the other way: the two pictures in turn, so that a change jumps. Pluto was found like that in 1930.'),
        h('p', { class: 'muted' }, 'Looking with both eyes is the older way. Astronomers used the stereocomparator, made by Carl Pulfrich at Zeiss, from the early 1900s to find moving and changing stars.'));
    },
  };
  return me;
};

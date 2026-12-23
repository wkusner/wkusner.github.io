/* Plot your own: a surface z = f(x, y), a curve in space, or points pasted from a table. z is up, as in most books. */
import { h, into, button, buttons, plain, range, fmt, PI, abs, max, min } from './kit.js';
import { formula } from './formula.js';

const ROWS = 'x, y, z\n' + range(40, i => { const t = i / 4; return [Math.cos(t) * (1 + t / 6), Math.sin(t) * (1 + t / 6), t / 3].map(v => v.toFixed(2)).join(', '); }).join('\n');
const DEF = { kind: 'surface', z: 'sin(a sqrt(x^2 + y^2))', x: 'cos(3t)(2 + cos(a t))', y: 'sin(3t)(2 + cos(a t))', w: 'sin(a t)', r: 4, a: 2, even: false, rows: ROWS };
const SHOW = [
  ['Ripple', { kind: 'surface', z: 'sin(a sqrt(x^2 + y^2))', r: 4, a: 2, even: false }],
  ['Saddle', { kind: 'surface', z: 'a(x^2 - y^2)/4', r: 2, a: 1, even: true }],
  ['Egg box', { kind: 'surface', z: 'sin(a x) cos(a y)', r: 3, a: 1.5, even: false }],
  ['Three hills', { kind: 'surface', z: 'exp(-(x-a)^2 - y^2) + exp(-(x+1)^2 - (y-1.5)^2) + exp(-(x+1)^2 - (y+1.5)^2)', r: 3, a: 1.5, even: false }],
  ['Knot', { kind: 'curve', x: 'cos(2t)(2 + cos(3t))', y: 'sin(2t)(2 + cos(3t))', w: 'sin(3t)', r: PI, a: 1, even: true }],
  ['Coil', { kind: 'curve', x: 'cos(a t)', y: 'sin(a t)', w: 't/3', r: 6, a: 3, even: true }],
];
const nice = v => { const k = 10 ** Math.floor(Math.log10(v)), m = v / k; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * k; };
const reach = t => { try { const v = formula(t, [])([]); return v > 0 && v < 1e6 ? v : 1; } catch (e) { return 1; } }; // 2pi is as good as 6.28
const num = v => (abs(v) >= 1e5 || (v && abs(v) < 1e-3) ? v.toExponential(1) : String(+v.toFixed(3))).replace('-', '\u2212');
export function table(text) {
  const pts = [];
  let head = null, skipped = 0;
  for (const l of text.split(/\r?\n/)) {
    if (!l.trim()) continue;
    const parts = l.trim().split(/[\s,;]+/).filter(Boolean), v = parts.map(Number);
    if (v.length >= 3 && v.slice(0, 3).every(Number.isFinite)) pts.push(v.slice(0, 3));
    else if (!pts.length && !head) head = parts.slice(0, 3);
    else skipped++;
  }
  return { pts, head: head?.length === 3 ? head : null, skipped };
}
export default host => {
  const S = { ...DEF };
  let err = '', note = null;
  function data() {
    // in the reader's own numbers: x and y across, z up
    const R = S.r > 0 ? S.r : 1;
    if (S.kind === 'surface') {
      const f = formula(S.z, ['x', 'y', 'a']), n = 56, g = range(n + 1, i => range(n + 1, j => { const x = -R + (2 * R * i) / n, y = -R + (2 * R * j) / n, z = f([x, y, S.a]); return [x, y, z]; }));
      const zs = g.flat().map(p => p[2]).filter(Number.isFinite).sort((a, b) => a - b);
      if (!zs.length) throw new Error('This has no value anywhere in that range.');
      let lo = zs[0], hi = zs[zs.length - 1]; // a spike to infinity must not flatten all the rest
      const p2 = zs[Math.floor(0.02 * zs.length)], p98 = zs[Math.floor(0.98 * (zs.length - 1))], q = max(p98 - p2, 1e-9);
      lo = max(lo, p2 - 0.7 * q); hi = min(hi, p98 + 0.7 * q);
      return { g, lo: [-R, -R, lo], hi: [R, R, hi], cut: p => (p[2] >= lo - 1e-9 && p[2] <= hi + 1e-9 ? p : null) };
    }
    let pts;
    if (S.kind === 'curve') {
      const F = [S.x, S.y, S.w].map((t, i) => { try { return formula(t, ['t', 'a']); } catch (e) { throw new Error(`${'xyz'[i]}: ${e.message}`); } }), n = 700;
      pts = range(n + 1, i => { const t = -R + (2 * R * i) / n; return F.map(f => f([t, S.a])); }).map(p => (p.every(v => Number.isFinite(v) && abs(v) < 1e6) ? p : null));
    } else {
      const t = table(S.rows);
      pts = t.pts.slice(0, 4000);
      if (!pts.length) throw new Error('Give three numbers on each line.');
    }
    const ok = pts.filter(Boolean);
    if (!ok.length) throw new Error('This has no value anywhere in that range.');
    return { pts, lo: [0, 1, 2].map(k => ok.reduce((m, p) => min(m, p[k]), 1e99)), hi: [0, 1, 2].map(k => ok.reduce((m, p) => max(m, p[k]), -1e99)) };
  }
  let good = null;
  function build() {
    const d = data(), size = d.hi.map((v, k) => max(v - d.lo[k], 1e-9)), big = max(...size), mid = d.lo.map((v, k) => (v + d.hi[k]) / 2);
    const k3 = size.map(s => (S.even ? 2 / big : s < big * 1e-6 ? 1 : 2 / s) * 0.9);
    if (!S.even && S.kind === 'surface') k3[2] *= 0.62;
    if (!S.even && S.kind !== 'surface') { k3[0] = k3[1] = min(k3[0], k3[1]); }
    const at = p => [(p[0] - mid[0]) * k3[0], (p[2] - mid[2]) * k3[2], -(p[1] - mid[1]) * k3[1]];
    const L = [], M = [], P = [];
    // the box, with a few numbers on it
    const a = at(d.lo), b = at(d.hi), y = a[1] - 0.04;
    L.push({ pts: [[a[0], y, a[2]], [b[0], y, a[2]], [b[0], y, b[2]], [a[0], y, b[2]], [a[0], y, a[2]]], color: 'muted', width: 1.2 }, { pts: [[a[0], y, a[2]], [a[0], b[1], a[2]]], color: 'muted', width: 1.2 });
    [['x', 0, v => [v, y, a[2]], [0, 0, 0.07]], ['y', 1, v => [b[0], y, v], [0.07, 0, 0]], ['z', 2, v => [a[0], v, a[2]], [-0.07, 0, 0]]].forEach(([t, k, on, off]) => {
      const st = nice(size[k] / 3) || 1;
      if (size[k] < 1e-8) return;
      let n = 0;
      for (let v = Math.ceil(d.lo[k] / st - 1e-6) * st; v <= d.hi[k] + 1e-6 * st && n++ < 9; v += st) {
        const q = [...mid]; q[k] = v;
        const c = on(at(q)[k === 0 ? 0 : k === 1 ? 2 : 1]), e = c.map((u, i) => u + off[i]);
        L.push({ pts: [c, e], color: 'muted', width: 1.2 });
        P.push({ at: e.map((u, i) => u + off[i] * 0.6), radius: 0.01, color: 'muted', label: num(abs(v) < st * 1e-6 ? 0 : v) });
      }
      const m = on(at(mid)[k === 0 ? 0 : k === 1 ? 2 : 1]);
      P.push({ at: m.map((u, i) => u + off[i] * (k === 2 ? 5.2 : 4.4)), radius: 0.01, color: 'ink', label: t });
    });
    if (d.g) {
      const n = d.g.length, V = [], F = [], ok = p => Number.isFinite(p[2]) && d.cut(p);
      d.g.forEach(r => r.forEach(p => V.push(ok(p) ? at(p) : null)));
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) { const q = [i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1]; if (q.every(k => V[k])) F.push(q); }
      M.push({ vertices: V, faces: F, color: 'accent', back: '#e0a53c' });
      for (let i = 0; i < n; i += 4) L.push({ pts: range(n, j => V[i * n + j]), color: 'surface', width: 1 }, { pts: range(n, j => V[j * n + i]), color: 'surface', width: 1 });
    } else if (S.kind === 'curve') {
      let run = [];
      for (const p of [...d.pts, null]) if (p) run.push(at(p)); else { if (run.length > 1) L.push({ pts: run, color: 'accent', width: 4 }); run = []; }
    } else d.pts.forEach(p => P.push({ at: at(p), radius: d.pts.length > 600 ? 1.6 : d.pts.length > 120 ? 2.6 : 4, color: 'accent' }));
    return plain(P, L, M, 1.62);
  }
  const me = {
    view: { yaw: 28, pitch: 26 },
    views: [{ name: 'From above', yaw: 0, pitch: 85 }, { name: 'From the front', yaw: 0, pitch: 4 }],
    alt: 'Your own plot in a box with numbered edges.',
    knobs: [{ label: 'a', min: -5, max: 5, step: 0.05, play: true, seconds: 16, get: () => S.a, set: v => (S.a = v) }],
    line() {
      if (err) return err;
      if (S.kind === 'surface') return `z = ${S.z}`;
      if (S.kind === 'curve') return `x = ${S.x}, y = ${S.y}, z = ${S.w}`;
      const t = table(S.rows);
      return `${t.pts.length} points` + (t.head ? `: ${t.head.join(', ')}` : '') + (t.skipped ? `. ${t.skipped} lines had no three numbers.` : '');
    },
    save: () => { const { rows, ...o } = S; return S.kind === 'points' ? { kind: 'points', even: S.even, rows: rows.slice(0, 6000) } : o; },
    load: o => { for (const k in DEF) if (typeof o[k] === typeof DEF[k]) S[k] = o[k]; if (!['surface', 'curve', 'points'].includes(S.kind)) S.kind = 'surface'; },
    scene() {
      try { good = build(); err = ''; } catch (e) { err = e.message; good ??= plain([], [{ pts: [[-1, 0, 0], [1, 0, 0]], color: 'faint' }], [], 1.62); }
      if (note) note.textContent = err;
      return good;
    },
    panel(el) {
      const pick = (k, t) => button(t, () => { S.kind = k; host.refresh(); host.panel(); }, { 'aria-pressed': String(S.kind === k) });
      const field = (k, t) => { const x = h('input', { type: 'text', value: k === 'r' && abs(S.r - PI) < 1e-9 ? 'pi' : String(S[k]), spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', oninput: () => { S[k] = k === 'r' ? reach(x.value) : x.value; host.refresh(); } }); return h('label', {}, t, x); };
      note = h('p', { class: 'bad', role: 'status' }, err);
      el.append(h('h2', {}, 'Plot'), buttons(pick('surface', 'A surface'), pick('curve', 'A curve'), pick('points', 'Points')));
      if (S.kind === 'surface') el.append(field('z', 'z ='), note, field('r', 'x and y from 0 out to'));
      else if (S.kind === 'curve') el.append(field('x', 'x ='), field('y', 'y ='), field('w', 'z ='), note, field('r', 't from 0 out to, both ways'));
      else {
        const x = h('textarea', { rows: '8', spellcheck: 'false', oninput: () => { S.rows = x.value; host.refresh(); } });
        x.value = S.rows;
        el.append(h('label', {}, 'Three numbers on each line. You can paste from a spreadsheet.', x), note);
      }
      into(el, buttons(button('Same scale on every side', () => { S.even = !S.even; host.refresh(); host.panel(); }, { 'aria-pressed': String(S.even) })),
        h('h2', {}, 'Try one of these'), buttons(...SHOW.map(([t, o]) => button(t, () => { Object.assign(S, o); host.refresh(); host.panel(); }))),
        S.kind === 'points' ? null : h('p', { class: 'muted' }, 'You can use + \u2212 * / ^ and brackets, sin cos tan exp ln log sqrt abs min max, pi and e. The slider under the pictures is a. Copy the link to send the plot.'));
    },
  };
  return me;
};
